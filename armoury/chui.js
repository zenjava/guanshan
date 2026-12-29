import { BufferGeometry, Float32BufferAttribute, LatheGeometry, SphereGeometry, Vector2 } from 'three';

export default function chui(kit) {
  const { paint, finish } = kit;
  const { PI, cos, sin } = Math;
  const bronze = 0x965125, gold = 0xeaaa42, glint = 0xffdc85;
  const ink = 0x203332, jade = 0x39ad87, pine = 0x12594e;
  const point = (x, y, z) => [x / 1000, y / 1000, z / 1000];

  // Share normals within each curved panel, keeping the chased borders sharp.
  const panels = new Map();
  function panel(rows, columns, at, color, surface = 'metal') {
    const key = surface + color;
    if (!panels.has(key)) panels.set(key, { color, surface, positions: [], indices: [] });
    const { positions, indices } = panels.get(key);
    const n = columns.length;
    for (let j = 0; j < rows.length; j++) for (let k = 0; k < n; k++) {
      const i = positions.length / 3;
      positions.push(...at(rows[j], columns[k]));
      if (j && k) indices.push(i - n - 1, i - n, i - 1, i - 1, i - n, i);
    }
  }
  function turning(path, color, surface = 'metal', segments = 16) {
    const rows = path.map(([z, r]) => new Vector2(r / 1000, z / 1000));
    paint(new LatheGeometry(rows, segments).rotateX(PI / 2), color, surface);
  }

  // Eight elliptical arcs meet along deep meridian grooves. The last two
  // stations roll the shoulders nearly flat where they enter the end caps.
  const center = 632;
  const outline = [
    [0, 1], [28, 0.986], [55, 0.936], [83, 0.85], [106, 0.737],
    [124, 0.601], [137, 0.46], [144, 0.316], [145, 0.195],
  ];
  const rows = Array.from({ length: 17 }, (_, i) => i - 8);
  const width = 112 * Math.tan(PI / 8);
  for (let lobe = 0; lobe < 8; lobe++) {
    const a = lobe * PI / 4, c = cos(a), s = sin(a);
    function shell(station, u, relief = 0) {
      const [dz, scale] = outline[Math.abs(station)];
      const x = scale * (112 + 40 * cos(u * PI / 2) + relief);
      const y = scale * width * sin(u * PI / 2);
      return point(c * x - s * y, s * x + c * y, center + Math.sign(station) * dz * (1 + relief / 145));
    }
    panel(rows, [-1, -0.91], shell, bronze);
    panel(rows, [-0.91, -0.75], shell, 0xc47a2a);
    panel(rows, [-0.75, -0.5625, -0.375, -0.1875, 0, 0.1875, 0.375, 0.5625, 0.75], shell, gold);
    panel(rows, [0.75, 0.91], shell, 0xc47a2a);
    panel(rows, [0.91, 1], shell, bronze);

    // Each jade leaf follows its own lobe. The rim sinks into the shell
    // and the central fold rises toward the foot of the leaf.
    const leaf = [
      [1, 0.016, 0.14], [2, 0.16, 0.65], [3, 0.32, 0.86], [4, 0.27, 0.9],
      [5, 0.49, 1], [6, 0.62, 1], [7, 0.49, 0.2],
    ];
    for (const end of [-1, 1]) {
      const inset = ([i, w, h], [u, lift]) => shell(i * end, end * u * w, lift * h);
      for (const side of [-1, 1]) {
        const cuts = [[0, 8], [0.55 * side, 4], [0.8 * side, 4.5], [side, -0.8]];
        const band = (i, color, material) =>
          panel(leaf, side > 0 ? [cuts[i], cuts[i + 1]] : [cuts[i + 1], cuts[i]], inset, color, material);
        band(0, side > 0 ? jade : pine, 'glass');
        band(1, glint, 'edge');
        band(2, ink);
      }
    }
  }

  for (const end of [-1, 1]) {
    const cap = (path, color, surface) => turning(
      (end > 0 ? path : path.reverse()).map(([dz, r]) => [center + end * dz, r]), color, surface, 24);
    cap([[131, 34], [135, 49], [138, 54], [144, 54], [150, 47], [155, 36]], bronze);
    cap([[137, 52], [138, 55], [142, 55], [144, 53]], glint, 'edge');
  }
  turning([[784, 39], [790, 37], [797, 26], [801, 23]], gold);
  paint(new SphereGeometry(1, 16, 8).scale(...point(26, 26, 23)).translate(0, 0, 0.807), jade, 'glass');
  turning([[382, 18], [391, 23], [410, 24], [423, 28], [453, 29], [477, 39], [483, 42]], ink);
  turning([[420, 26], [428, 31], [448, 31], [455, 29]], jade, 'glass');
  turning([[389, 21], [392, 25], [400, 25], [404, 23]], gold, 'edge');
  turning([[453, 29], [456, 33], [459, 33], [462, 32]], gold, 'edge');

  // Two silk ribbons alternate over and under at the crossings.
  turning([[-113, 17], [94, 17], [145, 19], [321, 16.5], [426, 21]], 0x80291e, 'wood');
  const turns = Array.from({ length: 65 }, (_, i) => i / 64);
  for (const hand of [-1, 1]) {
    function ribbon(t, k) {
      const a = hand * 8 * PI * t, r = 18.65 + hand * 0.8 * cos(a) + (k === 0 ? 0.95 : 0);
      return point(r * cos(a), r * sin(a), -95 + 193 * t - hand * k * 7);
    }
    panel(turns, [-1, 0], ribbon, hand > 0 ? 0x36605b : 0x234642, 'soft');
    panel(turns, [0, 1], ribbon, hand > 0 ? 0x214340 : 0x142d30, 'soft');
  }
  for (const z of [-119, 95]) {
    turning([[z, 17], [z + 4, 23], [z + 24, 23], [z + 28, 17]], ink);
    turning([[z + 7, 23], [z + 14, 25], [z + 21, 23]], glint, 'edge');
  }
  turning([[-146, 20], [-141, 25], [-135, 27], [-127, 27], [-119, 23], [-111, 19]], bronze);
  turning([[-136, 26], [-133, 28], [-130, 27]], glint, 'edge');
  paint(new SphereGeometry(1, 12, 6).scale(...point(24, 24, 22)).translate(0, 0, -0.138), jade, 'glass');

  for (const { color, surface, positions, indices } of panels.values()) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    paint(geometry, color, surface);
  }
  return finish('金瓜锤 · 八瓣含翠');
}
