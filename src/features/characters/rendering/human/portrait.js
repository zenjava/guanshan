import { monkey } from './monkey.js';
import { auricles } from './auricle.js';
import { expressions } from './expressions.js';
import { complexion, feather } from './complexion.js';
import { sockets, closeGrid, fieldGrid } from './eyes.js';
import { skullSection, skullSurface } from '../../../player/rendering/walker-head.js';
import {
  mesh,
  bulb,
  box,
  rod,
  cord,
  loft,
  ring,
  fan,
  surface,
  batch,
  colors,
  TAU,
  PI,
  abs,
  sin,
  cos,
  smooth,
  max,
  lerp,
} from './sculpt.js';
const { gold, brass, light, iron, silver, black, jade } = colors;
const fit = [
  [213, 145, 249, 314, 405, 70, 1.04, 1.02],
  [214, 142, 242, 309, 407, 69, 1.11, 1.08],
  [212, 152, 252, 316, 405, 68, 0.997, 0.99],
  [214, 134, 235, 291, 396, 67, 1.05, 1.04],
  [213, 137, 220, 295, 401, 62, 1.18, 1.05],
  [217, 129, 222, 284, 407, 72, 1.15, 1.1],
  [215, 125, 231, 295, 405, 70, 1.09, 1.06],
  [212, 125, 232, 297, 395, 69, 1.12, 1.05],
  [216, 123, 235, 303, 394, 70, 1.072, 1.02],
];
function makeFace(p, id, rank, grid) {
  const [cx, eye, no, lip, chin, dx, w, d] = fit[id],
    monkey = id === 4;
  const src = [-185, 190, 440, 552, 795, 957, 1242],
    dst = [3, 8, eye - 39, eye, no, lip, chin];
  const head = (a, v, hair = false) => {
    let row = skullSection(v),
      pt = skullSurface(a, v, !hair, row);
    const c = cos(a),
      k = smooth(v, 800, 1170);
    let width = w * (1 + 0.04 * k - (id === 2 ? 0.071 * k : 0));
    pt.x *= width;
    pt.y -= 1.492;
    pt.z *= d;
    if (monkey) pt.z += (0.029 * smooth(v, 552, 852) - 0.007 * smooth(v, 1082, 1228)) * smooth(c, 0.32, 1);
    return pt;
  };
  let point = (u, t) => {
    let a = (u - 0.5) * TAU;
    let v = 1242 - t * 1427,
      pt = head(a, v),
      c = cos(a),
      edge = smooth(-c, -0.48, 0.02),
      row = skullSection(v);
    let i = 1;
    while (i < 6 && src[i] < v) i++;
    let px = (sin(a) * row[4] * dx) / 175;
    let limit = 149 - 23 * smooth(v, 738, 1030) - 111 * smooth(v, 1030, 1242);
    px -= Math.sign(px) * max(0, (row[4] * dx) / 175 - limit) * Math.pow(abs(sin(a)), 3.8);
    let tx = cx + lerp(px, Math.sign(sin(a)) * 115, edge),
      ty = lerp(lerp(dst[i - 1], dst[i], (v - src[i - 1]) / (src[i] - src[i - 1])), 219, edge * 0.57);
    return [pt.x, pt.y, pt.z, ((id % 3) + tx / 418) / 3, 1 - (((id / 3) | 0) + ty / 418) / 3];
  };
  let geo = surface(grid.nx, grid.ny, point);
  const skin = mesh(p, geo, 0xfff6f0, 'face');
  skin.userData.col = null;
  skin.castShadow = skin.receiveShadow = true;
  const vertices = geo.attributes.position;
  const tint = new Float32Array(vertices.count * 3).fill(1);
  geo.setAttribute('color', new vertices.constructor(tint, 3));
  sockets(geo, p, id, point, grid);
  p.headPoint = head;
  if (grid === closeGrid) expressions(geo, p, point, grid.nx, grid.ny);
  const hair = [0x1d181a, 0x241f1e, 0x27211c, 0x2e241e, 0x9a5528, 0x833d21, 0x211d1b, 0x1e1a19, 0x564d45][id];
  auricles(p, id, point, grid === fieldGrid);
  let hairPt = (p.hairPt = (a, t, r = 0) => {
    let c = cos(a),
      height =
        135 +
        173 * smooth(-c, -0.86, -0.15) +
        158 * smooth(-c, -0.36, 0.06) +
        469 * smooth(-c, 0, 0.87) +
        78 * Math.pow(sin(a), 14) +
        10 * sin(a * 17) +
        17 * cos(6 * a);
    if (id === 3) height += 12 * Math.pow(c, 6) + 12 * sin(a * 5);
    if (id === 4) height += 99 * Math.pow(c, 4) + 40 * cos(6 * a);
    if (id === 5)
      height =
        153 +
        126 * smooth(-c, -0.93, -0.3) +
        194 * smooth(-c, -0.4, 0.02) +
        478 * smooth(-c, 0, 0.87) +
        17 * sin(5 * a) +
        7 * sin(13 * a);
    if (id !== 4) {
      // Raise the swept temple edge just above the helix.
      height -= 132 * Math.exp(-(((c + 0.021) / 0.21) ** 2)) + 14 * cos(38 * a) * Math.exp(-((c / 0.34) ** 2));
    }
    let v = lerp(height, -185, sin(t * PI * 0.5)),
      x = head(a, v, true);
    let size = (id === 4 ? 0.004 : 0.001) + r;
    x.x += size * sin(a) * cos(t * 1.57);
    x.z += size * cos(a) * cos(t * 1.57);
    x.y += size * sin(t * 1.57);
    return x.toArray();
  });
  const cap = mesh(
    p,
    surface(130, 32, (u, t) => hairPt(u * TAU, t)),
    id === 3 ? 0x161316 : id === 4 ? 0x794221 : id === 5 ? 0x62301d : hair,
    'hair'
  );
  if (id !== 4) feather(p, cap);
  if (grid === closeGrid) complexion(p);
  if (rank) return;
  if ([0, 2, 6].includes(id)) {
    const high = id !== 2;
    bulb(p, hair, 0, high ? 0.245 : 0.149, high ? -0.042 : -0.117, 0.051, 0.052, 0.053, 'hair');
    if (high) ring(p, id === 0 ? gold : brass, 0, 0.237, -0.04, 0.048, 0.052, 0.007);
  }
  if (id === 0) {
    // Silver cloud crown, hairpin and seal.
    loft(
      p,
      iron,
      [
        [0.226, 0.056, 0.056, -0.036],
        [0.241, 0.059, 0.06, -0.036],
        [0.277, 0.047, 0.05, -0.038],
        [0.302, 0.021, 0.03, -0.043],
        [0.31, 0.001, 0.002, -0.046],
      ],
      'steel'
    );
    for (let j = 0; j < 12; j++) {
      let a = (j * TAU) / 12;
      cord(
        p,
        j % 3 === 0 ? gold : silver,
        [
          [0.058 * sin(a), 0.232, 0.058 * cos(a) - 0.036],
          [0.05 * sin(a + 0.38), 0.282, 0.052 * cos(a + 0.38) - 0.037],
          [0.008 * sin(a + 0.68), 0.312, 0.009 * cos(a + 0.68) - 0.044],
        ],
        0.003,
        'glint'
      );
    }
    rod(p, light, [-0.109, 0.253, -0.029], [0.101, 0.253, -0.029], 0.004, 0.002);
    for (let s of [-1, 1]) {
      cord(
        p,
        silver,
        [
          [s * 0.085, 0.172, -0.01],
          [s * 0.073, 0.183, 0.054],
          [s * 0.044, 0.186, 0.083],
          [0, 0.178, 0.102],
        ],
        0.004
      );
      fan(
        p,
        silver,
        [
          [0, 0.221],
          [s * 0.052, 0.239],
          [s * 0.073, 0.291],
          [s * 0.048, 0.275],
          [s * 0.019, 0.256],
          [s * 0.011, 0.284],
        ],
        0.019,
        0.007
      );
      cord(
        p,
        light,
        [
          [0, 0.221, 0.027],
          [s * 0.044, 0.24, 0.027],
          [s * 0.068, 0.282, 0.027],
        ],
        0.0025
      );
    }
    fan(
      p,
      light,
      [
        [0, 0.205],
        [-0.017, 0.246],
        [0, 0.311],
        [0.017, 0.246],
      ],
      0.026,
      0.005
    );
    bulb(p, jade, 0, 0.247, 0.034, 0.008, 0.014, 0.006, 'glint');
    bulb(p, gold, 0, 0.157, 0.094, 0.0062, 0.016, 0.0026, 'steel');
    bulb(p, black, 0, 0.157, 0.097, 0.0035, 0.01, 0.002, 'glint');
    bulb(p, 0x93e5cb, 0, 0.157, 0.099, 0.0028, 0.004, 0.001, 'glint');
  }
  if (id === 4) {
    const band = Array.from({ length: 85 }, (_, i) => {
      let a = 0.31 + ((TAU - 0.62) * i) / 84;
      return [0.103 * sin(a), 0.168 - 0.006 * cos(a) + 0.004 * cos(2 * a), -0.009 + 0.116 * cos(a)];
    });
    cord(p, brass, band, 0.006, 'glint', 10, 1);
    cord(
      p,
      light,
      band.map(([x, y, z]) => [x * 1.04, y + 0.002, z * 1.048]),
      0.002,
      'glint',
      8,
      1
    );
    for (let s of [-1, 1]) {
      let swirl = Array.from({ length: 23 }, (_, i) => {
        let t = i / 22,
          a = -0.49 * PI + 1.89 * PI * t,
          r = lerp(0.021, 0.004, t);
        return [s * (0.021 + r * cos(a)), 0.182 + r * sin(a), 0.111 + 0.002 * t];
      });
      swirl.unshift([s * 0.036, 0.165, 0.102]);
      cord(p, gold, swirl, 0.0039, 'glint', 9);
      cord(
        p,
        light,
        swirl.map(([x, y, z]) => [x, y + 0.001, z + 0.003]),
        0.0011,
        'glint',
        6
      );
    }
    fan(
      p,
      gold,
      [
        [0, 0.151],
        [-0.009, 0.168],
        [0, 0.183],
        [0.009, 0.168],
      ],
      0.109,
      0.004
    );
    bulb(p, 0x9c2f16, 0, 0.168, 0.114, 0.004, 0.007, 0.0027, 'glint');
  }
}
function helmet(p, id) {
  let shell = id === 1 ? 0x5c6044 : 0x4d555f;
  loft(
    p,
    shell,
    [
      [0.133, 0.108, 0.126, -0.016],
      [0.163, 0.11, 0.134, -0.011],
      [0.21, 0.102, 0.122, -0.009],
      [0.245, 0.078, 0.09, -0.008],
      [0.262, 0.042, 0.056, -0.012],
      [0.267, 0.001, 0.002, -0.008],
    ],
    'woven',
    0.0012,
    40,
    (v, a, t) => (v[1] -= 0.04 * max(0, -cos(a)) * (1 - t))
  );
  ring(p, black, 0, 0.13, -0.012, 0.111, 0.133, 0.006, 'leather', [-0.12, 0, 0]);
  box(p, iron, 0, 0.193, 0.117, 0.061, 0.052, 0.014, 0.005, 'steel', [-0.24, 0, 0]);
  box(p, black, 0, 0.196, 0.127, 0.033, 0.028, 0.01, 0.002);
  for (let s of [-1, 1]) {
    box(p, black, s * 0.11, 0.159, -0.016, 0.015, 0.024, 0.146, 0.004, 'leather', [-0.14, 0, 0]);
    for (let j = -2; j <= 2; j++)
      box(p, shell, s * 0.12, 0.159 + j * 0.002, j * 0.02 - 0.02, 0.006, 0.019, 0.012, 0.001);
    bulb(p, black, s * 0.098, 0.089, -0.008, 0.026, 0.057, 0.049);
    bulb(p, shell, s * 0.113, 0.089, -0.008, 0.021, 0.05, 0.044);
    cord(
      p,
      0x392f21,
      [
        [s * 0.102, 0.107, 0.012],
        [s * 0.071, 0.067, 0.039],
        [s * 0.047, 0.009, 0.044],
        [0, -0.005, 0.063],
      ],
      0.009,
      'woven'
    );
    cord(
      p,
      0x272929,
      [
        [0, 0.111, 0.118],
        [s * 0.018, 0.132, 0.116],
        [s * 0.064, 0.134, 0.088],
        [s * 0.081, 0.11, 0.063],
        [s * 0.047, 0.094, 0.106],
        [s * 0.021, 0.096, 0.115],
        [0, 0.111, 0.118],
      ],
      0.004
    );
    cord(
      p,
      black,
      [
        [s * 0.081, 0.12, 0.068],
        [s * 0.104, 0.124, 0.005],
        [s * 0.086, 0.101, -0.098],
      ],
      0.008
    );
  }
  cord(
    p,
    black,
    [
      [-0.115, 0.086, 0.019],
      [-0.103, 0.05, 0.084],
      [-0.059, 0.044, 0.114],
      [-0.031, 0.042, 0.12],
    ],
    0.003
  );
  bulb(p, iron, -0.028, 0.042, 0.119, 0.014, 0.009, 0.008);
}
function mask(p, c) {
  mesh(
    p,
    surface(54, 18, (u, t) => {
      let a = (u - 0.5) * TAU,
        r = 0.137 + 0.018 * sin(t * PI) + 0.004 * sin(t * 17 + sin(a * 4)),
        h = -0.08 + 0.307 * t + 0.049 * sin(t * 1.57);
      let b = PI + a * (0.76 + 0.22 * smooth(t, 0.7, 1));
      return [r * sin(b) * (1 - 0.52 * smooth(t, 0.84, 1)), h - 0.028 * cos(a), 0.146 * cos(b) - 0.02 + 0.015 * t];
    }),
    c,
    'woven'
  );
  bulb(p, c, 0, 0.215, -0.042, 0.127, 0.089, 0.164, 'woven');
  loft(
    p,
    c,
    [
      [-0.067, 0.127, 0.137],
      [0.005, 0.111, 0.122],
      [0.052, 0.097, 0.119],
      [0.085, 0.09, 0.108],
    ],
    'woven',
    0.004,
    48,
    (v, a, t) => (v[1] += 0.007 * cos(a * 4) * t)
  );
  for (let i = 0; i < 3; i++)
    cord(
      p,
      0x272934,
      [
        [-0.099, 0.05 - i * 0.021, 0.013],
        [-0.068, 0.046 - i * 0.023, 0.091],
        [0.015, 0.062 - i * 0.035, 0.117],
        [0.09, 0.04 - i * 0.017, 0.057],
      ],
      0.004,
      'woven'
    );
}
export function portrait(p, id, rank, field) {
  makeFace(p, id, rank, field ? fieldGrid : closeGrid);
  if (id === 4 && !rank) p.fur = monkey(p);
  if (rank) {
    batch(p);
    return;
  }
  if (id === 1 || id === 2) helmet(p, id);
  if (id === 7) mask(p, 0x23242b);
  batch(p);
}
