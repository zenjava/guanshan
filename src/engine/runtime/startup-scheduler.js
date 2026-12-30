// Steps are awaited in build order. Yielding never changes the seed order
// and a hidden document does not depend on a visual frame to make progress.
export function createStartupScheduler(tasks, {guard, progress, checkpoint},
  {sliceMs = 13, ordinaryMs = 60} = {}) {
  let slice = tasks.now(), lastNormal = slice;
  async function step(id, fraction, label) {
    guard();
    if (fraction) progress(fraction, label);
    if (id) checkpoint(id);
    if (tasks.hidden()) return;
    const now = tasks.now();
    if (now - slice < sliceMs) return;
    if (!tasks.boosted || now - lastNormal >= ordinaryMs) {
      await tasks.ordinary();
      lastNormal = tasks.now();
    } else await tasks.boosted();
    slice = tasks.now();
    guard();
  }
  return {step, close:() => tasks.close()};
}
