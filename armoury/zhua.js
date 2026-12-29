import { BufferGeometry, Float32BufferAttribute } from 'three';

export default function zhua(kit) {
  const { paint, finish } = kit;
  const { sin, cos, PI, hypot } = Math;
  const ink = 0x132832, pine = 0x175052, verdigris = 0x287c73, jade = 0x47d6b3, mint = 0xabffe1;
  const bronze = 0x9b552b, amber = 0xd9903c, gold = 0xeeb65e, gilt = 0xffe39c;
  const blue = 0x638498, steel = 0x9fbcc9, silver = 0xd3ebed, frost = 0xf9fffc;
  const polished = new Set([gilt, silver, frost]);
  const parts = new Map();
  const polar = (a, r, z, t = 0) => [r * cos(a) - t * sin(a), r * sin(a) + t * cos(a), z];

  // All dimensions below are in mm. Adjacent facets share their outlines
  // but keep separate normals at the engraved channels and cutting edges.
  function strip(rows, colors, surface) {
    for (let j = 0; j < colors.length; j++) {
      const color = colors[j];
      const mat = surface || (polished.has(color) ? 'edge' : color === jade || color === mint ? 'glass' : 'metal');
      const key = mat + color;
      if (!parts.has(key)) parts.set(key, { color, mat, vertices: [] });
      const { vertices } = parts.get(key);
      for (let i = 1; i < rows.length; i++) {
        const a = rows[i - 1][j], b = rows[i - 1][j + 1], c = rows[i][j], d = rows[i][j + 1];
        if (a !== b && a !== c) vertices.push(...a, ...c, ...b);
        if (c !== d && b !== d) vertices.push(...c, ...d, ...b);
      }
    }
  }

  // A turned cross-section can also be set across a finger as a pivot.
  function turn(profile, segments, at = polar) {
    const cols = profile.map(([z, r]) => r === 0 ? at(0, 0, z) : null);
    const rows = Array.from({ length: segments + 1 }, (_, i) =>
      profile.map(([z, r], k) => cols[k] || at(2 * PI * i / segments, r, z)));
    strip(rows, profile.slice(1).map(p => p[2]));
  }
  turn([
    [-135, 0], [-132, 14, jade], [-128, 17, gilt], [-126, 25, ink],
    [-121, 29, gold], [-116, 29, gilt], [-98, 24, pine], [-94, 25, bronze],
    [-90, 25, gilt], [-84, 19, amber], [84, 19, ink], [90, 25, gold],
    [95, 25, gilt], [101, 23, bronze], [122, 28, pine], [128, 32, gold],
    [134, 32, gilt], [166, 48, bronze], [200, 60, ink], [222, 60, pine],
    [228, 64, gold], [234, 64, gilt], [248, 55, bronze], [280, 42, pine],
    [292, 32, gold], [295, 28, gilt], [297, 24, ink], [306, 17, jade], [311, 0, mint],
  ], 20);

  // The two woven silk bands exchange height at every crossing.
  for (const s of [-1, 1]) {
    const rows = Array.from({ length: 65 }, (_, i) => {
      const a = 8 * PI * i / 64, z = -84 + 168 * i / 64;
      const r = 20.3 + s * 0.85 * cos(a);
      return [polar(s * a, r, z - 7.7), polar(s * a, r + 1.1, z), polar(s * a, r, z + 7.7)];
    });
    strip(rows, s > 0 ? [0x34786d, 0x225449] : [0x192c3e, 0x233e50], 'soft');
  }

  // Inside and outside contours bend independently around the knuckle.
  // The talons have three different reaches, with the longest above the grip.
  const contour = [
    // inner z, r, outer z, r, half thickness
    [270, 17, 216, 53, 16], [294, 35, 249, 75, 19], [313, 51, 277, 102, 19],
    [329, 62, 307, 115, 19], [347, 74, 335, 122, 19], [374, 91, 374, 131, 19],
    [412, 106, 410, 148, 19], [448, 111, 448, 166, 19],
    [481, 116, 478, 169, 17], [517, 119, 516, 175, 16], [562, 121, 561, 176, 15],
    [598, 118, 607, 170, 14], [630, 109, 646, 156, 13], [657, 98, 679, 137, 11],
    [682, 83, 705, 112, 9], [704, 65, 722, 84, 7], [721, 45, 728, 55, 3],
  ];
  const cuts = [0, 0.08, 0.19, 0.24, 0.65, 0.72, 0.8, 0.93, 1];
  const socket = [0, 0.75, 1, 1, 1, 1, 1, 0.86, 0];
  const blade = [0, 0.16, 0.29, 0.38, 1, 0.84, 0.92, 0.38, 0];
  const scroll = [
    [302, 67, 0.3], [323, 77, 1.7], [334, 86, 2.3], [336, 94, 2.6],
    [332, 100, 2.7], [325, 101, 2.6], [320, 97, 2.3], [320, 92, 2],
    [324, 89, 1.6], [328, 91, 1.3], [328, 94, 0.3],
  ];
  const tail = [
    [307, 75, 0.3], [311, 88, 1.7], [315, 100, 2.1], [324, 107, 2.5],
    [337, 109, 2.5], [349, 105, 2.3], [360, 102, 2], [378, 109, 2.2],
    [396, 122, 2.6], [424, 135, 0.6],
  ];

  for (let i = 0; i < 5; i++) {
    const angle = PI / 2 + i * 2 * PI / 5;
    const reach = [1, 0.92, 0.82, 0.82, 0.92][i];
    const finger = (z, r, t = 0) => {
      const u = Math.max(0, z - 448) / 282;
      return polar(angle + 0.23 * u * u, r, z + 282 * u * (reach - 1), t);
    };
    const tip = finger(730, 30);
    for (const s of [-1, 1]) {
      const rows = contour.map(([z, r, Z, R, h], j) => cuts.map((u, k) =>
        finger(z + u * (Z - z), r + u * (R - r), s * h * (j <= 7 ? socket[k] : blade[k]))));
      rows.push(Array(cuts.length).fill(tip));
      strip(rows.slice(0, 8), [bronze, gold, gilt, pine, verdigris, gold, amber, bronze]);
      strip(rows.slice(7), [frost, silver, steel, 0xbcd8de, blue, jade, steel, silver]);

      // Twin raised strokes curl under the knuckle. Each has a gold ridge
      // and two bevels cut into the flat part of the lacquered socket.
      for (const line of [scroll, tail]) {
        strip(line.map(([z, r, w], j) => {
          const [a, b] = line[Math.max(0, j - 1)], [c, d] = line[Math.min(line.length - 1, j + 1)];
          const k = w / hypot(c - a, d - b);
          const edge = sign => finger(z - sign * (d - b) * k, r + sign * (c - a) * k, s * 18.9);
          return [edge(-1), finger(z, r, s * (19.2 + w)), edge(1)];
        }), [gold, gilt]);
      }
      turn([
        [0, 27], [13, 28, bronze], [19, 32, bronze], [23, 28, gilt], [23, 20, ink],
        [26, 17, gold], [26, 14, gilt], [33, 0, jade],
      ], 10, (a, radius, t) => finger(448 - s * sin(a) * radius, 139 + cos(a) * radius, s * t));
    }

    // Five gilt petals on the back of the bell frame inset jade leaves.
    const petal = (z, r, spread, rise) => [-1, -0.76, 0, 0.76, 1].map(k =>
      polar(angle + k * spread, r + rise * (1 - Math.abs(k)), z));
    const base = polar(angle, 32, 133), peak = polar(angle, 60, 223);
    strip([Array(5).fill(base), petal(166, 48, 0.23, 9), petal(200, 60, 0.48, 13),
      petal(211, 60, 0.31, 10), Array(5).fill(peak)], [gold, jade, verdigris, gilt]);
  }
  for (const { color, mat, vertices } of parts.values()) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    g.scale(0.001, 0.001, 0.001);
    g.computeVertexNormals();
    paint(g, color, mat);
  }
  return finish('飞云爪 · 五钩揽星');
}
