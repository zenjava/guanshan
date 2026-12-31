import {vegetationDamage,packedPlants,fallAngle,fallSeconds} from '../application/vegetation-damage.js';
import {plantFallGLSL,tiltPlant} from './plant-fall.js';
import {recordPlant} from '../../../features/gallery/domain/catalogue.js';
import * as T from 'three';
import {openGlade} from '../../../features/hunting/domain/wildlife-range.js';
import { tiles } from '../../graphics/surfaces.js';
import { air, gustGLSL, wetnessGLSL } from '../../weather/application/weather.js';
import { skyVariant } from '../../weather/rendering/climate-sky.js';
import {leafCoverage,leafRelief,filterLeafGloss} from './plant-optics.js';
import {plantWindGLSL,plantSurfaceGLSL,foliage} from '../domain/plant-response.js';
import {crownGLSL,woodlandDetailGLSL,woodLimit} from './woodland-crown.js';
import {woodlandBoughs} from './woodland-boughs.js';
import {ringRows,ringIndex} from '../../terrain/domain/terrain-grid.js';
import {shore,dockAngle,reserveWater,inCreek} from '../../water/domain/watershed.js';
import {heritageOccupied} from '../../village/rendering/heritage-ground.js';
import {roadOccupied} from '../../terrain/rendering/village-roads.js';
import { schoolOccupied } from '../../village/rendering/schoolyard.js';
import { courtOccupied } from '../../../features/basketball/rendering/court.js';
import { orchardReserve } from '../domain/spring-blossom-plots.js';
import { bambooReserve } from './spring-bamboo.js';
import { protectRideView } from '../../../features/rides/rendering/rides-view.js';
import { landType, footprintRings, coverPixels } from '../../terrain/application/relief.js';

// The 8 x 6 atlas contains the four existing tree models rendered at four
// rotations and three elevations. Each pair of rows covers one elevation.
// A single camera-oriented footprint per tree avoids crossed alpha planes
// over the slopes. The centre remains half a tree height above the site.
function canopyLight(material, night) {
  material.vertexShader = plantWindGLSL+woodlandDetailGLSL+plantFallGLSL+`
attribute vec4 root;
attribute vec4 species;
attribute vec3 slopeNormal;
uniform vec3 uLight,uHorizon,uSunColor;
uniform vec2 uVelocity;
uniform float uWindClock,uWind;
uniform float uHazeDensity,uTwilight,uWet,uSunPower;${night ? `
uniform vec3 uMoonDir;
uniform float uNight,uMoonPower,uFlash;` : ''}
uniform float localFill;
varying vec3 coverage;
varying vec4 atlas;
varying vec3 sunlight,airlight;

void main(){
 vec3 centre=root.xyz+vec3(0.,root.w*.5,0.);
 vec3 eye=cameraPosition-centre;
 float d=length(eye);
 float limit=woodLimit(root.w,species.w);
 float nearFade=uWoodDetail.x>0.?smoothstep(limit-8.,limit,d):1.;
 float farFade=localFill>0.?1.-smoothstep(176.,263.,d):1.;
 if(nearFade<=0.||farFade<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 coverage=vec3(nearFade,farFade,sign(species.y));
 vec3 direction=eye/max(d,.01);
 vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
 float elevation=projectionMatrix[3][3]>.5?1.:max(.0,direction.y);
 // The top-down camera may have a roll. In that case use its screen basis.
 vec3 up=normalize(mix(vec3(0.,1.,0.),vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),smoothstep(.08,.74,elevation)));
 float width=species.y;
 vec3 p=centre+1.3*root.w*(right*position.x*abs(width)+up*position.y);
 if(uWind>.001&&d<570.&&projectionMatrix[3][3]<.5){
   vec2 heading=uVelocity/max(.01,length(uVelocity));
   float a=dot(root.xz,heading),b=dot(root.xz,vec2(-heading.y,heading.x));
   float gust=.783+.248*sin(.86*uWindClock-.223*a+.149*b);
   float flex=sin(1.89*uWindClock-.576*a-.26*b+.323*(root.y+root.w));
   float torsion=.38*sin(2.81*uWindClock-.83*a+.614*root.y-.693*b+species.w);
   vec2 motion=heading*(.34+(flex+torsion)*gust)+vec2(-heading.y,heading.x)*.23*torsion;
   vec2 bend=motion*(.00675*root.w*min(7.3,uWind))*(position.y+.5)*(1.-smoothstep(266.,570.,d));
   p+=plantBend(vec3(bend.x,0.,bend.y),species.x<8.?1.:.92,uWet,0.);
 }
 p=root.xyz+tiltPlant(p-root.xyz);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 vec2 coord=vec2(position.x*sign(width),position.y)+.5;
 // Stagger transitions between neighbouring crowns, never whole hills.
 float h=clamp(elevation+species.w*.051,0.,1.);
 float t=smoothstep(.263,.454,h)+smoothstep(.799,.963,h);
 atlas=vec4(coord,species.x,t);
 float forward=pow(max(dot(-direction,uLight),0.),6.);
 float density=clamp(1.04-.0011*(centre.y+max(0.,cameraPosition.y)),.42,1.16);
 float trans=exp(-density*(.98+.42*forward)*uHazeDensity*max(0.,d-75.));
 airlight=(uHorizon*vec3(.76,.854,.91)+forward*.115*uSunColor)*(1.-trans);
 // Scanned canopy values already include local leaf and bough occlusion.
 // Macro slope and the sky drive the remaining direct and indirect light.
 float incidence=max(.0,dot(normalize(mix(slopeNormal,vec3(0.,1.,0.),.37)),uLight));
 vec3 light=vec3(.32,.4,.48)*(1.-.24*uTwilight)+1.26*incidence*uSunPower*uSunColor;${night ? `
 if(uNight>0.){
   float moon=max(.0,dot(normalize(mix(slopeNormal,vec3(0.,1.,0.),.37)),uMoonDir));
   light=mix(light,vec3(.032,.053,.093)+moon*vec3(.061,.098,.162)*uMoonPower
                   +uFlash*vec3(.43,.61,.95),uNight);
   airlight=mix(airlight,(uHorizon*vec3(.76,.854,.91)+uMoonPower*vec3(.013,.020,.038)
     *pow(max(0.,dot(-direction,uMoonDir)),8.))*(1.-trans),uNight);
 }` : ''}
 vec3 tint=vec3(.609+.175*species.w,.727+.065*species.w,.927-.132*species.w);
 sunlight=light*tint*species.z*trans*(1.-.16*uWet);
}`;
}
const fragment = crownGLSL+`
uniform sampler2D crowns;
varying vec3 coverage;
varying vec4 atlas;
varying vec3 sunlight,airlight;
void main(){
 float pixel;
 vec4 leaf=sampleCrown(crowns,atlas,pixel);
 leaf.a*=coverage.y;
 if(leaf.a<.065)discard;
 if(coverage.x<.999){
   float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   if(noise<1.-coverage.x)discard;
 }
 // The foot is shaded in profile. Looking straight down, both edges of
 // the crown receive light instead of a fixed dark stripe across the map.
 float crown=mix(.51+.54*smoothstep(.22,.83,atlas.y),.899,smoothstep(1.,2.,atlas.w));
 crown*=crownLight(atlas,pixel,coverage.z);
 gl_FragColor=vec4(airlight+leaf.rgb*crown*sunlight,leaf.a);
}`;

// Mark a 3 m clearance around building extents in a spatial hash. Querying
// every one of the 1,300+ house footprints per candidate would stall loading.
function occupiedLots() {
  const blocked = new Set();
  const address = (x, z) => x + 1024 + 2048 * (z + 1024);
  for (const ring of footprintRings()) {
    const xs = ring.map((a) => a[0]),
      zs = ring.map((a) => a[1]);
    const x0 = Math.floor((Math.min(...xs) - 3) / 4),
      x1 = Math.floor((Math.max(...xs) + 3) / 4);
    const z0 = Math.floor((Math.min(...zs) - 3) / 4),
      z1 = Math.floor((Math.max(...zs) + 3) / 4);
    if (x0 > 955 || z0 > 955 || x1 < -955 || z1 < -955) continue;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) blocked.add(address(x, z));
  }
  return (x, z) => blocked.has(address(Math.floor(x / 4), Math.floor(z / 4)));
}

// Use the triangles of the rendered DSM. At 3 km the radial steps are over
// 40 m apart, and a separate raster sample can leave a trunk hanging in air.
// Invert the 4-sided ring parameterisation to find the two local faces.
function terrainAt(scene, ground) {
  const p = scene.getObjectByName('真实高程 · 观山村山脊与林地')?.geometry?.attributes.position.array;
  const slope = new T.Vector3();
  function fallback(x, z) {
    const y = ground(x, z);
    slope.set(y - ground(x + 4, z), 4, y - ground(x, z + 4)).normalize();
    return y;
  }
  if (!p) return { sample: fallback, slope };
  function height(x, z, a, b, c) {
    const u = x - p[a],
      v = z - p[a + 2],
      ax = p[b] - p[a],
      az = p[b + 2] - p[a + 2],
      bx = p[c] - p[a],
      bz = p[c + 2] - p[a + 2];
    const inv = 1 / (ax * bz - bx * az),
      f = (u * bz - v * bx) * inv,
      g = (ax * v - az * u) * inv;
    if (f < -0.00001 || g < -0.00001 || f + g > 1.00001) return NaN;
    const ry = p[a + 1],
      ay = p[b + 1] - ry,
      by = p[c + 1] - ry;
    slope.set((az * by - ay * bz) * inv, 1, (ay * bx - ax * by) * inv).normalize();
    return ry + ay * f + by * g;
  }
  function sample(x, z) {
    const edge = Math.max(Math.abs(x), Math.abs(z));
    if (edge < 154) {
      const a = Math.floor(x * 0.5) * 2,
        b = Math.floor(z * 0.5) * 2,
        u = (x - a) * 0.5,
        v = (z - b) * 0.5;
      const low = ground(a, b),
        high = ground(a + 2, b + 2);
      const mid = u > v ? ground(a + 2, b) : ground(a, b + 2);
      const dx = u > v ? mid - low : high - mid,
        dz = u > v ? high - mid : mid - low;
      slope.set(-dx, 2, -dz).normalize();
      return low + dx * u + dz * v;
    }
    const face = z === edge ? 0 : x === edge ? 1 : -z === edge ? 2 : 3;
    const s = ((face === 0 ? x : face === 1 ? -z : face === 2 ? -x : z) * 154) / edge;
    const col = 154 * face + Math.min(153, Math.max(0, Math.floor((s + 154) * 0.5)));
    const radial = (edge / 154 - 1) * Math.sqrt(154 * 154 + s * s);
    const row = ringIndex(radial);
    for (let i = row; i <= Math.min(row + 1, ringRows-1); i++) {
      const a = 3 * (616 * i + col),
        b = 3 * (616 * i + ((col + 1) % 616));
      const first = height(x, z, a, a + 1848, b + 1848);
      if (Number.isFinite(first)) return first;
      const second = height(x, z, b + 1848, b, a);
      if (Number.isFinite(second)) return second;
    }
    return fallback(x, z);
  }
  return { sample, slope };
}
const makeCell = () => ({ roots: [], traits: [], normals: [], bounds: new T.Box3() });
const address = (x, z) => Math.round(x / 3) * 4096 + Math.round(z / 3);
function populate({ sample, slope }) {
  const occupied = occupiedLots(),
    cells = new Map(),
    avoid = new Set();
  const point = new T.Vector3();
  const { smoothstep } = T.MathUtils;
  let seed = 2517247;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function place(x, z, r, fill = null, bank = false) {
    x = Math.fround(x);
    z = Math.fround(z);
    if ((r < 95 && z > -54) || r > 3718 || (z > 22 && z < 153 && Math.abs(x) < 103)) return;
    if (Math.abs(x-424)<22&&Math.abs(z+226)<25)return;
    if ((!bank && landType(x, z) !== 10) || occupied(x, z) || courtOccupied(x, z, 2.5) || schoolOccupied(x,z,2.5) || heritageOccupied(x,z,2.8) || roadOccupied(x,z,.9)) return;
    const patch =
      0.5 +
      0.24 * Math.sin(0.063 * x + 0.042 * z) +
      0.19 * Math.cos(0.11 * x - 0.087 * z) +
      0.07 * Math.sin(0.133 * z + 0.162 * x);
    if (rand() < 0.034 + 0.16 * (1 - patch)) return;
    const edge =
      landType(x + 4, z) !== 10 ||
      landType(x - 4, z) !== 10 ||
      landType(x, z + 4) !== 10 ||
      landType(x, z - 4) !== 10;
    const kind = rand() + 0.31 * (patch - 0.5);
    const family = kind < 0.31 ? 0 : kind < 0.685 ? 1 : kind < 0.88 ? 2 : 3;
    const h =
      (7.1 + 5.4 * rand() + 3.15 * patch + (family === 3 ? 2.2 : 0)) *
      (edge ? 0.74 : 1) *
      (0.72 + 0.28 * smoothstep(r, 54, 99)) *
      (fill ? 0.91 : 1 + 0.143 * smoothstep(r, 820, 1900));
    const y = sample(x, z);
    if(bank && (slope.y<.235 || y< -9.71))return;
    let cell = fill;
    if (!cell) {
      const width = r < 950 ? 330 : 880;
      const key = Math.floor(x / width) + 32 * Math.floor(z / width) + (r < 950 ? 2048 : 0);
      cell = cells.get(key);
      if (!cell) {
        cell = makeCell();
        cells.set(key, cell);
      }
      if (r > 490) avoid.add(address(x, z));
    }
    // Leave the surrounding forest's seeded distribution unchanged.
    if (openGlade(x,z) || orchardReserve(x,z) || bambooReserve(x,z)||reserveWater(x,z,2.4)||
        (x>111&&x<188&&inCreek(x,z,9.15))) {
      for(let i=0;i<5;i++)rand();
      return;
    }
    cell.roots.push(x, y - 0.18, z, h);
    if(!fill)recordPlant('wood-'+family);
    cell.traits.push(
      4 * family + Math.floor(4 * rand()),
      (0.84 + 0.31 * rand()) * (rand() < 0.5 ? -1 : 1),
      0.64 + 0.48 * rand() + 0.14 * patch,
      2 * rand() - 1,
    );
    cell.normals.push(slope.x, slope.y, slope.z);
    cell.bounds.expandByPoint(point.set(x, y, z));
  }
  // The stable horizon layer uses coarser spacing outside the village.
  for (let r = 56; r < 3718;) {
    const step =
      4.05 +
      3.23 * smoothstep(r, 130, 980) +
      7.6 * smoothstep(r, 760, 1700) +
      6.8 * smoothstep(r, 1650, 3530);
    const n = Math.ceil((2 * Math.PI * r) / step),
      offset = rand();
    for (let j = 0; j < n; j++) {
      const a = ((j + offset + 0.82 * rand()) * Math.PI * 2) / n,
        dist = r + step * (rand() - 0.5);
      place(dist * Math.cos(a), dist * Math.sin(a), dist);
    }
    r += step;
  }
  // The artificial crater cuts through a few non-forest land-cover tiles.
  // Keep the horizon and all natural stands stable, then plant the bare
  // banks from a separate seed, leaving the inlet and jetty unobstructed.
  seed=17195;
  const packed=new Set();
  for(let i=0;i<458;i++){
    const bearing=rand()*Math.PI*2;
    if(Math.abs(bearing-dockAngle)<.097||Math.abs(bearing-3.393)<.14)continue;
    const r=1.033+.396*rand()**1.41;
    const cluster=3+Math.floor(rand()*8);
    for(let j=0;j<cluster;j++){
      const {x,z}=shore(bearing+(rand()-.5)*.086,r+(rand()-.5)*.075);
      if(x<210||landType(x,z)===10&&rand()>.12)continue;
      const key=address(x,z);
      if(packed.has(key))continue;
      packed.add(key);
      place(x,z,Math.hypot(x,z),null,true);
    }
  }
  // Separate seeded clumps above the mouth. Keep a sightline along the
  // creek, and leave the village field, roads and buildings clear.
  seed=31087;
  for(let i=0;i<42;i++){
    const cx=83+rand()*63,cz=141+rand()*50;
    for(let j=0;j<7;j++){
      const x=cx+(rand()-.5)*14,z=cz+(rand()-.5)*12,key=address(x,z);
      if(x<80||z<137||packed.has(key)||inCreek(x,z,11)||landType(x,z)===10)continue;
      packed.add(key);
      place(x,z,Math.hypot(x,z),null,true);
    }
  }
  // Additional stems grow only within a sliding, terrain-locked square.
  // The random stream belongs to the world cell, not the camera path.
  let cache = new Map();
  function tile(x0, z0) {
    const fill = makeCell();
    if ((Math.abs(x0) + 8) ** 2 + (Math.abs(z0) + 8) ** 2 < (490 / 6) ** 2) return fill;
    for (let i = x0 - 8; i < x0 + 8; i++)
      for (let j = z0 - 8; j < z0 + 8; j++) {
        seed = (Math.imul(i, 15773327) ^ Math.imul(j, 744301927) ^ 127481) >>> 0;
        const x = (i + 0.09 + 0.82 * rand()) * 6,
          z = (j + 0.09 + 0.82 * rand()) * 6;
        const r = Math.hypot(x, z);
        if (rand() > 0.914 * smoothstep(r, 490, 1450) || avoid.has(address(x, z))) continue;
        place(x, z, r, fill);
      }
    return fill;
  }
  // Reuse the overlapping tiles. Ordinary flight replaces just one row
  // instead of repopulating the entire camera neighbourhood every 96 m.
  function nearby(x0, z0, geo) {
    const next = new Map(),
      box = new T.Box3();
    let count = 0;
    for (let x = x0 - 48; x <= x0 + 48; x += 16) {
      for (let z = z0 - 48; z <= z0 + 48; z += 16) {
        const key = x * 4096 + z;
        const data = cache.get(key) ?? tile(x, z);
        next.set(key, data);
        if (!data.roots.length) continue;
        geo.attributes.root.array.set(data.roots, 4 * count);
        geo.attributes.species.array.set(data.traits, 4 * count);
        geo.attributes.slopeNormal.array.set(data.normals, 3 * count);
        count += data.roots.length / 4;
        box.union(data.bounds);
      }
    }
    cache = next;
    geo.instanceCount = count;
    if (!count) return;
    for (const name of ['root', 'species', 'slopeNormal']) {
      const attr = geo.getAttribute(name);
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, count * attr.itemSize);
      attr.needsUpdate = true;
    }
    box.expandByScalar(23).getBoundingSphere(geo.boundingSphere);
  }
  return { cells, nearby };
}

const vec = (...xyz) => new T.Vector3(...xyz),
  up = vec(0, 1, 0),
  tau = 2 * Math.PI;
// Reuse the measured canopy distributions of the two full resolution trees.
// One terminal per occupied voxel keeps the near forest inexpensive.
function terminals(name, scale) {
  const data = tiles[name],
    header = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 0, 640)));
  const buckets = new Map();
  let offset = 640;
  for (const { type, n, m } of header) {
    if (type !== 'leaves') {
      offset += 16 * n + 2 * m;
      continue;
    }
    const positions = new Int16Array(data, offset, 3 * n);
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i] / scale,
        y = positions[i + 1] / scale,
        z = positions[i + 2] / scale;
      const k = Math.floor(x * 5.68) + 32 * Math.floor(y * 5.68) + 1024 * Math.floor(z * 5.68);
      let cell = buckets.get(k);
      if (!cell) {
        cell = { pos: vec(), n: 0 };
        buckets.set(k, cell);
      }
      cell.pos.x += x;
      cell.pos.y += y;
      cell.pos.z += z;
      cell.n++;
    }
    break;
  }
  return Array.from(buckets.values(), (c) => c.pos.divideScalar(c.n));
}
function prototype(family) {
  let seed = 982709 + 278045 * family;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const bucket = () => ({ p: [], uv: [], index: [], color: [] }),
    wood = bucket(),
    leaves = bucket();
  const pine = family >= 2,
    fir = family === 3;
  function join(g, a, b, c, d) {
    g.index.push(a, b, c, a, c, d);
  }
  function limb(path, r, tip, n) {
    const phase = random();
    let along = phase,
      tangent = vec(1, 0, 0.23);
    for (let k = 0; k < path.length; k++) {
      const p = path[k],
        t = k / (path.length - 1);
      const dir = path[Math.min(k + 1, path.length - 1)]
        .clone()
        .sub(path[Math.max(0, k - 1)])
        .normalize();
      tangent.addScaledVector(dir, -tangent.dot(dir)).normalize();
      if (k) along += p.distanceTo(path[k - 1]) * 8;
      for (let j = 0; j <= n; j++) {
        const a = (j * tau) / n;
        const radius = (r + (tip - r) * t) * (1 + 0.094 * Math.sin(3 * a + phase));
        const q = p.clone().addScaledVector(tangent.clone().applyAxisAngle(dir, a), radius);
        const i = wood.p.length / 3;
        wood.p.push(q.x, q.y, q.z);
        wood.uv.push(phase + (j / n) * Math.min(1, 63 * r), along);
        const kLight = 0.54 + 0.36 * T.MathUtils.smoothstep(p.y, -0.008, 0.31);
        wood.color.push(kLight * 0.88, kLight, kLight * 1.2);
        if (j && k) join(wood, i - n - 2, i - n - 1, i, i - 1);
      }
    }
  }
  function shoot(origin, axis, length, roll, tone) {
    const k = Math.floor(random() * 16);
    const tangent = axis
      .clone()
      .cross(Math.abs(axis.y) > 0.91 ? vec(1, 0, 0) : up)
      .normalize()
      .applyAxisAngle(axis, roll);
    const tipAngle = (random() - 0.5) * 1.08;
    const size = length * (pine ? 0.265 : 0.308);
    const shade = tone * (0.72 + 0.41 * random());
    for (let j = 0; j <= 2; j++) {
      const t = j * 0.5,
        offset = origin.clone().addScaledVector(axis, length * t);
      offset.y += length * t * t * (fir ? -0.26 : pine ? 0.18 : -0.155);
      const wing = tangent.clone().applyAxisAngle(axis, tipAngle * t);
      for (const s of [-1, 1]) {
        const q = offset.clone().addScaledVector(wing, s * size * (j === 0 ? 0.36 : 1));
        leaves.p.push(q.x, q.y, q.z);
        if (pine)
          leaves.uv.push(([139, 130, 121][j] + s * [28, 95, 91][j]) / 1024, 1 - [448, 221, 33][j] / 1024);
        else leaves.uv.push(((k % 8) + 0.5 + s * 0.5) / 8, 1 - (Math.floor(k / 8) + 1 - t) / 2);
        const light = shade * (0.56 + 0.63 * t);
        leaves.color.push(
          light * (fir ? 0.56 : pine ? 1.06 : 0.71),
          light * (fir ? 1.24 : pine ? 1.83 : 0.923),
          light * (pine ? 0.72 : 0.932),
        );
      }
      if (j) {
        const i = leaves.p.length / 3;
        join(leaves, i - 4, i - 3, i - 1, i - 2);
      }
    }
  }
  const height = pine ? 0.986 : 0.772;
  const trunk = [vec(0, -0.077, 0), vec()];
  for (let j = 1; j <= 8; j++) {
    const k = j / 8,
      lean = (pine ? 0.017 : 0.053) * k;
    trunk.push(vec(lean * Math.sin(k * 4.31), height * k, lean * Math.cos(k * 3.41)));
  }
  const base = family === 0 ? 0.016 : family === 1 ? 0.037 : fir ? 0.015 : 0.019;
  limb(trunk, base, 0.003, 10);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + family;
    const q = vec(Math.cos(a), 0, Math.sin(a));
    limb(
      [
        vec(0, 0.036, 0),
        q.clone().multiplyScalar(base * 1.33),
        q.multiplyScalar(base * 3.82).addScaledVector(up, -0.041),
      ],
      base * 0.64,
      0.002,
      5,
    );
  }
  if (pine) {
    // In closed stands the shaded lower branches have shed most needles.
    // Keep the fir skirts lower than the pines and leave clear bole at eye level.
    for (let ring = 1; ring < 8; ring++) {
      const y = (ring - 1) / 7;
      const start = trunk[ring + 1].clone().lerp(trunk[ring + 2], 0.79);
      for (let i = 0; i < 5; i++) {
        const a = ring * 2.4 + i * 1.257 + 0.52 * random(),
          d = vec(Math.cos(a), 0, Math.sin(a));
        const width = (fir ? 0.151 : 0.226) * Math.pow(1 - y, 0.68) * (0.79 + 0.39 * random());
        const q = start
          .clone()
          .addScaledVector(d, width)
          .addScaledVector(up, (fir ? -0.25 : 0.26) * width);
        const mid = start
          .clone()
          .lerp(q, 0.48)
          .addScaledVector(up, (random() - 0.62) * 0.036);
        limb([start, mid, q], 0.006, 0.001, 3);
        if (ring === 1 && !fir) continue;
        for (let j = 0; j < 6; j++) {
          const offset = mid.clone().lerp(q, j / 5);
          const axis = d
            .clone()
            .applyAxisAngle(up, (j % 2 ? 1 : -1) * random() * 1.12)
            .addScaledVector(up, (fir ? -0.64 : 0.27) + random())
            .normalize();
          shoot(offset, axis, (0.095 + random() * 0.077) * (1 - 0.37 * y), 2.33 * j + ring, 0.84 + 0.3 * y);
        }
      }
    }
  } else {
    const points = terminals(family ? 'sapling' : 'canopy', 6000 * (family ? 5.02 : 4.54));
    const sections = Array.from({ length: 16 }, () => []);
    for (const p of points) {
      // The source trees grow in the open. Under competition the living
      // crown retreats upward while the highest shoots retain their height.
      p.y += 0.16 * (1 - p.y);
      const angle = Math.floor(((Math.atan2(p.z, p.x) + Math.PI) * 8) / tau) % 8;
      sections[angle + (p.y > 0.686 ? 8 : 0)].push(p);
    }
    for (const group of sections) {
      if (!group.length) continue;
      const mid = group.reduce((a, b) => a.add(b), vec()).divideScalar(group.length);
      const fork = trunk[Math.max(2, Math.min(8, Math.floor(mid.y * 10) - 1))];
      const end = fork.clone().lerp(mid, 0.62);
      const elbow = fork.clone().lerp(end, 0.48).addScaledVector(up, -0.029);
      limb([fork, elbow, end], base * 0.526, base * 0.186, 5);
      for (const p of group) {
        const knot = end.clone().lerp(p, 0.65);
        limb([end, knot], base * 0.183, 0.0012, 3);
        const d = p.clone().sub(end).normalize();
        for (let j = 0; j < 4; j++) {
          const a = 2.4 * j + random() * 0.67;
          const axis = d
            .clone()
            .add(vec(0.75 * Math.cos(a), random() - 0.2, 0.75 * Math.sin(a)))
            .normalize();
          shoot(knot, axis, 0.137 + 0.107 * random(), a, 0.71 + 0.45 * p.y);
        }
      }
    }
  }
  return [wood, leaves].map((data) => {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(data.p, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(data.uv, 2));
    geo.setAttribute('color', new T.Float32BufferAttribute(data.color, 3));
    geo.setIndex(data.index);
    geo.computeVertexNormals();
    return geo;
  });
}

export function woodland(scene, ground) {
  const texture = tiles['forest-crowns'];
  if (!texture || !coverPixels()) return () => {};
  const { cells, nearby } = populate(terrainAt(scene, ground));
  const damage=vegetationDamage(scene), shifted=new Map();
  const locate=(x,z)=>x+'/'+z;
  let fallingUntil=0;
  function register(g,fill){
    const roots=g.attributes.root.array;
    const shade=g.attributes.fallPose;
    let indexed,count=-1;
    const lookup=i=>{
      const k=i*4,a=shade.array;
      return a[k+2]>0?{dx:a[k],dz:a[k+1],angle:a[k+2],start:a[k+3]}:null;
    };
    function write(i,fall){
      shade.setXYZW(i,fall.dx,fall.dz,fall.angle,fall.start);
      shade.addUpdateRange(i*4,4);shade.needsUpdate=true;
    }
    g.userData.getFall=lookup;
    damage.addSource((x0,z0,x1,z1,visit,low,high)=>{
      const bounds=g.boundingSphere,c=bounds.center,r=bounds.radius;
      if(!g.instanceCount||c.x+r<x0||c.x-r>x1||c.z+r<z0||c.z-r>z1||c.y+r<low||c.y-r>high)return;
      if(!indexed||count!==g.instanceCount){
        count=g.instanceCount;indexed=packedPlants(roots,count);
      }
      indexed(x0,z0,x1,z1,i=>{
        const k=i*4,x=roots[k],y=roots[k+1],z=roots[k+2],h=roots[k+3];
        if(x<x0||x>x1||z<z0||z>z1||y<low||y>high)return;
        visit({x,y,z,h,fall:lookup(i),getFall:()=>fill?shifted.get(locate(x,z)):lookup(i),setFall(fall){
          if(fill)shifted.set(locate(x,z),fall);
          write(i,fall);
          fallingUntil=Math.max(fallingUntil,fall.start+fallSeconds);
        }});
      });
    });
    return ()=>{
      indexed=null;
      shade.array.fill(0);
      shade.clearUpdateRanges();
      for(let i=0;i<g.instanceCount;i++){
        const k=i*4,fall=shifted.get(locate(roots[k],roots[k+2]));
        if(fall)shade.setXYZW(i,fall.dx,fall.dz,fall.angle,fall.start);
      }
      if(g.instanceCount){shade.addUpdateRange(0,g.instanceCount*4);shade.needsUpdate=true}
    };
  }
  const hasModels = !!(
    tiles.canopy &&
    tiles.sapling &&
    tiles.bark &&
    tiles['plant-shoots'] &&
    tiles.pine_tree_01
  );
  const range = hasModels ? (typeof innerWidth === 'number' && innerWidth < 760 ? 21 : 28) : 0;
  const detail={value:new T.Vector2(range,0)};
  const plane = new T.PlaneGeometry(1, 1);
  const surface = (fill) =>
    skyVariant(scene, new T.ShaderMaterial({
      alphaToCoverage:true,
      uniforms: {
        ...air,
        crowns: { value: texture },
        uWoodDetail: detail,
        plantTime: damage.clock,
        localFill: { value: fill ? 1 : 0 },
      },
      fragmentShader: fragment,
    }), canopyLight);
  const base = surface(false);
  const groups = [];
  function create(data, fill) {
    const geo = new T.InstancedBufferGeometry();
    geo.index = plane.index;
    geo.setAttribute('position', plane.attributes.position);
    for (const [key, n, list] of [
      ['root', 4, data.roots],
      ['species', 4, data.traits],
      ['slopeNormal', 3, data.normals],
    ]) {
      const attr = new T.InstancedBufferAttribute(new Float32Array(fill ? 12544 * n : list), n);
      if (fill) attr.setUsage(T.DynamicDrawUsage);
      geo.setAttribute(key, attr);
    }
    geo.instanceCount = data.roots.length / 4;
    const poses=new T.InstancedBufferAttribute(new Float32Array((fill?12544:geo.instanceCount)*4),4);
    geo.setAttribute('fallPose',poses.setUsage(T.DynamicDrawUsage));
    geo.userData.refreshFalls=register(geo,fill);
    geo.boundingSphere = data.bounds.expandByScalar(23).getBoundingSphere(new T.Sphere());
    const mesh = new T.Mesh(geo, fill ? surface(true) : base);
    mesh.name = fill ? '观山村 · 行进林地' : '观山村 · 林地冠层';
    mesh.raycast = () => {};
    mesh.visible = !fill;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    groups.push(mesh);
    return mesh;
  }
  for (const data of cells.values()) create(data, false);
  const fill = create(makeCell(), true);
  const models = hasModels ? closeTrees(scene, detail) : null;
  if(models)scene.userData.addWoodlandBelt=models.addBelt;
  const last = vec(Infinity, Infinity, Infinity);
  let lastFallTime=-1,lastRevision=damage.revision;
  let gx = Infinity,
    gz = Infinity,
    previousFocus = 0;
  function update(t, camera) {
    if (!camera || camera.isOrthographicCamera) return;
    const p = camera.position;
    // A zoom can leave the camera centre fixed. The shader sees continuous
    // changes; the CPU list has a two-metre margin to avoid re-uploading
    // matrices on every small movement of the lens.
    const focus=T.MathUtils.smoothstep(camera.projectionMatrix.elements[5],2.9,8.7);
    detail.value.y=focus;
    if(lastRevision!==damage.revision){
      lastRevision=damage.revision;
      fallingUntil=Math.max(fallingUntil,damage.clock.value+fallSeconds);
    }
    const falling=lastFallTime<fallingUntil&&fallingUntil>0;
    if (!falling && last.distanceToSquared(p) < 2.25 && Math.abs(focus-previousFocus)<.044) return;
    lastFallTime=damage.clock.value;
    previousFocus=focus;
    last.copy(p);
    const x = Math.round(p.x / 96) * 16,
      z = Math.round(p.z / 96) * 16;
    if (gx !== x || gz !== z) {
      gx = x;
      gz = z;
      nearby(x, z, fill.geometry);
      fill.geometry.userData.refreshFalls();
      fill.visible = fill.geometry.instanceCount > 0;
    }
    models?.(groups, p, damage.clock.value);
  }
  return update;
}

// The regional terrain shader has no shadow-map pass. Lay a small, soft
// contact shadow tangent to the same terrain triangle as each root.
function rootShade(scene, capacity, detail) {
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
  geo.instanceCount = 0;
  const foot = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  const plane = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  geo.setAttribute('foot', foot.setUsage(T.DynamicDrawUsage));
  geo.setAttribute('slope', plane.setUsage(T.DynamicDrawUsage));
  const mesh = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      uniforms: { uWoodDetail:detail },
      vertexShader: woodlandDetailGLSL+`
      attribute vec4 foot,slope;
      varying vec2 xy;
      varying float fade;
      void main() {
        xy=position.xy;
        vec2 delta=vec2(xy.x,-xy.y)*foot.w;
        vec3 at=foot.xyz+vec3(delta.x,.192+dot(delta,slope.xy),delta.y);
        float d=distance(cameraPosition,foot.xyz+vec3(0.,slope.z*.5,0.));
        float limit=woodLimit(slope.z,slope.w);
        fade=1.-smoothstep(limit-8.,limit,d);
        gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
      }`,
      fragmentShader: `
      varying vec2 xy;
      varying float fade;
      void main() {
        float r2=dot(xy,xy);
        float a=.54*exp(-25.*r2)+.24*(1.-smoothstep(.01,1.,r2));
        gl_FragColor=vec4(.002,.003,.001,fade*a);
      }`,
    }),
  );
  mesh.name = '山林 · 根部遮蔽';
  mesh.raycast = () => {};
  mesh.visible = mesh.frustumCulled = mesh.matrixAutoUpdate = false;
  scene.add(mesh);
  return {
    add(j, x, y, z, width, height, phase, normal) {
      const inv = -1 / Math.max(0.2, normal.y);
      foot.setXYZW(j, x, y, z, width * 0.139);
      plane.setXYZW(j, normal.x * inv, normal.z * inv, height, phase);
    },
    finish(n) {
      geo.instanceCount = n;
      mesh.visible = n > 0;
      if (n) foot.needsUpdate = plane.needsUpdate = true;
    },
  };
}

// Mountain belts already own their instance arrays. Only index their offsets
// in local cells, then borrow the village's close trees while passing a belt.
// Tile transforms are rigid; test the distance in tile space before rotating
// any roots into the village frame. The ski route owns its own 3D spruces.
function nearbyBelt(tile,g,extent) {
  const position=g.attributes.root.array,kind=g.attributes.kind.array;
  tile.group.updateMatrix();
  const world=tile.group.matrix.clone(),inverse=world.clone().invert();
  const bounds=new T.Box3(),cells=new Map(),eye=vec(),point=vec(),normal=vec();
  for(let k=0;k<position.length;k+=4){
    const x=position[k],z=position[k+2];
    const key=Math.floor(x/96)*2048+Math.floor(z/96);
    let cell=cells.get(key);
    if(!cell){cell={bounds:new T.Box3(),offsets:[]};cells.set(key,cell)}
    cell.offsets.push(k);
    point.set(x,position[k+1]+.47*position[k+3],z);
    cell.bounds.expandByPoint(point);
    bounds.expandByPoint(point);
  }
  return (camera,enqueue,time)=>{
    eye.copy(camera).applyMatrix4(inverse);
    if(bounds.distanceToPoint(eye)>extent)return;
    for(const cell of cells.values()){
      if(cell.bounds.distanceToPoint(eye)>extent)continue;
      for(const k of cell.offsets){
        const x=position[k],z=position[k+2],h=position[k+3];
        point.set(x,position[k+1]+.47*h,z);
        const d2=point.distanceToSquared(eye);
        if(d2>=extent*extent)continue;
        const j=k*.75,index=kind[j],phase=.5*(index%4)-.75;
        point.applyMatrix4(world);
        // The cards sink into the hillside at their base. Keep the trunk
        // aligned with the same centre, and its contact shadow on the slope.
        let foot=point.y-h*.5;
        if(d2<45*45){
          foot=tile.height(x,z)-.18;
          normal.set(tile.height(x-.5,z)-tile.height(x+.5,z),1,
                     tile.height(x,z-.5)-tile.height(x,z+.5)).transformDirection(world);
        }
        enqueue(point.x,point.y-h*.5,point.z,h,1.06,index,phase,kind[j+2],d2,normal,foot,g.userData.getFall(k/4),time);
      }
    }
  };
}

// Fade to real trunk, limb and curved shoot meshes over eight metres. The
// complementary masks avoid transparent sorting and double-dark transitions.
function closeTrees(scene, detail) {
  const capacity = 192;
  const shade = rootShade(scene, capacity * 4, detail);
  const matrix = new T.Matrix4(), standing=new T.Matrix4(),
    color = new T.Color(),
    scale = vec(),
    point = vec();
  const batches = [];
  for (let family = 0; family < 4; family++) {
    const data = prototype(family);
    const phase = new T.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(T.DynamicDrawUsage);
    const meshes = data.map((g, i) => {
      g.setAttribute('phase', phase);
      const key = i === 0 ? 'bark' : family < 2 ? 'plant-shoots' : 'pine_tree_01';
      const response=i===0?foliage.bark:family<2?foliage.stalk:foliage.needle;
      const map = tiles[key],
        alphaMap = tiles[key + '-alpha'] ?? null;
      const mask = { map, alphaMap, alphaTest: i === 0 ? 0 : family < 2 ? 0.297 : 0.235, side: T.DoubleSide };
      const mat = new T.MeshStandardMaterial({
        ...mask,
        alphaToCoverage: i!==0,
        vertexColors: true,
        roughness: i === 0 ? 0.961 : 0.784,
        normalMap: tiles[key + '-n'] ?? null,
        normalScale: new T.Vector2(0.73, 0.73),
      });
      mat.name = key + '-forest';
      const depth = new T.MeshDepthMaterial({ ...mask, depthPacking: T.RGBADepthPacking });
      for (const surface of [mat, depth]) {
        surface.customProgramCacheKey = () => key + '-hillside-' + (surface === depth);
        surface.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, air, { uWoodDetail:detail,uWoodFlex:{value:family>=2?foliage.needle.flex:1} });
          const shadow = surface === depth;
          shader.vertexShader =
            gustGLSL + plantWindGLSL + woodlandDetailGLSL +
            'attribute float phase; uniform float uWet,uWoodFlex; varying float mix3D; varying vec3 vHillTree;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
          vec3 centre=instanceMatrix[3].xyz;
          mat3 basis=mat3(instanceMatrix);
          float height=length(basis[1]);
          vHillTree=centre+basis*position;
          float weight=smoothstep(.02,1.,position.y);
          vec3 movement=flutter(vHillTree,height*.0108*weight,${i === 0 ? '0.' : '.013*weight'});
          movement=plantBend(movement,uWoodFlex,uWet,0.);
          vec3 sq=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
          transformed+=transpose(basis)*movement/sq;
          float d=distance(cameraPosition,centre+vec3(0.,height*.5,0.));
          float edge=woodLimit(height,phase);
          mix3D=${shadow ? '1.' : '1.-smoothstep(edge-8.,edge,d)'};
        `,
            );
          if (shadow) return;
          protectRideView(shader);
          shader.fragmentShader =
            wetnessGLSL + plantSurfaceGLSL +
            'uniform float uWet,uSunPower; uniform vec3 uLight,uSunColor; varying float mix3D; varying vec3 vHillTree;\n' +
            shader.fragmentShader
              .replace(
                '#include <alphatest_fragment>',
                `#include <alphatest_fragment>
           float coverage=mix3D;
           ${
             i === 0
               ? ''
               : `vec3 toLens=cameraPosition-vHillTree;
           coverage*=smoothstep(.1444,.7744,dot(toLens,toLens));`
           }
           if(coverage<.999&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=coverage)discard;
           float water=plantFilm(surfaceWater(vHillTree,uWet),${response.retain});
           diffuseColor.rgb*=1.-.23*water;`,
              )
              .replace(
                '#include <roughnessmap_fragment>',
                `#include <roughnessmap_fragment>
           roughnessFactor=plantRoughness(roughnessFactor,water,${response.wetRoughness});`,
              )
              .replace(
                '#include <aomap_fragment>',
                `#include <aomap_fragment>
           float shade=cloudTransmission(vHillTree);
           reflectedLight.directDiffuse*=shade;
           reflectedLight.directSpecular*=shade;
           ${i === 0 ? '' : `float glow=plantTranslucence(normal,mat3(viewMatrix)*uLight,uSunPower,${response.scatter});
           reflectedLight.indirectDiffuse+=diffuseColor.rgb*shade*(.10*uSunPower+glow*uSunColor);`}`,
              );
          if(i){
            leafCoverage(shader,family>=2);
            leafRelief(shader,'.00034*diffuseColor.g');
            filterLeafGloss(shader);
          }
        };
      }
      const mesh = new T.InstancedMesh(g, mat, capacity);
      mesh.customDepthMaterial = depth;
      mesh.name = i === 0 ? '山林 · 枝干' : '山林 · 叶簇';
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.count = 0;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    });
    batches.push({ meshes, phase, count: 0, tips: woodlandBoughs(scene,data[1],family,detail) });
  }
  const extent=92,belts=[],normal=vec();
  let shadeCount=0;
  function enqueue(x,y,z,height,spread,index,phase,gain,distance2,slope,foot=y,fall,time){
    const limit=woodLimit(detail.value,height,phase);
    const batch=batches[Math.floor(index/4)];
    const width=Math.abs(spread)*height;
    const yaw=(index%4)*1.667+phase*.52;
    matrix.makeRotationY(yaw).scale(scale.set(width,height,width)).setPosition(point.set(x,y,z));
    if(fall)tiltPlant(matrix,standing.copy(matrix),fallAngle(fall,time),fall);
    color.setRGB(1+.21*phase,1+.052*phase,1-.146*phase).multiplyScalar(gain);
    if(distance2>(limit-10)**2)batch.tips.add(matrix,color,phase);
    if(distance2>=(limit+2)**2||batch.count>=capacity)return;
    const j=batch.count++;
    batch.phase.setX(j,phase);
    if(!fall)shade.add(shadeCount++,x,foot,z,width,height,phase,slope);
    for(const mesh of batch.meshes){
      mesh.setMatrixAt(j,matrix);
      mesh.setColorAt(j,color);
    }
  }
  function update(tiles, camera, time) {
    shadeCount=0;
    for (const batch of batches) {batch.count = 0;batch.tips.begin()}
    for (const group of tiles) {
      const g = group.geometry;
      if (!group.visible || g.boundingSphere.distanceToPoint(camera) > extent) continue;
      const pos = g.attributes.root.array,
        traits = g.attributes.species.array;
      for (let k = 0; k < 4 * g.instanceCount; k += 4) {
        const x = pos[k],
          y = pos[k + 1],
          z = pos[k + 2],
          height = pos[k + 3];
        const dx = x - camera.x,
          dz = z - camera.z,
          dy = y + height * 0.5 - camera.y;
        const distance2=dx*dx+dy*dy+dz*dz;
        if (distance2 >= extent * extent) continue;
        normal.fromArray(g.attributes.slopeNormal.array,k*.75);
        enqueue(x,y,z,height,traits[k+1],traits[k],traits[k+3],traits[k+2],distance2,normal,y,g.userData.getFall(k/4),time);
      }
    }
    for(const belt of belts)belt(camera,enqueue,time);
    shade.finish(shadeCount);
    for (const { meshes, phase, count, tips } of batches) {
      tips.end();
      if (count) phase.needsUpdate = true;
      for (const mesh of meshes) {
        mesh.count = count;
        mesh.visible = count > 0;
        if (!count) continue;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    }
  }
  update.addBelt=(tile,g)=>{
    belts.push(nearbyBelt(tile,g,extent));
    return detail;
  };
  return update;
}

