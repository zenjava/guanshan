import { flesh } from './dermis.js';
import { bulb, box, cord, loft, ring, batch, clamp } from './sculpt.js';
const names = ['拇指', '食指', '中指', '无名指', '小指'];
const lengths = [
  [0.039, 0.034, 0.026],
  [0.042, 0.026, 0.021],
  [0.047, 0.029, 0.022],
  [0.044, 0.027, 0.021],
  [0.035, 0.021, 0.019],
];
export function hand(bone, l, k) {
  if ([3, 6, 8].includes(k.id)) return flesh(bone, l);
  const { s, wrist } = l;
  const mat = 'leather',
    c = k.glove,
    shade = 0x24201e;
  let fingers = [];
  loft(
    wrist,
    c,
    [
      [0.021, 0.028, 0.031],
      [0, 0.029, 0.034],
      [-0.025, 0.026, 0.044],
      [-0.055, 0.023, 0.048],
      [-0.079, 0.021, 0.045],
      [-0.089, 0.016, 0.037],
    ],
    mat,
    0.0007,
    22
  );
  bulb(wrist, c, -s * 0.012, -0.043, 0.021, 0.019, 0.042, 0.023, mat, [0.17, 0, 0]);

  ring(wrist, k.trim, 0, -0.002, 0, 0.031, 0.037, 0.004, 'leather');
  box(wrist, k.trim, s * 0.022, -0.046, 0, 0.01, 0.039, 0.076, 0.006);
  for (let j = -1; j <= 1; j++) box(wrist, shade, s * 0.029, -0.051, j * 0.02, 0.006, 0.025, 0.014, 0.003);
  for (let i = 0; i < 5; i++) {
    let thumb = !i,
      digit = [],
      last = wrist;
    let z = thumb ? 0.038 : 0.033 - (i - 1) * 0.022;
    let pos = thumb ? [-s * 0.013, -0.02, z] : [0, -[0, 0.08, 0.084, 0.081, 0.073][i], z];
    let r = [0.014, 0.011, 0.0114, 0.0106, 0.009][i];
    if (!thumb)
      cord(
        wrist,
        c,
        [
          [s * 0.017, -0.011, z * 0.5],
          [s * 0.024, -0.051, z * 0.91],
          [s * 0.014, pos[1], z],
        ],
        0.003,
        mat
      );
    for (let j = 0; j < 3; j++) {
      let h = lengths[i][j],
        R = r * (1 - j * 0.09);
      let part = bone(last, names[i] + (thumb ? [' CMC', ' MCP', ' IP'] : [' MCP', ' PIP', ' DIP'])[j], ...pos);
      bulb(part, c, 0, 0, 0, R * 1.02, R, R, mat, null, 10);
      loft(
        part,
        c,
        [
          [0.001, R, R],
          [-h * 0.38, R * 0.96, R * 0.94],
          [-h * 0.76, R * 0.9, R * 0.89],
          [-h, R * 0.86, R * 0.85],
        ],
        mat,
        0,
        12
      );
      if (j === 2) {
        bulb(part, c, 0, -h, 0, R * 0.86, R * 0.87, R * 0.86, mat, null, 10);
      } else ring(part, shade, 0, -h * 0.9, 0, R * 0.88, R * 0.88, 0.0007, mat, [0, 0, 0], 10);
      batch(part);
      digit.push(part);
      last = part;
      pos = [0, -h, 0];
    }
    bone(last, names[i] + '尖', ...pos);
    fingers.push(digit);
  }
  batch(wrist);
  l.fingers = fingers;
  l.curl = (values, hold = false) => {
    fingers.forEach(([a, b, d], i) => {
      let v = clamp(typeof values === 'number' ? values : values[i], 0, 1);
      if (i === 0) {
        a.rotation.set(-0.57 + v * 0.94, s * 0.33 * (1 - v), -s * (0.32 + v * 1.05), 'XYZ');
        b.rotation.set(0.15 + 0.71 * v, 0, s * (0.31 * v));
        d.rotation.set(v * 0.6, 0, s * 0.59 * v);
      } else {
        let spread = (i - 2.45) * 0.114 * (1 - v);
        a.rotation.set(spread, 0, -s * (0.052 + v * (hold ? 0.72 : 1.39)));
        b.rotation.z = -s * (0.038 + v * (hold ? 1.015 : 1.56));
        d.rotation.z = -s * (0.015 + v * (hold ? 0.95 : 1.14));
      }
    });
  };
}
