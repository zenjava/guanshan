import { BufferGeometry, Float32BufferAttribute } from 'three';

const { PI, sin, cos, pow } = Math;
const gold = 0xe5a650, light = 0xffda83, bronze = 0x945127, ink = 0x28353a;

export default function qiang({ paint, tube, finish }) {
  const band = (z, end, r, R, color, surface = 'metal') =>
    tube([0, 0, z], [0, 0, end], r, R, color, surface, 16);
  const polar = (a, r, z) => [r * cos(a), r * sin(a), z];
  const panels = new Map();
  function facet(color, a, b, c, surface = 'metal') {
    if (!panels.has(color)) panels.set(color, { surface, positions: [] });
    panels.get(color).positions.push(...a, ...b, ...c);
  }

  // Keep the whole grip area free of raised trim, including the forward hand.
  band(-0.412, 1.307, 0.0218, 0.0204, 0x773123, 'wood');
  band(-0.46, -0.449, 0.012, 0.026, gold, 'edge');
  band(-0.449, -0.408, 0.026, 0.024, ink);
  band(-0.443, -0.438, 0.0268, 0.0268, bronze);
  band(-0.415, -0.404, 0.025, 0.022, light, 'edge');
  for (const z of [-0.337, 0.857]) {
    band(z, z + 0.036, 0.0226, 0.0226, ink);
    for (const dz of [0, 0.009, 0.031])
      band(z + dz, z + dz + 0.005, 0.0232, 0.0232, dz ? gold : light, 'edge');
  }
  band(1.283, 1.323, 0.022, 0.037, 0x991322, 'soft');
  band(1.316, 1.327, 0.036, 0.04, bronze);
  band(1.327, 1.334, 0.04, 0.04, light, 'edge');
  band(1.334, 1.383, 0.034, 0.034, ink);
  band(1.382, 1.39, 0.037, 0.037, light, 'edge');
  band(1.39, 1.406, 0.037, 0.024, gold);

  // A ring of gilded lotus petals in relief, punctuated by smaller jade leaves.
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4;
    for (const s of [-1, 1]) {
      const bottom = polar(a, 0.035, 1.333);
      const outer = polar(a + s * 0.318, 0.035, 1.352);
      const fold = polar(a, 0.040, 1.356);
      const tip = polar(a, 0.035, 1.383);
      facet(s > 0 ? gold : bronze, bottom, outer, fold);
      facet(s > 0 ? light : gold, fold, outer, tip);
      const mid = a + PI / 8;
      facet(s > 0 ? 0x60bcad : 0x257567, polar(mid, 0.036, 1.358),
        polar(mid + s * 0.185, 0.0348, 1.378), polar(mid, 0.036, 1.382));
    }
  }

  // Four mirrored faces with a raised spine, narrow gilded channels and a cold silver rim.
  const blade = [
    [1.396, 0.017, 0.014], [1.424, 0.023, 0.016], [1.448, 0.043, 0.017],
    [1.476, 0.054, 0.017], [1.512, 0.056, 0.016], [1.56, 0.051, 0.015],
    [1.618, 0.041, 0.013], [1.692, 0.023, 0.009], [1.754, 0.007, 0.003],
  ];
  const cuts = [[0, 1], [0.095, 0.8], [0.15, 0.67], [0.24, 0.58], [0.76, 0.34], [1, 0]];
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    const colors = [0xcddfe6, gold, 0x536975, y > 0 ? 0xadc3cc : 0x8ca6b4, 0xf0f7ff];
    const rows = blade.map(([z, w, h]) => cuts.map(([u, v]) => [x * h * v, y * w * u, z]));
    for (let j = 0; j < colors.length; j++) {
      const a = x * y > 0 ? j : j + 1, b = 2 * j + 1 - a;
      const surface = j === 0 || j === 4 ? 'edge' : 'metal';
      for (let i = 1; i < rows.length; i++) {
        const p = rows[i - 1], q = rows[i];
        facet(colors[j], p[a], p[b], q[b], surface);
        facet(colors[j], p[a], q[b], q[a], surface);
      }
      const last = rows[rows.length - 1];
      facet(colors[j], last[a], last[b], [0, 0, 1.78], surface);
    }
  }

  // Staggered silk folds and finer flyaway threads follow a shared, drooping sweep.
  const silk = [0x8c0c21, 0xb50b20, 0xd41621, 0xe92523, 0xf63524, 0xff5a36];
  for (let i = 0; i < 108; i++) {
    const fine = i >= 44;
    const phase = i * 2.399963;
    const layer = 0.5 + 0.5 * sin(3.79 * i);
    const length = 0.27 + 0.09 * layer + 0.054 * cos(i * 1.73) + (fine ? 0.03 : 0);
    const color = silk[Math.floor(layer * 3) + i % 3];
    let prev;
    for (let j = 0; j <= 11; j++) {
      const t = j / 11;
      const a = phase + 0.56 * t + 0.22 * sin(phase * 3 + t * 6) * t;
      const radius = 0.032 + (0.025 + 0.046 * layer) * sin(PI * pow(t, 0.78) * 0.86)
        + 0.014 * t * sin(phase + 10 * t);
      const w = (fine ? 0.0011 : 0.012) * (1 - 0.94 * t * t);
      const z = 1.321 - length * t;
      const strand = (side) => {
        const [px, py] = polar(a, radius + (side === 0 ? w * 0.31 : 0), z);
        return [px - side * w * sin(a) + 0.026 * sin(5 * t) * t,
          py + side * w * cos(a) - 0.088 * t * t, z];
      };
      const row = fine ? [strand(-1), strand(1)] : [strand(-1), strand(0), strand(1)];
      if (prev) for (let k = 1; k < row.length; k++) {
        facet(color, prev[k - 1], row[k - 1], row[k], 'soft');
        facet(color, prev[k - 1], row[k], prev[k], 'soft');
      }
      prev = row;
    }
  }
  for (const [color, { surface, positions }] of panels) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    paint(geometry, color, surface);
  }
  return finish('红缨枪 · 丹霞照雪');
}
