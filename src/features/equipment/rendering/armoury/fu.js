import { BufferGeometry, Float32BufferAttribute, LatheGeometry, SphereGeometry, Vector2 } from 'three';

const { PI, sin, cos } = Math;
const bronze = 0x95502b, gilt = 0xe6aa54, glint = 0xffdf99;
const ink = 0x132d33, verdigris = 0x206159, jade = 0x4cdab2;
const sides = [-1, 1];
const point = (x, y, z) => [x / 1000, y / 1000, z / 1000];

export default function fu(kit) {
  const { paint, profile, tube, wire, finish } = kit;
  const panels = new Map();
  function facet(color, a, b, c, surface = 'metal') {
    const key = surface + color;
    if (!panels.has(key)) panels.set(key, { color, surface, positions: [] });
    panels.get(key).positions.push(...a, ...b, ...c);
  }
  function strip(n, sample, color, surface = 'metal') {
    let [a, b] = sample(0);
    for (let i = 1; i <= n; i++) {
      const [c, d] = sample(i / n);
      facet(color, a, c, b, surface);
      facet(color, c, d, b, surface);
      a = c;
      b = d;
    }
  }
  function turning(rows, color, surface = 'metal') {
    const path = rows.map(([z, r]) => new Vector2(r / 1000, z / 1000));
    paint(new LatheGeometry(path, 16).rotateX(PI / 2), color, surface);
  }
  function plate(outline, width, color, bevel, offset = 0) {
    profile(outline.map(([z, y]) => [z / 1000, y / 1000]), width / 1000, color,
      'metal', bevel / 1000, offset / 1000);
  }

  // The wrist sits in the middle of a low, criss-cross silk binding.
  turning([[-147, 18], [117, 18], [135, 20], [506, 19], [671, 23]], 0x913b28, 'wood');
  turning([[-180, 0], [-180, 13], [-176, 24], [-169, 27], [-145, 24], [-139, 18]], bronze);
  turning([[-175, 24], [-162, 28], [-151, 25]], verdigris, 'glass');
  turning([[-167, 26], [-164, 29], [-160, 29], [-158, 26]], gilt, 'edge');
  turning([[-138, 19.4], [111, 19.4]], 0x361d24, 'soft');
  for (const hand of sides) {
    function ribbon(t, k) {
      const a = 14 * PI * t;
      const r = 20.4 + hand * 0.72 * cos(a) + (k === 0 ? 0.64 : 0);
      return point(r * cos(a), hand * r * sin(a), -132 + 235 * t + 6.5 * k);
    }
    for (const k of sides)
      strip(98, t => [ribbon(t, k), ribbon(t, 0)], k === hand ? 0xc7422e : 0x941f23, 'soft');
  }
  for (const z of [-145, 103]) {
    turning([[z, 19], [z + 3, 24], [z + 15, 24], [z + 18, 19]], ink);
    turning([[z + 4, 24], [z + 6, 25], [z + 11, 25], [z + 13, 24]], gilt, 'edge');
  }
  turning([[493, 19], [509, 24], [581, 25], [629, 29], [661, 27]], ink);
  for (const [z, r] of [[506, 25], [574, 26], [617, 30], [634, 30]])
    turning([[z, r - 3], [z + 2, r], [z + 7, r], [z + 9, r - 2]], gilt, 'edge');
  turning([[581, 25], [596, 27], [615, 28.5]], verdigris, 'glass');

  // Each row spans the fan from the swept-back heel to the high toe.
  // The first rows lie on the same plane as the feet of the raised scales.
  const plane = y => 26 + 0.062 * y;
  const fan = [
    // heel, toe, height, bow, half-thickness, tint of next band
    [658, 797, 1, 0, null, ink],
    [673, 792, -52, 3, null, 0x244b51],
    [661, 808, -91, 11, null, 0x28525a],
    [627, 836, -124, 25, null, 0x315961],
    [581, 859, -143, 43, null, 0x193844],
    [557, 874, -151, 53, null, gilt, 'edge'],
    [547, 880, -154, 55, null, 0x233844],
    [528, 888, -160, 61, 12.3, 0x6c8795],
    [501, 902, -170, 69, 9, 0xa9c2ca],
    [477, 911, -181, 79, 5, 0xdde9e7, 'edge'],
    [455, 917, -191, 84, 1.9, 0xf7ffff, 'edge'],
    [445, 920, -197, 87, 0],
  ];
  function section([a, b, h, bow, width], t, side) {
    const y = h - 4 * t * (1 - t) * bow;
    return point(side * (width ?? plane(y)), y, a + (b - a) * t);
  }
  for (let i = 1; i < fan.length; i++) {
    const a = fan[i - 1], b = fan[i];
    for (const s of sides) {
      strip(20, u => {
        const t = s > 0 ? u : 1 - u;
        return [section(a, t, s), section(b, t, s)];
      }, a[5], a[6]);
    }
    for (const t of [0, 1]) {
      const p = section(a, t, 1), q = section(a, t, -1);
      const r = section(b, t, 1), v = section(b, t, -1);
      facet(0x59747e, p, q, r);
      if (b[4] !== 0) facet(0x59747e, r, q, v);
    }
  }

  // Horned fish head. The split lip and the two swept crests break the silhouette.
  plate([[648, -16], [649, 19], [673, 32], [694, 62], [713, 72],
    [717, 90], [737, 100], [756, 94], [743, 81], [767, 89], [778, 76],
    [771, 57], [793, 36], [808, 11], [805, -15], [781, -37],
    [729, -62], [681, -38]], 60, bronze, 3);
  plate([[773, 24], [803, 49], [828, 55], [848, 76], [843, 52],
    [822, 35], [851, 39], [870, 48], [854, 25], [819, 15], [791, -6]], 26, gilt, 2);
  plate([[681, 7], [686, 42], [661, 61], [638, 62], [656, 48],
    [636, 51], [613, 41], [647, 37], [664, 17]], 21, gilt, 1.7);
  for (const [r, x, color] of [[25, 37, ink], [21, 39, gilt], [17, 41, bronze]])
    tube(point(-x, 28, 735), point(x, 28, 735), r / 1000, r / 1000, color, 'metal', 16);

  for (const s of sides) {
    const cheek = (z, y, lift) => point(s * (plane(y) + lift), y, z);
    // A shallow vaulted enamel cell and a crescent of gold share each scallop.
    for (let row = 0; row < 5; row++) {
      const count = 3 + row;
      for (let j = 0; j < count; j++) {
        const z = 733 - 2 * row + 25 * (j - (count - 1) / 2);
        const y = -53 - 25 * row + 1.3 * Math.abs(2 * j - count + 1);
        const arc = (t, r) => cheek(z - 12.4 * r * cos(PI * t), y - 21 * r * sin(PI * t),
          r === 1 ? 0.45 : 2.9);
        const top = cheek(z, y + 3, 0.35);
        for (let k = 0; k < 6; k++) {
          const a = k / 6, b = (k + 1) / 6;
          const enamel = [0x287971, 0x348d7e, 0x4aaf97][(row + j + (k < 3 ? 1 : 0)) % 3];
          facet(enamel, top, arc(a, 0.82), arc(b, 0.82));
          facet(k < 3 ? gilt : glint, arc(a, 0.82), arc(a, 1), arc(b, 1), 'edge');
          facet(k < 3 ? gilt : glint, arc(a, 0.82), arc(b, 1), arc(b, 0.82), 'edge');
        }
      }
    }
    // Long tapered rays frame the scales, following the flare of each fin.
    for (const d of sides) for (let i = 0; i < 3; i++) {
      strip(8, t => {
        const row = 1 + Math.min(3, Math.floor(t * 4));
        const q = 1 + t * 4 - row;
        const f = 0.014 + 0.02 * i + 0.044 * t * t;
        const w = 0.0005 + (i === 0 ? 0.009 : 0.005) * sin(PI * t);
        return sides.map(k => {
          const u = (d < 0 ? f : 1 - f) + k * w;
          const a = section(fan[row], u, s), b = section(fan[row + 1], u, s);
          const p = a.map((v, j) => v + (b[j] - v) * q);
          p[0] += s * 0.0006;
          return p;
        });
      }, i === 1 ? 0x77b9a9 : gilt, 'edge');
    }
    plate([[658, 4], [679, 21], [699, 24], [704, -4], [728, -28],
      [764, -6], [791, 5], [771, -27], [728, -52], [687, -29]], 3, verdigris, 0.9, s * 33);
    plate([[687, 26], [710, 50], [728, 56], [760, 47], [807, 37],
      [783, 27], [760, 31], [735, 44], [711, 39]], 5, gilt, 1.1, s * 36);
    for (const [x, y, z, rx, ry, rz, color] of [
      [40, 28, 735, 8, 15.5, 15.5, jade], [47, 28, 735, 2, 10, 3.5, ink],
      [48, 33, 731, 1.6, 2.7, 2.7, 0xfff8cd],
    ]) {
      paint(new SphereGeometry(1, 10, 6).scale(...point(rx, ry, rz))
        .translate(...point(s * x, y, z)), color, 'glass');
    }
    wire([[765, 81], [751, 73], [720, 69], [688, 54], [657, 24], [629, 20],
      [620, 30], [630, 34]].map(([z, y]) => point(s * 34, y, z)), 0.0024, glint, 'edge', 5);
    wire([[685, 8], [700, -16], [730, -38], [760, -21], [783, 4]]
      .map(([z, y]) => point(s * 36, y, z)), 0.0028, gilt, 'edge', 5);
  }
  for (const { color, surface, positions } of panels.values()) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    paint(geometry, color, surface);
  }
  return finish('龙鱼斧 · 碧鳞分潮');
}
