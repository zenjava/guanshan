// Distinguish user Escape from programmatic release. A permission grant
// can arrive after a scene transfer and must then be returned immediately.
export function createPointerLock(device, {enabled,clear,indicate,stop,pause,reject}) {
  const {locked} = device;
  let previous = false, requesting = false, waiting = false, wanted = false;
  function release() {
    clear();
    waiting = wanted = false;
    if (locked()) device.release();
  }
  function changed() {
    clear();
    const on = locked();
    requesting = false;
    indicate(on);
    const lost = previous && !on;
    previous = on;
    if (lost) {
      // Browsers can consume Escape before dispatching keydown. A release
      // initiated by P, the pouch or the game has already cleared wanted.
      const unexpected = wanted;
      wanted = false;
      stop();
      if (unexpected) pause();
    }
    // A permission response may arrive after leaving or opening a menu.
    if (on && (!wanted || !enabled())) release();
  }
  function denied() {
    if (!requesting) return;
    requesting = false;
    if (wanted && enabled()) reject();
    wanted = false;
  }
  async function request() {
    if (!enabled() || !device.supported) return;
    waiting = false;
    wanted = true;
    if (locked() || requesting) return;
    requesting = true;
    try {
      await device.request();
    } catch {
      denied();
    }
  }
  function enter() {
    if (!device.supported || device.coarse()) return;
    // Buttons enter synchronously in their activation event. A fresh URL
    // needs the first gesture in this document before it may grab the mouse.
    if (!device.available() && !locked()) {
      waiting = true;
      return;
    }
    request();
  }
  function engage() {
    if (waiting) request();
  }
  function toggle() {
    if (locked() || (requesting && wanted)) release();
    else request();
  }
  return {
    locked, release, enter, engage, toggle, changed, denied, request,
    cancelWait(){waiting=false},
    get waiting(){return waiting},
    get capturing(){return waiting || wanted || locked()},
  };
}
