import { vec3 } from '../../../engine/spatial/coordinates.js';
import {attackCue,duelCue} from '../../../engine/resources/audio-events.js';
import {contactCue, formCue} from './form-cues.js';
import {inputScope} from '../../../engine/platform/browser/input.js';
import { erlangSpear, formById, goldenStaff } from '../domain/forms.js';
import { advanceFormSkill, formZoneContains, startFormSkill } from '../domain/form-skills.js';
import { staffAttack } from '../domain/staff-attack.js';
import { racks } from '../rendering/armoury/models.js';
import { glint } from '../rendering/armoury/trail.js';
import { formSkillEffects } from '../rendering/form-skill-effects.js';
import { openCabinet } from '../ui/drawer.js';
import {mountGear} from '../rendering/gear-mount.js';
import { makeGear } from '../rendering/equipment-models.js';
import { makeProjectiles } from '../rendering/equipment-projectiles.js';
import { scopeDrag } from '../input/scope-drag.js';
import { arenaLook } from '../../arena/input/arena-look.js';
import { arsenal, makeHud } from '../ui/equipment-hud.js';

const keys = ['none', ...Object.keys(arsenal)];
const ammoBox = () =>
  Object.fromEntries(
    Object.entries(arsenal)
      .filter(([, x]) => x.capacity)
      .map(([k, x]) => [k, x.capacity]),
  );
const ignored = 'input,select,textarea,[contenteditable=true]';

// Geometry, input and depth tests belong to a single visitor. Target systems
// own their movement and resolve hits from the shared projectile sweep.
export function createEquipment({
  scene,
  renderer,
  camera,
  walker,
  flight,
  wildlife,
  birds,
  people,
  terrain,
  canvas,
  render,
  notice,
  enterWalk,
  goHunt,
  goBirds,
  gearChanged,
  duel,
  blocked,
}) {
  const ui = makeHud(),
    gear = makeGear(),
    fx = makeProjectiles({ scene, camera, terrain, walker, wildlife, birds, duel, people, settle });
  const {blade,grip,disposeGeometry}=mountGear(gear,walker.weaponSocket);
  const rack = racks();
  const areas = formSkillEffects(scene, (x,z)=>terrain.ground(x,z));
  const modelFor = id => formById.has(id) ? rack.get(id, walker.avatar) : gear[id];
  const cabinet = openCabinet(ui,renderer,modelFor,equip);
  let form = null, melee = null, streak = null, held = null;
  const staffInput = staffAttack();
  const selectedId = () => form?.id || kind;
  let kind = 'none',
    open = false,
    aiming = false,
    ammo = ammoBox(),
    cooldown = 0,
    aimAge = 0;
  let pending = false,
    autoLower = 0,
    score = wildlife?.status?.score ?? 0,
    fired = 0,
    resolved = 0,
    feedback = 0,
    impact = 0;
  let left = null,
    right = null,
    suspended = true,
    aimFrames = 0;
  let last = null;
  let repeating = false,
    firePointer = null,fireX=0,fireY=0;
  let beforePanel = null, relockOnClose = false;
  const {listen:watch, close:detachInput} = inputScope();
  const isBusy = () =>
    !walker.active ||
    walker.flying ||
    flight?.active ||
    ui.suppressed() ||
    !!duel?.frozen ||
    !!blocked?.();
  const sync = () => ui.display(kind, ammo, score = wildlife?.score ?? score, form, duel?.infiniteAmmo);
  const focus = () => canvas.focus({ preventScroll: true });
  const consume = (e) => {
    e.stopImmediatePropagation();
    if (e.cancelable) e.preventDefault();
  };
  const cursor = (on) => {
    ui.wait(on);
  };
  function note(text, duration = 1.32) {
    ui.message(text);
    feedback = duration;
  }
  function aim(on = true) {
    if (
      on &&
      (kind === 'sword' ||
        isBusy() ||
        kind === 'none' ||
        duel?.erlangCasting || duel?.characterCasting ||
        walker.airborne ||
        (walker.running && !duel?.active))
    )
      return false;
    if (on && open) panel(false);
    autoLower = 0;
    if (!on) {
      pending = repeating = false;
      scope.reset();
      left = right = null;
    }
    if (on === aiming && walker.aiming === on) return true;
    if (on) duel?.align(kind);
    if (walker.setAim(on) === false && on) return false;
    aiming = on;
    aimAge = 0;
    aimFrames = 0;
    ui.reticle(on, kind === 'sniper');
    if (on) focus();
    return true;
  }
  function panel(on) {
    if (!on) cabinet.close();
    if (on) {
      if (isBusy() || duel?.erlangCasting) return false;
      // Opening the pouch lowers a raised weapon. The arena needs the
      // camera from just before that happens, including the scope zoom.
      if (aiming && !duel?.active) beforePanel = duel?.rememberView();
      relockOnClose = !!duel?.active && look.locked();
      look.release();
      aim(false);
      staffInput.cancel();
      ui.message();
    }
    open = on;
    ui.panel(on);
    if (on) {
      ui.focusCard(kind,canvas);
    } else {
      beforePanel = null;
      if (!isBusy()) {
        focus();
        if (relockOnClose && duel.active) look.enter();
      }
      relockOnClose = false;
    }
    return true;
  }
  function cancel() {
    relockOnClose = false;
    look.release();
    firePointer = null;
    if (open) panel(false);
    aim(false);
    left = right = null;
    ui.showHit(false);
    ui.message();
    feedback = impact = 0;
    cancelContact();
    fx.reset();
  }
  function equip(next) {
    if (!keys.includes(next) && !formById.has(next)) return false;
    if (duel?.erlangCasting || duel?.characterCasting || (next !== 'none' && isBusy())) return false;
    if (open) panel(false);
    aim(false);
    if (walker.portrait) walker.togglePortrait(false);
    if (!selectGear(next)) return false;
    if (!isBusy()) focus();
    return true;
  }
  function mountForm(model) {
    held?.removeFromParent();
    held = model;
    if (!held) return;
    grip.add(held);
    held.visible = true;
    held.userData.swing?.(-1);
  }
  function syncScabbard() {
    // Switching character while the jian is drawn must swap only the mesh.
    if (form?.id !== 'jian') return;
    const model = modelFor(form.id);
    if (held !== model) mountForm(model);
  }
  function selectGear(next) {
    if (!keys.includes(next) && !formById.has(next)) return false;
    const choice = formById.get(next) || null;
    const slot = choice ? 'knife' : next;
    if (walker.equip(slot === 'sword' ? 'knife' : slot, choice) === false) return false;
    cancelContact();
    form = choice;
    kind = slot;
    mountForm(choice && modelFor(next));
    for (const [k, g] of Object.entries(gear)) g.visible = k === kind && !form;
    grip.visible = (grip.parent !== walker.weaponSocket || !isBusy()) && kind !== 'none';
    sync();
    gearChanged?.();
    return true;
  }
  function replenish(silent = false) {
    ammo = ammoBox();
    sync();
    if (!open && !silent && !duel?.infiniteAmmo) note('箭矢和弹药已补满');
    else if (open) ui.close.focus({ preventScroll: true });
  }
  function prepareRound(weapon = 'rifle') {
    cancel();
    cooldown = 0;
    cursor(false);
    equip(weapon);
    replenish(true);
  }
  function beginCharacterStrike(move) {
    if (selectedId() !== move.id && !equip(move.id)) return false;
    aim(false);
    cancelContact();
    return walker.strike(move);
  }
  function beginHunt() {
    if (duel?.active || isBusy()) return;
    cancel();
    if (kind === 'none' || kind === 'sword') equip('bow');
    if (arsenal[kind]?.capacity && !ammo[kind]) replenish();
    if (goHunt?.() === false) {
      notice?.('猎场暂时无法到达');
      return;
    }
    if (!form?.basic) aim(true);
  }

  function settle(shot, result) {
    const { id, kind: weapon, position, elapsed } = shot;
    resolved++;
    if (result.hit && !shot.form && (weapon==='knife'||weapon==='bow')) {
      duelCue.emit({name:'weapon-impact', form:weapon, basic:true, hit:true, x:position?.x, z:position?.z});
    }
    if (shot.form && result.targets.length > 1) {
      if (!result.duel) score = result.score ?? score + result.targets.length;
      note('命中 ' + result.targets.length + ' 个目标', 1.32);
      impact = .29;
      ui.showHit(true);
    } else if (result.duel && result.hit) {
      note(result.name + (result.hp > 0 ? ' · 剩余 ' + result.hp : ' · 已淘汰'), 0.82);
      impact = 0.2;
      ui.showHit(true);
    } else if (result.fallen) {
      note('击中' + result.name + ' · 已倒地', 1.35);
      impact = 0.29;
      ui.showHit(true);
    } else if (result.hit) {
      score = result.score ?? score + 1;
      note('击中' + (result.name || '目标') + ' · 走近拾取', 1.85);
      impact = 0.29;
      ui.showHit(true);
    } else if (result.protected) {
      note('仅供观赏 · ' + (result.name || '村中动物'));
    } else if (weapon === 'knife') {
      note(shot.form ? '范围内没有命中目标' : '目标不在身边', 0.81);
    } else if (!ammo[weapon] && kind === weapon) {
      note('已用完 · 打开装备补给', 1.55);
    }
    last = {
      id,
      kind: weapon,
      hit: !!result.hit,
      name: result.name || null,
      protected: !!result.protected,
      target: result.id ?? null,
      flightTime: elapsed,
      distance: position ? shot.origin.distanceTo(position) : null,
      travelled: shot.distance,
      point: position?.toArray() || null,
      ...(shot.form ? { form:shot.form, targets:result.targets } : {}),
      ...(shot.move ? { move:shot.move.action, basic:!!shot.move.isBasic, stage:shot.move.stage ?? null, charged:!!shot.move.heavy } : {}),
    };
    window.dispatchEvent(new CustomEvent('guanshan-impact', { detail: { ...last } }));
    sync();
  }
  // The sight ray determines the convergence point. Only the later swept
  // projectile can score a ranged hit. The mountain knife uses contact.
  function cancelContact() {
    if (melee) resolved++;
    melee = null;
    staffInput.cancel();
    if (form === goldenStaff || form?.basic || walker.attackForm === erlangSpear) walker.clearStrike();
    streak?.clear();
    areas.clear();
  }
  function contact(id, elapsed, reach) {
    const origin = camera.getWorldPosition(vec3());
    const direction = camera.getWorldDirection(vec3());
    const point = render.pick(.5,.5);
    const distance = point ? origin.distanceTo(point) : Infinity;
    const query = { kind, origin, direction, point, distance, reach };
    const result = (duel?.active ? duel.strike(query) : wildlife.strike(query,people)) || { hit: false };
    settle({kind,id,origin,position:result.point || point,distance:0,elapsed},result);
  }
  function huntArea(cast, pulse) {
    const source = cast.origin.clone(), ray = vec3();
    source.y += .95;
    const hits = [];
    function strike(target, id, point) {
      if (Math.abs(point.y - source.y) > 1.65 ||
          !pulse.zones.some(zone => formZoneContains(cast, zone, point))) return;
      ray.subVectors(point, source);
      const distance = ray.length();
      if (distance > .01) {
        ray.divideScalar(distance);
        if (walker.clearance(source, ray, distance) < distance - .09) return;
        for (let step = .35; step < distance - .1; step += .35) {
          const x = source.x + ray.x * step, z = source.z + ray.z * step;
          if (terrain.ground(x,z) > source.y + ray.y * step) return;
        }
      }
      const result = target.hit({ kind:'knife', id, point, direction:ray });
      if (result.hit) hits.push(result);
    }
    for (const animal of wildlife.animals) {
      if (animal.huntable && animal.alive && animal.root.visible) strike(wildlife, animal.id, animal.point);
    }
    birds?.forEachPrey((id, name, point) => strike(birds, id, point));
    if (people) hits.push(...people.strikeForm(cast,pulse));
    return hits;
  }
  function finishForm(cast, elapsed, strikes = [...cast.hits.values()]) {
    const first = strikes.at(-1);
    settle({ kind:'knife', id:cast.id, form:cast.form.id, origin:cast.origin,
      position:first?.point ?? null, distance:0, elapsed,
      move:cast.form.stage || cast.form.heavy || cast.form.basic || cast.form.isBasic ? cast.form : null },
    { ...first, hit:!!first, score:wildlife?.score, targets:strikes.map(hit => hit.id) });
  }
  function advanceForm(dt) {
    const t = walker.attackPhase;
    if (t >= 0 || melee) {
      const move = melee?.form ?? walker.attackForm ?? form;
      held.userData.swing?.(t);
      if (!streak) streak = glint(scene);
      streak.update(dt,held,move,t);
      if (melee) {
        const cast = melee, phase = t < 0 ? 1 : t;
        const done = advanceFormSkill(cast, phase, pulse => {
          const strikes = duel?.active ? duel.strikeForm(cast, pulse) : huntArea(cast, pulse);
          areas.show(cast, pulse, held, strikes);
          duelCue.emit(contactCue(cast, strikes.length>0));
          for (const result of strikes) cast.hits.set(result.id, result);
        });
        if (done) {
          melee = null;
          finishForm(cast, phase * move.seconds);
        }
      }
    } else {
      if (held.userData.swing && held.userData.lastPhase >= 0) held.userData.swing(-1);
      streak?.clear();
    }
    held.userData.lastPhase = t;
  }
  function beginForm(move) {
    melee = { ...startFormSkill(move, walker.position, walker.heading), id:fired, hits:new Map() };
    if (autoLower > 0) autoLower = move.seconds+.06;
  }
  const canUseStaff = () => form === goldenStaff && !isBusy() && !open && !walker.portrait &&
    !walker.airborne && (!walker.running || duel?.active) && !duel?.staffCasting && !ui.modalOpen();
  function beginStaffMove(move) {
    if (!canUseStaff() || cooldown || melee) return false;
    if (!aiming) {
      if (!aim(true)) return false;
      autoLower = move.seconds+.06;
    }
    if (!walker.strike(move)) return false;
    cooldown = move.seconds;
    fired++;
    attackCue.emit({ kind, id:fired, ...formCue(move) });
    beginForm(move);
    note(move.stage ? `${move.stage} / 5 · ${move.action}` : move.action, move.seconds);
    return true;
  }
  const ultimateReady = () => duel?.active && (form === goldenStaff || form === erlangSpear);
  function weaponUltimate() {
    if (!ultimateReady() || isBusy() || open || ui.modalOpen() || cooldown || melee || pending ||
        walker.portrait || walker.airborne || duel.staffCasting || duel.erlangCasting || duel.characterCasting) return false;
    if (form === goldenStaff && !aiming && !aim(true)) return false;
    const cast = { id:fired+1, form, origin:walker.position.clone() };
    const start = form === erlangSpear ? duel.castErlang : duel.castStaff;
    if (!start(result => {
      if (result) finishForm(cast, result.elapsed, result.hits);
      else resolved++;
    })) return false;
    fired++;
    staffInput.cancel();
    streak?.clear();
    attackCue.emit({ kind, id:fired, form:form.id, ultimate:true });
    aim(false);
    return true;
  }
  function characterErlang() {
    if (duel.erlangCooldown || cooldown || melee || pending) return false;
    if (form !== erlangSpear && !equip(erlangSpear.id)) return false;
    return weaponUltimate();
  }
  function fire(move = form) {
    if (isBusy() || duel?.characterCasting || kind === 'none' || open || !aiming || !walker.aiming || cooldown > 0) return;
    const spec = arsenal[kind];
    if (spec.capacity && !ammo[kind]) return;
    const draw = walker.draw;
    if (walker.strike(move) === false) return false;
    const id = ++fired;
    if (spec.capacity && !duel?.infiniteAmmo) ammo[kind]--;
    cooldown = move?.seconds ?? spec.delay;
    cursor(true);
    attackCue.emit({ kind, id, ...(move ? formCue(move) : {}) });
    if (move) {
      beginForm(move);
      if (move.isBasic || move.basic) note(move.action, move.seconds);
      return true;
    } else if (kind === 'knife') {
      contact(id,0);
    } else {
      const origin = camera.getWorldPosition(vec3());
      const direction = camera.getWorldDirection(vec3());
      const point = render.pick(.5, .5);
      fx.launch({ kind, id, model: gear[kind], draw, origin, direction, point });
      sync();
    }
  }
  function attack(action = 'weapon') {
    if (action === 'basic' && !form?.basic) return false;
    if (form === goldenStaff) {
      if (canUseStaff()) staffInput.tap();
      return;
    }
    if (kind === 'sword') {
      if (!isBusy() && !open) duel.cast(1);
      return;
    }
    if (
      isBusy() ||
      open ||
      duel?.erlangCasting ||
      kind === 'none' ||
      walker.airborne ||
      (walker.running && !duel?.active) ||
      cooldown > (form?.basic ? 0 : .045) ||
      pending
    )
      return false;
    if (arsenal[kind].capacity && !ammo[kind]) {
      note('已用完 · 打开装备补给');
      return;
    }
    if (!aiming) {
      if (!aim(true)) return;
      // In a match the raised weapon stays up between presses. Otherwise a
      // second press can outlast the previous shot's temporary sight timer.
      if (!duel?.active || kind === 'knife') autoLower = kind === 'bow' ? 1.02 : 0.76;
    }
    if (form?.basic) {
      // Use the same facing as the sight, but keep the wide camera so the
      // feet, tip and lateral waves remain visible. Respect manual aiming.
      const started = fire(action === 'basic' ? form.basic : form);
      if (autoLower) aim(false);
      return started;
    }
    pending = true;
  }
  ui.traditional.onclick = () => cabinet.open(selectedId());
  ui.toggle.onclick = () => panel(!open);
  ui.close.onclick = () => panel(false);
  ui.stow.onclick = () => equip('none');
  ui.hunt.onclick = beginHunt;
  ui.birds.onclick = () => {
    if (duel?.active) return;
    cancel();
    goBirds();
  };
  ui.arena.onclick = () => {
    if (duel?.active) return;
    const origin = beforePanel;
    cancel();
    duel.choose(origin);
  };
  ui.refill.onclick = () => replenish();
  // Keep a drag from the lowered position available for turning. If the
  // button stays down without dragging, start the burst before mouseup.
  const holdMs = 130;
  function pull() {
    if (right) right.fired = true;
    if (form === goldenStaff) {
      if (canUseStaff()) staffInput.press('mouse', performance.now());
      return;
    }
    // A press can start during the previous weapon's cooldown. Keep it
    // only while held, without queuing a shot if the player lets go.
    if (duel?.active && kind === 'rifle' && ammo.rifle && cooldown > 0 && !open) {
      if (!aiming) aim(true);
    } else attack();
    repeating = !!(duel?.active && kind === 'rifle' && aiming && !open && ammo.rifle > 0);
  }
  function releaseTrigger(commit = false) {
    if (commit && canUseStaff()) staffInput.release('mouse', performance.now());
    else staffInput.cancel('mouse');
    left = null;
    repeating = false;
  }
  function pauseInput() {
    // Drop held buttons and accumulated motion, not the sight, cooldowns
    // or projectiles that were already in flight.
    relockOnClose = false;
    look.release();
    if (open) panel(false);
    releaseTrigger();
    staffInput.cancel();
    pending = false;
    right = firePointer = null;
    autoLower = 0;
    scope.reset();
  }
  function resumeInput() {
    // Menu focus clears walking input. Reapply the existing weapon pose
    // without running initial target alignment again.
    if (walker.aiming !== aiming) walker.setAim(aiming);
    look.enter();
  }
  function pressSight() {
    const was = aiming && !autoLower;
    if (!aim(true)) return;
    left = null;
    right = { was, time: performance.now(), travel: 0, fired: repeating };
  }
  function releaseSight() {
    if (!right) return;
    const hold = performance.now() - right.time > 260 || right.travel > 4 || right.fired;
    const off = duel?.active ? right.was && !hold && !repeating : hold || right.was;
    right = null;
    if (!off) return;
    if (pending) autoLower = kind === 'bow' ? 0.66 : 0.33;
    else aim(false);
  }
  watch(ui.fire, 'pointerdown', (e) => {
    if (e.button !== 0 || firePointer !== null ||
        (form !== goldenStaff && (!duel?.active || kind !== 'rifle'))) return;
    if (form === goldenStaff && (!canUseStaff() || !staffInput.press('button', performance.now()))) return;
    if (form === goldenStaff && e.pointerType === 'touch') e.preventDefault();
    firePointer = e.pointerId;
    fireX=e.clientX;fireY=e.clientY;
    ui.fire.setPointerCapture(e.pointerId);
    if (form !== goldenStaff) pull();
  });
  watch(ui.fire, 'contextmenu', e => {
    if (form === goldenStaff) e.preventDefault();
  });
  watch(ui.fire,'pointermove',e=>{
    if(e.pointerId!==firePointer||!duel?.active||isBusy()||open)return;
    walker.turn(e.clientX-fireX,e.clientY-fireY);
    fireX=e.clientX;fireY=e.clientY;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    watch(ui.fire, type, (e) => {
      if (e.pointerId !== firePointer) return;
      if (type === 'pointerup' && canUseStaff()) staffInput.release('button', performance.now());
      else staffInput.cancel('button');
      repeating = false;
      firePointer = null;
    });
  ui.fire.onclick = (e) => {
    if (!e.detail || (form !== goldenStaff && (!duel?.active || kind !== 'rifle'))) attack();
  };
  ui.basic.onclick = () => attack('basic');
  ui.ultimate.onclick = weaponUltimate;
  for (const type of ['keydown', 'keyup']) watch(ui.fire, type, e => {
    if (form !== goldenStaff || !['Space', 'Enter'].includes(e.code)) return;
    consume(e);
    if (!canUseStaff()) staffInput.cancel(e.code);
    else if (type === 'keyup') staffInput.release(e.code, performance.now());
    else if (!e.repeat) staffInput.press(e.code, performance.now());
  });
  watch(ui.fire, 'blur', () => {
    staffInput.cancel('Space');
    staffInput.cancel('Enter');
  });
  ui.aim.onclick = () => aim(!aiming);
  ui.zoomBtns.forEach(
    (btn, i) =>
      (btn.onclick = () => {
        walker.setScopeFov?.((walker.scopeFov || 11) * (i ? 0.8 : 1.25));
        focus();
      }),
  );
  for (const card of ui.cards) card.onclick = () => equip(card.dataset.gear);
  watch(
    window,
    'keydown',
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target?.closest?.(ignored) || ui.modalOpen())
        return;
      const c = e.code;
      if (c === 'KeyG' && !e.repeat && !flight?.active) {
        if (!walker.active) {
          const origin = duel?.rememberView?.();
          enterWalk?.();
          beforePanel = origin;
        }
        if (!isBusy()) {
          consume(e);
          panel(!open);
        }
        return;
      }
      if (isBusy()) return;
      if (c === 'Escape' && (duel?.active || e.repeat)) return;
      if (c === 'Escape' && (open || aiming || kind !== 'none')) {
        consume(e);
        if (cabinet.active) cabinet.close();
        else if (open) panel(false);
        else if (aiming) aim(false);
        else equip('none');
      } else if (/^Digit[0-5]$/.test(c)) {
        consume(e);
        if (!e.repeat) equip(keys[Number(c[5])]);
      } else if (['KeyQ', 'KeyE', 'KeyX'].includes(c) && !open && (duel.active || kind === 'sword')) {
        consume(e);
        if (!e.repeat) {
          if (kind !== 'sword') equip('sword');
          duel.cast(1 + ['KeyQ', 'KeyE', 'KeyX'].indexOf(c));
        }
      } else if (c === 'BracketLeft' && !open && kind !== 'none' && kind !== 'sword') {
        consume(e);
        if (!e.repeat) attack();
      } else if (c === 'KeyN' && ultimateReady() && !open) {
        consume(e);
        if (!e.repeat) weaponUltimate();
      } else if (c === 'KeyT' && !e.repeat) {
        consume(e);
        replenish();
      }
    },
    { capture: true },
  );
  const scope = scopeDrag({
    canvas,
    camera,
    walker,
    watch,
    enabled: () => kind === 'sniper' && !open && !isBusy() && !walker.portrait,
    aim,
    active: () => aiming,
    inMatch: () => !!duel?.active,
    attack,
    consume,
  });
  const look = arenaLook({
    canvas,
    watch,
    notice,
    pause: () => duel.pause(true),
    enabled: () => duel?.active && !isBusy() && !open && !walker.portrait,
    move(dx, dy, shift) {
      if (right) right.travel += Math.hypot(dx, dy);
      if (kind === 'sniper' && aiming) scope.move(dx, dy, shift);
      else walker.turn(dx, dy);
    },
    turnEdge(yaw) {
      if(!(kind==='sniper'&&aiming))walker.turnBy(yaw,0);
    },
    onButton(button, down) {
      if (button === 0) {
        if (down) pull();
        else releaseTrigger(true);
      } else if (button === 2) {
        if (down) pressSight();
        else releaseSight();
      }
    },
    stop() {
      right = null;
      releaseTrigger();
      scope.reset();
    },
  });
  // Chords use mouse events because Pointer Events report only the first
  // pressed and last released button. Releasing the sight cannot stop a burst.
  watch(
    canvas,
    'mousedown',
    (e) => {
      if (isBusy() || kind === 'none' || open || walker.portrait) return;
      if (e.button === 2) {
        consume(e);
        pressSight();
      } else if (e.button === 0 && (aiming || form === goldenStaff)) {
        if (aiming) consume(e);
        pull();
      }
    },
    { capture: true },
  );
  watch(
    window,
    'mouseup',
    (e) => {
      if (e.button === 0) releaseTrigger(true);
      if (e.button === 2) releaseSight();
    },
    { capture: true },
  );
  watch(
    document,
    'pointerdown',
    (e) => {
      if (open && !ui.pouch.contains(e.target) && !ui.toggle.contains(e.target)) {
        panel(false);
        if (e.target === canvas) consume(e);
      } else if (
        aiming &&
        !ui.root.contains(e.target) &&
        e.target !== canvas &&
        !e.target.closest?.('#walker-controls,#stance-keys,#arena-controls,#arena-result,#hunt-nav,#spell-dock')
      ) {
        aim(false);
      }
    },
    { capture: true },
  );
  watch(
    canvas,
    'pointerdown',
    (e) => {
      if (isBusy() || kind === 'none' || open || walker.portrait || e.pointerType !== 'mouse') return;
      if (aiming || e.button === 2) {
        if (e.button === 2 || e.button === 0) {
          canvas.setPointerCapture(e.pointerId);
          e.stopImmediatePropagation();
        }
        return;
      }
      if (e.button === 0) left = { id: e.pointerId, x: e.clientX, y: e.clientY, downAt: performance.now() };
    },
    { capture: true },
  );
  watch(
    canvas,
    'pointermove',
    (e) => {
      if (isBusy() || open || e.pointerType !== 'mouse') return;
      if (left && Math.hypot(e.clientX - left.x, e.clientY - left.y) > 4) {
        left = null;
        staffInput.cancel('mouse');
      }
      if (duel?.active&&look.pan(e)) {
        e.stopImmediatePropagation();
        return;
      }
      if (kind==='none'||!aiming) return;
      if (right) right.travel += Math.hypot(e.movementX, e.movementY);
      e.stopImmediatePropagation();
      if (Math.abs(e.movementX) + Math.abs(e.movementY) < 600) walker.turn(e.movementX, e.movementY);
    },
    { capture: true },
  );
  watch(
    canvas,
    'pointerup',
    (e) => {
      const tap =
        left &&
        left.id === e.pointerId &&
        e.button === 0 &&
        Math.hypot(e.clientX - left.x, e.clientY - left.y) <= 4;
      left = null;
      if (form === goldenStaff) {
        if (e.button === 0 && canUseStaff()) staffInput.release('mouse', performance.now());
      } else if (tap && !aiming) attack();
    },
    { capture: true },
  );
  watch(canvas, 'lostpointercapture', e => {
    if (e.pointerType === 'mouse' && !look.locked() && (form !== goldenStaff || e.buttons)) releaseTrigger();
  });
  watch(canvas, 'pointercancel', () => {
    right = null;
    releaseTrigger();
    if (!duel?.frozen) aim(false);
  });
  watch(
    canvas,
    'wheel',
    (e) => {
      if (aiming || open) consume(e);
    },
    { capture: true, passive: false },
  );
  function loseFocus() {
    // An untouched arena tab has no input to cancel. Keep its first gesture
    // pending so switching tabs cannot start the countdown without a player.
    if (look.waiting || duel?.frozen) return;
    if (duel?.active && look.capturing) duel.pause(true);
    else cancel();
  }
  watch(window, 'blur', loseFocus);
  watch(document, 'visibilitychange', loseFocus);
  watch(window, 'resize', () => {
    left = null;
    staffInput.cancel('mouse');
  });
  function update(dt) {
    syncScabbard();
    look.update();
    const suspend = isBusy();
    if (suspend !== suspended) {
      suspended = suspend;
      if (suspend) cancel();
      ui.show(!suspend);
    }
    grip.visible = !!walker.active && !flight?.active && !walker.flying && kind !== 'none';
    if (cooldown > 0) {
      cooldown = Math.max(0, cooldown - dt);
      if (!cooldown) cursor(false);
    }
    if (suspend || (duel?.active && open)) return;
    if (left && duel?.active && kind === 'rifle' && !aiming && performance.now() - left.downAt >= holdMs) {
      left = null;
      pull();
    }
    fx.update(dt);
    if (form && !duel?.staffCasting) advanceForm(dt);
    areas.update(dt);
    if (form === goldenStaff) {
      const now = performance.now(), available = canUseStaff();
      if (available) staffInput.update(dt, beginStaffMove);
      else staffInput.cancel();
      ui.staffCharge(available ? staffInput.charge(now) : 0);
    }
    if (form === erlangSpear) ui.ultimateStatus('法天象地',
      duel?.active ? duel.erlangCooldown : null, duel?.erlangRemaining);
    if (form === goldenStaff) ui.ultimateStatus(goldenStaff.action, duel?.active ? duel.staffCooldown : null);
    cursor(cooldown > 0);
    if (aiming && kind === 'sniper') ui.scale?.(walker.scopeFov || camera.fov);
    if (aiming && !walker.aiming) aim(false);
    if (aiming) {
      if (repeating && (!ammo.rifle || kind !== 'rifle' || !duel?.active)) repeating = false;
      if (repeating && !pending && cooldown <= 0.001) pending = true;
      aimAge += dt;
      const quick = duel?.active && (kind === 'rifle' || kind === 'knife');
      if (aimAge >= (quick ? 0.118 : 0.21)) aimFrames++;
      if (pending && !cooldown && aimFrames >= (quick ? 1 : 2) && (kind !== 'bow' || walker.draw > 0.945)) {
        pending = false;
        fire();
      }
      if (autoLower > 0 && !pending && !repeating && !staffInput.holding) {
        autoLower -= dt;
        if (autoLower <= 0) aim(false);
      }
    }
    if (kind === 'sword') blade.userData.flutter(performance.now() * 0.001, walker.velocity.length(), 0.1);
    if (kind === 'bow') gear.bow.userData.update(walker.draw, ammo.bow > 0 && cooldown < 0.4);
    if (impact > 0 && (impact -= dt) <= 0) ui.showHit(false);
    if (feedback > 0 && (feedback -= dt) <= 0) ui.message();
  }
  function dispose() {
    cancel();
    detachInput();
    ui.root.remove();
    cabinet.dispose();
    streak?.dispose();
    rack.dispose();
    grip.removeFromParent();
    fx.dispose();
    disposeGeometry();
  }
  sync();
  // Transfer the actual equipped meshes to the island visitor's hand. The
  // inventory is never copied, so a round spent upstairs stays spent.
  function tickWeapon(dt) {
    syncScabbard();
    if(cooldown<=0)return;
    cooldown=Math.max(0,cooldown-dt);
    if(!cooldown)cursor(false);
  }
  const travellingGear = {
    slots:keys, specs:arsenal, skills:duel.bladeSkills,
    get kind(){return kind}, get ammo(){return ammo}, get cooldown(){return cooldown},
    get form(){return form}, get model(){return held || gear[kind]}, get blade(){return blade},
    attach(socket){
      cancel();socket.add(grip);grip.visible=kind!=='none';
    },
    detach(){
      walker.weaponSocket.add(grip);grip.visible=false;
      sync();
    },
    select:selectGear,
    reload(){replenish(true)},
    tickWeapon,
    tick(dt){
      tickWeapon(dt);
      duel.bladeSkills.tick(dt);
    },
    spend(id, scene = 'sky'){
      const spec=arsenal[kind];
      if(!spec?.capacity||!ammo[kind]||cooldown>0)return false;
      ammo[kind]--;cooldown=spec.delay;
      // Shot and impact counters stay with the scene simulating the shot.
      attackCue.emit({kind,id,scene});
      return true;
    },
    spendForm(move = form, scene = 'sky'){
      if (!form || move?.id !== form.id || cooldown > 0) return false;
      cooldown = move.seconds;
      attackCue.emit({kind, ...formCue(move), scene});
      return true;
    },
  };
  return {
    travellingGear,
    refreshKeys:sync,
    equip,
    pauseInput,
    resumeInput,
    enterMouseLook: look.enter,
    releaseMouse: look.release,
    engageMouse: look.engage,
    get waitingForMouse() { return look.waiting },
    get mouseLocked() { return look.locked() },
    aim,
    attack,
    update,
    cancel,
    dispose,
    beforeCamera(dt) {
      look.advance(dt);
      scope.advance(dt);
    },
    stopTurn() {
      look.stopEdge();
      scope.stopMotion();
    },
    prepareRound,
    beginCharacterStrike,
    characterErlang,weaponUltimate,
    replenish,
    get selection() {return selectedId()},
    get kind() {
      return kind;
    },
    get open() {
      return open;
    },
    get armed() {
      return kind !== 'none';
    },
    get aiming() {
      return aiming;
    },
    needsSightSample(elapsedMs) {
      // Only the imminent shot reads the previous frame's exact depth.
      if (form) return false;
      return (pending || repeating) && cooldown * 1000 <= elapsedMs &&
        (aimFrames > 0 || aimAge + elapsedMs * .001 >= .118);
    },
    get status() {
      return {
        kind,
        move:melee?.form.action || null,
        selection:selectedId(), form:form?.id || null, modelName:held?.name || null,
        phase:walker.attackPhase, contact:!!melee,
        open,
        aiming,
        pending,
        mouseLook: look.locked(),
        waitingForMouse: look.waiting,
        repeating,
        staffCharge:staffInput.charge(performance.now()),
        draw: walker.draw,
        fired,
        resolved,
        projectiles: fx.state,
        cooldown,
        ammo: { ...ammo },
        score: wildlife?.score ?? score,
        last,
        visible: grip.visible && !suspended && walker.weaponSocket.visible,
      };
    },
  };
}
