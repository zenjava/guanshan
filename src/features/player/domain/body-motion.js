import { clamp, lerp, smoothstep } from '../../../engine/core/scalars.js';

// The running foot travels backwards at stride speed while it carries load.
// Units are metres, degrees, and a fraction of a cycle starting at heel strike.
const run = [
  [0, 0.234, 0.0, -6],
  [0.067, 0.108, 0.0, 0],
  [0.18, -0.11, 0.0, 0],
  [0.27, -0.28, 0, 14],
  [0.353, -0.435, 0.002, 36],
  [0.43, -0.542, 0.082, 58],
  [0.494, -0.552, 0.179, 69],
  [0.599, -0.381, 0.295, 64],
  [0.684, -0.1, 0.244, 46],
  [0.76, 0.142, 0.159, 25],
  [0.869, 0.332, 0.074, 1],
  [0.938, 0.327, 0.024, -8],
  [1, 0.234, 0, -6],
];
const harmonic = (a, b) => (a * b > 0 ? (2 * a * b) / (a + b) : 0);
function curve(track, time, out) {
  let j = 1;
  while (j < track.length - 1 && time > track[j][0]) j++;
  const a = track[j - 1],
    b = track[j],
    prev = track[j - 2],
    next = track[j + 1];
  const dt = b[0] - a[0],
    t = clamp((time - a[0]) / dt, 0, 1);
  out[0] = time;
  for (let k = 1; k < a.length; k++) {
    const secant = (b[k] - a[k]) / dt;
    const m = prev ? harmonic(secant, (a[k] - prev[k]) / (a[0] - prev[0])) : 0;
    const n = next ? harmonic(secant, (next[k] - b[k]) / (next[0] - b[0])) : 0;
    out[k] = lerp(a[k], b[k], t * t * (3 - 2 * t)) + dt * t * (1 - t) * (m * (1 - t) - n * t);
  }
  return out;
}
export function runFoot(u, out) {
  curve(run, u, out);
  if (u < 0.4) out[1] = lerp(0.234 - 1.9 * u, out[1], smoothstep(u, 0.33, 0.4));
  if (u > 0.925) out[1] = lerp(out[1], 0.234 + 1.9 * (1 - u), smoothstep(u, 0.925, 1));
  return out;
}

// Frame, pelvis, left boot, right boot, chest yaw / pitch / bank.
// The arena owns horizontal travel and invulnerability. Only the sampled
// body shape and timing are shared between the rehearsal and the fight.
const dodge = [
  [0, 0, 0.906, 0, 0.154, 0, 0.093, -0.15, 0, -0.11, 0, 5, 0],
  [12, -0.046, 0.705, -0.07, 0.154, 0, 0.093, -0.15, 0, -0.11, -12, 22, 9],
  [19, 0.105, 0.757, -0.018, 0.323, 0.086, 0.105, -0.15, 0, -0.11, -7, 24, -11],
  [24, 0.342, 0.799, 0.022, 0.639, 0.157, 0.122, -0.148, 0.033, -0.11, 11, 18, -14],
  [30, 0.617, 0.803, 0.059, 0.956, 0.074, 0.142, 0.238, 0.139, -0.096, 15, 17, -12],
  [35, 0.798, 0.725, 0.052, 1.057, 0, 0.128, 0.374, 0.084, -0.087, 7, 23, -7],
  [42, 0.841, 0.68, 0.017, 1.057, 0, 0.128, 0.477, 0.043, -0.101, -11, 27, -1],
  [51, 0.869, 0.756, -0.013, 1.057, 0, 0.128, 0.742, 0, -0.097, -9, 18, 2],
  [74, 0.903, 0.91, 0, 1.057, 0, 0.128, 0.742, 0, -0.097, 2, 5, 0],
  [84, 0.903, 0.906, 0, 1.057, 0, 0.128, 0.742, 0, -0.097, 0, 5, 0],
];
export function sideStep(progress, out) {
  return curve(dodge, clamp(progress, 0, 1) * 84, out);
}
