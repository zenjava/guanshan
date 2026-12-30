// State belongs to the page, independent of mixer creation and panel lifetime.
// open() must be synchronous to keep browser user activation.
export function createAudioSession({open, hidden, render, persist, clearEffects, unavailable},
  initial, initialMuted = false) {
  let device, paused = false, muted = initialMuted;
  const levels = initial.slice();
  const silent = () => muted || levels[0] === 0;
  function apply(save) {
    const off = silent();
    render(levels, off);
    if (device) {
      if (off || !levels[2] || hidden()) clearEffects();
      device.mix(levels, off || hidden());
    }
    if (save) persist({muted, levels});
  }
  function unlock() {
    if (paused || silent() || hidden()) return;
    try {
      if (!device) {
        device = open();
        apply(false);
      }
      device.resume();
    } catch (error) { unavailable(error) }
  }
  function pause(on) {
    paused = on;
    if (on) {
      clearEffects(true);
      device?.suspend();
    } else unlock();
  }
  function visibility() {
    if (!device) return;
    apply(false);
    if (hidden()) {
      device.stopVoices();
      device.suspend();
    } else if (!paused && !muted) device.resume();
  }
  function toggle() {
    if (!levels[0]) { levels[0] = 65; muted = false }
    else muted = !muted;
    apply(true);
    if (!muted) unlock();
  }
  function change(index, level) {
    levels[index] = level;
    if (index === 0 && level > 0) muted = false;
    apply(true);
    unlock();
  }
  apply(false);
  return {
    unlock, pause, visibility, toggle, change,
    get muted() { return muted },
    get silent() { return silent() },
    get audible() { return !paused && !silent() && !!levels[2] && !hidden() },
  };
}
