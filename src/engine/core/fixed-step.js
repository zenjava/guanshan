// Shared fixed-step driver. Preserve fractional time and bound backlog after a suspended tab.
export function createStepper(hz = 60, maxCatchUp = 12) {
  const step = 1 / hz;
  let residual = 0,
    ticks = 0;
  return function advance(elapsed, update) {
    if (!Number.isFinite(elapsed) || elapsed <= 0) return residual * hz;
    residual += Math.min(step * maxCatchUp, elapsed);
    let count = Math.min(maxCatchUp, Math.floor(residual * hz + 1e-9));
    residual = Math.max(0, residual - count * step);
    while (count-- > 0) update(step, ++ticks * step);
    return residual * hz;
  };
}
