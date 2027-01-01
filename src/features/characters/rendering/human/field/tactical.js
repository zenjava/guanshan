import * as T from 'three';
import {
  group,
  mesh,
  bulb,
  box,
  rod,
  cord,
  loft,
  fan,
  surface,
  batch,
  TAU,
  PI,
  abs,
  sin,
  cos,
  max,
  lerp,
} from '../sculpt.js';
import { arm, leg, buckle, pocket } from '../outfit.js';
import { camouflage } from './fabrics.js';
import { crowdRifle } from '../../../../equipment/rendering/equipment-models.js';
const black = 0x212426,
  rubber = 0x191b1b,
  titanium = 0x898680,
  metal = 0x525653,
  steel = 0x454745,
  red = 0xbd4528;
const ss = [-1, 1];
function helmet(o, k) {
  const { id, camo, trim } = k,
    scout = id === 2;
  const p = group(o),
    fabric = scout ? 0x34404a : 0x736a50,
    edge = scout ? 0x525e63 : 0xa19a76;
  // High-cut helmet. The shell edge follows the temples and dips behind the ears.
  const cap = (u, v) => {
    let a = TAU * u,
      t = v * PI * 0.5,
      r = cos(t),
      d = cos(a);
    let drop = 0.067 * max(0, -d) ** 1.18 + 0.008 * sin(a) ** 2;
    let px = 0.106 * r * (1 + 0.025 * sin(6 * a) * r);
    let py = 0.145 + 0.113 * sin(t) - drop * r + 0.003 * sin(4 * a) * r;
    let pz = (0.123 + 0.005 * d) * r;
    return [px * sin(a), py, pz * cos(a) - 0.009 - 0.009 * v, u * 1.6, v * 0.9];
  };
  mesh(p, surface(80, 26, cap), 0xffffff, camo);
  const line = (start, end, t, n = 24) =>
    Array.from({ length: n + 1 }, (_, i) => cap(lerp(start, end, i / n), t).slice(0, 3));
  cord(p, rubber, line(0, 1, 0.004, 70), 0.006, 'leather', 7, 1);
  cord(p, edge, line(0, 1, 0.049, 70), 0.0017, 'woven', 5, 1);
  for (let s of ss) {
    const seam = Array.from({ length: 26 }, (_, i) =>
      cap(s * (0.078 + 0.016 * sin(i * 0.15)), i * 0.038).slice(0, 3)
    );
    cord(p, fabric, seam, 0.0033, 'woven', 6, 1);
    const back = Array.from({ length: 26 }, (_, i) =>
      cap(s * (0.4 - 0.003 * sin(i * 0.28)), i * 0.038).slice(0, 3)
    );
    cord(p, fabric, back, 0.0033, 'woven', 6, 1);
    // Side rail, captive screws and the headset cradle.
    const rail = group(p, s * 0.104, 0.159, -0.012);
    rail.rotation.x = -0.035;
    box(rail, rubber, 0, 0, 0, 0.014, 0.032, 0.139, 0.008);
    box(rail, fabric, 0.008 * s, 0.002, 0, 0.01, 0.024, 0.132, 0.004, 'woven');
    box(rail, black, 0.013 * s, 0, -0.005, 0.004, 0.005, 0.107, 0.001);
    for (let j = -3; j <= 3; j++)
      box(rail, edge, s * 0.013, 0.008, 0.017 * j, 0.006, 0.006, 0.007, 0.001, 'steel');
    for (let z of [-0.055, 0.053])
      rod(rail, titanium, [s * 0.014, -0.002, z], [s * 0.017, -0.002, z], 0.004, 0.004, 'steel', 7);
    batch(rail);
    bulb(p, rubber, 0.095 * s, 0.096, -0.006, 0.022, 0.056, 0.047);
    bulb(p, fabric, 0.11 * s, 0.095, -0.006, 0.022, 0.048, 0.041, 'woven');
    box(p, black, s * 0.128, 0.094, -0.004, 0.012, 0.046, 0.041, 0.006);
    for (let j = -2; j <= 2; j++)
      box(p, edge, s * 0.135, 0.093 + 0.006 * j, -0.004, 0.002, 0.0018, 0.021, 0.0005, 'steel');
    for (let v of ss)
      cord(
        p,
        metal,
        [
          [s * 0.118, 0.158, -0.006],
          [s * 0.127, 0.143, 0.029 * v],
          [s * 0.122, 0.096, 0.037 * v],
        ],
        0.0025,
        'steel'
      );
    for (let v of ss) bulb(p, titanium, 0.125 * s, 0.096, 0.037 * v, 0.004, 0.004, 0.004, 'steel', null, 8);
    cord(
      p,
      trim,
      [
        [s * 0.096, 0.126, 0.031],
        [s * 0.079, 0.073, 0.042],
        [s * 0.052, 0.024, 0.049],
        [s * 0.026, 0.004, 0.071],
        [0, -0.002, 0.073],
      ],
      0.0075,
      'woven'
    );
    cord(
      p,
      trim,
      [
        [s * 0.097, 0.12, -0.03],
        [s * 0.088, 0.066, -0.012],
        [s * 0.065, 0.041, 0.041],
      ],
      0.007,
      'woven'
    );
    box(p, rubber, s * 0.067, 0.046, 0.044, 0.016, 0.022, 0.014, 0.003, 'leather', [0.2, 0.4 * s, -0.53 * s]);
    box(p, metal, s * 0.068, 0.043, 0.051, 0.015, 0.005, 0.008, 0.002, 'steel', [0.2, 0.4 * s, -0.53 * s]);
    // Vented mesh panels on the rear quarter.
    mesh(
      p,
      surface(14, 7, (u, v) => {
        let a = s * (0.267 + 0.125 * u),
          pt = cap(a, 0.19 + 0.202 * v);
        pt[0] *= 1.015;
        pt[1] += 0.0013;
        pt[2] *= 1.018;
        return pt;
      }),
      fabric,
      'woven'
    );
  }
  // Thin curved safety lenses. Keep the iris readable in the shade.
  const lens = (u, t) => {
    let a = (u - 0.5) * 2.14,
      b = abs(sin(a));
    return [
      0.093 * sin(a),
      0.117 +
        0.0035 * b +
        lerp(-0.025 + 0.021 * Math.exp((-b * b) / 0.021) + 0.009 * b ** 4, 0.019 - 0.005 * b, t),
      0.112 * cos(a) + 0.007 - 0.004 * t,
    ];
  };
  const visor = new T.Mesh(
    surface(60, 8, lens),
    new T.MeshPhysicalMaterial({
      color: scout ? 0x7dacc0 : 0xe1b265,
      transparent: true,
      opacity: scout ? 0.16 : 0.12,
      roughness: 0.16,
      metalness: 0.28,
      depthWrite: false,
      side: T.DoubleSide,
      envMapIntensity: 0.43,
    })
  );
  visor.renderOrder = 34;
  p.add(visor);
  for (let t of [0, 1])
    cord(
      p,
      black,
      Array.from({ length: 51 }, (_, i) => lens(i / 50, t)),
      t ? 0.0036 : 0.0019,
      'leather',
      6,
      1
    );
  for (let s of ss) {
    const a = (s + 1) / 2;
    cord(
      p,
      black,
      [lens(a, 0), lens(a, 0.5), lens(a, 1), [0.094 * s, 0.132, 0.014], [0.093 * s, 0.118, -0.026]],
      0.0045,
      'leather'
    );
    box(p, edge, 0.085 * s, 0.128, 0.055, 0.007, 0.005, 0.014, 0.001, 'steel', [0, s * 0.24, 0]);
  }
  // Helmet shroud and low-profile light.
  const mount = group(p, 0, 0.184, 0.111);
  mount.rotation.x = -0.34;
  box(mount, black, 0, 0, 0, 0.059, 0.061, 0.012, 0.006);
  box(mount, fabric, 0, 0, 0.006, 0.044, 0.053, 0.01, 0.004);
  box(mount, rubber, 0, 0.001, 0.012, 0.03, 0.033, 0.006, 0.002);
  for (let s of ss) {
    box(mount, metal, s * 0.018, 0, 0.015, 0.004, 0.036, 0.007, 0.002, 'steel');
    for (let j of ss) bulb(mount, titanium, s * 0.02, 0.023 * j, 0.011, 0.003, 0.003, 0.002, 'steel', null, 9);
  }
  box(mount, fabric, 0, -0.012, 0.016, 0.029, 0.006, 0.004, 0.001);
  box(mount, steel, 0, 0.012, 0.016, 0.027, 0.005, 0.004, 0.001, 'steel');
  batch(mount);
  box(p, fabric, 0, 0.155, -0.138, 0.11, 0.055, 0.023, 0.008, 'woven', [0.35, 0, 0]);
  for (let s of ss)
    box(p, rubber, 0.034 * s, 0.156, -0.149, 0.018, 0.058, 0.011, 0.003, 'leather', [0.35, 0, 0]);
  cord(
    p,
    rubber,
    [
      [-0.124, 0.094, 0.021],
      [-0.111, 0.066, 0.069],
      [-0.076, 0.056, 0.102],
      [-0.044, 0.05, 0.117],
    ],
    0.0029
  );
  bulb(p, black, -0.036, 0.051, 0.117, 0.015, 0.009, 0.009, 'woven', null, 16);
  for (let i = 0; i < 3; i++) box(p, metal, -0.043 + i * 0.006, 0.05, 0.126, 0.002, 0.007, 0.001, 0.0002);
  if (scout) {
    rod(p, rubber, [0.115, 0.166, 0.009], [0.115, 0.166, 0.093], 0.012, 0.012, 'steel', 18);
    rod(p, edge, [0.115, 0.166, 0.082], [0.115, 0.166, 0.098], 0.014, 0.013, 'steel');
    rod(p, 0x7ca9a9, [0.115, 0.166, 0.098], [0.115, 0.166, 0.099], 0.01, 0.01, 'glint');
  }
  batch(p);
}
function patch(g, k, x, y, z) {
  const { lining, id } = k;
  box(g, black, x, y, z, 0.111, 0.043, 0.008, 0.004, 'woven');
  box(g, lining, x, y, z + 0.004, 0.102, 0.035, 0.006, 0.003, 'woven');
  for (let i = 0; i < (id === 1 ? 2 : 3); i++)
    box(
      g,
      0xf6e5c3,
      x + (i - (id === 1 ? 0.5 : 1)) * 0.022,
      y,
      z + 0.009,
      0.009,
      0.023,
      0.002,
      0,
      'woven',
      [0, 0, -0.4]
    );
}
function mag(p, i, k) {
  let o = group(p, 0.083 * i, 0.262, 0.187 - 0.006 * abs(i));
  o.rotation.y = 0.11 * i;
  const { trim, metal, coat } = k;
  box(o, black, 0, 0.035, 0, 0.067, 0.128, 0.035, 0.007);
  for (let s of ss) box(o, steel, 0.024 * s, 0.076, 0.018, 0.003, 0.036, 0.004, 0.001);
  box(o, metal, 0, 0.086, 0.002, 0.066, 0.018, 0.041, 0.004, 'woven');
  box(o, trim, 0, -0.004, 0.002, 0.079, 0.134, 0.051, 0.009, 'woven');
  for (let j = 0; j < 3; j++) {
    box(o, coat, 0, -0.044 + 0.034 * j, 0.028, 0.075, 0.021, 0.01, 0.003, 'woven');
    for (let z of ss) box(o, metal, 0, -0.044 + 0.034 * j + 0.008 * z, 0.034, 0.072, 0.0013, 0.002, 0, 'woven');
  }
  cord(
    o,
    black,
    [
      [-0.026, 0.044, 0.031],
      [-0.029, 0.101, 0.013],
      [0.024, 0.101, 0.013],
      [0.026, 0.044, 0.031],
    ],
    0.0028,
    'leather'
  );
  box(o, trim, 0, 0.094, 0.026, 0.022, 0.034, 0.009, 0.003, 'woven', [0.37, 0, 0]);
  batch(o);
}
function vest(p, k) {
  const { id, trim, coat, metal, camo, bulk: b } = k;
  loft(
    p,
    0xffffff,
    [
      [0.048, 0.15, 0.106],
      [0.12, 0.162, 0.122],
      [0.228, 0.167, 0.119],
      [0.34, 0.182, 0.131],
      [0.427, 0.203, 0.13, 0.008],
      [0.485, 0.218, 0.118],
      [0.529, 0.229, 0.096],
      [0.557, 0.205, 0.073],
      [0.582, 0.097, 0.074],
      [0.606, 0.065, 0.066],
    ],
    camo,
    0.0046,
    46,
    (v, a, t) => {
      v[0] *= b;
      v[1] += 0.006 * sin(a * 3) * sin(PI * t);
    }
  );
  loft(
    p,
    trim,
    [
      [0.536, 0.118, 0.092],
      [0.563, 0.107, 0.091],
      [0.591, 0.087, 0.083],
      [0.612, 0.08, 0.078],
    ],
    'woven',
    0.0038
  );
  const plate = s => {
    let g = group(p);
    g.rotation.y = s < 0 ? PI : 0;
    const outline = [
      [-0.122, 0.164],
      [-0.153, 0.19],
      [-0.153, 0.417],
      [-0.099, 0.5],
      [0.099, 0.5],
      [0.153, 0.417],
      [0.153, 0.19],
      [0.122, 0.164],
    ];
    fan(g, trim, outline, 0.097, 0.062, 'woven', 0.007);
    cord(
      g,
      metal,
      [...outline, outline[0]].map(([x, y]) => [x, y, 0.165]),
      0.002,
      'woven',
      5,
      3
    );
    for (let row = 0; row < 8; row++) {
      let y = 0.2 + 0.036 * row,
        w = row === 7 ? 0.184 : row === 6 ? 0.224 : 0.28;
      box(g, coat, 0, y, 0.168, w, 0.022, 0.008, 0.002, 'woven');
      for (let i = -3; i <= 3; i++) {
        let x = i * 0.041;
        if (abs(x) > w * 0.49) continue;
        box(g, trim, x, y, 0.173, 0.004, 0.023, 0.002, 0, 'woven');
      }
    }
    batch(g);
  };
  plate(1);
  plate(-1);
  for (let s of ss) {
    for (let j = 0; j < 4; j++)
      box(p, trim, s * 0.169, 0.214 + j * 0.035, 0, 0.034, 0.028, 0.234, 0.007, 'woven');
    bulb(p, 0xffffff, 0.169 * s, 0.507, -0.018, 0.093, 0.064, 0.102, camo, [0, 0, -0.219 * s], 23);
    box(p, trim, s * 0.163, 0.551, -0.002, 0.097, 0.034, 0.083, 0.017, 'woven', [0.015, 0, -0.36 * s]);
    box(p, metal, s * 0.174, 0.564, -0.002, 0.07, 0.008, 0.051, 0.004, 'woven', [0.015, 0, -0.36 * s]);
    const path = [
      [0.098 * s, 0.462, -0.139],
      [0.126 * s, 0.536, -0.081],
      [0.122 * s, 0.56, 0],
      [0.125 * s, 0.53, 0.101],
      [0.113 * s, 0.434, 0.148],
    ];
    for (let j = -2; j <= 2; j++)
      cord(
        p,
        j === 0 ? trim : coat,
        path.map(([x, y, z]) => [x + j * 0.012, y, z]),
        0.013,
        'woven'
      );
    box(p, metal, 0.121 * s, 0.507, 0.125, 0.063, 0.067, 0.035, 0.009, 'woven', [-0.43, 0, 0]);
    buckle(p, 0.121 * s, 0.493, 0.145, 0.045, 0.031, black);
    box(p, black, s * 0.126, 0.392, 0.167, 0.029, 0.087, 0.021, 0.004);
    for (let j of ss) box(p, metal, s * 0.126, 0.392 + 0.028 * j, 0.178, 0.022, 0.005, 0.004, 0.001, 'steel');
  }
  patch(p, k, -0.041, 0.419, 0.176);
  for (let i = -1; i <= 1; i++) mag(p, i, k);
  // Push-to-talk and cabling, with a separate rear hydration pack.
  box(p, black, 0.077, 0.428, 0.186, 0.054, 0.077, 0.032, 0.009);
  for (let i = -2; i <= 2; i++) box(p, metal, 0.077, 0.431 + 0.008 * i, 0.203, 0.04, 0.0025, 0.003, 0.0004);
  bulb(p, red, 0.077, 0.404, 0.204, 0.004, 0.004, 0.002, 'leather', null, 8);
  cord(
    p,
    black,
    [
      [0.078, 0.461, 0.189],
      [0.061, 0.502, 0.157],
      [0.095, 0.571, 0.041],
      [0.103, 0.565, -0.062],
      [0.117, 0.483, -0.143],
    ],
    0.0045,
    'leather'
  );
  box(p, trim, 0.009, 0.332, -0.19, 0.217, 0.309, 0.112, 0.043, 'woven');
  pocket(p, 0.01, 0.283, -0.249, 0.179, 0.184, coat, trim, PI);
  for (let s of ss) box(p, metal, s * 0.073, 0.34, -0.264, 0.017, 0.239, 0.009, 0.004, 'woven');
  for (let i = 0; i < 5; i++)
    box(p, trim, 0.005, 0.216 + i * 0.026, -0.283, 0.168, 0.014, 0.007, 0.002, 'woven');
  if (id === 1) {
    box(p, rubber, 0.135, 0.37, -0.185, 0.055, 0.201, 0.059, 0.012);
    rod(p, black, [0.135, 0.465, -0.181], [0.159, 0.658, -0.25], 0.006, 0.003, 'leather');
  } else {
    rod(p, trim, [-0.13, 0.426, -0.233], [0.139, 0.426, -0.233], 0.052, 0.052, 'woven', 20);
    for (let s of ss)
      rod(p, black, [0.081 * s, 0.426, -0.233], [0.103 * s, 0.426, -0.233], 0.054, 0.054, 'woven');
  }
  batch(p);
}
const guns = [];
export function* tactical(r) {
  const { k, hips } = r;
  k.camo = camouflage(k.id);
  yield;
  helmet(r.face, k);
  yield;
  loft(
    hips,
    0xffffff,
    [
      [-0.09, 0.123, 0.094],
      [-0.046, 0.175, 0.136],
      [0.029, 0.189, 0.135],
      [0.116, 0.161, 0.12],
    ],
    k.camo,
    0.004
  );
  loft(
    hips,
    k.trim,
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
      box(hips, k.coat, 0.187 * sin(a), 0.074, 0.144 * cos(a), 0.026, 0.078, 0.014, 0.004, 'woven', [0, a, 0]);
    }
    pocket(hips, 0.181 * s, 0.054, 0.044, 0.093, 0.111, k.trim, k.coat, s * 1.27);
  }
  buckle(hips, 0, 0.076, 0.148, 0.073, 0.046, k.metal);
  batch(hips);
  yield;
  vest(r.body, k);
  yield;
  for (let { s, upper, lower, thigh, calf, foot, toe } of r.sides) {
    leg(thigh, calf, foot, toe, k, s);
    arm(upper, lower, k, s);
    const boot = k.id === 1 ? 0x4b4134 : 0x2f363b;
    box(upper, k.trim, s * 0.068, -0.201, 0, 0.019, 0.104, 0.102, 0.006, 'woven');
    box(upper, k.lining, s * 0.075, -0.216, 0, 0.007, 0.051, 0.076, 0.003, 'woven');
    for (let i = 0; i < k.id + 1; i++)
      box(
        upper,
        0xe3d8bf,
        s * 0.08,
        -0.216,
        (i - 0.5 * k.id) * 0.017,
        0.003,
        0.032,
        0.007,
        0,
        'woven',
        [0.34, 0, 0]
      );
    loft(
      lower,
      k.trim,
      [
        [-0.228, 0.046, 0.05],
        [-0.237, 0.05, 0.052],
        [-0.274, 0.047, 0.048],
        [-0.289, 0.039, 0.044],
      ],
      'woven',
      0.001,
      28
    );
    box(lower, k.metal, s * 0.042, -0.257, 0, 0.009, 0.025, 0.046, 0.002, 'woven');
    if (s === 1) {
      loft(
        lower,
        black,
        [
          [-0.196, 0.052, 0.056],
          [-0.226, 0.051, 0.053],
        ],
        'leather',
        0,
        26
      );
      rod(lower, metal, [0.048, -0.21, 0], [0.058, -0.21, 0], 0.022, 0.022, 'steel', 22);
      rod(lower, black, [0.058, -0.21, 0], [0.06, -0.21, 0], 0.018, 0.018, 'glint', 22);
      for (let j = 0; j < 8; j++)
        box(
          lower,
          0xc3d6be,
          0.061,
          -0.21 + 0.014 * sin((j * PI) / 4),
          0.014 * cos((j * PI) / 4),
          0.002,
          0.002,
          0.002,
          0
        );
    }
    for (let v of ss)
      cord(
        thigh,
        k.trim,
        [
          [0.066 * v, -0.23, 0.072],
          [0.042 * v, -0.321, 0.077],
          [0, -0.335, 0.081],
        ],
        0.002,
        'woven'
      );
    loft(
      thigh,
      k.trim,
      [
        [-0.335, 0.088, 0.092],
        [-0.355, 0.084, 0.087],
      ],
      'woven',
      0.001,
      28
    );
    loft(
      calf,
      k.trim,
      [
        [-0.094, 0.079, 0.087, -0.01],
        [-0.118, 0.079, 0.087, -0.01],
      ],
      'woven',
      0.001,
      28
    );
    const knee = group(calf, 0, -0.013, 0.104);
    fan(
      knee,
      k.trim,
      [
        [-0.036, 0.052],
        [0.036, 0.052],
        [0.056, 0.016],
        [0.036, -0.056],
        [0, -0.069],
        [-0.036, -0.056],
        [-0.056, 0.016],
      ],
      -0.01,
      0.014,
      'leather',
      0.003
    );
    for (let i = -1; i <= 1; i++)
      box(knee, k.coat, 0, 0.021 * i, 0.006, 0.073 - 0.009 * abs(i), 0.004, 0.005, 0.001);
    batch(knee);
    for (let j = 0; j < 6; j++) {
      let y = -0.277 - j * 0.027,
        z = 0.08 - 0.006 * j;
      for (let side of ss)
        cord(
          calf,
          boot,
          [
            [side * 0.038, y, z - 0.016],
            [0, y - 0.012, z],
            [-side * 0.033, y - 0.024, z - 0.019],
          ],
          0.0033,
          'woven'
        );
    }
    for (let j = 0; j < 7; j++) box(foot, black, 0, -0.077, -0.046 + 0.03 * j, 0.13, 0.016, 0.014, 0.003);
    for (let j = 0; j < 3; j++) box(toe, black, 0, -0.019, -0.014 + j * 0.032, 0.128, 0.015, 0.022, 0.003);
    for (let p of [upper, lower, thigh, calf, foot, toe]) batch(p);
    yield;
  }
  const gun = (guns[k.id] ??= crowdRifle(k.id === 2, true)).clone();
  r.muzzle = new T.Vector3(...gun.userData.fx);
  r.weapon.add(gun);
  const tip = gun.userData.fx[2];
  rod(r.weapon, 0xf47737, [0, 0.104, tip - 0.065], [0, 0.104, tip - 0.022], 0.023, 0.023, 'woven', 22);
  batch(r.weapon);
}
