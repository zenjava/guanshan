import { D, smooth, clamp, sin, cos, TAU, exp } from './sculpt.js';
const band = (t, a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d));
const response = (t, w) => (t <= 0 ? 0 : 1 - (1 + w * t) * exp(-w * t));
const bell = (t, c, w) => exp(-(((t - c) / w) ** 2));
const minJerk = x => {
  x = clamp(x, 0, 1);
  return x ** 3 * (10 + x * (-15 + x * 6));
};
function blink(t, date, left) {
  let s = t - date + left * 0.006;
  return band(s, 0, 0.075, 0.091, 0.231);
}
const fixations = [
  // start, horizontal / vertical aim, yaw / pitch of head, target range in metres
  [0, 0, 0, 0, 0, 1.55],
  [0.68, -4, 2, 0, 0, 1.55],
  [1.02, -24, 6, -14, 3, 2.65],
  [1.72, -22.5, 3.6, -13, 2.4, 2.2],
  [2.315, 7, 2, -2, 1, 1.9],
  [2.59, 22.8, -3.3, 12, -2, 2.5],
  [3.33, 21.4, -2.2, 14, -1, 2.25],
  [3.85, 8, -12, 4, -7, 0.65],
  [4.5, 3, -9.6, 3, -6, 0.56],
  [4.88, -1.2, -7, -1, -5, 0.71],
  [5.36, -3.7, 1.9, -2, 1, 1.5],
  [5.78, 1.4, 1.2, 1, 1, 1.35],
  [6.48, 0.6, 0.5, 0, 0, 1.4],
  [7.18, -1.7, -0.1, -1, 0, 1.52],
  [7.58, 0, 0, 0, 0, 1.55],
];
function closed(t, s) {
  return Math.max(
    blink(t, 2.255, s),
    blink(t, 3.79, s) * 0.66,
    blink(t, 5.218, s),
    0.85 * blink(t, 5.488, s),
    blink(t, 7.09, s) * 0.36
  );
}

// Sample from simulation time so pause, stepping and seeking remain exact.
// Target coordinates are absolute degrees. Eye offsets are local to the
// moving skull. Distance is in metres, with a 66 mm interpupillary baseline.
export function attention(time, aim, scale = 1, out = {}) {
  const t = time % 8;
  let x = 0,
    y = 0,
    yaw = 0,
    headY = 0,
    distance = 1.55;
  for (let i = 1; !aim && i < fixations.length; i++) {
    const p = fixations[i],
      q = fixations[i - 1],
      s = t - p[0];
    if (s <= 0) break;
    const dist = Math.hypot(p[1] - q[1], p[2] - q[2]);
    const d = 0.032 + 0.0024 * dist;
    const eyes = minJerk(s / d) + 0.024 * bell(s, d + 0.013, 0.023) - 0.008 * bell(s, d + 0.073, 0.032);
    const head = response(s - 0.105 - (i % 3) * 0.012, 11.8);
    x += (p[1] - q[1]) * eyes;
    y += (p[2] - q[2]) * eyes;
    yaw += (p[3] - q[3]) * head;
    headY += (p[4] - q[4]) * head;
    distance += (p[5] - q[5]) * response(s - 0.045, 13);
  }
  const glance = band(t, 0.86, 1.24, 1.74, 2.38),
    check = band(t, 3.78, 4.18, 5.04, 5.54);
  const greet = band(t, 5.18, 5.96, 7.02, 7.94);
  const nod = 5.7 * bell(t, 6.13, 0.198) - 1.3 * bell(t, 6.44, 0.189);
  if (aim) {
    x = aim.x;
    y = aim.y;
    distance = clamp(aim.range, 0.45, 4);
    yaw = aim.yaw;
    headY = aim.headY;
  } else {
    headY -= nod;
  }
  const alive = sin((t * TAU) / 8),
    micro = sin((t * TAU * 23) / 8) * 0.142 + sin((t * TAU * 35) / 8) * 0.084;
  const drift = 0.29 * alive + micro;
  const smile = greet * 0.68,
    air = (0.5 - 0.5 * cos(t * TAU * 0.25)) ** 0.8;
  const gazeX = x * scale + drift,
    gazeY = y * scale + 0.11 * cos((t * TAU * 19) / 8) + 0.062 * sin((t * TAU * 41) / 8);
  yaw = yaw * scale + 0.51 * alive;
  headY = headY * scale + 0.32 * sin((t * TAU) / 4);

  const left = closed(t, -1),
    right = closed(t, 1);
  out.x = clamp(gazeX - yaw, -28, 28);
  out.y = clamp(gazeY - headY, -19, 18);
  out.gazeX = gazeX;
  out.gazeY = gazeY;
  out.yaw = yaw;
  out.nod = -headY;
  out.tilt = -1.8 * glance + 1.1 * check + 2.55 * greet + 0.29 * alive;
  out.blink = (left + right) * 0.5;
  out.bias = left - right;
  out.air = air;
  out.distance = distance;
  out.vergence = Math.atan(0.033 / distance) / D;
  out.pupil = 1 + 0.136 * Math.tanh((distance - 1.4) * 1.6) + 0.019 * alive;
  out.brow = 0.59 * glance + 0.32 * greet - 0.26 * check;
  out.asym = 0.52 * glance - 0.15 * greet;
  out.squint = smile * 0.82 + 0.24 * check;
  out.lift = 0.64 * glance;
  out.smile = smile;
  out.open = 0.0016 * air + smile * 0.062;
  return out;
}
