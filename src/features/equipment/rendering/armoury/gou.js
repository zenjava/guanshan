import { BufferGeometry, Float32BufferAttribute } from 'three';

// The hook and the crescent use the same local drawing plane. Height runs
// towards -Y, and all ornament coordinates are thousandths of a scene unit.
export default function gou(kit) {
  const { paint, profile, tube, finish } = kit;
  const { sin, cos, PI } = Math, pair = [-1, 1];
  const ink = 0x132636, blue = 0x305268, bronze = 0x9c512a, gold = 0xeba84e;
  const glint = 0xffdf91, frost = 0xf2fbff, jade = 0x48cebe;
  const at = (z, h, x) => [x / 1000, -h / 1000, z / 1000];
  const panels = new Map();
  function facet(color, a, b, c, surface = 'metal') {
    const key = surface + color;
    if (!panels.has(key)) panels.set(key, { color, surface, positions: [] });
    panels.get(key).positions.push(...a, ...b, ...c);
  }
  function strip(rows, color, surface) {
    for (let i = 1; i < rows.length; i++) {
      const [a, b] = rows[i - 1], [c, d] = rows[i];
      if (a !== b) facet(color, a, b, c, surface);
      if (c !== d) facet(color, b, d, c, surface);
    }
  }
  function sweep(path, cuts) {
    for (const side of pair) {
      const rows = path.map(sample => typeof sample === 'function'
        ? cuts.map(([u, x]) => sample(u, side * x)) : cuts.map(() => sample));
      for (let j = 0; j < cuts.length - 1; j++)
        strip(rows.map(row => [row[j], row[j + 1]]), cuts[j][2], cuts[j][3]);
    }
  }
  function plate(outline, width, color, bevel) {
    profile(outline.map(([z, h]) => [z / 1000, -h / 1000]), width / 1000, color, 'metal', bevel / 1000);
  }

  // The two silver edges, gold hairline and dark channel all turn together.
  // The end of the return curves inward and tapers to a single shared tip.
  const section = (z, h, angle, w, depth) => (u, x) =>
    at(z - sin(angle) * w * u, h + cos(angle) * w * u, x * depth);
  const hook = [section(98, 0, 0, 23, 9), section(162, 0, 0, 20, 8),
    section(460, 0, 0, 17, 7), section(680, 0, 0, 18, 7.5)];
  for (let i = 0; i <= 24; i++) {
    const a = i * PI / 24;
    hook.push(section(785 + 73 * sin(a), 73 - 73 * cos(a), a,
      20 + 2 * sin(a) - 2 * Math.max(0, 2 * i / 24 - 1) ** 2, 8 + sin(a)));
  }
  hook.push(section(750, 143, PI + 0.16, 16.5, 7), section(716, 135, PI + 0.31, 12, 5),
    section(685, 121, PI + 0.52, 6, 3), at(661, 103, 0));
  sweep(hook, [
    [-1, 0, frost, 'edge'], [-0.90, 0.17, 0xbad4df], [-0.46, 0.93, gold, 'edge'],
    [-0.39, 1, ink], [-0.10, 1, 0x7699a9], [-0.04, 0.87, 0x3d6176],
    [0.17, 0.87, 0xd0e6eb, 'edge'], [0.25, 0.98, 0x94b1c3],
    [0.77, 0.36, 0xd6e9ee], [0.92, 0.14, frost, 'edge'], [1, 0],
  ]);
  for (const side of pair) {
    // Paired amber stripes around the bend, with a longer gold flourish at the heel.
    for (let i = 4; i <= 24; i += 4) {
      const p = hook[i], q = hook[i + 1], r = hook[i + 2];
      const x = side * 1.044;
      facet(gold, p(-0.39, x), q(-0.39, x), r(-0.12, x), 'edge');
      facet(glint, q(-0.16, x), r(-0.37, x), r(-0.14, x), 'edge');
    }
    strip([[108, 0.118, 9.22], [162, 0.078, 8.22], [460, 0.012, 7.22]].map(([z, w, x], i) =>
      [-w, w].map(d => at(z, (-0.245 + d) * [23, 20, 17][i], side * x))), glint, 'edge');
  }

  // Silk over a dark grip. The two ribbons alternate at the intersections.
  const band = (z, end, r, R, color, surface) =>
    tube(at(z, 0, 0), at(end, 0, 0), r / 1000, R / 1000, color, surface, 16);
  band(-83, 83, 17.8, 17.8, 0x281c23, 'soft');
  for (const hand of pair) {
    const braid = (t, k) => {
      const a = 10 * PI * t;
      const r = 19.35 + hand * 0.8 * cos(a) + (k ? 0 : 0.76);
      return at(-82 + 164 * t + 6.4 * k, hand * r * sin(a), r * cos(a));
    };
    for (const k of pair)
      strip(Array.from({ length: 91 }, (_, i) => [braid(i / 90, k), braid(i / 90, 0)]),
        k === hand ? 0xcb452f : 0x93232a, 'soft');
  }
  for (const s of pair) {
    band(s * 76, s * 81, 20.8, 24, glint, 'edge');
    band(s * 81, s * 98, 24, 24, ink);
    band(s * 86, s * 90, 24.6, 24.6, bronze);
    band(s * 98, s * 104, 24, 25, gold, 'edge');
    const bridge = [[78, 16], [101, 12], [101, 38], [108, 59], [105, 85],
      [115, 135], [92, 129], [76, 98], [87, 101], [92, 85], [87, 65], [88, 45]];
    plate(bridge.map(([z, h]) => [s * z, h]), 18, bronze, 1.3);
    for (const side of pair) {
      const lines = [[90, 19, 5], [95, 42, 3], [99, 59, 5], [98, 83, 3], [104, 129, 5]];
      for (const k of pair)
        strip(lines.map(([z, h, w]) => [at(s * (z + k * w), h, side * 10.4),
          at(s * z, h, side * 13)]), k === s ? glint : gold, 'edge');
    }
  }
  sweep([section(-103, 0, 0, 17, 9), section(-119, 0, 0, 19, 9),
    section(-143, 0, 0, 13, 6), at(-180, 0, 0)], [
    [-1, 0, frost, 'edge'], [-0.76, 0.31, 0x7993a8], [-0.12, 0.85, gold],
    [0, 1, glint, 'edge'], [0.12, 0.85, 0xb2cdd9], [0.76, 0.31, frost, 'edge'], [1, 0],
  ]);

  // Crescent with a dark recessed field and two rising cloud scrolls.
  const moon = (t, u, x) => at(158 * t, 173 - (91 - 51 * u) * (1 - t * t),
    x * Math.min(1, 3 * (1 - t * t)));
  const arc = Array.from({ length: 33 }, (_, i) => {
    const t = i / 16 - 1;
    return Math.abs(t) === 1 ? moon(t, 0, 0) : (u, x) => moon(t, u, x);
  });
  sweep(arc, [
    [0, 0, frost, 'edge'], [0.073, 5, 0x8aa9b7], [0.16, 9, gold, 'edge'],
    [0.21, 9, blue], [0.26, 8, ink], [0.67, 8, glint, 'edge'],
    [0.72, 9, 0xa8c6d1], [0.91, 3.3, frost, 'edge'], [1, 0],
  ]);
  for (const side of pair) for (const s of pair) {
    const curl = [];
    for (let i = 0; i <= 30; i++) {
      const f = i / 30, a = 2.35 * PI * f;
      const r = 1 - 0.9 * f;
      const t = 0.53 + 0.198 * cos(a) * r, u = 0.46 + 0.19 * sin(a) * r;
      curl.push(pair.map(k => moon(s * (t + k * 0.011 * cos(a)),
        u + k * 0.046 * sin(a), side * 8.46)));
    }
    strip(curl, glint, 'edge');
    strip([[0.19, 0.30, 0.073], [0.32, 0.39, 0.044], [0.42, 0.50, 0.013]].map(([t, u, w]) =>
      pair.map(k => moon(s * t, u + k * w, side * 8.35))), gold);
  }

  // A sculpted tiger mask on each face of the guard. The hooked brows,
  // green eyes and three forehead bars stay readable from either side.
  const cheek = [[0, 79], [17, 82], [31, 74], [36, 78], [34, 96], [40, 103],
    [32, 103], [38, 114], [27, 111], [28, 120], [14, 118], [10, 127], [0, 130]];
  plate([...cheek, ...cheek.slice(1, -1).reverse().map(([z, h]) => [-z, h])], 23, bronze, 1.3);
  for (const side of pair) {
    const dot = (z, h, x = 13) => at(z, h, side * x);
    function boss(outline, peak, colors, surface = 'metal') {
      const ring = outline.map(p => dot(...p));
      for (let i = 0; i < ring.length; i++)
        facet(colors[i % colors.length], ring[i], ring[(i + 1) % ring.length], dot(...peak), surface);
    }
    for (const s of pair) {
      const part = (outline, z, h, x, colors, surface) =>
        boss(outline.map(([d, y, r]) => [s * d, y, r]), [s * z, h, x], colors, surface);
      part([[20, 84], [31, 77], [31, 94]], 28, 85, 16, [gold, glint, ink]);
      part([[2, 102], [13, 88], [31, 91], [17, 96]], 14, 93, 19, [gold, glint], 'edge');
      part([[6, 102], [15, 96], [27, 96], [19, 104]], 16, 100, 17, [ink]);
      part([[9, 102, 16], [22, 97, 16], [18, 102, 16]], 16, 100, 20, [jade, 0x95ffe6], 'glass');
      part([[10, 108], [30, 101], [23, 108], [32, 111], [16, 112]],
        20, 107, 17, [gold, glint, ink]);
      part([[0, 113], [9, 106], [19, 112], [13, 117], [3, 118]], 9, 113, 20, [gold, glint]);
      part([[8, 117, 15], [15, 116, 15], [10, 126]], 11, 119, 18, [frost, 0xb4ccd5], 'edge');
    }
    for (const h of [84, 89, 94]) {
      const w = 11 - (h - 84) * 0.5;
      boss([[-w, h - 1], [w, h - 1], [w - 2, h + 1], [2 - w, h + 1]], [0, h, 16], [ink]);
    }
    boss([[-1.5, 82, 16], [1.5, 82, 16], [1, 99], [-1, 99]], [0, 90, 18], [ink]);
    boss([[-6, 105], [0, 98], [6, 105], [0, 113]], [0, 106, 22], [gold, glint]);
    boss([[-7, 109, 19], [7, 109, 19], [0, 115, 19]], [0, 111, 23], [ink, blue]);
  }
  for (const { color, surface, positions } of panels.values()) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(positions, 3));
    g.computeVertexNormals();
    paint(g, color, surface);
  }
  return finish('虎头钩 · 霜牙卷云');
}
