import { BufferGeometry, Float32BufferAttribute } from 'three';

// 暮山归鸟 · side artwork in millimetres, [z, y, distance from the midplane].
// Keep both sides in the existing material batches, with mirrored winding.
export default function detail({ paint }) {
  const brass = [0xb27e42, 'edge'], gold = [0xe4b96e, 'edge'];
  const bronze = [0x714524, 'metal'], jade = [0x276057, 'metal'];
  const iron = [0x292d30, 'metal'], pewter = [0x858783, 'edge'];
  const thread = [0xc39661, 'soft'], seam = [0x493127, 'soft'];
  const heart = [0x734325, 'wood'], sap = [0xb77c49, 'wood'];
  const batches = new Map();
  function tri(ink, a, b, c) {
    if (!batches.has(ink)) batches.set(ink, []);
    const vertices = batches.get(ink);
    if ((b[1] - a[1]) * (c[0] - a[0]) < (c[1] - a[1]) * (b[0] - a[0])) [b, c] = [c, b];
    for (const p of [a, b, c]) vertices.push(p[2] / 1000, p[1] / 1000, p[0] / 1000);
    for (const p of [a, c, b]) vertices.push(-p[2] / 1000, p[1] / 1000, p[0] / 1000);
  }
  function quad(ink, a, b, c, d) {
    tri(ink, a, b, c);
    tri(ink, a, c, d);
  }

  // Width can taper per point. A raised spine catches grazing light.
  function stroke(ink, path, x, width, rise = 0) {
    let prev;
    const loop = path[0] === path[path.length - 1];
    path.forEach(([z, y, w = width], i) => {
      const a = path[i - 1] || path[loop ? path.length - 2 : i];
      const b = path[i + 1] || path[loop ? 1 : i];
      const dz = b[0] - a[0], dy = b[1] - a[1];
      const k = w / (2 * Math.hypot(dz, dy));
      const cur = [[z - dy * k, y + dz * k, x], [z, y, x + rise], [z + dy * k, y - dz * k, x]];
      if (prev) {
        const mid = rise ? 1 : 2;
        quad(ink, prev[0], cur[0], cur[mid], prev[mid]);
        if (rise) quad(ink, prev[1], cur[1], cur[2], prev[2]);
      }
      prev = cur;
    });
  }
  function cabochon(z, y, x, r, rim, core, n) {
    const point = (i, radius, lift) => {
      const angle = (i * Math.PI * 2) / n;
      return [z + radius * Math.cos(angle), y + radius * Math.sin(angle), x + lift];
    };
    for (let i = 0; i < n; i++) {
      const a = point(i, r * 0.78, 0.45), b = point(i + 1, r * 0.78, 0.45);
      quad(rim, point(i, r, 0), point(i + 1, r, 0), b, a);
      tri(core, a, b, [z, y, x + 1.1]);
    }
  }

  // Walnut marquetry, a sun partially hidden by two overlapping ridgelines.
  const frame = [[-296, 120], [-273, 127], [-150, 82], [-138, 67], [-236, 58], [-287, 46]];
  stroke(brass, [...frame, frame[0]], 31.72, 1.55, 0.46);
  cabochon(-249, 101, 31.7, 11.2, brass, gold, 18);
  const far = [[-282, 77], [-273, 82], [-267, 88], [-261, 85], [-248, 96], [-238, 90],
    [-228, 99], [-217, 91], [-211, 93], [-203, 85], [-196, 87], [-189, 81], [-174, 75]];
  const near = [[-282, 75], [-270, 77], [-262, 81], [-253, 77], [-246, 79], [-236, 84],
    [-229, 80], [-215, 85], [-206, 82], [-202, 78], [-194, 81], [-186, 77], [-174, 74]];
  for (const [path, ink, x] of [[far, sap, 33], [near, heart, 33.32]]) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      quad(ink, [...a, x], [...b, x], [b[0], 73, x], [a[0], 73, x]);
    }
    stroke(ink === sap ? gold : brass, path, x + 0.16, 1.2);
  }
  for (const [z, y, size] of [[-282, 111, 5], [-270, 105, 3.8]]) {
    stroke(gold, [[z - size, y + 2, 0.28], [z, y - 1, 1.7], [z + size, y + 3, 0.28]], 31.86);
  }
  stroke(brass, [[-281, 69, 0.3], [-254, 69, 1.6], [-205, 69, 0.3]], 31.87);
  stroke(gold, [[-261, 65, 0.3], [-247, 65, 1.3], [-231, 65, 0.3]], 31.87);

  // Waxed leather and individually tilted saddle stitches.
  stroke(seam, [[-327, 139], [-324, -16]], 30.72, 4.8, 0.32);
  stroke(seam, [[-319, 139], [-316, -16]], 30.72, 1.8, 0.4);
  for (let i = 0; i < 13; i++) {
    const z = -324.25 - i * 0.23, y = -9 + i * 11.6;
    stroke(thread, [[z + 0.83, y - 3.9], [z, y], [z - 0.83, y + 3.9]], 31.15, 1.35, 0.54);
  }

  // Long growth lines split around a knot and taper into the surrounding wood.
  for (let i = -3; i <= 3; i++) {
    const path = [];
    for (let j = 0; j <= 14; j++) {
      const t = j / 14, z = 194 + t * 212;
      const bend = Math.exp(-(((z - 316) / 29) ** 2));
      const y = 49 + i * 5.1 + 6 * t + 1.55 * Math.sin(10 * t + i * 0.42)
        + (i < 0 ? -1 : 1) * (9.5 - 2 * Math.abs(i)) * bend;
      path.push([z, y, 0.18 + (1.2 + 0.4 * Math.sin(j + i)) * Math.sin(Math.PI * t)]);
    }
    stroke(i % 2 ? heart : sap, path, 32.74);
  }
  for (const scale of [1, 0.55]) {
    const knot = Array.from({ length: 16 }, (_, i) => {
      const a = Math.PI * i / 8;
      return [316 + 17 * scale * Math.cos(a), 52.5 + scale * (4.5 * Math.sin(a) + Math.cos(a))];
    });
    stroke(heart, [...knot, knot[0]], 32.82, 1.12);
  }
  stroke(sap, [[187, 29], [261, 18], [426, 39]], 32.73, 1.65, 0.38);

  // Enamel badge, warm pin reflections, short asymmetric wear on the dark trim.
  cabochon(44, 84, 31.24, 14, brass, jade, 16);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    quad(gold, [44, 84, 32.72], [44 + 2 * c - 2 * s, 84 + 2 * s + 2 * c, 32.48],
      [44 + 8 * c, 84 + 8 * s, 32.23], [44 + 2 * c + 2 * s, 84 + 2 * s - 2 * c, 32.48]);
  }
  for (const z of [-303, -160, -21, 176]) {
    cabochon(z, 61, 33.15, 3.4, gold, bronze, 8);
  }
  for (let i = 0; i < 5; i++) {
    const z = 238 + i * 34;
    stroke(pewter, [[z - 10, 88, 0.3], [z - 10, 93, 1.2], [z + 7 - i, 93, 0.28]], 34.65);
    stroke(iron, [[z - 10, 79], [z + 10, 79]], 34.65, 1.5);
  }
  for (let i = 0; i < 10; i++) {
    const z = 95 + i * 19;
    stroke(pewter, [[z - 5.5, 146.7, 1.05], [z + 2 + i % 4, 146.7, 0.28]], 24.63, 1, 0.19);
  }
  stroke(pewter, [[68, 113, 0.24], [104, 113, 1.24], [165, 113, 0.32]], 33.68);
  for (const [z, y] of [[72, 103], [77, 101], [98, 105], [122, 100], [125, 102]]) {
    tri(iron, [z, y, 35.12], [z + 1.3, y, 35.12], [z + 4.5, y - 4, 35.12]);
  }
  for (const [[tint, surface], vertices] of batches) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    paint(geometry, tint, surface);
  }
}
