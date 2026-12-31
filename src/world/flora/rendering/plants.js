import {vegetationDamage} from '../application/vegetation-damage.js';
import {fallVertices} from './plant-fall.js';
import {recordPlant} from '../../../features/gallery/domain/catalogue.js';
import * as T from 'three';
import { quad, patch, rod, tint, pick, V, range, pi, tau, rnd, sides, mats, scene, trackVertices, worldPoint } from '../../graphics/model.js';
import { tiles, surface } from '../../graphics/surfaces.js';
import { shootTexture } from './plant-textures.js';

// Keep using the usual model batches so origin() applies to the whole plant,
// including grass tucked into the stairs. The shared materials also drive the
// alpha cutout and wind deformation in attachShadow().
export function nursery() {
  // Collision and terrain checks build the same batches without a renderer.
  if (typeof document === 'undefined' || !tiles.bark?.image) return;
  for (const key of ['sapling-leaves', 'shrub_02', 'shrub_03', 'grass_medium_02']) {
    // A streaming texture is a stable material reference, even while
    // the last grass pixels decode. No readback is needed here.
    if (!tiles[key] || !tiles[key + '-alpha']) return;
  }
  const leafy = tiles['plant-shoots'] ?? shootTexture();
  for (const [name, key] of [
    ['leaf', null],
    ['ivy', 'sapling-leaves'],
    ['weed', 'grass_medium_02'],
  ]) {
    const map = key ? tiles[key] : leafy;
    const mat = surface(name, mats);
    mats[name] = mat.map = map;
    if (name === 'leaf') mat.color.setRGB(0.813, 1.01, 1.18);
    else if (name === 'ivy') mat.color.setRGB(0.95, 1.23, 1.16);
    else mat.color.setRGB(1, 1, 1);
    mat.alphaMap = key ? tiles[key + '-alpha'] : null;
    mat.alphaTest = name === 'weed' ? 0.32 : 0.36;
    mat.alphaToCoverage = true;
    mat.normalMap = key ? tiles[key + '-n'] : null;
    mat.normalScale.setScalar(0.72);
    mat.needsUpdate = true;
  }
}

const ivyLeaves = [
  [4, 5, 79, 205, 47, 46],
  [80, 6, 177, 196, 140, 140],
  [180, 16, 251, 182, 211, 209],
  [260, 20, 338, 182, 305, 297],
  [351, 4, 422, 210, 384, 362],
  [5, 315, 97, 499, 46, 44],
  [105, 289, 187, 502, 161, 143],
  [208, 300, 293, 505, 251, 256],
];
const sky = V(0, 1, 0);
// quad() consumes each point synchronously. The two independent scratch
// sets let a shoot add an individual leaf without touching its own axes.
const leafAxes=[V(),V(),V(),V()];
const leafPoints=Array.from({length:6},()=>[0,0,0]);
function lamina(root, a, size, angle, shade, shape, roll, swell) {
  const [left, top, right, bottom, stem, tip] = ivyLeaves[shape];
  const ca=Math.cos(a),sa=Math.sin(a),tilt=Math.cos(angle);
  const axis = leafAxes[0].set(ca * tilt, Math.sin(angle), sa * tilt);
  const e = leafAxes[1].set(-sa, 0, ca).applyAxisAngle(axis, roll);
  const n = leafAxes[2].copy(e).cross(axis).normalize();
  const pt = (index,u,t,wave) =>
    leafAxes[3].copy(root)
      .addScaledVector(axis, size * t)
      .addScaledVector(e, ((size * (u - stem - (tip - stem) * t)) / (bottom - top)) * swell)
      .addScaledVector(n, size * (0.386 * t * (1 - t) - 0.108 * t * t
        + .26 * (u-stem) / (bottom-top) * t * wave))
      .toArray(leafPoints[index]);
  for(let i=0;i<3;i++){
    const t=i*.5,wave=Math.sin(shape*2.17+roll+.76*t);
    pt(2*i,left,t,wave);
    pt(2*i+1,right,t,wave);
  }
  for (let j = 0; j < 2; j++) {
    const t = j * 0.5,
      q = t + 0.5;
    quad(
      leafPoints[2*j],
      leafPoints[2*j+1],
      leafPoints[2*j+3],
      leafPoints[2*j+2],
      tint(shade, 0.71 + 0.48 * t),
      'ivy',
      (right - left) / 512,
      (bottom - top) / 1024,
      left / 512,
      1 - (bottom + (top - bottom) * t) / 512,
      tint(shade, 0.71 + 0.48 * q),
    );
  }
}
export function blade(x, y, z, a, size, angle, color) {
  vegetationDamage(scene).addLow('vine',...worldPoint(x,y-size*.32,z),size*1.05,size*.85);
  lamina(V(x, y, z), a, size, angle, color, Math.floor(rnd() * 8), range(-0.65, 0.65), range(0.86, 1.32));
}

// Real leafy shoots grow out of a common woody base. Bend and twist each
// shoot independently. Near tips use individual curved leaves, with the
// petiole at the correct location on the scanned leaf rather than at UV 0.5.
const shootAxes=Array.from({length:8},()=>V());
const shootPoints=Array.from({length:6},()=>[0,0,0]);
function shoots(base, r, col, count, canopy) {
  const phase = range(0, tau);
  const c = new T.Color(col);
  const value = Math.min(1.3, 0.64 + 1.88 * c.g);
  const tone = new T.Color(0.84 + 1.34 * c.r, 0.86 + 1.24 * c.g, 0.79 + 2.84 * c.b).multiplyScalar(value);
  const near = !canopy && Math.abs(base.x) < 44 && Math.abs(base.z) < 49;
  for (let i = 0; i < count; i++) {
    // Ten samples per axis preserve deterministic planting elsewhere.
    const a = phase + i * 2.39996 + range(-0.46, 0.46),
      t = (i + rnd()) / count;
    const length = r * range(0.79, 1.22);
    const spread = length * (0.205 + 0.93 * Math.sqrt(t)) * range(0.82, 1.06);
    const rise = length * (1.29 - (canopy ? 1.37 : 0.92) * t) * range(0.8, 1.21);
    const twist = range(-1.31, 1.31),
      turn = range(-0.32, 0.31);
    const roll = range(-0.57, 0.57),
      shape = Math.floor(rnd() * 16);
    const light = range(0.75, 1.23);
    const d = shootAxes[0].set(Math.cos(a), 0, Math.sin(a)),
      right = shootAxes[1].set(-d.z, 0, d.x);
    const mid = shootAxes[2].copy(base)
      .addScaledVector(d, spread * 0.395)
      .addScaledVector(right, turn * length * 0.44)
      .addScaledVector(sky, rise * 0.56);
    const end = shootAxes[3].copy(base)
      .addScaledVector(d, spread)
      .addScaledVector(right, turn * length)
      .addScaledVector(sky, rise);
    const axis = shootAxes[4].copy(end).sub(base).normalize();
    const side = right.applyAxisAngle(axis, roll);
    const baseDir = shootAxes[5].copy(side).applyAxisAngle(axis, -twist * 0.31);
    const tipDir = shootAxes[6].copy(side).applyAxisAngle(axis, twist * 0.73);
    const width = length * (canopy ? 0.334 : 0.293);
    const p = (i,q,e,k) => shootAxes[7].copy(q).addScaledVector(e,k*width).toArray(shootPoints[i]);
    const u = (shape % 8) / 8,
      v = shape < 8 ? 0.5 : 0;
    const color = tint(tone, light * (1.12 - 0.27 * t));
    const center=tint(color,0.78);
    quad(
      p(0,base, baseDir, -0.49),
      p(1,base, baseDir, 0.49),
      p(2,mid, side, 1),
      p(3,mid, side, -1),
      tint(color, 0.45),
      'leaf',
      0.125,
      0.25,
      u,
      v,
      center,
    );
    quad(
      shootPoints[3],
      shootPoints[2],
      p(4,end, tipDir, 0.91),
      p(5,end, tipDir, -0.91),
      center,
      'leaf',
      0.125,
      0.25,
      u,
      v + 0.25,
      tint(color, 1.08),
    );
    if (near && i % 2 === 0) {
      const point = mid;
      const stemSize = Math.min(0.009, length * 0.007);
      rod(base.toArray(), mid.toArray(), stemSize, 0x695232, stemSize * 0.45, 3, false);
      const leafSize = Math.min(0.184, length * 0.23);
      for (const sign of sides)
        lamina(
          point,
          a + sign * 0.92,
          leafSize,
          0.18 + roll * 0.53,
          color,
          (shape + i + (sign + 1)) % 8,
          sign * twist * 0.58,
          0.94,
        );
    }
  }
}
export function spray(x, y, z, r, col, flower = false, count = 32) {
  recordPlant('spray');
  vegetationDamage(scene).addLow(flower?'flower':'shrub',...worldPoint(x,y-r*.51,z),r*1.19,r*.7);
  shoots(V(x, y - r * 0.51, z), r, col, count, false);
}

// The taper is continuous over the bend, including the texture coordinates.
function trunk(points, radii, color, n) {
  let ring = null,
    offset = 0;
  let e = V(0.23, 0, 0.966);
  for (let j = 0; j < points.length; j++) {
    const d = points[Math.min(j + 1, points.length - 1)]
      .clone()
      .sub(points[Math.max(j - 1, 0)])
      .normalize();
    e.addScaledVector(d, -e.dot(d)).normalize();
    const next = [];
    const length = j ? points[j].distanceTo(points[j - 1]) * 0.92 : 0;
    for (let i = 0; i <= n; i++) {
      const r = radii[j] * (1 + 0.079 * Math.cos((tau * i * 3) / n + j * 0.51));
      next.push(
        points[j]
          .clone()
          .addScaledVector(e.clone().applyAxisAngle(d, (tau * i) / n), r)
          .toArray(),
      );
      if (i && ring)
        quad(
          ring[i - 1],
          ring[i],
          next[i],
          next[i - 1],
          color,
          'bark',
          (radii[0] * tau) / n,
          length,
          (radii[0] * tau * (i - 1)) / n,
          offset,
          tint(color, 1.04),
        );
    }
    ring = next;
    offset += length;
  }
}
export function tree(x,y,z,h) {
  const sections=[];
  const bark=trackVertices(()=>sections.push(trackVertices(()=>treeGeometry(x,y,z,h),'leaf')),'bark');
  sections.push(bark);
  const [X,Y,Z]=worldPoint(x,y,z);
  vegetationDamage(scene).add({x:X,y:Y,z:Z,h,pose:fallVertices(sections,V(X,Y,Z))});
}
function treeGeometry(x, y, z, h) {
  recordPlant('tree');
  const base = V(x, y - 0.17, z),
    tip = V(x + range(-0.115, 0.115) * h, y + h * 0.775, z + range(-0.146, 0.127) * h);
  const bend = V(range(-0.067, 0.067), 0, range(-0.056, 0.056)).multiplyScalar(h);
  const stem = [0, 0.25, 0.5, 0.75, 1].map((t) =>
    base
      .clone()
      .lerp(tip, t)
      .addScaledVector(bend, Math.sin(t * pi)),
  );
  const trunkAt = (t) => stem[Math.floor(t * 4)].clone().lerp(stem[Math.floor(t * 4) + 1], (t * 4) % 1);
  const spread = range(0.81, 1.23),
    phase = range(0, tau);
  const col = pick([0x59812f, 0x4f783f, 0x628936, 0x548238, 0x416d39, 0x2b632c, 0x669143, 0x457630]);
  const bark = pick([0xe8d3b3, 0xb9aa95, 0xd7bfab, 0xc7c0ad]);
  trunk(
    stem,
    [0.028, 0.019, 0.012, 0.007, 0.003].map((r) => h * r),
    bark,
    7,
  );
  for (let i = 0; i < 9; i++) {
    const a = phase + i * 2.398,
      b = range(0.172, 0.309) * h * spread * (1 - 0.039 * i);
    const from = trunkAt(0.213 + i * 0.076);
    const tip = from
      .clone()
      .add(V(Math.sin(a) * b, h * range(0.099, 0.257) * (1 - 0.045 * i), Math.cos(a) * b));
    const knot = from
      .clone()
      .lerp(tip, 0.532)
      .add(V(range(-0.046, 0.054) * h, -h * range(-0.011, 0.031), range(-0.039, 0.033) * h));
    trunk([from, knot, tip], [0.0101 * h, 0.005 * h, 0.0018 * h], bark, 4);
    shoots(tip, h * range(0.193, 0.272) * spread, tint(col, range(0.72, 1.23)), 16, true);
  }
  shoots(tip, h * range(0.194, 0.251) * spread, tint(col, 1.18), 21, true);
}

// Per-row UV centres and half widths measured on Grass Medium 02. Source
// blades curve in the scan. A rectangular crop also catches adjacent blades
// and dry stems, so follow each one from the heel to its actual tip.
const grasses = [
  [
    [22, 494, 8],
    [25, 316, 12],
    [28, 188, 15],
    [30, 128, 12],
    [34, 72, 9],
  ],
  [
    [81, 411, 7],
    [83, 290, 10],
    [90, 160, 11],
    [96, 137, 8],
    [103, 117, 8],
  ],
  [
    [190, 373, 9],
    [194, 282, 12],
    [203, 194, 10],
    [205, 142, 8],
    [201, 126, 8],
  ],
  [
    [353, 459, 8],
    [350, 287, 8],
    [345, 163, 8],
    [346, 142, 8],
    [350, 119, 9],
  ],
  [
    [482, 497, 8],
    [475, 371, 11],
    [476, 222, 15],
    [481, 106, 11],
    [479, 73, 9],
  ],
  [
    [239, 392, 6],
    [248, 274, 8],
    [248, 212, 8],
    [241, 189, 10],
    [241, 173, 9],
  ],
  [
    [311, 411, 6],
    [321, 351, 7],
    [297, 303, 5],
    [287, 268, 5],
    [283, 242, 5],
  ],
];
const bladeBase=new T.Color(),bladeTint=new T.Color();
const bladePoints=Array.from({length:4},()=>[0,0,0]);
const bladeUV=Array.from({length:4},()=>[0,0]);
export function turf(x, y, z, size, n = 12, golden = false) {
  recordPlant('turf');
  vegetationDamage(scene).addLow('grass',...worldPoint(x,y,z),size*1.35,size*.47);
  const tone = range(0.76, 1.15);
  const stride=Math.abs(x)<35&&Math.abs(z)<36?1:2;
  for (let j = 0; j < n; j++) {
    const h = size * range(0.54, 1.46),
      a = rnd() * tau;
    const r = size * range(0.009, 0.27),
      dx = Math.cos(a),
      dz = Math.sin(a);
    const k = rnd(),
      spread = range(0.17, 1.22),
      warm = range(-0.12, 0.12);
    const dry = golden ? k > 0.47 : k > 0.943;
    const shape = grasses[dry ? (k > 0.97 ? 6 : 5) : Math.floor(k * 5)];
    const baseColor = bladeBase.setRGB(1.03 + warm, 1.14 + warm * 0.41, 0.93 - warm).multiplyScalar(
      tone * (golden ? 0.93 : 0.84),
    );
    const w = Math.min(0.019, h * (0.029 + 0.021 * k));
    const ox=x+dx*r,oy=y-0.017-h*0.041,oz=z+dz*r;
    for(let row=0;row<=4;row+=stride) {
      const [u, v, b] = shape[row];
      const t = row / 4;
      const reach = h * (spread * t * t * 0.67 + 0.11 * t);
      const lift = h * (1.25 * t - 0.56 * t * t * spread);
      const half = (w * b * (1 - 0.93 * t * t * t)) / 10;
      const twist = a + 1.29 * (k - 0.5) * t;
      const left=bladePoints[3],right=bladePoints[2];
      const sx=half*Math.sin(twist),sy=half*.21*t,sz=half*Math.cos(twist);
      left[0]=ox+dx*reach+sx;right[0]=ox+dx*reach-sx;
      left[1]=oy+lift-sy;right[1]=oy+lift+sy;
      left[2]=oz+dz*reach-sz;right[2]=oz+dz*reach+sz;
      bladeUV[3][0]=(u-b)/512;bladeUV[2][0]=(u+b)/512;
      bladeUV[3][1]=bladeUV[2][1]=1-v/512;
      if(row)patch(bladePoints,bladeUV,bladeTint.copy(baseColor).multiplyScalar(0.49+0.58*t),'weed');
      // Carry the top edge forward, retaining the original UV winding.
      bladePoints[3]=bladePoints[0];bladePoints[0]=left;
      bladePoints[2]=bladePoints[1];bladePoints[1]=right;
      const l=bladeUV[3],r=bladeUV[2];
      bladeUV[3]=bladeUV[0];bladeUV[0]=l;
      bladeUV[2]=bladeUV[1];bladeUV[1]=r;
    }
  }
}
export function creeper(x, y, z, len, density = 1) {
  const phase = range(-pi, pi),
    d = range(-0.22, 0.22);
  let last = [x, y, z],
    shade = pick([0xbbdf9e, 0xacd895, 0xc4eba1, 0xd2e999]);
  const count = Math.ceil(len * 6.4 * density);
  for (let k = 1; k <= count; k++) {
    const t = k / count;
    const q = [
      x + d * t + 0.094 * Math.sin(t * 8.5 + phase),
      y - len * t,
      z + 0.056 + 0.04 * Math.cos(t * 15 + phase),
    ];
    rod(last, q, 0.004, 0x62492b, 0.003, 4, false);
    for (const s of sides)
      blade(
        ...q,
        (s + 1) * 0.5 * pi + range(-0.41, 0.29),
        range(0.129, 0.238) * (1 - 0.316 * t),
        range(-1.06, 0.32),
        tint(shade, range(0.83, 1.35)),
      );
    last = q;
  }
}
