// H19 candidate in the uphill cluster, aligned to refs/3-5 and heritage/report-23.
// The name is provisional. Gallery layout and back openings are inferred.
// +Z faces the approach. The moving red gate is furnished by the door layer.
import { box, cut, origin, patch, quad, rod, ring, markDeck, tint, sides } from '../../graphics/mesh-core.js';
import { hash, colour } from './heritage-roof.js';
const { PI, sin, cos, abs, max, min, ceil } = Math;
const grey = 0xbbbaae,
  lime = 0xe8e1d1,
  ash = 0x9e9e94,
  wood = 0x673a28,
  dark = 0x37231c,
  brick = 0xffe9d2;
const plans = new WeakMap();
function plan(h) {
  if (plans.has(h)) return plans.get(h);
  const a = h.w / 2,
    b = h.d / 2,
    X = a - 0.275,
    F = b - 0.31,
    G = b - 1.2;
  const rooms = [],
    post = [],
    paving = [];
  const slab = (l, r, t, f, y, col = grey, mat = 'step') =>
    paving.push([(l + r) / 2, (t + f) / 2, r - l, f - t, y, col, mat]);
  // A lower central court drains at the foot of the stone gallery.
  slab(-X - 0.05, X + 0.05, -F - 0.055, F + 0.054, 0.166, 0xc4beb1, 'pave');
  for (const s of sides) {
    const w = X - 1.826,
      x = s * (X - w / 2);
    rooms.push([x, (F + 3.56) / 2, w, F - 3.56, 3.079, 'front']);
    rooms.push([(s * (X + 4.768)) / 2, -0.13, X - 4.768, 7.38, 3.076, 'wing']);
    rooms.push([s * 1.368, G, 0.896, 0.325, 3.04, 'gate']);
    for (const v of [-2.32, 2.33]) post.push([s * 3.68, v, 0.225, v < 0 ? 3.56 : 2.979]);
    post.push([s * 1.649, 3.307, 0.201, 2.913]);
    post.push([s * 1.994, -2.464, 0.23, 3.588]);
    slab(s < 0 ? -X - 0.027 : 3.098, s < 0 ? -3.098 : X + 0.027, -2.59, 2.704, 0.29);
  }
  rooms.push([0, (-F - 3.82) / 2, 2 * X, F - 3.82, 3.744, 'rear']);
  slab(-X - 0.029, X + 0.029, 2.704, F + 0.033, 0.29);
  slab(-X - 0.029, X + 0.029, -F - 0.025, -2.59, 0.29);
  slab(-1.751, 1.751, F + 0.033, F + 0.414, 0.29);
  slab(-1.863, 1.863, F + 0.414, F + 0.782, 0.162);
  slab(-0.931, 0.931, G - 0.136, G + 0.147, 0.36, 0xa49e8e, 'grain');
  const result = { a, b, X, F, G, post, rooms, paving };
  plans.set(h, result);
  return result;
}
const inside = (u, v, m, [x, z, w, d]) => abs(u - x) <= w * 0.5 + m && abs(v - z) <= d * 0.5 + m;
export function daqianFloor(h, u, v) {
  let y =
    abs(u) < 2.84 && abs(v - 0.055) < 2.285
      ? 0.191
      : abs(u) < 3.114 && abs(v - 0.055) < 2.614
        ? 0.245
        : 0.045;
  for (const p of plan(h).paving) if (inside(u, v, 0.001, p)) y = max(y, p[4]);
  return y;
}
export function daqianBlocked(h, u, v, margin = 0) {
  const { rooms, post } = plan(h);
  for (const rect of rooms) if (inside(u, v, margin, rect)) return true;
  for (const [x, z, w] of post)
    if (abs(u - x) <= w * 0.5 + margin + 0.032 && abs(v - z) <= w * 0.5 + margin + 0.032) return true;
  return false;
}
function place(h, u = 0, v = 0, r = 0) {
  const c = cos(h.yaw),
    s = sin(h.yaw);
  origin(h.x + u * c + v * s, h.y, h.z + v * c - u * s, h.yaw + r);
}
function flagstones(p) {
  for (const [x, z, w, d, y, col, mat] of p.paving) box(x, (0.043 + y) / 2, z, w, y - 0.043, d, col, mat);
  // Central stone-lined runnel, with irregular flag lengths and old drain slots.
  for (const s of sides) {
    for (let i = 0; i < 6; i++) {
      cut(
        (i - 2.5) * 1.028,
        0.205,
        s * 2.492 + 0.055,
        1.021,
        0.082,
        0.24,
        colour(ash, i + s),
        'grain',
        0.009,
      );
      cut(
        s * 2.973,
        0.204,
        (i - 2.5) * 0.761 + 0.055,
        0.245,
        0.086,
        0.752,
        colour(ash, i + 3 * s),
        'grain',
        0.009,
      );
    }
    for (let i = 0; i < 6; i++) box(2.918 * s, 0.251, -1.975 + i * 0.064, 0.108, 0.012, 0.025, 0x493f32);
    box(s * 3.098, 0.281, 0.055, 0.117, 0.047, 5.294, ash, 'stone');
    box(0, 0.281, s * 2.646 + 0.055, 6.297, 0.047, 0.117, ash, 'stone');
  }
  for (let i = 0; i < 7; i++) {
    const n = i % 2 ? 6 : 5;
    for (let j = 0; j < n; j++) {
      const x = ((j + 0.5 - n / 2) * 5.668) / n,
        z = (i - 3) * 0.651 + 0.055;
      box(x, 0.175, z, 5.668 / n - 0.013, 0.032, 0.641, colour(0xb6afa2, i + j * 17, 0.137), 'step');
    }
  }
}
// A set of clipped Voronoi cells for the rubble masonry. This is limited
// to the two photographed entrance walls. The taper leaves mortar exposed.
const rubble = [
  0x998671, 0xb18e75, 0xcdb4a0, 0x9e8c78, 0xb9b9ab, 0xbda995, 0x807d71, 0xc9b799, 0xb99a82, 0xaeafa5,
];
function fieldstone(l, r, z, y0, y1, seed) {
  const nodes = [];
  const nx = ceil((r - l) / 0.303),
    ny = ceil((y1 - y0) / 0.248);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const k = i * 901.41 + j * 74.16 + seed;
      nodes.push([
        l + ((i + 0.025 + 0.95 * hash(k)) * (r - l)) / nx,
        y0 + ((j + 0.027 + 0.945 * hash(k + 0.1)) * (y1 - y0)) / ny,
        k,
      ]);
    }
  for (const [x, y, k] of nodes) {
    let face = [
      [l, y0],
      [r, y0],
      [r, y1],
      [l, y1],
    ];
    for (const [u, v] of nodes) {
      const a = u - x,
        b = (v - y) * 1.292;
      if ((!a && !b) || abs(a) > 1.06 || abs(b) > 1.12) continue;
      const c = 0.5 * (a * (u + x) + b * (v + y));
      const d = (p) => a * p[0] + b * p[1] - c;
      const clipped = [];
      for (let i = 0; i < face.length; i++) {
        const A = face[i],
          B = face[(i + 1) % face.length],
          m = d(A),
          n = d(B);
        if (m <= 0) clipped.push(A);
        if (m <= 0 !== n <= 0)
          clipped.push([A[0] + ((B[0] - A[0]) * m) / (m - n), A[1] + ((B[1] - A[1]) * m) / (m - n)]);
      }
      face = clipped;
    }
    if (face.length < 3) continue;
    const col = colour(rubble[Math.floor(hash(k + 0.244) * rubble.length)], k + 13, 0.249);
    const cx = face.reduce((t, p) => t + p[0] / face.length, 0),
      cy = face.reduce((t, p) => t + p[1] / face.length, 0);
    // Chip individual tips back into the cell. More exposed mortar at
    // chipped corners keeps the joint network loose, as in the photograph.
    const ring = (p, i, f) => [cx + (p[0] - cx) * f, cy + (p[1] - cy) * f, z + 0.002 + 0.017 * hash(k + i)];
    const q = face.map((p, i) => ring(p, i, 0.495 + 0.254 * hash(k + 0.7 * i)));
    const outer = face.map((p, i) => {
      const f = 0.778 + 0.184 * hash(k + 0.189 * i);
      return [cx + (p[0] - cx) * f, cy + (p[1] - cy) * f, z - 0.0014];
    });
    for (let i = 0; i < face.length; i++) {
      const j = (i + 1) % face.length;
      const side = [outer[i], outer[j], q[j], q[i]];
      patch(
        side,
        side.map(([X, Y]) => [X / 1.649, Y / 1.408]),
        tint(col, 0.85 + 0.22 * hash(i + k)),
        'grain',
      );
    }
    for (let i = 1; i < q.length - 1; i += 2) {
      const points = [q[0], q[i], q[i + 1], q[i + 2] || q[i + 1]];
      patch(
        points,
        points.map(([X, Y]) => [X / 1.409, Y / 1.312]),
        col,
        hash(k + 3) > 0.74 ? 'plaster' : 'grain',
      );
    }
  }
}
function windowBay(x, y, z, w = 0.61, h = 0.93) {
  const d = w / 2;
  box(x, y, z + 0.047, w + 0.25, h + 0.251, 0.073, brick, 'brick');
  box(x, y, z + 0.091, w + 0.026, h + 0.029, 0.053, 0x392a22, 'timber');
  for (const s of sides) {
    box(x + s * (d + 0.015), y, z + 0.136, 0.052, h + 0.089, 0.084, 0x85422c, 'timber');
    box(x, y + s * (h * 0.5 + 0.014), z + 0.124, w + 0.07, 0.073, 0.085, wood, 'timber');
  }
  for (let j = 1; j <= 3; j++)
    box(x + w * (j * 0.25 - 0.5), y, z + 0.154, 0.047, h, 0.061, 0x8e644e, 'timber');
  cut(x, y - h / 2 - 0.119, z + 0.104, w + 0.292, 0.117, 0.228, 0xb9aa95, 'grain');
  box(x, y + h / 2 + 0.11, z + 0.094, w + 0.283, 0.101, 0.192, 0xae6748, 'stone');
}
function leaf(x, y, z, w = 1.136, H = 2.099) {
  box(x, y + H / 2, z + 0.011, w + 0.162, H + 0.092, 0.125, dark, 'timber');
  for (let j = 0; j < 8; j++)
    box(
      x + w * ((j + 0.5) / 8 - 0.5),
      y + H / 2,
      z + 0.083,
      w / 8 - 0.009,
      H - 0.036,
      0.033,
      colour(wood, j + x),
      'timber',
    );
  for (const s of sides) {
    box(x + s * w * 0.5, y + H / 2, z + 0.108, 0.085, H + 0.024, 0.164, 0x573a29, 'timber');
    box(x, y + H * (0.5 + s * 0.469), z + 0.089, w, 0.081, 0.081, 0x774630, 'timber');
    ring(x + s * 0.083, y + H * 0.489, z + 0.12, 0.044, 0.013, 0xb59960, 10);
  }
  cut(x, y + H + 0.111, z + 0.079, w + 0.291, 0.142, 0.223, 0x8c7963, 'grain');
}
function walls(h, p) {
  const { X, F, G } = p;
  for (const [x, z, w, d, H, name] of p.rooms) {
    box(x, 0.353, z, w + 0.028, 0.488, d + 0.043, 0xbeb3a3, 'rock');
    box(x, (H + 0.574) / 2, z, w, H - 0.574, d, 0xece0cd, name === 'gate' ? 'brick' : 'rock');
    box(x, H - 0.058, z, w + 0.036, 0.131, d + 0.052, 0x9c8671, 'timber');
    if (name === 'front') {
      box(x, 1.781, F + 0.001, w, 2.382, 0.025, 0xf0e8d9, 'grain');
      fieldstone(x - w / 2, x + w / 2, F + 0.015, 0.602, 2.964, x);
      const j = ceil(w / 1.23);
      for (let i = 0; i < j; i++)
        box(
          x + w * ((i + 0.5) / j - 0.5),
          0.456,
          F + 0.055,
          w / j - 0.012,
          0.269,
          0.087,
          colour(ash, i + x),
          'stone',
        );
      windowBay(x * 1.156, 1.952, F + 0.036);
    }
  }
  // The gate leaves are articulated separately. Clear opening 1.84 × 2.29.
  for (const s of sides) {
    cut(s * 1.031, 1.47, G, 0.222, 2.357, 0.416, grey, 'grain');
    cut(s * 1.032, 0.458, G, 0.224, 0.336, 0.492, ash, 'step');
    box(s * 1.353, 1.555, G + 0.172, 0.117, 1.904, 0.032, 0x993328, 'plaster');
    box(s * 1.197, 1.479, G + 0.166, 0.073, 2.145, 0.078, wood, 'timber');
    box(s * 1.758, 1.66, F + 0.018, 0.154, 2.711, 0.227, 0x8b7460, 'grain');
    box(s * 1.55, 2.846, F - 0.258, 0.194, 0.252, 1.182, wood, 'timber');
    cut(s * 1.731, 0.407, F, 0.254, 0.264, 0.402, ash, 'stone');
  }
  box(0, 2.801, G, 2.603, 0.302, 0.447, grey, 'grain');
  box(0, 2.957, G, 3.671, 0.161, 0.368, wood, 'timber');
  box(0, 2.765, G + 0.244, 1.815, 0.139, 0.061, 0x7a3928, 'timber');
  for (const s of sides) {
    place(h, s * X, 0, (s * PI) / 2);
    for (const u of [-5.88, -0.72, 4.634]) windowBay(u, 1.843, 0.01, 0.469, 0.704);
    box(0, 0.48, 0.027, 2 * F, 0.208, 0.136, 0x998b78, 'stone');
    place(h, s * 4.768, 0, (-s * PI) / 2);
    for (const u of [-1.914, 1.871]) leaf(u, 0.29, 0.019, 1.081, 2.123);
    windowBay(0, 1.805, 0.029, 0.774, 0.856);
    // Inside of the front range and the two sides of the entrance passage.
    place(h, s * 1.826, 5.26, (-s * PI) / 2);
    leaf(0, 0.29, 0.031, 1.018);
    place(h, 0, 3.56, PI);
    windowBay(s * 2.823, 1.811, 0.032, 0.722, 0.812);
  }
  place(h, 0, -F, PI);
  for (const x of [-0.71, -0.34, 0.34, 0.71]) windowBay(x * X, 2.016, 0.016, 0.485, 0.853);
  place(h, 0, -3.82);
  box(0, 2.191, 0.013, 2 * X - 0.134, 2.996, 0.068, brick, 'smoked');
  leaf(0, 0.29, 0.048, 2.06, 2.547);
  for (let s of sides) {
    leaf(s * 3.38, 0.29, 0.048, 1.08, 2.209);
    windowBay(s * 1.922, 1.891, 0.054, 0.748, 1.157);
  }
  place(h);
  for (const [x, z, w, H] of p.post) {
    cut(x, 0.401, z, w + 0.12, 0.222, w + 0.12, ash);
    cut(x, 0.578, z, w + 0.044, 0.17, w + 0.044, grey);
    box(x, (H + 0.632) / 2, z, w, H - 0.632, w, wood, 'timber');
    for (let i = 0; i < 3; i++)
      box(x, H - 0.249 + 0.103 * i, z, w + 0.17 * i, 0.115, w + 0.104, wood, 'timber');
  }
  box(0, 3.486, -2.455, 8.074, 0.237, 0.254, wood, 'timber');
  box(0, 2.862, 3.311, 3.826, 0.181, 0.263, wood, 'timber');
  for (const s of sides) box(s * 3.697, 2.878, -0.015, 0.238, 0.174, 5.709, wood, 'timber');
}
// Shallow eaves, straight white mortar caps and dark newly laid tile fields.
function roof(h, label, x, z, W, D, y, rise, angle = 0, bow = 0.089) {
  place(h, x, z, angle);
  const a = W / 2,
    b = D / 2,
    N = ceil(W / 0.835),
    K = 5;
  const P = (u, v, up = 0) => [
    a * u,
    y + rise * (1 - abs(v)) ** 1.327 + bow * abs(u) ** 6 * (1 - 0.67 * abs(v)) + up,
    b * v,
  ];
  for (const s of sides) {
    markDeck(h.id + ' ' + label);
    for (let i = 0; i < N; i++) {
      const l = (2 * i) / N - 1,
        r = (2 * (i + 1)) / N - 1;
      for (let j = 0; j < K; j++) {
        const lo = (s * j) / K,
          hi = (s * (j + 1)) / K,
          points = [P(l, lo), P(r, lo), P(r, hi), P(l, hi)];
        patch(
          points,
          points.map(([u, Y, v]) => [u / 2.25, v / 2.253]),
          colour(0xb0b0ad, i * 2.63 + j * 0.107 + x + z, 0.116),
          'slateTile',
        );
      }
    }
    markDeck();
    for (let i = 0; i < N; i++) {
      const l = (2 * i) / N - 1,
        r = (2 * (i + 1)) / N - 1;
      quad(P(l, s), P(r, s), P(r, s, -0.127), P(l, s, -0.127), 0x514b48, 'stone', 0.48, 0.11);
      quad(
        P(l, s, -0.126),
        P(r, s, -0.126),
        P(r, s * 0.59, -0.168),
        P(l, s * 0.59, -0.168),
        0x604536,
        'timber',
        0.39,
        0.467,
      );
      for (const [dy, t, H, c] of [
        [-0.159, 1, 0.052, lime],
        [0.084, 0.011, 0.091, 0xd0cab7],
      ]) {
        quad(
          P(l, s * t, dy),
          P(r, s * t, dy),
          P(r, s * t, dy - H),
          P(l, s * t, dy - H),
          c,
          'grain',
          0.362,
          0.075,
        );
      }
      if (s > 0) rod(P(l, 0, 0.065), P(r, 0, 0.065), 0.072, 0xddd8cd, 0.072, 6, false);
    }
    const n = ceil(W / 0.269);
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) * 2) / n - 1,
        [X, Y, Z] = P(u, s);
      const col = hash(i + x) < 0.078 ? 0xc1b5a8 : colour(0x7a7570, i, 0.3);
      // Narrow cover tiles above the slate bed. Collision stays on the load-bearing patch.
      const crown = colour(0x62615a, i + z, 0.153);
      for (let j = 0; j < K; j++) {
        const v = (j * s) / K,
          w = ((j + 1) * s) / K;
        const A = P(u, v, 0.036),
          B = P(u, w, 0.036);
        for (const dir of sides) {
          const m = u + (dir * 0.046) / a;
          quad(P(m, v), P(m, w), B, A, crown, 'grain', 0.046, 0.38, 0, j * 0.31);
        }
      }
      quad(
        [X - 0.058, Y, Z + s * 0.023],
        [X + 0.058, Y, Z + s * 0.023],
        [X + 0.048, Y - 0.069, Z + s * 0.023],
        [X - 0.048, Y - 0.069, Z + s * 0.023],
        col,
        'stone',
        0.128,
        0.088,
      );
      if (i % 2 === 0) box(X, Y - 0.209, Z - s * 0.328, 0.082, 0.094, 0.546, colour(wood, i + x), 'timber');
    }
    box(0, y - 0.228, s * (b - 0.326), W - 0.194, 0.133, 0.163, wood, 'timber');
    for (let side of sides) {
      for (let j = 0; j < K; j++) {
        const l = (s * j) / K,
          r = (s * (j + 1)) / K,
          A = P(side, l),
          B = P(side, r);
        const f = [A, B, [B[0], y - 0.265, B[2]], [A[0], y - 0.265, A[2]]];
        patch(
          f,
          f.map((q) => [q[2] / 2.7, q[1] / 2.1]),
          0xe8d4bb,
          'rock',
        );
        rod(P(side, l, 0.016), P(side, r, 0.016), 0.078, lime, 0.078, 6, false);
        rod(P(side, l, -0.122), P(side, r, -0.122), 0.04, 0x88887d, 0.04, 5, false);
      }
    }
  }
  place(h);
}
export function buildDaqian(h) {
  const p = plan(h),
    { a, b } = p;
  place(h);
  flagstones(p);
  walls(h, p);
  const front = (b + 2.086) / 2,
    rear = -(b + 2.342) / 2;
  roof(h, 'front', 0, front, 2 * a, b - 1.738, 3.198, 0.879);
  for (const s of sides)
    roof(
      h,
      'wing ' + s,
      (s * (a + 3.364)) / 2,
      0.143,
      2 * front + 1.099,
      a - 3.36,
      3.156,
      1.213,
      PI / 2,
      0.048,
    );
  roof(h, 'rear', 0, rear, 2 * a, b - 1.995, 3.858, 1.069, 0, 0.147);
  origin();
  markDeck();
}
