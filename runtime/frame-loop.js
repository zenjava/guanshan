// A synchronous first draw and at most one outstanding frame request.
// Pausing, or pausing and resuming inside step(), cannot fork the loop.
export function createFrameLoop(driver, timeline, blocked, step) {
  let running = false, pending = null;
  function schedule() {
    if (running && pending === null) pending = driver.request(frame);
  }
  function frame(now) {
    pending = null;
    if (!running || blocked()) { running = false; return }
    step(now, driver.hidden());
    schedule();
  }
  function pause() {
    running = false;
    if (pending !== null) driver.cancel(pending);
    pending = null;
  }
  function reset() { timeline.reset(driver.now()) }
  return {
    start() {
      if (running) return;
      running = true;
      frame(driver.now());
    },
    pause, reset,
    resume() {
      if (running) return;
      reset();
      running = true;
      schedule();
    },
  };
}
