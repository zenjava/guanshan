// Four houses with distinct documented silhouettes. Local +Z is the front.
// Sources and uncertainties for each elevation are listed in docs/heritage-special.md.
import { box, cut, origin, markDeck, quad, patch, tri, rod, tint, sides, ring } from '../../graphics/mesh-core.js';
const { cos, sin, abs, PI, max, min, hypot, ceil } = Math;
const tau = PI * 2,
  white = 0xefece3,
  stone = 0xc1bdae,
  ash = 0x90928a,
  black = 0x302a24;
const red = 0xffeae2,
  wood = 0x724530,
  teal = 0x60766f;
const noise = (k) => {
  const r = sin(298.88 + k * 71.6) * 4287.23;
  return r - Math.floor(r);
};
const tone = (c, k, m = 0.17) => tint(c, 1 + (noise(k) * 2 - 1) * m);
const cache = new WeakMap();
// Each footprint is shared by the wall builder, collision test and floor sampler.
// [centre X, centre Z, width, depth, optional relative finished floor height]
function plan(h) {
  if (cache.has(h)) return cache.get(h);
  const a = h.w / 2,
    b = h.d / 2,
    wall = [],
    step = [],
    posts = [];
  const block = (...r) => wall.push(r),
    pad = (...r) => step.push(r);
  const pier = (x, z, w = 0.39, y = 0.21, H = 3.64) => {
    posts.push([x, z, w, y, H]);
    block(x, z, w, w);
  };
  function stairs(x, z, w, n, dy, d = 0.31) {
    for (let i = 0; i < n; i++) pad(x, z + d * (i + 0.5), w + i * 0.075, d, 0.045 + (n - i) * dy);
  }
  if (h.id === 'H10') {
    block(0, -0.85, 2 * a - 4.5, 2 * b - 3.77);
    pad(0, 0, 2 * a - 1.34, 2 * b - 1.05, 0.204);
    // Overlapping porches frame each of the front corners.
    for (const s of sides) {
      for (const x of [2.19, 6.48, 8.66]) pier(s * x, b - 0.67, 0.39, 0.204, 3.834);
      for (const z of [-5.98, -3.37, 0.63, 3.29]) pier(s * (a - 0.86), z, 0.384, 0.204, 3.751);
      block(s * (a - 4.097), -13.926, 7.54, 10.94);
      block(s * 5.166, -9.752, 1.466, 2.59);
    }
    block(0, -16.61, 6.96, 5.57);
    pad(0, -13.789, 2 * a - 0.49, 11.57, 0.2);
    for (const s of sides) block(s * 2.115, -10.31, 0.46, 0.46);
    block(2.214, -12.82, 2.609, 2.37);
    block(-9.316, -0.133, 1.075, 1.465);
    block(1.067, 4.894, 0.815, 0.37);
  } else if (h.id === 'H15') {
    block(0, -1.22, 2 * a - 0.857, 2 * b - 3.339);
    pad(0, -0.232, 2 * a - 0.62, 2 * b - 0.329, 0.326);
    for (let i = 0; i <= 5; i++) pier((a - 0.588) * (i / 2.5 - 1), b - 0.641, 0.457, 0.326, 2.774);
    for (const s of sides) pier(s * (a - 0.588), b - 2.96, 0.457, 0.326, 2.774);
    stairs(a - 2.016, b - 0.396, 1.663, 1, 0.14);
    block(-4.278, 5.553, 1.759, 0.704);
    block(-1.779, 5.302, 0.845, 0.571);
  } else if (h.id === 'H16') {
    block(0.595, -1.065, 2 * a - 2.78, 2 * b - 2.845);
    pad(0.595, -0.244, 2 * a - 2.436, 2 * b - 0.692, 0.219);
    for (let x of [-9.208, -4.754, 0, 4.754, 10.675]) pier(x, b - 0.974, 0.32, 0.219, 3.981);
    block(-a + 1.047, -b + 1.163, 1.627, 0.25);
    block(-a + 0.225, -0.351, 0.229, 2 * b - 2.143);
  } else if (h.id === 'H18') {
    block(4.42, -4.759, 25.19, 8.293);
    block(4.42, 1.316, 23.281, 4.26);
    block(-2.901, 6.015, 10.54, 5.265);
    block(11.741, 6.015, 10.54, 5.265);
    block(4.42, 4.933, 4.388, 3.103);
    for (const s of sides) block(4.42 + 1.68 * s, 7.558, 0.235, 2.161);
    block(-12.696, -2.113, 8.016, 13.596);
    pad(4.42, 0, 25.499, 17.59, 0.492);
    pad(-12.828, -0.058, 8.953, 17.773, 0.224);
    for (const s of sides) pier(4.42 + 1.746 * s, 8.441, 0.298, 0.492, 3.821);
    for (const x of [-16.566, -12.825, -9.087]) pier(x, 8.307, 0.315, 0.224, 3.736);
    stairs(4.42, 8.795, 2.636, 2, 0.149);
    for (const r of [
      [-4.007, 10.905, 14.137, 0.171],
      [12.797, 10.905, 14.073, 0.171],
    ]) {
      const lo = max(-17.15, r[0] - r[2] * 0.5),
        hi = min(17.15, r[0] + r[2] * 0.5);
      block((lo + hi) * 0.5, r[1], hi - lo, r[3]);
    }
  }
  const p = { wall, step, posts };
  cache.set(h, p);
  return p;
}
const inRect = (x, z, r, m) => abs(r[0] - x) <= r[2] * 0.5 + m && abs(r[1] - z) <= r[3] * 0.5 + m;
export function specialBlocked(h, u, v, margin = 0) {
  return plan(h).wall.some((r) => inRect(u, v, r, margin));
}
export function specialFloor(h, u, v) {
  let y = 0.045;
  for (const r of plan(h).step) if (inRect(u, v, r, 0.0001)) y = max(y, r[4]);
  return y;
}
function axis(h, x = 0, z = 0, turn = 0) {
  const c = cos(h.yaw),
    s = sin(h.yaw);
  origin(h.x + x * c + z * s, h.y, h.z - x * s + z * c, h.yaw + turn);
}
function panel(x, y, z, w, h, col, mat = 'grain', U = 1.4, V = U) {
  quad(
    [x - w / 2, y - h / 2, z],
    [x + w / 2, y - h / 2, z],
    [x + w / 2, y + h / 2, z],
    [x - w / 2, y + h / 2, z],
    col,
    mat,
    w / U,
    h / V,
    x * 0.28,
    y * 0.378,
  );
}
function curb(x, y, z, w, h, d, col, mat = 'grain') {
  cut(x, y, z, w, h, d, col, mat, 0.008);
}
function basework(h) {
  const { step, posts } = plan(h);
  for (const [x, z, w, d, y] of step) {
    if (d < 0.52) curb(x, (y + 0.043) / 2, z, w, y - 0.043, d, tone(stone, z), 'step');
    else {
      box(x, (y + 0.027) / 2, z, w, y - 0.027, d, stone, 'grain');
      const col = h.id === 'H10' && z === 0 ? 0xd3a083 : 0xc5baa6;
      quad(
        [x - w / 2, y + 0.003, z + d / 2],
        [x + w / 2, y + 0.003, z + d / 2],
        [x + w / 2, y + 0.003, z - d / 2],
        [x - w / 2, y + 0.003, z - d / 2],
        col,
        'pave',
        w / 5.4,
        d / 5.4,
      );
    }
  }
  for (const [x, z, w, y, H] of posts) {
    const brick = h.id === 'H15' || (h.id === 'H10' && z > -7);
    box(x, (y + H) / 2, z, w, H - y, w, brick ? tone(red, x + z, 0.093) : white, brick ? 'brick' : 'grain');
    box(
      x,
      y + 0.132,
      z,
      w + 0.062,
      0.262,
      w + 0.062,
      brick ? tone(0xcfa58d, x) : ash,
      brick ? 'brick' : 'grain',
    );
    for (const [off, t, extra] of [
      [0.056, 0.112, 0.124],
      [0.149, 0.078, 0.057],
    ])
      box(x, H - off, z, w + extra, t, w + extra, brick ? 0xedcebb : stone, brick ? 'brick' : 'grain');
  }
}

// Randomised granite blocks and the diagonal setting visible along two side walls.
// Clip individual diamonds against the masonry limits to preserve the sloped joints.
function dado(x, z, w, lo, hi, diamond = false, color = 0x818680) {
  panel(x, (lo + hi) / 2, z, w, hi - lo, 0xd6c6ab, 'plaster', 2.3);
  const minX = x - w / 2,
    maxX = x + w / 2;
  const add = (p, k) => {
    const col = tone(color, k, 0.34);
    if (p.length < 3) return;
    const q = p.map(([u, v]) => [u, v, z + 0.004 + noise(k + 0.71) * 0.005]);
    if (q.length === 4)
      patch(
        q,
        p.map(([u, v]) => [(u + k) / 1.4, (v + 0.77 * k) / 1.4]),
        col,
        'grain',
      );
    else for (let i = 2; i < p.length; i++) tri(q[0], q[i - 1], q[i], col, 'grain');
  };
  if (diamond) {
    const dx = 0.329,
      dy = 0.359;
    for (let j = 0; j <= (hi - lo) / dy + 1; j++)
      for (let i = 0; i <= w / (2 * dx) + 1; i++) {
        const u = minX + (i * 2 - (j % 2)) * dx,
          v = lo + j * dy;
        let p = [
          [u - dx + 0.008, v],
          [u, v - dy + 0.009],
          [u + dx - 0.008, v],
          [u, v + dy - 0.009],
        ];
        for (const [n, edge, sign] of [
          [0, minX, 1],
          [0, maxX, -1],
          [1, lo, 1],
          [1, hi, -1],
        ]) {
          const prev = p;
          p = [];
          prev.forEach((a, i) => {
            const b = prev[(i + 1) % prev.length],
              keep = (u) => (u[n] - edge) * sign >= 0;
            if (keep(a)) p.push(a);
            if (keep(a) !== keep(b)) {
              const t = (edge - a[n]) / (b[n] - a[n]);
              p.push(a.map((u, i) => u + t * (b[i] - u)));
            }
          });
        }
        add(p, i + j * 25 + z);
      }
  } else {
    const rows = max(1, Math.round((hi - lo) / 0.382)),
      dy = (hi - lo) / rows;
    for (let j = 0; j < rows; j++) {
      let u = minX,
        index = 0;
      while (u < maxX - 0.011) {
        let k = 33.427 * j + index++ + x - z;
        let e = min(maxX, u + (index === 1 && j % 2 ? 0.313 : 0.56) + 0.185 * noise(k));
        if (e > maxX - 0.24) e = maxX;
        const a = lo + j * dy + 0.006,
          b = a + dy - 0.013;
        add(
          [
            [u + 0.005, a],
            [e - 0.005, a],
            [e - 0.005, b],
            [u + 0.005, b],
          ],
          k,
        );
        u = e;
      }
    }
  }
}
function shutters(x, y, z, w, h, kind = 'iron') {
  const dark = kind === 'green' ? 0x203c33 : 0x241b17;
  box(x, y, z + 0.027, w + 0.184, h + 0.198, 0.102, kind === 'wood' ? wood : white, 'grain');
  box(x, y, z + 0.084, w, h, 0.048, dark, 'timber');
  for (const s of sides) {
    box(
      x + s * (w / 2 + 0.023),
      y,
      z + 0.111,
      0.071,
      h + 0.126,
      0.144,
      kind === 'wood' ? 0x6c3728 : stone,
      'grain',
    );
    box(x, y + s * (h / 2 + 0.043), z + 0.114, w + 0.188, 0.087, 0.155, stone, 'grain');
    if (kind === 'wood') {
      const X = x + s * (w * 0.684);
      box(X, y, z + 0.148, w * 0.343, h, 0.098, 0x673025, 'timber');
      for (let i = -1; i <= 1; i++)
        box(X + i * w * 0.103, y, z + 0.203, w * 0.095, h - 0.105, 0.043, tone(0x8f4437, i + x), 'timber');
    }
  }
  const count = kind === 'wood' ? 4 : kind === 'green' ? 4 : 6;
  for (let i = 1; i <= count; i++)
    box(
      x + (i / (count + 1) - 0.5) * w,
      y,
      z + 0.127,
      kind === 'iron' ? 0.027 : 0.05,
      h,
      0.047,
      kind === 'wood' ? 0xcc9c53 : kind === 'green' ? 0x8bada0 : 0x463d32,
      kind === 'iron' ? '' : 'timber',
    );
  if (kind === 'wood')
    for (let i = -2; i <= 2; i++) box(x, y + i * h * 0.186, z + 0.146, w, 0.039, 0.038, 0xc18a55, 'timber');
  if (kind === 'iron') {
    box(x, y, z + 0.138, w, 0.029, 0.049, 0x463c30);
    box(x, y + h / 2 + 0.164, z + 0.132, w + 0.458, 0.096, 0.304, 0x8d7663, 'step');
    box(x, y + h / 2 + 0.226, z + 0.144, w + 0.393, 0.063, 0.32, 0x6e5e4f, 'step');
  }
}
function door(x, base, z, w, h, stoneDoor = true, paint = 0x783a31) {
  const edge = stoneDoor ? white : 0xf8dcc8,
    mat = stoneDoor ? 'grain' : 'brick';
  const y = base + h / 2;
  box(x, y, z + 0.019, w + 0.04, h, 0.076, black, 'timber');
  for (const s of sides) {
    for (let i = 0; i < 6; i++)
      box(
        x + (s * w * (i + 0.5)) / 12,
        y,
        z + 0.081,
        w / 12 - 0.003,
        h - 0.048,
        0.052,
        tone(paint, x + s + i * 0.81, 0.085),
        'timber',
      );
    box(x + s * (w / 2 + 0.092), y + 0.036, z + 0.103, 0.188, h + 0.11, 0.223, edge, mat);
    box(x + s * 0.152, y + 0.511, z + 0.113, 0.113, 0.242, 0.008, 0xb03824, 'plaster');
    for (let i = -1; i <= 1; i++)
      box(x + s * 0.152, y + 0.51 + i * 0.063, z + 0.121, 0.052, 0.013, 0.007, 0xf1bf72);
    ring(x + s * 0.086, y - 0.083, z + 0.117, 0.047, 0.008, 0x9f8563, 12);
  }
  curb(x, base + 0.054, z + 0.12, w + 0.457, 0.091, 0.329, stone);
  box(x, base + h + 0.123, z + 0.103, w + 0.405, 0.208, 0.247, edge, mat);
}
function vents(x, y, z, w, h) {
  panel(x, y, z, w, h, 0x23302b);
  for (let i = -2; i <= 2; i++) box(x + w * 0.165 * i, y, z + 0.013, 0.029, h, 0.042, 0x708678);
  for (let j = -1; j <= 1; j++) box(x, y + j * h * 0.248, z + 0.015, w, 0.023, 0.031, 0x576e63);
}
function balcony(x, y, z, w, height = 0.844) {
  for (let dy of [0.064, height - 0.046]) box(x, y + dy, z, w, 0.097, 0.141, stone, 'grain');
  const n = ceil(w / 0.186);
  for (let j = 0; j <= n; j++) {
    const u = x + (j / n - 0.5) * w,
      b = j % 9 ? 0.056 : 0.12;
    box(u, y + height / 2, z, b, height - 0.098, b, white, 'grain');
  }
}

// Four-sided tiled roof. Each course has a separate drip edge. End planes
// close on the same hip line and are included in the roof support mesh.
function hip(h, id, x, y, z, w, d, rise, ridge, red = false) {
  const a = w / 2,
    b = d / 2,
    half = ridge / 2;
  const color = red ? 0xff8c62 : 0xc3c1bb;
  const r = (i) => [x + half * i, y + rise, z];
  for (const s of sides) {
    const edge = (i, t) => [
      x + i * (a + (half - a) * t),
      y + rise * (0.886 * t + 0.114 * t * t),
      z + b * (1 - t) * s,
    ];
    const side = (i, t) => [
      x + s * (a + (half - a) * t),
      y + rise * (0.886 * t + 0.114 * t * t),
      z + b * (1 - t) * i,
    ];
    for (const [face, len, dir] of [
      [edge, b, 0],
      [side, a - half, 2],
    ]) {
      const N = ceil(len / 0.318);
      markDeck(h.id + ' ' + id);
      for (let k = 0; k < N; k++) {
        const t = k / N,
          v = (k + 1) / N;
        const P = (j, u, q = 0) => {
          let pt = face(j, u);
          pt[1] += q;
          return pt;
        };
        const a = P(-1, t, 0.028),
          b = P(1, t, 0.028),
          c = P(1, v),
          d = P(-1, v);
        const col = tone(color, x + z + k * 0.484 + s, 0.128);
        const uv = (v) => [(v[dir] + 0.38 * x) / 2.37, v[2 - dir] / 2.46];
        patch([a, b, c, d], [a, b, c, d].map(uv), col, 'slateTile');
        quad(
          P(-1, t, -0.019),
          P(1, t, -0.019),
          b,
          a,
          tint(col, 0.529),
          'slateTile',
          hypot(b[0] - a[0], b[2] - a[2]) / 2.34,
          0.053,
        );
      }
      markDeck();
    }
    for (const q of sides) {
      for (let j = 0; j < 8; j++) {
        let A = edge(q, j / 8),
          B = edge(q, (j + 1) / 8);
        rod(A, B, 0.074, red ? 0xb64a32 : 0x716e67, 0.074, 6, false);
      }
    }
    box(x, y - 0.099, z + s * (b - 0.079), w, 0.187, 0.184, red ? 0xd8ae91 : 0x927667, 'timber');
    box(x + s * (a - 0.079), y - 0.098, z, 0.18, 0.187, d - 0.224, red ? 0xd8ae91 : 0x927667, 'timber');
    for (let j = 1, n = ceil(w / 0.434); j < n; j++)
      box(x + (j / n - 0.5) * w, y - 0.19, z + s * (b - 0.39), 0.084, 0.095, 0.738, wood, 'timber');
  }
  box(x, y - 0.159, z, w - 0.313, 0.087, d - 0.314, red ? 0xe8d5b6 : 0x70452e, red ? 'plaster' : 'timber');
  rod(r(-1), r(1), 0.115, red ? 0xb96449 : 0x706c66, 0.115, 8);
}

// Simple gabled roof and white-edged flying ridges at Yongsheng.
function gable(h, id, x, z, w, d, y, rise, lift = 0, red = false, turn = 0) {
  axis(h, x, z, turn);
  const a = w / 2,
    b = d / 2,
    N = lift ? 7 : 3,
    rows = lift ? 20 : 1;
  const height = (u, t) => y + rise * (1 - t) ** (lift ? 1.38 : 1) + lift * abs(u) ** 6 * (1 - 0.74 * t);
  const color = red ? 0xff8559 : lift ? 0xe0dddd : 0xbcbdbb;
  for (const s of sides) {
    const p = (u, t, v = 0) => [a * u, height(u, t) + v, s * t * b];
    markDeck(h.id + ' ' + id);
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < N; j++) {
        const u = (2 * i) / rows - 1,
          v = (2 * (i + 1)) / rows - 1;
        const q = [p(u, j / N), p(v, j / N), p(v, (j + 1) / N), p(u, (j + 1) / N)];
        patch(
          q,
          q.map((P) => [P[0] / 2.42, P[2] / 2.39]),
          tone(color, x + z + i + j * 0.45, 0.12),
          'slateTile',
        );
      }
    markDeck();
    box(0, y - 0.071, s * (b - 0.036), w, 0.156, 0.164, lift ? white : stone, 'grain');
    box(0, y - 0.194, s * (b - 0.152), w - 0.119, 0.105, 0.211, red ? white : wood, red ? 'grain' : 'timber');
    for (const e of sides) {
      for (let i = 0; i < N; i++) {
        const A = p(e, i / N),
          B = p(e, (i + 1) / N);
        const pts = [A, B, [B[0], y - 0.157, B[2]], [A[0], y - 0.157, A[2]]];
        if (!id.startsWith('star'))
          patch(
            pts,
            pts.map((P) => [P[2] / 2.96, P[1] / 2.94]),
            red ? 0xf2dac4 : 0xf9c7ac,
            red ? 'plaster' : 'brick',
          );
        rod(p(e, i / N, 0.026), p(e, (i + 1) / N, 0.026), 0.08, lift || red ? white : ash, 0.08, 6, false);
      }
    }
  }
  for (let i = 0; i < rows; i++) {
    const f = (k, q, t) => {
      const u = (2 * k) / rows - 1;
      return [a * u, height(u, 0) + q, t];
    };
    if (lift)
      for (const s of sides)
        quad(
          f(i, -0.03, 0.084 * s),
          f(i + 1, -0.03, 0.084 * s),
          f(i + 1, 0.238, 0.084 * s),
          f(i, 0.238, 0.084 * s),
          0xb45941,
          'plaster',
          0.16,
          0.168,
        );
    const lh = lift ? 0.234 : 0.046;
    rod(f(i, lh, 0), f(i + 1, lh, 0), 0.107, lift ? white : red ? 0xb94e37 : ash, 0.107, 7, false);
  }
  if (lift)
    for (const s of sides)
      for (const k of sides) {
        const t = (v) => [
          s * (a + 0.54 * v - 0.217 * v * v),
          height(s, 0) + 0.239 + 0.279 * v + (0.216 + 0.126 * k) * v * v,
          k * 0.23 * v,
        ];
        for (let i = 0; i < 5; i++)
          rod(t(i / 5), t((i + 1) / 5), 0.103 - 0.018 * i, white, 0.085 - 0.018 * i, 6, false);
      }
  axis(h);
}

// H10. Rectangular brick piers wrap from the front onto an asymmetric
// whitewashed return. The broad star gable is seen end-on in site-14.
function stoneCarving(x, y, z) {
  curb(x, y, z, 0.368, 0.407, 0.059, 0x96988b);
  for (const s of sides) {
    box(x + 0.143 * s, y, z + 0.034, 0.016, 0.346, 0.013, 0x707568);
    box(x, y + 0.172 * s, z + 0.034, 0.288, 0.016, 0.013, 0x707568);
  }
  for (const [dx, h, sign] of [
    [-0.049, 0.163, 1],
    [0.061, 0.116, -1],
  ]) {
    const X = x + dx;
    rod([X, y - 0.102, z + 0.044], [X, y + h - 0.101, z + 0.045], 0.045, 0x74766a, 0.026, 7);
    rod([X, y + h - 0.087, z + 0.041], [X, y + h - 0.088, z + 0.071], 0.027, 0x85837a, 0.018, 8);
    rod(
      [X, y + h - 0.128, z + 0.049],
      [X + sign * 0.053, y + h - 0.174, z + 0.068],
      0.014,
      0x66665b,
      0.011,
      6,
    );
  }
}
function star(h, x, z, side) {
  const a = 4.86;
  gable(h, 'star ' + side, x, z, 4.72, a * 2, 3.852, 1.877);
  // Cap the inside end against the main roof. Timber soffit overhangs the piers.
  axis(h, x - side * 2.347, z, (-side * PI) / 2);
  tri([-a, 3.687, 0], [a, 3.687, 0], [0, 5.727, 0], red, 'brick');
  axis(h);
  box(x, 3.759, z, 4.644, 0.107, 9.366, 0x5e3a28, 'timber');
  axis(h, x + side * 2.348, z, (side * PI) / 2);
  // Shadowed vertical boards follow a flattened ogee over the central bay.
  const bottom = (t) => (abs(t) > 2.01 ? 3.316 : 3.522 + 0.372 * max(0, 1 - (t / 2.01) ** 6) ** 0.5);
  const top = (t) => 3.854 + 1.874 * (1 - abs(t) / a);
  for (let j = 0; j < 91; j++) {
    const l = a * ((2 * j) / 91 - 1),
      r = l + (2 * a) / 91;
    quad(
      [l, bottom(l), 0.022],
      [r, bottom(r), 0.022],
      [r, top(r), 0.022],
      [l, top(l), 0.022],
      tone(0x9a6251, j, 0.289),
      'timber',
      0.036,
      0.566,
      j * 0.037,
      0.11,
    );
  }
  for (const s of sides) {
    rod([0, 5.714, 0.051], [s * a, 3.824, 0.051], 0.087, 0x8f7764, 0.087, 6);
    box(s * 3.43, 3.295, 0, 2.849, 0.078, 0.129, 0x513929, 'timber');
  }
  const point = (i) => {
    const a = (i * tau) / 10,
      r = i % 2 ? 0.179 : 0.405;
    return [r * sin(a), 4.344 + r * cos(a), 0.081];
  };
  for (let i = 0; i < 10; i++) rod(point(i), point(i + 1), 0.024, 0xb19b85, 0.024, 5, false);
  // Gable overhang carried by the same weathered columns as the front.
  axis(h);
}
function sealHouse(h) {
  const a = h.w / 2,
    b = h.d / 2,
    f = b - 2.735;
  const W = 2 * a - 4.5,
    D = 2 * b - 3.77;
  box(0, 2.078, -0.85, W, 3.769, D, 0xfff4ee, 'brick');
  dado(0, f + 0.005, W, 0.213, 1.484, false, 0x6e7b79);
  door(0, 0.209, f + 0.022, 1.579, 2.629, true, 0x8e3f33);
  for (const s of sides) {
    shutters(3.925 * s, 2.395, f + 0.02, 1.438, 1.529, 'wood');
    stoneCarving(s * 2.396, 1.262, f + 0.029);
    stoneCarving(s * 5.618, 0.844, f + 0.029);
    axis(h, s * (a - 2.25), -0.85, (s * PI) / 2);
    panel(0, 2.135, 0.008, D, 3.805, 0xf5ecdc, 'grain', 2.6);
    dado(0, 0.014, D, 0.213, 1.252, false, 0x798787);
    for (const k of sides) {
      door(k * 3.34, 0.225, 0.021, 1.122, 2.121, false, 0x632b23);
      vents(k * 3.34, 2.818, 0.041, 0.851, 0.363);
      shutters(k * 0.892, 2.105, 0.027, 0.997, 1.427, 'wood');
      vents(k * 0.892, 3.121, 0.026, 1.003, 0.319);
    }
    for (let k = 0; k < 5; k++) box(-4.55 + k * 2.23, 3.594, 0.929, 0.097, 0.122, 1.875, wood, 'timber');
    axis(h);
  }
  hip(h, 'front', 0, 3.911, 3.384, 18.181, 7.363, 1.926, 4.571);
  hip(h, 'back', 0, 3.811, -3.418, 18.871, 7.304, 1.761, 4.344);
  for (const s of sides) star(h, s * 7.954, -1.373, s);
  // Utility basin and old hand pump in the central opening of the left return.
  box(-9.316, 0.614, -0.133, 1.064, 0.811, 1.452, 0xe2b8a1, 'brick');
  box(-9.316, 1.029, -0.133, 1.118, 0.115, 1.511, stone, 'step');
  box(-9.316, 1.088, -0.133, 0.834, 0.011, 1.209, 0x413938);
  rod([-8.905, 1.03, 0.382], [-8.905, 1.834, 0.382], 0.038, 0x69635c);
  rod([-8.905, 1.805, 0.382], [-9.313, 1.805, 0.382], 0.034, 0x807f75);
  box(-8.605, 3.185, 1.053, 0.661, 0.601, 1.056, 0xccc7af, 'grain');
  // Thin clothes lines at the left return are visible in both site-14 and 5-10.
  for (const off of [0, 0.142]) {
    const point = (i) => [-9.521, 2.426 + off - 0.113 * sin((i * PI) / 12), -5.942 + i * 0.769];
    for (let j = 0; j < 12; j++) rod(point(j), point(j + 1), 0.007, 0x86766a, 0.007, 4, false);
  }
  // Ventilated brick pediment visible above the hipped front roof.
  axis(h, 0, -0.667);
  gable(h,'ridge vent',0,-.858,3.941,4.222,5.068,1.451,0,false,PI/2);
  axis(h,0,1.123);
  box(0,4.609,-1.966,4.193,.965,3.948,red,'brick');
  for (const e of sides) {
    rod([0, 6.549, 0], [e * 2.123, 5.089, 0], 0.099, stone, 0.086, 6);
    vents(0.336 * e, 5.702, 0.031, 0.459, 0.523);
  }
  axis(h);
  axis(h, -8.946, 1.055, -PI / 2);
  for (let r of [0.077, 0.137, 0.193, 0.234]) ring(0, 3.174, 0.011, r, 0.012, 0x4e4f44, 16);
  axis(h);
  for (let i = 0; i < 2; i++)
    rod(
      [0.839 + i * 0.445, 0.219, 4.894],
      [0.839 + i * 0.445, 0.697, 4.894],
      0.157,
      i ? 0x8a572b : 0xb6a975,
      0.191,
      10,
    );
  // Upper pale two-storey house with twin projecting gables. The sheltered
  // steps, tiled dado and round support inside the recess follow photo 5-12.
  for (const s of sides) {
    const x = s * (a - 4.097),
      front = -8.456;
    box(x, 3.329, -13.926, 7.54, 6.285, 10.94, 0xf5e0cf, 'plaster');
    box(x, 1.842, -13.927, 7.584, 3.291, 10.962, 0xe1ded1, 'grain');
    box(x, 3.416, -13.856, 7.798, 0.194, 11.314, white, 'grain');
    for (let n of [-1, 1]) {
      shutters(x + n * 1.519, 4.876, front + 0.009, 1.737, 1.771, 'wood');
      shutters(x + n * 1.602, 1.998, front + 0.023, 1.392, 1.625, 'iron');
    }
    for (let j = 0; j < 2; j++) {
      axis(h, s * (a - 0.315), -13.93, (s * PI) / 2);
      for (let k = -1; k <= 1; k++) shutters(3.125 * k, 1.873 + j * 2.998, 0.011, 1.225, 1.447, 'iron');
    }
    axis(h);
    gable(h, 'twin ' + s, x, -13.838, 11.866, 7.968, 6.441, 1.592, 0, true, PI / 2);
    rod([s * 2.115, 0.2, -10.31], [s * 2.115, 3.388, -10.31], 0.201, 0xd2c8b6, 0.182, 12);
    for (const y of [0.355, 3.291])
      rod([s * 2.115, y - 0.108, -10.31], [s * 2.115, y + 0.107, -10.31], 0.263, ash, 0.252, 10);
  }
  box(0, 3.296, -16.613, 6.971, 6.203, 5.576, 0xffebcf, 'plaster');
  box(0, 3.408, -12.115, 6.979, 0.217, 3.618, white, 'grain');
  box(0, 5.231, -12.441, 6.97, 2.516, 2.427, 0xefdcc7, 'plaster');
  balcony(0, 3.542, -10.271, 6.865, 0.851);
  box(0, 1.022, -13.779, 6.892, 1.502, 0.1, 0xe5b871, 'plaster');
  door(-1.305, 0.2, -13.696, 1.346, 2.451, true, 0xb27828);
  for (let i = 0; i < 9; i++)
    box(2.212, 0.283 + i * 0.141, -11.917 - i * 0.221, 2.318, 0.17, 0.288, wood, 'timber');
  gable(h, 'rear red', 0, -15.134, 7.284, 8.897, 6.424, 1.455, 0, true);
}

// H15. Separate radial voussoirs around the soffit. End bays turn through a
// right angle on the same corner pier. Side cladding uses slanted stones.
function arch(x, z, span, spring, raise) {
  const half = span / 2,
    r = half - 0.227,
    N = 28;
  for (let i = 0; i < N; i++) {
    const p = (k, d, v) => {
      const t = (k * PI) / N;
      return [x + (r + d) * cos(t), spring + (raise + d) * sin(t), z + v];
    };
    for (const s of sides) {
      const A = p(i, 0.214, s * 0.191),
        B = p(i + 1, 0.214, s * 0.191);
      const v = [A, B, [B[0], 4.413, B[2]], [A[0], 4.413, A[2]]];
      patch(
        v,
        v.map((t) => [t[0] / 3.04, t[1] / 2.89]),
        red,
        'brick',
      );
      const c = tone(i === 14 ? 0xa8a49c : 0xf3c8b5, i + x + z, 0.158);
      quad(
        p(i, 0, s * 0.218),
        p(i + 1, 0, s * 0.218),
        p(i + 1, 0.215, s * 0.218),
        p(i, 0.215, s * 0.218),
        c,
        'brick',
        0.028,
        0.078,
        0.017 * i,
        0.585,
      );
      rod(p(i, 0.212, s * 0.218), p(i + 1, 0.212, s * 0.218), 0.012, 0xcd9d81, 0.012, 4, false);
    }
    quad(
      p(i, 0, -0.218),
      p(i + 1, 0, -0.218),
      p(i + 1, 0, 0.218),
      p(i, 0, 0.218),
      0xdbad94,
      'brick',
      0.053,
      0.149,
    );
  }
  for (const s of sides) box(x + s * (half - 0.114), 3.594, z, 0.23, 1.651, 0.38, red, 'brick');
}
function arcade(h) {
  const a = h.w / 2,
    b = h.d / 2,
    f = b - 2.89,
    width = h.w - 0.857;
  box(0, 2.302, -1.22, width, 4.156, h.d - 3.339, 0xfec39c, 'brick');
  // Larger weathered brick courses on the inside wall and right return.
  panel(0, 2.815, f + 0.006, width, 3.073, 0xffdfb7, 'brick', 4.72, 4.62);
  const n = (h.w - 1.176) / 5;
  for (let i = -2; i <= 2; i++) arch(i * n, b - 0.641, n, 2.774, 1.131);
  dado(0, f + 0.012, width, 0.314, 1.241, true, 0x646763);
  door(0.436, 0.327, f + 0.019, 1.584, 2.633, true, 0x4e392d);
  for (const s of sides) {
    axis(h);
    shutters(s * 3.266, 1.931, f + 0.022, 0.842, 1.096, 'green');
    if (s < 0) door(-6.139, 0.327, f + 0.019, 1.069, 2.35, true, 0x654334);
    axis(h, s * (a - 0.588), b - 1.801, (s * PI) / 2);
    arch(0, 0, 2.319, 2.774, 0.982);
    axis(h, s * (a - 0.426), -1.22, (s * PI) / 2);
    const d = h.d - 3.347;
    panel(0, 3.159, 0.012, d, 2.346, 0xffe7be, 'brick', 5.044, 4.926);
    dado(0, 0.017, d, 0.215, 1.294, true, 0x858581);
    dado(0, 0.017, d, 1.293, 1.993, false, 0x9c9e91);
    for (const x of [-4.971, -1.671, 1.188, 4.113]) shutters(x, 2.251, 0.048, 0.762, 1.395);
    door(2.626, 0.343, 0.049, 0.908, 1.903, true, 0x643829);
  }
  axis(h);
  hip(h, 'arcade', 0, 4.503, 0, h.w - 0.142, h.d - 0.068, 1.465, 3.23);
  for (let j = 0; j < 8; j++) {
    const p = -2.079 + j * 0.08;
    rod(
      [p, 0.34, 5.61],
      [p + 0.731 * noise(j), 1.436 + 1.113 * noise(j + 0.51), 4.982],
      0.021,
      tone(wood, j),
      0.014,
      6,
    );
  }
  for (let i = 0; i < 5; i++)
    box(-4.278, 0.396 + 0.105 * i, 5.553, 1.41 + 0.532 * noise(i), 0.09, 0.703, stone, 'timber');
}

// H16. The surviving view is rear-oblique. The two pronounced hip roofs,
// the small breathing holes, low gateway and the paved passage are observed.
// The opposite elevation is an inference, with a restrained timber entrance.
function umbrella(h) {
  const a = h.w / 2,
    b = h.d / 2,
    w = h.w - 2.78,
    d = h.d - 2.845;
  const low = -1.065 - d / 2,
    high = -1.065 + d / 2;
  box(0.595, 2.096, -1.065, w, 3.792, d, 0xf8be9f, 'brick');
  box(0.595, 1.522, -1.065, w + 0.05, 2.688, d + 0.047, 0x938676, 'stone');
  axis(h, 0.595, low, PI);
  dado(0, 0.041, w, 0.08, 2.337, true, 0x767a70);
  dado(0, 0.042, w, 2.336, 2.829, false, 0x8a8b7c);
  for (const x of [-8.545, -4.768, 0.109, 5.563]) {
    box(x, 3.193, 0.016, 1.096, 0.627, 0.072, 0x25211d, 'timber');
    for (let i = -3; i <= 3; i++) box(x + i * 0.142, 3.193, 0.063, 0.021, 0.637, 0.022, 0x524238);
    box(x, 2.877, 0.044, 1.172, 0.077, 0.11, stone, 'grain');
  }
  for (const s of sides) {
    axis(h, 0.595 + (s * w) / 2, -1.065, (s * PI) / 2);
    dado(0, 0.033, d, 0.188, 2.084, false, 0x8e918b);
    for (let i = -1; i <= 1; i++) shutters(i * 3.117, 2.356, 0.048, 0.641, 1.097);
  }
  axis(h);
  hip(h, 'lower', 0.577, 4.024, -3.691, w + 1.428, 7.502, 2.567, w * 0.518);
  hip(h, 'upper', 0.577, 4.151, 3.657, w + 1.893, 7.817, 4.677, 3.145);
  box(0.595, 3.967, 2.317, w, 0.374, 5.11, red, 'brick');
  box(-a + 0.232, 1.285, -0.351, 0.214, 2.483, 2 * b - 2.143, stone, 'plaster');
  box(-a + 1.084, 2.611, -0.381, 2.12, 0.166, 2 * b - 1.81, stone, 'step');
  box(-a + 1.047, 1.389, -b + 1.163, 1.585, 2.446, 0.212, red, 'brick');
  axis(h, -a + 1.047, -b + 1.268, PI);
  door(0, 0.083, 0.216, 1.107, 2.127, false, 0x4d372a);
  axis(h);
  for (const s of sides) box(s * 3.161, 1.764, high + 0.044, 6.245, 2.986, 0.102, 0xfbdcc9, 'brick');
  door(0, 0.219, high + 0.098, 1.681, 2.574);
  for (const x of [-8.124, -3.02, 3.02, 8.136]) shutters(x, 2.207, high + 0.103, 1.047, 1.366, 'wood');
}

// H18. L-shaped upper storey above the first hall, a projecting left veranda,
// and the small octagonal red corner roof visible against the rear mass.
function pavilion(h, x, y, z) {
  const r = 1.399;
  for (let i = 0; i < 8; i++) {
    const p = (i, k) => {
      const a = (i * tau) / 8 + PI / 8;
      return [
        x + r * cos(a) * (1 - k),
        y + k * k * 0.536 + 0.474 * k + 0.158 * (1 - k) * cos(8 * (a - PI / 8)),
        z + r * sin(a) * (1 - k),
      ];
    };
    markDeck('H18 turret');
    for (let j = 0; j < 3; j++)
      quad(
        p(i, j / 3),
        p(i + 1, j / 3),
        p(i + 1, (j + 1) / 3),
        p(i, (j + 1) / 3),
        0xff8056,
        'slateTile',
        0.49,
        0.141,
      );
    markDeck();
    rod(p(i, 0), p(i, 1), 0.062, 0xd17a48, 0.034, 7);
    const [X, Y, Z] = p(i, 0.226);
    rod([X, y - 0.716, Z], [X, Y, Z], 0.063, 0x974934, 0.063, 7);
  }
  rod([x, y + 1, z], [x, y + 1.462, z], 0.116, 0xad6036, 0.035, 8);
}
function yongsheng(h) {
  const c = 4.42;
  box(c, 5.496, -4.759, 25.19, 10.218, 8.293, 0xf1c6bb, 'brick');
  for (let i = 0; i < 3; i++) {
    const y = i * 3.154;
    for (let j = -2; j <= 2; j++) shutters(c + j * 4.25, 2.316 + y, -0.593, 1.21, 1.511, 'green');
    for (const s of sides) {
      axis(h, c + 12.599 * s, -4.759, (s * PI) / 2);
      for (const dx of [-2.243, 1.989]) shutters(dx, 2.305 + y, 0.012, 1.295, 1.492, 'green');
    }
    axis(h);
    box(c, 3.654 + y, -0.377, 25.51, 0.155, 1.148, white, 'grain');
  }
  box(c, 6.977, -0.06, 24.578, 0.167, 1.391, stone, 'grain');
  balcony(c, 6.995, 0.566, 24.585, 0.762);
  for (const s of sides) gable(h, 'rear ' + s, c + s * 10.191, -4.676, 5.316, 8.905, 10.331, 1.506, 0.67);
  gable(h, 'upper hall', c, -4.707, 15.354, 9.185, 10.612, 1.69, 0.806);
  box(c, 2.456, 1.316, 23.281, 4.26, 4.26, red, 'brick');
  gable(h, 'middle', c, 1.255, 25.473, 5.887, 4.662, 1.376, 0.708);
  for (const s of sides) {
    const x = c + 7.321 * s;
    box(x, 2.004, 6.015, 10.54, 3.164, 5.265, 0xf7dbd9, 'brick');
    dado(x, 8.656, 10.54, 0.464, 1.472, false, 0xb1b2a0);
    for (let q of sides) shutters(x + 2.03 * q, 2.313, 8.694, 1.024, 1.391, 'green');
    box(x, 1.471, 8.724, 10.517, 0.133, 0.163, stone, 'grain');
    box(x, 3.362, 8.712, 10.552, 0.136, 0.159, white, 'grain');
    gable(h, 'front end ' + s, c + s * 10.483, 6.054, 4.364, 5.953, 3.638, 1.263, 0.613);
    gable(h, 'front bay ' + s, c + s * 5.428, 6.005, 5.975, 6.18, 3.822, 1.384, 0.68);
    box(c + s * 1.68, 2.069, 7.558, 0.235, 3.132, 2.161, red, 'brick');
    box(c + s * 1.652, 2.183, 8.71, 0.14, 2.684, 0.012, 0xab271b, 'plaster');
    for (let j = 0; j < 7; j++) box(c + s * 1.652, 1.042 + j * 0.371, 8.724, 0.075, 0.091, 0.011, 0xf1c979);
  }
  gable(h, 'entrance', c, 6.121, 5.067, 6.265, 4.091, 1.51, 0.724);
  box(c, 3.838, 8.437, 3.921, 0.298, 0.345, 0x774131, 'timber');
  for (const s of sides)
    for (let i = 0; i < 3; i++)
      box(c + s * 1.702, 3.47 + i * 0.105, 8.429, 0.481 + 0.146 * i, 0.108, 0.477, 0x874732, 'timber');
  box(c, 2.245, 4.933, 4.388, 3.707, 3.103, 0xe9ccb1, 'brick');
  door(c, 0.494, 6.504, 1.945, 2.671, true, 0x703825);
  // Two level lateral gallery. The ground plane supports the open porch.
  const x = -12.696;
  box(x, 3.731, -2.113, 8.016, 7.018, 13.596, red, 'brick');
  for (let j = 0; j < 2; j++) {
    const y = j * 3.211;
    door(x, 0.229 + y, 4.706, 1.3, 2.261, true, 0x75462f);
    for (let s of sides) shutters(x + s * 2.617, 2.006 + y, 4.713, 1.021, 1.351, 'green');
    axis(h, x - 4.011, -2.113, -PI / 2);
    for (let k = -1; k <= 1; k++) shutters(k * 4.114, 2.016 + y, 0.022, 1.262, 1.545, 'green');
    axis(h);
  }
  box(x, 3.551, 6.562, 8.849, 0.244, 4.478, white, 'grain');
  balcony(x, 3.679, 8.578, 8.551, 0.914);
  for (const u of [-16.566, -12.825, -9.087]) {
    box(u, 5.134, 8.307, 0.299, 3.02, 0.297, white, 'grain');
    for (const [y, w] of [
      [3.842, 0.394],
      [6.337, 0.413],
      [6.459, 0.498],
    ])
      curb(u, y, 8.307, w, 0.136, w, stone);
  }
  axis(h, -16.852, 6.53, -PI / 2);
  balcony(0, 3.679, 0, 3.98, 0.914);
  axis(h);
  hip(h, 'red wing', x, 7.025, -1.574, 9.215, 15.56, 1.349, 3.927, true);
  hip(h, 'red porch', x, 6.719, 6.508, 9.316, 5.048, 1.178, 3.921, true);
  pavilion(h, -14.478, 7.465, 6.539);
  for (const [u, v, w, d] of plan(h).wall) if (v > 10) balcony(u, 0.044, v, w, 0.901);
}
const draw = { H10: sealHouse, H15: arcade, H16: umbrella, H18: yongsheng };
export function buildSpecial(h) {
  if (!draw[h.id]) return;
  axis(h);
  basework(h);
  draw[h.id](h);
  markDeck();
  origin();
}
