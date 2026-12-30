// These three scenes own their camera and render pass. Skiing and driving
// integrate their own substeps; only the skills clock is clipped for them.
export function venues({snow, drift, race, snowTarget}, {rides, skills}) {
  const blocked = () => rides.active;
  return [
    {
      id: 'snow', controller: snow, blocked, matches: snowTarget, blocksGuide:true, blocksEquipment:true,
      message: '请先结束当前活动，再前往霁雪岭',
      start(key, leave, {fromHash}) {
        snow.enter(leave, fromHash || key !== 'snow' ? snowTarget(key) : {weather:'snow'});
      },
      navigate: key => snow.navigate(snowTarget(key)),
      tick(dt, hidden) {
        if (hidden) return;
        skills(Math.min(.2, dt));
        snow.update(dt);
      },
    },
    {
      id: 'drift', controller: drift, blocked, beforeMap: true, capture: true,
      message: '请先结束当前活动，再前往黄旗尖',
      tick(dt, hidden) {
        if (!hidden) drift.update(dt, () => skills(Math.min(.16, dt)));
      },
    },
    {
      id: 'race', controller: race, blocked,
      message: '请先结束当前活动，再进入赛马场',
      tick(seconds, hidden) {
        const dt = Math.min(.16, seconds);
        skills(hidden ? 0 : dt);
        if (!hidden) race.frame(dt);
      },
    },
  ];
}

// The lake and river draw the village, sharing its clock and surface pass.
export function waterways({scene, camera, lake, raft, isLakeRoute, isRaftRoute}, village) {
  const {rides, walker, skills, advance, walk, resetMode, notice} = village;
  return [
    {
      id: 'lake', controller: lake, matches: isLakeRoute, capture: true, surface: true,
      statusKey: 'water',
      open(enter, swimPosition) {
        const entry = swimPosition();
        return entry ? enter('swim', {entry}) : enter('lake');
      },
      prepare(key, options) {
        if (!rides.active) return options;
        const mount = key === 'dragon-dive' && rides.suspend();
        if (!mount) return null;
        mount.group.visible = false;
        return {entry: mount.position, mount, origin: result => mount.resume(village.time(), result)};
      },
      start(key, leave, {entry, mount}) {
        if (!mount) resetMode();
        lake.enter(key, leave, entry, !mount);
      },
      finish(result, {session}) {
        if (session.mount) return false;
        if (!result) return false;
        walk();
        if (!result.shore) return rides.fromLake(result);
        const {x, z} = result.shore;
        if (!walker.dropAt(x, z)) return false;
        walker.faceView(result.yaw, .19);
        village.replace('#person');
        notice('已上岸 · 可从岸边再次下水');
        return true;
      },
      tick(seconds, hidden) {
        if (hidden) return;
        const dt = Math.min(.16, seconds);
        const time = advance(dt);
        skills(dt);
        lake.update(dt, time);
      },
    },
    {
      id: 'raft', controller: raft, matches: isRaftRoute, capture: true, surface: true,
      statusKey: 'rafting', blocksGuide:true, blocksShortcuts:true, blocked: () => rides.active,
      open(enter) {
        if (!enter('raft') && rides.active) notice('请先下车或下坐骑，再进入漂流');
      },
      start(key, leave) { resetMode(); return raft.enter(key, leave) },
      finish: (result, {transfer}) => result === 'lake' && transfer('lake'),
      navigate: key => raft.navigate(key),
      stage: () => ({scene, camera, origin:raft.skillOrigin, lift:1.2, follow:true, freePitch:true}),
      tick(seconds, hidden) {
        const dt = Math.min(.16, seconds);
        skills(hidden ? 0 : dt);
        if (!hidden) raft.update(dt, advance(dt));
      },
    },
  ];
}
