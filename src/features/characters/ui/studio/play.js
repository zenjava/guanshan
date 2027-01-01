import { V, sin, cos, PI, smooth, max } from '../../rendering/human/sculpt.js';
import { motion, interp } from '../../rendering/human/motion.js';
import { sentry } from '../../rendering/human/court.js';
export const views = [
  ['面部', '全身', '侧面', '上身', '背面'],
  ['全身', '盔冠', '侧面', '上身', '背面'],
  ['双眼', '左眼', '斜侧', '面部', '侧面', '眼球分层'],
  ['正面', '斜侧', '发梢', '俯视', '后脑'],
  ['手背', '掌心', '虎口', '指节', '指腹'],
  ['斜侧', '侧面', '正面', '背面', '手腕'],
];
export const gazeKeys = [
  [0, 0, 0],
  [21, 0, 0],
  [31, -18, 2],
  [64, -18, 2],
  [78, 17, 5],
  [104, 17, 5],
  [118, 4, 12],
  [144, 4, 12],
  [162, -2, -10],
  [177, -2, -10],
  [189, 0, 0],
  [240, 0, 0],
];
export function blip(f, m) {
  return smooth(f, m - 5, m) * (1 - smooth(f, m + 1, m + 10));
}
export function expression(s, f) {
  let t = f / 60,
    tab = s.tab;
  if (tab === 2) {
    let [, x, y] = interp(gazeKeys, f);
    return s.manual ? [s.x, s.y, s.closed / 100] : [x, y, max(blip(f, 69), blip(f, 199))];
  }
  let a = tab === 5 ? -0.9 : 3.8,
    b = tab === 5 ? -0.36 : 1.14;
  return [a * sin(t * PI + 0.17), b * sin(t * PI * 0.5), tab === 5 ? 0 : blip(f, 93)];
}
export function posture(s, f) {
  let t = f / 60,
    tab = s.tab;
  if (s.id >= 9) {
    let p = sentry(s.id - 8, f, tab === 2 ? 'watch' : s.move);
    if (tab === 2) {
      p.look = 0;
      p.tilt = 0;
      p.nod = 1.4;
      p.yaw = -10;
    }
    return p;
  }
  if (tab === 5 && s.legacy) return motion('run', f, 3, { legacy: true });
  if (tab === 5) return motion('run', f, 3);
  const active = tab === 0 ? s.move : 'idle';
  const p = motion(active, f, s.id);
  if (tab === 2) {
    p.root.x = 0;
    p.look = 0.1;
    p.pitch = 1;
    p.nod = 0.36;
    p.yaw = 0;
  } else if (tab === 3) {
    p.look = 12 * sin(t * 1.57);
    p.nod = 1 + 3 * sin(2 * t * 1.57);
    p.tilt = 2.6 * cos(t * 1.57);
  } else {
    if (active === 'idle') {
      p.look = 11 * sin(PI * t * 0.5);
      p.nod = 2 + 2.26 * cos(t * PI);
      p.tilt = 1.1 * sin(PI * t * 0.5);
      p.yaw = 3.2 * sin(PI * t * 0.5);
      p.roll = -1.04;
    }
    if (active === 'watch') {
      p.look *= 0.73;
      p.tilt *= 0.63;
      p.nod *= 0.75;
    }
    if (active !== 'walk') {
      p.foot[0].set(-0.166, 0, -0.101);
      p.foot[1].set(0.158, 0, 0.113);
      p.curl = 0.344;
      p.hand[0].set(-0.303, 0.928, 0.168 + 0.015 * cos(PI * t * 0.5));
      p.hand[1].set(0.308, 0.966, 0.104);
    }
    if (s.id === 6) {
      p.hand[1].set(0.267, 1.199 + 0.006 * cos(t * PI), 0.223);
      p.curl = [0.42, 0.32, 0.37, 0.47, 0.54];
    }
  }
  return p;
}
export function skinCurve(f) {
  return [0, 1, 2, 3, 4].map(
    i => smooth(f, 25 + (4 - i) * 6, 78 + (4 - i) * 6) * (1 - smooth(f, 122 + 4 * i, 178 + 4 * i))
  );
}
export function activeClip(s) {
  if (s.tab === 0 || s.tab === 1) {
    if (s.move === 'walk')
      return [
        72,
        [
          [0, '右脚承重'],
          [18, '左腿前摆'],
          [36, '左脚承重'],
          [54, '右腿前摆'],
        ],
      ];
    if (s.move === 'watch')
      return [
        240,
        [
          [0, '向右观察'],
          [51, '回身'],
          [121, '向左观察'],
          [178, '点头回正'],
        ],
      ];
    if (s.move === 'ready')
      return [
        240,
        [
          [0, '预备'],
          [49, ['抬枪', '引弦', '提戟'][s.id - 9]],
          [91, '持稳'],
          [162, '回收'],
        ],
      ];
    return [
      240,
      [
        [0, '正视'],
        [52, '向左'],
        [91, '眨眼'],
        [168, '向右'],
      ],
    ];
  }
  if (s.tab === 2 && s.gaze.mode !== 'sequence')
    return [
      480,
      [
        [0, '直视'],
        [61, '循声'],
        [139, '扫视'],
        [231, '看近处'],
        [314, '回眸'],
        [361, '点头'],
      ],
    ];
  if (s.tab === 2)
    return [
      240,
      [
        [0, '正视'],
        [32, '侧看'],
        [116, '抬眼'],
        [160, '垂眼'],
        [199, '眨眼'],
      ],
    ];
  if (s.tab === 3)
    return [
      240,
      [
        [0, '正面'],
        [59, '向左转'],
        [120, '回正'],
        [179, '向右转'],
      ],
    ];
  if (s.tab === 4)
    return [
      210,
      [
        [0, '摊手'],
        [54, '松握'],
        [105, '握紧'],
        [147, '舒展'],
      ],
    ];
  return [
    44,
    [
      [0, '右脚着地'],
      [11, '左膝前摆'],
      [22, '左脚着地'],
      [33, '右膝前摆'],
    ],
  ];
}
export function camera(ctl, s, actor) {
  const view = ctl.S.view,
    place = ctl.camera;
  if (s.tab === 4) {
    if (view === '指节') place(V(0, 1.079, 0.001), 0.124, 0.137);
    else if (view === '虎口') place(V(-0.031, 1.058, -0.017), 0.184, 0.234);
    else if (view === '指腹') {
      let point = actor.l.fingers[1][2];
      place(point.localToWorld(V(0, -0.01, 0)), 0.076, 0.116);
    } else {
      let active = s.touch.reduce((a, b) => a + b, 0) / 5;
      place(V(-0.008, 1 + 0.074 - 0.032 * active, -0.018 * active), 0.307 - 0.045 * active, 0.218);
    }
    return;
  }
  let faceP = (x, y, z) => V(x, y, z).applyMatrix4(actor.face.matrixWorld);
  if (s.tab === 5) {
    if (view === '手腕') place(actor.at(actor.sides[0].wrist), 0.567, 0.74);
    else place(V(0, 0.919, 0), 2.36, 2.08);
    return;
  }
  if (s.tab === 2 && (view === '面部' || view === '侧面')) {
    place(faceP(0, 0.095, 0.041), 0.34, 0.305);
    return;
  }
  if (s.tab === 2) {
    if (view === '左眼') place(faceP(0.034, 0.112, 0.083), 0.048, 0.078);
    else place(faceP(0, 0.112, 0.082), s.id === 4 ? 0.108 : 0.099, 0.176);
    return;
  }
  if (s.tab === 3) {
    if (view === '发梢') place(faceP(0.02, 0.168, 0.076), 0.142, 0.219);
    else if (view === '俯视') place(faceP(0, 0.161, 0.002), 0.379, 0.31);
    else if (view === '后脑') place(faceP(0, 0.141, -0.02), 0.39, 0.307);
    else place(faceP(0, 0.128, 0.024), 0.374, 0.32);
    return;
  }
  if (view === '盔冠') {
    place(faceP(0, s.id === 11 ? 0.206 : 0.165, -0.023), s.id === 11 ? 0.836 : 0.69, 0.674);
    return;
  }
  if (view === '面部' || (view === '侧面' && s.tab === 0)) {
    place(faceP(0, s.id === 6 ? 0.112 : 0.101, 0.017), s.id === 6 ? 0.469 : s.id === 4 ? 0.434 : 0.425, 0.42);
    return;
  }
  if (view === '上身') {
    place(V(0, 1.37, 0.047), 1.462, 1.35);
    return;
  }
  if (view === '佩刀') {
    place(V(0.231, 1.008, -0.083), 0.929, 1.5);
    return;
  }
  if (s.tab === 1) {
    let size = s.id === 11 ? 2.92 : 2.77;
    place(V(0, s.id === 11 ? 1.137 : 1.064, 0.042), size, 2.64);
  } else place(V(0, 0.93, 0), 2.43, 1.97);
}
