// 林缘赤狐与坡地狗獾。尺寸为米，侧面朝 +X。眼、爪和针毛都随同一蒙皮绘制。
import { Color, Vector3, MathUtils } from 'three';

const { sin, cos, abs, PI, max } = Math;
const { smoothstep: S } = MathUtils;
const color = hex => new Color(hex);
const sides = [-1, 1], tau = 2 * PI;
const mix = (a, b, value, low, high) => [a, b, S(value, low, high)];
const dapple = ({ x, y, z }) => 1 + 0.104 * sin(x * 322 + y * 230 + z * 552) + 0.064 * cos(x * 171 - z * 745);

// The long axis runs from the tear duct back along the cheek. A bone at the
// centre of the eye narrows the entire cornea behind its upper and lower edges.
function eye(g, head, s, red) {
  const [x, y, z, r, dx] = red ? [0.335, 0.429, 0.0535, 0.0132, 0.846] : [0.36, 0.217, 0.065, 0.0107, 0.852];
  const dz = Math.sqrt(1 - dx * dx);
  const point = (q, v, d) => [
    x + r * (d * dz - q * dx),
    y + r * (v + 0.16 * q),
    s * (z + r * (d * dx + q * dz)),
  ];
  const lid = g.joint('eye' + s, head, x, y, s * z);
  const outline = [
    [-1.19, 0.04], [-0.84, 0.38], [-0.46, 0.61], [-0.04, 0.69],
    [0.35, 0.65], [0.86, 0.39], [1.27, 0.01],
  ];
  g.loft(
    outline.map(([q, h]) => [...point(q, 0, 0.04 - 0.104 * q * q), r * h, r * h * 0.79]),
    lid,
    (t, a, b, p) => {
      const u = (t - 0.49) * 2.45;
      const v = (p.y - y) / r - 0.16 * u;
      const ring = Math.hypot(u, v);
      const pupil = Math.hypot(u * (red ? 2.42 : 1), v);
      const fringe = S(abs(a), 0.65, 0.97);
      const iris = color(red ? 0xe6a447 : 0x985524).lerp(color(0x582d13), S(v, -0.54, 0.44));
      iris.multiplyScalar(1 + 0.13 * cos(23 * Math.atan2(v, u)));
      return iris.lerp(color(0x110e0f), max(fringe, S(ring, 0.63, 0.87), 1 - S(pupil, 0.39, 0.53)));
    },
    { seg: 16, steps: 4, up: new Vector3(dz, 0, s * dx) },
  );
  g.round(...point(-0.19, 0.22, 0.54), r * 0.157, r * 0.142, r * 0.15, lid, 0xfaf9ee, 6);
  g.stroke(
    [point(-1.31, 0.055, -0.085), point(-0.51, 0.56, 0.15), point(0.1, 0.694, 0.125),
      point(0.81, 0.436, 0.06), point(1.44, -0.04, -0.08)],
    [0.0004, 0.0018, 0.0022, 0.0017, 0.00045], lid, 0x201716, 6,
  );
}

function muzzle(g, head, red) {
  const [x, y, wr, lip] = red ? [0.431, 0.394, 0.021, 0.025] : [0.449, 0.17, 0.028, 0.033];
  const nose = g.joint('nose', head, x - 0.017, y);
  // Rounded dorsal plane, broad nostril wings and a cleft beneath the nose.
  g.loft(
    [[x - 0.018, y, 0, 0.01, 0.011], [x - 0.005, y, 0, 0.014, wr],
      [x + 0.006, y + 0.001, 0, 0.012, wr * 0.85], [x + 0.011, y, 0, 0.008, 0.012],
      [x + 0.012, y + 0.001, 0, 0, 0]],
    nose, (t, a) => color(0x191517).lerp(color(0x55494a), 0.62 * S(a, 0.41, 0.96)),
    { seg: 14, steps: 2 },
  );
  g.stroke([[x + 0.008, y - 0.004, 0], [x + 0.003, y - 0.013, 0], [x - 0.008, y - 0.022, 0]],
    [0.0018, 0.002, 0.0006], nose, 0x221b19, 5);
  const chin = red ? 0xffe8c6 : 0x39312a;
  g.loft(
    [[x - 0.119, y - 0.019, 0, 0.011, 0.021], [x - 0.089, y - 0.024, 0, 0.02, lip * 1.29],
      [x - 0.054, y - 0.028, 0, 0.015, lip], [x - 0.025, y - 0.028, 0, 0.009, lip * 0.75],
      [x - 0.012, y - 0.023, 0, 0.002, 0.004]],
    head, chin, { seg: 12, steps: 2, hair: -0.004 },
  );
  for (const s of sides) {
    g.round(x + 0.0069, y + 0.001, s * wr * 0.62, 0.0031, 0.0046, 0.0053, nose, 0x090708, 7);
    g.stroke([[x - 0.103, y - 0.008, s * lip * 1.42], [x - 0.074, y - 0.018, s * lip * 1.23],
      [x - 0.037, y - 0.024, s * lip * 0.94], [x - 0.013, y - 0.022, s * lip * 0.54]],
    [0.00027, 0.0019, 0.00145, 0.00062], head, 0x271716, 6);
    // Whisker tips curve behind their roots, with a fan above and below the lip.
    for (let n = 0; n < 5; n++) {
      const a = x - 0.026 - 0.006 * (n % 3), b = y - 0.012 + (n % 2) * 0.004;
      const dy = (n - 2) * 0.012;
      g.stroke(
        [[a, b, lip * s * 0.87], [a - 0.006, b + 0.6 * dy, s * (lip + 0.033)],
          [a - (red ? 0.037 : 0.019), b + dy - 0.009, s * (lip + 0.081 - 0.007 * abs(n - 2))]],
        [0.00053, 0.00029, 0.000018], head, n % 2 ? 0xe6dbc5 : 0x453832, 4,
        { up: new Vector3(0, 1, 0) },
      );
    }
  }
}

function foxHead(g, head) {
  g.loft(
    [[0.208, 0.414, 0, 0.018, 0.022], [0.241, 0.416, 0, 0.064, 0.073],
      [0.273, 0.415, 0, 0.073, 0.084], [0.302, 0.416, 0, 0.07, 0.071],
      [0.333, 0.412, 0, 0.056, 0.055], [0.355, 0.404, 0, 0.036, 0.04],
      [0.39, 0.396, 0, 0.028, 0.031], [0.414, 0.391, 0, 0.023, 0.025],
      [0.427, 0.389, 0, 0.014, 0.015], [0.43, 0.391, 0, 0, 0]],
    head,
    (t, a, b, p) => {
      const cheek = 1 - S(a, -0.36, 0.11 - 0.31 * S(t, 0.2, 0.62));
      const lip = S(t, 0.54, 0.66) * (1 - S(a, -0.29, 0.04));
      const tear = S(t, 0.36, 0.47) * (1 - S(t, 0.55, 0.71)) * (1 - S(abs(a - 0.21), 0.09, 0.38));
      const brow = S(p.x, 0.267, 0.3) * (1 - S(p.x, 0.334, 0.356)) * (1 - S(abs(a - 0.57), 0.09, 0.26));
      return color(0xbc5724).lerp(color(0xffb95a), 0.65 * brow)
        .lerp(color(0xffe7c7), max(cheek, lip)).lerp(color(0x382019), 0.89 * tear)
        .multiplyScalar(dapple(p));
    },
    { seg: 30, steps: 4, hair: t => t < 0.38 ? -0.017 : -0.0043, fuzz: 0.87 },
  );
  for (const s of sides) {
    const ear = g.joint('ear' + s, head, 0.259, 0.454, s * 0.047);
    g.loft(
      [[0.261, 0.439, s * 0.038, 0.018, 0.024], [0.26, 0.464, s * 0.049, 0.022, 0.04],
        [0.253, 0.49, s * 0.059, 0.018, 0.033], [0.245, 0.533, s * 0.07, 0.012, 0.02],
        [0.233, 0.567, s * 0.076, 0.005, 0.006], [0.232, 0.572, s * 0.077, 0, 0]],
      ear, (t, a, b) => {
        const face = (1 - S(a, -0.93, -0.4)) * S(t, 0.15, 0.26);
        const inner = color(0x48292a).lerp(color(0xb56a5d), S(t, 0.28, 0.65));
        inner.lerp(color(0xe8caa5), S(abs(b), 0.42, 0.81));
        return color(0x211a1a).lerp(inner, face).lerp(color(0x20191a), S(t, 0.63, 0.84));
      }, { seg: 17, steps: 3, hair: 0.0053, twist: s * 0.19 },
    );
    eye(g, head, s, true);
  }
  muzzle(g, head, true);
}

function badgerHead(g, head) {
  g.loft(
    [[0.206, 0.223, 0, 0.048, 0.06], [0.249, 0.223, 0, 0.082, 0.099],
      [0.288, 0.225, 0, 0.096, 0.1], [0.322, 0.216, 0, 0.083, 0.086],
      [0.357, 0.206, 0, 0.065, 0.066], [0.386, 0.195, 0, 0.048, 0.051],
      [0.414, 0.18, 0, 0.04, 0.041], [0.439, 0.168, 0, 0.03, 0.032],
      [0.448, 0.166, 0, 0.009, 0.009], [0.45, 0.166, 0, 0, 0]],
    head,
    (t, a, b, p) => {
      // Two tapering charcoal bands run from the ear, over the eye and onto the muzzle.
      const drop = 0.214 + (0.36 - p.x) * 0.52;
      const width = 0.043 - 0.028 * S(t, 0.31, 0.75);
      const mask = (1 - S(abs(p.y - drop), 0.64 * width, width)) * S(abs(b), 0.31, 0.66);
      const chin = 1 - S(a, -0.72, -0.43);
      return color(0xefe3cf).lerp(color(0x1e1c1a), max(mask, chin)).multiplyScalar(dapple(p));
    }, { seg: 32, steps: 4, hair: t => t < 0.44 ? -0.0103 : -0.0048 },
  );
  for (const s of sides) {
    const ear = g.joint('ear' + s, head, 0.256, 0.269, s * 0.072);
    g.loft(
      [[0.26, 0.251, s * 0.066, 0.013, 0.019], [0.261, 0.277, s * 0.083, 0.016, 0.028],
        [0.259, 0.302, s * 0.091, 0.013, 0.026], [0.256, 0.316, s * 0.092, 0.007, 0.017],
        [0.254, 0.32, s * 0.092, 0, 0]],
      ear, (t, a, b) => color(a > 0 ? 0x352f2b : 0x412d2a)
        .lerp(color(0xf4e7cd), max(S(t, 0.61, 0.76), S(abs(b), 0.81, 0.93))),
      { seg: 16, steps: 3, hair: 0.0045, twist: 0.51 * s },
    );
    eye(g, head, s, false);
  }
  muzzle(g, head, false);
}

// At the elbow the front limbs fold towards the chest. A pronounced hock
// behind the stifle gives the hind limbs a longer, reverse profile.
function legs(g, spine, red) {
  for (const s of sides) for (const sign of sides) {
    const fore = sign > 0;
    const [x, y, width] = red
      ? (fore ? [0.167, 0.314, 0.058] : [-0.17, 0.322, 0.061])
      : (fore ? [0.173, 0.181, 0.091] : [-0.171, 0.189, 0.092]);
    const z = width * s, key = sign + ':' + s;
    const elbow = x - sign * (red ? 0.064 : 0.047), knee = red ? 0.178 : 0.113;
    const ankle = x + (fore ? 0.005 : -0.01), rise = red ? 0.037 : 0.027;
    const leg = g.joint('leg' + key, spine, x, y, z);
    const shin = g.joint('shin' + key, leg, elbow, knee, z);
    const foot = g.joint('foot' + key, shin, ankle, rise, z);
    const bulk = fore ? 0.056 : red ? 0.074 : 0.083;
    const heel = ankle - (fore ? 0.013 : red ? 0.038 : 0.018);
    const low = red ? 0.082 : 0.06;
    const paw = red ? 0.023 : 0.032;
    g.loft(
      [[x, y + 0.067, z * 0.72, 0.02, 0.02], [x, y + 0.009, z * 0.85, bulk, 0.045],
        [x + (fore ? -0.024 : 0.021), (y + knee) * 0.5, z, bulk * 0.93, 0.043],
        [elbow, knee, z, 0.038, 0.031], [heel, low, z, paw * 0.9, paw * 0.77],
        [ankle - 0.003, rise + 0.006, z, paw * 0.67, paw * 0.69],
        [ankle, 0.018, z, 0.011, 0.011]],
      (t, q) => {
        const h = q[1];
        if (h > y - 0.028) return mix(leg, spine, h, y - 0.028, y + 0.04);
        if (h < low) return mix(foot, shin, h, rise - 0.012, rise + 0.025);
        return mix(shin, leg, h, knee - 0.034, knee + 0.035);
      },
      (t, a, b, p) => color(0x251d1a)
        .lerp(color(red ? 0xb45a2a : 0x69655e), S(p.y, red ? 0.135 : 0.155, red ? 0.28 : 0.247))
        .multiplyScalar(dapple(p)),
      { seg: 13, steps: 3, hair: t => t < 0.54 ? 0.0093 : 0.0033, fuzz: 0.68 },
    );
    g.round(ankle + 0.006, 0.022, z, 0.031, 0.022, paw, foot, 0x271f1b, 10);
    const toes = !red && fore ? 5 : 4;
    for (let i = 0; i < toes; i++) {
      const u = (2 * i) / (toes - 1) - 1;
      const X = ankle + 0.036 - 0.009 * u * u, Z = z + u * paw * 0.72;
      g.round(X, 0.012, Z, 0.017, 0.012, paw * 0.32, foot, 0x392d24, 6);
      if (!red || abs(u) < 1) {
        const L = !red && fore ? 0.031 : 0.019;
        g.stroke([[X + 0.009, 0.013, Z], [X + L * 0.79, 0.011, Z + u * 0.001],
          [X + L, 0.004, Z + u * 0.002]], [0.004, 0.0034, 0.00021], foot,
        red ? 0x413833 : 0xc09870, 5, { steps: 1 });
      }
    }
  }
}

export function fox(g) {
  const spine = g.joint('spine', null, 0, 0.316);
  const neck = g.joint('neck', spine, 0.106, 0.325);
  const head = g.joint('head', neck, 0.273, 0.411);
  g.loft(
    [[-0.272, 0.322, 0, 0.012, 0.017], [-0.251, 0.319, 0, 0.074, 0.058],
      [-0.187, 0.317, 0, 0.098, 0.088], [-0.107, 0.32, 0, 0.089, 0.077],
      [-0.043, 0.321, 0, 0.09, 0.073], [0.056, 0.312, 0, 0.109, 0.094],
      [0.123, 0.319, 0, 0.114, 0.092], [0.173, 0.34, 0, 0.106, 0.091],
      [0.217, 0.369, 0, 0.091, 0.078], [0.247, 0.399, 0, 0.072, 0.063],
      [0.284, 0.41, 0, 0.035, 0.04]],
    (t, q) => q[0] < 0.206 ? mix(spine, neck, q[0], 0.077, 0.201) : mix(neck, head, q[0], 0.206, 0.275),
    (t, a, b, p) => {
      const white = 1 - S(a, -0.89 + S(t, 0.56, 0.79) * 0.65, -0.57 + S(t, 0.56, 0.79) * 0.66);
      const mantle = S(a + 0.1 * cos(p.x * 80 + p.z * 10), 0.45, 0.94);
      return color(0xc76728).lerp(color(0x723723), mantle * 0.73)
        .lerp(color(0xffefd5), white).multiplyScalar(dapple(p));
    }, { seg: 25, steps: 4, hair: t => t > 0.59 ? -0.026 : -0.019, fuzz: 0.86 },
  );
  foxHead(g, head);
  legs(g, spine, true);
  const tail = g.joint('tail', spine, -0.212, 0.341);
  const mid = g.joint('mid', tail, -0.417, 0.221);
  const tip = g.joint('tip', mid, -0.588, 0.145);
  g.loft(
    [[-0.209, 0.34, 0, 0.036, 0.037], [-0.29, 0.316, 0, 0.047, 0.044],
      [-0.368, 0.253, 0, 0.063, 0.065], [-0.436, 0.206, 0, 0.077, 0.074],
      [-0.53, 0.163, 0, 0.08, 0.079], [-0.608, 0.145, 0, 0.069, 0.063],
      [-0.687, 0.145, 0, 0.041, 0.036], [-0.738, 0.158, 0, 0.002, 0.001]],
    t => t < 0.43 ? mix(tail, mid, t, 0.11, 0.43) : mix(mid, tip, t, 0.45, 0.81),
    (t, a, b, p) => color(0xc67537).lerp(color(0x382522), S(-a, -0.2, 1) * 0.67)
      .lerp(color(0xffefd6), S(t + b * 0.044 + 0.016 * sin(a * 18), 0.67, 0.76)).multiplyScalar(dapple(p)),
    { seg: 21, steps: 5, hair: 0.033, fuzz: 0.99 },
  );
}

export function badger(g) {
  const spine = g.joint('spine', null, 0, 0.193);
  const neck = g.joint('neck', spine, 0.173, 0.211);
  const head = g.joint('head', neck, 0.287, 0.213);
  g.loft(
    [[-0.299, 0.197, 0, 0.017, 0.021], [-0.279, 0.201, 0, 0.083, 0.08],
      [-0.222, 0.199, 0, 0.129, 0.129], [-0.158, 0.195, 0, 0.143, 0.144],
      [-0.081, 0.193, 0, 0.14, 0.14], [0.008, 0.189, 0, 0.129, 0.131],
      [0.104, 0.193, 0, 0.125, 0.123], [0.178, 0.203, 0, 0.12, 0.109],
      [0.231, 0.222, 0, 0.1, 0.105], [0.278, 0.223, 0, 0.073, 0.09],
      [0.298, 0.219, 0, 0.035, 0.037]],
    (t, q) => q[0] < 0.232 ? mix(spine, neck, q[0], 0.136, 0.228) : mix(neck, head, q[0], 0.232, 0.287),
    (t, a, b, p) => {
      const fleck = dapple(p) + 0.19 * sin(430 * p.y - 815 * p.z + 407 * p.x);
      const streak = S(a + 0.15 * cos(14 * p.x), -0.42, 0.38);
      return color(0x292422).lerp(color(0xaca59b), streak * S(fleck, 0.39, 1.31))
        .lerp(color(0x302d2b), 0.48 * S(a, 0.85, 1));
    }, { seg: 29, steps: 4, hair: -0.024, fuzz: 0.96, uv: 0.095 },
  );
  badgerHead(g, head);
  legs(g, spine, false);
  const tail = g.joint('tail', spine, -0.245, 0.225);
  g.loft(
    [[-0.238, 0.229, 0, 0.029, 0.023], [-0.299, 0.214, 0, 0.043, 0.043],
      [-0.356, 0.179, 0, 0.047, 0.038], [-0.398, 0.156, 0, 0.029, 0.029],
      [-0.431, 0.153, 0, 0.002, 0.002]],
    tail, (t, a, b, p) => color(0x867e73).lerp(color(0xd7cbb7), S(t, 0.58, 0.93)).multiplyScalar(dapple(p)),
    { seg: 16, steps: 4, hair: 0.022, fuzz: 0.93 },
  );
}

// While running, the longer stride is spent in suspension. Remap the stance
// interval so a planted foot covers the same ground as the moving animal.
function gait(j, phase, speed, stride, move, run, dip, red, placeFeet) {
  const stretch = 1 + (red ? 1.10 : 0.92) * S(speed, 0.95, 3.58);
  const contact = 0.61 - run * 0.16;
  const stance = contact / stretch;
  for (const sign of sides) for (const s of sides) {
    const key = sign + ':' + s;
    const walk = (s * sign < 0 ? 0.5 : 0) + sign * 0.046;
    const gallop = (sign > 0 ? 0 : 0.5) + s * 0.046;
    const offset = walk + (gallop - walk) * run;
    const u = (phase / tau + 2 - offset) % 1;
    const progress = u < stance ? u * stretch : contact + (u - stance) * (1 - contact) / (1 - stance);
    const leg = j['leg' + key], shin = j['shin' + key], foot = j['foot' + key];
    const ankleX = leg.position.x + shin.position.x + foot.position.x;
    const { x: roll, z: pitch } = j.spine.rotation;
    const reach = dip - pitch * ankleX + roll * leg.position.z;
    placeFeet(red ? 'fox' : 'badger', j.spine, leg, shin, foot,
      progress * tau, move, run, stride, reach, sign);
    foot.rotation.z -= pitch;
    foot.rotation.x = -roll;
  }
}

function animate({ joints: j, t, phase, speed, alert, feed, stride, placeFeet }, red) {
  const move = S(speed, 0.028, red ? 0.68 : 0.45);
  const run = S(speed, red ? 1.5 : 1.06, red ? 3.82 : 2.87);
  const breathe = sin(t * (red ? 2.84 : 3.14));
  const sniff = sin(t * 9.73 + sin(2.26 * t));
  const foraging = (1 - move) * feed * (1 - alert);
  const lower = foraging * S(0.5 + 0.5 * sin(t * (red ? 1.46 : 1.92) + 0.37 * sin(t)), 0.13, 0.82);
  const hop = (red ? 0.049 : 0.018) * run * max(0, cos(2 * phase - 4.58)) ** 2;
  const dip = (red ? 0.027 : 0.014) * move * (0.86 + 0.14 * sin(phase * 2));
  const body = j.spine;
  body.position.y = (red ? 0.316 : 0.193) + (red ? 0.0021 : 0.0016) * breathe + hop - dip;
  body.scale.z = 1 + 0.012 * breathe;
  body.rotation.x = (red ? 0.016 : 0.057) * move * (1 - run) * sin(phase);
  body.rotation.z = 0.067 * run * cos(phase + 1.15);
  gait(j, phase, speed, stride, move, run, dip, red, placeFeet);
  // Lower the withers instead of pitching the planted hind feet off the slope.
  j.neck.position.y = red ? 0.009 - 0.022 * lower : 0.018 - 0.011 * lower;
  j.neck.rotation.z = alert * 0.134 - (red ? 1.2 : 0.41) * lower - (red ? 0.26 : 0.067) * run;
  j.neck.rotation.y = (0.11 * foraging + 0.062 * alert) * sin(t * 2.95);
  j.head.rotation.z = (red ? -0.075 : -0.272) * lower + sniff * (0.013 + 0.044 * foraging)
    + 0.041 * move * sin(phase * 2 - 0.79) + 0.054 * alert;
  j.head.rotation.y = (0.14 - 0.071 * move + 0.2 * alert) * sin(t * 1.79 + sin(0.72 * t));
  j.nose.scale.z = 1 + (0.031 + 0.07 * foraging) * sniff;
  for (const s of sides) {
    const twitch = max(0, cos(4.15 * t + s * 0.71 + 1.13 * sin(t))) ** 23;
    const ear = j['ear' + s];
    ear.rotation.z = (red ? 0.38 : 0.16) * run - alert * 0.127 + 0.085 * twitch;
    ear.rotation.y = s * (0.052 * sin(t * 3.44) + 0.25 * twitch - 0.12 * alert);
    const lid = j['eye' + s];
    const blink = max(0, cos(1.67 * t + 0.48 * sin(1.21 * t) + 0.007 * s)) ** 194;
    lid.scale.y = (1 + 0.063 * alert) * (1 - 0.946 * blink);
  }
  j.tail.rotation.y = (red ? 0.19 : 0.092) * sin(1.47 * t) + 0.15 * move * sin(phase - 0.51);
  j.tail.rotation.z = -(red ? 0.36 : 0.25) * run - 0.089 * alert + 0.051 * sin(2.17 * t);
  if (red) {
    j.mid.rotation.y = 0.21 * sin(1.47 * t - 0.86) + 0.076 * move * sin(phase - 1.26);
    j.mid.rotation.z = -0.082 * lower + 0.104 * run * cos(phase - 0.92);
    j.tip.rotation.y = 0.19 * sin(1.47 * t - 1.57) + 0.13 * move * sin(phase - 1.92);
    j.tip.rotation.z = 0.113 * sin(t * 2.17 - 1.37) - 0.15 * lower;
  }
  return hop;
}

export const burrowMotion = {
  fox: { stride: 0.602, pose: args => animate(args, true) },
  badger: { stride: 0.354, pose: args => animate(args, false) },
};
