import * as T from 'three';
import {
  group,
  mesh,
  bulb,
  box,
  rod,
  cord,
  loft,
  ring,
  surface,
  batch,
  TAU,
  PI,
  abs,
  sin,
  cos,
  smooth,
  min,
  seed,
} from '../sculpt.js';
import { arm, leg, buckle, pocket } from '../outfit.js';
import { ash } from './fabrics.js';
const ss = [-1, 1];
const golden = 0xb48e53,
  hinge = 0x594337,
  axle = 0x2f302d,
  birch = 0xe4bd89,
  elm = 0xbb8b58,
  red = 0xad3b27;
function bearing(p, rad, s, y = 0, z = 0) {
  bulb(p, hinge, 0, y, z, rad, rad, rad, 'leather');
  rod(p, axle, [s * rad * 0.8, y, z], [s * rad * 1.03, y, z], rad * 0.53, rad * 0.53, 'steel', 16);
  rod(p, golden, [s * rad * 1.03, y, z], [s * rad * 1.07, y, z], rad * 0.42, rad * 0.42, 'steel', 18);
  rod(p, axle, [s * rad * 1.07, y, z], [s * rad * 1.09, y, z], rad * 0.17, rad * 0.17, 'steel', 6);
}
function target(p, x, y, z, r, n) {
  for (let i = n; i >= 1; i--) {
    const t = (r * i) / n;
    rod(p, i % 2 ? red : 0xf6e7c0, [x, y, z], [x, y, z + (n - i) * 0.0009 + 0.001], t, t, 'woven', 32);
  }
}
export function dollHead(p) {
  ash();
  p.gaze = () => {};
  loft(
    p,
    birch,
    [
      [-0.004, 0.02, 0.04, 0.035],
      [0.01, 0.044, 0.058, 0.028],
      [0.04, 0.065, 0.078, 0.013],
      [0.078, 0.076, 0.089, 0.002],
      [0.121, 0.081, 0.094],
      [0.161, 0.079, 0.09],
      [0.2, 0.06, 0.068],
      [0.221, 0.035, 0.04],
      [0.227, 0.001, 0.001],
    ],
    'ash',
    0,
    44
  );
  ring(p, elm, 0, 0.125, 0, 0.081, 0.094, 0.0015, 'leather');
  for (let s of ss) {
    rod(p, elm, [s * 0.075, 0.09, 0], [s * 0.083, 0.09, 0], 0.026, 0.023, 'ash', 18);
    rod(p, golden, [s * 0.083, 0.09, 0], [s * 0.085, 0.09, 0], 0.013, 0.013, 'steel', 18);
  }
  bulb(p, hinge, 0, 0.008, 0, 0.047, 0.045, 0.049);
  target(p, 0, 0.145, 0.094, 0.02, 3);
  batch(p);
}
function doll(r) {
  const { body, hips } = r;
  loft(
    hips,
    elm,
    [
      [-0.061, 0.062, 0.082],
      [-0.028, 0.136, 0.124],
      [0.024, 0.17, 0.125],
      [0.082, 0.16, 0.105],
      [0.106, 0.125, 0.097],
      [0.107, 0.001, 0.001],
    ],
    'ash'
  );
  ring(hips, golden, 0, 0.081, 0, 0.156, 0.107, 0.006);
  bulb(body, hinge, 0, 0.116, 0, 0.117, 0.083, 0.089);
  loft(
    body,
    birch,
    [
      [0.133, 0.001, 0.001],
      [0.144, 0.12, 0.094],
      [0.17, 0.14, 0.107],
      [0.245, 0.149, 0.109],
      [0.28, 0.149, 0.109],
      [0.285, 0.02, 0.04],
    ],
    'ash'
  );
  bulb(body, hinge, 0, 0.284, 0, 0.139, 0.078, 0.106);
  loft(
    body,
    birch,
    [
      [0.294, 0.001, 0.001],
      [0.299, 0.151, 0.117],
      [0.37, 0.176, 0.139],
      [0.425, 0.18, 0.149, 0.005],
      [0.469, 0.184, 0.138],
      [0.53, 0.168, 0.095],
      [0.561, 0.114, 0.082],
      [0.575, 0.052, 0.055],
      [0.577, 0.02, 0.02],
    ],
    'ash'
  );
  loft(
    body,
    elm,
    [
      [0.568, 0.051, 0.052],
      [0.604, 0.043, 0.041],
      [0.626, 0.042, 0.04],
    ],
    'ash'
  );
  ring(body, golden, 0, 0.574, 0, 0.055, 0.055, 0.005);
  ring(body, elm, 0, 0.31, 0, 0.157, 0.121, 0.006, 'ash');
  rod(body, elm, [0, 0.413, 0.114], [0, 0.413, 0.155], 0.108, 0.098, 'ash', 48);
  ring(body, golden, 0, 0.413, 0.156, 0.094, 0.094, 0.005, 'steel', [PI * 0.5, 0, 0]);
  target(body, 0, 0.413, 0.157, 0.087, 5);
  for (let { s, upper, lower, thigh, calf, foot, toe } of r.sides) {
    bearing(upper, 0.076, s);
    loft(
      upper,
      birch,
      [
        [-0.039, 0.046, 0.047],
        [-0.08, 0.064, 0.062],
        [-0.152, 0.068, 0.072],
        [-0.253, 0.049, 0.051],
        [-0.277, 0.042, 0.042],
      ],
      'ash'
    );
    ring(upper, red, 0, -0.126, 0, 0.068, 0.07, 0.006, 'woven');
    bearing(lower, 0.049, s);
    loft(
      lower,
      elm,
      [
        [-0.033, 0.037, 0.037],
        [-0.066, 0.057, 0.059],
        [-0.123, 0.06, 0.058],
        [-0.215, 0.039, 0.04],
        [-0.265, 0.029, 0.031],
      ],
      'ash'
    );
    ring(lower, golden, 0, -0.249, 0, 0.032, 0.034, 0.004);
    bearing(thigh, 0.088, s);
    loft(
      thigh,
      birch,
      [
        [-0.039, 0.084, 0.089],
        [-0.099, 0.097, 0.106],
        [-0.196, 0.092, 0.094],
        [-0.296, 0.072, 0.079],
        [-0.397, 0.057, 0.061],
      ],
      'ash'
    );
    ring(thigh, elm, 0, -0.38, 0, 0.061, 0.064, 0.006, 'ash');
    bearing(calf, 0.067, s);
    loft(
      calf,
      elm,
      [
        [-0.047, 0.051, 0.053],
        [-0.112, 0.071, 0.073, -0.012],
        [-0.169, 0.076, 0.079, -0.016],
        [-0.266, 0.059, 0.063, -0.011],
        [-0.351, 0.042, 0.049],
        [-0.398, 0.041, 0.046],
      ],
      'ash'
    );
    ring(calf, golden, 0, -0.392, 0, 0.041, 0.046, 0.004);
    bearing(foot, 0.046, s);
    loft(
      foot,
      birch,
      [
        [0.009, 0.045, 0.051],
        [-0.025, 0.051, 0.086, 0.023],
        [-0.051, 0.053, 0.109, 0.049],
        [-0.082, 0.053, 0.109, 0.048],
      ],
      'ash'
    );
    box(foot, hinge, 0, -0.077, 0.04, 0.114, 0.016, 0.212, 0.006);
    bulb(toe, birch, 0, 0.009, 0.018, 0.056, 0.032, 0.058, 'ash');
    box(toe, hinge, 0, -0.019, 0.022, 0.109, 0.015, 0.105, 0.006);
    for (let o of [upper, lower, thigh, calf, foot, toe]) batch(o);
  }
  batch(body);
  batch(hips);
}
function torso(p, k) {
  const { coat, bulk } = k;
  loft(
    p,
    coat,
    [
      [-0.034, 0.19, 0.146],
      [0.032, 0.194, 0.143],
      [0.088, 0.178, 0.138],
      [0.149, 0.171, 0.118],
      [0.227, 0.177, 0.13],
      [0.324, 0.179, 0.134],
      [0.415, 0.191, 0.141, 0.007],
      [0.485, 0.218, 0.126],
      [0.528, 0.221, 0.097],
      [0.562, 0.188, 0.079],
      [0.581, 0.089, 0.074],
      [0.6, 0.065, 0.061],
    ],
    'woven',
    0.0052,
    48,
    (v, a, t) => {
      v[0] *= bulk;
      v[1] += 0.004 * sin(a * 3) * sin(PI * t);
    }
  );
}
function* masked(r) {
  const p = group(r.face),
    { k, body } = r,
    ink = 0x1a2028,
    shade = 0x2e3640,
    trim = 0x50535c;
  // Hood folds are closed at the crown. The front aperture narrows above the eyes.
  function hood(u, t) {
    let border = 0.684 - 0.17 * smooth(t, 0.22, 0.6);
    let a = border + (TAU - 2 * border) * u,
      c = cos(a),
      s = sin(a);
    let fold = (0.006 * sin(8 * a + 1.2 * t) + 0.003 * sin(15 * a + 3 * t)) * (1 - t);
    let b = 1 - smooth(t, 0.69, 1),
      w = (0.121 + 0.027 * (1 - t) + fold) * Math.sqrt(b),
      d = (0.151 + 0.018 * (1 - t) + fold) * Math.sqrt(b);
    let z = -0.019 + d * c + 0.021 * c * smooth(t, 0.31, 0.71) * b;
    return [w * s, -0.071 + 0.344 * t - 0.013 * (1 - t) * c, z, u * 2, t * 1.8];
  }
  mesh(p, surface(76, 42, hood), ink, 'woven');
  for (let s of [0, 1]) {
    let pts = Array.from({ length: 26 }, (_, i) => hood(s, i / 25).slice(0, 3));
    cord(p, shade, pts, 0.006, 'woven', 7, 2);
    cord(
      p,
      trim,
      pts.map(([x, y, z]) => [x, y, z + 0.004]),
      0.0015,
      'silk',
      6,
      1
    );
  }
  // A close cap removes gaps between the forehead and crown.
  loft(
    p,
    ink,
    [
      [0.14, 0.093, 0.11],
      [0.182, 0.095, 0.115],
      [0.228, 0.066, 0.082],
      [0.253, 0.002, 0.002],
    ],
    'woven',
    0.0016,
    42,
    (v, a, t) => {
      v[1] += (0.005 * cos(7 * a) - 0.008 * abs(sin(a))) * (1 - t);
    }
  );
  loft(
    p,
    ink,
    [
      [-0.079, 0.119, 0.116],
      [-0.032, 0.115, 0.113],
      [-0.005, 0.109, 0.117],
      [0.045, 0.094, 0.122, 0.003],
      [0.075, 0.092, 0.121],
      [0.094, 0.091, 0.111],
    ],
    'woven',
    0.0023,
    70,
    (v, a, t) => {
      v[1] += t * (0.011 * Math.exp(-((sin(a) * 5) ** 2)) - 0.007 * abs(sin(a)));
      v[2] += 0.007 * cos(a) ** 9;
    }
  );
  for (let j = 0; j < 4; j++)
    cord(
      p,
      j % 2 ? shade : 0x232b36,
      Array.from({ length: 22 }, (_, i) => {
        let a = -1.21 + (2.42 * i) / 21;
        return [
          sin(a) * (0.098 + 0.006 * j),
          0.087 - 0.026 * j + 0.013 * cos(a * 3 + j * 0.7),
          (0.119 + 0.003 * j) * cos(a) + 0.004,
        ];
      }),
      j ? 0.0028 : 0.0036,
      'woven',
      5,
      1
    );
  batch(p);
  yield;
  torso(body, k);
  for (let s of ss) {
    const pts = [
      [s * 0.148, 0.545, 0.062],
      [s * 0.091, 0.473, 0.132],
      [s * 0.009, 0.361, 0.153],
      [-s * 0.091, 0.248, 0.122],
      [-s * 0.159, 0.157, 0.071],
    ];
    cord(body, 0x312c2a, pts, 0.021, 'leather');
    cord(
      body,
      0x665649,
      pts.map(([x, y, z]) => [x + 0.01 * s, y, z + 0.018]),
      0.0028,
      'leather'
    );
    for (let j = 0; j < 3; j++)
      rod(body, golden, [s * 0.109, 0.457 - j * 0.02, 0.112], [s * 0.13, 0.45 - j * 0.02, 0.101], 0.004, 0.004);
  }
  loft(
    body,
    shade,
    [
      [0.423, 0.25, 0.174],
      [0.487, 0.252, 0.16],
      [0.529, 0.218, 0.144],
      [0.574, 0.156, 0.124],
      [0.607, 0.105, 0.102],
    ],
    'woven',
    0.007,
    60,
    (v, a, t) => (v[1] += (1 - t) * (0.036 * sin(3 * a) + 0.041 * cos(a) - 0.045 * abs(sin(a))))
  );
  for (let j = 0; j < 3; j++)
    cord(
      body,
      ink,
      [
        [-0.194, 0.506 + j * 0.017, 0.091],
        [-0.117, 0.476 + j * 0.029, 0.148],
        [0.024, 0.456 + j * 0.044, 0.173],
        [0.148, 0.532 + j * 0.018, 0.161],
        [0.187, 0.552 + j * 0.023, 0.081],
      ],
      0.009,
      'woven'
    );
  ring(body, golden, 0.111, 0.498, 0.176, 0.03, 0.03, 0.003, 'steel', [PI * 0.5, 0.2, 0]);
  bulb(body, 0x7b3624, 0.111, 0.498, 0.176, 0.022, 0.022, 0.009, 'leather');
  for (let l of r.sides) {
    const { s, lower, thigh, calf } = l;
    loft(
      lower,
      0x362c28,
      [
        [-0.066, 0.065, 0.069],
        [-0.135, 0.058, 0.058],
        [-0.23, 0.048, 0.05],
        [-0.27, 0.045, 0.047],
      ],
      'leather',
      0.001
    );
    for (let i = 0; i < 6; i++) {
      let w = 0.066 - i * 0.004;
      ring(lower, i % 2 ? 0x5c4434 : 0x47372d, 0, -0.084 - i * 0.035, 0, w, w + 0.003, 0.005, 'leather', [
        0,
        0,
        s * (i % 2 ? 0.16 : -0.16),
      ]);
    }
    loft(
      thigh,
      ink,
      [
        [0.058, 0.107, 0.137],
        [-0.037, 0.117, 0.134],
        [-0.14, 0.127, 0.141],
        [-0.228, 0.131, 0.137],
      ],
      'woven',
      0.005,
      32,
      (v, a, t) => {
        v[0] += s * 0.015 * t;
        v[1] -= 0.087 * sin(a) * s * t + 0.044 * (1 - cos(a)) * t;
      }
    );
    for (let j = 0; j < 5; j++)
      ring(
        calf,
        j % 2 ? 0x494047 : 0x292830,
        0,
        -0.201 - j * 0.034,
        -0.011,
        0.076 - j * 0.003,
        0.088 - j * 0.004,
        0.006,
        'woven',
        [0.03, 0, j % 2 ? 0.16 : -0.13]
      );
    batch(lower);
    batch(thigh);
    batch(calf);
  }
}
function* civilian(r) {
  const p = r.body,
    { k } = r;
  torso(p, k);
  const { trim, lining } = k,
    cane = 0xaf814c,
    light = 0xd7ac75;
  loft(
    p,
    lining,
    [
      [0.532, 0.125, 0.092],
      [0.557, 0.108, 0.084],
      [0.596, 0.078, 0.072],
    ],
    'woven',
    0.0025
  );
  loft(
    p,
    trim,
    [
      [0.529, 0.139, 0.093],
      [0.567, 0.097, 0.085],
      [0.591, 0.083, 0.079],
    ],
    'woven',
    0.002
  );
  cord(
    p,
    trim,
    [
      [-0.037, 0.577, 0.086],
      [-0.013, 0.516, 0.127],
      [0.018, 0.415, 0.156],
      [0.018, 0.311, 0.139],
      [0.018, 0.224, 0.135],
      [0.021, 0.061, 0.145],
      [0.019, -0.024, 0.15],
    ],
    0.007,
    'woven'
  );
  for (let j = 0; j < 6; j++) {
    let y = 0.47 - 0.074 * j,
      z = 0.15 - 0.012 * sin(j * 0.63);
    cord(
      p,
      0xb39b77,
      [
        [-0.032, y, z],
        [0.004, y + 0.003, z + 0.012],
        [0.026, y, z + 0.005],
        [0.067, y, z - 0.008],
      ],
      0.0038,
      'woven'
    );
    bulb(p, 0x72503f, 0.023, y, 0.015 + z, 0.009, 0.006, 0.006, 'leather');
  }
  for (let s of ss) {
    const path = [
      [s * 0.114, 0.215, 0.117],
      [s * 0.14, 0.346, 0.11],
      [s * 0.137, 0.452, 0.126],
      [s * 0.135, 0.548, 0.066],
      [s * 0.138, 0.552, -0.067],
      [s * 0.147, 0.384, -0.173],
    ];
    cord(p, 0x825439, path, 0.019, 'leather');
    cord(
      p,
      0xb38854,
      path.map(([x, y, z]) => [x + 0.006 * s, y, z + 0.015]),
      0.003,
      'woven'
    );
    buckle(p, s * 0.137, 0.374, 0.133, 0.029, 0.038, golden);
    cord(
      p,
      trim,
      [
        [s * 0.07, 0.028, 0.139],
        [s * 0.106, 0.107, 0.127],
        [s * 0.139, 0.179, 0.082],
      ],
      0.007,
      'woven'
    );
  }
  const basket = group(p, 0, 0.06, -0.262);
  basket.rotation.x = -0.135;
  loft(
    basket,
    0x745234,
    [
      [0.014, 0.111, 0.088],
      [0.132, 0.149, 0.117],
      [0.305, 0.167, 0.128],
      [0.419, 0.177, 0.134],
    ],
    'woven',
    0.001
  );
  for (let j = 0; j < 24; j++) {
    let t = j / 23;
    ring(
      basket,
      j % 3 ? cane : light,
      0,
      0.023 + 0.394 * t,
      0,
      0.12 + 0.061 * t,
      0.091 + 0.049 * t,
      0.007,
      'woven',
      [0.007 * cos(j), 0, 0.004 * sin(j)],
      38
    );
  }
  for (let j = 0; j < 27; j++) {
    let a = (TAU * j) / 27;
    cord(
      basket,
      j % 3 ? 0x865c34 : light,
      Array.from({ length: 13 }, (_, i) => {
        let v = i / 12,
          d = i % 2 ? 0.002 : 0.007;
        return [(0.12 + 0.062 * v + d) * sin(a), 0.021 + 0.401 * v, (0.092 + 0.048 * v + d) * cos(a)];
      }),
      0.0042,
      'woven',
      4,
      1
    );
  }
  ring(basket, cane, 0, 0.427, 0, 0.182, 0.142, 0.012, 'woven');
  const rand = seed(751);
  for (let i = 0; i < 38; i++) {
    let a = rand() * TAU,
      d = 0.07 + 0.11 * rand(),
      b = 0.46 + 0.117 * rand();
    let leaf = mesh(
      basket,
      surface(4, 5, (u, t) => [
        (u - 0.5) * (0.009 + 0.048 * sin(PI * t)),
        0.371 + t * (b - 0.371) - 0.07 * t ** 4,
        0.081 + t * t * d + 0.012 * sin(PI * u),
      ]),
      [0x365233, 0x637745, 0x758654, 0x486339][i % 4],
      'woven'
    );
    leaf.rotation.y = a;
  }
  batch(basket);
  yield;
  for (let { s, lower, calf } of r.sides) {
    loft(
      lower,
      trim,
      [
        [-0.205, 0.053, 0.054],
        [-0.24, 0.052, 0.054],
        [-0.27, 0.049, 0.048],
        [-0.284, 0.042, 0.044],
      ],
      'woven',
      0.002
    );
    ring(lower, lining, 0, -0.264, 0, 0.049, 0.05, 0.004, 'woven');
    for (let j = 0; j < 5; j++)
      ring(
        calf,
        j % 2 ? 0x918471 : 0x635347,
        0,
        -0.279 - j * 0.024,
        -0.012,
        0.068 - j * 0.002,
        0.077 - j * 0.002,
        0.009,
        'woven',
        [0.02, 0, 0.08 * s]
      );
    batch(lower);
    batch(calf);
  }
  // Closely cropped, brushed-back grey hair. Tapered line segments root into the cap.
  const points = [],
    shades = [];
  for (let i = 0; i < 9700; i++) {
    if (i % 1500 === 0) yield;
    let a = rand() * TAU,
      f = i % 4 ? rand() * 0.88 : rand() * 0.056;
    let len = 0.112 + 0.251 * rand(),
      sway = 0.094 + 0.094 * rand(),
      twist = (rand() - 0.5) * 0.093;
    let c = new T.Color([0x7d7368, 0x594e43, 0x82776c, 0x9e9387, 0x59514c, 0x453b34][i % 6]);
    let last,
      dist = 0.0014 + rand() * 0.0018;
    for (let j = 0; j <= 5; j++) {
      let t = j / 5;
      let pos = r.face.hairPt(
        a + t * (sway + twist * t),
        min(1, f + t * len),
        -0.00035 + dist * (0.56 * t + sin(t * 2.9))
      );
      if (last) {
        points.push(...last, ...pos);
        for (let z of [0.52 + 0.76 * t, 0.71 + 0.75 * t]) shades.push(c.r * z, c.g * z, c.b * z);
      }
      last = pos;
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
  const fibers = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.53, depthWrite: false })
  );
  fibers.renderOrder = 3;
  r.face.add(fibers);
}

export function* villageDress(r) {
  const { k, hips, body } = r;
  if (k.id === 12) return doll(r);
  loft(
    hips,
    k.pants,
    [
      [-0.09, 0.123, 0.094],
      [-0.046, 0.175, 0.136],
      [0.029, 0.189, 0.135],
      [0.116, 0.161, 0.12],
    ],
    'woven',
    0.004
  );
  if (k.id === 7) {
    loft(
      hips,
      0x422e25,
      [
        [0.033, 0.188, 0.142],
        [0.052, 0.19, 0.144],
        [0.109, 0.18, 0.133],
        [0.119, 0.176, 0.129],
      ],
      'leather',
      0.0005
    );
    for (let s of ss) {
      for (let j = 0; j < 5; j++) {
        let a = s * (0.4 + j * 0.55);
        box(hips, k.coat, 0.187 * sin(a), 0.074, 0.144 * cos(a), 0.026, 0.078, 0.014, 0.004, 'woven', [
          0,
          a,
          0,
        ]);
      }
      pocket(hips, 0.181 * s, 0.054, 0.044, 0.093, 0.111, k.trim, k.coat, s * 1.27);
    }
    buckle(hips, 0, 0.076, 0.148, 0.073, 0.046, k.metal);
  }
  batch(hips);
  yield;
  for (let l of r.sides) {
    leg(l.thigh, l.calf, l.foot, l.toe, k, l.s);
    arm(l.upper, l.lower, k, l.s);
    yield;
  }
  if (k.id === 7) yield* masked(r);
  else yield* civilian(r);
  batch(body);
}
