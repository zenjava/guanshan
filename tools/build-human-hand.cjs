// Generate a closed, shared-index skin in millimetres. U towards thumb, A along fingers, H dorsal.
const { edgeTable, triTable } = require('three/addons/objects/MarchingCubes.js');
const { sqrt, exp, abs, min, max, cos, sin, pow, hypot, floor, round } = Math;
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
  [38, 20, 35.5, 29.5, 20.5, 14.55],
  [33, 80, 42, 26, 21, 10.3],
  [11, 84, 47, 29, 22, 10.7],
  [-11, 81, 44, 27, 21, 10.14],
  [-33, 73, 35, 21, 19, 9.05],
];
const A = 1.01,
  C = cos(A),
  S = sin(A);
const thumbRadius = v =>
  14.55 -
  2.55 * curve(v, 6, 40) -
  1.1 * curve(v, 31, 67) -
  0.84 * curve(v, 67, 91) +
  1.14 * hill(v - 35.5, 6.3) +
  0.875 * hill(v - 65, 4.72) -
  0.158 * hill(v - 52, 6.29) +
  0.44 * hill(v - 80, 6.6);
function field(u, a, h) {
  let f = 200;
  if (a < 106) {
    let t = curve(a, -8, 52),
      low = curve(a, -65, -2);
    const ww =
      35 -
      4 * low +
      13 * t +
      1.3 * hill(a - 67, 14) -
      curve(u, 7, 38) * (4.2 * hill(a - 48, 20) + 2.8 * hill(a - 18, 14));
    let x = abs((u + 0.86 * t) / ww),
      b = curve(a, 4, 80);
    let normal = 20 - 3.15 * low - 3.27 * b;
    let dome = 1.55 * hill(u, 23) * hill(a - 56, 28);
    let bas = -3 * pow(x, 2.4) * b + 0.65 * hill(a - 17, 14);
    let thick = normal + dome * curve(h, 0, 12) - 4.5 * hill(u - 4, 17) * hill(a - 48, 28) * curve(-h, 1, 9);
    const p = 2.26 + b * 0.64;
    const tip = 82 - 0.22 * max(-u - 8, 0) - 0.09 * max(u - 14, 0);
    let edge = max(0, a - tip, -a - 50) * 0.92;
    f = (pow(pow(x, p) + pow(abs(h - bas) / thick, 2.08) + (edge / 14) ** 2, 1 / p) - 1) * 19.6;

    // The thenar pad follows a shallow spiral toward the thumb metacarpal.
    // The distal crest, the CMC saddle, and the hypothenar pad are independent.
    let track = 19.8 + 0.43 * (a - 20) + 0.0062 * (a - 19) ** 2;
    f = knee(f, ell(u - track, a - 22, h + 12.25, 16, 27.1, 10.05), 6.3);
    f = knee(f, ell(u - 31.5 - 0.66 * (a - 24), a - 26, h + 15.1, 14.9, 22.6, 9.34), 5);
    f = knee(f, ell(u - 42 - 0.73 * (a - 29), a - 31, h + 12.8, 15.7, 21.6, 10.75), 5.1);
    // Radial ridge above the first metacarpal and the flesh below its head.
    f = knee(f, ell(u - 43.2 - 0.785 * (a - 24), a - 24, h + 7.3, 11.6, 22.4, 8.3), 5.17);
    f = knee(f, ell(u + 24.5 + 0.113 * (a - 24), a - 25, h + 10.3, 14.2, 37, 8.75), 4.67);
    // The web is a rolled lip on an oblique saddle, tangent to both rays.
    // Its centre plane moves palmward toward the thumb. The margins are
    // thinner than the deep interosseous volume.
    if (u > 18 && a > 7 && a < 95 && u < 91) {
      const dx = u - 60,
        dy = a - 68.7;
      let d = dy >= 0 ? dx + 17 : dx * S + dy * C > 0 ? 17 - dx * C + dy * S : 17 - hypot(dx, dy);
      const radial = curve(u, 36, 68);
      const mid = -4.55 - 8.63 * radial + 1.51 * hill(d + 5, 8) - 0.87 * hill(d + 2, 1.95);
      const inset = min(15, max(-d, 0));
      const wall = 2.05 + 0.21 * inset + 0.0032 * inset * inset;
      let web = hypot(max(0, d + 1.74), h - mid) - wall;
      web += 156 * max(0, hypot((u - 53) / 25, (a - 47) / 26) - 0.68) ** 2;
      f = knee(f, web, 4.6);
    }
    // First dorsal interosseous, with a short hollow next to the thumb extensor.
    f = knee(f, ell(u - 32.3 - 0.09 * (a - 50), a - 53, h - 1.38, 10.1, 21.6, 9.04), 5.42);
    f -= 0.965 * curve(h, -8, 2) * hill(u - 34.4 - 0.58 * (a - 21), 3.14) * hill(a - 21, 15);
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
      let l3 = u - 3.8 - 0.0121 * (a - 20) ** 2;
      f +=
        (0.54 * hill(l1, 1.38) * hill(u + 11, 26) +
          0.51 * hill(l2, 1.16) * hill(u - 2, 25) +
          1.19 * hill(l3, 1.55) * hill(a - 32, 23) +
          0.57 * hill(l3 + 3.29, 1.72) * hill(a - 38, 20)) *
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
      swell2 = hill(v - l0 - l1, 4.5),
      root = curve(v, 0, l0);
    let shaft = R * (1.032 - 0.225 * clamp(r) + 0.063 * swell1 + 0.052 * swell2 + 0.033 * hill(v - end + 8, 8));
    let knuckle = 1.53 * swell0 + 0.54 * swell1 + 0.37 * swell2;
    let b = 1.1 * hill(v - l0 * 0.51, 11) + 0.87 * hill(v - l0 - 0.51 * l1, 7) + 1.69 * hill(v - end + 3, 8);
    let side = curve(-z, -2, 3);
    let thick = shaft * (0.894 + 0.086 * side) + knuckle * (1 - side) + b * side;
    if (v > 0) thick -= (1.02 * hill(v - l0, 1.38) + 0.73 * hill(v - l0 - l1, 1.17)) * side;
    thick += 0.06 * hill(v - end, 9);
    let e = max(0, v - end, -v - 5) / (shaft * 0.892);
    let shape = (sqrt((x / shaft) ** 2 + ((z + 0.19 * side) / thick) ** 2 + e * e) - 1) * shaft;
    if (!i) {
      // A broad mobile base, a constricted proximal shaft, a distinct IP
      // knuckle, a flat nail bed, and an asymmetric volar terminal pad.
      shaft = thumbRadius(v);
      let ip = hill(v - 65, 5.4),
        mcp = hill(v - 35.5, 7.3);
      const crease = 1.15 * hill(v - 64.4, 1.25) + 0.48 * hill(v - 67.15, 1.12) + 0.86 * hill(v - 34.8, 1.6);
      const nail = curve(v, 70.5, 78);
      const dorsal = shaft * (0.865 - 0.053 * nail) + 0.83 * mcp + 0.76 * ip + 0.53 * hill(v - 80, 6.5);
      const pulp = shaft * 0.936 + 1.23 * hill(v - 47.3, 9.3) + 2.11 * hill(v - 82.6, 10.8) - crease;
      thick = blend(dorsal, pulp, side);
      const tip = max(0, v - end) / 9.2,
        heel = max(0, -v - 3) / 13.3;
      const powX = 2.11 + 0.28 * nail * curve(z, 1, 6);
      const lateral = x / (shaft * (1 + 0.028 * curve(x, -5, 5) * hill(v - 53, 18)));
      const depth = (z + 0.37 * side + 0.66 * curve(v, 81, 94.7)) / thick;
      shape = (sqrt(pow(abs(lateral), powX) + depth * depth + tip * tip + heel * heel) - 1) * shaft;
    }
    if (i && v < 14) {
      let dd = ell(x, v + 4.2, z - 6.47, 10.4, 13.7, 8 + (i === 2 ? 1.1 : 0));
      f = knee(f, dd, 4.7);
      f = knee(f, ell(x, v + 7, z + 10.1, 10.6, 14, 6.8), 4.76);
    }
    f = knee(f, shape, i ? blend(7.3, 0.05, curve(v, 5, 21)) : 6.8 * (1 - curve(v, 5, 47)) + 0.055);
  }

  if (h < 0 && u > -3 && a > 1 && a < 76) {
    const f1 = a - 42.5 + 0.0132 * (u - 22) ** 2 - 0.54 * (u - 44);
    const f2 = u - 6.1 - 0.0143 * (a - 24) ** 2;
    const f3 = a - 34 - 0.49 * (u - 43);
    const fold = curve(-h, 9, 19) * hill(u - 41, 22);
    f +=
      fold *
      (1.15 * hill(f1, 1.69) + 0.55 * hill(f1 - 3.04, 1.24) + 0.47 * hill(f1 + 4.94, 1.49) + 0.65 * hill(f3, 3.03));
    f += curve(-h, 8, 16) * (0.82 * hill(f2, 2.25) + 0.42 * hill(f2 + 3.9, 1.74)) * hill(a - 38, 21);
  }
  if (a > 1 && a < 80 && u > 17 && h > -15) {
    let t = u - 34.7 - 0.53 * (a - 15);
    let groove = (1.05 * hill(t + 3.45, 4.83) - 0.54 * hill(t, 3.21)) * hill(a - 25, 19);
    f += curve(h, -8, 3) * groove;
    const h1 = a - 53 + 0.58 * (u - 44) + 0.007 * (u - 44) ** 2;
    f += curve(h, -11, -1) * hill(u - 45, 12) * (0.52 * hill(h1, 1.73) + 0.42 * hill(h1 - 4.62, 1.76));
  }
  // Bound the lip independently from the thenar and dorsal masses.
  // Its concave cross section thickens toward the palm.
  if (u > 41 && u < 68 && a > 32 && a < 71) {
    const dx = u - 60,
      dy = a - 68.7;
    const d = dy >= 0 ? dx + 17 : dx * S + dy * C > 0 ? 17 - dx * C + dy * S : 17 - hypot(dx, dy);
    const depth = max(-d, 0);
    const mid = -4.61 - 8.63 * curve(u, 36, 68) + 0.81 * hill(d + 5, 8) - 0.57 * hill(d + 2, 2.3);
    const wall = 1.56 + 0.105 * depth + 0.039 * depth * depth;
    const film = hypot(max(0, d + 1.56), h - mid) - wall;
    const blendRim =
      curve(u, 41, 49) * (1 - curve(u, 57, 68)) * curve(a, 32, 44) * (1 - curve(a, 61, 71)) * (1 - curve(depth, 7, 14));
    f = blend(f, film, blendRim);
  }
  return f;
}
const STEP = Number(process.argv[2] || 1.125);
const x0 = -54,
  y0 = -71,
  z0 = -38;
const nx = Math.ceil(197 / STEP) + 1,
  ny = Math.ceil(272 / STEP) + 1,
  nz = Math.ceil(73 / STEP) + 1,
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
if (n >= 65536) throw new RangeError('Palm mesh exceeds the uint16 index budget');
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
