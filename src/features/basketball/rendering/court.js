// Registration to Esri World Imagery tile 18/112203/217235. The roof outlines
// and colour blocks are visible. Heights, joinery and use of the buildings
// cannot be read from this image. See docs/court.md for control points.
import { box, cut, origin, patch, quad, rod, sides, tint, tri, trackVertices } from '../../../world/graphics/model.js';
import { courtLayout } from '../domain/court-layout.js';

export const courtCenter = courtLayout.center;
export const netStrands = [];
const [X, Z] = courtCenter;
const yaw = courtLayout.yaw,
  C = Math.cos(yaw),
  S = Math.sin(yaw);
const world = (x, z) => [X + C * x + S * z, Z - S * x + C * z];
const use = (x = 0, z = 0, y = 0, a = 0) => {
  const [u, v] = world(x, z);
  origin(u, y, v, yaw + a);
};
const deck = courtLayout.deck,
  upper = -18.75;
const halls = [
  // local x,z, clockwise angle, plan width and depth, base, roof type
  [15.63, 18.63, 0.076, 32.42, 9.61, deck, 'grey'],
  [-24.53, 21.28, -0.012, 22.34, 12.16, deck, 'blue'],
  [7, 51.28, 0.046, 36.82, 10.08, upper, 'red'],
];
const lanes = [
  [
    4.4,
    [
      [79, -15.77],
      [72, -20],
      [57, -20.72],
      [39.56, -17.68],
      [28.75, -17.9],
      [21.21, -15.04],
      [15, -12.36],
      [8, -12.08],
      [-12, -12.1],
      [-22, -11.36],
      [-29.6, -13.86],
      [-36.15, -21.19],
      [-39.15, -30.66],
      [-43.85, -40.98],
    ],
  ],
  [
    3.36,
    [
      [19.1, -13.21],
      [24.56, -8.62],
      [34.85, 5.33],
      [38.96, 15.28],
      [39.28, 29.13],
      [34.69, 46.39],
      [34.3, 56.87],
      [33.65, 71.25],
      [39.5, 83.28],
    ],
  ],
  [
    2.47,
    [
      [35.65, 42.12],
      [29.36, 42.21],
      [15.12, 42.48],
      [2.07, 42.55],
      [-12.29, 42.49],
    ],
  ],
];
const smooth = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
export function courtTerrain(x, z, base) {
  if (x < -238 || x > -97 || z < -60 || z > 96) return base;
  const u = (x - X) * C - (z - Z) * S,
    v = (x - X) * S + (z - Z) * C;
  const low = Math.max(-39 - u, u - 33, -15.9 - v, v - 29.5);
  const high = Math.max(-14 - u, u - 30, 41 - v, v - 60);
  const y = base + (deck - base) * (1 - smooth(low / 11.4));
  return y + (upper - y) * (1 - smooth(high / 11.5));
}
function contains(u, v, m) {
  for (const [x, z, rot, w, d] of halls) {
    const c = Math.cos(rot),
      s = Math.sin(rot);
    if (Math.abs((u - x) * c - (v - z) * s) <= w / 2 + m && Math.abs((v - z) * c + (u - x) * s) <= d / 2 + m)
      return true;
  }
  return false;
}
export function courtBlocked(x, z, margin = 0) {
  if (x < -232 - margin || x > -115 + margin || z < -26 - margin || z > 76 + margin) return false;
  const u = (x - X) * C - (z - Z) * S,
    v = (x - X) * S + (z - Z) * C;
  return (
    contains(u, v, margin) || (Math.abs(Math.abs(u) - 15.67) < 0.742 + margin && Math.abs(v) < 0.532 + margin)
  );
}
export function courtOccupied(x, z, margin = 0) {
  if (x < -246 - margin || x > -88 + margin || z < -62 - margin || z > 91 + margin) return false;
  const u = (x - X) * C - (z - Z) * S,
    v = (x - X) * S + (z - Z) * C;
  if (u > -37 - margin && u < 33 + margin && v > -14.8 - margin && v < 28 + margin) return true;
  if (u > -14 - margin && u < 30 + margin && v > 40 - margin && v < 58 + margin) return true;
  for (const [width, line] of lanes) {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = line[i - 1],
        dx = line[i][0] - a,
        dz = line[i][1] - b;
      const t = Math.max(0, Math.min(1, ((u - a) * dx + (v - b) * dz) / (dx * dx + dz * dz)));
      if ((u - a - t * dx) ** 2 + (v - b - t * dz) ** 2 < (width / 2 + margin) ** 2) return true;
    }
  }
  return false;
}

const red = 0xc56750,
  green = 0x40897d,
  chalk = 0xf3eede,
  iron = 0x435d58;
const lineY = 0.189;
function paint(x, y, z, w, d, color) {
  const a = x - w / 2,
    b = x + w / 2,
    f = z + d / 2,
    g = z - d / 2;
  quad([a, y, f], [b, y, f], [b, y, g], [a, y, g], color, 'road', w / 3.9, d / 3.9, a / 3.9, -f / 3.9);
}
function arc(x, z, r, ang, start = 0, n = 60, y = lineY) {
  const at = (i, q) => [x + Math.cos(start + (ang * i) / n) * q, y, z + Math.sin(start + (ang * i) / n) * q];
  for (let i = 0; i < n; i++)
    quad(at(i, r), at(i + 1, r), at(i + 1, r - 0.061), at(i, r - 0.061), chalk, 'plaster', 0.17, 0.041);
}
function hoop(sign) {
  // Opaque white backboard with inset shooting rectangle, box-section steel
  // frame, tension braces, flared cast base, rolled rim and a knotted net.
  use(sign * 12.425, 0, deck + 0.16, sign > 0 ? 0 : Math.PI);
  cut(3.245, 0.128, 0, 1.46, 0.256, 1.039, 0x949795, 'grain', 0.031);
  box(3.01, 1.709, 0, 0.245, 3.08, 0.241, iron);
  box(1.74, 3.161, 0, 2.598, 0.172, 0.191, iron);
  for (let side of sides) {
    rod([3.6, 0.239, 0.368 * side], [2.98, 2.72, 0], 0.053, iron, 0.053, 6);
    rod([3.013, 1.91, 0], [1.224, 3.123, 0.052 * side], 0.059, iron, 0.059, 6);
    rod([2.762, 3.144, 0], [0.53, 3.838, 0.64 * side], 0.035, iron, 0.034, 7);
  }
  box(0.437, 3.475, 0, 0.08, 1.05, 1.8, 0xd1d3c6, 'plaster');
  for (let side of sides) {
    box(0.39, 3.475 + 0.501 * side, 0, 0.019, 0.047, 1.8, iron);
    box(0.39, 3.475, 0.874 * side, 0.019, 1.05, 0.052, iron);
    box(0.386, 3.294, 0.271 * side, 0.017, 0.456, 0.041, 0xa64530);
    box(0.386, 3.294 + side * 0.203, 0, 0.017, 0.045, 0.57, 0xa64530);
  }
  box(0.309, 3.042, 0, 0.225, 0.053, 0.134, 0xbd4c25);
  const p = (i, h = 0, r = 0.231) => [
    r * Math.cos((i * Math.PI) / 12),
    3.05 - h,
    r * Math.sin((i * Math.PI) / 12),
  ];
  function strands(i) {
    for (let j = 0; j < 3; j++)
      for (let k of sides) {
        const R = [0.222, 0.189, 0.148, 0.141];
        rod(
          p(i + j, j * 0.128, R[j]),
          p(i + j + k, (j + 1) * 0.128, R[j + 1]),
          0.0039,
          0xeeeae1,
          0.0037,
          3,
          false,
        );
      }
  }
  for (let i = 0; i < 24; i++) {
    rod(p(i), p(i + 1), 0.012, 0xb7441f, 0.012, 6, false);
    if (i % 2) continue;
    if (sign > 0) netStrands.push(trackVertices(() => strands(i)));
    else strands(i);
  }
}
function surface() {
  use(0, 0, deck);
  box(0, -0.391, 0, 35.22, 1.081, 18.82, 0x968f84, 'road');
  paint(0, 0.16, 0, 35.22, 18.82, red);
  paint(0, 0.171, 0, 28, 15, green);
  paint(0, lineY, 0, 0.068, 15, chalk);
  for (let s of sides) {
    paint(11.096 * s, 0.179, 0, 5.808, 4.92, red);
    paint(0, lineY, 7.5 * s, 28.08, 0.068, chalk);
    paint(14 * s, lineY, 0, 0.066, 15, chalk);
    paint(8.19 * s, lineY, 0, 0.063, 4.92, chalk);
    for (let side of sides) {
      paint(11.094 * s, lineY, side * 2.46, 5.806, 0.062, chalk);
      paint(12.524 * s, lineY, side * 6.604, 2.951, 0.062, chalk);
      for (let k of [9.127, 10.103, 11.074, 12.432]) paint(k * s, lineY, side * 2.548, 0.057, 0.161, chalk);
    }
    const theta = Math.asin(6.604 / 6.75),
      a = s > 0 ? Math.PI : 0;
    arc(12.425 * s, 0, 6.75, 2 * theta, a - theta, 58);
    arc(8.19 * s, 0, 1.821, Math.PI, a - Math.PI / 2, 30);
    for (let k = 0; k < 11; k++) arc(8.19 * s, 0, 1.821, 0.17, a + Math.PI / 2 + (k * Math.PI) / 11, 3);
    arc(12.425 * s, 0, 1.262, Math.PI, a - Math.PI / 2, 22);
  }
  for (let i = 0; i < 48; i++) {
    const p = (k) => [1.81 * Math.cos((k * Math.PI) / 24), 0.181, 1.81 * Math.sin((k * Math.PI) / 24)];
    tri([0, 0.181, 0], p(i + 1), p(i), red, 'road');
  }
  arc(0, 0, 1.824, 2 * Math.PI);
  for (let s of sides) hoop(s);
}

// Cut-and-fill pads step up from the edge of the playing area to the long
// terracotta roof. Use continuous stone courses on exposed vertical faces.
function pad(x, z, y, w, d, h = 0.135) {
  box(x, y - 0.863, z, w, 1.91, d, 0xb8ac97, 'rock');
  cut(x, y + 0.088, z, w + 0.11, 2 * (h - 0.088), d + 0.11, 0xc6bda9, 'road', 0.012);
}
function windowAt(x, y, z, w, door = false, bars = false) {
  const h = door ? 2.212 : 1.386;
  box(x, y, z - 0.022, w + 0.116, h + 0.117, 0.107, 0xa8a198, 'grain');
  box(x, y, z - 0.081, w, h, 0.027, door ? 0x683e26 : 0x283033, door ? 'timber' : '');
  for (let s of sides) {
    const xx = x + s * w * 0.244;
    box(xx, y, z - 0.104, w * 0.46, h - 0.081, 0.027, door ? 0x8e6645 : 0x435658, door ? 'timber' : '');
    box(x + s * w * 0.484, y, z - 0.141, 0.041, h, 0.053, 0xd7d4bf);
  }
  box(x, y, z - 0.129, 0.052, h, 0.051, 0xb8b6a6);
  if (!door) {
    box(x, y + h * 0.194, z - 0.134, w, 0.043, 0.052, 0xcbcdc2);
    if (bars) for (let k = -4; k <= 4; k++) box(x + (k * w) / 10, y, z - 0.173, 0.021, h, 0.029, 0x454a45);
    box(x, y - h * 0.5 - 0.031, z - 0.091, w + 0.211, 0.094, 0.235, 0xd0c7b6, 'grain');
  } else {
    box(x + 0.075, y - 0.103, z - 0.14, 0.033, 0.23, 0.038, 0x979387);
  }
}
function pitched(w, d, h, kind) {
  const blue = kind === 'blue',
    terracotta = kind === 'red',
    a = w / 2,
    b = d / 2;
  const rise = blue ? 0.94 : terracotta ? 1.542 : 1.037;
  const tile = blue ? 0x4d6070 : terracotta ? 0xf0a280 : 0xc9bdb2;
  const trim = blue ? 0x3e4c57 : terracotta ? 0x985641 : 0x6d645e;
  for (let s of sides) {
    const n = blue ? 54 : Math.round(w / 0.33);
    const V = (i, t, lift = 0) => [-a + (w * i) / n, h + rise * (1 - t) + lift, s * t * b];
    for (let i = 0; i < n; i++) {
      const color = tint(tile, 0.918 + 0.113 * Math.cos(1.45 * i + 17 * s));
      for (let k of [0, 0.5]) {
        let u = i + k,
          v = u + 0.5,
          up = k === 0 ? 0.037 : 0;
        let pts = [V(u, 0, up), V(v, 0, 0.037 - up), V(v, 1, 0.037 - up), V(u, 1, up)];
        markDeck('hall '+kind);
        patch(
          pts,
          pts.map(([x, y, z]) => [x / 2.46, z / 2.64]),
          color,
          blue ? 'plaster' : 'slateTile',
        );
        markDeck();
      }
    }
    box(0, h - 0.037, s * b, w + 0.061, 0.158, 0.124, trim, blue ? '' : 'timber');
    tri(
      [s * (a - 0.11), h, -b],
      [s * (a - 0.11), h + rise, 0],
      [s * (a - 0.11), h, b],
      blue ? 0x506270 : 0xc9baa6,
      'plaster',
    );
    for (let k of sides) rod([s * a, h + 0.06, k * b], [s * a, h + rise + 0.057, 0], 0.068, trim, 0.068, 6);
  }
  rod([-a - 0.07, h + rise + 0.043, 0], [a + 0.07, h + rise + 0.043, 0], 0.105, trim, 0.105, 7);
}
function rangeBlock([x, z, angle, w, d, level, kind]) {
  use(x, z, level, angle);
  const a = w / 2,
    b = d / 2,
    blue = kind === 'blue',
    high = kind === 'red';
  pad(0, -0.691, 0, w + 0.31, d + 1.57, 0.186);
  if (blue) {
    box(0, 2.284, b - 0.53, w - 0.739, 4.23, 0.236, 0xc9bda9, 'plaster');
    for (let s of sides) box(s * (a - 0.481), 0.626, 0, 0.16, 0.777, d - 1.127, 0xb2a791, 'grain');
    for (let k = 0; k <= 5; k++) {
      const X = (k / 5 - 0.5) * (w - 1.266);
      for (let s of sides) {
        box(X, 2.313, s * (b - 0.59), 0.151, 4.285, 0.163, iron);
        cut(X, 0.381, s * (b - 0.59), 0.33, 0.387, 0.33, 0xb2aba1, 'grain');
        rod([X, 4.231, s * (b - 0.577)], [X, 4.534, s * 0.29], 0.073, iron, 0.073, 5);
        rod([X, 4.224, s * (b - 0.578)], [X, 5.215, 0], 0.072, iron, 0.072, 5);
      }
      box(X, 4.272, 0, 0.133, 0.17, d - 1.043, iron);
    }
    pitched(w, d, 4.315, kind);
    return;
  }
  const bays = high ? 10 : 9,
    span = (w - 1.018) / bays,
    wall = 1.952 - b,
    edge = 0.633 - b;
  const plaster = high ? 0xd6bda8 : 0xe2d9c3;
  const rear = b - 0.505;
  box(0, 3.473, (wall + rear) * 0.5, w - 1.015, 6.632, rear - wall, plaster, 'plaster');
  box(0, 0.643, (wall + rear) * 0.5, w - 0.993, 0.969, rear - wall + 0.091, 0xb39f84, 'brick');
  for (let j = 0; j < 2; j++) {
    const y = 0.21 + j * 3.259;
    box(0, y - 0.046, 0, w - 0.66, 0.173, d - 0.895, 0xbdb4a7, 'grain');
    box(0, y + 3.083, edge, w - 0.862, 0.284, 0.215, plaster, 'plaster');
    for (let k = 0; k <= bays; k++) {
      const u = (k - bays / 2) * span;
      box(u, y + 1.587, edge, 0.23, 3.122, 0.257, 0xe1d6c1, 'plaster');
      if (k === bays) continue;
      windowAt(
        u + span * 0.488,
        y + (k % 4 === 1 ? 1.121 : 1.584),
        wall,
        k % 4 === 1 ? 1.314 : 2.073,
        k % 4 === 1,
        !j,
      );
      if (j) {
        box(
          u + span * 0.5,
          y + 0.528,
          edge,
          span - 0.17,
          0.915,
          0.139,
          high ? 0xcb9a80 : 0xcdc5b4,
          high ? 'brick' : 'plaster',
        );
        box(u + span * 0.5, y + 1.024, edge, span, 0.085, 0.221, 0xbcb7a9, 'grain');
      }
    }
  }
  for (let s of sides) {
    rod(
      [s * (a - 0.447), 0.26, edge - 0.141],
      [s * (a - 0.447), 6.831, edge - 0.141],
      0.056,
      0x818077,
      0.056,
      7,
    );
    use(x, z, level, angle + (s * Math.PI) / 2);
    for (let j = 0; j < 2; j++)
      for (let off of [-2.517, 0.162]) windowAt(off, 1.81 + 3.26 * j, 0.508 - a, 1.361, false, !j);
  }
  use(x, z, level, angle + Math.PI);
  for (let j = 0; j < 2; j++)
    for (let k = 0; k < bays; k++) windowAt((k + 0.5 - bays / 2) * span, 1.82 + 3.259 * j, -rear, 1.475);
  use(x, z, level, angle);
  box(0, 6.744, 0, w - 0.511, 0.187, d - 0.486, 0x918881, 'grain');
  pitched(w, d, 6.825, kind);
}

// Follow the triangles actually drawn on the slope. The meshes change from
// two-metre squares to progressively wider rings at the west edge of land.js.
function roadBase(ground, x, z) {
  const h = ground(x, z);
  if (x >= -154) {
    const i = Math.floor(x / 2) * 2,
      j = Math.floor(z / 2) * 2;
    const u = (x - i) / 2,
      v = (z - j) / 2;
    const plane =
      (1 - Math.max(u, v)) * ground(i, j) +
      Math.min(u, v) * ground(i + 2, j + 2) +
      Math.abs(u - v) * (u > v ? ground(i + 2, j) : ground(i, j + 2));
    return Math.max(plane, h);
  }
  const s = (-154 * z) / x,
    j = 2 * Math.floor(s / 2),
    dr = Math.hypot(x, z) - Math.hypot(154, s);
  const i = Math.floor((Math.sqrt(4 + 0.736 * dr) - 2) / 0.368);
  const at = (k, t) => {
    const g = 1 + (2 * k + 0.184 * k * k) / Math.hypot(154, t);
    return [-154 * g, t * g];
  };
  const a = at(i, j),
    b = at(i + 1, j),
    c = at(i + 1, j + 2),
    d = at(i, j + 2);
  function sample(A, B, C) {
    const dx = B[0] - A[0],
      dz = B[1] - A[1],
      rx = C[0] - A[0],
      rz = C[1] - A[1];
    const area = dx * rz - dz * rx;
    const u = ((x - A[0]) * rz - (z - A[1]) * rx) / area;
    const v = ((z - A[1]) * dx - (x - A[0]) * dz) / area;
    return u < -0.001 || v < -0.001 || u + v > 1.001
      ? h
      : ground(...A) * (1 - u - v) + ground(...B) * u + ground(...C) * v;
  }
  return Math.max(h, sample(a, b, c), sample(a, c, d));
}
function road(ground, points, w, offset) {
  // Smooth changes of direction before draping the road on the local relief.
  const curve = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i],
      b = points[i + 1],
      l = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const prev = points[Math.max(i - 1, 0)],
      next = points[Math.min(i + 2, points.length - 1)];
    const n = Math.ceil(l / 0.82);
    for (let k = 0; k < n; k++) {
      const t = k / n,
        r = t * t,
        p = r * t;
      curve.push(
        a.map(
          (v, j) =>
            v +
            (b[j] - v) * (3 * r - 2 * p) +
            0.5 * ((b[j] - prev[j]) * (t - 2 * r + p) + (next[j] - v) * (p - r)),
        ),
      );
    }
  }
  curve.push(points[points.length - 1]);
  let prev;
  for (let i = 0; i < curve.length; i++) {
    const [x, z] = curve[i],
      a = curve[Math.max(0, i - 1)],
      b = curve[Math.min(curve.length - 1, i + 1)];
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const row = [-0.5, -0.25, 0, 0.25, 0.5].map((t) => {
      const u = x + Math.sin(angle) * t * w,
        v = z - Math.cos(angle) * t * w;
      return [u, roadBase(ground, ...world(u, v)) + offset, v];
    });
    if (i) {
      for (let k of [0, 1, 2, 3])
        quad(
          prev[k],
          prev[k + 1],
          row[k + 1],
          row[k],
          0xd5cbb9,
          'road',
          w / 12,
          0.246,
          (k * w) / 12,
          i * 0.246,
        );
      for (let k of [0, 4]) {
        const p = prev[k],
          q = row[k];
        quad(
          p,
          q,
          [q[0], q[1] - 0.73, q[2]],
          [p[0], p[1] - 0.73, p[2]],
          0x938779,
          'rock',
          0.271,
          0.251,
          i * 0.271,
          0.1,
        );
      }
    }
    prev = row;
  }
}

export function buildCourt({ ground }) {
  use();
  for (let i = 0; i < lanes.length; i++) road(ground, lanes[i][1], lanes[i][0], 0.104 - 0.018 * i);
  pad(-7.713, 1.062, deck, 54.67, 22.72);
  pad(-24.1, 12.566, deck, 21.761, 5.402, 0.144);
  pad(9.83, 11.713, deck, 23.56, 4.31, 0.139);
  pad(7, 44.374, upper, 37.01, 2.19, 0.143);
  for (const h of halls) rangeBlock(h);
  surface();
  origin();
}
import {markDeck} from '../../../world/graphics/model.js';
