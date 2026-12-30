import * as THREE from 'three';
import { add, mix } from './sky-palace-mesh.js';
import { seeded, PANEL } from './sky-palace-art.js';

const east = [[0, -74], [14, -72], [24, -69], [39, -65], [47, -57], [58, -49],
  [61, -35], [65, -28], [64, -16], [67, -7], [63, 6], [65, 19], [62, 32],
  [56, 38], [48, 47], [36, 50], [29, 55], [17, 55], [11, 52], [6, 52],
  [6, 60], [8.8, 63.2], [8.8, 67.1], [5.4, 70.6], [2.8, 70.6]];
export const rim = [...east, ...east.slice(1).reverse().map(([x, z]) => [-x, z])];
const white = 0xe6ded0, edge = 0xb4b1a5, gold = 0xf4be53, green = 0x267572;
const tau = Math.PI * 2;

function polygon(x, z, w, h, r) {
  return [[x - w + r, z - h], [x + w - r, z - h], [x + w, z - h + r], [x + w, z + h - r],
    [x + w - r, z + h], [x - w + r, z + h], [x - w, z + h - r], [x - w, z - h + r]];
}
const pools = [-1, 1].flatMap(s => [polygon(20.2 * s, 33.7, 8.65, 6.45, 2.55),
  polygon(41 * s, -37.6, 10, 6.8, 3.4)]);

function inside(x, z, points) {
  let contained = false;
  for (let j = 0, i = points.length - 1; j < points.length; i = j++) {
    const a = points[i], b = points[j];
    if ((a[1] > z) !== (b[1] > z) && x < a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1])) {
      contained = !contained;
    }
  }
  return contained;
}

function segments(points, fn) {
  for (let j = 0, i = points.length - 1; j < points.length; i = j++) fn(points[i], points[j]);
}

export function makeGround(p) {
  const { face, art, shaft, box, rod, place, world, finish } = p;
  const random = seeded(822);
  const blockers = [];
  const borders = [];
  function barrier(x, z, x1, z1, radius = 0.67) {
    const dx = x1 - x, dz = z1 - z;
    borders.push({ x, z, dx, dz, inv: 1 / Math.max(0.0001, dx * dx + dz * dz), r: radius * radius,
      x0: Math.min(x, x1) - radius, x1: Math.max(x, x1) + radius,
      z0: Math.min(z, z1) - radius, z1: Math.max(z, z1) + radius });
  }
  // The enclosing rectangles used by halls are aligned to quarter turns.
  function block(x, z, width, depth, margin = 0.49) {
    const a = world(x - width / 2, 0, z - depth / 2), b = world(x + width / 2, 0, z + depth / 2);
    blockers.push([Math.min(a[0], b[0]) - margin, Math.max(a[0], b[0]) + margin,
      Math.min(a[2], b[2]) - margin, Math.max(a[2], b[2]) + margin]);
  }
  function floorAt(x, z) {
    if (Math.abs(x) > 67 || z < -74 || z > 70.6 || !inside(x, z, rim)) return null;
    if (Math.abs(x) > 11 && pools.some(points => inside(x, z, points))) return null;
    if (Math.abs(x) <= 24 && z >= -62 && z <= -35) return 3.2;
    if (Math.abs(x) <= 8.5 && z < -27 && z > -35) return (-27 - z) * 0.4;
    return 0;
  }
  function walkable(x, z) {
    if (floorAt(x, z) == null) return false;
    for (const b of blockers) {
      if (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3]) return false;
    }
    for (const b of borders) {
      if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
      const t = Math.min(1, Math.max(0, ((x - b.x) * b.dx + (z - b.z) * b.dz) * b.inv));
      const dx = x - b.x - b.dx * t, dz = z - b.z - b.dz * t;
      if (dx * dx + dz * dz < b.r) return false;
    }
    return true;
  }
  function rail(a, b, level = 1, collision = true) {
    const dx = b[0] - a[0], dz = b[2] - a[2], length = Math.hypot(dx, dz);
    if (length < 0.02) return;
    const n = Math.max(1, Math.round(length / (level > 1 ? 2.15 : 2.68)));
    if (collision) {
      const l = world(...a), r = world(...b);
      barrier(l[0], l[2], r[0], r[2], 0.77);
    }
    const lift = v => [0, v, 0];
    const beam = (y, r, tone) => rod(add(a, ...lift(y)), add(b, ...lift(y)), r, r, tone, 4);
    beam(0.12, 0.17, edge);
    beam(0.91, 0.12, white);
    if (level > 1) beam(0.83, 0.05, gold);
    for (let i = 0; i <= n; i++) {
      const v = mix(a, b, i / n);
      const [x, y, z] = v;
      if (i < n) {
        const start = mix(a, b, (i + 0.055) / n);
        const end = mix(a, b, (i + 0.945) / n);
        art(add(start, 0, 0.22, 0), add(end, 0, 0.22, 0), add(end, 0, 0.84, 0),
          add(start, 0, 0.84, 0), PANEL.RAIL);
      }
      box(x, y + 0.62, z, 0.29, 1.23, 0.29, white);
      box(x, y + 1.13, z, 0.36, 0.11, 0.36, edge);
      shaft(x, z, y + 1.22, y + 1.46, 0.205, 0.05, white, 6, false);
      if (level > 1) {
        box(x, y + 0.19, z, 0.46, 0.35, 0.46, white);
        shaft(x, z, y + 1.18, y + 1.26, 0.22, 0.2, gold, 6, false);
      }
    }
  }

  // The floor and water share the exact contour used for movement.
  const toV2 = poly => poly.map(([x, z]) => new THREE.Vector2(x, z));
  const contour = toV2(rim), holes = pools.map(toV2);
  const triangles = THREE.ShapeUtils.triangulateShape(contour, holes);
  const corners = [contour, ...holes].flat().map(v => [v.x, 0, v.y]);
  function pave(a, b, c, d, shade = 1) {
    const uv = [a, b, c, d || a].flatMap(v => [v[0] / 8, -v[2] / 8]);
    face(a, b, c, d, 0xffffff, shade, 'paving', uv);
  }
  for (const [i, j, k] of triangles) pave(corners[i], corners[j], corners[k]);
  for (const poly of pools) {
    const cx = (poly[0][0] + poly[1][0]) / 2, cz = (poly[0][1] + poly[4][1]) / 2;
    segments(poly, ([x, z], [x1, z1]) => {
      const a = [x, -0.27, z], b = [x1, -0.27, z1];
      face([cx, -0.27, cz], a, b, null, 0xffffff, 1, 'water');
      face(a, b, [x1, 0.06, z1], [x, 0.06, z], green);
      rod([x, 0.07, z], [x1, 0.07, z1], 0.23, 0.23, white, 4, true);
      barrier(x, z, x1, z1, 0.68);
    });
    for (let i = 0; i < 33; i++) {
      const a = random() * tau, d = 0.36 + 0.49 * random();
      const x = cx + Math.cos(a) * d * 7.9, z = cz + Math.sin(a) * d * 6;
      const radius = 0.12 + random() * 0.35;
      const y = -0.25 + 0.034 * random();
      shaft(x, z, y, y + 0.015, radius, radius, random() > 0.5 ? 0x438363 : 0x619751, 7, true);
      if (i % 3 === 1) {
        const top = y + 0.16 + random() * 0.27;
        shaft(x, z, y, top, 0.022, 0.012, 0x769559, 5, false);
        shaft(x, z, top, top + 0.11, 0.09, 0.07, gold, 7);
        for (let j = 0; j < 8; j++) {
          const u = tau * j / 8, c = Math.cos(u), s = Math.sin(u);
          const petal = (r, h, w) => [x + r * c - w * s, top + h, z + r * s + w * c];
          face(petal(0.02, 0, 0), petal(0.14, 0.07, -0.082),
            petal(0.217, 0.223, 0), petal(0.14, 0.07, 0.082), j % 2 ? 0xffd7ca : 0xf692a1);
        }
      }
    }
  }
  const discR = 12, segmentsInDisc = 120;
  for (let i = 0; i < segmentsInDisc; i++) {
    const a = tau * i / segmentsInDisc, b = tau * (i + 1) / segmentsInDisc;
    const x = Math.sin(a), z = -Math.cos(a), x1 = Math.sin(b), z1 = -Math.cos(b);
    face([0, 0.012, 2], [x * discR, 0.012, 2 + z * discR], [x1 * discR, 0.012, 2 + z1 * discR],
      null, 0xffffff, 1, 'bagua', [0.5, 0.5, x / 2 + 0.5, 0.5 - z / 2, x1 / 2 + 0.5, 0.5 - z1 / 2]);
  }
  for (const s of [-1, 1]) {
    for (const [from, to] of [[-26.9, -10.4], [14.4, 51.9]]) {
      const half = (to - from) / 2;
      for (const [offset, width, tone] of [[7.22, 0.5, 0x45605e], [6.81, 0.078, 0xb2844c], [7.65, 0.065, 0x967745]]) {
        box(s * offset, 0.002, from + half, width, 0.01, half * 2, tone);
      }
      for (let z = from + 0.7; z < to; z += 1.3) {
        shaft(s * 7.22, z, 0.008, 0.011, 0.142, 0.142, gold, 4);
      }
    }
    for (const z of [-12, 20]) {
      for (const side of [-1, 1]) {
        box(s * 23.3, 0.002, z + side * 3.6, 16, 0.009, 0.17, 0x516e69);
      }
    }
  }
  finish('天街、瑶池与先天八卦台', false);

  segments(rim, ([x, z], [x1, z1]) => {
    const a = [x, 0, z], b = [x1, 0, z1];
    if (z === 70.6 && z1 === 70.6 && x * x1 < 0) {
      barrier(x, z, x1, z1, 0.8);
      rod(add(a, 0, 0.14, 0), add(b, 0, 0.14, 0), 0.23, 0.23, white, 4);
    } else rail(a, b, z > 49 ? 2 : 1);
    for (const [y, r, tone] of [[-0.25, 0.36, white], [-0.68, 0.19, 0x42706d], [-0.94, 0.24, 0xd0c2a6]]) {
      rod([x, y, z], [x1, y, z1], r, r, tone, 4, true);
    }
  });
  finish('望凡台与石栏');

  // The staircase is modelled as treads and walked as a continuous slope.
  box(0, 1.41, -48.5, 47.94, 2.81, 26.94, edge);
  box(0, 2.96, -48.5, 48.36, 0.43, 27.36, white);
  box(0, 0.22, -48.5, 48.5, 0.44, 27.5, 0xd5d2c5);
  pave([-24, 3.2, -35], [24, 3.2, -35], [24, 3.2, -62], [-24, 3.2, -62]);
  for (let i = 0; i < 20; i++) {
    const z = -27.2 - i * 0.4, h = 0.16 * (i + 1);
    box(0, h / 2, z, 17, h, 0.401, white, 0.98 - (i % 3) * 0.036);
    box(0, h - 0.036, z + 0.198, 17, 0.042, 0.06, 0xd7c8ad);
  }
  for (const sign of [-1, 1]) {
    rail([8.5 * sign, 0, -27], [8.5 * sign, 3.2, -35], 2);
    rail([8.5 * sign, 3.2, -35], [24 * sign, 3.2, -35], 2);
    rail([24 * sign, 3.2, -35], [24 * sign, 3.2, -62], 2);
    for (let i = 0; i < 6; i++) {
      const x = sign * (9.83 + i * 2.56);
      p.panel(x, 0.45, -34.996, 2.43, 2.24, PANEL.PIER);
    }
    place(24.02 * sign, 0, -48.5, sign * Math.PI / 2, () => {
      for (let i = -5; i <= 5; i++) p.panel(i * 2.43, 0.45, 0, 2.32, 2.24, PANEL.PIER);
    });
    const x = sign * 5.03;
    const a = [x, 0.18, -27], b = [x, 3.38, -35];
    rod(a, b, 0.14, 0.14, gold, 4);
  }
  rail([-24, 3.2, -62], [24, 3.2, -62], 1);
  // Gold-bordered processional runner.
  const start = [-4.92, 0.17, -27], end = [-4.92, 3.37, -35];
  for (let j = 0; j < 6; j++) {
    const a = mix(start, end, j / 6), b = mix(start, end, (j + 1) / 6);
    art(a, add(a, 9.84, 0, 0), add(b, 9.84, 0, 0), b, PANEL.SILK, 0.94);
  }
  finish('凌霄阶与须弥座');
  return { floorAt, walkable, block, rail, barrier };
}

