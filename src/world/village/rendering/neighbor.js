// The uphill courtyard house. Registration from 8-0 (roof plan), 3-8 (front
// elevation), and 5-9 (entrance). Local +Z points out across the forecourt.
import { box, cut, origin, patch, quad, rod, sides, tint, tri } from '../../graphics/model.js';

const angle = -0.085,
  cx = 29.8,
  cy = 8,
  cz = -21.8;
const c = Math.cos(angle),
  s = Math.sin(angle);
const site = (x, z) => [cx + x * c + z * s, cz + z * c - x * s];
function locate(x = 0, z = 0, turn = 0) {
  const [X, Z] = site(x, z);
  origin(X, cy, Z, angle + turn);
}
const pale = 0xd9d7cc,
  ash = 0x87857a,
  grey = 0xb6b4a7;
const lime = 0xf3e7d5,
  green = 0x798581;
const wood = 0x815333,
  clay = 0xf6e5d9;
const noise = (k) => {
  const r = Math.sin(k * 12.9898 + 10.81) * 43758.5453;
  return r - Math.floor(r);
};
const tone = (a, k, s = 0.18) => tint(a, 1 + s * (noise(k) * 2 - 1));

function base(ground) {
  locate();
  // Structure supported on a local rock platform. The front face follows the
  // slope in sections, with the top course and the tread in separate stones.
  const yAt = (x, z) => ground(...site(x, z)) - cy;
  const x0 = -14.87,
    x1 = 14.87,
    z0 = -9.15,
    z1 = 8.6;
  const n = 15;
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n,
      w = (x1 - x0) / n;
    const bottom = Math.min(
      -1.8,
      ...[x - w / 2, x + w / 2].flatMap((X) => [z0, 0, z1].map((z) => yAt(X, z) - 0.56)),
    );
    box(x, (bottom - 0.15) / 2, (z0 + z1) * 0.5, w, -0.15 - bottom, z1 - z0, 0xdfd8c9, 'rock');
    box(x, -0.153, z1 + 0.03, w - 0.013, 0.24, 0.44, tone(0xc0b5a1, i), 'step');
  }
  box(0, -0.089, (z0 + z1) * 0.5, x1 - x0, 0.159, z1 - z0, 0x7f796f, 'pave');
  // Shallow joints in the stone apron. Keep the path unobstructed.
  for (let i = 0; i < 34; i++) {
    let x = x0 + ((x1 - x0) * (i + 0.5)) / 34;
    box(x, -0.023, 7.18, (x1 - x0) / 34 - 0.005, 0.052, 2.82, tone(0xbdb7a8, i + 0.33), 'slab');
  }
  box(0, 0.15, -1.51, 28.74, 0.316, 15.1, 0xb7ada2, 'stone');
  box(0, 0.316, -1.51, 28.78, 0.077, 15.18, 0xccc7ac, 'slab');
  // Raised rear threshold, paved court and stepped stone sides.
  box(0, 0.4, -5.53, 18.54, 0.29, 6.13, grey, 'grain');
  for (let k = 0; k < 3; k++) box(0, 0.35 + k * 0.066, -1.733 - 0.255 * k, 5.88, 0.11, 0.4, pale, 'step');
  for (let sign of sides) {
    for (let x of [3.52, 5.2]) {
      box(sign * x, 0.487, -0.52, 1.67, 0.29, 4.2, grey, 'grain');
      box(sign * x, 0.65, -0.52, 1.67, 0.069, 4.25, pale, 'slab');
    }
    for (let z of [-1.94, -0.54, 0.97]) {
      cut(sign * 2.822, 1.03, z, 0.19, 0.86, 0.19, grey, 'grain');
      box(sign * 2.822, 1.48, z, 0.23, 0.089, 0.23, pale, 'grain');
    }
    for (let h of [0.756, 1.36]) box(sign * 2.822, h, -0.482, 0.168, 0.123, 3.13, pale, 'grain');
  }
}

// A curved pan-tile surface, dark open soffit and a small lip at the end of
// each channel. Major ridges rise into forked tips. Outbuildings end in rounded
// gables with two plaster borders.
function roof(x, z, width, depth, eaves, rise, lift, rot = 0) {
  locate(x, z, rot);
  const a = width / 2,
    b = depth / 2,
    n = Math.ceil(width / 0.278),
    N = lift >= 0.25 ? 7 : 5;
  const crown = (t) => lift * Math.pow(Math.abs(t), 6.7);
  const top = (u, t) => eaves + rise * Math.max(0, 1 - t) ** 1.42 + crown(u) * (0.93 - 0.64 * t);
  const tileWidth = width / n;
  for (const sign of sides) {
    const P = (u, t, offset = 0) => [a * u, top(u, t) + offset, sign * t * b];
    for (let i = 0; i < n; i++) {
      const u = (k) => 2 * ((i + k) / n) - 1;
      const tintRow = tone(0xc3c5c7, i + x - z + sign * 0.5, 0.22);
      const lip = noise(x * 911 + z + i * 25) * 0.053;
      const pitch = [0, 0.5, 1],
        delta = [0.047, 0, 0.047];
      for (let j = 0; j < N; j++) {
        const point = (k, h) => P(u(pitch[k]), (j + h) / N + (j + h === N ? lip / b : 0), delta[k]);
        for (let k = 0; k < 2; k++) {
          const pts = [point(k, 0), point(k + 1, 0), point(k + 1, 1), point(k, 1)];
          const uv = pts.map((p) => [p[0] / 2.46, p[2] / 2.52]);
          patch(pts, uv, tone(tintRow, j * 41 + i + sign * 37, 0.128), 'slateTile');
        }
      }
      const u0 = u(0),
        u1 = u(1);
      quad(
        P(u0, 1 + lip / b, 0.036),
        P(u1, 1 + lip / b, 0.036),
        P(u1, 1 + lip / b, -0.067),
        P(u0, 1 + lip / b, -0.067),
        tone(0x746258, i + z),
        'step',
        tileWidth,
        0.1,
      );
      quad(
        P(u0, 1, -0.044),
        P(u1, 1, -0.044),
        P(u1, 1, -0.13),
        P(u0, 1, -0.13),
        0x6f4535,
        'timber',
        tileWidth,
        0.1,
      );
      if ((i & 1) === 0)
        box(a * u(0.5), top(u(0.5), 1) - 0.125, sign * (b - 0.178), 0.117, 0.104, 0.357, 0x905538, 'timber');
    }
    // The masonry closes the two gable ends, including their raised shoulders.
    for (const side of sides) {
      const edge = (j, h = 0) => P(side, j / N, h);
      for (let j = 0; j < N; j++) {
        let A = edge(j),
          B = edge(j + 1);
        const p = [A, B, [B[0], eaves - 0.115, B[2]], [A[0], eaves - 0.115, A[2]]];
        patch(
          p,
          p.map((q) => [q[2] / 3.04, q[1] / 2.89]),
          0xf8c4ab,
          'brick',
        );
        rod(edge(j, -0.083), edge(j + 1, -0.083), 0.053, lift > 0.25 ? 0x9e7664 : pale, 0.053, 5, false);
        rod(edge(j, 0.042), edge(j + 1, 0.042), 0.069, 0x6b6862, 0.069, 6, false);
      }
    }
  }
  // Two gently upswept bands under the ridge cover. The thin warm band is
  // visible only between the grey raised mouldings.
  const seg = lift > 0.25 ? 26 : 12;
  function spine(i, h = 0, off = 0) {
    const u = (2 * i) / seg - 1;
    return [a * u, top(u, 0) + h, off];
  }
  const H = lift > 0.25 ? 0.317 : 0.13;
  for (let i = 0; i < seg; i++) {
    for (const sign of sides) {
      const q = (k, h) => spine(k, h, 0.077 * sign);
      quad(
        q(i, -0.035),
        q(i + 1, -0.035),
        q(i + 1, H),
        q(i, H),
        tone(lift > 0.25 ? 0x9c5944 : 0x76706c, i + z),
        'plaster',
        0.18,
        0.145,
        i * 0.18,
        0,
      );
      if (lift > 0.25) rod(q(i, 0.073), q(i + 1, 0.073), 0.045, 0x66635c, 0.045, 5, false);
    }
    rod(spine(i, H), spine(i + 1, H), 0.109, 0x656562, 0.109, 7, false);
  }
  if (lift > 0.25) {
    for (const side of sides) {
      let A = spine(side === 1 ? seg : 0, H);
      const v = (t, j) => [
        A[0] + side * (0.45 * t - 0.121 * t * t),
        A[1] + t * (0.19 + 0.18 * t) - 0.105 * j * t,
        t * j * 0.224,
      ];
      for (let sign of sides) {
        let B = A;
        for (let k = 1; k <= 4; k++) {
          const E = v(k / 4, sign);
          rod(B, E, 0.108 - 0.02 * k, 0x766b62, 0.088 - 0.02 * k, 6, false);
          B = E;
        }
      }
    }
  }
  locate();
}

function plasterScars(x, width, z, height, seed) {
  // Small irregular limewash remnants concentrated just under the cornice.
  for (let i = 0; i < 95; i++) {
    let k = seed + i * 13.4;
    const X = x + (noise(k) - 0.5) * (width - 0.25);
    const w = 0.012 + 0.126 * noise(k + 1),
      l = 0.016 + 0.107 * noise(k + 2);
    const y = height - 0.087 - 1.16 * noise(k + 3) ** 2.5;
    if (Math.abs(X - x) < 0.415 && y < 2.03) continue;
    const col = tone(0xe5d2b8, k + 4, 0.26);
    // The two facets share an edge, avoiding coplanar overlapping polygons.
    const q = z + 0.004 + noise(k + 0.18) * 0.004;
    const A = [X - w, y, q],
      B = [X + w * 0.52, y - l, q],
      C = [X + w, y + l * 0.08, q],
      D = [X - w * 0.11, y + l * 0.81, q];
    quad(A, B, C, D, col, 'plaster', w * 1.8, l * 1.9, k * 0.081, k * 0.192);
  }
}
function recessWindow(x, z, w, h, base, bars) {
  const y = base + h / 2;
  box(x, y, z + 0.013, w + 0.16, h + 0.166, 0.063, 0xc1b6a6, 'grain');
  box(x, y, z + 0.055, w + 0.008, h + 0.011, 0.029, 0x38291f, 'timber');
  box(x, y, z + 0.078, w - 0.043, h - 0.056, 0.014, 0x1e1b19);
  box(x, y - h / 2 - 0.069, z + 0.067, w + 0.24, 0.109, 0.205, ash, 'grain');
  if (bars)
    for (let j = 1; j <= bars; j++)
      box(x + w * (j / (bars + 1) - 0.5), y, z + 0.104, 0.057, h, 0.072, 0x889792, 'grain');
}

function steppedPier(x, z) {
  box(x, 1.623, z, 0.474, 2.79, 0.521, clay, 'smoked');
  for (let [h, w, height, col] of [
    [0.303, 0.594, 0.126, grey],
    [0.705, 0.5, 0.713, green],
    [1.093, 0.554, 0.068, grey],
    [2.727, 0.552, 0.103, grey],
    [2.83, 0.625, 0.104, pale],
    [2.906, 0.669, 0.059, green],
    [3.023, 0.701, 0.158, pale],
  ]) {
    box(x, h, z, w, height, w, col, 'grain');
  }
}
function infill(sign, z) {
  box(sign * 2.092, 1.751, z - 0.126, 2.179, 2.792, 0.264, 0x966440, 'plaster');
  // Rough masonry seen through lost patches of lime render.
  for (let r = 0; r < 16; r++) {
    for (let k = 0; k < 10; k++) {
      const u = k + 10 * r + sign * 0.675;
      const x = sign * (1.197 + k * 0.197 + (r % 2) * 0.074 + noise(u) * 0.034);
      const y = 0.554 + r * 0.163 + noise(u + 1) * 0.079;
      const col = tone(y < 1.276 ? 0xb0764c : 0xd8a576, u, 0.56);
      const ring = Array.from({ length: 7 }, (_, j) => {
        const a = ((j + noise(u + j) * 0.37) * Math.PI * 2) / 7;
        return [
          x + Math.cos(a) * (0.083 + noise(u + j * 0.34) * 0.067),
          y + Math.sin(a) * (0.06 + noise(u + j * 0.043) * 0.075),
          z + noise(u + 3 * j) * 0.028,
        ];
      });
      const p = [x, y, z + 0.025 + noise(u + 7) * 0.011];
      ring.forEach((v, i) => tri(p, v, ring[(i + 1) % 7], col, 'plaster', tint(col, 0.85)));
    }
  }
}
function relief(x, y, z) {
  for (let side of sides) {
    box(x + side * 0.237, y, z, 0.018, 0.482, 0.017, green, 'grain');
    box(x, y + side * 0.232, z, 0.48, 0.018, 0.017, green, 'grain');
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const at = (l, w) => [
      x + Math.sin(a) * l + Math.cos(a) * w,
      y + Math.cos(a) * l - Math.sin(a) * w,
      z + 0.007,
    ];
    for (let side of sides) {
      rod(at(0.023, 0), at(0.117, side * 0.049), 0.012, green, 0.018, 5);
      rod(at(0.117, side * 0.049), at(0.2, 0), 0.018, green, 0.009, 5);
    }
  }
}
function plaque(sign) {
  const x = sign * 3.183,
    y = sign > 0 ? 2.276 : 1.973;
  box(x, y, 6.244, 0.32, 0.203, 0.036, sign > 0 ? 0x2b536e : 0x5c3d36);
  for (let side of sides) {
    box(x + side * 0.148, y, 6.265, 0.005, 0.18, 0.005, pale);
    box(x, y + side * 0.09, 6.265, 0.3, 0.005, 0.005, pale);
  }
  if (sign > 0) {
    for (let dx of [-0.053, 0.006]) box(x + dx, y - 0.007, 6.267, 0.014, 0.112, 0.006, pale);
    for (let dy of [-0.056, -0.007, 0.042]) box(x + 0.033, y + dy, 6.267, 0.065, 0.014, 0.006, pale);
    box(x + 0.058, y - 0.032, 6.267, 0.014, 0.048, 0.006, pale);
  }
}
function gateway() {
  // Front room cut through on axis to the light well. The entry is recessed
  // behind a heavy stone head and two nested column pairs.
  const z = 4.829;
  box(0, 0.302, 5.484, 6.68, 0.415, 2.05, 0xd4cabe, 'slab');
  for (let i = 0; i < 2; i++)
    cut(0, 0.094 + 0.172 * i, 7.026 - 0.312 * i, 2.65 - i * 0.167, 0.197, 0.428, 0xc4b8a6, 'step');
  for (const sign of sides) {
    // Crumbling masonry behind the stone columns. Individual earthen stones
    // are restricted to the exposed spots shown beside the open doorway.
    infill(sign, z);
    cut(sign * 0.878, 1.641, z + 0.066, 0.355, 2.48, 0.398, green, 'grain');
    cut(sign * 1.642, 0.938, z + 0.127, 0.685, 0.844, 0.154, green, 'grain');
    relief(sign * 1.642, 0.859, z + 0.212);
    box(sign * 1.642, 1.371, z + 0.153, 0.688, 0.11, 0.22, pale, 'grain');
    for (let x of [1.191, 2.083]) {
      cut(sign * x, 1.784, z + 0.21, 0.207, 2.495, 0.22, grey, 'grain');
      box(sign * x, 0.571, z + 0.21, 0.274, 0.135, 0.313, green, 'grain');
    }
    steppedPier(sign * 3.183, 5.971);
    plaque(sign);
    // Inward opening plank doors with iron cross straps.
    for (let k = 0; k < 5; k++)
      box(
        sign * 0.679,
        1.643,
        z - 0.149 - 0.139 * k,
        0.076,
        2.262,
        0.131,
        tone(0xc1894d, k + sign),
        'timber',
      );
    for (let h of [1.036, 2.388]) box(sign * 0.628, h, z - 0.423, 0.024, 0.098, 0.677, 0x40332b);
    box(sign * 2.696, 1.66, 2.967, 0.223, 2.724, 3.622, 0xd4bea6, 'brick');
    for (let x of [1.197, 2.163]) {
      const X = x * sign;
      for (let [h, w, d] of [
        [3.23, 0.412, 0.211],
        [3.041, 0.287, 0.231],
        [2.93, 0.24, 0.048],
        [2.874, 0.194, 0.085],
      ]) {
        box(X, h, 5.902, w, d, w, 0x78533b, 'timber');
      }
      rod([X, 2.862, 5.902], [X, 2.689, 5.902], 0.113, 0x533c31, 0.036, 8);
    }
  }
  box(0, 2.911, z + 0.046, 2.122, 0.287, 0.405, green, 'grain');
  box(0, 2.973, z + 0.262, 0.702, 0.162, 0.057, 0xb9a683, 'grain');
  for (const sign of sides) {
    box(0, 2.973 + sign * 0.088, z + 0.279, 0.741, 0.022, 0.051, grey, 'grain');
    box(sign * 0.36, 2.973, z + 0.279, 0.023, 0.162, 0.051, grey, 'grain');
    rod([sign * 0.663, 2.949, z + 0.23], [sign * 0.663, 2.949, z + 0.352], 0.089, green, 0.074, 10);
  }
  box(0, 3.212, 5.868, 6.037, 0.316, 0.316, 0x79452f, 'timber');
  box(0, 3.28, 3.71, 5.74, 0.115, 4.79, 0x412b1c, 'timber');
  for (let k of [-1, 1]) {
    box(k * 2.621, 1.912, 1.112, 0.202, 2.771, 0.21, wood, 'timber');
    box(k * 2.621, 0.56, 1.112, 0.322, 0.29, 0.322, green, 'grain');
  }
}

function frontHall() {
  gateway();
  for (const sign of sides) {
    const x = 5.813 * sign,
      w = 4.922,
      z = 6.191;
    box(x, 1.67, 3.92, w, 2.856, 4.54, 0xf9e5d7, 'brick');
    box(x, 0.519, z, w + 0.034, 0.911, 0.065, 0xede7e1, 'plaster');
    box(x, 1.029, z + 0.043, w, 0.143, 0.136, 0xd2c6b6, 'arch');
    box(x, 2.88, z + 0.021, w, 0.16, 0.144, lime, 'grain');
    box(x, 2.72, z + 0.02, w, 0.092, 0.169, 0xb2937a, 'grain');
    box(x, 2.998, z + 0.032, w, 0.074, 0.172, ash, 'grain');
    for (let edge of sides)
      box(x + edge * (w / 2 - 0.153), 1.536, z + 0.015, 0.27, 2.324, 0.081, 0xefccae, 'smoked');
    plasterScars(x, w, z, 2.706, 50 + sign);
    recessWindow(x - 0.149 * sign, z, 0.642, 0.756, 1.368, 0);
    // Transitional rooms between the front and rear halls frame the central skywell.
    box(sign * 6.439, 1.754, -0.398, 4.33, 2.886, 4.547, 0xf5dfcd, 'smoked');
    box(sign * 4.137, 1.831, -0.56, 0.182, 2.73, 3.59, 0x764632, 'timber');
    for (let z of [-1.947, -0.562, 0.811]) {
      box(sign * 3.54, 1.974, z, 0.162, 2.634, 0.162, 0x644638, 'timber');
      box(sign * 3.54, 0.751, z, 0.27, 0.265, 0.27, green, 'grain');
    }
    roof(sign * 5.89, 3.939, 5.21, 5.23, 3.136, 1.197, 0.411);
    roof(sign * 6.012, -0.538, 4.047, 5.663, 3.19, 0.976, 0.12, Math.PI / 2);
  }
  roof(0, 3.91, 6.967, 5.51, 3.493, 1.146, 0.428);
}
function rearHall() {
  box(0, 2.23, -5.948, 17.768, 3.444, 5.826, 0xdfbf9f, 'brick');
  box(0, 0.904, -3.074, 17.716, 0.745, 0.244, 0xc8bdb0, 'grain');
  for (let i = -5; i <= 5; i++) {
    const X = i * 1.492;
    box(X, 2.055, -2.987, 1.436, 2.764, 0.135, tint(0x59301f, i === 0 ? 0.42 : 0.95), 'timber');
    for (let k = -2; k <= 2; k++) box(X + 0.255 * k, 2.39, -2.901, 0.043, 1.857, 0.048, wood, 'timber');
  }
  for (let i = -5; i <= 5; i++) {
    const X = i * 1.55;
    box(X, 2.226, -2.574, 0.161, 3.422, 0.161, 0x714333, 'timber');
    box(X, 0.671, -2.574, 0.272, 0.237, 0.272, grey, 'grain');
  }
  box(0, 3.769, -2.56, 17.5, 0.231, 0.246, wood, 'timber');
  for (let sign of sides) roof(sign * 7.161, -5.607, 3.839, 7.127, 3.984, 1.502, 0.492);
  roof(0, -5.68, 10.851, 7.403, 4.336, 1.784, 0.653);
}
function sideRanges() {
  // Narrow outer wings, with a lower connecting roof and a small covered gate
  // on either side. Front end walls are pierced by a single barred window.
  for (let sign of sides) {
    const x = sign * 12.757;
    box(x, 1.49, 2.547, 3.289, 2.48, 7.599, 0xfee2cb, 'brick');
    box(x, 0.572, 2.596, 3.348, 0.951, 7.642, 0xe1d6bf, 'grain');
    box(x, 2.55, 6.404, 3.367, 0.148, 0.153, 0xe5d0b7, 'grain');
    box(x, 2.691, 6.406, 3.411, 0.127, 0.176, 0x7a7062, 'step');
    for (let e of sides) box(x + e * 1.538, 1.426, 6.405, 0.214, 2.729, 0.192, 0xb4aeb0, 'grain');
    plasterScars(x, 2.976, 6.354, 2.515, 81 + sign);
    recessWindow(x, 6.368, 0.697, 0.816, 1.331, 4);
    locate(x, 2.395, (sign * Math.PI) / 2);
    for (let dx of [-1.238, 1.421]) recessWindow(dx, 1.67, 0.506, 0.783, 1.446, 3);
    locate();
    box(sign * 11.707, 1.617, -5.077, 5.228, 2.608, 7.082, 0xf5d7c6, 'brick');
    box(sign * 11.707, 0.694, -5.077, 5.271, 0.838, 7.119, 0xc2b09c, 'plaster');
    const gate = sign * 9.7;
    box(gate, 1.6, 2.69, 2.805, 2.55, 3.22, 0xe8cdbb, 'brick');
    box(gate, 1.59, 4.414, 1.643, 2.559, 0.156, 0x2b201a, 'timber');
    for (let j = -6; j <= 6; j++) box(gate + j * 0.111, 0.893, 4.547, 0.061, 1.144, 0.073, wood, 'timber');
    box(gate, 1.45, 4.547, 1.517, 0.102, 0.095, 0x72513e, 'timber');
    for (let dx of [-1.196, 1.196]) {
      box(gate + dx, 1.593, 5.97, 0.202, 2.731, 0.209, 0x5a4030, 'timber');
      box(gate + dx, 0.423, 5.97, 0.305, 0.196, 0.305, ash, 'grain');
    }
    box(gate, 2.816, 5.926, 2.652, 0.172, 0.195, 0x5e392b, 'timber');
    roof(x, 2.558, 8.131, 3.673, 2.791, 0.708, 0.077, Math.PI / 2);
    roof(gate, 3.654, 3.213, 5.461, 2.959, 0.71, 0.067);
    roof(sign * 11.698, -4.89, 7.559, 5.658, 2.971, 1.043, 0.086, Math.PI / 2);
  }
}

export function buildNeighbor({ ground }) {
  base(ground);
  frontHall();
  rearHall();
  sideRanges();
  origin();
}
