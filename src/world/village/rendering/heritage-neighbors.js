import {buildingDamage} from '../application/building-damage.js';
import {buildStructure} from '../../graphics/mesh-core.js';
// Four existing Overture outlines selected via registered building centres.
// Registration and elevation assumptions are documented in docs/heritage-neighbors.md.
import { box, origin, quad, patch, rod, markDeck, sides, tint, flush, scene } from '../../graphics/model.js';
import { footprintRings } from '../../terrain/application/relief.js';
const { abs, max, min, sin, cos, PI } = Math;
const targets = [
  ['apron', -60.93, -156.87, -0.493],
  ['white', -102.91, -196.49, -0.694],
  ['rose', 7.95, -249.26, -0.84],
  ['hill', -103.72, -347.11, -0.225],
];
function identify(poly) {
  if (poly.length !== 4) return;
  let x = 0,
    z = 0;
  for (const p of poly) {
    x += p[0] / 4;
    z += p[1] / 4;
  }
  return targets.find((row) => abs(x - row[1]) < 0.48 && abs(z - row[2]) < 0.48);
}
export function replaceNearHome(ring) {
  return !!identify(ring);
}
const limestone = 0xf0ede2,
  sill = 0xd4d1c4,
  trim = 0xe0dccc,
  smoke = 0x596163,
  maroon = 0x863229;
function use(h, x = 0, z = 0, r = 0) {
  const [X, Z] = h.point(x, z);
  origin(X, h.y, Z, h.yaw + r);
}
function lot(poly, match, ground) {
  const [id, , , yaw] = match,
    c = cos(yaw),
    s = sin(yaw);
  let x = 0,
    z = 0;
  for (const q of poly) {
    x += q[0] / 4;
    z += q[1] / 4;
  }
  const point = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  const corners = poly.map(([X, Z]) => [c * (X - x) - s * (Z - z), s * (X - x) + c * (Z - z)]);
  const a = min(...corners.map((p) => abs(p[0]))) - 0.077,
    b = min(...corners.map((p) => abs(p[1]))) - 0.081;
  const at = (u, v) => ground(...point(u, v));
  const grade = poly.map((p) => ground(...p));
  const lower = min(...grade) - 2.51;
  const top = id === 'apron' ? 6.68 : 9.94;
  const y =
    max(at(-a, b), at(0, b), at(a, b), at(0, b - 1.3), at(0, -b) - top + 0.39, max(...grade) - top + 0.55) +
    0.194;
  // Follow the largest extent for roof coverage even on an oblique four-corner lot.
  const roofA = max(...corners.map((p) => abs(p[0]))),
    roofB = max(...corners.map((p) => abs(p[1])));
  return { id, x, z, y, yaw, a, b, roofA, roofB, point, lower, at };
}
function panel(x, y, z, w, h, col) {
  quad(
    [x - w / 2, y - h / 2, z],
    [x + w / 2, y - h / 2, z],
    [x + w / 2, y + h / 2, z],
    [x - w / 2, y + h / 2, z],
    col,
  );
}
function glass(x, y, z, w, h, style = 0) {
  const frame = style === 1 ? 0x835e49 : style === 2 ? 0x727e78 : trim;
  const color = style === 1 ? 0x4b3931 : style === 2 ? 0x587779 : 0x436068;
  box(x, y, z + 0.009, w + 0.219, h + 0.226, 0.087, style === 1 ? limestone : sill, 'grain');
  panel(x, y, z + 0.07, w, h, smoke);
  const n = w > 2.08 ? 4 : w > 1.12 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const u = x + w * ((i + 0.5) / n - 0.5);
    panel(u, y, z + 0.086, w / n - 0.026, h - 0.066, tint(color, 0.92 + 0.188 * sin(i * 39 + x + y)));
    if (i) box(u - w / (2 * n), y, z + 0.111, 0.036, h, 0.045, frame);
  }
  for (const s of sides) {
    box(x + s * (w / 2 - 0.028), y, z + 0.105, 0.062, h, 0.086, frame);
    box(x, y + s * (h / 2 - 0.027), z + 0.101, w, 0.065, 0.091, frame);
  }
  box(x, y + h * 0.204, z + 0.114, w, 0.033, 0.041, frame);
  if (!style) for (let i = 1; i <= 6; i++) panel(x, y + (i / 7 - 0.5) * h, z + 0.15, w, 0.017, 0xb5b6b3);
  box(x, y - h / 2 - 0.061, z + 0.092, w + 0.228, 0.093, 0.211, style === 1 ? maroon : sill, 'grain');
}
function entry(x, z, w = 1.5, y = 0, colour = 0x663331) {
  const H = 2.362;
  box(x, y + H / 2, z + 0.054, w + 0.286, H + 0.05, 0.168, sill, 'grain');
  for (const s of sides) {
    const u = x + (s * w) / 4;
    box(u, y + H * 0.5, z + 0.161, w * 0.5 - 0.01, H - 0.112, 0.082, colour, 'timber');
    for (let j = 0; j < 2; j++)
      box(u, y + 0.634 + j * 0.997, z + 0.214, w * 0.5 - 0.129, 0.811, 0.034, tint(colour, 0.726), 'timber');
    box(x + s * 0.105, y + 1.114, z + 0.246, 0.032, 0.222, 0.049, 0xaa8958);
    box(x + s * (w / 2 + 0.066), y + 1.293, z + 0.161, 0.103, 1.898, 0.027, 0xb72b1f, 'plaster');
  }
  box(x, y + H + 0.066, z + 0.172, w + 0.391, 0.141, 0.169, trim, 'grain');
  box(x, y + 0.06, z + 0.138, w + 0.42, 0.127, 0.393, sill, 'step');
}
function rail(x, y, z, w, brick = false, metal = false) {
  const col = metal ? smoke : brick ? 0xae664c : trim,
    n = Math.ceil(w / (brick ? 0.233 : 0.184)),
    h = 0.886;
  box(x, y + 0.086, z, w, 0.163, 0.145, brick ? 0xb6664a : sill, 'grain');
  box(x, y + h, z, w + 0.064, 0.078, 0.138, metal ? smoke : limestone, 'grain');
  for (let i = 0; i <= n; i++) {
    const X = x + (i / n - 0.5) * w,
      b = i % 7 === 0 ? 0.092 : metal ? 0.023 : brick ? 0.094 : 0.057;
    box(X, y + 0.499, z, b, 0.742, b, col);
    if (brick) box(X, y + 0.513, z, b + 0.04, 0.204, b + 0.034, col, 'grain');
  }
}
function balcony(x, y, z, w, d) {
  box(x, y - 0.149, z, w, 0.249, d, limestone, 'grain');
  box(x, y - 0.033, z, w + 0.049, 0.059, d + 0.074, 0xc9c6b9, 'slab');
}
function post(x, y, z, H, w = 0.271, accent = false) {
  box(x, y + H / 2, z, w, H, w, limestone, 'grain');
  const col = accent ? maroon : sill;
  box(x, y + 0.226, z, w + 0.049, 0.429, w + 0.049, col, 'grain');
  box(x, y + H - 0.162, z, w + 0.082, 0.091, w + 0.082, col, 'grain');
  box(x, y + H - 0.065, z, w + 0.153, 0.115, w + 0.153, trim, 'grain');
}

function pad(h, x, z, w, d, y) {
  box(x, y - 0.121, z, w, 0.233, d, 0xb2b0a7, 'slab');
  markDeck('neighbors ' + h.id);
  quad(
    [x - w / 2, y, z + d / 2],
    [x + w / 2, y, z + d / 2],
    [x + w / 2, y, z - d / 2],
    [x - w / 2, y, z - d / 2],
    0xbcbcb6,
    'road',
    w / 5.23,
    d / 5.81,
  );
  markDeck();
}
function flat(h, y, concrete) {
  const { roofA: a, roofB: b } = h;
  pad(h, 0, 0, 2 * a + 0.375, 2 * b + 0.366, y);
  const color = concrete ? 0xc7c8c3 : 0xb25632;
  for (let s of sides) {
    box(0, y - 0.103, s * (b + 0.168), 2 * a + 0.443, 0.233, 0.104, color, 'grain');
    box(s * (a + 0.168), y - 0.103, 0, 0.112, 0.236, 2 * b + 0.279, color, 'grain');
    box(s * (a - 0.09), y + 0.106, 0, 0.147, 0.211, b * 2, limestone, 'grain');
    if (concrete || s < 0) box(0, y + 0.111, s * (b - 0.079), a * 2 - 0.194, 0.228, 0.154, sill, 'grain');
  }
  if (!concrete) {
    for (let i = -10; i <= 10; i++) box((i * a) / 10, y + 0.006, 0, 0.017, 0.026, b * 2 - 0.065, 0x8f948f);
  }
}
function hipTile(h, x, y, z, w, d, rise, ridge, name) {
  const a = w / 2,
    b = d / 2;
  const corner = (i, j, t) => [x + i * (a + (ridge / 2 - a) * t), y + t * rise, z + j * b * (1 - t)];
  for (const sign of sides) {
    for (const facet of [0, 1]) {
      const point = (i, t) => (facet ? corner(sign, i, t) : corner(i, sign, t));
      const n = facet ? 11 : 10;
      markDeck('neighbors ' + h.id + ' ' + name);
      for (let j = 0; j < n; j++) {
        const P = [point(-1, j / n), point(1, j / n), point(1, (j + 1) / n), point(-1, (j + 1) / n)];
        P[0][1] += 0.021;
        P[1][1] += 0.021;
        const uv = P.map((p) => [p[facet ? 2 : 0] / 2.56, p[facet ? 0 : 2] / 2.86]);
        patch(P, uv, tint(0xff8059, 1.182 + 0.117 * sin(j * 7 + z)), 'slateTile');
        const lower = (p) => [p[0], p[1] - 0.034, p[2]];
        quad(P[0], P[1], lower(P[1]), lower(P[0]), 0xab472c, 'plaster', d / 2.83, 0.024);
      }
      markDeck();
    }
    for (const q of sides) rod(corner(sign, q, 0), corner(sign, q, 1), 0.083, 0xc04a30, 0.064, 6);
    box(x + sign * (a - 0.061), y - 0.064, z, 0.139, 0.152, d, maroon, 'grain');
    box(x, y - 0.064, z + sign * (b - 0.063), w, 0.154, 0.132, maroon, 'grain');
  }
  rod(corner(-1, 1, 1), corner(1, 1, 1), 0.112, 0xc45636, 0.112, 8);
  box(x, y - 0.144, z, w - 0.232, 0.113, d - 0.21, sill, 'grain');
}
// Basement follows the slope. Avoid strips of windows in buried walls.
function shell(h, storeys, height, wall, depth, backWall = wall) {
  const { a, b, lower, y } = h;
  const bot = lower - y;
  // Split the retaining wall below the front door, keeping the short
  // stairway inside the original footprint and off the adjacent lane.
  const landingX = h.id === 'rose' ? a * 0.337 : 0,
    cut = h.id === 'apron' ? 1.17 : 0.981;
  const fall = max(0.12, y - h.at(landingX, b));
  const count = Math.ceil(fall / 0.188),
    run = min(depth - 0.39, count * 0.287);
  for (const [level, rise, w, d, color, mat] of [
    [(bot - 0.11) * 0.5, -bot - 0.11, a + 0.021, b + 0.0215, 0xc1b5a4, 'rock'],
    [-0.052, 0.158, a + 0.0565, b + 0.06, 0xb3b0a4, 'stone'],
  ]) {
    box(0, level, (b - run - d) / 2, 2 * w, rise, d + b - run, color, mat);
    for (const s of sides) {
      const size = w - cut - s * landingX;
      box(s * (w - size / 2), level, (b - run + d) / 2, size, rise, d - b + run, color, mat);
    }
  }
  for (let j = 0; j < count; j++) {
    const height = 0.027 - ((j + 1) * fall) / count;
    box(
      landingX,
      (height + bot) / 2,
      b - run * (1 - (j + 0.5) / count),
      2 * cut,
      height - bot,
      run / count,
      0xc2bdb2,
      'step',
    );
  }
  const z = -depth / 2,
    front = b - depth;
  for (let j = 0; j < storeys; j++) {
    const Y = j * height;
    box(0, Y + height * 0.494, z, 2 * a, height * 0.997, 2 * b - depth, backWall, 'grain');
    box(0, Y + 0.089, z, 2 * a + 0.038, 0.219, 2 * b - depth + 0.037, sill, 'grain');
    box(0, Y + height * 0.5, front + 0.039, 2 * a, height - 0.17, 0.098, wall, 'grain');
    for (const s of sides) {
      use(h, s * a, 0, (s * PI) / 2);
      const span = 2 * b - depth;
      for (let i = 0; i < 3; i++) {
        const u = depth * 0.5 * s + span * (i - 1) * 0.306;
        if (h.at(a * s, -u * s) > y + Y + 0.931) continue;
        glass(u, Y + 1.792, 0.018, i === 1 ? 0.873 : 1.283, 1.571, 2);
      }
      for (let dx of [-1, 1])
        box(
          s * depth * 0.5 + dx * (span / 2 - 0.148),
          Y + height / 2,
          0.018,
          0.198,
          height,
          0.062,
          limestone,
          'grain',
        );
      const water = -s * (b - (h.id === 'apron' ? 1.12 : 0.436));
      if (j === 0) {
        const low = h.at(a * s, -water * s) - y;
        rod([water, low, 0.099], [water, height * storeys - 0.133, 0.099], 0.054, 0xb9b4a2, 0.054, 6);
        for (let k = 0; k < storeys; k++) box(water, k * height + 1.321, 0.07, 0.139, 0.063, 0.114, smoke);
      }
    }
    use(h, 0, -b, PI);
    for (let i = -2; i <= 2; i++) {
      const u = i * a * 0.39;
      if (h.at(-u, -b) > y + Y + 0.82) continue;
      glass(u, Y + 1.802, 0.009, i === 0 ? 0.982 : 1.25, 1.376, 2);
    }
    use(h);
  }
  return front;
}
// Ground-floor porch fittings. The pillar lines and contrasting tiles are
// legible in the front photograph even at village-scale viewing distance.
function whiteApron(h) {
  const a = h.a,
    b = h.b - 0.69,
    story = 3.341;
  const z = shell(h, 2, story, 0xe5d3c8, 2.382, 0xeee0d0);
  const side = a * 0.51,
    W = 2 * side;
  for (const s of sides) {
    const X = s * (a + side) * 0.5;
    box(X, story - 0.072, b - 0.802, a - side, 2 * story - 0.127, 1.631, 0xe3cbbc, 'grain');
    box(X, 0.519, b + 0.011, a - side, 1.048, 0.065, 0xafb4b4, 'grain');
    for (let j = 0; j < 2; j++) glass(X, j * story + 1.731, b + 0.048, 1.876, 1.974);
    use(h, s * a, 0, (s * PI) / 2);
    for (let j = 0; j < 2; j++) glass(-s * (b - 0.789), j * story + 1.819, 0.037, 0.652, 1.391, 2);
    use(h);
    box(s * (a - 0.079), story, b + 0.027, 0.13, story * 2 - 0.192, 0.106, trim, 'grain');
    for (let j = 0; j < 2; j++) glass(s * side * 0.681, j * story + 1.787, z + 0.106, 1.731, 1.674);
    for (let dx of [0.341, 0.96]) post(s * side * dx, 0, b - 0.187, story * 2 - 0.2, 0.23);
    box(s * (side - 0.237), story + 0.098, b - 0.293, 0.144, 0.176, 0.16, 0xb8abad, 'grain');
  }
  entry(0, z + 0.112, 1.561, 0, 0x62362b);
  glass(0, story + 1.809, z + 0.102, 2.099, 1.741, 2);
  balcony(0, story, b - 0.696, W, 1.867);
  rail(0, story, b + 0.033, W - 0.32);
  box(0, 2 * story - 0.317, b - 0.134, W, 0.252, 0.209, trim, 'grain');
  // Transoms and two slender tie rods over the recessed central bays.
  for (let y of [story + 0.983, story + 1.886])
    rod([-side, y, b - 0.13], [side, y, b - 0.13], 0.021, 0x50483c, 0.021, 5, false);

  // Small rail panels sit inside the footprint, leaving the front lane open.
  for (const s of sides) rail(s * (a * 0.5 + 0.69), 0.027, h.b - 0.087, a - 1.74);
  flat(h, story * 2, false);
}
function rose(h) {
  const { a, b } = h,
    H = 3.225;
  const z = shell(h, 3, H, 0xeca994, 1.624, 0xe1ad9e);
  // Split ground-storey brick facade and right-hand balcony wrapping the side.
  for (let n = 0; n < 3; n++) {
    const y = H * n;
    if (n !== 2) {
      box(-a * 0.566, y + 1.628, b - 0.772, a * 0.86, H - 0.157, 1.523, 0xf5ccc4, 'brick');
      for (const dx of [-0.732, -0.386]) glass(a * dx, y + 1.716, b + 0.011, 1.115, 1.46, 1);
      box(-a * 0.564, y + H - 0.064, b - 0.691, a * 0.871, 0.168, 1.57, limestone, 'grain');
      for (let j = 0; j < 5; j++)
        box(-a * 0.573, y + 0.554 + j * 0.551, b + 0.003, a * 0.837, 0.035, 0.034, 0xf4dbd0, 'grain');
    } else {
      for (const dx of [-0.81, -0.424]) glass(dx * a, y + 1.823, z + 0.108, 1.478, 1.529, 1);
    }
    entry(a * 0.337, z + 0.095, 1.695, y, 0x402c28);
    for (let dx of [0.012, 0.726]) glass(dx * a, y + 1.782, z + 0.101, 1.215, 1.566, 1);
    const A = n < 2 ? -a * 0.142 : -a;
    for (let i = 0; i < (n === 2 ? 6 : 4); i++) {
      const x = A + 0.146 + ((a - A - 0.315) * i) / (n === 2 ? 5 : 3);
      post(x, y, b - 0.204, H - 0.073, 0.248, n === 2);
      if (n === 2) box(x, y + 2.869, b - 0.184, 0.418, 0.115, 0.444, 0xf0ab91, 'grain');
    }
    if (n > 0) rail((a + A) / 2, y, b - 0.033, a - A - 0.155, true);
    balcony((a + A) / 2, y + H, b - 0.702, a - A + 0.206, 1.911);
    if (n === 0) rail(a * 0.767, 0, b - 0.055, a * 0.381, true);
    use(h, a + 0.015, 0, PI / 2);
    if (n > 0) rail(-(b - 0.832), y, 0, 1.525, true);
    box(0, y + 0.121, 0, 2 * b, 0.199, 0.063, trim, 'grain');
    box(0, y + H - 0.106, 0, 2 * b, 0.172, 0.074, limestone, 'grain');
    use(h);
  }
  // Recessed upper gable set behind a low four-sided tiled skirt.
  hipTile(h, 0, H * 3 + 0.252, 0, 2 * a + 0.828, 2 * b + 0.841, 1.262, 1.111, 'hip');
  const w = 2 * a - 4.971,
    d = 2 * b - 3.49,
    y = H * 3 + 0.884;
  box(0, y - 0.275, 0, w - 0.078, 0.684, d - 0.084, 0xd5937d, 'grain');
  markDeck('neighbors rose ridge');
  for (const s of sides) {
    const a = w * 0.5,
      b = d * 0.5;
    quad(
      [-a, y, b * s],
      [a, y, b * s],
      [a, y + 1.049, 0],
      [-a, y + 1.049, 0],
      0xff7654,
      'slateTile',
      w / 2.54,
      (d * 0.5) / 2.4,
    );
  }
  markDeck();
  for (const s of sides) {
    const x = s * (w * 0.5 - 0.023);
    quad([x, y, -d * 0.5], [x, y, d * 0.5], [x, y + 1.042, 0.006], [x, y + 1.042, -0.006], 0xd0826c, 'grain');
    box(0, y, s * d * 0.5, w, 0.124, 0.155, 0xc05940, 'grain');
  }
  rod([-w / 2, y + 1.054, 0], [w / 2, y + 1.054, 0], 0.089, 0xbb412e, 0.089, 8);
}
// The white buildings above H15 and at the edge of the H01 frame have no
// verified facade close-ups. Keep their footprint, three floors and flat top.
function hillside(h) {
  const { a, b } = h,
    H = 3.286;
  const high = h.id === 'hill';
  const z = shell(h, 3, H, high ? 0xe5b7ad : 0xe1dcd2, 1.261, high ? 0xd6c6b8 : 0xdcdcd1);
  const span = high ? a * 0.583 : a * 0.401;
  for (let s of sides) {
    const x = (s * (a + span)) / 2,
      wide = a - span;
    box(x, 1.5 * H, b - 0.569, wide, H * 3, 1.146, high ? 0xdac6b6 : 0xe4ded1, 'grain');
    for (let j = 0; j < 3; j++) {
      for (let u of high ? [0] : [-0.229, 0.229])
        glass(x + u * wide, H * j + 1.854, b + 0.034, wide * 0.311, 1.548, high ? 0 : 2);
      box(x, H * j + 0.018, b + 0.037, wide, 0.176, 0.124, sill, 'grain');
    }
  }
  for (let i = 0; i < 3; i++) {
    const y = i * H;
    if (i === 0 || high) entry(0, z + 0.106, 1.618, y, high ? 0x6b352a : 0x533834);
    else glass(0, y + 1.837, z + 0.106, 2.229, 1.631, 2);
    for (const s of sides) {
      glass(s * span * 0.683, y + 1.831, z + 0.121, 1.79, 1.631, 2);
      post(s * span * 0.396, y, b - 0.191, H - 0.167, 0.248);
    }
    balcony(0, y + H, b - 0.548, span * 2 + 0.123, 1.499);
    if (i > 0) rail(0, y, b - 0.117, 2 * span - 0.184, high, !high);
  }
  flat(h, H * 3, true);
  if (!high) {
    // A low service headroom set back from the viewing edge.
    box(-a * 0.407, H * 3 + 0.932, -b * 0.42, 3.606, 1.871, 2.843, 0xd7cec4, 'plaster');
    pad(h, -a * 0.407, -b * 0.42, 3.886, 3.031, H * 3 + 1.904);
    glass(-a * 0.407, H * 3 + 1.019, -b * 0.42 + 1.433, 1.305, 0.688, 2);
    rod(
      [a * 0.48, H * 3 + 0.013, -b * 0.47],
      [a * 0.48, H * 3 + 1.049, -b * 0.47],
      0.577,
      0x9daba9,
      0.581,
      14,
    );
    for (const y of [0.127, 0.503, 0.963])
      rod(
        [a * 0.48, H * 3 + y, -b * 0.47],
        [a * 0.48, H * 3 + y + 0.041, -b * 0.47],
        0.605,
        smoke,
        0.605,
        14,
      );
  }
}
export function buildHeritageNeighbors({ ground }) {
  for (const ring of footprintRings()) {
    const match = identify(ring);
    if (!match) continue;
    const h = lot(ring, match, ground);
    use(h);
    const id='neighbors '+h.id+' '+h.x+' '+h.z;
    buildingDamage(scene).linkFootprint(ring,id);
    buildStructure(id,()=>{
      if (h.id === 'apron') whiteApron(h);
      else if (h.id === 'rose') rose(h);
      else hillside(h);
    });
    origin();
    markDeck();
  }
  flush();
}
