// Two grassland birds. Dimensions and poses are in the same metre / +X
// frame as the other skinned animals. Only the mesh builder needs Three.
import { Color, MathUtils } from 'three';

const { PI, sin, cos, abs, max, min, pow } = Math;
const tau = 2 * PI, sides = [-1, 1];
const { smoothstep: S, lerp } = MathUtils;
const color = (rgb, value = 1) => new Color(rgb).multiplyScalar(value);
const blend = (a, b, weight) => [a, b, weight];

// The long saddle, copper breast and dark flank crescents of a cock pheasant.
// The pattern is continuous across the seam at the top of the back.
function copper(t, top, side, p, theta) {
  const pen = 0.5 + 0.5 * cos(11 * theta);
  const edge = S(cos(14 * PI * t - 2.6 * pen), 0.19, 0.92);
  const breast = S(t, 0.49, 0.85);
  const c = color(0x413a33).lerp(color(0xb0662c), S(top, -0.97, -0.16));
  c.lerp(color(0xd18c4b), (1 - breast) * S(top, -0.31, 0.43));
  c.lerp(color(0x933c19), breast * (1 - S(top, 0.01, 0.8)));
  c.lerp(color(0x331e19), edge * (0.48 + 0.48 * pen));
  c.lerp(color(0xd8b171), S(pen, 0.73, 1) * 0.33 * S(top, -0.2, 0.95));
  return c.multiplyScalar(0.88 + 0.13 * sin(p.x * 249 + abs(p.z) * 164));
}

// Buff pinstripes break across the scapulars. The underside becomes warm
// cream with discrete dark spots instead of the pheasant's copper scales.
function mottled(t, top, side, p, theta) {
  const streak = cos(9 * theta - 1.54 * sin(t * 13));
  const spot = cos(11 * theta + 1.74 * sin(t * 26)) * cos(27 * t);
  const c = color(0xf0d5a7).lerp(color(0xc79356), S(top, -0.94, -0.36));
  c.lerp(color(0x65422e), S(top, -0.27, 0.39));
  c.lerp(color(0x38281f), S(spot, 0.36, 0.93) * S(top, -0.91, -0.49));
  c.lerp(color(0xf9dfa7), S(streak, 0.48, 1) * S(top, -0.38, 0.15));
  return c.multiplyScalar(0.97 + 0.12 * sin(abs(p.z) * 280 - p.y * 119 + t * 15));
}

export function ringneck(g) {
  const body = g.joint('spine', null, 0, 0.218);
  const neck = g.joint('neck', body, 0.092, 0.217);
  const head = g.joint('head', neck, 0.14, 0.347);
  g.loft([
    [-0.194, 0.239, 0, 0.008, 0.009], [-0.146, 0.233, 0, 0.042, 0.048],
    [-0.091, 0.227, 0, 0.071, 0.066], [-0.036, 0.213, 0, 0.087, 0.082],
    [0.029, 0.217, 0, 0.093, 0.087], [0.093, 0.227, 0, 0.085, 0.071],
    [0.138, 0.233, 0, 0.061, 0.054], [0.168, 0.235, 0, 0.029, 0.026],
    [0.174, 0.238, 0, 0.001, 0.001],
  ], body, copper, { seg: 24, steps: 4, hair: -0.012, fuzz: 0.52 });
  g.loft([
    [0.069, 0.195, 0, 0.056, 0.056], [0.099, 0.233, 0, 0.069, 0.061],
    [0.118, 0.272, 0, 0.057, 0.052], [0.121, 0.305, 0, 0.043, 0.043],
    [0.124, 0.32, 0, 0.042, 0.042], [0.13, 0.337, 0, 0.039, 0.038],
    [0.142, 0.357, 0, 0.034, 0.034], [0.158, 0.373, 0, 0.027, 0.03],
  ], (t) => t < 0.63 ? blend(body, neck, S(t, 0, 0.34)) : blend(neck, head, S(t, 0.69, 0.99)),
  (t, a, b, p) => {
    const collar = S(t, 0.396, 0.439) * (1 - S(t, 0.482, 0.526));
    return color(0xa3511d).lerp(color(0x4e2013), S(t, 0.15, 0.39))
      .lerp(color(0x123a3d), S(t, 0.35, 0.44))
      .lerp(color(0x176557), S(t, 0.5, 0.84) * abs(b))
      .lerp(color(0xfff7de), collar)
      .multiplyScalar(0.89 + 0.13 * cos(p.y * 520 - abs(b) * 18));
  }, { seg: 18, steps: 4, hair: (t) => t > 0.41 ? -0.003 : -0.012, fuzz: 0.52 });
  face(g, head, true);
  plumage(g, body, true);
}

export function quail(g) {
  const body = g.joint('spine', null, 0, 0.096);
  const neck = g.joint('neck', body, 0.044, 0.097);
  const head = g.joint('head', neck, 0.072, 0.141);
  g.loft([
    [-0.093, 0.101, 0, 0.005, 0.005], [-0.074, 0.098, 0, 0.028, 0.028],
    [-0.045, 0.095, 0, 0.043, 0.042], [-0.009, 0.093, 0, 0.053, 0.048],
    [0.025, 0.096, 0, 0.054, 0.045], [0.052, 0.101, 0, 0.048, 0.037],
    [0.076, 0.106, 0, 0.029, 0.025], [0.087, 0.112, 0, 0, 0],
  ], body, mottled, { seg: 24, steps: 4, hair: -0.007, fuzz: 0.61, uv: 0.087 });
  g.loft([
    [0.025, 0.082, 0, 0.029, 0.032], [0.042, 0.097, 0, 0.041, 0.039],
    [0.053, 0.117, 0, 0.038, 0.035], [0.061, 0.131, 0, 0.031, 0.031],
    [0.072, 0.144, 0, 0.026, 0.024], [0.08, 0.153, 0, 0.021, 0.018],
  ], (t) => t < 0.5 ? blend(body, neck, S(t, 0, 0.46)) : blend(neck, head, S(t, 0.56, 0.94)),
  (t, a, b, p, theta) => mottled(t, a, b, p, theta)
    .lerp(color(0xf0c887), S(t, 0.4, 0.7) * S(-a, 0.34, 0.76)),
  { seg: 16, steps: 4, hair: -0.004, uv: 0.068 });
  face(g, head, false);
  plumage(g, body, false);
}

// Face coordinates use the orbital centre as origin. The jaw and eyelids
// move on their own, so the glint disappears under the lid during a blink.
function face(g, head, cock) {
  const x = cock ? 0.173 : 0.088, y = cock ? 0.382 : 0.154;
  const l = cock ? 0.001 : 0.00059;
  const at = (u, v, w = 0) => [x + l * u, y + l * v, l * w];
  const shape = (points, bone, dye, seg, steps = 2) =>
    g.loft(points.map(([u, v, w, a, b]) => [...at(u, v, w), l * a, l * b]), bone, dye, {seg, steps, uv: 49 * l});
  const oval = (u, v, w, rx, ry, rz, bone, tint, seg = 8) =>
    g.round(...at(u, v, w), rx * l, ry * l, rz * l, bone, tint, seg);
  shape([
    [-61, -11, 0, 3, 2], [-51, -6, 0, 20, 19], [-36, -3, 0, 33, 31],
    [-15, 0, 0, 36, 36], [2, -1, 0, 34, 35], [18, -3, 0, 27, 28],
    [29, -6, 0, 16, 19], [34, -7, 0, 4, 5],
  ], head, (t, top, side, p) => {
    if (cock) return color(0x112831).lerp(color(0x117263), S(top, -0.18, 0.89))
      .lerp(color(0x243959), S(t, 0.52, 0.83) * S(top, 0.02, 0.86));
    const eyebrow = (p.y - y) / l + (0.55 - t) * 13;
    return color(0x5f402a)
      .lerp(color(0xdfad68), S(-top, 0.17, 0.51))
      .lerp(color(0x332116), (1 - S(abs(eyebrow), 3, 9)) * abs(side))
      .lerp(color(0xf3d899), (1 - S(abs(eyebrow - 13), 3, 8)) * abs(side))
      .lerp(color(0xd4b379), S(top, 0.88, 0.999) * 0.82);
  }, 20, 3);
  const jaw = g.joint('jaw', head, ...at(20, -14));
  const tip = cock ? 76 : 57;
  shape([
    [19, -6, 0, 8, 14], [30, -5, 0, 11, 13], [42, -6, 0, 9, 9.5],
    [tip - 8, -10, 0, 5, 5], [tip - 2, -14, 0, 3, 2], [tip, -18, 0, 0, 0],
  ], head, (t, top) => color(cock ? 0xb39561 : 0x736051)
    .lerp(color(cock ? 0xffe9bb : 0x292725), S(t, 0.19, 0.92))
    .lerp(color(0x322823), 1 - S(top, -1, -0.75)), 10);
  shape([[18, -16, 0, 6, 12], [31, -19, 0, 5, 11], [43, -19, 0, 4, 8],
    [tip - 4, -16.5, 0, 0.5, 1]], jaw, cock ? 0xd8bc86 : 0x614d39, 8);
  for (const side of sides) {
    const eye = g.joint('eye' + side, head, ...at(0, 0, side * 35));
    if (cock) {
      const red = (t, a, b, p) => color(0xd3230d, 0.86 + 0.23 * sin(p.y * 811 + 4.8 * b));
      shape([[-38, -5, 20], [-30, -3, 28, 12, 5], [-15, -5, 33, 21, 6],
        [4, -2, 32, 20, 6], [19, -4, 24, 15, 6], [26, -9, 18]]
        .map(([u, v, z, a = 1, b = 1]) => [u, v, side * z, a, b]), head, red, 12);
      // The paired ear tufts point behind the crown, separate from the cheek.
      for (let j = 0; j < 3; j++) {
        shape([[-9, 18, side * 19, 1, 1], [-27, 24 - j * 3, side * 22, 6, 4],
          [-50, 30 - j * 6, side * 22, 5, 3], [-71 + 5 * j, 42 - j * 9, side * 25, 0, 0]],
        head, j === 2 ? 0x154a43 : 0x153235, 6);
      }
    } else {
      shape([[-51, 1, side * 17, 1, 1], [-32, 9, side * 30, 4, 2],
        [-10, 14, side * 33, 4, 2.5], [12, 14, side * 27, 3, 2],
        [24, 8, side * 20, 0.5, 0.5]], head, 0xf5dbab, 6);
      shape([[-34, -8, side * 29, 1, 1], [-18, -1, side * 34, 4, 2.5],
        [3, 0, side * 34, 6, 3], [18, -4, side * 26, 2, 2]], head, 0x352217, 6);
    }
    oval(37, -3.5, side * 10.5, 5.3, 1.9, 1.45, head, 0x3e3022, 6);
    const z = cock ? 37.5 : 36;
    oval(0, 0, side * z, 8.4, 8.1, 2.7, head, cock ? 0x742316 : 0x8f6638);
    oval(0, 0, side * (z + 1), 7, 6.8, 3, eye, cock ? 0xd69b40 : 0x4d3019, 10);
    oval(0.6, 0.3, side * (z + 2.65), cock ? 4.2 : 5.9, cock ? 4.3 : 5.7, 2.6, eye, 0x0f1010, 10);
    oval(2.25, 2.8, side * (z + 4.7), 1.45, 1.17, 1.04, eye, 0xfffafa, 6);
  }
}

function plumage(g, body, cock) {
  const start = cock ? [-0.129, 0.25] : [-0.058, 0.112];
  const tail = g.joint('tail', body, ...start);
  const fan = sides.map((s) => g.joint('fan' + s, tail, ...start));
  const n = cock ? 4 : 3;
  for (let i = -n; i <= n; i++) {
    const f = abs(i) / n, rows = [];
    const length = cock ? 0.521 - 0.317 * f : 0.063 - 0.017 * f;
    const stripes = cock ? 11 - abs(i) * 2 : 3;
    for (let j = 0; j <= 3 * stripes; j++) {
      const t = j / (3 * stripes);
      const y = cock ? 0.018 * sin(t * PI) - 0.094 * t - f * 0.018
        : -0.018 * t - 0.012 * f;
      const radius = (0.51 + 0.49 * S(t, 0, 0.34)) * (1 - S(t, 0.72, 1));
      rows.push([start[0] - length * t, start[1] + y,
        i * (cock ? 0.004 + 0.005 * t : 0.003 + 0.005 * t),
        (cock ? .0035 : .0018) * radius, (cock ? 0.019 : 0.008) * radius]);
    }
    g.loft(rows, () => blend(tail, fan[i < 0 ? 0 : 1], f), (t, a, b) => {
      const bar = S(cos(tau * stripes * t + 0.52 * abs(b)), 0.08, 0.88);
      return color(cock ? 0xc69152 : 0x88633b).lerp(color(0x392b24), 0.91 * bar)
        .lerp(color(0xefca96), 0.32 * abs(b)).multiplyScalar(1.03 - 0.33 * f);
    }, {seg: 8, steps: 1, uv: 0.083});
  }
  for (const s of sides) {
    wing(g, body, cock, s);
    leg(g, body, cock, s);
  }
}

// In the folded position, the long axes of the feathers run backwards.
// Unfolding rolls the chord into the horizontal plane and opens the hand.
function wing(g, body, cock, s) {
  const sx = cock ? 0.001 : 0.00049;
  const sy = cock ? 0.001 : 0.00057;
  const center = cock ? 0.218 : 0.096;
  const at = (x, y, z) => [x * sx, center + y * sy, z * sy * s];
  const shoulder = g.joint('wing' + s, body, ...at(91, 34, 61));
  const wrist = g.joint('wrist' + s, shoulder, ...at(-11, 8, 88));
  const feather = (rows, section, tint, seg, steps) =>
    g.loft(rows.map(([x, y, z, a, b]) => [...at(x, y, z), a * sy, b * sy]),
      section, tint, {seg, steps, uv: 89 * sx});
  const bind = (t) => blend(shoulder, wrist, S(t, 0.2, 0.58));

  // Airfoil under the feather roots closes the armpit on the upstroke.
  feather([[109, 25, 46, 4, 5], [63, 19, 69, 37, 13], [10, 9, 75, 56, 18],
    [-42, 2, 77, 54, 12], [-110, 1, 69, 29, 6], [-145, -4, 52, 1, 1]],
  bind, cock ? 0x77604b : 0x735337, 10, 2);
  for (let i = -5; i <= 5; i++) {
    const q = i / 5, arc = q * q;
    const span = cock ? 212 - (q > 0 ? 52 : 146) * arc : 179 - (q > 0 ? 48 : 123) * arc;
    const end = 12 + 52 * q, y = 63 * q, z = 93 - 22 * arc;
    feather([
      [103 - 13 * arc, 19 + 23 * q, 48, 4, 2], [64, 11 + y * 0.81, z - 14, 13, 5],
      [0, y, z, 14.5, 4], [-span * 0.56, y * 0.9, z - 6, 12.5, 4],
      [-span * 0.89, end - 7, z - 19, 9, 2.4], [-span, end, z - 30, 0, 0],
    ], bind, (t, a, b) => {
      const line = 1 - S(abs(a), 0, 0.74);
      const band = S(cos(9.4 * PI * t + i * 0.24), 0.11, 0.92);
      return color(cock ? 0x625045 : 0x493626)
        .lerp(color(0xae8050), band * (0.24 + 0.58 * abs(a)))
        .lerp(color(0xdbc59f), line * (cock ? 0.12 : 0.44))
        .lerp(color(0x362b22), 0.57 * S(t, 0.81, 1));
    }, 8, 2);
  }
  // Imbricated greater and lesser coverts stand proud of the primaries.
  for (let layer = 0; layer < 2; layer++) {
    const count = layer ? 6 : 8;
    for (let i = 0; i < count; i++) {
      const q = -1 + 2 * (i + 0.34 * layer) / (count - 1);
      const y = q * 52 + layer * 15, z = (cock ? 98 : 91) + layer * 3 - 25 * q * q;
      const end = 118 - 61 * layer - 46 * q * q + 7 * sin(2.42 * i);
      feather([
        [113, y * 0.41 + 19, 46, 1, 1], [72, y * 0.8 + 11, z - 17, 13, 4],
        [28, y, z - 4, 16, 5], [-0.39 * end, y + 1, z, 15, 4],
        [-0.87 * end, y + 5, z - 7, 10, 2], [-end, y + 9, z - 13, 0, 0],
      ], (t) => blend(shoulder, wrist, S(t, 0.3, 0.9) * (layer ? 0.44 : 0.93)),
      (t, a) => {
        const edge = S(abs(a), 0.45, 1);
        const shaft = 1 - S(abs(a), .04, .31);
        const c = cock ? color(layer ? 0xb16429 : 0x7a827a) : color(0x594632);
        c.lerp(color(cock ? 0x382419 : 0x261c17), S(t, 0.5, 0.81) * 0.86);
        const bars = S(cos(25*t+2.7*abs(a)+i*.9),.31,.92);
        c.lerp(color(cock ? 0x9c703e : 0xaf8759), bars*(1-shaft)*.70);
        c.lerp(color(0xe4c599), (cock ? .21 : .14)*edge + (cock ? 0.12 : 0.85) * shaft);
        return c.lerp(color(0xefd1a4), S(t, 0.84, 1) * 0.86).multiplyScalar(0.94 + 0.14 * sin(4 * i));
      }, 14, 5);
    }
  }
}

function leg(g, body, cock, s) {
  const l = cock ? 0.001 : 0.00043;
  const z = cock ? s * 0.033 : s * 0.019;
  const at = (x, y, dz = 0) => [l * x, l * y, z + l * dz];
  const knee = g.joint('leg1:' + s, body, ...at(14, 175));
  const hock = g.joint('shin1:' + s, knee, ...at(-27, 88));
  const foot = g.joint('foot1:' + s, hock, ...at(5, 11));
  const tint = cock ? 0x81765e : 0xb48b63;
  const line = (points, radii, bone, tone, seg = 6, opts = {}) =>
    g.stroke(points.map((p) => at(...p)), radii.map((r) => r * l), bone, tone, seg, opts);
  line([[20, 187], [4, 152], [-13, 119], [-27, 87]],
    [27, 29, 21, 8], knee, cock ? 0x744021 : 0xb28b5d, 10, {hair: l * 8});
  line([[-27, 94], [-23, 81], [-7, 42], [5, 9]], [8, 7, 5, 6], hock,
    (t) => color(tint, 0.96 + 0.17 * cos(t * PI * 6)), 8);
  if (cock) line([[-16, 56], [-26, 58], [-36, 65]], [6, 4, 0.4], hock, 0x654932);
  for (let i = -1; i <= 2; i++) {
    const back = i === 2;
    const dx = back ? -32 : i ? 42 : 61;
    const dz = back ? 2 * s : i * 28;
    line([[5, 10], [5 + dx * 0.43, 6.1, 0.46 * dz], [5 + dx * 0.84, 4, 0.89 * dz],
      [5 + dx, 2, dz]], [5, 4.3, 3.5, 0.5], foot, (t) => color(t > 0.72 ? 0x443724 : tint));
  }
}

// One short flush per fright. A new flight requires a calm interval, so an
// animal running from the player does not bounce repeatedly. The flight
// height is also returned to the hit, contact-shadow and harvest systems.
function gait(cock) {
  const stride = cock ? 0.251 : 0.124;
  const height = cock ? 0.218 : 0.096;
  const duration = cock ? 0.86 : 0.64;
  const flapRate = cock ? 7.3 : 10.2;
  function pose({ joints, t, phase, speed, alert, feed, placeFeet }) {
    const { spine, neck, head, tail, jaw } = joints;
    const memory = spine.userData;
    if (memory.time === undefined || t < memory.time) {
      memory.armed = true;
      memory.start = -10;
    }
    memory.time = t;
    if (alert < 0.24 && t > memory.start + duration + 0.38) memory.armed = true;
    if (memory.armed && alert > 0.6 && speed > (cock ? 1.07 : 0.74)) {
      memory.start = t;
      memory.armed = false;
    }
    const age = t - memory.start;
    const u = MathUtils.clamp((age - 0.076) / duration, 0, 1);
    const lift = (cock ? 0.52 : 0.34) * 4 * u * (1 - u);
    const airborne = S(u, 0, 0.17) * (1 - S(u, 0.72, 1));
    const wings = S(age, 0, 0.097) * (1 - S(age, duration, duration + 0.22));
    const stroke = age * tau * flapRate + 0.49;
    const move = S(speed, 0.028, cock ? 0.39 : 0.28);
    const run = S(speed, cock ? 0.73 : 0.52, cock ? 2.04 : 1.48);
    const walk = move * (1 - airborne);
    const pulse = sin(t * (cock ? 3.12 : 4.42));
    const rhythm = t * (cock ? 4.2 : 5.9) + 1.12 * sin(1.22 * t);
    const peck = S(cos(rhythm), -0.21, 0.98) * feed * (1 - alert) * (1 - move) * (1 - wings);
    const strideBeat = sin(2 * phase);
    const dip = (cock ? 0.015 : 0.007) * walk * (0.68 + 0.32 * strideBeat);
    const turn = sin(1.28 * t + 0.8 * sin(3.69 * t));
    const pitch = -0.041 * peck - 0.071 * run + 0.019 * strideBeat * walk + 0.16 * (1 - 2 * u) * airborne;
    spine.position.y = height + lift - dip;
    spine.rotation.set(0.042 * sin(phase) * walk, 0, pitch);
    spine.scale.y = 1 + 0.007 * pulse;
    // Neck reaches first. Counter-rotation at the skull steadies the eye
    // while walking and keeps the upper mandible down for the last peck.
    neck.rotation.z = -(cock ? 2.1 : 1.99) * peck + 0.095 * alert - 0.4 * run
      - 0.45 * airborne + 0.098 * strideBeat * walk + 0.024 * pulse;
    neck.rotation.y = (0.091 * turn + 0.04 * sin(3 * t)) * (1 - peck);
    head.rotation.z = -0.87 * neck.rotation.z - pitch - 1.06 * peck
      - 0.09 * run + 0.039 * sin(2.21 * t);
    head.rotation.x = 0.105 * cos(t * 1.97) * (1 - 0.95 * move);
    head.rotation.y = (0.19 + 0.19 * alert) * turn * (1 - 0.84 * run) * (1 - 0.92 * peck);
    jaw.rotation.z = -0.21 * peck * S(sin(rhythm + 0.33), -0.93, 0.23) - 0.044 * run;
    const blink = pow(max(0, cos(2.32 * t + 0.17 * sin(t * 1.87))), 131);
    tail.rotation.z = (cock ? -0.029 : -0.12) * pulse - 0.08 * peck
      + (cock ? 0.059 : 0.135) * walk * sin(phase * 2 - 0.61) + 0.057 * airborne;
    tail.rotation.y = (cock ? 0.07 : 0.14) * sin(phase - 0.58) * walk + 0.035 * turn;
    for (const side of sides) {
      const wing = joints['wing' + side], wrist = joints['wrist' + side];
      joints['eye' + side].scale.y = 1 - 0.966 * blink;
      joints['fan' + side].rotation.y = side * (0.032 * alert + 0.28 * wings);
      const open = wings * (1.27 + 0.13 * cos(stroke)) + 0.053 * walk;
      wing.rotation.set(side * wings * 1.49, side * open,
        -wings * (0.17 + 0.73 * sin(stroke)) + 0.012 * pulse, 'YZX');
      wrist.rotation.set(side * 0.12 * wings * cos(stroke - 0.38),
        side * wings * 0.19, -0.39 * wings * sin(stroke - 0.78));
      const key = '1:' + side;
      const thigh = joints['leg' + key], shin = joints['shin' + key], foot = joints['foot' + key];
      placeFeet(cock ? 'ringneck' : 'quail', spine, thigh, shin, foot,
        phase + (side < 0 ? PI : 0), walk, run, stride, dip, 1);
      thigh.rotation.z = lerp(thigh.rotation.z, -0.71, airborne);
      shin.rotation.z = lerp(shin.rotation.z, -0.53, airborne);
      foot.rotation.z = lerp(foot.rotation.z, -1.49, airborne);
    }
    return lift;
  }
  return { stride, pose };
}

export const grassbirdMotion = {ringneck: gait(true), quail: gait(false)};
