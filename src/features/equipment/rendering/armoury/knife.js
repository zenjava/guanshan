import { BufferGeometry, Color, Float32BufferAttribute, SplineCurve, Vector2 } from 'three';

const { PI, sin, cos } = Math;
const tau = 2 * PI;
const bronze = 0x91512a, gold = 0xdca353, glint = 0xffdb8a, patina = 0x5c402c;

// Local +Z follows the old hand socket. All ornament is baked into the same
// four material batches as the grip, cast fittings, steel and cloth.
export default function fieldKnife(kit) {
  const { paint, tube, wire, finish } = kit;

  function panel(n, m, sample, surface, loop = false, reverse = false) {
    const columns = loop ? n : n + 1;
    const pos = [], tint = [], index = [];
    const color = new Color();
    for (let j = 0; j <= m; j++) {
      for (let i = 0; i < columns; i++) {
        const [x, y, z, pigment] = sample(i / n, j / m, j);
        pos.push(x, y, z);
        color.set(pigment).toArray(tint, tint.length);
        if (j === m || i === n) continue;
        const a = j * columns + i, b = j * columns + ((i + 1) % columns);
        const c = a + columns, d = b + columns;
        if (reverse) index.push(a, c, b, b, c, d);
        else index.push(a, b, c, b, d, c);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    const flat = g.toNonIndexed();
    g.dispose();
    // paint queues non-indexed geometry until finish. Multiply the shared
    // grain by the local pigment before the batches are merged.
    paint(flat, 0xffffff, surface);
    const rgb = flat.attributes.color.array;
    for (let i = 0; i < index.length; i++) {
      const k = index[i] * 3;
      rgb[3 * i] *= tint[k];
      rgb[3 * i + 1] *= tint[k + 1];
      rgb[3 * i + 2] *= tint[k + 2];
    }
  }

  // Each row runs along the curved blade. The pale, uneven temper line
  // changes the bevel itself so it catches a moving light at grazing angles.
  const rows = [
    // height, relief, steel tint, temper ripple
    [0, 0, 0xe6f4f4, 0],
    [0.025, 0.21, 0xfff9e6, 0],
    [0.16, 0.77, 0xa3b7ba, 0.3],
    [0.205, 0.93, 0xdde9e4, 1],
    [0.228, 0.97, 0xf1f3dd, 1],
    [0.247, 1, 0x758e94, 1],
    [0.284, 1, 0x415962, 0.8],
    [0.365, 1, 0x6e878c, 0.4],
    [0.555, 1, 0x64787d, 0],
    [0.825, 1, 0x364952, 0],
    [0.909, 1, 0x293942, 0],
    [0.969, 0.86, 0x93abae, 0],
    [1, 0, 0xd9e7df, 0],
  ];
  function blade(t, v, side, radius, lift = 0) {
    const low = -0.019 - 0.012 * t + 0.01 * t ** 2 + 0.035 * t ** 6;
    const high = 0.017 + 0.008 * t - 0.011 * t ** 2;
    const width = 0.00342 * (1 - 0.085 * t) * Math.min(1, (1 - t) * 5);
    return [side * (width * radius + lift), low + (high - low) * v, 0.069 + 0.211 * t];
  }
  for (const side of [-1, 1]) {
    panel(32, rows.length - 1, (t, _, j) => {
      const [v, radius, pigment, amount] = rows[j];
      const wave = 0.022 * sin(39 * t + 1.4 * sin(12 * t)) + 0.009 * sin(79 * t);
      const grain = 1 + 0.07 * sin(55 * t + 2.4 * j) + 0.04 * cos(103 * t - j);
      return [...blade(t, v + wave * amount, side, radius), new Color(pigment).multiplyScalar(grain)];
    }, 'metal', false, side > 0);

    // Tapered gilt strokes. Build the spline in face proportions to keep
    // the width of each line consistent through the small cloud curls.
    function scroll(points, segments, width) {
      const path = new SplineCurve(points.map(([t, v]) => new Vector2(t * 0.211, v * 0.039)));
      panel(segments, 2, (u, v, j) => {
        const p = path.getPoint(u), tangent = path.getTangent(u);
        const swell = Math.pow(sin(PI * u), 0.55);
        const offset = (v - 0.5) * width * (0.08 + 0.92 * swell);
        const t = (p.x - tangent.y * offset) / 0.211;
        const h = (p.y + tangent.x * offset) / 0.039;
        return [...blade(t, h, side, 1, j === 1 ? 0.00038 : 0.00011), [bronze, glint, gold][j]];
      }, 'edge', false, side > 0);
    }
    scroll([
      [0.047, 0.48], [0.102, 0.438], [0.149, 0.54], [0.149, 0.691],
      [0.126, 0.762], [0.103, 0.678], [0.116, 0.596], [0.133, 0.637],
    ], 26, 0.00245);
    scroll([
      [0.151, 0.616], [0.184, 0.737], [0.203, 0.65], [0.193, 0.572],
      [0.168, 0.487], [0.246, 0.529], [0.319, 0.696], [0.454, 0.732],
    ], 24, 0.00192);
    scroll([
      [0.225, 0.628], [0.236, 0.724], [0.268, 0.746],
      [0.309, 0.777], [0.489, 0.801], [0.755, 0.793],
    ], 18, 0.00126);
  }

  // Rounded elliptical sections. The final two entries allow a displaced
  // centre and swept ends on the cast guard.
  function lathe(sections, surface = 'edge', n = 16) {
    panel(n, sections.length - 1, (u, _, j) => {
      const [z, rx, ry, pigment, cy = 0, sweep = 0] = sections[j];
      const a = tau * u;
      return [rx * cos(a), cy + ry * sin(a), z + sweep * sin(a) ** 3, pigment];
    }, surface, true);
  }
  lathe([
    [-0.096, 0.0137, 0.014, 0x4f2116],
    [-0.085, 0.0143, 0.015, 0x8c4423],
    [-0.068, 0.0144, 0.0153, 0xb66636],
    [-0.052, 0.0132, 0.014, 0x542417],
    [-0.017, 0.0132, 0.014, 0x7f3d23],
    [0.019, 0.0132, 0.014, 0x5c2718],
    [0.036, 0.0144, 0.015, 0xb56130],
    [0.053, 0.0146, 0.0157, 0x823919],
    [0.063, 0.014, 0.015, 0x442317],
  ], 'wood');
  for (const z of [-0.068, 0.036]) {
    tube([-0.0147, 0, z], [0.0147, 0, z], 0.0042, 0.0042, patina, 'metal', 12);
    tube([-0.0151, 0, z], [0.0151, 0, z], 0.00338, 0.00338, gold, 'edge', 12);
    tube([-0.0153, 0, z], [0.0153, 0, z], 0.00138, 0.00138, 0x275649, 'metal', 8);
  }

  // Opposite windings alternate which strand rides on top at every crossing.
  for (const dir of [-1, 1]) {
    const tones = dir > 0 ? [0x5a2e19, 0xc58b49, 0xa8753b, 0x482313] : [0x432317, 0x8e5228, 0xb57539, 0x4f2413];
    panel(7 * 16, 3, (u, v, j) => {
      const a = tau * u * 7;
      const h = 0.00048 + 0.00073 * (1 + dir * cos(a)) + 0.00045 * sin(PI * v);
      return [(0.0132 + h) * cos(a), (0.014 + h) * sin(dir * a),
        -0.0505 + 0.069 * u + (v - 0.5) * 0.0043, tones[j]];
    }, 'soft');
  }
  for (const z of [-0.0505, 0.0185]) {
    lathe([
      [z - 0.003, 0.013, 0.0138, patina],
      [z - 0.0023, 0.0159, 0.0166, glint],
      [z + 0.0023, 0.0159, 0.0166, bronze],
      [z + 0.003, 0.013, 0.0138, patina],
    ]);
  }
  lathe([
    [0.053, 0.0142, 0.0148, patina],
    [0.054, 0.0164, 0.0172, gold],
    [0.056, 0.0161, 0.017, glint],
    [0.057, 0.0155, 0.0168, patina],
    [0.06, 0.0164, 0.019, bronze],
    [0.062, 0.0174, 0.0295, gold, -0.002, 0.002],
    [0.064, 0.0177, 0.0315, glint, -0.002, 0.002],
    [0.068, 0.0177, 0.0315, bronze, -0.002, 0.002],
    [0.071, 0.0164, 0.03, gold, -0.002, 0.002],
    [0.073, 0.009, 0.023, patina, -0.001],
    [0.074, 0.001, 0.013, bronze],
  ]);
  lathe([
    [-0.102, 0, 0, bronze],
    [-0.102, 0.012, 0.0125, patina],
    [-0.1, 0.0155, 0.016, glint],
    [-0.096, 0.016, 0.0165, bronze],
    [-0.093, 0.0152, 0.0157, patina],
    [-0.091, 0.016, 0.0166, gold],
    [-0.088, 0.014, 0.0145, glint],
  ]);

  wire([
    [-0.006, 0.003, -0.101], [-0.01, 0.001, -0.113], [-0.008, -0.005, -0.124],
    [0, -0.009, -0.132], [0.008, -0.006, -0.122], [0.009, -0.003, -0.111],
    [0.006, -0.002, -0.101],
  ], 0.00165, 0x942719, 'soft', 6);
  lathe([
    [-0.144, 0.0048, 0.0048, bronze, -0.011],
    [-0.142, 0.0051, 0.0051, glint, -0.011],
    [-0.14, 0.0032, 0.0032, gold, -0.01],
    [-0.139, 0.004, 0.004, 0x174f43, -0.01],
    [-0.136, 0.0058, 0.0058, 0x46866a, -0.0095],
    [-0.133, 0.0055, 0.0055, 0x77b692, -0.009],
    [-0.13, 0.0036, 0.0036, 0x245347, -0.008],
    [-0.129, 0.0034, 0.0034, gold, -0.008],
  ], 'edge', 12);
  const silk = [0xa52314, 0xda4622, 0x8f2019, 0xf16b30, 0xb8321c];
  for (let i = 0; i < 10; i++) {
    const angle = i * tau / 10;
    panel(5, 5, (u, v) => {
      const a = angle + v * 0.5;
      const spread = 0.00235 + 0.005 * v ** 1.5;
      const radius = 0.0015 - 0.00113 * v ** 4;
      return [spread * cos(a) + 0.002 * sin(PI * v) + radius * cos(tau * u),
        spread * sin(a) - 0.011 - 0.008 * v + radius * sin(tau * u),
        -0.1425 - (0.022 + 0.0025 * sin(3 * a + 0.3)) * v, silk[i % silk.length]];
    }, 'soft', true, true);
  }
  return finish('山刀 · 观山云纹');
}
