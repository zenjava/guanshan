import { BufferGeometry, Float32BufferAttribute } from 'three';

export default function ji(kit) {
  const { paint, tube, finish } = kit;
  const { PI, sin, cos } = Math;
  const pair = [-1, 1];
  const ink = 0x152535, blue = 0x284258, bronze = 0x955125;
  const gold = 0xe6a349, gilt = 0xffda83, frost = 0xf4fcff;
  const silver = 0xb9d2df, slate = 0x7394ae, red = 0xba1b28, fire = 0xff6041;
  const polished = new Set([gold, gilt, frost, silver, red, fire]);
  const panels = new Map();

  // All relief coordinates are in thousandths of a scene unit. Keep hard
  // normals at every ridge and share the equipment palette and grain UVs.
  function face(color, a, b, c, flip, surface = polished.has(color) ? 'edge' : 'metal') {
    const key = surface + color;
    if (!panels.has(key)) panels.set(key, { surface, color, positions: [] });
    const { positions } = panels.get(key);
    if (flip) positions.push(...a, ...c, ...b);
    else positions.push(...a, ...b, ...c);
  }

  // A row can collapse to one shared point at either end of a blade.
  function sweep(rows, colors, flip = false, surface) {
    for (let i = 1; i < rows.length; i++) {
      const p = rows[i - 1], q = rows[i];
      for (let j = 0; j < colors.length; j++) {
        const a = p[j], b = p[j + 1], c = q[j + 1], d = q[j];
        if (a !== b) face(colors[j], a, b, c, flip, surface);
        if (c !== d) face(colors[j], a, c, d, flip, surface);
      }
    }
  }

  // Lacquered shaft. The uninterrupted section includes both hands at 0 and +390.
  tube([0, 0, -0.365], [0, 0, 1.054], 0.02, 0.02, 0x45202a, 'wood', 16);
  const polar = (a, r, z) => [cos(a) * r, sin(a) * r, z];
  function collar(path) {
    const rows = path.map(([z, radius]) => radius
      ? Array.from({ length: 17 }, (_, i) => polar(PI * i / 8, radius, z))
      : Array(17).fill([0, 0, z]));
    for (let i = 1; i < path.length; i++)
      sweep([rows[i - 1], rows[i]], Array(16).fill(path[i][2]));
  }
  collar([
    [-420, 0], [-415, 14, gilt], [-397, 25, bronze], [-393, 26, gold],
    [-387, 26, gilt], [-382, 24, ink], [-361, 24, blue], [-356, 25, gold],
    [-351, 25, gilt], [-344, 20, bronze],
  ]);
  for (const z of [-293, 684, 946]) {
    collar([[z, 20], [z + 4, 22, gold], [z + 8, 22, gilt], [z + 21, 22, ink],
      [z + 24, 22, gold], [z + 28, 20, bronze]]);
  }
  collar([
    [1004, 20], [1022, 29, bronze], [1032, 33, gold], [1040, 33, gilt],
    [1045, 30, ink], [1064, 32, red], [1069, 36, bronze], [1075, 36, gilt],
    [1090, 29, gold], [1108, 27, blue], [1113, 29, gold], [1119, 29, gilt],
    [1131, 26, bronze], [1193, 26, ink], [1234, 30, blue], [1275, 26, blue],
    [1320, 26, ink], [1327, 29, gold], [1334, 29, gilt], [1348, 24, bronze],
    [1348, 0, ink],
  ]);

  // Alternating raised scales flow out of the two gilded bands.
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4;
    for (const [z, direction] of [[712, 1], [946, -1]]) {
      const end = polar(a, 20.6, z + direction * (i % 2 ? 44 : 71));
      const ridge = polar(a, 23, z + 13 * direction);
      const root = polar(a, 20.8, z - 3 * direction);
      for (const s of pair) {
        const corner = polar(a + s * 0.33, 21, z + 10 * direction);
        face(s > 0 ? gilt : bronze, root, corner, ridge, s * direction < 0);
        face(s > 0 ? gold : bronze, ridge, corner, end, s * direction < 0);
      }
    }
  }

  // The two crescents curl back toward the centre at both tips. Their
  // inner enamel fields and outer silver bevels follow the same stations.
  const moon = [
    [1010, 85, 85, 0], [1041, 103, 120, 5], [1085, 122, 157, 8],
    [1134, 130, 183, 11], [1183, 131, 201, 13], [1234, 128, 208, 14],
    [1284, 123, 207, 13.5], [1332, 119, 198, 12.5], [1380, 112, 181, 11],
    [1425, 101, 156, 9], [1470, 86, 123, 6], [1508, 73, 90, 4], [1533, 62, 62, 0],
  ];
  const moonCuts = [
    [0, 0], [0.055, 0.74], [0.1, 1], [0.4, 1], [0.445, 0.84],
    [0.49, 0.94], [0.77, 0.59], [0.95, 0.19], [1, 0],
  ];
  const crown = [
    [1321, 0, 19, 15], [1366, 0, 26, 17], [1392, 0, 41, 18],
    [1416, 0, 52, 18], [1445, 0, 49, 17], [1490, 0, 38, 15],
    [1555, 0, 30, 12], [1618, 0, 20, 9], [1673, 0, 8, 4], [1700, 0, 0, 0],
  ];
  const crownCuts = [
    [0, 1], [0.105, 0.82], [0.17, 0.67], [0.24, 0.56],
    [0.31, 0.63], [0.8, 0.29], [1, 0],
  ];
  const arch = [[14, 90, 25, 20], [39, 85, 19, 16], [57, 70, 15, 13],
    [82, 61, 13, 11], [109, 58, 14, 12], [128, 64, 17, 14], [155, 73, 23, 9]];
  const bevel = [[-1, 0], [-0.73, 0.77], [-0.43, 1], [0, 0.78], [0.43, 1], [0.73, 0.77], [1, 0]];
  for (const x of pair) for (const y of pair) {
    const flip = x * y < 0;
    const blade = (sections, cuts, colors) => sweep(sections.map(([z, inner, outer, h]) =>
      h ? cuts.map(([u, v]) => [x * h * v, y * (inner + (outer - inner) * u), z])
        : Array(cuts.length).fill([0, y * inner, z])), colors, flip);
    blade(moon, moonCuts, [bronze, gilt, ink, gold, slate, y > 0 ? 0x94b5cc : 0x809eb5, silver, frost]);
    blade(crown, crownCuts, [silver, gold, ink, slate, y > 0 ? 0xb2c8d5 : 0x93aebf, frost]);

    // Two arched arms leave a real window through each side. The inner
    // edge of each moon overlaps both arms, with nothing behind the gap.
    for (const s of pair) {
      sweep(arch.map(([r, dz, width, h]) => bevel.map(([u, v]) =>
        [x * h * v, y * r, 1234 + s * (dz + width * u)])),
      [bronze, gilt, blue, ink, gold, bronze], x * y * s > 0);
    }

    // Gilded flame scrolls taper along the flat blue field. The fractional
    // station lets the two curls meet the central ruby at different angles.
    function scroll(points, color, height = 0.52) {
      sweep(points.map(([station, u, w]) => {
        const i = Math.floor(station), t = station - i;
        const [z, inner, outer, h] = moon[i].map((v, k) => v + (moon[i + 1][k] - v) * t);
        const at = (v) => [x * (h + height), y * (inner + (outer - inner) * v), z];
        return [at(u - w), at(u + w)];
      }), [color], flip);
    }
    scroll([[1.3, 0.19, 0.004], [2, 0.25, 0.025], [3, 0.324, 0.026], [3.7, 0.3, 0.032],
      [4.22, 0.186, 0.024], [4.45, 0.22, 0.006]], gold);
    scroll([[2.7, 0.144, 0.005], [3.36, 0.187, 0.043], [3.86, 0.165, 0.005]], gilt);
    scroll([[5.57, 0.23, 0.005], [6.15, 0.161, 0.021], [6.8, 0.196, 0.031],
      [7.57, 0.321, 0.026], [8.36, 0.308, 0.018], [9, 0.284, 0.016],
      [10, 0.215, 0.011], [10.72, 0.17, 0.004]], gold);
    scroll([[6.3, 0.339, 0.004], [6.75, 0.319, 0.037], [7.16, 0.33, 0.004]], gilt);
    scroll([[7.72, 0.152, 0.005], [8.32, 0.2, 0.037], [9.13, 0.186, 0.004]], gilt);
    scroll([[4.38, 0.25, 0.006], [5, 0.25, 0.14], [5.76, 0.25, 0.006]], gilt);
    scroll([[4.62, 0.25, 0.004], [5, 0.25, 0.081], [5.48, 0.25, 0.004]], red, 1.07);
  }

  // Octagonal sun medallion on both broad faces of the central spine.
  for (const x of pair) {
    const setting = [[0, 33, 56], [27, 39, 45], [32, 31, 39], [33, 24, 32],
      [36, 21, 28], [41, 13, 18], [44, 0, 0]];
    const colors = [bronze, gold, ink, gilt, red, fire];
    const rows = setting.map(([h, r, length]) => r
      ? Array.from({ length: 9 }, (_, i) => [x * h, r * cos(i * PI / 4), 1234 + length * sin(i * PI / 4)])
      : Array(9).fill([x * h, 0, 1234]));
    for (let i = 1; i < rows.length; i++)
      sweep([rows[i - 1], rows[i]], Array(8).fill(colors[i - 1]), x < 0);
  }

  // Split vermilion streamers, each with a twisted fold and narrow gold selvedges.
  for (const side of pair) for (const layer of pair) {
    const rows = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18, phase = 7.4 * t + layer * 1.1 + side * 0.4;
      const x = layer * (11 + 6 * t + 16 * sin(PI * t)) + 10 * sin(phase) * t;
      const y = side * (12 + 13 * sin(PI * t / 2) + 60 * sin(2.4 * t) + layer * 18 * t) - 12 * t * t;
      const z = 1056 - (258 + layer * 38 - side * 21) * t;
      const w = (12 + 5 * sin(PI * t)) * (1 - 0.86 * t ** 3);
      const twist = 0.66 * sin(phase);
      rows.push([-1, -0.85, 0, 0.85, 1].map((u) =>
        [x + u * w * sin(twist) + (u === 0 ? layer * w * 0.36 : 0),
          y + u * w * cos(twist), z + u * t * 9]));
    }
    sweep(rows, [gold, layer > 0 ? 0xed3829 : 0xaf1027, layer > 0 ? 0xc81723 : 0x800f23, gold],
      false, 'soft');
  }

  for (const { color, surface, positions } of panels.values()) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.scale(0.001, 0.001, 0.001);
    geometry.computeVertexNormals();
    paint(geometry, color, surface);
  }
  return finish('方天画戟 · 丹阙双月');
}
