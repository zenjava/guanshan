import {recordPlant} from './flora/catalogue.js';
import * as T from 'three';
import { quad, patch, rod, tint, pick, V, range, pi, tau, rnd, sides, mats } from './model.js';
import { tiles, surface } from './surfaces.js';
import { shootTexture } from './plant-textures.js';

// Keep using the usual model batches so origin() applies to the whole plant,
// including grass tucked into the stairs. The shared materials also drive the
// alpha cutout and wind deformation in attachShadow().
export function nursery() {
  // Collision and terrain checks build the same batches without a renderer.
  if (typeof document === 'undefined' || !tiles.bark?.image) return;
  for (const key of ['sapling-leaves', 'shrub_02', 'shrub_03', 'grass_medium_02']) {
    if (!tiles[key]?.image || !tiles[key + '-alpha']?.image) return;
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
function lamina(root, a, size, angle, shade, shape, roll, swell) {
  const [left, top, right, bottom, stem, tip] = ivyLeaves[shape];
  const axis = V(Math.cos(a) * Math.cos(angle), Math.sin(angle), Math.sin(a) * Math.cos(angle));
  const e = V(-Math.sin(a), 0, Math.cos(a)).applyAxisAngle(axis, roll);
  const n = e.clone().cross(axis).normalize();
  const pt = (u, t) =>
    root
      .clone()
      .addScaledVector(axis, size * t)
      .addScaledVector(e, ((size * (u - stem - (tip - stem) * t)) / (bottom - top)) * swell)
      .addScaledVector(n, size * (0.386 * t * (1 - t) - 0.108 * t * t
        + .26 * (u-stem) / (bottom-top) * t * Math.sin(shape*2.17+roll+.76*t)))
      .toArray();
  for (let j = 0; j < 2; j++) {
    const t = j * 0.5,
      q = t + 0.5;
    quad(
      pt(left, t),
      pt(right, t),
      pt(right, q),
      pt(left, q),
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
  lamina(V(x, y, z), a, size, angle, color, Math.floor(rnd() * 8), range(-0.65, 0.65), range(0.86, 1.32));
}

// Real leafy shoots grow out of a common woody base. Bend and twist each
// shoot independently. Near tips use individual curved leaves, with the
// petiole at the correct location on the scanned leaf rather than at UV 0.5.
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
    const d = V(Math.cos(a), 0, Math.sin(a)),
      right = V(-d.z, 0, d.x);
    const mid = base
      .clone()
      .addScaledVector(d, spread * 0.395)
      .addScaledVector(right, turn * length * 0.44)
      .addScaledVector(sky, rise * 0.56);
    const end = base
      .clone()
      .addScaledVector(d, spread)
      .addScaledVector(right, turn * length)
      .addScaledVector(sky, rise);
    const axis = end.clone().sub(base).normalize();
    const side = right.applyAxisAngle(axis, roll);
    const baseDir = side.clone().applyAxisAngle(axis, -twist * 0.31);
    const tipDir = side.clone().applyAxisAngle(axis, twist * 0.73);
    const width = length * (canopy ? 0.334 : 0.293);
    const p = (q, e, k) =>
      q
        .clone()
        .addScaledVector(e, k * width)
        .toArray();
    const u = (shape % 8) / 8,
      v = shape < 8 ? 0.5 : 0;
    const color = tint(tone, light * (1.12 - 0.27 * t));
    quad(
      p(base, baseDir, -0.49),
      p(base, baseDir, 0.49),
      p(mid, side, 1),
      p(mid, side, -1),
      tint(color, 0.45),
      'leaf',
      0.125,
      0.25,
      u,
      v,
      tint(color, 0.78),
    );
    quad(
      p(mid, side, -1),
      p(mid, side, 1),
      p(end, tipDir, 0.91),
      p(end, tipDir, -0.91),
      tint(color, 0.78),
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
export function tree(x, y, z, h) {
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
export function turf(x, y, z, size, n = 12, golden = false) {
  recordPlant('turf');
  const tone = range(0.76, 1.15);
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
    const baseColor = new T.Color(1.03 + warm, 1.14 + warm * 0.41, 0.93 - warm).multiplyScalar(
      tone * (golden ? 0.93 : 0.84),
    );
    const w = Math.min(0.019, h * (0.029 + 0.021 * k));
    const close = Math.abs(x) < 35 && Math.abs(z) < 36;
    const rows = close ? [0, 1, 2, 3, 4] : [0, 2, 4];
    const origin = V(x + dx * r, y - 0.017 - h * 0.041, z + dz * r);
    let prev = null;
    for (const row of rows) {
      const [u, v, b] = shape[row];
      const t = row / 4;
      const reach = h * (spread * t * t * 0.67 + 0.11 * t);
      const lift = h * (1.25 * t - 0.56 * t * t * spread);
      const half = (w * b * (1 - 0.93 * t * t * t)) / 10;
      const twist = a + 1.29 * (k - 0.5) * t;
      const pt = (sign) => [
        origin.x + dx * reach - sign * half * Math.sin(twist),
        origin.y + lift + sign * half * 0.21 * t,
        origin.z + dz * reach + sign * half * Math.cos(twist),
      ];
      const side = [pt(-1), pt(1)],
        uv = [
          [(u - b) / 512, 1 - v / 512],
          [(u + b) / 512, 1 - v / 512],
        ];
      if (prev)
        patch(
          [prev.side[0], prev.side[1], side[1], side[0]],
          [prev.uv[0], prev.uv[1], uv[1], uv[0]],
          tint(baseColor, 0.49 + 0.58 * t),
          'weed',
        );
      prev = { side, uv };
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
