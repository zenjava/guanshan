import { clamp } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import {duelCue} from '../../../engine/resources/audio-events.js';
import {bindKeyboard,focusCanvas,isHidden} from '../../../engine/platform/browser/input.js';
import {arenaSurface} from '../ui/arena-surface.js';
import { atField, arenaSite, fieldExtent, fieldSelector, inCover } from './arena-field.js';
import { isBrook } from '../../../world/terrain/application/valley.js';
import { matchOptions, matchHash, MATCH_RULES, CLASSIC } from '../domain/arena-layouts.js';
import { createMatchLobby } from '../ui/arena-lobby.js';
import { opponents } from './arena-opponents.js';
import { arenaGarden } from '../rendering/arena-garden.js';
import { createArenaSky } from './arena-sky.js';
import { createSwordArts } from '../../skills/rendering/immortal-sword.js';
import { duelUi } from '../ui/arena-ui.js';
import { createArenaDragon } from './arena-dragon.js';
import { createMapPeople } from '../../people/application/village-people.js';
import { formZoneContains } from '../../equipment/domain/form-skills.js';
import { erlangSpear, staffUltimateMotion } from '../../equipment/domain/forms.js';
import { stormDistanceSquared } from '../../characters/domain/storm-domain.js';
import { characters } from '../../characters/domain/characters.js';
import { arenaCharacters } from './arena-characters.js';
import { erlangUltimate } from './erlang-ultimate.js';
import { arenaStaffEffect, staffAftermath } from '../rendering/arena-staff.js';
const V = vec3;
const { sin, cos, hypot, min, max, atan2 } = Math;
const delay = [1.05, 3.1, 6.4];
const staffDelay = 14;
const staffLeapSpeed = 12.8;
const sound = (name, info) =>
  duelCue.emit({ name, ...info });
export function createArena({ scene, terrain, camera, walker, enterWalk, rememberView, flight, villagePeople, notice, canvas, pauseWorld,borrowMount }) {
  const { x: X, z: Z } = arenaSite;
  const people = createMapPeople({
    training:true,
    scene, camera, id:'arena', perKind:2, playerPosition:()=>walker.position,
    landingAt(x,z) {
      if (!atField(x,z,-1) || inCover(x,z,0.65) || (arenaSite.whole && (terrain.isBlocked(x,z) || isBrook(x,z)))) return;
      for (const enemy of red.people)
        if (enemy.hp && (x-enemy.p.x)**2 + (z-enemy.p.z)**2 < .92**2) return;
      return V(x,terrain.ground(x,z),z);
    },
    clear(from,to,ray) {
      const length=ray.subVectors(to,from).length();
      return red.clearance(from,ray.normalize(),length) >= length - 0.15;
    },
  });
  let detachSky;
  const origin = V(),
    dir = V(),
    offset = V(),
    look = V(),
    goal = V();
  let recovery = 0,
    returnToVillage = null,
    initial = null,
    gear,
    dragon,
    mounted = null,
    active = false,
    hp = 100,
    total = 8,
    age = 0,
    pre = 0,
    flash = 0,
    angle = 0,
    mode = '',
    silentPause = false,
    relock = false,
    summary = '',
    timeout = 0,
    freeze = 0,
    arts = null,
    sky = null,
    ack = 0,
    wave = 1,
    intermission = 0,
    staff = null,
    staffCooldown = 0;
  const cooldown = [0, 0, 0],
    count = [0, 0, 0];
  const surrounding = arenaGarden({ scene, terrain });
  const { select: selectField, update: updateField } = fieldSelector(scene, terrain);
  let homeRide=null,lastMap=CLASSIC,lastDragon=false,selection;
  let matchRule = 'standard';
  const announce = (message, t = 1.25) => {
    summary = message;
    timeout = t;
  };
  const red = opponents({
    scene,
    terrain,
    walker,
    camera,
    onHit(a, loss, cause) {
      if (!active || mode) return;
      if (staff?.landedFor !== 0 && !erlang.casting) {
        announce(a.name + (a.hp ? '  −' + loss : ' · 已淘汰'), 0.69);
        if (cause !== 'lightning') sound('tag', { x: a.p.x, z: a.p.z });
      }
      if (red.remaining === 0) {
        intermission = 4;
        sound('finish', { win: true });
      }
    },
    onFire(a) {
      sound('red', { x: a.p.x, z: a.p.z, kind:a.type });
    },
    onCast(a, action) {
      announce(a.name + ' · ' + action.name + ' · ' + action.hint, action.windup);
    },
    onDamage(loss, a) {
      if (!active || mode || pre > 0 || !hp) return;
      if (sky) loss = sky.absorb(loss);
      if (!loss) return;
      if (!MATCH_RULES[matchRule].infiniteHealth) hp = max(0, hp - loss);
      recovery = 3.2;
      flash = 1;
      angle = walker.viewYaw - atan2(a.p.x - walker.position.x, a.p.z - walker.position.z);
      sound('hit', { x: a.p.x, z: a.p.z });
      if (hp === 0) defeat();
    },
  });
  const erlang = erlangUltimate({ scene, terrain, walker, opponents:red, announce,
    impact:() => sound('weapon-impact', { form:erlangSpear.id, ultimate:true }) });
  const hero = arenaCharacters({ scene, camera, terrain, walker, opponents: red, announce, strikeForm, sound });
  function characterEnabled() {
    return active && !mode && !mounted && !gear.open && walker.active && !walker.flying &&
      !walker.portrait && !arenaSurface.overlay() && walker.avatar !== 'default';
  }
  const canCastCharacter = () => !pre && !intermission && !walker.airborne && !staff && !erlang.casting;
  function castCharacter() {
    if (!characterEnabled() || !canCastCharacter()) return false;
    const fired = walker.avatar === 'yang' ? gear.characterErlang() : hero.start(gear);
    if (fired) focusCanvas(canvas);
    return fired;
  }
  function transformCharacter(id) {
    if (!characterEnabled() || walker.avatar !== 'wukong' || staff || erlang.casting) return false;
    const changed = id === undefined ? hero.nextAnimal() : hero.transform(id);
    if (changed) focusCanvas(canvas);
    return changed;
  }
  function changeView(code) {
    if (!active || mode || gear?.open || arenaSurface.blocked()) return;
    if (mounted) {
      mounted.changeView(code);
      focusCanvas(canvas);
      return;
    }
    if (staff || erlang.casting) return;
    if (code === 'KeyR') {
      gear.stopTurn();
      walker.turnBy(Math.PI, 0);
    } else if (code === 'KeyV') {
      walker.setCombatView(!walker.firstPerson);
    }
    focusCanvas(canvas);
  }
  const hud = duelUi({ camera, restart: start, choose, leave, pause, cast, castSky, changeView,
    castCharacter, transformCharacter });
  const lobby=createMatchLobby({
    start({map,n,dragon,rule,avatar}){
      const {origin,arrivedOnDragon,stopped}=selection;
      selection=null;
      if(stopped)pauseWorld(false);
      if(arrivedOnDragon&&!homeRide)homeRide=borrowMount(false);
      if(dragon&&!homeRide)homeRide=borrowMount(true);
      if(homeRide)homeRide.group.visible=dragon;
      start(n,origin,dragon?homeRide:null,map,rule,avatar);
    },
    cancel(){
      const {stopped,restoreOnCancel,origin}=selection;
      selection=null;
      if(stopped)pauseWorld(false);
      if(restoreOnCancel)origin?.();
    }
  });
  function choose(origin,arrivedOnDragon=false,restoreOnCancel=false){
    if(lobby.visible||active&&!mode)return;
    const stopped=mode!=='pause';
    selection={origin,arrivedOnDragon,restoreOnCancel,stopped};
    if(stopped){
      walker.clearInput();
      if(flight.active)flight.clear();
      pauseWorld(true);
    }
    lobby.show({map:lastMap,n:total,dragon:arrivedOnDragon||lastDragon,rule:matchRule,avatar:walker.avatar});
  }
  function refreshSkill() {
    if (!active || !sky) return null;
    const spell = sky.refresh();
    hud.renderMagic(spell, !mounted && (gear.kind === 'sword' || !gear.aiming), intermission);
    return spell;
  }
  function castSky(id) {
    if (!sky || !active || mode || gear.open || !walker.active || (!mounted && walker.flying) || walker.portrait ||
        arenaSurface.overlay()) return false;
    if (intermission) {
      announce('等待下一波对手', 0.72);
      return false;
    }
    // Spell input is independent of equipment. In particular it never lowers
    // a raised sight or cancels a burst held by the player's other hand.
    const fired = sky.cast(typeof id==='string'?id:undefined);
    refreshSkill();
    focusCanvas(canvas);
    return fired;
  }
  function onSkyKey(e) {
    if (e.code !== 'KeyY' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing ||
        e.target?.closest?.('input,select,textarea,[contenteditable=true]') || mode || gear.open) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.isTrusted) gear.engageMouse();
    castSky();
  }
  function clearSky() {
    if (!sky) return;
    detachSky?.();detachSky=null;
    sky.dispose();
    sky = null;
    hud.renderMagic(null, false, 0);
  }
  function reset() {
    const wasPaused = mode === 'pause';
    gear.releaseMouse();
    mounted?.detach();
    mounted = null;
    arts?.clear();
    clearStaff();
    erlang.clear(true);
    hero.clear();
    hud.renderCharacter(false, walker.avatar, walker.animal, 0, false);
    staffCooldown = 0;
    clearSky();
    red.clear();
    walker.setCombat(false);
    active = false;
    matchRule = 'standard';
    mode = '';
    silentPause = relock = false;
    freeze = timeout = flash = ack = pre = age = intermission = 0;
    wave = 1;
    cooldown.fill(0);
    count.fill(0);
    hud.prompt('');
    if (wasPaused) pauseWorld(false);
    initial = null;
    arenaSurface.leave();
  }
  // On foot a defeat opens the result dialog. A mounted defeat returns the
  // borrowed dragon to its exact village position after a short hit cue.
  function leave(defeated = false) {
    if (!active) return;
    const ride = homeRide;
    homeRide=null;
    reset();
    selectField(CLASSIC);
    gear.cancel();
    gear.equip('none');
    const restore = returnToVillage;
    returnToVillage = null;
    ride?.resume();
    if (restore) restore();
    else if(!ride||ride.temporary) {
      // A direct arena link has no previous village camera.
      walker.reset();
      history.replaceState(null, '', '#person');
    }
    focusCanvas(canvas);
    notice(ride && defeated === true ? '生命耗尽 · 已返回村庄' : '已离开演武场');
  }
  function keepRoute() {
    if (!active) return;
    const hash = matchHash(lastMap,total,!!mounted);
    if (location.hash !== hash) history.replaceState(null, '', hash);
  }
  function start(n = total, origin, ride = mounted?.token, field = active ? lastMap : CLASSIC, rule = matchRule, avatar = walker.avatar) {
    const opts=matchOptions(field,n);
    n=opts.n;
    if(ride)homeRide=ride;
    // Keep the first entry across restarts, death and changes of roster.
    if (!active) returnToVillage = homeRide&&!homeRide.temporary ? null : origin ?? rememberView();
    arenaSurface.show();
    enterWalk();
    reset();
    selectField(opts.map);
    lastMap=opts.map;
    if (!arenaSite.heaven) people.arrive();
    lastDragon=!!ride;
    if (ride) {
      gear.cancel();
      gear.equip('none');
      dragon ??= createArenaDragon({
        scene, camera, canvas, walker, terrain, red, people, grass:surrounding.hasGrass,
        enabled: () => active && !!mounted && !mode && !isHidden(),
      });
      mounted = dragon;
    } else {
      walker.selectAvatar(avatar);
      walker.setStance('stand');
      const z=Z+arenaSite.spawn;
      if (!walker.dropAt(X, z, terrain.ground(X,z), false, true)) {
        if (!atField(walker.position.x, walker.position.z)) return notice('演武场出生点不可用');
      }
    }
    matchRule = rule;
    if (!mounted) gear.prepareRound(characters[walker.avatar].weapon);
    walker.setCombat(true);
    if (!mounted) walker.setCombatView(walker.avatar === 'default');
    total = n;
    active = true;
    keepRoute();
    hp = 100;
    recovery = 3.2;
    age = 0;
    pre = 3;
    if (mounted) mounted.start(ride, total);
    else red.create(total);
    // Keep a live equipment slot even when entering without a learned book.
    // A first cast lazily creates the two VFX buffers.
    sky = createArenaSky({ scene, camera, walker, terrain, mounted, red, announce, sound });
    refreshSkill();
    detachSky=bindKeyboard({capture:onSkyKey});
    arenaSurface.enter();
    initial = null;
    if (!mounted) align('rifle');
    focusCanvas(canvas);
    gear.enterMouseLook();
  }
  // Correct only the starting view for the selected sight. Any manual
  // camera or character movement releases the initial framing permanently.
  function align(kind) {
    if (mounted || !active || wave !== 1 || age > 0 || !pre || mode || !red.people[0]?.hp) return;
    const p = walker.position;
    if (
      initial &&
      (initial.p.distanceToSquared(p) > 0.0001 ||
        Math.abs(initial.yaw - walker.viewYaw) > 0.00012 ||
        Math.abs(initial.pitch - walker.viewPitch) > 0.00012)
    )
      return;
    const a = red.people[0].p,
      dx = a.x - p.x,
      dz = a.z - p.z,
      d = hypot(dx, dz);
    const dy = p.y + 0.13 - a.y;
    const shoulder = walker.firstPerson||kind === 'sniper' ? 0 : 0.42 * clamp(camera.aspect * 1.53, 0.6, 1);
    const shift = Math.asin((walker.viewLocked ? shoulder : (shoulder * (30 - hypot(d, dy))) / 32.05) / d);
    const yaw = atan2(dx, dz) + shift,
      pitch = atan2(dy, d * cos(shift));
    walker.turnBy(yaw - walker.viewYaw, pitch - walker.viewPitch);
    initial = { yaw, pitch, p: p.clone() };
  }
  function defeat() {
    if (mode) return;
    mode = 'loss';
    mounted?.clear();
    clearStaff();
    erlang.clear();
    hero.clear();
    hud.renderCharacter(false, walker.avatar, walker.animal, 0, false);
    clearSky();
    ack = 1;
    gear.releaseMouse();
    gear.aim(false);
    announce('生命耗尽', 0.8);
    sound('finish', { win: false });
  }
  function pause(on, options) {
    if (!active || (on ? mode !== '' : mode !== 'pause')) return;
    mode = on ? 'pause' : '';
    if (on) {
      silentPause = !!options?.silent;
      relock = !silentPause || gear.mouseLocked || gear.waitingForMouse;
      mounted?.clear();
      gear.pauseInput();
      pauseWorld(true);
    }
    if (!silentPause) hud.prompt(mode, total, red.remaining, age, wave);
    if (!on) {
      // Stay in the resume click's activation window. The existing camera
      // and game clocks were frozen in place, so do not respawn or realign.
      focusCanvas(canvas);
      if (relock) gear.resumeInput();
      else if (!mounted && walker.aiming !== gear.aiming) walker.setAim(gear.aiming);
      silentPause = relock = false;
      refreshSkill();
      pauseWorld(false);
    }
  }
  // The cloud city has its own Three.js scene, but there is only one
  // travelling player. Share the three timers even while this scene sleeps.
  const bladeSkills = {
    delay, cooldown, count,
    get freeze() { return freeze },
    ready(j) { return !!delay[j] && cooldown[j] <= .0001 && freeze <= 0 },
    use(j) {
      if (!this.ready(j)) return false;
      cooldown[j] = delay[j];
      count[j]++;
      freeze = [0.42, 0.53, 0.67][j];
      return true;
    },
    tick(dt) {
      freeze = max(0, freeze - dt);
      for (let i = 0; i < 3; i++) cooldown[i] = max(0, cooldown[i] - dt);
    },
  };
  function mountedBlade(index){
    // Only the explicit sword buttons enter here. The dragon still owns
    // Q/E and fires from its existing seat, including in first person.
    const j=index-1;
    if(!active||mode||gear.open||intermission||!bladeSkills.ready(j))return;
    if(gear.kind!=='sword'&&!gear.travellingGear.select('sword'))return;
    const from=mounted.rider.clone(),sight=camera.getWorldDirection(V());
    const range=[4.05,39,32][j],point=V(),test=V();
    const visible=a=>{
      test.copy(a.p);test.y+=1.18;test.sub(from);
      const d=test.length();
      return d<.001||red.clearance(from,test.normalize(),d)>=d-.03;
    };
    let locked=null,best=Infinity;
    for(const a of red.people){
      if(!a.hp)continue;
      point.copy(a.p);point.y+=1.12;point.sub(from);
      const d=point.length(),dot=point.normalize().dot(sight);
      if(d>range||dot<(j===0?0:.61)||!visible(a))continue;
      const score=a.id===mounted.lockId?-1:d*.49+(1-dot)*28;
      if(score<best){best=score;locked=a}
    }
    const base=from.clone();base.y-=1.04;
    const centre=locked?locked.p.clone():base.clone().addScaledVector(sight,[3.6,17,12][j]);
    if(!bladeSkills.use(j))return;
    sound('art',{index});
    (arts??=createSwordArts({scene,camera})).cast(index,base,sight,centre,()=>{
      if(!active||mode||!mounted)return;
      sound('land',{index});
      people.blade(index,base,sight,centre);
      for(const a of red.people){
        if(!a.hp||!visible(a))continue;
        if(index===1){
          point.copy(a.p);point.y+=1.12;point.sub(from);
          if(point.length()<4.05&&point.dot(sight)>-.15)red.hurt(a,110);
        }else if(index===2){
          if(a===locked)red.hurt(a,115);
          else if(a.p.distanceTo(centre)<2.06)red.hurt(a,62);
        }else if(a.p.distanceTo(centre)<3.85)red.hurt(a,136);
      }
    });
  }
  function cast(index,fromPicker=false) {
    if(mounted)return fromPicker?mountedBlade(index):undefined;
    if (!walker.active || walker.flying || walker.portrait || mode || gear.open || erlang.casting || hero.casting || !delay[index - 1]) return;
    const j = index - 1;
    if (!bladeSkills.ready(j)) return;
    if (gear.kind !== 'sword' && !gear.equip('sword')) return;
    if (!walker.strike()) return;
    const yaw = walker.viewYaw;
    origin.copy(walker.position);
    dir.set(sin(yaw), 0, cos(yaw));
    const reach = [3.65, 39, 32][j];
    const options = [];
    const residents = active ? people : villagePeople;
    const inspect = (position, exposed, opponent) => {
      const dx = position.x - origin.x,
        dz = position.z - origin.z,
        d = hypot(dx, dz);
      if (d > reach) return;
      const dot = (dx * dir.x + dz * dir.z) / max(0.01, d);
      if (dot < (index === 1 ? 0.025 : 0.62)) return;
      if ((index !== 3 || !opponent) && !exposed()) return;
      options.push({ opponent, position, rank: d * 0.5 + (1 - dot) * 32 });
    };
    if (active) for (const a of red.people) if (a.hp) inspect(a.p,() => red.exposed(a),a);
    const source=origin.clone();
    source.y+=.93;
    residents?.forEachMasked(({position,point}) => inspect(position,() => residents.exposed(source,point)));
    options.sort((a, b) => a.rank - b.rank);
    const first = options[0]?.opponent;
    const target =
      options[0]?.position.clone() || origin.clone().addScaledVector(dir, index === 1 ? 3.5 : index === 2 ? 17 : 12);
    if (first || !options.length) target.y = terrain.ground(target.x, target.z);
    if (options.length) dir.subVectors(target, origin).setY(0).normalize();
    if (index === 1) target.copy(origin).addScaledVector(dir, 3.6);
    walker.faceView(atan2(dir.x, dir.z), walker.viewPitch);
    const start = origin.clone(),
      facing = dir.clone();
    bladeSkills.use(j);
    const power = (arts ??= createSwordArts({ scene, camera }));
    const centre = target.clone();
    sound('art', { index });
    power.cast(index, origin, dir, target, () => {
      sound('land', { index });
      if (mode || residents !== (active ? people : villagePeople)) return;
      residents?.blade(index,start,facing,centre);
      if (!active) return;
      if (index === 1) {
        for (const a of red.people) {
          offset.subVectors(a.p, start);
          offset.y = 0;
          if (a.hp && offset.length() < 4.05 && offset.dot(facing) > -0.15 && red.exposed(a))
            red.hurt(a, 110);
        }
      } else if (index === 2) {
        if (first?.hp && red.exposed(first)) red.hurt(first, 115);
        for (const a of red.people)
          if (a !== first && a.hp && a.p.distanceTo(centre) < 2.06 && red.exposed(a)) red.hurt(a, 62);
      } else {
        for (const a of red.people)
          if (a.hp && hypot(a.p.x - centre.x, a.p.z - centre.z) < 3.85) red.hurt(a, 136);
      }
    });
    focusCanvas(canvas);
  }
  function trace(query) {
    if (!active || mode) return null;
    const rival=red.trace(query);
    const distance=red.clearance(query.origin,query.direction,rival?.distance ?? query.distance);
    return people.trace({...query,distance}) || rival;
  }
  function hit(event) {
    if (!active || mode) return {hit:false};
    return people.hit(event) || red.hit(event);
  }
  function strike(query) {
    const q = trace({ ...query, distance: min(query.distance + 0.08, 9), previous: 1, progress: 1 });
    return q ? { ...hit({ ...query, id: q.id }), point: q.point } : { hit: false };
  }
  function strikeForm(cast, pulse) {
    if (!active || mode || intermission || mounted) return [];
    const start = cast.origin.clone(), ray = V(), chest = V(), hits = [];
    start.y += 1.15;
    for (const a of red.people) {
      if (!a.hp || Math.abs(a.p.y - cast.origin.y) > 1.55 ||
          !pulse.zones.some(zone => formZoneContains(cast, zone, a.p))) continue;
      chest.copy(a.p);
      chest.y += 1.15 - .36 * a.low;
      ray.subVectors(chest, start);
      const distance = ray.length();
      if (distance > .01 && red.clearance(start, ray.multiplyScalar(1/distance), distance) < distance - .055) continue;
      hits.push({ ...red.hurt(a, pulse.damage), point:chest.clone() });
    }
    hits.push(...people.strikeForm(cast,pulse));
    return hits;
  }
  function castStaff(finish) {
    if (!active || mode || mounted || intermission || staff || erlang.casting) return false;
    if (staffCooldown > 0) {
      announce('擎天镇山 · 冷却 ' + Math.ceil(staffCooldown) + ' 秒', .9);
      return false;
    }
    if (!walker.vault(staffLeapSpeed)) return false;
    const { radius } = fieldExtent(), first = walker.firstPerson;
    const model = gear.travellingGear.model;
    const effect = arenaStaffEffect(scene, camera, model, walker.position.clone(), radius,
      walker.heading, (x,z)=>terrain.ground(x,z));
    model.visible = false;
    walker.setCombatView(false);
    walker.strike(staffUltimateMotion);
    staffCooldown = staffDelay;
    staff = { effect, model, finish, first, age:0, flightProgress:0, landedFor:null, hits:0 };
    announce('擎天镇山 · 腾空蓄力', 3.25);
    return true;
  }
  function castErlang(finish) {
    if (!active || mode || mounted || intermission || staff || hero.casting || gear.selection !== erlangSpear.id) return false;
    return erlang.start(gear.travellingGear.model, finish);
  }
  function clearStaff() {
    if (!staff) return;
    const { effect, model, first, finish } = staff;
    staff = null;
    effect.dispose();
    model.visible = true;
    if (walker.attackForm === staffUltimateMotion) walker.clearStrike();
    walker.setCombatView(first);
    finish?.(null);
  }
  function updateStaff(dt) {
    staffCooldown = max(0, staffCooldown - dt);
    if (!staff) return;
    staff.age += dt;
    if (walker.airborne && (walker.velocity.y > 0 || staff.flightProgress > 0)) {
      staff.flightProgress = max(staff.flightProgress, clamp((1-walker.velocity.y/staffLeapSpeed)*.5, 0, 1));
    }
    if (staff.landedFor !== null) staff.landedFor += dt;
    else if (staff.age > .08 && !walker.airborne) {
      staff.landedFor = 0;
      staff.flightProgress = 1;
      sound('weapon-impact', { form:'jingubang', ultimate:true });
      const hits = [];
      for (const a of red.people) {
        if (a.hp) hits.push({ ...red.hurt(a, 160), point:a.p.clone() });
      }
      people.forEachMasked(({id,point}) => {
        const result=people.hit({kind:'staff',id,point,direction:look.subVectors(point,walker.position)});
        if(result)hits.push(result);
      });
      staff.hits = hits.length;
      const { finish, age } = staff;
      staff.finish = null;
      announce('擎天镇山 · 震击全场 · 命中 ' + hits.length, 1.5);
      finish({ elapsed:age, hits });
    }
    if (!staff) return;
    staff.effect.update(staff.age, walker.position, staff.flightProgress, staff.landedFor);
    if (staff.landedFor !== null && staff.landedFor >= staffAftermath) clearStaff();
  }
  function update(dt, t, suspend) {
    surrounding(t, camera,arenaSite.custom);
    updateField(t);
    const p = walker.position;
    const playing = walker.active && !flight.active && !walker.portrait;
    const ambient = active && !arenaSite.heaven;
    if (!playing && !mounted && arts) arts.clear();
    const paused = suspend || gear.open || mode === 'pause' || (active && !playing);
    const delta = paused ? 0 : dt;
    people.update(t,ambient ? lastMap : null,ambient ? p : null,walker.viewYaw,delta);
    timeout -= delta;
    bladeSkills.tick(delta);
    if (arts && delta > 0) arts.update(delta);
    if (sky && !mode && delta > 0) sky.update(delta);
    if (active && !paused) {
      if (!mode) {
        updateStaff(dt);
        erlang.update(dt);
        hero.update(dt, !pre && !intermission, gear);
      }
      flash = max(0, flash - dt * 2.3);
      // Do not let the opposing team start firing while a direct desktop
      // visit is still waiting for its first eligible browser gesture.
      if (!gear.waitingForMouse) pre = max(0, pre - dt);
      if (!mode && !pre) {
        age += dt;
        recovery -= dt;
        if (hp > 0 && hp < 100 && recovery <= 0 && !red.people.some((a) => a.hp && a.visible)) {
          hp = min(100, hp + 2);
          recovery = 0.22;
          if (timeout <= 0) announce('掩体后恢复生命', 0.58);
        }
      }
      // Only the opposing roster changes. Keep position, health, equipment,
      // cooldowns, pointer lock and movement continuous between waves.
      if (intermission > 0 && !mode) {
        intermission = max(0, intermission - dt);
        if (!intermission) {
          red.create(total, ++wave);
          pre = 2;
        }
      }
      red.update(dt, !mode && !pre && !intermission, mounted?.rider);
      if (ack > 0 && (ack -= dt) <= 0) {
        if (mounted && mode === 'loss') return leave(true);
        hud.prompt(mode, total, red.remaining, age, wave);
      }
      for (const a of red.people) {
        if ((arenaSite.whole && (!a.hp || !a.model)) ||
            (arenaSite.heaven && (!a.hp || a.p.distanceToSquared(camera.position) > 65**2))) {
          a.showLabel = false;
          continue;
        }
        goal.copy(a.p);
        goal.y += 1.42 - 0.39 * a.low;
        const d = look.subVectors(goal, camera.position).length();
        a.showLabel = d > 0 && (!arenaSite.whole || d < 80) && red.clearance(camera.position, look.normalize(), d) >= d - 0.05;
      }
    }
    if (!gear) return;
    const show = playing && !suspend && !gear.open,
      near = atField(p.x, p.z, 2.5);
    const sword = !mounted && (gear.kind === 'sword' || (active && !gear.aiming)) && !mode;
    // The village also ticks combat cooldowns outside a match. Do not
    // build a roster, read spell status or touch the DOM for a hidden HUD.
    const yang = walker.avatar === 'yang';
    hud.renderCharacter(show && active && !mounted && !mode && (!yang || gear.selection !== erlangSpear.id),
      walker.avatar, walker.animal, yang ? erlang.cooldown : hero.cooldown,
      canCastCharacter() && !hero.casting);
    if (!show || !(active || near || sword)) return hud.hide();
    let info = timeout > 0 ? summary : '';
    if (active && !mode) {
      if (intermission) info = '第 ' + wave + ' 波已清除 · ' + Math.ceil(intermission) + ' 秒后增援到达';
      else if (!info && gear.waitingForMouse) info = '点击画面锁定鼠标 · Esc 暂停';
      else if (!info && pre) info = '第 ' + wave + ' 波 · ' + total + ' 名对手 · ' + Math.ceil(pre);
      else if (!info && !atField(p.x, p.z, -0.45)) info = '已到场地边界 · 可沿边移动';
      else if (!info && age < 3.5)
        info = matchMedia('(pointer:coarse)').matches
          ? '滑动转向 · 按住开火可拖动'
          : 'Esc 暂停 · R 回身 · V 切换视角';
    }
    hud.update({
      active,
      firstPerson:mounted?.first ?? walker.firstPerson,
      near,
      sword,
      n: total,
      wave,
      hp,
      infiniteHealth: MATCH_RULES[matchRule].infiniteHealth,
      remaining: red.remaining,
      lockId: mounted?.lockId,
      roster: red.people,
      sight: active && !mode && (!!mounted || !gear.aiming && ['rifle', 'sniper', 'bow'].includes(gear.kind)),
      info,
      flash,
      angle,
      cooldown,
      delay,
      freeze,
      sky: sky?.status,
      intermission,
    });
  }
  return {
    start,
    choose,lobby,
    castSkill: castSky,castCharacter,transformCharacter,
    refreshSkill,
    bladeSkills,
    get mounted() { return !!mounted; },
    get infiniteAmmo() { return !!MATCH_RULES[matchRule].infiniteAmmo; },
    pilot(dt,t) {
      if (!mounted || mode || isHidden()) return;
      gear.beforeCamera(dt);
      mounted.step(dt,t,!intermission && !gear.waitingForMouse);
    },
    key(e) {
      if (mounted) {
        if (mode || e.code === 'KeyY' || e.code === 'KeyO') return false;
        if (e.isTrusted && !e.repeat && e.code !== 'KeyP') gear.engageMouse();
        return mounted.key(e);
      }
      if (!characterEnabled() || e.isComposing || e.shiftKey ||
          e.target?.closest?.('input,select,textarea,[contenteditable=true]')) return false;
      const action = e.code === 'BracketRight' ? castCharacter :
        e.code === 'Period' && walker.avatar === 'wukong' ? transformCharacter : null;
      if (!action) return false;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) action();
      return true;
    },
    rememberView,
    cast,
    trace,
    hit,
    strike,
    forEachSkillEnemy(visit) {
      if (!active || mode || pre || intermission) return;
      for (const enemy of red.people) {
        if (!enemy.hp) continue;
        visit({id:enemy.id,p:enemy.p,get hp(){return enemy.hp;},
          exposed(from) {
            const chest=enemy.p.clone();
            chest.y+=1.3-.36*enemy.low;
            const ray=chest.sub(from), span=ray.length();
            return span<.01 || red.clearance(from,ray.multiplyScalar(1/span),span)>=span-.055;
          },
          hurt:(from,damage)=>red.hurt(enemy,damage),
        });
      }
    },
    lightningTarget(from, damage, excluded, range = Infinity) {
      if (!active || mode || pre || intermission) return null;
      let nearest, distance = range ** 2;
      for (const enemy of red.people) {
        if (!enemy.hp || excluded?.has(enemy)) continue;
        const d = stormDistanceSquared(enemy.p,from);
        if (d <= distance) { nearest = enemy; distance = d; }
      }
      if (!nearest) return null;
      return {
        id: nearest, distance,
        strike() {
          const point = nearest.p.clone();
          point.y += 1.3 - .36 * nearest.low;
          return red.hurt(nearest, damage, 'lightning').hit ? point : null;
        },
      };
    },
    strikeForm,
    castStaff,
    castErlang,
    get characterCasting(){return hero.casting},
    get characterCooldown(){return hero.cooldown},
    get erlangCasting(){return erlang.casting},
    get erlangCooldown(){return erlang.cooldown},
    get erlangRemaining(){return erlang.remaining},
    get staffCasting(){return !!staff},
    get staffCooldown(){return staffCooldown},
    update,
    announce,
    keepRoute,
    changeView,
    pause,
    align,
    attach(g) {
      gear = g;
    },
    get active() {
      return active;
    },
    get frozen() {
      return !!mode;
    },
    get paused() {
      return mode === 'pause';
    },
    get status() {
      return {
        active,
        people:people.status,
        rule: matchRule,
        lobby:lobby.visible,map:arenaSite.plan.id,arenaName:arenaSite.plan.name,
        participants:active?total+1:0,cover:arenaSite.plan.blocks.length,
        navigation:active?red.navigation:null,
        ...(active && arenaSite.heaven && { guards:red.guards }),
        ...(active && !arenaSite.heaven && { rivals:red.rivals }),
        view:(mounted?.first ?? walker.firstPerson)?'first':'third',
        ...(mounted ? {mounted:true,dragon:mounted.status} : {}),
        hp,
        total,
        wave,
        intermission,
        age,
        pre,
        mode,
        remaining: red.remaining,
        fire: red.attempts,
        shots: red.shots.length,
        art: [...count],
        swordCue: arts?.current ?? null,
        staff: { cooldown:staffCooldown, phase:staff ? staff.landedFor === null ? 'airborne' : 'impact' : 'ready',
          ...(staff && { radius:staff.effect.radius, length:staff.effect.length, hits:staff.hits,
            progress:staff.flightProgress, impactTime:staff.landedFor }) },
        erlang: erlang.status,
        character: hero.status,
        ...(sky?.status ? { sky: { ...sky.status } } : {}),
        cooldown: [...cooldown],
        targets: red.people.map((a) => ({
          id: a.id,
          name: a.name,
          hp: a.hp,
          visible: a.showLabel,
          down: a.down,
          position: a.p.toArray(),
          crouch: a.low,
          speed: a.speed,
          ...(arenaSite.heaven && {type:a.type,maxHp:a.maxHp,fired:a.fired||0}),
          ...(a.deity && {deity:a.deity.id,skill:a.deity.name,casts:a.casts,lastSkill:a.lastSkill}),
        })),
      };
    },
  };
}
