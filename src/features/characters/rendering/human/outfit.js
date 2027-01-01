import { robe as mantle, sash, blades, hem, thunderTrim } from './attire.js';
import {
  group,
  bulb,
  box,
  rod,
  cord,
  loft,
  ring,
  fan,
  batch,
  colors,
  TAU,
  PI,
  abs,
  sin,
  cos,
  lerp,
  seed,
} from './sculpt.js';
const { gold, brass, light, iron, black, jade, leather } = colors;
// Dye, trousers, outer trim, hardware, gloves, lining
const dyes = [
  [0x1d2941, 0x182637, 0x596678, 0xb2b6bd, 0x48342c, 0x4c2631],
  [0x626548, 0x515239, 0x393e2c, 0x958663, 0x372f25, 0xa53232],
  [0x48545c, 0x353e4c, 0x333839, 0x70766a, 0x282523, 0x9f3029],
  [0xb16b24, 0x363f43, 0x4c3425, brass, 0xb48060, 0x2d424d],
  [0x77321f, 0x533321, 0x6b4124, gold, 0x673c26, 0xae2917],
  [0x393e4d, 0x43342c, 0x563322, 0x999ca6, 0x51372a, 0x43332e],
  [0x185738, 0x181e20, 0x101f1e, brass, 0xb77a53, 0x235b41],
  [0x252732, 0x24262a, 0x363236, 0x73614c, 0x241f1c, 0x171a20],
  [0x997757, 0x354555, 0x664738, brass, 0xa5684a, 0x977554],
];
export const kit = id => {
  let [coat, pants, trim, metal, glove, lining] = dyes[id];
  return {
    id,
    coat,
    pants,
    trim,
    metal,
    glove,
    lining,
    cs: id === 1 || id === 2,
    armour: id === 0 || id === 4,
    casual: id === 3 || id === 8,
    robe: id === 6 || id === 7,
    bulk: [1.02, 1, 0.91, 0.97, 0.98, 1.14, 1, 0.96, 0.97][id],
  };
};
function buckle(p, x, y, z, width, height, c = brass) {
  for (let s of [-1, 1]) {
    box(p, c, x + s * width * 0.5, y, z, 0.007, height, 0.009, 0.002, 'steel');
    box(p, c, x, y + s * height * 0.5, z, width, 0.007, 0.009, 0.002, 'steel');
  }
  box(p, c, x - 0.01, y, z + 0.004, width * 0.65, 0.006, 0.005, 0.001, 'steel');
}
function pocket(p, x, y, z, w, h, c, edge = leather, yaw = 0) {
  let o = group(p, x, y, z);
  o.rotation.y = yaw;
  box(o, c, 0, 0, 0, w, h, 0.048, 0.009, 'woven');
  box(o, edge, 0, 0.29 * h, 0.024, w * 0.98, h * 0.37, 0.014, 0.004, 'woven', [0.078, 0, 0]);
  box(o, c, 0, 0, 0.033, 0.026, h * 0.64, 0.006, 0.002, 'woven');
  bulb(o, brass, 0, -0.12 * h, 0.037, 0.006, 0.006, 0.003, 'steel');
  batch(o);
}
function scales(p, y, rx, rz, n, m, c, tint, start = -PI, end = PI) {
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      let a = start + ((i + 0.5 + (j % 2) * 0.27) * (end - start)) / n;
      let w = ((end - start) / n) * lerp(rx, rz, sin(a) ** 2);
      let k = 1 - j * 0.008;
      let x = rx * sin(a) * k,
        z = rz * cos(a) * k,
        h = y - 0.033 * j;
      box(p, (i + j) % 5 === 0 ? tint : c, x, h, z, w * 0.95, 0.044, 0.009, 0.004, 'steel', [0.09 * cos(a), a, 0]);
      if (abs(a) < 1.82)
        bulb(p, light, x + 0.006 * sin(a), h + 0.011, z + 0.006 * cos(a), 0.0027, 0.0027, 0.0027, 'glint', null, 6);
    }
}
function emblem(p, c, y, z, r) {
  bulb(p, iron, 0, y, z, r, r, 0.021, 'steel');
  for (let f of [1, 0.78]) ring(p, f === 1 ? c : gold, 0, y, z + 0.013, r * f, r * f, 0.003, 'glint', [PI / 2, 0, 0]);
  for (let j = 0; j < 10; j++) {
    let a = (j * TAU) / 10,
      x = r * sin(a),
      v = r * cos(a);
    cord(
      p,
      j % 2 ? c : gold,
      [
        [x * 0.08, y + v * 0.08, z + 0.026],
        [x * 0.48 + 0.011 * cos(a), y + v * 0.48 - 0.011 * sin(a), z + 0.024],
        [x * 0.69, y + v * 0.69, z + 0.02],
      ],
      0.003,
      'glint',
      5
    );
    bulb(p, gold, x * 0.89, y + v * 0.89, z + 0.017, 0.0032, 0.0032, 0.0032, 'glint', null, 6);
  }
  bulb(p, jade, 0, y, z + 0.027, r * 0.19, r * 0.23, 0.009, 'glint');
}
function jacket(p, k) {
  const { coat, trim, metal, lining, id, armour, cs, casual, robe, bulk } = k;
  const b = bulk;
  loft(
    p,
    coat,
    [
      [0.025, 0.153, 0.11],
      [0.07, 0.163, 0.12],
      [0.141, 0.149, 0.112],
      [0.214, 0.155, 0.116],
      [0.297, 0.16, 0.123],
      [0.381, 0.186, 0.138, 0.009],
      [0.458, 0.204, 0.137, 0.009],
      [0.504, 0.214, 0.113],
      [0.54, 0.203, 0.084],
      [0.58, 0.102, 0.075],
      [0.6, 0.065, 0.066],
    ],
    'woven',
    0.005,
    40,
    (v, a, t) => {
      v[0] *= b;
      v[2] *= b;
      v[1] += 0.007 * sin(a * 3) * sin(PI * t);
    }
  );
  loft(
    p,
    cs ? trim : lining,
    [
      [0.542, 0.13, 0.089],
      [0.57, 0.093, 0.081],
      [0.602, 0.082, 0.079],
      [0.616, 0.077, 0.074],
    ],
    'silk',
    0.002
  );
  if (armour) {
    scales(p, 0.35, 0.179, 0.144, 25, 6, trim, k.rank ? metal : id === 4 ? 0x945f2d : 0x687181);
    loft(
      p,
      trim,
      [
        [0.32, 0.167, 0.148],
        [0.37, 0.19, 0.156],
        [0.444, 0.218, 0.151],
        [0.49, 0.209, 0.137],
        [0.537, 0.146, 0.106],
        [0.55, 0.092, 0.083],
      ],
      'steel'
    );
    for (let s of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        let y = 0.46 - j * 0.028;
        cord(
          p,
          j % 2 ? metal : gold,
          [
            [0, y - 0.038, 0.164],
            [s * 0.087, y - 0.017, 0.15],
            [s * 0.166, y + 0.012, 0.096],
            [s * 0.193, y + 0.051, 0.032],
          ],
          0.004,
          'glint'
        );
      }
      cord(
        p,
        metal,
        [
          [s * 0.167, 0.538, 0.048],
          [s * 0.115, 0.508, 0.123],
          [s * 0.054, 0.496, 0.145],
          [0, 0.463, 0.16],
        ],
        0.009,
        'steel'
      );
      for (let j = 0; j < 6; j++)
        bulb(p, gold, s * (0.052 + 0.018 * j), 0.502, 0.145 - j * 0.01, 0.005, 0.005, 0.006, 'glint');
    }
    emblem(p, metal, 0.413, 0.16, 0.073);
    emblem(p, metal, 0.408, -0.152, 0.061);
  } else if (cs) {
    box(p, trim, 0, 0.342, 0.139, 0.306, 0.307, 0.087, 0.036, 'woven');
    box(p, trim, 0, 0.342, -0.136, 0.292, 0.313, 0.093, 0.034, 'woven');
    for (let s of [-1, 1]) {
      box(p, trim, s * 0.124, 0.525, 0, 0.076, 0.057, 0.211, 0.025, 'woven');
      box(p, metal, s * 0.124, 0.496, 0.108, 0.066, 0.082, 0.044, 0.011, 'woven', [-0.35, 0, 0]);
      buckle(p, s * 0.124, 0.506, 0.135, 0.05, 0.034, black);
      for (let j = 0; j < 4; j++) box(p, trim, s * 0.168, 0.23 + 0.035 * j, 0, 0.037, 0.027, 0.219, 0.006, 'woven');
    }
    for (let j = 0; j < 6; j++)
      for (let s of [-1, 1]) box(p, metal, 0, 0.229 + 0.04 * j, 0.183 * s, 0.282, 0.021, 0.009, 0.003, 'woven');
    for (let i = -1; i <= 1; i++) pocket(p, 0.093 * i, 0.278, 0.209, 0.083, 0.153, trim, metal);
    box(p, black, 0.074, 0.405, 0.204, 0.055, 0.108, 0.038);
    rod(p, black, [0.079, 0.45, 0.205], [0.083, 0.598, 0.188], 0.006, 0.004, 'leather');
    box(p, lining, -0.057, 0.419, 0.192, 0.125, 0.045, 0.007, 0.004, 'woven');
    for (let i = 0; i < 3; i++)
      box(p, 0xe6dfc1, -0.077 + 0.019 * i, 0.418, 0.196, 0.009, 0.024, 0.002, 0, 'woven', [0, 0, -0.3]);
    pocket(p, 0, 0.35, -0.19, 0.196, 0.233, trim, metal);
  } else if (casual) {
    for (let s of [-1, 1]) {
      if (id === 3) {
        cord(
          p,
          trim,
          [
            [s * 0.112, 0.23, 0.094],
            [s * 0.136, 0.39, 0.109],
            [s * 0.143, 0.51, 0.094],
            [s * 0.136, 0.549, 0],
            [s * 0.131, 0.48, -0.126],
            [s * 0.098, 0.315, -0.112],
          ],
          0.024,
          'woven'
        );
        box(p, iron, s * 0.135, 0.419, 0.132, 0.039, 0.05, 0.017, 0.005, 'leather');
        pocket(p, s * 0.084, 0.252, 0.116, 0.091, 0.099, trim, coat);
      } else {
        pocket(p, s * 0.092, 0.364, 0.12, 0.117, 0.117, coat, trim);
        fan(
          p,
          trim,
          [
            [0.07 * s, 0.57],
            [0.127 * s, 0.498],
            [0.069 * s, 0.466],
            [0, 0.512],
          ],
          0.098,
          0.008,
          'woven'
        );
      }
    }
    if (id === 3) {
      box(p, trim, 0, 0.354, -0.165, 0.278, 0.376, 0.15, 0.046, 'woven');
      pocket(p, 0, 0.307, -0.239, 0.245, 0.19, lining, trim, PI);
      for (let s of [-1, 1]) box(p, black, 0.102 * s, 0.34, -0.267, 0.029, 0.311, 0.016, 0.005, 'woven');
      rod(p, lining, [-0.182, 0.508, -0.189], [0.182, 0.508, -0.189], 0.072, 0.072, 'woven', 28);
      for (let s of [-1, 1])
        rod(p, leather, [0.097 * s, 0.508, -0.189], [0.13 * s, 0.508, -0.189], 0.076, 0.076, 'leather');
    }
    cord(
      p,
      trim,
      [
        [0, 0.579, 0.082],
        [0, 0.451, 0.153],
        [0, 0.363, 0.148],
        [0, 0.17, 0.123],
        [0, 0.041, 0.119],
      ],
      0.004,
      'woven'
    );
    for (let j = 0; j < 6; j++)
      bulb(p, brass, 0.01, 0.211 + j * 0.058, 0.126 + 0.025 * sin(j * 0.6), 0.006, 0.006, 0.003, 'steel');
  } else if (id === 6) {
    mantle(p);
  } else if (robe) {
    for (let s of [-1, 1]) {
      let line = [
        [s * 0.075, 0.576, 0.071],
        [s * 0.059, 0.517, 0.115],
        [0, 0.421, 0.154],
        [-s * 0.079, 0.305, 0.122],
        [-s * 0.142, 0.195, 0.061],
      ];
      cord(p, trim, line, 0.019, 'woven');
      cord(
        p,
        lining,
        line.map(([x, y, z]) => [x - 0.016 * s, y, z + 0.016]),
        0.004,
        'silk'
      );
    }
    if (id === 7) pocket(p, 0.14, 0.238, 0.087, 0.103, 0.148, leather, trim, 0.46);
  } else {
    loft(
      p,
      iron,
      [
        [0.136, 0.19, 0.153],
        [0.289, 0.21, 0.165],
        [0.499, 0.225, 0.17],
        [0.522, 0.193, 0.137],
      ],
      'steel'
    );
    scales(p, 0.466, 0.224, 0.172, 28, 9, iron, 0x5c6973);
    for (let s of [-1, 1]) {
      cord(
        p,
        trim,
        [
          [s * 0.123, 0.536, 0.095],
          [0, 0.354, 0.174],
          [-s * 0.165, 0.212, 0.107],
        ],
        0.028,
        'leather'
      );
      bulb(p, metal, s * 0.119, 0.497, 0.144, 0.055, 0.052, 0.021, 'steel');
      ring(p, gold, s * 0.119, 0.497, 0.164, 0.043, 0.043, 0.004, 'glint', [PI / 2, 0, 0]);
    }
  }
  if (id === 5) thunderTrim(p);
  if (id === 7 || id === 4 || id === 5) {
    let fur = false,
      shade = id === 7 ? 0x1b202b : id === 5 ? 0x233142 : lining;
    loft(
      p,
      shade,
      [
        [0.456, 0.243, 0.158],
        [0.49, 0.244, 0.164],
        [0.528, 0.23, 0.146],
        [0.566, 0.173, 0.129],
        [0.588, 0.131, 0.124],
        [0.607, 0.087, 0.09],
      ],
      'woven',
      0.008,
      60,
      (v, a, t) => {
        v[1] += (1 - t) * (0.021 * sin(3 * a) + 0.036 * cos(a) - 0.041 * abs(sin(a)));
      }
    );
    let rng = seed(id);
    if (id === 7)
      for (let j = 0; j < (fur ? 570 : 170); j++) {
        let a = rng() * TAU,
          w = rng(),
          r = 0.142 + w * 0.112;
        let x = sin(a) * r,
          y = 0.575 - 0.098 * w,
          z = cos(a) * (0.11 + w * 0.052),
          ext = (fur ? 0.041 : 0.018) + rng() * (fur ? 0.068 : 0.06);
        rod(
          p,
          fur ? [0x4e4036, 0x76604f, 0x2f2824][j % 3] : shade,
          [x, y, z],
          [x * 1.11 + 0.014 * rng(), y - ext, z * 1.14],
          fur ? 0.014 : 0.003,
          0,
          'woven',
          5
        );
      }
  }
  batch(p);
}
function waist(p, k) {
  const { coat, trim, pants, metal, id, armour, cs } = k;
  loft(
    p,
    pants,
    [
      [-0.09, 0.117, 0.087],
      [-0.046, 0.175, 0.128],
      [0.028, 0.185, 0.129],
      [0.082, 0.169, 0.124],
      [0.151, 0.149, 0.118],
    ],
    'woven',
    0.006
  );
  loft(
    p,
    leather,
    [
      [0.05, 0.177, 0.131],
      [0.065, 0.179, 0.135],
      [0.13, 0.173, 0.129],
      [0.14, 0.162, 0.124],
    ],
    'leather',
    0.001
  );
  for (let y of [0.063, 0.132]) ring(p, armour ? metal : trim, 0, y, 0, 0.176, 0.133, 0.005, 'leather');
  if (armour || id === 5) emblem(p, metal, 0.102, 0.141, 0.055);
  else buckle(p, 0, 0.096, 0.14, 0.076, 0.056, metal);
  for (let s of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      let a = s * (0.4 + j * 0.44);
      box(
        p,
        armour ? metal : trim,
        0.176 * sin(a),
        0.096,
        0.134 * cos(a),
        armour ? 0.058 : 0.025,
        0.076,
        0.013,
        0.006,
        armour ? 'steel' : 'woven',
        [0, a, 0]
      );
      bulb(p, gold, 0.187 * sin(a), 0.095, 0.143 * cos(a), 0.004, 0.005, 0.004, 'steel');
    }
    if (id === 3) pocket(p, s * 0.124, 0.043, -0.1, 0.074, 0.098, trim, coat, s * 2.39);
    if (cs || id === 7) pocket(p, s * 0.181, 0.028, 0.036, 0.081, 0.11, trim, coat, s * 1.28);
  }
  if (id === 6) {
    sash(p);
    blades(p);
  }
  batch(p);
}
function leg(thigh, calf, foot, toe, k, s) {
  const { pants, metal, trim, coat, id, armour, robe, cs } = k;
  const boot = cs ? 0x594a39 : id === 8 ? 0x493a2e : 0x2e2524;
  loft(
    thigh,
    pants,
    [
      [0.071, 0.048, 0.067],
      [0.026, 0.092, 0.105],
      [-0.05, 0.103, 0.12],
      [-0.147, 0.101, 0.116],
      [-0.256, 0.092, 0.098, 0.008],
      [-0.343, 0.079, 0.085],
      [-0.401, 0.077, 0.08],
      [-0.448, 0.073, 0.075],
      [-0.488, 0.04, 0.05],
    ],
    'woven',
    0.006
  );
  if (id === 6) {
    hem(thigh, s);
  } else if (armour || robe || id === 5) {
    let end = armour ? -0.359 : robe ? -0.418 : -0.33;
    loft(
      thigh,
      coat,
      [
        [0.062, 0.104, 0.128],
        [-0.053, 0.124, 0.145],
        [-0.13, 0.132, 0.151],
        [end + 0.022, 0.118, 0.131],
        [end, 0.116, 0.129],
        [end - 0.004, 0.071, 0.075],
      ],
      'woven',
      0.006,
      36,
      (v, a, t) => {
        v[0] += s * 0.018 * t;
        v[1] -= 0.03 * sin(a) * s * t;
      }
    );
    ring(thigh, k.lining, 0.016 * s, end, 0, 0.117, 0.132, 0.005, 'silk', [0, 0, -s * 0.23]);
    if (armour) {
      let a = group(thigh, s * 0.019, -0.008, 0);
      a.rotation.y = s * 0.41;
      scales(a, -0.027, 0.15, 0.167, 11, 8, trim, k.rank ? metal : id === 4 ? 0xb47636 : 0x737376, -1.22, 1.22);
      for (let b of [-1, 1])
        cord(
          a,
          metal,
          [
            [b * 0.117, 0, 0.079],
            [b * 0.114, -0.133, 0.059],
            [b * 0.109, -0.29, 0.044],
          ],
          0.006
        );
      batch(a);
    }
  } else if (cs || id === 3) {
    pocket(thigh, s * 0.092, -0.216, 0, 0.137, 0.166, trim, pants, s * 1.57);
    ring(thigh, trim, 0, -0.305, 0, 0.086, 0.094, 0.009, 'woven');
  }
  loft(
    calf,
    pants,
    [
      [0.046, 0.041, 0.046],
      [0.005, 0.07, 0.074],
      [-0.062, 0.074, 0.073],
      [-0.153, 0.078, 0.084, -0.012],
      [-0.224, 0.069, 0.075, -0.013],
      [-0.303, 0.061, 0.068, -0.01],
      [-0.391, 0.054, 0.062],
      [-0.431, 0.047, 0.058],
    ],
    'woven',
    0.006
  );
  if (armour || cs) {
    bulb(calf, black, 0, -0.015, 0.057, 0.073, 0.101, 0.038);
    bulb(calf, armour ? iron : trim, 0, -0.011, 0.078, 0.065, 0.079, 0.031, armour ? 'steel' : 'woven');
    for (let i of [-1, 1]) bulb(calf, brass, 0.05 * i, -0.013, 0.101, 0.005, 0.005, 0.005, 'steel');
  }
  let height = armour || id === 5 ? 0.297 : cs ? 0.192 : 0.098;
  loft(
    calf,
    boot,
    [
      [-0.426 + height, 0.073, 0.079, -0.008],
      [-0.446 + height, 0.076, 0.082, -0.01],
      [-0.382, 0.056, 0.068],
      [-0.441, 0.056, 0.067],
    ],
    'leather',
    0.003
  );
  if (armour) {
    for (let s of [-1, 1])
      cord(
        calf,
        metal,
        [
          [0, 0.05, 0.101],
          [s * 0.047, 0.01, 0.108],
          [s * 0.036, -0.059, 0.106],
          [0, -0.082, 0.087],
        ],
        0.004
      );
    fan(
      calf,
      iron,
      [
        [0, -0.061],
        [0.056, -0.14],
        [0.036, -0.371],
        [0, -0.411],
        [-0.036, -0.371],
        [-0.056, -0.14],
      ],
      0.064,
      0.009
    );
    for (let j of [-1, 1])
      cord(
        calf,
        metal,
        [
          [0, -0.071, 0.084],
          [j * 0.051, -0.134, 0.077],
          [j * 0.029, -0.354, 0.077],
          [0, -0.406, 0.081],
        ],
        0.004
      );
  }
  for (let j = 0; j < 3; j++)
    ring(
      calf,
      armour ? gold : trim,
      0,
      -0.441 + height - j * 0.024,
      -0.009,
      0.074 - j * 0.003,
      0.08 - j * 0.003,
      0.004,
      'leather'
    );
  loft(
    foot,
    boot,
    [
      [0.042, 0.053, 0.065],
      [0.012, 0.055, 0.092, 0.025],
      [-0.041, 0.06, 0.12, 0.05],
      [-0.065, 0.06, 0.121, 0.053],
    ],
    'leather',
    0.002
  );
  box(foot, black, 0, -0.068, 0.045, 0.127, 0.034, 0.222, 0.014);
  for (let j = 0; j < 4; j++)
    cord(
      foot,
      trim,
      [
        [-0.04, 0.025 - 0.012 * j, 0.061 + 0.019 * j],
        [0, 0.022 - 0.008 * j, 0.081 + 0.018 * j],
        [0.04, 0.018 - 0.012 * j, 0.064 + 0.022 * j],
      ],
      0.004,
      'woven'
    );
  bulb(toe, boot, 0, 0.022, 0.021, 0.061, 0.045, 0.068);
  box(toe, black, 0, -0.006, 0.021, 0.128, 0.031, 0.113, 0.015);
  for (let o of [thigh, calf, foot, toe]) batch(o);
}
function arm(upper, lower, k, s) {
  const { coat, lining, trim, id, metal, armour, cs } = k;
  loft(
    upper,
    coat,
    [
      [0.057, 0.002, 0.002],
      [0.049, 0.027, 0.034],
      [0.027, 0.057, 0.069],
      [-0.023, 0.077, 0.083],
      [-0.072, 0.076, 0.084],
      [-0.137, 0.069, 0.076],
      [-0.208, 0.065, 0.069],
      [-0.271, 0.061, 0.064],
      [-0.318, 0.057, 0.062],
      [-0.359, 0.039, 0.046],
    ],
    'woven',
    0.005
  );
  if (armour) {
    for (let j = 0; j < 4; j++) {
      let y = 0.088 - j * 0.05,
        r = 0.086 + j * 0.003;
      loft(
        upper,
        j % 2 ? trim : iron,
        [
          [y + 0.004, 0.001, 0.001],
          [y, 0.03, 0.045],
          [y - 0.038, r, r + 0.012],
          [y - 0.07, r + 0.007, r + 0.016],
        ],
        'steel',
        0,
        36,
        (v, a) => {
          v[1] += sin(a) * 0.022 * s;
          v[0] += s * 0.018;
        }
      );
      ring(upper, j === 0 ? gold : metal, 0.018 * s, y - 0.069, 0, r + 0.006, r + 0.016, 0.004, 'glint', [
        0,
        0,
        0.22 * s,
      ]);
    }
    bulb(upper, trim, s * 0.103, 0.013, 0, 0.032, 0.062, 0.069, 'steel');
    bulb(upper, iron, s * 0.126, 0.018, 0, 0.02, 0.043, 0.048, 'steel');
    bulb(upper, gold, s * 0.142, 0.02, 0, 0.011, 0.021, 0.021, 'glint');
  } else if (cs) {
    loft(
      upper,
      lining,
      [
        [-0.103, 0.082, 0.089],
        [-0.141, 0.079, 0.086],
        [-0.171, 0.077, 0.079],
      ],
      'woven',
      0.002
    );
    box(upper, black, s * 0.071, -0.217, 0, 0.012, 0.058, 0.088);
    for (let j = -1; j <= 1; j++)
      box(upper, 0xe9d3ac, s * 0.079, -0.215, j * 0.017, 0.003, 0.036, 0.009, 0, 'woven', [0.36, 0, 0]);
  }
  loft(
    lower,
    coat,
    [
      [0.052, 0.001, 0.001],
      [0.043, 0.047, 0.046],
      [0, 0.059, 0.06],
      [-0.06, 0.062, 0.063],
      [-0.115, 0.056, 0.058],
      [-0.197, 0.047, 0.052],
      [-0.255, 0.041, 0.044],
      [-0.293, 0.037, 0.039],
    ],
    'woven',
    0.004
  );
  if (armour || cs || id === 5 || id === 6) {
    loft(
      lower,
      trim,
      [
        [-0.067, 0.064, 0.068],
        [-0.081, 0.066, 0.067],
        [-0.249, 0.047, 0.048],
        [-0.277, 0.047, 0.046],
      ],
      armour ? 'steel' : 'leather',
      0.001
    );
    for (let j = 0; j < 4; j++) {
      let r = 0.065 - 0.006 * j;
      ring(
        lower,
        armour ? metal : leather,
        0,
        -0.087 - 0.057 * j,
        0,
        r,
        r + 0.003,
        0.005,
        armour ? 'glint' : 'leather'
      );
    }
    if (armour)
      for (let i = 0; i < 5; i++) {
        let a = s * PI * 0.5 + (i - 2) * 0.65;
        rod(
          lower,
          i % 2 ? gold : iron,
          [0.063 * sin(a), -0.084, 0.069 * cos(a)],
          [0.049 * sin(a), -0.261, 0.047 * cos(a)],
          0.005,
          0.004
        );
      }
  }
  if (cs) bulb(lower, trim, 0, -0.004, -0.051, 0.056, 0.067, 0.028, 'leather');
  for (let o of [upper, lower]) batch(o);
}
export function* dress(r) {
  const k = r.k;
  waist(r.hips, k);
  yield;
  jacket(r.body, k);
  yield;
  for (let l of r.sides) {
    leg(l.thigh, l.calf, l.foot, l.toe, k, l.s);
    arm(l.upper, l.lower, k, l.s);
    yield;
  }
}
