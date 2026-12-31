// One place owns pause/resume semantics and the live skill target. A hidden
// skill bar ('') is intentional and must not fall back to the village.
export function createSkillSession({world, activities, journeys, duel, rides, journey,
  equipment, walker, flight, pauseWorld, focus, blocked, villageMode, scene, camera}) {
  let alreadyPaused = false;
  function getMode(allowHiddenHud = false) {
    if (blocked() || duel.lobby.visible) return '';
    if (journeys.active) return journeys.cave.skillContext;
    if (activities.active) return activities.skillContext;
    return world.skillContext ?? villageMode(allowHiddenHud);
  }
  function getStage(mode) {
    if (journeys.cave.active) return journeys.cave.skillStage;
    if (activities.active) return activities.skillStage;
    if (mode === 'scenic') return {scene, camera};
    return world.stage(mode);
  }
  function clear(opening) {
    world.clear(opening);
    if (journeys.cave.active) journeys.cave.clearSkillInput();
    activities.clearInput();
  }
  function pause(mode) {
    if (mode === 'arena') {
      alreadyPaused = duel.paused;
      if (!alreadyPaused) duel.pause(true, {silent:true});
      return alreadyPaused;
    }
    equipment.pauseInput();
    walker.clearInput();
    if (flight.active) flight.clear();
    clear(true);
    pauseWorld(true);
    return false;
  }
  function resume(mode) {
    if (mode === 'arena') {
      if (duel.active) {
        duel.refreshSkill();
        if (!alreadyPaused) duel.pause(false);
      }
      return;
    }
    clear(false);
    if (!world.current?.ownsAim && equipment.aiming !== walker.aiming) walker.setAim(equipment.aiming);
    focus();
    pauseWorld(false);
  }
  function castBlade(mode, index) {
    if (mode === 'walk' || mode === 'fight') journey.castBlade(index);
    else if (mode === 'arena' || (mode === 'hunt' && !walker.portrait)) duel.cast(index, true);
    else return false;
    return true;
  }
  return {
    getMode, getStage, pause, resume, castBlade,
    weatherAllowed:() => !duel.frozen && !equipment.open && !!getMode(true),
    timers:duel.bladeSkills,
    get provider() { return rides.spellProvider },
    hint(message) {
      if (!rides.active) return false;
      rides.showSkillHint(message);
      return true;
    },
  };
}
