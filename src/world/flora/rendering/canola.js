import {vegetationDamage} from '../application/vegetation-damage.js';
import {recordPlant,samples} from '../../../features/gallery/domain/catalogue.js';
import * as T from 'three';
import { canolaPlant, canolaMaterial } from './canola-plant.js';

// World-space planting lattice. Jitter is keyed by the seed position, so two
// triangles sharing an edge and two overlapping furrows cannot double-plant.
const { abs, min, max, sin, cos, floor, sqrt } = Math;
const step = 0.245, stride = 8192, key = (x, z) => x * stride + z;
let field;
function noise(i) {
  i = Math.imul(i ^ (i >>> 16), 0x7feb352d);
  i = Math.imul(i ^ (i >>> 15), 0x846ca68b);
  return ((i ^ (i >>> 16)) >>> 0) / 4294967296;
}

export function beginCanola(scene) {
  // Allocate the valley group before the heritage pass. Both areas
  // contribute to a single set of draws once road and deck masks exist.
  const flowers = new FlowerFields();
  delete samples.canola;
  field = { flowers, damage:vegetationDamage(scene), roots: new Map(), tracks: new Map() };
  scene.add(flowers);
}

// Protect the same sampled road centre lines used by the painter, including
// the unpaved tracks whose footprints are absent from the collision geometry.
export function reserveTrack(points, width) {
  const r = width / 2 + 0.26;
  for (let n = 1; n < points.length; n++) {
    const [x, z] = points[n - 1], [a, b] = points[n];
    const dx = a - x, dz = b - z;
    const segment = { x, z, dx, dz, inv: 1 / max(1e-8, dx * dx + dz * dz), r2: r * r };
    for (let i = floor((min(x, a) - r) / 4); i <= floor((max(x, a) + r) / 4); i++)
      for (let j = floor((min(z, b) - r) / 4); j <= floor((max(z, b) + r) / 4); j++) {
        const id = key(i, j);
        if (!field.tracks.has(id)) field.tracks.set(id, []);
        field.tracks.get(id).push(segment);
      }
  }
}

function onTrack(x, z) {
  const lines = field.tracks.get(key(floor(x / 4), floor(z / 4)));
  if (lines) for (const line of lines) {
    const u = x - line.x, v = z - line.z;
    const k = min(1, max(0, (line.dx * u + line.dz * v) * line.inv));
    if ((u - k * line.dx) ** 2 + (v - k * line.dz) ** 2 < line.r2) return true;
  }
  return false;
}

export function sowCanola(x0, z0, x1, z1, variety, surface) {
  const roots = field?.roots;
  if (!roots) return; // The old-house landscaping can also be built independently.
  for (let i = floor(x0 / step); i <= floor(x1 / step); i++)
    for (let j = floor(z0 / step); j <= floor(z1 / step); j++) {
      const id = key(i, j);
      const x = (i + 0.5 + 0.68 * (noise(id * 5 + 1) - 0.5)) * step;
      const z = (j + 0.5 + 0.68 * (noise(id * 5 + 2) - 0.5)) * step;
      if (x < x0 || x > x1 || z < z0 || z > z1 || onTrack(x, z)) continue;
      const y = surface(x, z);
      if (y == null || !Number.isFinite(y)) continue;
      const old = roots.get(id);
      if (old && old.y >= y) continue;
      const drift = sin(1.92 * x + 0.68 * z + sin(0.93 * z)) + 0.65 * cos(2.8 * z - 0.86 * x);
      const wave = 0.5 * sin(0.49 * x + 0.27 * z) + 0.5 * cos(0.42 * z - 0.72 * x);
      const seed = noise(id * 5 + 3);
      // The same patches of young, short stems and taller, flowering
      // racemes survive packing for the view from the opposite hillside.
      const stand=sin(.74*x-.25*z+1.2*wave)*cos(.37*z+.18*x-.71*drift);
      const h = 1.103 + 0.053 * variety + 0.079 * wave + 0.074 * drift + 0.24 * (seed - 0.5)+.135*stand;
      const gold = 0.824 + 0.064 * variety + 0.145 * wave + 0.054 * drift + 0.22 * noise(id * 5 + 4)+.174*stand;
      roots.set(id, { i, j, x, y, z, h, gold, seed, angle: 6.283185 * noise(id * 5 + 5) });
    }
}

// The soil renderer uses the A-C diagonal. Evaluate the same barycentric
// surface for every stem, including the lips of the higher terraces.
export function sowBed(a, b, c, d, variety, allowed) {
  function triangle(a, b, c) {
    const x = a[0], z = a[2], dx = b[0] - x, dz = b[2] - z;
    const ux = c[0] - x, uz = c[2] - z, det = dx * uz - dz * ux;
    if (abs(det) < 1e-7) return;
    sowCanola(min(x, b[0], c[0]), min(z, b[2], c[2]), max(x, b[0], c[0]), max(z, b[2], c[2]),
      variety, (X, Z) => {
        const u = ((X - x) * uz - (Z - z) * ux) / det;
        const v = ((Z - z) * dx - (X - x) * dz) / det;
        if (u < 0 || v < 0 || u + v > 1 || !allowed(X, Z)) return;
        return a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]);
      });
  }
  triangle(a, b, c);
  triangle(a, c, d);
}

// At distance, combine neighbouring sprays. Aggregate only within the same
// tread, never average across a metre-high retaining bank or the lane.
function pack(roots, n) {
  const grouped = new Map();
  for (const r of roots) {
    const id = key(floor(r.i / n), floor(r.j / n));
    let list = grouped.get(id);
    if (!list) grouped.set(id, list = []);
    let p = list.find(p => abs(r.y - p.level) < 0.43);
    if (!p) list.push(p = { x: 0, y: 0, z: 0, h: 0, gold: 0, count: 0, level: r.y, seed: r.seed, angle: r.angle });
    p.x += r.x; p.z += r.z; p.y += r.y; p.h += r.h; p.gold += r.gold; p.count++;
  }
  const out = [];
  for (const list of grouped.values()) for (const p of list) {
    const n = p.count, w = (0.32 + 0.78 * sqrt(n)) * (0.911 + 0.179 * p.seed);
    const offset = 0.04 * sqrt(n);
    out.push(p.x / n + cos(p.angle) * offset, p.y / n, p.z / n + sin(p.angle) * offset,
      p.h / n + 0.144 * (p.seed - 0.5), cos(p.angle) * w, sin(p.angle) * w,
      p.gold / n + 0.102 * cos(p.angle), p.seed);
  }
  return Float32Array.from(out);
}

const batchNames = ['花蕊与花苞', '四瓣花', '分枝花序', '盛花株丛', '垄间花簇', '远山花田'];

// The macro view inspects an existing, unobstructed terminal raceme. Use
// the exact instance attributes and the same pre-wind transformation as
// canolaMaterial, including the height-dependent lean of the stem.
function sampleRaceme(row, geometry, study) {
  const [x,y,z,h,c,s,,seed]=row;
  const {origin,normal,scale}=geometry.userData.specimen;
  const p=origin.clone().addScaledVector(normal,.223*scale);
  const lean=p.y*p.y*(seed-.5);
  const focus=new T.Vector3(x+c*p.x-s*p.z+.073*lean,y+p.y*h,z+s*p.x+c*p.z-.054*lean);
  const eye=focus.clone().add(new T.Vector3(
    c*normal.x-s*normal.z,.69*normal.y,s*normal.x+c*normal.z
  ).normalize().multiplyScalar(.237));
  samples.canola={x,y,z,h,detail:focus.toArray(),eye:eye.toArray(),fov:29};
  study.value.set(x,y,z,0);
  return focus;
}
function makeBatch(level, capacity, style) {
  const geo = canolaPlant(level);
  const attributes = new T.InstancedInterleavedBuffer(new Float32Array(capacity * 8), 8);
  attributes.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('plantRoot', new T.InterleavedBufferAttribute(attributes, 4, 0));
  geo.setAttribute('plantForm', new T.InterleavedBufferAttribute(attributes, 4, 4));
  geo.instanceCount = 0;
  const mesh = new T.Mesh(geo, style.material);
  mesh.name = '油菜花 · ' + batchNames[level];
  mesh.customDepthMaterial = style.depth;
  mesh.castShadow = level < 2;
  mesh.receiveShadow = true;
  mesh.visible = mesh.frustumCulled = mesh.matrixAutoUpdate = false;
  mesh.raycast = () => {};
  return { mesh, attributes, capacity };
}

// Renderer-driven updates also run for the orthographic drop map. Per-cell
// visibility uses the current camera matrix after walk, flight and zoom.
class FlowerFields extends T.LOD {
  constructor() {
    super();
    this.name = '观山 · 盛花期油菜田';
    this.view = new T.Frustum();
    this.matrixPV = new T.Matrix4();
    this.combined = new T.Matrix4();
    this.eye = new T.Vector3();
    this.plant = new T.Sphere(new T.Vector3(), 0.78);
    this.nearest = [];
    this.detailPool = [];
    this.enabled = true;
    this.cells = [];
  }

  populate(roots) {
    const cells = new Map();
    for (const root of roots.values()) {
      const id = key(floor(root.i / 8), floor(root.j / 8));
      if (!cells.has(id)) cells.set(id, []);
      cells.get(id).push(root);
    }
    let pairs = 0, groups = 0, specimenRows, specimenIndex, best = -Infinity;
    const point = new T.Vector3();
    for (const plants of cells.values()) {
      const region = new T.Box3(), rows = [];
      for (const { x, y, z, h, angle, gold, seed } of plants) {
        const w = 0.885 + 0.18 * seed + 0.085 * sin(x * 8 + z * 6);
        region.expandByPoint(point.set(x, y, z));
        rows.push(x, y, z, h, cos(angle) * w, sin(angle) * w, gold, seed);
        // Prefer a tall stem close to the terrace camera. If a path
        // clears that spot, the next closest bed remains inspectable.
        const score = h - .053 * ((x + 14.71) ** 2 + (z - 37.62) ** 2);
        if (score > best) {
          best = score;
          specimenRows = rows;
          specimenIndex = rows.length - 8;
        }
      }
      const center = region.getCenter(new T.Vector3());
      center.y += 0.91;
      region.max.y += 1.85;
      region.expandByScalar(0.62);
      const pair = pack(plants, 2), group = pack(plants, 4);
      pairs += pair.length / 8; groups += group.length / 8;
      this.cells.push({ region, center, near: Float32Array.from(rows), pair, group, level: -1 });
    }
    const style = canolaMaterial();
    // Small near buffers keep capacity bounded even in a very wide lens.
    const cap = [96, 448, 4096, 16000, pairs, groups];
    this.batches = cap.map((size, i) => makeBatch(i, min(roots.size, size), style));
    for (const batch of this.batches) this.add(batch.mesh);
    if (specimenRows) {
      const specimen = specimenRows.slice(specimenIndex, specimenIndex + 8);
      this.study = style.study;
      this.focus = sampleRaceme(specimen, this.batches[0].mesh.geometry, this.study);
    }
    this.userData.plants = roots.size;
  }

  update(camera) {
    // A valley-only renderer has no separate heritage planting stage.
    if (!this.batches && field?.flowers === this) finishCanola();
    if (!this.batches) return;
    const map = camera.isOrthographicCamera;
    if (!map && !this.enabled) {
      if (!this.paused) for (const batch of this.batches) batch.mesh.visible = false;
      this.paused = true;
      return;
    }
    const combined = this.combined.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!this.paused && combined.equals(this.matrixPV)) return;
    this.matrixPV.copy(combined);
    this.view.setFromProjectionMatrix(combined);
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    if(this.study&&!map){
      this.study.value.w=.947*(1-T.MathUtils.smoothstep(this.eye.distanceToSquared(this.focus),.098,.81));
    }
    const zoom = map ? 1 : T.MathUtils.clamp(camera.projectionMatrix.elements[5] / 2.15, 0.79, 2.9);
    const handset = (globalThis.innerWidth || 1024) < 760;
    const scale = (handset ? 0.8 : 1) * zoom;
    const close = 1.68 * scale, near = 3.87 * scale, middle = 7.9 * scale;
    const far = 16 * scale, distant = 39 * scale;
    const limits = [0, 0, middle * 1.08, far * 1.08, distant * 1.08];
    let dirty = this.paused ? 63 : 0;
    this.paused = false;
    const population = [0, 0, 0, 0];
    const nearest = this.nearest;
    nearest.length = 0;
    for (const cell of this.cells) {
      const old = cell.level;
      let level = -1;
      if (this.view.intersectsBox(cell.region)) {
        const d = this.eye.distanceTo(cell.center);
        if (map) level = camera.top - camera.bottom < 46 ? 4 : 5;
        else if (d < 920) {
          level = d < near + 1.66 ? 1 : d < middle ? 2
            : d < far ? 3 : d < distant ? 4 : 5;
          if (old >= 2 && old < level && d < limits[old]) level = old;
          // Reserve space in tier 2 even if every nearby stem is visible.
          // The two finer tiers take individual plants out of that budget.
          const n = cell.near.length / 8;
          if (level < 3 && population[2] + n > (handset ? 1880 : this.batches[2].capacity)) level = 3;
          if (level === 3 && population[3] + n > (handset ? 6800 : this.batches[3].capacity)) level = 4;
          if (level < 4) population[max(2, level)] += n;
          if (level === 1) {
            const p = cell.near;
            if (!cell.detail) cell.detail = new Int8Array(n).fill(-1);
            for (let i = 0; i < p.length; i += 8) {
              const center = this.plant.center.set(p[i], p[i + 1] + 0.58 * p[i + 3], p[i + 2]);
              if (!this.view.intersectsSphere(this.plant)) {
                const last = cell.detail[i / 8];
                if (last >= 0) dirty |= 1 << last;
                cell.detail[i / 8] = -1;
                continue;
              }
              center.y += 0.36 * p[i + 3];
              const item = this.detailPool[nearest.length] ??= {};
              item.cell = cell;
              item.index = i / 8;
              item.distance = center.distanceToSquared(this.eye);
              nearest.push(item);
            }
          }
        }
      }
      if (old === level) continue;
      if (old >= 0) dirty |= old === 1 ? 7 : 1 << old;
      if (level >= 0) dirty |= level === 1 ? 7 : 1 << level;
      cell.level = level;
    }
    // Allocate the costly filaments to the closest flowers, independent of
    // the order in which the lots were surveyed or the camera crossed them.
    nearest.sort((a, b) => a.distance - b.distance);
    for (const { cell, index, distance } of nearest) {
      const last = cell.detail[index];
      const level = distance < close * close * (last === 0 ? 1.14 : 1) &&
          population[0] < (handset ? 42 : this.batches[0].capacity) ? 0 :
        distance < near * near * (last === 1 ? 1.15 : 1) &&
          population[1] < (handset ? 214 : this.batches[1].capacity) ? 1 : 2;
      if (level < 2) population[level]++;
      if (last === level) continue;
      if (last >= 0) dirty |= 1 << last;
      dirty |= 1 << level;
      cell.detail[index] = level;
    }
    for (let j = 0; j < 6; j++) {
      if (!(dirty & (1 << j))) continue;
      const { mesh, attributes } = this.batches[j];
      let length = 0;
      for (const cell of this.cells) {
        if (j < 3 && cell.level === 1) {
          for (let i = 0; i < cell.detail.length; i++) if (cell.detail[i] === j) {
            for (let k = 0; k < 8; k++) attributes.array[length++] = cell.near[i * 8 + k];
          }
        } else if (cell.level === j) {
          const array = j === 5 ? cell.group : j === 4 ? cell.pair : cell.near;
          attributes.array.set(array, length);
          length += array.length;
        }
      }
      mesh.geometry.instanceCount = length / 8;
      mesh.visible = length > 0;
      if (length) {
        attributes.clearUpdateRanges();
        attributes.addUpdateRange(0, length);
        attributes.needsUpdate = true;
      }
    }
  }
}

export function finishCanola(exclude) {
  if (!field?.roots) return;
  const { roots, flowers } = field;
  for (const [id, p] of roots) if (onTrack(p.x, p.z) || exclude?.(p.x, p.z)) roots.delete(id);
  if(roots.size){
    flowers.populate(roots);
    const enabled=()=>flowers.enabled!==false;
    for(const p of roots.values())field.damage.addLow('crop',p.x,p.y,p.z,p.h*1.19,.29,enabled);
  }
  recordPlant('canola',roots.size);
  field.roots = field.tracks = null;
}

export function updateCanola(camera, active = true) {
  if (field) field.flowers.enabled = active || !!camera?.isOrthographicCamera;
}
