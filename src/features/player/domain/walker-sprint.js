// Time in seconds and displacement in metres. Cubic Hermite segments keep
// distance and velocity continuous across the measured ten-metre splits.
const times = [0.146, 1.89, 2.88, 3.78, 4.64, 5.47, 6.29, 7.1, 7.92, 8.75, 9.58];
const slopes = [0, 9.1, 10.59, 11.35, 11.83, 12.11, 12.27, 12.27, 12.06, 12.04, 12.04];
export const reaction = times[0];
export function sprintDistance(t) {
  if (t <= reaction) return 0;
  const after = t - times[times.length - 1];
  if (after >= 0) {
    // Settle into a sustainable run once the short maximal effort ends.
    const terminal = 4.17,
      decay = 0.205;
    return (
      100 + terminal * after + ((slopes[slopes.length - 1] - terminal) * -Math.expm1(-decay * after)) / decay
    );
  }
  let i = 0;
  while (t > times[i + 1]) i++;
  const h = times[i + 1] - times[i],
    u = (t - times[i]) / h;
  return i * 10 + 10 * u * u * (3 - 2 * u) + u * (1 - u) * h * ((1 - u) * slopes[i] - u * slopes[i + 1]);
}
export function targetSpeed(t, dt) {
  return (sprintDistance(t + dt) - sprintDistance(t)) / dt;
}
// A rolling start enters the same trajectory at the equivalent speed.
export function sprintStart(v) {
  if (v < 0.08) return 0;
  let a = reaction,
    b = 6.3;
  for (let i = 0; i < 15; i++) {
    const t = 0.5 * (a + b);
    if (targetSpeed(t, 1 / 60) < v) a = t;
    else b = t;
  }
  return (a + b) * 0.5;
}
