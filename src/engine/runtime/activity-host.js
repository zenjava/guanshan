import {createModeRegistry} from './mode-registry.js';

// Exclusive activities own their live state. Never cache a second active flag:
// a controller can exit synchronously (including from inside update or key).
export function createActivityHost(definitions, village) {
  const {resolve, active} = createModeRegistry(definitions);

  function enter(key, options = {}) {
    const item = resolve(key);
    if (!item) return false;
    if (active() || village.blocked() || item.blocked?.(key)) {
      if (item.message) village.notice(item.message);
      return false;
    }
    const session = item.prepare ? item.prepare(key, options) : options;
    if (!session) return false;
    const hash = options.hash ?? village.hash();
    const restore = session.origin ||
      village.snapshot(resolve(hash.slice(1)) === item ? '' : hash) || village.home;
    village.clearPanels();

    // Adapters may hand off to another activity with the same return point.
    // An old exit callback must never restore over its successor.
    let finished = false;
    function transfer(next) {
      return enter(next, {origin: restore});
    }
    function leave(result) {
      if (finished) return;
      finished = true;
      village.resetInput();
      const handled = item.finish?.(result, {session, transfer});
      if (!handled) restore(result);
      village.resume(!active());
    }
    try {
      const accepted = item.start
        ? item.start(key, leave, session)
        : item.controller.enter(leave);
      if (accepted === false) leave();
      return accepted !== false;
    } catch (error) {
      if (!item.controller.active) leave();
      throw error;
    }
  }

  return {
    enter, resolve,
    get current() { return active() },
    get active() { return !!active() },
    get skillContext() { return active()?.controller.skillContext },
    get skillStage() {
      const item = active();
      return item?.stage ? item.stage() : item?.controller.skillStage;
    },
    clearInput() {
      const controller = active()?.controller;
      if (controller?.clearSkillInput) controller.clearSkillInput();
      else controller?.clearInput();
    },
    resize() { active()?.controller.resize?.() },
    key(event) { active()?.controller.key(event) },
    tick(seconds, hidden) {
      const item = active();
      if (!item) return false;
      item.tick(Math.max(0, seconds), hidden);
      return true;
    },
    navigate(key) {
      const item = active();
      if (item?.navigate) item.navigate(key);
      else item?.controller.keepRoute();
    },
  };
}
