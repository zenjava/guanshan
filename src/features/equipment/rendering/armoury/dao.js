import * as T from 'three';

// 柳影。刀身、纹线和叶脉沿同一组纵截面采样，近看时纹线跟着刀腹弯曲。
export default function dao(kit) {
  const { paint, wire, finish } = kit;
  const { sin, cos, PI } = Math;
  const tau = 2 * PI;
  const gilt = 0xe4b566, light = 0xffdb8b, bronze = 0x956030;
  const enamel = 0x16403e, jade = 0x45a98e, silk = 0x992d2a;

  // Closed sections share seam vertices. Hard creases are separate strips.
  function strip(n, m, color, surface, point, closed = false) {
    const pos = [], faces = [];
    for (let i = 0; i < (closed ? n : n + 1); i++) {
      for (let j = 0; j <= m; j++) {
        pos.push(...point(i / n, j / m));
        if (i < n && j < m) {
          const a = i * (m + 1) + j;
          const b = closed && i === n - 1 ? j : a + m + 1;
          faces.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    paint(g, color, surface);
  }

  // Cross-section coordinate, half-thickness, tint on the next facet.
  const section = [
    [-1, 0, 0xf4f8f6], [-0.92, 0.0011, 0xd5e2e5],
    [-0.57, 0.0037, 0xaec2ca], [-0.28, 0.0045, 0xa0b6c2],
    [0.36, 0.0053, 0xd0dce0], [0.44, 0.0055, 0x758e9e],
    [0.57, 0.0044, 0x50697a], [0.69, 0.00445, 0xc0d2d8],
    [0.82, 0.0052, 0x81929b], [1, 0.0045],
  ];
  function blade(t, q, side, lift = 0) {
    const sweep = -0.003 + 0.015 * t * t + 0.107 * t ** 4;
    const breadth = (0.026 + 0.008 * sin(2.83 * t)) * (1 - t ** 10) ** 0.68;
    let i = 1;
    while (section[i][0] < q) i++;
    const [a, x] = section[i - 1], [b, y] = section[i];
    const thickness = (x + (y - x) * ((q - a) / (b - a))) * (1 - t ** 4) ** 0.65;
    return [side * (thickness + lift), sweep + q * breadth, 0.093 + 0.817 * t];
  }
  const slices = 36;
  for (const side of [-1, 1]) {
    for (let i = 0; i < section.length - 1; i++) {
      const [q, , color] = section[i];
      strip(slices, 1, color, i < 2 || i === 4 || i === 7 ? 'edge' : 'metal',
        (t, v) => blade(t, v ? section[i + 1][0] : q, side));
    }
    for (let i = 0; i < 7; i++) {
      const start = 2 + i % 3, length = 31 - i % 4;
      strip(length, 1, i % 2 ? 0x879da9 : 0xc2d1d5, 'metal', (u, v) => {
        const t = (start + u * length) / slices;
        const q = -0.49 + i * 0.126 + 0.039 * sin(17 * t + i * 0.37) + 0.017 * sin(49 * t + i);
        return blade(t, q + (v - 0.5) * 0.016 * sin(PI * u), side, 0.000095);
      });
    }
    // A slender chased willow branch and split-tone leaves on either face.
    const branch = u => 0.06 + 0.065 * sin(4.6 * u);
    strip(12, 1, bronze, 'metal', (u, v) =>
      blade(0.036 + u * 0.163, branch(u) + (v - 0.5) * 0.048 * (1 - u), side, 0.00022));
    for (let i = 0; i < 7; i++) {
      const s = 0.055 + 0.12 * i, sign = i % 2 ? 1 : -1;
      strip(6, 2, i % 2 ? gilt : light, 'edge', (u, v) => {
        const span = sin(PI * u);
        const q = branch(s) + sign * (0.21 * u + 0.046 * span) + (v - 0.5) * 0.143 * span;
        return blade(0.036 + s * 0.163 + u * (0.038 - i * 0.002), q, side,
          0.00034 + 0.00048 * span * sin(PI * v));
      });
    }
  }
  strip(slices, 1, 0xaebec1, 'edge', (u, v) => blade(u, 1, v * 2 - 1));

  // Oval silk grip and stepped fittings. Each adjoining pair shares its contour.
  function band(z, end, x, y, scale, color, material = 'metal') {
    strip(16, 1, color, material, (u, v) => {
      const r = v ? scale : 1;
      return [x * cos(tau * u) * r, y * sin(tau * u) * r, v ? end : z];
    }, true);
  }
  band(-0.11, 0.075, 0.017, 0.021, 1, 0x142c2d, 'soft');
  for (const dir of [-1, 1]) {
    // The two ribbons trade height at alternate crossings.
    const braid = (u, v, thread = 0) => {
      const a = 5 * tau * u;
      const lift = 0.0013 + dir * 0.00065 * cos(a) + 0.0006 * sin(PI * v) + thread;
      return [(0.017 + lift) * cos(a), dir * (0.021 + lift) * sin(a),
        -0.102 + 0.166 * u + 0.012 * (v - 0.5)];
    };
    strip(90, 4, dir > 0 ? 0x31716c : 0x255450, 'soft', braid);
    strip(90, 1, dir > 0 ? 0xc9a763 : 0x72a49a, 'soft',
      (u, v) => braid(u, 0.19 + 0.068 * v, 0.0001));
  }
  for (const [z, dir] of [[-0.099, -1], [0.061, 1]]) {
    band(z, z, 0.019, 0.023, 0.82, bronze);
    band(z, z + dir * 0.003, 0.019, 0.023, 1.11, light, 'edge');
    band(z + dir * 0.003, z + dir * 0.014, 0.02109, 0.02553, 1, enamel);
    band(z + dir * 0.007, z + dir * 0.009, 0.0214, 0.0259, 1, gilt, 'edge');
    band(z + dir * 0.014, z + dir * 0.018, 0.02109, 0.02553, 0.85, bronze);
  }
  band(-0.117, -0.124, 0.01793, 0.0217, 0.58, gilt);
  band(-0.124, -0.1245, 0.0104, 0.01259, 0, bronze);
  band(0.078, 0.112, 0.016, 0.035, 0.9, bronze);
  band(0.112, 0.118, 0.0144, 0.0315, 0.94, gilt, 'edge');
  band(0.118, 0.119, 0.01354, 0.02961, 0, 0x674924);

  // Eight-lobed guard. Both the relief and the rolled lip follow the shallow dish.
  function dish(a, r, h) {
    const f = r * (1 - 0.049 * cos(8 * a));
    return [0.048 * f * cos(a), 0.069 * f * sin(a), 0.079 + 0.016 * r * r + h];
  }
  const rim = [
    [0, -0.007, bronze], [0.45, -0.007, enamel], [0.88, -0.007, bronze],
    [0.97, -0.007, gilt], [1.01, -0.004, light], [1, 0, gilt],
    [0.95, 0.002, bronze], [0.87, 0, enamel], [0.44, 0, gilt], [0, 0.002],
  ];
  for (let i = 0; i < rim.length - 1; i++) {
    strip(40, 1, rim[i][2], i === 4 || i === 5 ? 'edge' : 'metal', (u, v) => {
      const [r, h] = rim[i + v];
      return dish(tau * u, r, h);
    }, true);
  }
  for (let i = 0; i < 8; i++) {
    const angle = (i + 0.5) * PI / 4;
    for (const dir of [-1, 1]) {
      strip(7, 2, i % 2 ? gilt : light, 'edge', (u, v) => {
        const a = angle + 0.09 * sin(PI * u) + (v - 0.5) * 0.49 * sin(PI * u);
        const r = 0.44 + 0.43 * u;
        const seat = 0.016 * (r - 0.44) * (0.87 - r);
        const relief = 0.00026 + 0.0038 * sin(PI * v) * sin(PI * u);
        return dish(a, r, seat + dir * relief - (dir < 0 ? 0.007 : 0));
      });
    }
    const [x, y, z] = dish(angle, 0.57, 0.004);
    paint(new T.SphereGeometry(0.0038, 7, 4).translate(x, y, z), jade, 'glass');
  }

  // A linked ring, tied double loop and gathered vermilion fringe.
  paint(new T.TorusGeometry(0.013, 0.0034, 6, 20).rotateY(PI / 2).translate(0, 0, -0.133), gilt, 'edge');
  for (const sign of [-1, 1]) {
    wire([
      [0, 0.002, -0.141], [0.005 * sign, 0.002, -0.146],
      [0, 0.004, -0.154], [-0.004 * sign, 0.004 + sign * 0.014, -0.159],
      [0.001 * sign, 0.008 + sign * 0.01, -0.15], [0, 0.006, -0.16],
    ], 0.0021, sign > 0 ? silk : 0xca4933, 'soft', 5);
  }
  paint(new T.SphereGeometry(0.007, 10, 6).translate(0, 0.006, -0.159), gilt, 'edge');
  function fringe(q, u) {
    const a = tau * q + 0.54 * u;
    const r = 0.004 + 0.009 * u + 0.0014 * Math.abs(sin(12 * PI * q));
    return [r * cos(a), 0.006 + 0.019 * u * u + r * sin(a),
      -0.162 - 0.044 * u - 0.0038 * u ** 4 * sin(5 * tau * q)];
  }
  for (let i = 0; i < 12; i++)
    strip(5, 3, [silk, 0xb8372b, 0xd85939][i % 3], 'soft', (u, v) => fringe((i + v) / 12, u));
  strip(36, 1, 0x771d22, 'soft', (q, v) => v ? fringe(q, 1) : [0, 0.025, -0.204], true);
  return finish('柳叶刀 · 碧缕流金');
}
