import { BufferGeometry, Float32BufferAttribute } from 'three';

export default function cha(kit) {
  const { paint, tube, finish } = kit;
  const { PI, sin, cos, hypot } = Math;
  const pair = [-1, 1];
  const ink = 0x132b40, sea = 0x145370, turquoise = 0x26a8ae, foam = 0x99f4ec;
  const bronze = 0x95512a, gold = 0xe0a34f, gilt = 0xffdf92;
  const slate = 0x547b93, steel = 0x8cb5c9, silver = 0xc4dfeb, frost = 0xf5ffff;
  const polish = new Set([gilt, frost, silver]);
  const facets = new Map();

  // Work in millimetres. Each pair of rows shares its edge, including
  // the transition from the curved shoulders into the two outer tines.
  function strip(rows, colors, reverse = false, surface) {
    for (let k = 0; k < colors.length; k++) {
      const color = colors[k], mat = surface || (polish.has(color) ? 'edge' : 'metal');
      const key = mat + color;
      if (!facets.has(key)) facets.set(key, { color, mat, positions: [] });
      const { positions } = facets.get(key);
      const a = reverse ? k + 1 : k, b = reverse ? k : k + 1;
      for (let i = 1; i < rows.length; i++) {
        const p = rows[i - 1], q = rows[i];
        if (p[a] !== p[b]) positions.push(...p[a], ...p[b], ...q[b]);
        if (q[a] !== q[b]) positions.push(...p[a], ...q[b], ...q[a]);
      }
    }
  }

  // Blue lacquer with a plain grip spanning both wrists at 0 and +370.
  tube([0, 0, -0.275], [0, 0, 0.958], 0.02, 0.02, 0x214454, 'wood', 16);
  const polar = (a, r, z) => [r * cos(a), r * sin(a), z];
  function turning(path) {
    let prev;
    for (const [z, r, color] of path) {
      const row = r ? Array.from({ length: 17 }, (_, i) => polar(i * PI / 8, r, z))
        : Array(17).fill([0, 0, z]);
      if (prev) strip([prev, row], Array(16).fill(color));
      prev = row;
    }
  }
  turning([
    [-330, 0], [-323, 16, silver], [-311, 25, slate], [-305, 27, gold],
    [-300, 27, gilt], [-293, 24, bronze], [-271, 23, sea], [-265, 25, turquoise],
    [-260, 25, gold], [-256, 20, gilt],
  ]);
  for (const z of [-209, 655]) {
    turning([[z, 20], [z + 4, 23, gold], [z + 7, 23, gilt], [z + 11, 22, bronze],
      [z + 23, 22, sea], [z + 27, 23, turquoise], [z + 31, 23, gilt], [z + 34, 20, gold]]);
  }
  turning([
    [859, 20], [873, 26, bronze], [879, 26, gilt], [884, 24, gold],
    [903, 28, ink], [909, 31, gold], [914, 31, gilt], [917, 28, bronze],
    [996, 28, ink], [1001, 34, gold], [1008, 34, gilt], [1012, 31, bronze],
    [1030, 23, sea], [1058, 16, ink], [1060, 0, ink],
  ]);

  // Offset alternate rows of fish scales by half a scale.
  for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) {
    const a = (i + 0.5 * (j % 2)) * PI / 4, z = 917 + 24 * j;
    const base = polar(a, 28, z), tip = polar(a, 27.6, z + 32);
    const lip = [polar(a - 0.27, 27.6, z + 21), polar(a, 32, z + 27), polar(a + 0.27, 27.6, z + 21)];
    strip([
      [base, base, base],
      [polar(a - 0.37, 27.6, z + 10), polar(a, 33, z + 17), polar(a + 0.37, 27.6, z + 10)],
      lip,
    ], [sea, turquoise]);
    strip([lip, [tip, tip, tip]], [gold, gilt]);
  }

  // Outer and inner contour points rotate through a quarter turn. The
  // flat enamel bed gives way to a raised rib and two unequal bevels.
  const fork = [
    [1010, 0, 1143, 0], [1020, 32, 1131, 22], [1035, 61, 1121, 43],
    [1052, 91, 1119, 64], [1072, 117, 1126, 83], [1093, 136, 1139, 97],
    [1119, 150, 1156, 106], [1147, 158, 1176, 112], [1178, 161, 1195, 115],
    [1215, 159, 1215, 117], [1240, 156, 1240, 119, 16], [1274, 155, 1274, 121, 14],
    [1283, 157, 1300, 120, 14], [1290, 180, 1315, 114, 14],
    [1326, 175, 1332, 116, 13], [1367, 163, 1368, 119, 11],
    [1415, 144, 1415, 122, 7], [1447, 130, 1447, 122, 3], [1464, 122, 1464, 122, 0],
  ];
  const cuts = [0, 0.06, 0.11, 0.15, 0.42, 0.49, 0.53, 0.61, 0.85, 0.9, 0.96, 1];
  const shoulder = [0, 0.8, 1.12, 1, 1, 1, 1, 1, 1, 1.12, 0.73, 0];
  const tine = [0, 0.13, 0.28, 0.4, 0.68, 0.6, 0.85, 1, 0.45, 0.28, 0.12, 0];
  const center = [
    [1102, 23, 16], [1162, 21, 15], [1210, 18, 14], [1250, 21, 15],
    [1280, 32, 16], [1295, 42, 16], [1305, 35, 16], [1342, 33, 15],
    [1408, 25, 11], [1470, 14, 7], [1514, 4, 2.5], [1530, 0, 0],
  ];
  const ridge = [[0, 1], [0.08, 0.88], [0.14, 0.71], [0.26, 0.55],
    [0.35, 0.62], [0.78, 0.34], [0.94, 0.12], [1, 0]];
  for (const x of pair) for (const y of pair) {
    const arms = fork.map(([z0, y0, z1, y1, h]) => {
      if (h === 0) return Array(cuts.length).fill([0, y * y0, z0]);
      return cuts.map((u, i) => [x * (h ? h * tine[i] : 18 * shoulder[i]),
        y * (y0 + u * (y1 - y0)), z0 + u * (z1 - z0)]);
    });
    strip(arms.slice(0, 10), [bronze, gold, gilt, sea, sea, sea, sea, sea, gold, gilt, bronze], x * y > 0);
    strip(arms.slice(9), [frost, silver, steel, slate, ink, turquoise, gold, steel, silver, frost, frost], x * y > 0);
    strip(center.map(([z, w, h]) => w ? ridge.map(([u, v]) => [x * h * v, y * w * u, z])
      : Array(ridge.length).fill([0, 0, z])),
    [gilt, sea, turquoise, slate, y > 0 ? silver : steel, silver, frost], x * y < 0);

    // Each broken wave curls back on itself as a tapered, two-faced fillet.
    function wave(path, colors) {
      strip(path.map(([r, z, w], i) => {
        const [r0, z0] = path[Math.max(0, i - 1)], [r1, z1] = path[Math.min(path.length - 1, i + 1)];
        const dr = r1 - r0, dz = z1 - z0, k = w / hypot(dr, dz);
        const p = [x * (18 + w * 0.68), y * r, z];
        return w ? [[x * 18, y * (r - k * dz), z + k * dr], p, [x * 18, y * (r + k * dz), z - k * dr]]
          : [p, p, p];
      }), colors, x * y < 0);
    }
    wave([[23, 1043, 0], [40, 1050, 2.7], [52, 1059, 4], [60, 1073, 5], [62, 1088, 5],
      [67, 1099, 4], [75, 1105, 3.6], [85, 1104, 3.2], [91, 1099, 3], [91, 1090, 2.6],
      [86, 1084, 2.3], [80, 1083, 2], [75, 1087, 1.7], [76, 1092, 1.2], [81, 1094, 0]], [gilt, gold]);
    wave([[36, 1070, 0], [47, 1076, 3], [53, 1087, 4], [55, 1097, 2], [62, 1105, 0]], [foam, turquoise]);
    wave([[64, 1059, 0], [88, 1072, 3], [101, 1086, 4], [108, 1102, 5], [114, 1119, 5],
      [123, 1131, 4], [134, 1134, 3.3], [142, 1129, 3], [141, 1120, 2.4],
      [134, 1116, 2], [128, 1121, 1.5], [132, 1126, 0]], [foam, turquoise]);
    wave([[94, 1116, 0], [107, 1131, 3.5], [126, 1143, 4], [139, 1156, 4],
      [143, 1168, 3], [142, 1184, 1.7], [136, 1208, 0]], [gilt, gold]);
    wave([[118, 1151, 0], [128, 1163, 3.5], [132, 1177, 2.8], [128, 1197, 0]], [foam, turquoise]);
  }

  // A fluted shell frames the pale pearl on both sides of the socket.
  for (const x of pair) {
    const shell = [
      [0, 44, 74], [16, 43, 73], [24, 41, 67], [28, 37, 61], [28, 33, 56], [26, 31, 51],
      [31, 24, 29], [34, 22, 25], [34, 19, 21], [40, 15, 16], [44, 8, 9], [45, 0, 0],
    ];
    const colors = [ink, bronze, gold, gilt, ink, sea, gold, gilt, turquoise, foam, frost];
    const rows = shell.map(([h, r, l], j) => r ? Array.from({ length: 25 }, (_, i) => {
      const a = PI * i / 12, flute = j < 6 && i % 2 ? 1 : 0;
      return [h ? x * (h + flute * 3) : 0, (r + flute * 3) * cos(a), 1081 + (l + flute * 4) * sin(a)];
    }) : Array(25).fill([x * h, 0, 1081]));
    for (let j = 0; j < colors.length; j++) {
      const tints = Array.from({ length: 24 }, (_, i) => j === 5 && i % 2 ? turquoise : colors[j]);
      strip([rows[j], rows[j + 1]], tints, x < 0, j >= 8 ? 'glass' : undefined);
    }
  }
  for (const { color, mat, positions } of facets.values()) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.scale(0.001, 0.001, 0.001);
    geometry.computeVertexNormals();
    paint(geometry, color, mat);
  }
  return finish('三股叉 · 双潮捧珠');
}
