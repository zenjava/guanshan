// Roof survey, by colour and position only. No institutional use is inferred.
// Pixel coordinates are relative to the NW corner of Esri 18/112203/217235.
// Negative v continues across the tile boundary into row 112202.
import { box, buildStructure, cut, markDeck, origin, patch, quad, rod, sides, tint } from '../../graphics/model.js';
import { eastX, eastZ, northX, northZ } from '../domain/site.js';
const { sin, cos, abs, min, max, PI, hypot } = Math;
function point(u, v) {
  const e = (u + 32.395) * 0.54118,
    n = (-115.906 - v) * 0.54053;
  return [eastX * e + northX * n, eastZ * e + northZ * n];
}
function survey([id, u, v, heading, w, d, y, floors, roof, finish]) {
  const [x, z] = point(u, v),
    a = Math.atan2(-eastZ, eastX) - (heading * PI) / 180;
  return { id, x, z, w, d, y, floors, roof, finish, a, c: cos(a), s: sin(a) };
}
const houses = [
  // Pale end roof, broad blue-grey pitched roof, narrow cross wing and the
  // solitary dark rectangular roof on the other side of the forecourt.
  ['pale', 28, -18, -19, 20.94, 8.26, -3.7, 1, 'pale', 0xd8c8ad],
  ['indigo', 61, 11, -24, 19.17, 11.43, -5.1, 2, 'indigo', 0xddccb2],
  ['cross', 91, 12, -63, 15.16, 7.19, -5.1, 2, 'grey', 0xd2c7b0],
  ['lower', 36, 57, -16, 20.72, 13.28, -7.9, 2, 'flat', 0xd1baa0],
  // Individual offsets, small breaks and a longer common axis on the bank
  // above the court. Their facades face the side lane to the southwest.
  ['short', 191, 19, 34, 10.73, 8.41, -13.28, 1, 'grey', 0xc5b29c],
  ['square', 213, 33, 35, 15.76, 11.76, -13.28, 2, 'flat', 0xe0d1b7],
  ['long', 238, 54, 43, 17.42, 8.04, -13.28, 2, 'grey', 0xd6c5a8],
  ['end', 259, 74, 45, 10.29, 7.7, -13.28, 1, 'grey', 0xdbb99a],
].map(survey);

// Anchor the west branch to the last visible point in the MNW drone photo.
// The end of the north-south branch meets the road drawn by court.js.
const approach = [
  (-0.5 * (776 - 611) + 0.866 * (78 - 549)) / 7,
  (-0.866 * (776 - 611) - 0.5 * (78 - 549)) / 7,
];
const tracks = [
  [
    2.83,
    [
      approach,
      ...[
        [64, -17],
        [77, -13],
        [98, -8],
        [110, 4],
        [113, 20],
        [105, 33],
        [89, 40],
        [72, 41],
        [59, 35],
        [48, 31],
      ].map((p) => point(...p)),
    ],
  ],
  [
    2.66,
    [
      [150, -87],
      [140, -88],
      [118, -117],
    ].map((p) => point(...p)),
  ],
  [
    3.08,
    [
      [112, 12],
      [132, 1],
      [153, -17],
      [159, -36],
      [156, -63],
      [150, -87],
      [164, -91],
      [176, -86],
      [184, -63],
      [192, -39],
      [202, -22],
      [220, -15],
      [243, -6],
      [267, 7],
      [283, 21],
      [281, 39],
      [264, 53],
      [257, 55],
    ].map((p) => point(...p)),
  ],
  [
    2.36,
    [
      [168, 24],
      [179, 31],
      [198, 43],
      [219, 58],
      [244, 82],
      [252, 90],
    ].map((p) => point(...p)),
  ],
  [
    2.89,
    [
      [174, 0],
      [164, -11],
      [153, -17],
    ].map((p) => point(...p)),
  ],
  [
    2.15,
    [
      [91, 41],
      [96, 57],
      [103, 62],
      [111, 64],
    ].map((p) => point(...p)),
  ],
];
const stream = [
  [131, -96],
  [139, -77],
  [145, -52],
  [146, -23],
  [144, -9],
  [133, 9],
  [120, 23],
  [113, 42],
  [105, 59],
  [101, 72],
].map((p) => point(...p));
const near = (x, z, margin = 0) =>
  x < -46 + margin && x > -203 - margin && z > -45 - margin && z < 122 + margin;
function edge(h, x, z) {
  const dx = x - h.x,
    dz = z - h.z;
  return max(abs(dx * h.c - dz * h.s) - h.w / 2, abs(dx * h.s + dz * h.c) - h.d / 2);
}
function distance(line, x, z) {
  let dist = 1e8;
  for (let i = 1; i < line.length; i++) {
    let [u, v] = line[i - 1],
      a = line[i][0] - u,
      b = line[i][1] - v;
    let t = max(0, min(1, ((x - u) * a + (z - v) * b) / (a * a + b * b)));
    dist = min(dist, (x - u - t * a) ** 2 + (z - v - t * b) ** 2);
  }
  return Math.sqrt(dist);
}
const falloff = (t) => (t < 0 ? 1 : t >= 1 ? 0 : 1 - t * t * (3 - 2 * t));
export function schoolTerrain(x, z, base) {
  if (!near(x, z)) return base;
  let blend = 0,
    total = 0,
    altitude = 0;
  for (const h of houses) {
    const d = edge(h, x, z);
    if (d <= 0.85) return h.y;
    if (d >= 8.32) continue;
    const strength = falloff((d - 1.52) / 6.8);
    const weight = strength / (d - 0.84) ** 2;
    blend = max(strength, blend);
    total += weight;
    altitude += weight * h.y;
  }
  const creekCut =
    x < -57 && x > -127 && z > 5 && z < 80 ? 0.57 * falloff((distance(stream, x, z) - 0.36) / 1.85) : 0;
  return (total > 0 ? base + (altitude / total - base) * blend : base) - creekCut;
}
export function schoolBlocked(x, z, margin = 0, down) {
  return near(x, z, margin) && houses.some(h=>!down?.('schoolyard '+h.id)&&edge(h,x,z)<=margin);
}
export function schoolOccupied(x, z, margin = 0) {
  if (!near(x, z, margin)) return false;
  return (
    schoolBlocked(x, z, margin + 1.5) ||
    tracks.some(([w, line]) => distance(line, x, z) < w / 2 + margin + 0.21) ||
    distance(stream, x, z) < 1.07 + margin
  );
}
const mortar = 0xb7b09e,
  lintel = 0xd2ccba,
  frame = 0x6b6256;
function opening(x, y, z, w, door, bars) {
  const h = door ? 2.332 : 1.493;
  const c = y + (door ? h * 0.5 : 1.615);
  box(x, c, z + 0.014, w + 0.102, h + 0.114, 0.077, 0xada392, 'grain');
  box(x, c, z + 0.062, w, h, 0.037, 0x322a20, 'timber');
  for (let s of sides) {
    box(
      x + s * w * 0.247,
      c,
      z + 0.089,
      w * 0.454,
      h - 0.118,
      0.031,
      door ? 0x996744 : 0x374847,
      door ? 'timber' : '',
    );
    box(x + s * w * 0.484, c, z + 0.097, 0.05, h, 0.071, frame, 'timber');
  }
  box(x, c, z + 0.108, 0.044, h, 0.067, frame, 'timber');
  box(x, c + h * 0.5 + 0.071, z + 0.076, w + 0.23, 0.121, 0.216, lintel, 'grain');
  if (door) {
    for (let s of sides)
      for (let k = 0; k < 3; k++)
        box(x + s * w * 0.243, y + 0.498 + k * 0.713, z + 0.113, w * 0.403, 0.553, 0.037, 0x795134, 'timber');
    box(x + 0.104, c, z + 0.146, 0.03, 0.227, 0.028, 0xa4936a);
  } else {
    box(x, c + h * 0.188, z + 0.109, w, 0.045, 0.052, mortar);
    box(x, c - h * 0.5 - 0.047, z + 0.088, w + 0.204, 0.109, 0.236, mortar, 'grain');
    if (bars) for (let i = -3; i <= 3; i++) box(x + (i * w) / 8, c, z + 0.137, 0.023, h, 0.025, 0x544e46);
  }
}

function roof(h, y) {
  const { w, d, id, roof } = h,
    a = w * 0.5,
    b = d * 0.5;
  if (roof === 'flat') {
    box(0, y, 0, w, 0.233, d, mortar, 'grain');
    markDeck('schoolyard ' + id);
    quad(
      [-a, y + 0.13, b],
      [a, y + 0.13, b],
      [a, y + 0.13, -b],
      [-a, y + 0.13, -b],
      0x77746d,
      'plaster',
      w / 2.9,
      d / 2.82,
    );
    markDeck();
    for (let s of sides) {
      box(0, y + 0.329, s * (b - 0.078), w, 0.411, 0.156, 0xa39c8f, 'plaster');
      box(s * (a - 0.078), y + 0.329, 0, 0.156, 0.411, d - 0.312, 0xa99d92, 'plaster');
      box(0, y + 0.555, s * (b - 0.078), w + 0.017, 0.047, 0.183, 0xb9b4a8, 'grain');
      box(s * (a - 0.078), y + 0.555, 0, 0.183, 0.047, d - 0.338, 0xb9b4a8, 'grain');
    }
    // Small dark rectangular interruption in the slab.
    box(1.064, y + 0.232, -0.908, 1.839, 0.227, 1.488, 0x76766d, 'grain');
    box(1.064, y + 0.36, -0.908, 1.579, 0.031, 1.221, 0x41403a, 'plaster');
    return;
  }
  const tile = roof !== 'pale',
    rise = tile ? 1.192 : 0.483;
  const n = Math.round(w / (tile ? 0.288 : 0.396));
  const col = roof === 'indigo' ? 0x798696 : tile ? 0xb0ada6 : 0xc9ccbf;
  const clay = tile ? 'slateTile' : 'plaster';
  for (let s of sides) {
    const P = (k, t, off = 0) => [-a + (w * k) / n, y + rise * (1 - t) ** 1.18 + off, b * t * s];
    markDeck('schoolyard ' + id);
    for (let i = 0; i < n; i++) {
      const c = tint(col, 0.96 + 0.081 * Math.sin(i * 51.776));
      for (let side of [0, 0.5]) {
        const R = (t, u) => P(i + side + t, u, side === t ? 0.035 : 0);
        const pts = [R(0, 0), R(0.5, 0), R(0.5, 1), R(0, 1)];
        patch(
          pts,
          pts.map((p) => [p[0] / 2.46, p[2] / 2.45]),
          c,
          clay,
        );
      }
    }
    markDeck();
    box(0, y - 0.056, b * s, w, 0.139, 0.113, tile ? 0x574a41 : 0x8b8274, tile ? 'timber' : 'grain');
    const p = P(0, 1),
      q = P(n, 1);
    for (let k = 0; k < n; k += 2)
      box(P(k + 0.5, 1)[0], y - 0.133, b * s - 0.157 * s, 0.086, 0.09, 0.344, 0x73513a, 'timber');
    for (let side of sides) {
      const u = side > 0 ? n : 0,
        A = P(u, 0),
        B = P(u, 1);
      rod(A, B, 0.085, 0x736b62, 0.061, 6);
      const dx = side * (a - 0.381);
      quad(
        [dx, y - 0.11, 0],
        [dx, y - 0.11, s * (b - 0.171)],
        [dx, y + 0.07, s * (b - 0.171)],
        [dx, y + rise, 0],
        h.finish,
        'brick',
        b / 3.04,
        rise / 2.89,
      );
    }
  }
  rod([-a - 0.099, y + rise + 0.042, 0], [a + 0.099, y + rise + 0.042, 0], 0.121, 0x6d645d, 0.121, 8);
}

function home(h) {
  const { x, y, z, w, d, floors, a, id, finish } = h;
  origin(x, y, z, a);
  const step = 3.271,
    base = 0.294,
    top = base + step * floors;
  const dark = id === 'indigo' || id === 'long';
  const f = d * 0.5 - 0.453,
    face = f - (dark ? 1.461 : 0.45),
    back = -f;
  const width = w - 0.785;
  box(0, -0.959, 0.313, w + 0.211, 2.237, d + 1.091, 0xada08a, 'rock');
  box(0, 0.172, 0.313, w + 0.295, 0.182, d + 1.179, 0xc3b69f, 'road');
  box(0, (top + base) * 0.5, (face + back) * 0.5, width, top - base, face - back, finish, 'plaster');
  box(0, 0.699, (face + back) * 0.5, width + 0.033, 0.887, face - back + 0.037, 0xe1d5c0, 'brick');
  const bays = Math.max(2, Math.round(width / 3.496)),
    span = width / bays;
  for (let j = 0; j < floors; j++) {
    const Y = base + j * step;
    box(0, Y - 0.038, 0, width + 0.181, 0.177, d - 0.472, 0xb7b1a5, 'grain');
    box(0, Y + step - 0.152, f, width + 0.104, 0.268, 0.211, 0xd7ccb0, 'plaster');
    for (let i = 0; i <= bays; i++) {
      const u = i * span - width * 0.5;
      box(u, Y + step * 0.492, f, 0.188, step, 0.205, 0xe2d9ca, 'plaster');
      box(u, Y + 0.211, f, 0.244, 0.327, 0.254, 0x898579, 'grain');
      if (i === bays) continue;
      const xc = u + span * 0.5;
      const door = (!j && i === Math.floor(bays * 0.5)) || (dark && i % 3 === 0);
      opening(xc, Y + 0.045, face, door ? 1.337 : min(span * 0.578, 1.933), door, !j);
      if (j && dark) {
        box(xc, Y + 0.438, f, span - 0.168, 0.699, 0.121, 0xd3c7b6, 'plaster');
        box(xc, Y + 0.808, f, span, 0.112, 0.194, 0xb9ac9e, 'grain');
        for (let k of [-1, 1]) box(xc + k * span * 0.316, Y + 0.934, f, 0.037, 0.232, 0.046, frame);
        box(xc, Y + 1.053, f, span, 0.052, 0.059, frame);
      }
    }
    origin(x, y, z, a + PI);
    for (let i = 0; i < bays; i++) opening((i + 0.5 - bays / 2) * span, Y, f, 1.257, false, j === 0);
    for (let s of sides) {
      origin(x, y, z, a + (s * PI) / 2);
      for (let k of [-1, 1])
        opening(k * (face - back) * 0.238 - s * (face + back) * 0.5, Y, width / 2, 1.093, false, j === 0);
    }
    origin(x, y, z, a);
  }
  for (let s of sides)
    rod(
      [s * (w * 0.5 - 0.254), 0.269, f + 0.134],
      [s * (w * 0.5 - 0.254), top, f + 0.134],
      0.059,
      0x969589,
      0.059,
      7,
    );
  box(0, top, 0, w - 0.366, 0.208, d - 0.303, 0xbcb5a5, 'grain');
  roof(h, top + 0.177);
}

// The path follows the rendered triangular grid to avoid cutting through the
// outside of the bend. Along the far rim a shallow skirt meets the slope.
function height(x, z, ground) {
  if (x < -154) return ground(x, z) + 0.091;
  const u = Math.floor(x / 2) * 2,
    v = Math.floor(z / 2) * 2,
    i = (x - u) / 2,
    j = (z - v) / 2;
  return (
    (1 - max(i, j)) * ground(u, v) +
    min(i, j) * ground(u + 2, v + 2) +
    abs(i - j) * (i > j ? ground(u + 2, v) : ground(u, v + 2))
  );
}
function ribbon(ground, path, w, level, water = false) {
  const points = [];
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1],
      [X, Z] = path[i];
    const count = Math.ceil(hypot(X - x, Z - z) / 0.6);
    for (let k = 0; k < count; k++) points.push([x + ((X - x) * k) / count, z + ((Z - z) * k) / count]);
  }
  points.push(path[path.length - 1]);
  let prev;
  for (let j = 0; j < points.length; j++) {
    const [x, z] = points[j],
      a = points[max(j - 2, 0)],
      b = points[min(j + 2, points.length - 1)];
    const inv = 1 / hypot(b[1] - a[1], b[0] - a[0]),
      dx = (b[1] - a[1]) * inv,
      dz = (a[0] - b[0]) * inv;
    const row = [-0.5, -0.25, 0, 0.25, 0.5].map((k) => {
      const u = x + k * w * dx,
        v = z + k * w * dz;
      return [u, height(u, v, ground) + level, v];
    });
    if (j) {
      for (let k = 0; k < 4; k++)
        quad(
          prev[k],
          row[k],
          row[k + 1],
          prev[k + 1],
          water ? 0x526c63 : 0xd3c8b4,
          water ? 'grain' : 'road',
          0.204,
          w / 11,
          j * 0.204,
          (k * w) / 11,
        );
      for (let k of [0, 4]) {
        const A = prev[k],
          B = row[k],
          up = water ? 0.116 : 0;
        quad(
          [A[0], A[1] + up, A[2]],
          [B[0], B[1] + up, B[2]],
          [B[0], B[1] - 0.424, B[2]],
          [A[0], A[1] - 0.424, A[2]],
          0x958b78,
          'rock',
          0.19,
          0.22,
          j * 0.19,
          0,
        );
      }
    }
    prev = row;
  }
}
export function buildSchoolyard({ ground }) {
  origin();
  ribbon(ground, stream, 1.062, 0.036, true);
  tracks.forEach(([w, line], j) => ribbon(ground, line, w, 0.093 + 0.012 * j));
  for(const h of houses)buildStructure('schoolyard '+h.id,()=>home(h));
  origin();
}
