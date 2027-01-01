import * as T from 'three';
import {
  group,
  mesh,
  bulb,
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
  lerp,
  seed,
} from './sculpt.js';
import { armament, motion } from './motion.js';
import { crowdRifle, bow as makeBow } from '../../../equipment/rendering/equipment-models.js';
const { gold, brass, light, iron, silver, jade, leather } = colors;
const pearl = 0xefdaa7,
  azurite = 0x2e7981,
  cinnabar = 0xa0251f;
const palettes = [
  [0x344b69, 0x243042, 0x495568, 0xdac791, 0x51221c],
  [0x892e26, 0x372125, 0x86542f, 0xe7b45d, 0xb13021],
  [0x206266, 0x162c3a, 0x385761, 0xd6e4e9, 0x2d938f],
  [0x151d38, 0x172137, 0xa46e39, 0xfacf75, 0xa52721],
];
export function guardKit(k, rank) {
  let [coat, pants, trim, metal, lining] = palettes[rank];
  return {
    ...k,
    rank,
    coat,
    pants,
    trim,
    metal,
    lining,
    bulk: rank === 2 ? 0.954 : rank === 3 ? 1.105 : 1.018,
    glove: rank === 2 ? 0x3c3633 : 0x392321,
  };
}
function feather(p, c, x, y, z, s, scale = 1, bank = 0) {
  let g = group(p, x, y, z);
  g.rotation.set(0.28, s * 0.29, s * bank);
  g.scale.set(s * scale, scale, scale);
  fan(
    g,
    c,
    [
      [0, 0],
      [0.032, -0.004],
      [0.058, 0.014],
      [0.099, 0.057],
      [0.105, 0.079],
      [0.067, 0.056],
      [0.029, 0.049],
    ],
    0,
    0.004,
    'steel',
    0.001
  );
  cord(
    g,
    pearl,
    [
      [0, 0.002, 0.006],
      [0.036, 0.013, 0.006],
      [0.073, 0.042, 0.006],
      [0.104, 0.078, 0.006],
    ],
    0.0018,
    'glint'
  );
  for (let j = 0; j < 4; j++) {
    let t = j / 4;
    cord(
      g,
      j % 2 ? brass : pearl,
      [
        [0.014 + 0.039 * t, 0.01 + 0.014 * t, 0.006],
        [0.035 + 0.037 * t, 0.013 + 0.014 * t, 0.006],
        [0.057 + 0.027 * t, 0.019 + 0.014 * t, 0.006],
      ],
      0.0011,
      'glint'
    );
  }
  batch(g);
}
function helmet(face, k) {
  const { rank, metal, trim, lining } = k;
  const general = rank === 3,
    bow = rank === 2;
  const p = group(face),
    shell = general ? 0x443c38 : bow ? 0x233845 : 0x582b20;
  const rows = [
    [0.132, 0.101, 0.121, -0.009],
    [0.148, 0.106, 0.125, -0.01],
    [0.167, 0.107, 0.125, -0.01],
    [0.208, 0.099, 0.114, -0.009],
    [0.243, 0.079, 0.091, -0.008],
    [0.264, 0.052, 0.061, -0.011],
    [0.276, 0.026, 0.033, -0.014],
    [0.28, 0.003, 0.004, -0.014],
  ];
  loft(p, shell, rows, 'steel', 0.00037, 60, (v, a, t) => (v[1] -= 0.042 * smooth(-cos(a), -0.28, 0.85) * (1 - t)));
  for (let i = 0; i < 12; i++) {
    let a = (TAU * i) / 12,
      cs = cos(a),
      sn = sin(a);
    cord(
      p,
      i % 2 ? trim : metal,
      rows
        .slice(2)
        .map(([y, x, z, q], j) => [
          (x + 0.002) * sn,
          y - 0.013 * smooth(-cs, -0.28, 0.65) * (1 - j / 5),
          (z + 0.002) * cs + q,
        ]),
      i % 2 ? 0.0022 : 0.0034,
      'glint',
      7
    );
  }
  for (let j = 0; j < 3; j++) {
    let path = Array.from({ length: 73 }, (_, i) => {
      let a = (i * TAU) / 72;
      return [
        0.106 * sin(a),
        0.145 + 0.009 * j - 0.041 * smooth(-cos(a), -0.29, 0.8) - 0.009 * (1 - smooth(abs(sin(a)), 0, 0.32)),
        0.126 * cos(a) - 0.01,
      ];
    });
    cord(p, j === 1 ? trim : metal, path, j === 1 ? 0.007 : 0.0038, 'glint');
  }
  for (let i = -9; i <= 9; i++) {
    let a = i * 0.149;
    bulb(
      p,
      light,
      0.111 * sin(a),
      0.154 - 0.009 * (1 - smooth(abs(sin(a)), 0, 0.32)),
      0.131 * cos(a) - 0.01,
      0.0027,
      0.0027,
      0.0027,
      'glint',
      null,
      9
    );
  }
  // The collar plates follow the sides of the jaw, leaving the moving lids, cheeks and mouth visible.
  for (let s of [-1, 1]) {
    for (let r = 0; r < (bow ? 2 : 4); r++) {
      let panel = (u, t) => {
        let a = 1.03 + u * 2.2;
        let w = 0.102 - 0.003 * r + 0.006 * t;
        let low = 0.146 - 0.03 * r - 0.043 * u - 0.036 * t;
        return [s * w * sin(a), low - 0.014 * sin(u * PI), 0.121 * cos(a) - 0.012 - 0.009 * r, u, t];
      };
      mesh(p, surface(28, 4, panel), r % 2 ? trim : shell, 'steel');
      cord(
        p,
        metal,
        Array.from({ length: 29 }, (_, i) => panel(i / 28, 1).slice(0, 3)),
        0.0023,
        'glint'
      );
      for (let i = 0; i < 4; i++) {
        let pt = panel(i / 6 + 0.03, 0.68);
        bulb(p, metal, ...pt.slice(0, 3), 0.0035, 0.0035, 0.0035, 'glint', null, 7);
      }
    }
    let g = group(p, 0.097 * s, 0.139, 0.038);
    g.rotation.y = s * PI * 0.395;
    for (let j = 0; j < 2; j++)
      ring(g, j ? metal : trim, 0, 0, j * 0.005, 0.024 - j * 0.008, 0.024 - j * 0.008, 0.004, 'glint', [PI / 2, 0, 0]);
    bulb(g, lining, 0, 0, 0.004, 0.017, 0.017, 0.009, 'glint');
    batch(g);
    if (general || bow) {
      for (let j = 0; j < (general ? 4 : 2); j++)
        feather(
          p,
          j % 2 ? trim : metal,
          s * 0.077,
          0.153 + j * 0.014,
          0.026 - j * 0.008,
          s,
          (general ? 0.82 : 0.54) * (1 - j * 0.062),
          0.1 + j * 0.13
        );
    }
    for (let j = 0; j < (general ? 4 : 2); j++) {
      const h = 0.168 + j * 0.013;
      cord(
        p,
        j % 2 ? trim : metal,
        [
          [0, h, 0.114 - 0.004 * j],
          [s * 0.031, h + 0.019, 0.109 - 0.004 * j],
          [s * 0.064, h + 0.018, 0.088 - 0.005 * j],
          [s * 0.078, h + 0.039, 0.062 - 0.006 * j],
        ],
        0.0037,
        'glint'
      );
    }
  }
  const crown = general ? 0.276 : bow ? 0.23 : 0.217;
  fan(
    p,
    metal,
    [
      [0, 0.137],
      [0.016, 0.169],
      [0.012, 0.195],
      [0, crown],
      [-0.012, 0.195],
      [-0.016, 0.169],
    ],
    0.115,
    0.004,
    'steel',
    0.002
  );
  fan(
    p,
    shell,
    [
      [0, 0.146],
      [0.01, 0.171],
      [0, 0.219],
      [-0.01, 0.171],
    ],
    0.121,
    0.003
  );
  bulb(p, bow ? jade : lining, 0, 0.176, 0.127, 0.007, 0.013, 0.004, 'glint');
  if (general) {
    for (let s of [-1, 1])
      fan(
        p,
        metal,
        [
          [s * 0.008, 0.184],
          [s * 0.027, 0.226],
          [s * 0.068, 0.269],
          [s * 0.055, 0.23],
          [s * 0.039, 0.221],
          [s * 0.026, 0.187],
        ],
        0.101,
        0.007
      );
    bulb(p, light, 0, 0.225, 0.118, 0.006, 0.008, 0.003, 'glint');
  }
  loft(
    p,
    metal,
    [
      [0.269, 0.022, 0.025, -0.013],
      [0.279, 0.026, 0.028, -0.013],
      [0.284, 0.014, 0.017, -0.013],
      [0.304, 0.01, 0.011, -0.012],
    ],
    'glint'
  );
  bulb(p, lining, 0, 0.306, -0.012, 0.012, 0.016, 0.013, 'glint');
  batch(p);
}
function streamers(r, k) {
  const { rank, lining, metal } = k;
  let lifts = [];
  const rng = seed(462 + rank);
  for (let s of rank === 3 ? [-1, 1] : [1]) {
    const grand = rank === 3,
      archer = rank === 2;
    const n = grand ? 52 : archer ? 34 : 52;
    const plume = group(r.face, 0, 0.302, -0.014);
    let tuft = (t, w = 0, d = 0) => {
      if (grand)
        return [
          s * (0.016 + 0.15 * t + 0.015 * sin(PI * t) + w),
          0.331 * sin(t * PI * 0.98) + 0.023 * t + d,
          -0.546 * t + 0.179 * sin(t * PI) + 0.018 * w,
        ];
      if (archer)
        return [s * (0.045 * t + w), 0.056 * sin(t * PI) - 0.23 * t * t + d, -0.183 * t - 0.012 * sin(PI * t)];
      return [0.034 * t + w, 0.123 * sin(t * PI) - 0.048 * t + d, -0.285 * t + 0.032 * sin(PI * t)];
    };
    for (let j = 0; j < n; j++) {
      let w = (rng() - 0.5) * 0.027,
        d = (rng() - 0.5) * 0.019,
        f = 0.67 + 0.33 * rng();
      cord(
        plume,
        j % 7 === 0 ? metal : j % 3 === 0 ? lining : grand ? 0x652020 : archer ? 0x1c5865 : 0x94241a,
        Array.from({ length: 20 }, (_, i) => tuft((i * f) / 19, w, d)),
        0.00145,
        'silk',
        4,
        1
      );
    }
    if (grand) {
      for (let j = 1; j <= 23; j++) {
        let p = tuft(j / 23),
          a = tuft((j - 0.5) / 23),
          color = j % 4 === 0 ? metal : 0x2d2e32;
        rod(plume, color, a, p, 0.012, 0.01, 'silk');
        for (let side of [-1, 1])
          cord(
            plume,
            j % 3 === 0 ? metal : cinnabar,
            [a, [p[0] + side * 0.016, p[1] + 0.007, p[2] + 0.001], [p[0] + side * 0.018, p[1], p[2] - 0.023]],
            0.0017,
            'silk'
          );
      }
    }
    batch(plume);
    lifts.push(t => {
      plume.rotation.set(0.035 * sin(3 * t + s), s * 0.038 * sin(2 * t) + 0.03 * cos(t), 0.04 * s * cos(3 * t));
    });
  }
  return t => lifts.forEach(fn => fn(t));
}
function lion(p, s) {
  let g = group(p, 0.089 * s, 0.039, 0.066);
  g.rotation.y = s * 0.46;
  g.rotation.x = -0.21;
  let ridge = 0x996336;
  bulb(g, ridge, 0, 0, 0, 0.087, 0.069, 0.063, 'steel');
  for (let side of [-1, 1]) {
    fan(
      g,
      gold,
      [
        [side * 0.023, 0.041],
        [side * 0.068, 0.104],
        [side * 0.077, 0.064],
        [side * 0.066, 0.017],
      ],
      0.003,
      0.012
    );
    bulb(g, brass, side * 0.023, 0.005, 0.054, 0.027, 0.016, 0.011, 'steel');
    bulb(g, 0x331511, side * 0.024, 0.003, 0.067, 0.014, 0.007, 0.006, 'glint', [0, 0, 0.39 * side]);
    bulb(g, jade, side * 0.024, 0.006, 0.072, 0.005, 0.006, 0.004, 'glint');
    cord(
      g,
      light,
      [
        [0, 0.009, 0.065],
        [side * 0.017, 0.021, 0.066],
        [side * 0.043, 0.028, 0.057],
        [side * 0.078, 0.059, 0.026],
      ],
      0.006,
      'glint'
    );
    bulb(g, gold, side * 0.016, -0.025, 0.057, 0.024, 0.017, 0.016, 'steel');
    rod(g, pearl, [side * 0.026, -0.026, 0.065], [side * 0.021, -0.054, 0.07], 0.007, 0.0006);
    for (let j = 0; j < 5; j++) {
      let a = (j - 2) * 0.61;
      cord(
        g,
        j % 2 ? gold : brass,
        [
          [side * 0.046 * cos(a), 0.044 * sin(a), 0.048],
          [side * 0.088 * cos(a), 0.074 * sin(a), 0.028],
          [side * 0.095 * cos(a), 0.079 * sin(a) - 0.036, 0.014],
        ],
        0.009,
        'glint',
        6,
        3
      );
    }
  }
  bulb(g, iron, 0, -0.012, 0.072, 0.018, 0.011, 0.009, 'glint');
  ring(g, gold, 0, -0.06, 0.061, 0.024, 0.024, 0.004, 'glint', [PI / 2, 0, 0]);
  batch(g);
}
function armor(r, k) {
  const { rank, metal, trim, coat, lining } = k;
  const g = group(r.body),
    B = k.bulk;
  for (let s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      let pts = [
        [0.037, 0.367, 0.171],
        [0.104, 0.426, 0.151],
        [0.145, 0.461, 0.115],
        [0.177, 0.484, 0.076],
        [0.189, 0.512, 0.027],
      ].map(([x, y, z]) => [s * x * B, y + 0.012 * j, z - 0.003 * j]);
      cord(g, j % 2 ? metal : trim, pts, j % 2 ? 0.004 : 0.007, 'steel');
    }
    for (let j = 0; j < 6; j++) {
      let c = rank === 2 ? azurite : lining;
      let t = j / 5;
      cord(
        g,
        c,
        [
          [s * 0.134, 0.39 - t * 0.145, 0.119],
          [s * 0.101, 0.37 - t * 0.152, 0.132],
          [s * 0.052, 0.36 - t * 0.15, 0.143],
        ],
        0.004,
        'woven'
      );
    }
    if (rank === 3) lion(r.sides[s === 1 ? 1 : 0].upper, s);
    else
      for (let j = 0; j < (rank === 2 ? 2 : 1); j++)
        feather(r.sides[s === 1 ? 1 : 0].upper, metal, s * 0.08, 0.012 + 0.03 * j, 0.063, s, 0.56, j * 0.15);
    const hip = group(r.sides[s === 1 ? 1 : 0].thigh);
    let lower = (u, t) => {
      let a = (u - 0.45) * 1.44;
      const q = 0.013 * sin(3 * PI * u) * sin(t * PI);
      return [
        s * (0.018 + 0.152 * sin(a)),
        0.028 - 0.382 * t + 0.04 * t * abs(u - 0.5),
        (0.179 + 0.004 * q) * cos(a) + 0.012 * t + q * 0.5,
        u,
        3 * t,
      ];
    };
    mesh(hip, surface(32, 24, lower), coat, 'silk');
    for (let j of [0, 1])
      cord(
        hip,
        metal,
        Array.from({ length: 20 }, (_, i) => lower(j, i / 19).slice(0, 3)),
        0.003
      );
    for (let j of [0.88, 0.97])
      cord(
        hip,
        j < 0.9 ? lining : metal,
        Array.from({ length: 21 }, (_, i) => lower(i / 20, j).slice(0, 3)),
        0.004,
        'glint'
      );
    let x = 0.025 * s;
    for (let j = 0; j < 3; j++) {
      let y = -0.168 - j * 0.034;
      cord(
        hip,
        metal,
        [
          [x - 0.048, y + 0.033, 0.178],
          [x, y, 0.193],
          [x + 0.048, y + 0.033, 0.178],
        ],
        0.004,
        'glint'
      );
    }
    batch(hip);
  }
  bulb(g, rank === 2 ? jade : lining, 0, 0.412, 0.193, 0.016, 0.018, 0.009, 'glint');
  ring(g, metal, 0, 0.413, 0.188, 0.027, 0.027, 0.004, 'glint', [PI / 2, 0, 0]);
  for (let i = 0; i < 36; i++) {
    let a = (TAU * i) / 36;
    bulb(
      g,
      i % 2 ? gold : metal,
      0.075 * cos(a),
      0.413 + 0.075 * sin(a),
      0.183,
      0.0035,
      0.0035,
      0.0036,
      'glint',
      null,
      6
    );
  }
  if (rank === 2) {
    let quiver = group(g, -0.131, 0.425, -0.286);
    quiver.rotation.z = 0.366;
    quiver.rotation.x = -0.13;
    loft(
      quiver,
      leather,
      [
        [-0.276, 0.041, 0.037],
        [-0.22, 0.06, 0.052],
        [0.119, 0.064, 0.061],
        [0.143, 0.069, 0.065],
      ],
      'leather',
      0.001
    );
    for (let y of [-0.244, 0.107, 0.138]) ring(quiver, gold, 0, y, 0, 0.068, 0.061, 0.005);
    for (let j = 0; j < 7; j++) {
      let a = TAU * (j / 7),
        x = 0.041 * cos(a),
        z = 0.043 * sin(a),
        l = 0.324 + 0.018 * sin(19 * a);
      rod(quiver, 0x9e714c, [x, 0.125, z], [x * 1.4, l, z * 1.4], 0.004, 0.003, 'woven');
      let f = group(quiver, x * 1.37, l, z * 1.37);
      f.rotation.y = a;
      for (let s of [-1, 1])
        fan(
          f,
          j % 2 ? pearl : azurite,
          [
            [0, 0],
            [s * 0.016, -0.008],
            [s * 0.013, -0.057],
            [0, -0.079],
          ],
          0,
          0.001,
          'woven',
          0
        );
      batch(f);
    }
    batch(quiver);
  }
  batch(g);
}
function cloak(r, k) {
  const general = k.rank === 3,
    archer = k.rank === 2;
  let width = general ? 0.446 : archer ? 0.198 : 0.259;
  let drops = [];
  for (let s of [0, 1, 2, 3, 4, 5, 6]) {
    let band =
      s === 0
        ? [0, 1, 0, 1]
        : s === 1
          ? [0.014, 0.024, 0, 1]
          : s === 2
            ? [0.976, 0.986, 0, 1]
            : s === 3
              ? [0, 1, 0.938, 0.944]
              : s === 4
                ? [0, 1, 0.98, 0.988]
                : s === 5
                  ? [0.038, 0.043, 0, 1]
                  : [0.957, 0.962, 0, 1];
    let g = surface(s === 1 || s === 2 || s > 4 ? 3 : 54, s > 2 && s < 5 ? 3 : 48, (u, v) => [0, 0, 0, u * 3, v * 4]);
    let mat = new T.MeshStandardMaterial({
      color: s === 0 ? k.lining : k.metal,
      side: T.DoubleSide,
      roughness: s ? 0.33 : 0.74,
      metalness: s ? 0.41 : 0.045,
    });
    let o = new T.Mesh(g, mat);
    r.body.add(o);
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow = true;
    drops.push({ o, band, s });
  }
  return t => {
    for (let { o, band, s } of drops) {
      let pos = o.geometry.attributes.position,
        uv = o.geometry.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        let u = lerp(band[0], band[1], uv.getX(i) / 3),
          v = lerp(band[2], band[3], uv.getY(i) / 4);
        let f = u * 2 - 1,
          tuck = v ** 0.63;
        let x = f * lerp(0.193, width, tuck) + 0.047 * sin(3 * t - v * 3.9) * v * v;
        let y =
          0.565 -
          (general ? 1.261 : archer ? 0.51 : 0.766) * v -
          0.044 * abs(f) * (1 - v) +
          (0.22 * f * f + 0.022 * sin(12 * f + 1.8 * t)) * v;
        let z =
          -0.123 -
          0.131 * smooth(v, 0, general ? 0.082 : archer ? 0.142 : 0.119) -
          (0.121 + 0.072 * cos(3 * t - 6 * v)) * v * v;
        z +=
          (0.023 * sin(u * TAU * 5 - tuck * 2 + v * 0.68 * cos(3 * t)) + sin(u * TAU * 9 - v * 2) * 0.009) *
          (0.28 + 0.72 * smooth(v, 0.18, 0.59));
        if (s) z -= 0.004;
        if (archer) z += 0.012;
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
      o.geometry.computeVertexNormals();
    }
  };
}
function pole(w) {
  rod(w, 0x352524, [0, 0, -0.891], [0, 0, 0.831], 0.018, 0.016, 'leather');
  for (let j of [-0.88, -0.84, -0.61, -0.59, -0.29, -0.266, 0.266, 0.314, 0.654, 0.71, 0.75, 0.817]) {
    rod(w, j === -0.61 ? jade : gold, [0, 0, j], [0, 0, j + 0.017], 0.022, 0.022, 'glint');
  }
  rod(w, brass, [0, 0, -0.94], [0, 0, -0.87], 0.001, 0.024);
  rod(w, metalColor(), [0, 0, 0.757], [0, 0, 0.881], 0.027, 0.038);
  let g = group(w, 0, 0, 0.794);
  g.rotation.x = PI / 2;
  for (let s of [-1, 1]) {
    fan(
      g,
      iron,
      [
        [0, 0.004],
        [0.079 * s, 0.051],
        [0.035 * s, 0.182],
        [0, 0.364],
      ],
      -0.008,
      0.016
    );
    fan(
      g,
      silver,
      [
        [0, 0.006],
        [0.067 * s, 0.057],
        [0.018 * s, 0.17],
        [0, 0.36],
      ],
      0.008,
      0.003
    );
    fan(
      g,
      gold,
      [
        [0.014 * s, 0.075],
        [0.126 * s, 0.054],
        [0.171 * s, 0.089],
        [0.189 * s, 0.16],
        [0.132 * s, 0.109],
        [0.095 * s, 0.129],
        [0.029 * s, 0.171],
      ],
      0,
      0.008
    );
    cord(
      g,
      light,
      [
        [0.013 * s, 0.074, 0.012],
        [0.123 * s, 0.057, 0.012],
        [0.167 * s, 0.092, 0.012],
        [0.19 * s, 0.159, 0.012],
      ],
      0.003,
      'glint'
    );
    cord(
      g,
      brass,
      [
        [0, 0.081, 0.015],
        [s * 0.03, 0.099, 0.015],
        [s * 0.059, 0.079, 0.015],
      ],
      0.007,
      'glint'
    );
    bulb(g, jade, 0, 0.065, s * 0.015, 0.017, 0.028, 0.012, 'glint');
  }
  batch(g);
  batch(w);
}
function metalColor() {
  return 0x5f4634;
}
export function* court(r) {
  const k = r.k;
  helmet(r.face, k);
  yield;
  armor(r, k);
  yield;
  const wave = cloak(r, k),
    plume = streamers(r, k);
  yield;
  let bow, staff, rifle;
  if (k.rank === 1) r.weapon.add(crowdRifle());
  if (k.rank === 2) {
    bow = makeBow();
    r.weapon.add(bow);
  }
  if (k.rank === 3) {
    staff = group(r.weapon);
    pole(staff);
  }
  r.fabric = (t, p) => {
    wave(t);
    plume(t);
    if (staff) {
      staff.visible = p.weapon?.type !== 'gun';
      if (!staff.visible && !rifle) {
        rifle = crowdRifle();
        r.weapon.add(rifle);
      }
      if (rifle) rifle.visible = !staff.visible;
    }
    if (bow) bow.userData.update(p.draw ?? 0, true);
  };
}
export function sentry(rank, frame, move = 'ready', readiness) {
  let t = frame / 60,
    walking = move === 'walk',
    p = motion(walking ? 'walk' : 'idle', frame, 0),
    w = 0.5 - 0.5 * cos(PI * t * 0.5);
  const aim = readiness ?? (move === 'ready' ? smooth(w, 0.18, 0.81) : 0);
  if (move === 'watch') {
    p.look = 36 * sin(t * PI * 0.5);
    p.nod = 4 * cos(t * PI);
  }
  if (walking) {
    p.yaw *= 0.46;
    p.pitch = 4.2;
    p.nod = 2;
    p.look = 1.1;
  }
  if (!walking) {
    p.foot[0].set(-0.149, -0.002, -0.095);
    p.foot[1].set(0.161, 0, 0.091);
    p.root.y -= 0.02 * aim;
    p.roll = aim * 1.74;
    p.tilt = aim * 0.65;
  }
  p.curl = 0.51;
  const shift = 0.013 * sin(PI * t * 1.66);
  if (rank === 1) {
    p.yaw = -15 - 7 * aim + (walking ? p.yaw : 0);
    p.pitch += aim * 3;
    if (move === 'ready') {
      p.look = -3 - 3 * aim;
      p.nod = aim * 4;
    }
    return armament(
      p,
      -0.135,
      -0.246 + aim * 0.195 + shift,
      0.329,
      -6 + aim * 3,
      -29 + aim * 30,
      4 - 4 * aim,
      0.32,
      'gun'
    );
  }
  if (rank === 2) {
    p.yaw = -26 - 19 * aim + (walking ? p.yaw : 0);
    p.draw = 0.12 + 0.84 * aim;
    if (move === 'ready') {
      p.look = -9 - 3 * aim;
      p.nod = 2 + aim;
    }
    armament(
      p,
      0.134 - 0.109 * aim,
      -0.278 + 0.294 * aim + shift,
      0.464 + 0.243 * aim,
      -9 - 4 * aim,
      -13 + 15 * aim,
      -26 + 21 * aim,
      0.27,
      'bow'
    );
    p.weapon.draw = p.draw;
    return p;
  }
  p.yaw = -9 + (walking ? p.yaw : 0) - 12 * aim;
  p.look += aim * 13;
  return armament(
    p,
    -0.032 + 0.057 * aim,
    -0.336 + 0.13 * aim + shift,
    0.378,
    76 - 32 * aim,
    36 - 28 * aim,
    6,
    0.414,
    'command'
  );
}
