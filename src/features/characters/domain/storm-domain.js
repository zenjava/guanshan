// Combat and the terrain ring use the same horizontal cylinder. A vault or a
// steep slope must not move the edge inwards.
export function stormDistanceSquared(a, b) {
  return (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
}

// Use integer milliseconds so that 30, 60 and irregular frame rates see the
// same set of waves. Never schedule a wave at or after the end of the cast.
export function createStormDomain(settings, start, seconds) {
  const seen = new Set(), wave = new Set();
  const skip = {has:id => seen.has(id) || wave.has(id)};
  const end = Math.round(seconds * 1000);
  const first = Math.round(start * 1000);
  let next = first, lastTime = 0, period = settings.intervalMs;
  function advance(age, nearest, onWave) {
    const {radius, intervalMs, limit} = settings;
    if (!(Number.isInteger(intervalMs) && intervalMs > 0)) throw new RangeError('落雷间隔应为正整数毫秒');
    // A shorter interval affects upcoming waves only. Adjusting a slider
    // cannot retroactively add hits for time that has already passed.
    if (period !== intervalMs && next > first) next = Math.max(lastTime + 1, next-period+intervalMs);
    period = intervalMs;
    const until = Math.min(end - 1, Math.floor(age * 1000 + 1e-6));
    lastTime = until;
    while (next <= until) {
      const at = next;
      next += intervalMs;
      wave.clear();
      const targets = [];
      while (targets.length < limit) {
        let enemy = nearest(skip, radius);
        if (!enemy && seen.size) {
          // All remaining live enemies have had a turn. An individual may
          // return on the next wave, never twice within this one.
          seen.clear();
          enemy = nearest(wave, radius);
        }
        if (!enemy || wave.has(enemy.id)) break;
        seen.add(enemy.id);
        wave.add(enemy.id);
        targets.push(enemy);
      }
      onWave(at / 1000, targets);
    }
  }
  return {advance};
}
