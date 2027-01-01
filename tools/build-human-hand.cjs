// Generate a closed, shared-index skin in millimetres. U towards thumb, A along fingers, H dorsal.
const { edgeTable, triTable } = require('three/addons/objects/MarchingCubes.js');
const { sqrt, exp, abs, min, max, cos, sin, pow, floor, round } = Math;
const knee = (a, b, r) => {
  let d = max(r - abs(b - a), 0);
  return min(a, b) - (d * d * 0.25) / r;
};
const clamp = (a, m = 0, n = 1) => min(n, max(m, a));
const curve = (a, m, n) => {
  let f = clamp((a - m) / (n - m));
  return f * f * (3 - 2 * f);
};
const blend = (a, b, t) => a + (b - a) * t;
const hill = (t, w) => exp(-(t * t) / (w * w));
const ell = (x, y, z, a, b, c) => (((x /= a), (y /= b), (z /= c), sqrt(x * x + y * y + z * z)) - 1) * min(a, b, c);
const coords = [
  [38, 20, 39, 34, 26, 12],
  [33, 80, 42, 26, 21, 10.3],
  [11, 84, 47, 29, 22, 10.7],
  [-11, 81, 44, 27, 21, 10.14],
  [-33, 73, 35, 21, 19, 9.05],
];
const A = 0.46,
  C = cos(A),
  S = sin(A);
function field(u, a, h) {
  let f = 200;
  if (a < 106) {
    let t = curve(a, -8, 52),
      low = curve(a, -65, -2);
    const ww = 35 - 4 * low + 13 * t + 1.3 * hill(a - 67, 14);
    let x = abs((u + 0.86 * t) / ww),
      b = curve(a, 4, 80);
    let normal = 20 - 3.15 * low - 3.27 * b;
    let dome = 1.55 * hill(u, 23) * hill(a - 56, 28);
    let bas = -3 * pow(x, 2.4) * b + 0.65 * hill(a - 17, 14);
    let thick = normal + dome * curve(h, 0, 12) - 3.7 * hill(u - 4, 16) * hill(a - 51, 24) * curve(-h, 1, 9);
    const p = 2.26 + b * 0.64;
    const tip = 82 - 0.22 * max(-u - 8, 0) - 0.09 * max(u - 14, 0);
    let edge = max(0, a - tip, -a - 50) * 0.92;
    f = (pow(pow(x, p) + pow(abs(h - bas) / thick, 2.08) + (edge / 14) ** 2, 1 / p) - 1) * 19.6;
    // Opposing pads spanning the wrist and finger roots.
    f = knee(f, ell(u - 21.7 - 0.235 * (a - 28), a - 26, h + 11.1, 19.6, 32.8, 10.83), 5.8);
    f = knee(f, ell(u + 24.5 + 0.113 * (a - 24), a - 25, h + 10.3, 14.2, 37, 8.75), 4.67);
    f = knee(f, ell(u - 36.8 - 0.33 * (a - 35), a - 35, h + 6.6, 14.5, 32, 9.8), 6);
    f = knee(f, ell(u - 43 - 0.03 * (a - 56), a - 55, h + 6, 10.5, 15, 6.15), 6);
    // Narrow dorsal ridges and ulnar styloid, quiet in extension.
    f = knee(f, ell(u + 26, a - 1, h - 8.72, 6.4, 9, 6.27), 3.8);
    if (a > -26 && h > 0) {
      let pull = 0;
      for (let [c, o] of coords.slice(1)) {
        let dx = u - c * (0.52 + 0.48 * clamp((a + 15) / (o + 15)));
        pull += hill(dx, 3.05) * hill(a - 39, 39);
      }
      f -= 0.77 * pull * curve(h, 4, 10);
    }
    if (h < 0 && a > 14) {
      let l1 = a - 67 - 0.21 * u - 5.7 * sin((u + 25) * 0.046);
      let l2 = a - 51 - 0.284 * u - 3.8 * sin(u * 0.071);
      let l3 = u - 4.8 - 0.0175 * (a - 26) ** 2;
      f +=
        (0.54 * hill(l1, 1.38) * hill(u + 11, 26) +
          0.51 * hill(l2, 1.16) * hill(u - 2, 25) +
          0.63 * hill(l3, 1.4) * hill(a - 32, 23)) *
        curve(-h, 6, 12);
    }
  }
  for (let i = 0; i < 5; i++) {
    let [cx, ya, l0, l1, l2, R] = coords[i],
      v = a - ya,
      x = u - cx,
      z = h;
    if (!i) {
      if (u < 20 || a > 128) continue;
      let b = v;
      v = x * S + b * C;
      x = x * C - b * S;
      z += 13;
    } else if (a < ya - 32 || abs(x) > 21) continue;
    if (abs(x) > 26 || v < -27 || v > l0 + l1 + l2 + 18) continue;
    let end = l0 + l1 + l2,
      r = v / end;
    const swell0 = hill(v, 11),
      swell1 = hill(v - l0, 6.2),
      swell2 = hill(v - l0 - l1, 4.5);
    let shaft = R * (1.032 - 0.225 * clamp(r) + 0.063 * swell1 + 0.052 * swell2 + 0.033 * hill(v - end + 8, 8));
    let knuckle = 1.53 * swell0 + 0.54 * swell1 + 0.37 * swell2;
    let b = 1.1 * hill(v - l0 * 0.51, 11) + 0.87 * hill(v - l0 - 0.51 * l1, 7) + 1.69 * hill(v - end + 3, 8);
    let side = curve(-z, -2, 3);
    let thick = shaft * (0.894 + 0.086 * side) + knuckle * (1 - side) + b * side;
    if (v > 0) thick -= (1.02 * hill(v - l0, 1.38) + 0.73 * hill(v - l0 - l1, 1.17)) * side;
    thick += 0.06 * hill(v - end, 9);
    let e = max(0, v - end, -v - 5) / (shaft * 0.892);
    let shape = (sqrt((x / shaft) ** 2 + ((z + 0.19 * side) / thick) ** 2 + e * e) - 1) * shaft;
    if (i && v < 14) {
      let dd = ell(x, v + 4.2, z - 6.47, 10.4, 13.7, 8 + (i === 2 ? 1.1 : 0));
      f = knee(f, dd, 4.7);
      f = knee(f, ell(x, v + 7, z + 10.1, 10.6, 14, 6.8), 4.76);
    }
    f = knee(f, shape, i ? blend(7.3, 0.05, curve(v, 5, 21)) : 5.2 * (1 - curve(v, 17, 54)) + 0.06);
  }
  return f;
}
const STEP = 1.22;
const x0 = -54,
  y0 = -71,
  z0 = -32;
const nx = Math.ceil(157 / STEP) + 1,
  ny = Math.ceil(272 / STEP) + 1,
  nz = Math.ceil(66 / STEP) + 1,
  nxy = nx * ny;
const val = new Float32Array(nxy * nz),
  cache = new Uint32Array(3 * nxy * nz);
let t = performance.now();
for (let k = 0, i = 0; k < nz; k++)
  for (let j = 0; j < ny; j++)
    for (let x = 0; x < nx; x++) val[i++] = field(x * STEP + x0, j * STEP + y0, k * STEP + z0);
console.log('sample', performance.now() - t);
const pos = [],
  index = [];
const dirs = [1, nx, nxy],
  offs = [0, 1, nx + 1, nx, nxy, nxy + 1, nxy + nx + 1, nxy + nx];
const start = [0, 1, 3, 0, 4, 5, 7, 4, 0, 1, 2, 3],
  axes = [0, 1, 0, 1, 0, 1, 0, 1, 2, 2, 2, 2];
let V = new Int32Array(12);
for (let k = 0; k < nz - 1; k++)
  for (let j = 0; j < ny - 1; j++)
    for (let x = 0; x < nx - 1; x++) {
      let key = x + j * nx + k * nxy,
        code = 0;
      for (let q = 0; q < 8; q++) if (val[key + offs[q]] < 0) code |= 1 << q;
      let mask = edgeTable[code];
      if (!mask) continue;
      for (let q = 0; q < 12; q++) {
        if (!(mask & (1 << q))) continue;
        let a = axes[q],
          i = key + offs[start[q]],
          id = 3 * i + a;
        if (cache[id] === 0) {
          const w = val[i] / (val[i] - val[i + dirs[a]]);
          let xx = i % nx,
            yy = floor(i / nx) % ny,
            zz = floor(i / nxy);
          cache[id] = pos.length / 3 + 1;
          pos.push(
            (xx + (a === 0 ? w : 0)) * STEP + x0,
            (yy + (a === 1 ? w : 0)) * STEP + y0,
            (zz + (a === 2 ? w : 0)) * STEP + z0
          );
        }
        V[q] = cache[id] - 1;
      }
      for (let m = code * 16; triTable[m] >= 0; m += 3)
        index.push(V[triTable[m]], V[triTable[m + 2]], V[triTable[m + 1]]);
    }
let n = pos.length / 3,
  adj = Array.from({ length: n }, () => []);
for (let j = 0; j < index.length; j += 3)
  for (let i = 0; i < 3; i++) {
    let f = index[j + i],
      s = index[j + ((i + 1) % 3)];
    adj[f].push(s);
  }
for (let scale of [0.51, -0.46, 0.61, -0.49, 0.51, -0.42]) {
  let p = new Float32Array(pos);
  for (let j = 0; j < n; j++)
    for (let k = 0; k < 3; k++) {
      let u = 0;
      for (let i of adj[j]) u += p[i * 3 + k];
      pos[3 * j + k] = lerpf(p[3 * j + k], u / adj[j].length, scale);
    }
}
function lerpf(x, y, t) {
  return x + t * (y - x);
}
let P = new Int16Array(pos.map(q => round(q * 100))),
  I = n >= 65536 ? new Uint32Array(index) : new Uint16Array(index);
const bytes = Buffer.concat([
  Buffer.from(new Uint32Array([n, index.length]).buffer),
  Buffer.from(P.buffer),
  Buffer.from(I.buffer),
]);
require('fs').writeFileSync(
  require('path').join(__dirname, '../assets/human/palm.gz'),
  require('node:zlib').gzipSync(bytes, { level: 9 })
);
console.log('vertices', n, 'tris', I.length / 3, 'elapsed', performance.now() - t);
