import {createModeRegistry} from '../../engine/runtime/mode-registry.js';
import {arenaKey} from '../../features/arena/input/arena-input.js';

// Some modes replace the village frame, others only drive its actor. In
// particular a borrowed dragon belongs to the borrower until resume().
export function createWorldModes({basketball, journey, duel, rides, equipment, flight}, village) {
  const {snapshot, walk, clearPanels, blocked, advance, skills, audio, pacing, notice,
    directMatch, rideRoute, walkKey} = village;

  function transport(key, {origin}) {
    if (blocked()) return false;
    const hash = village.hash();
    const cancel = key === 'rides' && !rides.active
      ? origin || snapshot(rideRoute(hash.slice(1)) ? '' : hash) : null;
    clearPanels();
    if (!rides.active) walk();
    const dragon = key === 'dragon-arena' || key === 'dragon-hunt';
    const started = key === 'rides' ? rides.open(undefined, cancel) : rides.start(dragon ? 'dragon' : key);
    if (started && key === 'dragon-arena') duel.start(8, null, rides.suspend());
    else if (started && key === 'dragon-hunt') rides.activity('hunt');
    if (!started) cancel?.();
    return started;
  }

  function ascend(key, {dragon = false}) {
    if (blocked()) return false;
    clearPanels();
    if (!dragon && !flight.active) { walk(); flight.start() }
    return journey.start(dragon);
  }

  function arena(key, {origin, fromHash, oldHash}) {
    const lobby = key === 'arena' || key === 'cs';
    if (fromHash) {
      if (oldHash === undefined && lobby) village.primeArena();
      origin = snapshot(oldHash ?? '') || village.arenaHome;
    }
    if (lobby) return fromHash ? duel.choose(origin, false, true) : duel.choose(origin);
    const match = directMatch(key);
    if (!fromHash) return duel.start(match.n, origin);
    return duel.start(match.n, origin, match.dragon ? rides.suspend(true) : null, match.map);
  }

  const courtMode = {
    id:'basketball', controller:basketball, ownClock:true,
    enter(key, {origin, fromHash, oldHash}) {
      return basketball.open(fromHash ? snapshot(oldHash ?? '') : origin);
    },
    frame(now, dt, hidden) {
      if (hidden) return;
      const step = basketball.update(now);
      skills(Math.max(0, step));
      // Negative means a clean menu or a static replay. Zero still draws.
      if (step >= 0) village.drawCourt(step, advance(step));
    },
    resize: () => basketball.invalidate(),
    stage: () => basketball.skillStage,
    clear: () => basketball.clearSkillInput(),
  };
  const skyMode = {
    id:'sky', matches:key => key === 'island', controller:journey, enter:ascend,
    lockRoute:true, ownsAim:true, capture:true,
    frame(now, dt, hidden) {
      if (hidden) return;
      journey.update(dt, advance(dt));
      if (journey.active) audio.step(dt, false, journey);
    },
    stage: () => journey.skillStage,
    clear: opening => journey.clearSkillInput(opening),
  };
  const arenaMode = {
    id:'arena', controller:duel, enter:arena,
    matches:key => key === 'cs' || (key !== 'dragon-arena' && directMatch(key)),
    key:e => arenaKey(e, duel, equipment, notice, walkKey),
    busy:ms => equipment.aiming && pacing.busy(ms, equipment),
    pilot(dt, elapsed) {
      if (!duel.mounted) return false;
      duel.pilot(dt, elapsed);
      return true;
    },
    context: () => !duel.frozen || duel.paused ? 'arena' : '',
  };
  const rideMode = {
    id:'rides', matches:rideRoute, controller:rides, enter:transport,
    sharesVillage:true, ownsAim:true, capture:true,
    pilot(dt, elapsed) { rides.update(dt, elapsed); return true },
    stage:mode => mode === 'ride' ? rides.skillStage : undefined,
    clear(opening) { if (opening) rides.clearSkillInput() },
  };

  const {active, resolve} = createModeRegistry([courtMode, arenaMode, skyMode, rideMode]);
  function enter(key, options = {}) {
    return resolve(key)?.enter(key, options);
  }
  function follow(key, oldHash) {
    const item = resolve(key);
    if (item !== rideMode && rides.active) rides.stop();
    if (!item) return false;
    // A rejected transition still owns the URL, so it cannot fall through
    // into a tour action with the same name.
    item.enter(key, {fromHash:true, oldHash});
    return true;
  }
  return {
    resolve, enter, follow,
    get current() { return active() },
    get occupied() { const mode = active(); return !!mode && !mode.sharesVillage },
    get paused() { return duel.paused || duel.lobby.visible },
    get skillContext() {
      const mode = active();
      return mode?.context ? mode.context() : mode?.controller.skillContext;
    },
    stage: mode => active()?.stage?.(mode),
    clear: opening => active()?.clear?.(opening),
    resize() { active()?.resize?.() },
    key(e, mode = active()) {
      if (!mode) return;
      if (mode.key) return mode.key(e);
      // Basketball input is installed by the court itself.
      mode.controller.key?.(e);
    },
    // Village hunting also uses the arena's weapon timers while no match
    // is open. Keep that tick after world collisions and before loot.
    updateCombat(dt, elapsed, suspended) {
      duel.update(dt, elapsed, suspended);
      if (!duel.frozen && !duel.mounted) equipment.update(dt, elapsed);
    },
    afterDraw() {
      if (duel.active && equipment.aiming) pacing.submit();
      else pacing.clear();
    },
    holdRoute(oldURL) {
      const mode = active();
      if (!mode || mode.sharesVillage) return false;
      if (!mode.lockRoute) mode.controller.keepRoute();
      else if (oldURL) village.replace(oldURL);
      return true;
    },
  };
}
