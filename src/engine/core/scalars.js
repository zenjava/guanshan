// Scalar arithmetic for controller state. Match the original endpoint and
// multiplication order, including extrapolation and coincident edges.
export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}
export function lerp(a, b, t) {
  return (1 - t) * a + t * b;
}
export function smoothstep(x, low, high) {
  if (x <= low) return 0;
  if (x >= high) return 1;
  const t = (x - low) / (high - low);
  return t * t * (3 - 2 * t);
}
export function degToRad(degrees) {
  return degrees * (Math.PI / 180);
}
