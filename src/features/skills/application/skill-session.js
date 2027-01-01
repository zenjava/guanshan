// One place owns pause/resume semantics and the live skill target. A hidden
// skill bar ('') is intentional and must not fall back to the village.
export function createSkillSession({world, activities, journeys, duel, rides, journey,
  equipment, walker, flight, pauseWorld, focus, blocked, villageMode, scene, camera, floorAt, coastStage}) {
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
    if (mode === 'hunt') return coastStage?.() ?? undefined;
    return world.stage(mode);
  }
  function combatStage() {
    const mode = getMode(true);
    if (!mode || (duel.active && duel.frozen) || equipment.open) return null;
    const nativeArena = mode === 'arena' && !duel.mounted;
    const walking = mode === 'hunt' || mode === 'fly' || mode === 'arena';
    const slot = walking
      ? {scene, camera, origin:walker.position, yaw:walker.heading, floorAt, actor:duel.mounted?null:walker.skillModel}
      : world.current?.id === 'rides' ? rides.skillStage : getStage(mode);
    const nativeWeapon = nativeArena || (mode === 'hunt' && !walker.portrait);
    return {...(slot || {scene,camera}), origin:slot?.stormOrigin ?? slot?.origin, mode, nativeArena, nativeWeapon,
      projection:(!walking || duel.mounted) && !journey.active, wideView:['hunt','ski','court','race','scenic'].includes(mode),
      provider:mode==='range'?rides.spellProvider:null, tickWeapon:activities.active || journeys.active || mode === 'court'};
  }
  function weatherStage() {
    const stage = combatStage();
    if (!stage) return null;
    if (stage.mode === 'court') stage.currentOrigin = () => world.stage('court')?.origin;
    if (stage.mode !== 'hunt' && !stage.nativeArena) return stage;
    return {...stage, launch() {
      if (!walker.vault(11.6)) return null;
      equipment.aim(false);
      const first = walker.firstPerson;
      if (first) walker.setCombatView(false);
      return {glow:walker.stormGlow, restore() {
        if (first && duel.active && walker.avatar === 'thor') walker.setCombatView(true);
      }};
    }};
  }
  function selectAvatar(id) {
    if (!walker.selectAvatar(id)) return false;
    if (journey.active) journey.selectAvatar(id,walker.animal);
    return true;
  }
  function selectShape(id) {
    if (!walker.transform(id)) return false;
    if (journey.active) journey.selectAvatar(walker.avatar,id);
    return true;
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
    castSkill(mode,id) {
      if (mode==='arena') return duel.castSkill(id);
      if (mode==='fight') return journey.castSkill(id);
      return false;
    },
    arenaCooldown(id) {
      if (id==='erlang') return duel.erlangCooldown;
      if (id==='jingubang') return duel.staffCooldown;
      return duel.characterCooldown;
    },
    arenaAction(action,animal) {
      if (action==='hero') return duel.castCharacter();
      if (action==='transform') return duel.transformCharacter(animal);
      if (action==='ultimate') return equipment.weaponUltimate();
      return false;
    },
    weatherStage, combatStage, selectAvatar, selectShape,
    timers:duel.bladeSkills,
    get provider() { return rides.spellProvider },
    hint(message) {
      if (!rides.active) return false;
      rides.showSkillHint(message);
      return true;
    },
  };
}
