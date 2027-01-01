import * as T from 'three';
import {
  group,
  mesh,
  bulb,
  rod,
  cord,
  loft,
  ring,
  surface,
  batch,
  colors,
  V,
  TAU,
  PI,
  smooth,
  lerp,
  abs,
  sin,
  cos,
} from './sculpt.js';
const { gold, brass, light, iron, red, leather } = colors;
const pine = 0x185738,
  deep = 0x122c22,
  leaf = 0x397950,
  knot = 0x8c2025,
  lacquer = 0xb5352b,
  coal = 0x191a20;
export function robe(p) {
  // Crossed collar, woven edge and a line of loop closures on the right.
  loft(
    p,
    deep,
    [
      [0.36, 0.076, 0.16, 0.004],
      [0.424, 0.096, 0.155, 0.004],
      [0.54, 0.107, 0.104],
      [0.577, 0.076, 0.086],
      [0.61, 0.066, 0.068],
    ],
    'silk',
    0.0015
  );
  for (let s of [-1, 1]) {
    const path = [
      [s * 0.069, 0.588, 0.058],
      [s * 0.083, 0.539, 0.119],
      [s * 0.058, 0.465, 0.157],
      [0.003 * s, 0.375, 0.174],
      [-0.075 * s, 0.275, 0.121],
      [-0.124 * s, 0.183, 0.096],
    ];
    const rail = new T.CatmullRomCurve3(path.map(a => V(...a)));
    let spline = (u, v) => {
      let t = rail.getPoint(v);
      t.z += 0.005 * sin(PI * u) + s * 0.002;
      t.x += s * 0.037 * (u - 0.5);
      t.z -= 0.01 * (u - 0.5) * (1 - v);
      t.y -= 0.012 * (u - 0.5);
      return [t.x, t.y, t.z, u, v * 5];
    };
    mesh(p, surface(12, 48, spline), leaf, 'silk');
    for (let [u, c, w] of [
      [0.04, deep, 0.003],
      [0.87, deep, 0.0034],
      [0.98, 0xaf965d, 0.0016],
    ]) {
      cord(
        p,
        c,
        Array.from({ length: 24 }, (_, i) => spline(u, i / 23).slice(0, 3)),
        w,
        'silk'
      );
    }
    cord(
      p,
      deep,
      [
        [s * 0.123, 0.569, 0.023],
        [s * 0.177, 0.543, 0.078],
        [s * 0.179, 0.481, 0.098],
        [s * 0.156, 0.398, 0.109],
      ],
      0.005,
      'silk'
    );
    for (let j = 0; j < 4; j++) {
      let y = 0.441 - j * 0.025;
      cord(
        p,
        j % 2 ? leaf : 0x256244,
        [
          [0.155 * s, y + 0.029, 0.102],
          [0.113 * s, y, 0.131],
          [0.083 * s, y - 0.045, 0.145],
        ],
        0.002,
        'silk'
      );
    }
  }
  for (let j = 0; j < 4; j++) {
    let x = -0.014 - 0.024 * j,
      y = 0.363 - 0.043 * j,
      z = 0.167 - 0.012 * j;
    cord(
      p,
      0x1c281b,
      [
        [x - 0.033, y + 0.005, z - 0.004],
        [x, y, z + 0.002],
        [x + 0.028, y - 0.007, z - 0.002],
      ],
      0.005,
      'woven'
    );
    bulb(p, brass, x, y, z + 0.007, 0.0058, 0.0076, 0.0041, 'steel');
  }
}
export function sash(p) {
  loft(
    p,
    knot,
    [
      [0.025, 0.179, 0.136],
      [0.053, 0.193, 0.141],
      [0.096, 0.19, 0.148],
      [0.125, 0.182, 0.14],
      [0.156, 0.173, 0.138],
      [0.163, 0.169, 0.13],
    ],
    'silk',
    0.0032,
    54,
    (v, a, f) => (v[1] += 0.015 * sin(a + 0.26) + 0.007 * sin(3 * a) * f)
  );
  for (let i = 0; i < 5; i++) {
    let path = Array.from({ length: 42 }, (_, j) => {
      let a = (j * TAU) / 41;
      return [
        (0.191 - 0.003 * i) * sin(a),
        0.046 + 0.023 * i + 0.014 * sin(a + 0.26) + 0.009 * cos(2 * a + i * 1.2),
        (0.144 - 0.002 * i) * cos(a),
      ];
    });
    cord(p, i % 2 ? knot : lacquer, path, 0.006, 'silk');
  }
  let rope = group(p, -0.076, 0.082, 0.141);
  rope.rotation.z = -0.14;
  for (let j = 0; j < 4; j++)
    ring(
      rope,
      j % 2 ? 0x5b1c1d : lacquer,
      0,
      j * 0.007,
      0,
      0.033 - j * 0.001,
      0.022,
      0.0062,
      'woven',
      [0.15, 0, -0.28]
    );
  for (let i of [-1, 1]) {
    let path = [
      [0, 0.014, 0],
      [-0.02 * i, -0.065, 0.021],
      [-0.039 * i, -0.139, 0.044],
      [-0.049 * i, -0.23 - i * 0.042, 0.031],
    ];
    let spline = new T.CatmullRomCurve3(path.map(q => V(...q)));
    mesh(
      rope,
      surface(8, 32, (u, t) => {
        let v = spline.getPoint(t);
        return [v.x + (u - 0.5) * 0.044, v.y + 0.008 * (u - 0.5), v.z + 0.005 * sin(TAU * u + 3 * t), u, 3 * t];
      }),
      i > 0 ? red : 0xab2a2e,
      'silk'
    );
  }
  batch(rope);
}
function handle(p, i, edge, lit) {
  const grip = group(p);
  grip.name = i === 0 ? '主刀柄' : '副刀柄';
  rod(grip, coal, [0, 0, -0.003], [0, 0, 0.027], 0.022, 0.02);
  for (let j = 0; j < 6; j++) {
    let a = (TAU * j) / 6 + i * 0.64;
    ring(
      grip,
      i === 1 ? brass : gold,
      0.023 * cos(a),
      0.023 * sin(a),
      0.012,
      0.014,
      0.014,
      0.0035,
      'glint',
      [PI / 2, 0, 0],
      14
    );
  }
  ring(grip, i === 1 ? brass : gold, 0, 0, 0.012, 0.039, 0.039, 0.0036, 'glint', [PI / 2, 0, 0]);
  rod(grip, i === 1 ? 0x64453b : 0xa87442, [0, 0, 0.02], [0, 0, 0.263], 0.0145, 0.0149, 'leather', 16);
  for (let sign of [-1, 1])
    cord(
      grip,
      lit,
      Array.from({ length: 109 }, (_, j) => {
        let t = j / 108,
          a = TAU * 6 * t * sign;
        return [0.0141 * cos(a), 0.0141 * sin(a), 0.028 + 0.226 * t];
      }),
      0.0033,
      'woven',
      5,
      1
    );
  for (let z of [0.021, 0.253]) rod(grip, edge, [0, 0, z], [0, 0, z + 0.014], 0.0176, 0.0183, 'glint', 16);
  return batch(grip);
}
export function ivoryBlade() {
  // Draw the same grip out of the ivory scabbard. +Z is the contact axis.
  const p = group(),
    h = handle(p, 0, brass, 0xffefce);
  p.name = '白鞘弯刀';
  h.position.z = 0.125;
  h.rotation.y = PI;
  const d = (u, t, s) => {
    const tip = smooth(t, 0.883, 1),
      w = (0.0185 - 0.0041 * t) * (1 - tip);
    const y = 0.047 * 0.85 * 0.85 * t * t - 0.015 * tip + u * w;
    const x = s * (0.0058 - 0.002 * t) * (1 - tip) * (1 - 0.91 * abs(u));
    return [x, y, 0.122 + 0.837 * t];
  };
  for (let s of [-1, 1]) {
    for (let [from, to, color] of [
      [-1, -0.79, 0xe2e9f1],
      [-0.79, -0.47, 0x8e9ba6],
      [-0.47, -0.41, 0xd9e1e8],
      [-0.41, 0, 0x637986],
      [0, 0.56, 0x94acc3],
      [0.56, 1, 0xf0f9ff],
    ]) {
      mesh(
        p,
        surface(2, 48, (u, t) => d(lerp(from, to, u), t, s), s === -1),
        color,
        'steel'
      );
    }
  }
  rod(p, brass, [0, 0, 0.122], [0, 0, 0.158], 0.0165, 0.015, 'glint', 12);
  return batch(p);
}
export function blades(p) {
  // Three original scabbards with matching braided grips. Attachment is at the left hip.
  const coats = [0xe8d9b6, 0x131620, 0x50203a],
    tints = [0xffefce, 0x383a3b, 0x752d49];
  for (let i = 0; i < 3; i++) {
    let h = group(p, 0.216 + 0.024 * i, 0.132 - 0.054 * i, 0.167 - i * 0.014);
    h.rotation.set(-0.198 - i * 0.055, -0.061 - i * 0.042, -0.067 + i * 0.067, 'YXZ');
    h.name = ['象牙白鞘', '墨黑鞘', '绛紫鞘'][i];
    const color = coats[i],
      lit = tints[i],
      edge = i === 0 ? brass : gold;
    const stem = z => V(0.005 * sin(PI * abs(z)), 0.047 * z * z, z);
    let curve = new T.CatmullRomCurve3(Array.from({ length: 18 }, (_, j) => stem((-0.85 * j) / 17)));
    let sheath = new T.TubeGeometry(curve, 32, 0.019, 14, false);
    sheath.scale(0.72, 1, 1);
    mesh(h, sheath, color, 'leather');
    for (let z of [-0.851, -0.837, -0.59, -0.323, -0.302, -0.135, -0.074, -0.021, -0.003]) {
      let pt = stem(z);
      rod(h, edge, [pt.x, pt.y, z], [pt.x, pt.y, z + 0.008], 0.0203, 0.0203, 'glint');
    }
    handle(h, i, edge, lit);
    for (let z of [-0.175, -0.198, -0.224]) rod(h, lit, [0, 0.002, z], [0, 0.002, z + 0.018], 0.0205, 0.0206, 'woven');
    batch(h);
  }
  for (let n of [-0.021, 0.081]) {
    cord(
      p,
      leather,
      [
        [0.16, 0.1, n],
        [0.236, 0.155, n],
        [0.28, 0.107, n],
        [0.301, -0.027, n],
        [0.244, -0.044, n],
        [0.178, 0.016, n],
      ],
      0.011,
      'leather'
    );
    bulb(p, gold, 0.29, 0.066, n, 0.005, 0.007, 0.007, 'glint');
  }
  for (let j = 0; j < 3; j++)
    cord(
      p,
      j === 1 ? gold : deep,
      [
        [0.146, 0.148 - 0.013 * j, 0.082],
        [0.257, 0.129 - 0.013 * j, 0.128],
        [0.293, 0.076 - 0.01 * j, 0.07],
        [0.2943, 0.008 - 0.01 * j, -0.044],
        [0.183, 0.041 - 0.01 * j, -0.115],
      ],
      0.006,
      'silk'
    );
}
export function hem(p, s) {
  // Overlapping split outer panels move with the corresponding thigh.
  let panel = (u, t) => {
    const a = -0.28 + u * 3.79;
    let width = 0.128 + 0.017 * t;
    return [
      s * (0.013 + sin(a) * width),
      0.022 - 0.556 * t + 0.097 * t * (cos(a) - 0.26) + 0.013 * sin(a * 4) * t,
      (0.152 + 0.019 * t) * cos(a) - 0.062 * t * t + 0.005 * sin(a * 9 + t * 2),
      u * 3,
      t * 5,
    ];
  };
  mesh(p, surface(44, 26, panel), pine, 'woven');
  for (let t of [0.94, 0.976, 1])
    cord(
      p,
      t === 1 ? leaf : deep,
      Array.from({ length: 44 }, (_, i) => panel(i / 43, t).slice(0, 3)),
      t === 0.94 ? 0.0025 : 0.005,
      'silk',
      5,
      2
    );
  for (let u of [0, 1])
    cord(
      p,
      leaf,
      Array.from({ length: 20 }, (_, i) => panel(u, i / 19).slice(0, 3)),
      0.005,
      'silk'
    );
}
export function thunderTrim(p) {
  const teal = 0x24506b;
  for (let s of [-1, 1]) {
    // Engraved stepped bolts on a storm-blue gorget.
    const path = [
      [s * 0.072, 0.584, 0.075],
      [s * 0.133, 0.53, 0.126],
      [s * 0.073, 0.43, 0.179],
      [s * 0.099, 0.438, 0.175],
      [s * 0.026, 0.295, 0.171],
    ];
    cord(p, iron, path, 0.021, 'steel');
    cord(
      p,
      light,
      path.map(([x, y, z]) => [x, y, z + 0.02]),
      0.004,
      'glint',
      6,
      1
    );
    for (let j = 0; j < 5; j++) {
      let a = (PI * j) / 4;
      bulb(p, teal, s * (0.143 + 0.023 * cos(a)), 0.512 + 0.018 * sin(a), 0.13, 0.008, 0.008, 0.007, 'glint');
    }
  }
}
