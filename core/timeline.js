// Timestamps and frame intervals are in milliseconds. Simulation time is in
// seconds and advances only when a simulation explicitly consumes a step.
export function createTimeline() {
  let previous = 0, elapsed = 0;
  return {
    reset(now) { previous = now },
    interval(now) { return now - previous },
    take(now, cap = Infinity) {
      const seconds = Math.max(0, (now - previous) * .001);
      previous = now;
      return Math.min(seconds, cap);
    },
    advance(dt) { return elapsed += dt },
    get elapsed() { return elapsed },
  };
}
