import { BufferGeometry, Float32BufferAttribute, SphereGeometry } from 'three';

// Millimetres from the palm. The side grip starts beyond the front ferrule.
export default function guai(kit) {
  const { paint, profile, finish } = kit;
  const { cos, sin, PI } = Math;
  const brass = 0xa3612d, gold = 0xe7ae50, light = 0xffdf93, bronze = 0x693c27;
  const lacquer = 0x193837, enamel = 0x11605b, jade = 0x89e6bd, mint = 0xc6f7da;
  const silk = 0x521d25, pair = [-1, 1];
  const panels = new Map();
  function triangle(a, b, c, color, surface = 'metal') {
    const key = surface + color;
    if (!panels.has(key)) panels.set(key, { color, surface, positions: [] });
    panels.get(key).positions.push(...a, ...b, ...c);
  }
  function strip(rows, color, surface) {
    for (let i = 1; i < rows.length; i++) {
      const [a, b] = rows[i - 1], [c, d] = rows[i];
      if (a !== b) triangle(a, b, c, color, surface);
      if (c !== d) triangle(b, d, c, color, surface);
    }
  }
  const axial = (x, y, z) => [x, y, z];
  const branch = (x, y, z) => [x, z, 150 - y];
  const polar = (angle, r, z, mount) => mount(r * cos(angle), r * sin(angle), z);

  // Each station gives the material of the span ahead. Shared rings keep
  // the bronze steps, jade insets and polished lips free of internal caps.
  function turn(stations, mount = axial, sides = 16) {
    const rings = stations.map(([z, r]) => {
      const center = mount(0, 0, z);
      return Array.from({ length: sides }, (_, i) => r ? polar(2 * PI * i / sides, r, z, mount) : center);
    });
    for (let i = 1; i < rings.length; i++) {
      const [, , color, surface] = stations[i - 1];
      const a = rings[i - 1], b = rings[i];
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        if (a[j] !== a[k]) triangle(a[j], a[k], b[j], color, surface);
        if (b[j] !== b[k]) triangle(b[j], a[k], b[k], color, surface);
      }
    }
  }
  turn([
    [-220, 0, mint, 'glass'], [-218, 12, jade, 'glass'], [-212, 19, light, 'edge'],
    [-209, 24, gold], [-201, 28, brass], [-191, 28, bronze], [-187, 24, light, 'edge'],
    [-183, 24, lacquer, 'wood'], [-113, 19, gold], [-109, 22, enamel, 'glass'],
    [-99, 22, light, 'edge'], [-95, 18, silk, 'soft'], [83, 18, light, 'edge'],
    [88, 23, enamel, 'glass'], [98, 23, gold], [103, 21, lacquer, 'wood'],
    [118, 21, brass], [124, 27, light, 'edge'], [129, 27, bronze],
    [133, 25, enamel], [167, 25, bronze], [171, 27, light, 'edge'],
    [176, 27, brass], [182, 21, lacquer, 'wood'], [463, 21, gold],
    [468, 24, enamel, 'glass'], [480, 24, light, 'edge'], [484, 24, bronze],
    [490, 21, brass], [502, 19, gold], [517, 21, light, 'edge'],
    [522, 25, bronze], [540, 16, bronze], [540, 0],
  ]);
  turn([
    [3, 24, brass], [32, 24, light, 'edge'], [36, 21, lacquer, 'wood'],
    [67, 19, gold], [72, 21, bronze], [77, 21, light, 'edge'],
    [81, 16, silk, 'soft'], [181, 16, gold], [185, 20, bronze],
    [191, 20, gold], [199, 27, light, 'edge'], [204, 27, brass],
    [211, 22, gold], [212, 17, jade, 'glass'], [219, 10, mint, 'glass'], [221, 0],
  ], branch);

  // A folded red silk ribbon winds under the collars at both ends.
  function bind(mount, start, end, radius, turns) {
    const rows = Array.from({ length: turns * 16 + 1 }, (_, i) => {
      const z = start + (end - start) * i / (16 * turns);
      return [[-7, -0.5], [-4.5, 1.6], [4.5, 2], [7, -0.5]].map(([dz, dr]) =>
        polar(i * PI / 8, radius + dr, z + dz, mount));
    });
    [0x83252a, 0xad3931, 0xe08f56].forEach((color, i) =>
      strip(rows.map(row => [row[i], row[i + 1]]), color, 'soft'));
  }
  bind(axial, -97, 85, 18, 12);
  bind(branch, 79, 183, 16, 7);

  // Gold willow leaves inlaid along the shaft. Each half folds up to a
  // raised midrib, with the tips disappearing into the lacquer.
  for (let i = 0; i < 8; i++) {
    const angle = i * PI / 4;
    for (const end of pair) {
      const z = end < 0 ? 463 : 182;
      const leaf = [[0, 0.02, 0], [20, 0.29, 0.09], [49, 0.22, 0.21],
        [89, 0.11, 0.27], [i % 2 ? 109 : 132, 0.008, 0.22]];
      for (const side of pair) {
        strip(leaf.map(([d, width, bend]) => {
          const a = angle + end * bend, h = z + end * d;
          return [polar(a + side * width, 21.1, h, axial), polar(a, 21.6 + 8 * width, h, axial)];
        }), side === end ? gold : 0x4eac91, 'metal');
      }
    }
  }

  const plate = (points, width, bevel, color, surface = 'metal') =>
    profile(points.map(([z, y]) => [z / 1000, y / 1000]), width / 1000, color, surface, bevel / 1000);
  function stone(x, y, z, rx, ry, rz, color) {
    const g = new SphereGeometry(1, 12, 7);
    g.scale(rx, ry, rz).translate(x, y, z).scale(0.001, 0.001, 0.001);
    paint(g, color, 'glass');
  }
  // A pierced spandrel between the side grip and shaft.
  const brace = [[161, 71], [163, 49], [177, 52], [196, 49], [217, 39], [230, 20],
    [250, 12], [270, 17], [263, 28], [241, 35], [219, 57], [194, 67]];
  plate(brace, 19, 2, gold);
  plate([[165, 63], [171, 55], [196, 54], [217, 44], [234, 23], [255, 21],
    [237, 32], [217, 53], [193, 63]], 24, 0.6, enamel);

  // The crown and two curled ears form one continuous, bevelled cloud.
  // The top of the bevel meets the contact point at z = 690.
  const half = [[524, 0], [529, 22], [544, 39], [550, 59], [560, 76], [575, 87],
    [594, 90], [609, 86], [622, 75], [628, 60], [626, 45], [646, 47],
    [664, 40], [676, 29], [683, 15], [685.92, 0]];
  const cloud = [...half, ...half.slice(1, -1).reverse().map(([z, y]) => [z, -y])];
  plate(cloud, 34, 4, gold);
  plate(cloud.map(([z, y]) => [604 + (z - 604) * 0.91, y * 0.91]), 42, 1, lacquer);
  plate(cloud.map(([z, y]) => [604 + (z - 604) * 0.85, y * 0.85]), 45, 0, enamel);

  // Tapered ridges follow the local normal of the scroll on each face.
  function relief(path, face, sign, base) {
    const rows = path.map(([z, y, w], i) => {
      const p = path[Math.max(0, i - 1)], q = path[Math.min(path.length - 1, i + 1)];
      const dz = q[0] - p[0], dy = q[1] - p[1], scale = w / Math.hypot(dz, dy);
      return [-1, 0, 1].map(k => [face * (base + (k ? -0.9 : 0.5 + 0.8 * w)),
        sign * (y + k * dz * scale), z - k * dy * scale]);
    });
    strip(rows.map(([a, b]) => [a, b]), light, 'edge');
    strip(rows.map(([, b, c]) => [b, c]), brass);
  }
  const curl = [[551, 13, 0.4], [566, 23, 3], [586, 29, 5], [601, 36, 5],
    [612, 48, 4.5], [613, 60, 4], [605, 71, 4], [591, 75, 3.7], [579, 72, 3.5],
    [570, 63, 3], [570, 52, 2.8], [576, 44, 2.6], [585, 42, 2.3], [594, 46, 1.9],
    [597, 53, 1.4], [594, 60, 0.4]];
  for (const face of pair) {
    const bezel = (x, y, h) => [face * h, y, 611 - face * x * 1.64];
    turn([[22, 25, bronze], [24, 27, gold], [27, 25, light, 'edge'],
      [28, 22, brass], [25, 20]], bezel, 20);
    stone(face * 24, 0, 611, 13, 21.6, 35.5, jade);
    for (const sign of pair) {
      relief(curl, face, sign, 22.5);
      relief([[618, 32, 0.4], [641, 34, 3], [655, 29, 3.6], [665, 19, 3],
        [671, 5, 0.4]], face, sign, 22.5);
      stone(face * 22, sign * 56, 584, 5, 7, 7, mint);
    }
    relief([[168, 59, 0.4], [191, 59, 2.5], [216, 49, 2], [239, 25, 0.3]], face, 1, 12.6);
    const joint = (x, y, h) => [face * h, y, 150 - face * x];
    turn([[16, 18, brass], [25, 18, light, 'edge'], [28, 15, gold], [28, 11]], joint, 12);
    stone(face * 26, 0, 150, 7, 12, 12, jade);
  }
  for (const { positions, color, surface } of panels.values()) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(positions, 3));
    g.scale(0.001, 0.001, 0.001);
    g.computeVertexNormals();
    paint(g, color, surface);
  }
  return finish('如意拐 · 碧玉拂柳');
}
