import { BufferGeometry, Float32BufferAttribute } from 'three';

export default function bang(kit) {
  const { paint, finish } = kit;
  const { PI, cos, sin } = Math;
  const gold = [0xe8a348], glint = [0xffdf91, 'edge'], bronze = [0x995127], umber = [0x532b24];
  const iron = [0x1e2a39], slate = [0x344962], shadow = [0x110f1c], steel = [0x7494b0];
  const silver = [0xbcd4e1, 'edge'], frost = [0xf1fbff, 'edge'], amber = [0xff6e18, 'edge'];
  const lacquer = [0x692420, 'wood'], seam = [0x391622, 'soft'];
  const leather = [0x852536, 'soft'], hem = [0xbd4735, 'soft'];
  const batches = new Map();
  const polar = (a, r, z) => [r * cos(a), r * sin(a), z];
  const ring = (n, at) => Array.from({ length: n }, (_, i) => at(i * 2 * PI / n, i));
  function tri(material, a, b, c) {
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(...a, ...b, ...c);
  }
  function join(material, lower, upper, closed = true) {
    for (let i = 0; i < lower.length - (closed ? 0 : 1); i++) {
      const j = (i + 1) % lower.length;
      if (lower[i] !== lower[j]) tri(material, lower[i], lower[j], upper[j]);
      if (upper[i] !== upper[j]) tri(material, lower[i], upper[j], upper[i]);
    }
  }

  // Stations are in millimetres. Each shoulder has its own hard bevel.
  const barrel = [[697, 83, bronze], [900, 98, iron], [960, 98, iron], [1089, 88, iron]];
  const stations = [
    [-290, 0], [-286, 17, steel], [-274, 31, slate], [-268, 34, gold], [-263, 34, glint],
    [-258, 32, bronze], [-232, 30, iron], [-227, 31, gold], [-223, 31, glint],
    [-216, 25, bronze], [-200, 21, slate], [-193, 21, gold], [-189, 20, bronze],
    [-116, 20, lacquer], [-111, 23, bronze], [-99, 23, gold], [-94, 19, umber],
    [94, 19, seam], [99, 23, bronze], [111, 23, gold], [116, 20, umber],
    [204, 20, lacquer], [209, 23, bronze], [221, 23, gold], [226, 19, umber],
    [414, 19, seam], [419, 23, bronze], [431, 23, gold], [436, 21, umber],
    [476, 23, lacquer], [489, 32, bronze], [494, 33, glint], [501, 33, gold],
    [508, 30, umber], [539, 42, slate], [552, 50, bronze], [562, 50, gold],
    [646, 65, iron], [662, 77, bronze], [671, 83, gold], [675, 83, glint],
    [681, 79, bronze], [691, 79, umber], ...barrel,
    [1094, 92, gold], [1100, 92, glint], [1106, 88, bronze], [1112, 85, slate],
    [1119, 69, gold], [1122, 64, glint], [1122, 0, iron],
  ];
  let previous;
  for (const [z, r, material] of stations) {
    const row = r ? ring(16, a => polar(a, r, z)) : Array(16).fill([0, 0, z]);
    if (previous) join(material, previous, row);
    previous = row;
  }

  // Two fitted leather wraps. The raised hems exchange places at each crossing.
  for (const grip of [0, 320]) for (const hand of [-1, 1]) {
    const wrap = (offset, rise) => Array.from({ length: 49 }, (_, i) => {
      const a = hand * i * PI / 6;
      const r = 19.75 + rise + hand * 0.65 * cos(a);
      return polar(a, r, grip - 96 + i * 4 + hand * offset);
    });
    const low = wrap(-7, 0), fold = wrap(-5, 1), high = wrap(5, 1);
    join(seam, low, fold, false);
    join(hand > 0 ? leather : seam, fold, high, false);
    join(hand > 0 ? hem : leather, high, wrap(7, 0), false);
  }

  // The fluted teeth share a four-point star socket. Its skirt follows
  // the barrel taper while the upper facets rake away from the middle row.
  function tooth(at, width, depth, length) {
    const star = (scale, h, valley) => ring(8, (a, i) => {
      const r = scale * (i % 2 ? valley : 1);
      return at(width * cos(a) * r, depth * sin(a) * r, h);
    });
    const foot = star(1, -4, 0.61), lip = star(0.96, 4, 0.62);
    const rim = star(0.79, 7, 0.67), root = star(0.67, 8, 0.69);
    const flute = star(0.47, length * 0.39, 0.56), tip = at(0, 0, length);
    join(bronze, foot, lip);
    join(glint, lip, rim);
    join(umber, rim, root);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      tri(i % 2 ? slate : steel, root[i], root[j], flute[j]);
      tri(i % 2 ? steel : silver, root[i], flute[j], flute[i]);
      tri(i % 2 ? silver : frost, flute[i], flute[j], tip);
    }
  }
  function radius(z) {
    const i = barrel.findIndex(([end]) => end >= z);
    const [z0, r0] = barrel[i - 1], [z1, r1] = barrel[i];
    return r0 + (r1 - r0) * (z - z0) / (z1 - z0);
  }
  const rows = [[738, 65, -28], [815, 79, -14], [892, 88, 0], [969, 83, 16], [1046, 71, 34]];
  rows.forEach(([z, length, rake], row) => {
    for (let i = 0; i < 8; i++) {
      const a = (i + (row % 2) / 2) * PI / 4;
      tooth((u, v, h) => {
        const r = radius(z + v) + h;
        return polar(a + u / r, r, z + v + Math.max(0, h) * rake / length);
      }, radius(z) * 0.355, 37, length);
    }
  });
  tooth((x, y, h) => [x, y, 1122 + h], 58, 58, 98);

  // Small gilt lozenges occupy the flats between neighbouring rows of sockets.
  for (const z of [-245, 776, 854, 930, 1008]) for (let i = 0; i < 16; i++) {
    const a = (i + 0.5) * PI / 8, r = z < 0 ? 31 : radius(z);
    const p = (u, v, h) => polar(a + u, r + h, z + v);
    const d = z < 0 ? 10 : 17;
    const base = [p(0, -d, -3.5), p(0.12, 0, -2), p(0, d, -3.5), p(-0.12, 0, -2)];
    const top = p(0, 0, 4);
    for (let j = 0; j < 4; j++) tri([bronze, glint, gold, bronze][j], base[j], base[(j + 1) % 4], top);
  }

  // Twin cast wolf masks. Absolute relief depths keep the snout, brow
  // and folded ears distinct when viewed from the side.
  for (const side of [-1, 1]) {
    const face = (u, z, r) => [side * r, side * u, z];
    const relief = (outline, peak, colors, back = [peak[0], peak[1], 0], underside = umber) => {
      const vertices = outline.map(v => face(...v)), center = face(...peak), anchor = face(...back);
      vertices.forEach((p, i) => {
        const next = vertices[(i + 1) % vertices.length];
        tri(colors[i % colors.length], p, next, center);
        tri(underside, next, p, anchor);
      });
    };
    const mask = [
      [537, 17, 38, 36], [556, 29, 71, 59], [578, 45, 83, 63],
      [600, 60, 87, 77], [623, 59, 90, 79], [642, 50, 84, 72], [664, 36, 67, 58],
    ];
    const planes = mask.map(([z, w, nose, cheek]) => [
      face(-w * 0.86, z, 18), face(-w * 0.72, z, cheek), face(0, z, nose),
      face(w * 0.72, z, cheek), face(w * 0.86, z, 18),
    ]);
    for (let i = 1; i < planes.length; i++) for (let j = 0; j < 4; j++) {
      join([umber, bronze, bronze, umber][j], planes[i - 1].slice(j, j + 2), planes[i].slice(j, j + 2), false);
    }
    for (const s of [-1, 1]) {
      const half = (outline, peak, colors, back, underside) => {
        const mirror = ([u, z, r]) => [s * u, z, r];
        relief(outline.map(mirror), mirror(peak), colors, back && mirror(back), underside);
      };
      half([[24, 631, 71], [54, 613, 42], [65, 685, 53], [36, 653, 56]],
        [50, 649, 78], [bronze, gold, glint, gold], [46, 644, 24]);
      half([[45, 637, 75], [55, 638, 71], [61, 671, 63]], [52, 649, 80], [umber, iron]);
      half([[7, 610, 87], [26, 593, 82], [49, 615, 76], [33, 626, 82]],
        [26, 608, 94], [shadow]);
      half([[11, 605, 91], [26, 600, 91], [40, 615, 87], [24, 611, 94]],
        [24, 606, 98], [amber, gold, glint]);
      half([[24, 602, 94], [26, 606, 97], [24, 611, 95], [22, 606, 97]],
        [24, 606, 100], [shadow], [24, 606, 89], shadow);
      half([[6, 609, 92], [35, 620, 89], [53, 639, 59], [28, 638, 77], [0, 625, 86]],
        [22, 626, 103], [glint, gold, bronze, gold]);
      half([[23, 574, 78], [44, 570, 41], [57, 603, 62], [27, 590, 83]],
        [38, 585, 84], [bronze, gold, glint, gold]);
      half([[19, 569, 85], [34, 582, 80], [27, 534, 69]],
        [28, 561, 91], [silver, frost, silver], [24, 568, 57], steel);
    }
    relief([[-31, 578, 79], [0, 550, 73], [31, 578, 79], [0, 589, 90]],
      [0, 566, 85], [shadow]);
    relief([[-34, 580, 76], [0, 563, 88], [34, 580, 76], [0, 618, 93]],
      [0, 584, 112], [gold, glint, gold, bronze]);
    relief([[-17, 583, 101], [0, 569, 99], [17, 583, 101], [0, 590, 110]],
      [0, 582, 117], [shadow, iron, slate, iron]);
    relief([[0, 617, 93], [14, 640, 85], [0, 662, 77], [-14, 640, 85]],
      [0, 637, 101], [gold, glint, gold, bronze]);
  }

  for (const [[color, surface], positions] of batches) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.scale(0.001, 0.001, 0.001);
    geometry.computeVertexNormals();
    paint(geometry, color, surface);
  }
  return finish('狼牙棒 · 玄狼逐星');
}
