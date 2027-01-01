import { erlangSpear } from '../../equipment/domain/forms.js';
import { thrustStep } from '../domain/thrust-step.js';
import { marineForms, marineRange } from '../../characters/domain/marine-forms.js';
import { animalForms, characters } from '../../characters/domain/characters.js';
import { clamp, lerp, smoothstep } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { sceneLayer } from '../../../engine/rendering/scene-queries.js';
import {createBodyView} from '../rendering/first-person.js';
import {controls} from '../input/walker-controls.js';
import { createStepper } from '../../../engine/core/fixed-step.js';
import { climate } from '../../../world/weather/application/weather.js';
import { isBrook } from '../../../world/terrain/application/valley.js';
import { jettyFloor } from '../../../world/water/domain/jetty.js';
import { createWalkerWorld, withRoofSupport, radius, height } from './walker-world.js';
import { createVisitor } from '../rendering/walker-visitor.js';
import { combatSpeed, combatStep } from '../../arena/domain/arena-motion.js';
import { arenaSensitivity } from '../../arena/input/arena-sensitivity.js';
import { confineStep } from '../../arena/application/arena-field.js';
import { arenaCraterDepth, arenaCraters } from '../../arena/domain/arena-craters.js';
import { reaction, targetSpeed, sprintStart } from '../domain/walker-sprint.js';
import { blendStance, isStance, postureSpeed, toggleStance } from '../domain/ground-posture.js';

const { sin, cos, atan2, hypot, PI } = Math;
// Keep a small angular margin from the pole where lookAt loses its yaw.
const SKY_PITCH = (-87 * PI) / 180;
const WALK = 1.53,
  BRISK = 2.04,
  RUN = 3.46;
// Spawn points only. The visitor is never constrained to a spline or camera rail.
const places = {
  court: ['前埕', 0, 0, 10.77, PI, 0.098],
  gallery: ['一楼回廊', -2.52, 0.72, 7.37, PI / 2, 0.055],
  upper: ['二楼回廊', 2.5, 4.46, 7.38, -PI / 2, 0.055],
  rear: ['楼后小巷', -3.85, 0, -9.81, PI / 2, 0.105],
  hill: ['后山连桥', -7.62, 4.465, -10.805, 0, 0.286],
  stairs: ['下山石阶', 11.72, 0, 12.18, 0, 0.405],
  lane: ['田边村道', -14, -8.52, 31.77, 1.54, 0.091],
  bridge: ['溪上石桥', -31.4, -8, 51, PI - 0.114, 0.09],
};
export function createWalker({ scene, camera, canvas, ground, isBlocked, roofAt, walkKey }) {
  const position = vec3(),
    velocity = vec3(),
    support = vec3();
  const direction = vec3(),
    origin = vec3(),
    side = vec3(),
    pivot = vec3(),
    probe = vec3(),
    lastPivot = vec3();
  let lastYaw,
    lastPitch,
    lastRange,
    lastDistance,
    lastAim = 0,
    boomLimit,
    hardLimit,
    carryOffset = 0,
    runFraming = 0;
  const visual = vec3(),
    wind = { x: 0, z: 0 };
  const weaponSocket=sceneLayer('Visitor grip');
  weaponSocket.visible = false;
  let combat = false, avatar = 'default', animal = '', combatSize = 1, combatHover = false;
  const switchBody=createBodyView();
  const ui = controls({places,WALK,BRISK,RUN,walkKey},teleport, togglePortrait, halt, jump,
    (s) => setStance(toggleStance(stance, s)),
    () => { if(combat) aiming = false; },
  );
  ui.character.onSelect(selectAvatar);
  ui.character.onTransform(transform);
  let viewLocked = false,
    aiming = false,
    scopeFov = 11,
    scopeLens = 11,
    stance = 'stand',
    level = 0,
    strikeTime = 1;
  const pose = {
    kind: 'none',
    firstPerson: false,
    eye:1.60,
    low: 0,
    prone: 0,
    aim: 0,
    draw: 0,
    kick: 0,
    swing: 0,
    pitch: 0,
    locked: false,
    forward: 1,
    side: 0,
    watch: 0,
  };
  let airborne = false,
    airtime = 0,
    jumpCooldown = 0,
    pushTime = 0,
    lean = 0,
    sprintClock = -1,
    launchAmount = 0;
  let portrait = false,
    portraitYaw = 0,
    portraitPitch = 0.046,
    portraitRange = 0.9,
    running = false;
  let flying = false,
    active = false,
    world,
    visitor,
    location = 'court',
    initialized = false;
  let yaw = PI,
    pitch = 0.07,
    heading = PI,
    range = 4.32,
    safeRange = range,
    speed = 0,
    eyeY = 0,
    advance;
  function setStance(s) {
    if (!isStance(s) || flying || airborne) return false;
    if (portrait) togglePortrait(false);
    stance = s;
    return true;
  }
  let equippedForm = null;
  function equip(kind, form = null) {
    if (!['none', 'knife', 'bow', 'rifle', 'sniper'].includes(kind)) return false;
    if (pose.kind === kind && equippedForm === form) return true;
    setAim(false);
    pose.kind = kind;
    equippedForm = pose.form = form;
    pose.phase = -1;
    pose.aim = pose.draw = pose.kick = pose.swing = 0;
    strikeTime = equippedForm?.seconds ?? 1;
    weaponSocket.visible = false;
    return true;
  }
  function setAim(on) {
    if (on && (flying || airborne || !active || pose.kind === 'none')) return false;
    if (on && portrait) togglePortrait(false);
    aiming = !!on;
    if (aiming) heading = yaw;
    return true;
  }
  function setScopeFov(degrees) {
    if (Number.isFinite(degrees)) scopeFov = clamp(degrees, 6, 28);
    return scopeFov;
  }
  const thrustTravel = thrustStep(), thrustDelta = vec3();
  let thrustHeading = 0;
  function strike(form = equippedForm) {
    if (pose.kind === 'none' || !active || flying || portrait) return false;
    strikeTime = 0;
    pose.form = form;
    if (form === erlangSpear) thrustHeading = heading;
    if (form) pose.phase = 0;
    return true;
  }
  function clearStrike() {
    strikeTime = equippedForm?.seconds ?? 1;
    pose.form = equippedForm;
    pose.phase = -1;
    pose.swing = 0;
  }
  function faceView(angle, tilt = pitch) {
    if (!Number.isFinite(angle + tilt)) return false;
    if (portrait) togglePortrait(false);
    heading = yaw = angle;
    pitch = clamp(tilt, SKY_PITCH, -SKY_PITCH);
    if (active && !flying && visitor) {
      visitor.group.rotation.y = yaw;
      follow(0, true);
    }
    return true;
  }
  function setViewLock(on) {
    if (viewLocked === !!on) return;
    viewLocked = !!on;
    if (viewLocked && !flying) faceView(heading, pitch);
  }
  function selectAvatar(id) {
    if (!Object.hasOwn(characters, id)) return false;
    ensure();
    if (avatar !== id) transform('');
    avatar = id;
    visitor.appearance.select(id);
    ui.character.select(id);
    return true;
  }
  // Only raise the visible form. Feet, collision, landing and the return
  // position remain owned by the active movement controller.
  let marineLift = 0;
  function clearTerrain(p, angle, dt) {
    const form=marineForms[animal];
    if (!form) { marineLift=0; return; }
    const dx=sin(angle)*form.length, dz=cos(angle)*form.length;
    let top=p.y;
    for(let i=-4;i<=4;i++){
      const x=p.x+dx*i/8,z=p.z+dz*i/8;
      top=Math.max(top,roofAt?.(x,z)?.y ?? ground(x,z));
    }
    const needed=top-p.y;
    marineLift=dt ? Math.max(needed,marineLift-dt*6) : needed;
    visitor.group.position.y=p.y+marineLift;
  }
  function transform(id) {
    if (id && (avatar !== 'wukong' || !Object.hasOwn(animalForms, id))) return false;
    if (id === animal) return true;
    ensure();
    animal = id;
    marineLift = 0;
    visitor.appearance.transform(id);
    ui.character.transform(id);
    if (animal) setCombatView(false);
    if (portrait) { clearTerrain(visual,heading,0); framePortrait(); }
    return true;
  }
  function setCombatView(first){
    if(!visitor||pose.firstPerson===first||(first&&(!combat||animal)))return;
    switchBody(visitor.mesh,first);
    pose.firstPerson=first;
    visitor.appearance.view(first);
    lastYaw=undefined;
    if(first)heading=yaw;
    follow(0,true);
  }
  function setCombatGiant(size, hover) {
    combatHover = hover;
    if (combatSize === size) return;
    combatSize = size;
    visitor.group.scale.setScalar(size);
    follow(0, true);
  }
  function resetPose() {
    stance = 'stand';
    aiming = false;
    clearStrike();
    level = pose.low = pose.prone = pose.aim = pose.draw = pose.kick = pose.swing = 0;
    pose.eye = 1.6;
    pose.locked = viewLocked;
    pose.pitch = pitch;
    pose.forward = 1;
    pose.side = 0;
    pose.watch = 0;
  }
  function advancePose(dt, dir) {
    const stand = (ui.sprintHeld() && !(combat && aiming)) || airborne;
    if (stand) {
      stance = 'stand';
      aiming = false;
    }
    level = blendStance(level, stance, dt, stand ? 8.2 : combat ? 5.35 : 3.05, pose);
    const advance = (v, target, rate) => v + clamp(target - v, -dt * rate, dt * rate);
    pose.aim = advance(pose.aim, Number(aiming), combat && pose.kind !== 'sniper' ? 8.5 : 4.8);
    strikeTime = Math.min(Math.max(1, pose.form?.seconds ?? 0), strikeTime + dt);
    pose.kick = Math.sin(Math.PI * Math.min(1, strikeTime / 0.21)) * Math.exp(-9 * strikeTime);
    pose.swing = Math.sin(Math.PI * smoothstep(strikeTime, 0, 0.43));
    if (pose.form) {
      pose.phase = strikeTime < pose.form.seconds ? strikeTime / pose.form.seconds : -1;
      pose.swing = Math.sin(Math.PI * Math.max(0, pose.phase));
      if (pose.phase < 0 && pose.form !== equippedForm) {
        pose.form = equippedForm;
        strikeTime = equippedForm?.seconds ?? 1;
      }
    }
    pose.draw =
      pose.kind === 'bow'
        ? advance(pose.draw, Number(aiming && strikeTime > 0.2), strikeTime < 0.2 ? 21 : 2.65)
        : 0;
    pose.locked = aiming || viewLocked || combat;
    pose.eye=1.60-.41*pose.low-.75*pose.prone;
    pose.pitch = pitch;
    if (pose.locked) heading = yaw;
    pose.watch =
      smoothstep(-pitch, 0.14, 1.26) *
      (pose.locked ? 1 : smoothstep(cos(yaw - heading), 0.32, 0.98));
    if (combat) {
      combatSpeed(dir, pose, WALK, BRISK, RUN);
      return;
    }
    if (pose.low || pose.aim) {
      // Full joystick travel remains usable for crawling and sighted movement.
      if (!stand)
        dir
          .clampLength(0, WALK)
          .multiplyScalar(postureSpeed(pose) * (1 - 0.33 * pose.aim));
    }
    if (pose.locked && (dir.y < 0 || Math.abs(dir.x) > 0.01)) {
      dir.clampLength(0, dir.y < 0 ? 1.67 : 2.04);
    }
  }
  function halt() {
    aiming = false;
    velocity.set(0, airborne ? velocity.y : 0, 0);
    speed = 0;
    running = false;
    pushTime = lean = launchAmount = 0;
    sprintClock = -1;
  }
  function togglePortrait(next = !portrait) {
    if (next === portrait || (next && (combat || !active || flying || airborne))) return;
    portrait = next;
    visitor?.appearance.inspect(next);
    ui.showPortrait(next);
    if (!next) return;
    ui.clear();
    resetPose();
    framePortrait();
  }
  function framePortrait() {
    const front = heading - (marineForms[animal] ? 1.15 : animal ? .52 : 0);
    portraitPitch = animal ? .24 : .046;
    portraitRange = fitPortraitRange();
    const frame=visitor.appearance.portrait;
    let bestYaw=front, bestScore=-1;
    for (let i = 0; i <= 12; i++) {
      const sign = i % 2 ? -1 : 1;
      portraitYaw = front + (sign * Math.ceil(i / 2) * PI) / 6;
      const d=portraitDistance();
      let score=d/portraitRange;
      // A pillar beside the centre ray can still hide the face or the
      // hindquarters. Check both ends of the animal from the proposed lens.
      if (frame) {
        const lens=origin.copy(pivot).addScaledVector(direction,d);
        for (const end of [-1,1]) {
          const along=end*.90*frame.radius;
          probe.copy(pivot).addScaledVector(side.set(sin(heading),0,cos(heading)),along);
          probe.y+=end*frame.halfHeight*.45;
          score=Math.min(score,world.clearance(probe,direction,portraitRange)/portraitRange);
          probe.sub(lens);
          const path=probe.length();
          if (path>.001) score=Math.min(score,world.clearance(lens,probe.multiplyScalar(1/path),path)/path);
        }
      }
      if (score>bestScore) {bestYaw=portraitYaw;bestScore=score;}
      if (frame ? score>.98 : d>.46) break;
    }
    portraitYaw=bestYaw;
  }
  // The orbit shot only probes the cats, hens and squirrel on the
  // apron. Build the same triangle index for their entire range, then
  // release that small index on the first walk, jump or outlying query.
  let apron;
  const terrace={left:-10,right:10,back:9,front:14};
  const orbitEntry=!globalThis.location?.hash||globalThis.location?.hash==='#orbit';
  function collisionWorld(){
    if(!world){
      apron=null;
      world=withRoofSupport(createWalkerWorld(scene, ground, isBrook, isBlocked),roofAt);
      performance.mark('guanshan:collision');
    }
    return world;
  }
  function ensure() {
    if (initialized) return;
    // Courtyard animals need a floor probe long before a player asks
    // for a rig, skin, portrait, clothing, or the first-person camera.
    collisionWorld();
    visitor = createVisitor(world, weaponSocket);
    visitor.group.visible = false;
    scene.add(visitor.group);
    initialized = true;
    performance.mark('guanshan:visitor');
  }
  function teleport(key = 'court') {
    if (combat || !Object.hasOwn(places, key)) return false;
    ensure();
    const [, x, y, z, direction, tilt] = places[key];
    const floor = world.groundFloorAt(x, z, y, 0.365, 0.548);
    if (!Number.isFinite(floor)) return false;
    return place(key, x, floor, z, direction, tilt);
  }
  function supportAt(x, z) {
    if(orbitEntry&&!world&&x>terrace.left&&x<terrace.right&&z>terrace.back&&z<terrace.front){
      if(!apron){
        apron=createWalkerWorld(scene,ground,isBrook,isBlocked,terrace);
        performance.mark('guanshan:apron');
      }
      return apron.supportAt(x,z);
    }
    return collisionWorld().supportAt(x,z);
  }
  // Read-only probe for a map destination. Don't change the active roof,
  // animation, view or flight until a safe candidate has actually been found.
  function landingAt(x, z, roof) {
    if (combat) return null;
    collisionWorld();
    if (roof) return world.roofLanding(x, z);
    const p = world.groundLanding(x, z);
    if (!p) return null;
    // Require room for the stance and the first step, including at cliffs.
    const r = radius + 0.15;
    for (const [u, v] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
      if (!Number.isFinite(world.groundFloorAt(p.x + u, p.z + v, p.y, 0.31, 0.36))) return null;
    }
    return p;
  }
  function dropAt(x, z, floorY, roof = false, exact = false) {
    if (combat) return false;
    ensure();
    const p = roof
      ? world.roofLanding(x, z, exact)
      : exact
        ? { x, z, y: Number.isFinite(floorY) ? floorY : world.supportAt(x, z) }
        : world.nearest(x, z, floorY);
    if (!p || !Number.isFinite(p.x + p.y + p.z)) return false;
    if (flying) setFlight(false);
    return place('custom', p.x, p.y, p.z, yaw, roof ? 0.285 : 0.19, roof ? p.id : null);
  }
  function place(key, x, floor, z, direction, tilt, roofID = null) {
    airborne = false;
    jumpCooldown = airtime = 0;
    location = key;
    world.selectRoof(roofID, x, z, floor);
    runFraming = 0;
    togglePortrait(false);
    ui.select(key);
    ui.clear();
    position.set(x, floor, z);
    velocity.set(0, 0, 0);
    visual.copy(position);
    support.copy(position);
    speed = 0;
    eyeY = floor;
    heading = yaw = direction;
    pitch = tilt;
    resetPose();
    safeRange = range = 4.32;
    advance = createStepper(60, 12);
    visitor.group.rotation.x=0;
    visitor.animate(0, position, heading, 0, wind, true, false, 0, 0, pose);
    if (key === 'custom') visitor.land();
    if (active) follow(0, true);
    return true;
  }
  function setActive(on) {
    if (!on && flying) setFlight(false);
    if (active === on) return;
    active = on;
    ui.show(on);
    ui.clear();
    if (on) {
      // Map and flight previews can request supportAt before the first
      // activation. A constructed collision world is not yet a spawn.
      if (!advance) teleport('court');
      visitor.group.visible = true;
      follow(0, true);
    } else if (visitor) {
      togglePortrait(false);
      resetPose();
      velocity.set(0, 0, 0);
      speed = 0;
      visitor.group.visible = false;
    }
  }
  // The arena borrows the village visitor. Restore the controls that own the
  // camera, not just the camera matrix (follow() recomputes it every frame).
  function rememberView() {
    // A floor probe can exist before the first spawn. An orbit-only return
    // must not build a visitor or place it at the uninitialized (0,0,0).
    // If the activity borrowed a visitor, restore the normal first spawn.
    if (!advance) return () => {
      if (advance) teleport('court');
    };
    const saved = {
      location, position:position.clone(), support:support.clone(), roof:world?.roofId,
      yaw, pitch, heading, range, viewLocked, scopeFov, stance, level,
      portrait, portraitYaw, portraitPitch, portraitRange,
      airborne, airtime, velocity:airborne ? velocity.clone() : null,
    };
    return () => {
      const p = saved.position;
      viewLocked = saved.viewLocked;
      place(saved.location, p.x, p.y, p.z, saved.yaw, saved.pitch, saved.roof);
      support.copy(saved.support);
      heading = saved.heading;
      range = saved.range;
      scopeLens = scopeFov = saved.scopeFov;
      stance = saved.stance;
      level = saved.level;
      if (saved.airborne) {
        airborne = true;
        airtime = saved.airtime;
        velocity.copy(saved.velocity);
      }
      if (saved.portrait) {
        togglePortrait(true);
        portraitYaw = saved.portraitYaw;
        portraitPitch = saved.portraitPitch;
        portraitRange = saved.portraitRange;
      }
      advancePose(0, ui.directionNow());
      visitor.animate(0, position, heading, 0, wind, true, false, 0, 0, pose);
      follow(0, true);
    };
  }
  function setFlight(on) {
    if (flying === on) return;
    if (on) ensure();
    flying = on;
    airborne = false;
    jumpCooldown = airtime = 0;
    togglePortrait(false);
    ui.setFlight(on);
    resetPose();
    weaponSocket.visible = false;
    if (on) world.selectRoof(null);
    ui.show(active || on);
    visitor.group.visible = active || on;
    visitor.mesh.visible = true;
    if (!on) {
      visitor.animate(0, position, heading, 0, wind, true, false, 0, 0, pose);
      advance = createStepper(60, 12);
    }
  }
  function flyPose(dt, pos, angle, roll = 0, climb = 0, metres = 0, mounted = false) {
    if (!flying) setFlight(true);
    position.copy(pos);
    visual.copy(pos);
    support.copy(pos);
    eyeY = pos.y;
    heading = yaw = angle;
    speed = metres;
    velocity.set(sin(angle) * cos(climb), sin(climb), cos(angle) * cos(climb)).multiplyScalar(metres);
    climate.windAt(pos.x, pos.y + 1.4, pos.z, wind);
    visitor.fly(dt, position, angle, roll, climb, metres, wind, !mounted && characters[avatar].unaidedFlight);
    clearTerrain(position,angle,dt);
  }
  function turn(dx, dy) {
    if (portrait) {
      portraitYaw -= dx * 0.006;
      portraitPitch = clamp(portraitPitch + dy * 0.004, -0.35, 0.82);
      return;
    }
    if (combat) {
      dx *= arenaSensitivity;
      dy *= arenaSensitivity;
    }
    if (combat&&aiming&&pose.kind!=='sniper') {
      // Integrate samples in radians. A single fast sweep must turn the
      // same amount as a burst of smaller packets or a touch drag.
      return turnBy(-dx*.0032,dy*.00236);
    }
    if (aiming) {
      // Pointer deltas are CSS pixels. A single vertical FOV determines
      // both axes, independent of device pixel ratio and screen aspect.
      const pixels = canvas?.clientHeight || window.innerHeight || 720;
      const scale = (2 * Math.tan((camera.fov * PI) / 360)) / pixels;
      return turnBy(-Math.atan((dx * scale) / Math.max(0.064, cos(pitch))), Math.atan(dy * scale));
    }
    turnBy(-dx * 0.0056, dy * 0.0038);
  }
  function turnBy(deltaYaw, deltaPitch) {
    if (!Number.isFinite(deltaYaw + deltaPitch)) return;
    yaw += deltaYaw;
    pitch = clamp(pitch + deltaPitch, SKY_PITCH, -SKY_PITCH);
    if (viewLocked || aiming || combat) heading = yaw;
  }
  function zoom(factor) {
    if (portrait) {
      portraitRange = clamp(portraitRange * factor, 0.44, Math.max(2.9, fitPortraitRange() * 1.4));
      return;
    }
    range = clamp(range * factor, 1.68, 7.25);
  }
  let jumpImpulse = 3.48;
  function jump(power = 3.48) {
    if (!active || flying || airborne || jumpCooldown > 0) return false;
    if (portrait) togglePortrait(false);
    stance = 'stand';
    aiming = false;
    const axis = ui.directionNow(),
      m = axis.length();
    const s = sin(yaw),
      c = cos(yaw);
    const x = m ? (axis.y * s - axis.x * c) / m : s,
      z = m ? (axis.y * c + axis.x * s) / m : c;
    // At the eaves the walking controller has already braked. A deliberate
    // jump can still push off in the desired direction.
    if (speed < 0.35 && (m || world.eaveAhead(position, x, z))) {
      const push = combat ? (m > BRISK ? 5.82 : 4.26) : m > BRISK ? 2.28 : 1.53;
      velocity.x = x * push;
      velocity.z = z * push;
    }
    jumpImpulse = power;
    if (power !== 3.48) velocity.x = velocity.z = 0;
    velocity.y = pose.low > 0 ? 0 : jumpImpulse;
    airborne = true;
    airtime = 0;
    return true;
  }
  function leapStep(dt, dir) {
    // When starting low, plant the feet and extend the hips before applying
    // the impulse. A standing jump still leaves the ground on its first tick.
    if (airtime === 0 && pose.low > 0) {
      visitor.animate(dt, position, heading, 0, wind, false, false, 0, 0, pose);
      return;
    }
    if (airtime === 0) velocity.y = jumpImpulse;
    const len = dir.length();
    airtime += dt;
    if (combatHover && velocity.y <= .1 && airtime > .16) {
      velocity.set(0, 0, 0);
      eyeY = lerp(eyeY, position.y, 1 - Math.exp(-dt * 15));
      visitor.leap(dt, position, heading, 0, 0, airtime, pose);
      return;
    }
    if (len > 0.03) {
      const airTarget = Math.max(1, speed / len);
      const x = (dir.y * sin(yaw) - dir.x * cos(yaw)) * airTarget - velocity.x;
      const z = (dir.y * cos(yaw) + dir.x * sin(yaw)) * airTarget - velocity.z;
      const t = Math.min(1, (dt * (combat ? 6.8 : 1.55)) / Math.max(0.0001, hypot(x, z)));
      velocity.x += x * t;
      velocity.z += z * t;
    }
    if (combat) confineStep(position, velocity, dt, radius);
    const landing = world.jumpStep(position, velocity, dt);
    speed = hypot(velocity.x, velocity.z);
    if (!pose.locked && speed > 0.14) {
      const d = atan2(velocity.x, velocity.z) - heading;
      heading += atan2(sin(d), cos(d)) * (1 - Math.exp(-dt * 9));
    }
    support.copy(position);
    visual.copy(position);
    eyeY = lerp(eyeY, position.y, 1 - Math.exp(-dt * 15));
    if (!landing) {
      visitor.leap(dt, position, heading, velocity.y, speed, airtime, pose);
      return;
    }
    airborne = false;
    jumpCooldown = 0.135;
    world.selectRoof(landing.id, position.x, position.z, position.y);
    visitor.animate(0, position, heading, speed, wind, true, running, 0, 0, pose);
    visitor.land(landing.impact);
  }
  // A standing capsule alone leaves the knees, elbows and boots beyond
  // its footprint when the body goes horizontal. Sweep the long axis at
  // centre and both shoulders, and check the sides separately. Resolve
  // against the normal movement solver so an adjustment cannot put the
  // visitor through another wall or over an unsupported edge.
  function brace(dt) {
    const s = sin(heading),
      c = cos(heading);
    function gap(x, z, length, halfWidth) {
      let nearest = length;
      const floor = world.floorAt(support.x + x * length, support.z + z * length, support.y, 0.68, 0.68);
      const rise = Number.isFinite(floor) ? clamp((floor - support.y) / length, -0.64, 0.64) : 0;
      probe.set(x, rise, z).normalize();
      const factor = Math.hypot(probe.x, probe.z);
      for (let offset = -1; offset <= 1; offset++) {
        origin.set(support.x + z * offset * halfWidth, support.y + 0.41, support.z - x * offset * halfWidth);
        nearest = Math.min(nearest, world.clearance(origin, probe, nearest / factor) * factor);
      }
      return Math.max(0, length - nearest);
    }
    function displace(x, z, m) {
      if (Math.abs(m) < 0.0001) return;
      const shift = clamp(m, -dt * 3.5, dt * 3.5);
      world.move(support, x * shift, z * shift);
      const into = velocity.x * x + velocity.z * z;
      if (into * m < 0) {
        velocity.x -= x * into;
        velocity.z -= z * into;
      }
    }
    const low = pose.low,
      prone = pose.prone;
    const width = radius + 0.152 * low + 0.045 * prone;
    const back = radius + 0.13 * low + 0.716 * prone;
    const fore = radius + 0.15 * low + 0.438 * prone;
    displace(s, c, gap(-s, -c, back, 0.18) - gap(s, c, fore, 0.18));
    displace(c, -s, gap(-c, s, width, 0.18) - gap(c, -s, width, 0.18));
    position.x = support.x;
    position.z = support.z;
  }
  let onCrater = false;
  function step(dt) {
    const dir = ui.directionNow(),
      s = sin(yaw),
      c = cos(yaw);
    const wet = climate.wetAt(position.x, position.y + 0.12, position.z);
    const previousThrust = pose.form === erlangSpear ? pose.phase : -1;
    advancePose(dt, dir);
    jumpCooldown = Math.max(0, jumpCooldown - dt);
    if (airborne) {
      leapStep(dt, dir);
      return;
    }
    const insideCrater = !!(combat && arenaCraters.length && arenaCraterDepth(support.x, support.z));
    if ((insideCrater || onCrater) && !world.onRoof) {
      const y = world.floorAt(support.x, support.z, support.y, 1.6, 1.6);
      if (Number.isFinite(y)) support.y = y;
    }
    onCrater = insideCrater;
    const moveSpeed = dir.length(),
      sprint = moveSpeed > BRISK + 0.01;
    if (moveSpeed > 0 && portrait) togglePortrait(false);
    const ux = moveSpeed ? (dir.y * s - dir.x * c) / moveSpeed : 0;
    const uz = moveSpeed ? (dir.y * c + dir.x * s) / moveSpeed : 0;
    let slope = 0;
    if (moveSpeed > 0.02) {
      const a = world.floorAt(support.x + ux * 0.31, support.z + uz * 0.31, support.y, 0.52, 0.52);
      const b = world.floorAt(support.x - ux * 0.31, support.z - uz * 0.31, support.y, 0.52, 0.52);
      if (Number.isFinite(a + b)) slope = clamp((a - b) / 0.62, -1, 1);
    }
    // Project propulsion onto the terrain. Steep descents also shorten
    // the stride, while a gentle descent needs less work than an ascent.
    const grade = smoothstep(Math.abs(slope), 0.125, 0.31);
    const gradeScale = (1 - 0.34 * grade - 0.12 * Math.max(0, slope)) / Math.sqrt(1 + slope * slope);
    const allOut = !combat && sprint && !world.onRoof;
    let launch = 0;
    if (combat) {
      const target = moveSpeed * gradeScale * (1 - .045 * wet);
      const tilt = combatStep(velocity, ux, uz, target, 1 - .125 * wet, dt);
      lean = lerp(lean, tilt, 1 - Math.exp(-dt * 15));
    } else {
      let requested = moveSpeed;
      if (allOut) {
        if (sprintClock < 0) sprintClock = sprintStart(speed);
        const reference = targetSpeed(sprintClock, dt);
        sprintClock += dt;
        // A compressing stance responds on the first frame of the start.
        launch =
          smoothstep(sprintClock, 0, reaction) *
          (1 - smoothstep(sprintClock, reaction, 0.83));
        const throttle = clamp((moveSpeed - BRISK) / (RUN - BRISK), 0, 1);
        const steep = smoothstep(Math.abs(slope), 0.015, 0.23);
        requested = Math.min(reference, lerp(BRISK, 12.36, throttle), lerp(12.36, RUN, steep));
      } else sprintClock = -1;
      let target = requested * (1 - (allOut ? 0.27 : 0.104) * wet) * gradeScale;
      if (moveSpeed > 0.01) pushTime = Math.min(0.24, pushTime + dt);
      else pushTime = 0;
      const load = 0.54 + 0.46 * smoothstep(pushTime, 0, 0.145);
      const traction = (1 - 0.36 * wet) / Math.sqrt(1 + 0.43 * slope * slope);
      const drive =
        (allOut
          ? 10.3 - 7.62 * smoothstep(speed, 2.3, 11.8)
          : (sprint ? 5.13 - 1.75 * clamp(speed / RUN, 0, 1) ** 2 : 6.42) * load) *
        traction *
        (1 - 0.23 * slope);
      const brake =
        9.81 * (0.72 + 0.21 * smoothstep(speed, 3.5, 10) - 0.31 * wet) * (1 + 0.24 * slope);
      const lateral = 9.81 * 0.62 * traction;
      if (allOut && speed > 0.2) {
        const alignment = (ux * velocity.x + uz * velocity.z) / speed;
        // Lose the straight-line advantage when making a sharp cut.
        target *= 0.37 + 0.63 * smoothstep(alignment, 0.73, 0.996);
      }
      // Scan inside the current braking distance. Near stairs shorten the
      // stride before the leading shoe meets a riser. At walls leave only
      // the last centimetres to the capsule solver.
      if (allOut && target > 1.5 && (
        world.nearby(position.x, position.z) || Number.isFinite(jettyFloor(position.x, position.z))
      )) {
        const horizon = Math.min(14, 0.93 + (speed + 0.55) ** 2 / (2 * brake));
        const clear = world.clearance(
          origin.set(position.x, position.y + 1.05, position.z),
          probe.set(ux, 0, uz),
          horizon,
        );
        if (clear < horizon - 0.0001)
          target = Math.min(target, Math.sqrt(0.41 ** 2 + 2 * brake * Math.max(0, clear - 0.365)));
        let last = support.y;
        for (let ahead = 0.32; ahead < horizon; ahead += 0.32) {
          const y = world.floorAt(support.x + ux * ahead, support.z + uz * ahead, last, 0.58, 0.58);
          if (!Number.isFinite(y) || Math.abs(y - last) > 0.09) {
            const cap = Number.isFinite(y) ? 1.94 : 0.46;
            target = Math.min(target, Math.sqrt(cap ** 2 + 2 * brake * Math.max(0, ahead - 0.67)));
            break;
          }
          last = y;
        }
      }
      if (world.onRoof && target > 0) target = world.roofSpeedLimit(support, ux, uz, target, brake);
      // Resolve forces in the momentum frame, not in camera space. A sharp
      // turn spends part of the available shoe/ground friction on
      // side force, bounding centripetal acceleration and preserving inertia.
      const fx = speed > 0.001 ? velocity.x / speed : ux,
        fz = speed > 0.001 ? velocity.z / speed : uz;
      const along = target * (ux * fx + uz * fz),
        across = target * (uz * fx - ux * fz);
      const demand = along - speed;
      const forwardLimit = demand < 0 ? brake : drive;
      const longitudinal = clamp(demand / dt, -brake, drive);
      const sideForce = clamp(across / dt, -lateral, lateral);
      const scale = 1 / Math.max(1, hypot(longitudinal / forwardLimit, sideForce / lateral));
      const delta = dt * scale;
      velocity.x += (fx * longitudinal - fz * sideForce) * delta;
      velocity.z += (fz * longitudinal + fx * sideForce) * delta;
      if (hypot(velocity.x, velocity.z) < 0.0001) velocity.x = velocity.z = 0;
      lean = lerp(
        lean,
        clamp((-sideForce * scale) / 9.81, -0.23, 0.23) * smoothstep(speed, 1, 3),
        1 - Math.exp(-dt * 8),
      );
    }
    if (velocity.x || velocity.z) {
      const x = support.x,
        z = support.z;
      if (combat) confineStep(support, velocity, dt, radius);
      world.move(support, velocity.x * dt, velocity.z * dt);
      velocity.x = (support.x - x) / dt;
      velocity.z = (support.z - z) / dt;
      position.x = support.x;
      position.z = support.z;
    }
    // Standing footwork uses the same obstacle and ground tests as walking.
    // Deliberate movement, low stances and roof edges retain their own driver.
    if (previousThrust >= 0 && !moveSpeed && !velocity.x && !velocity.z &&
        !pose.low && !pose.prone && !world.onRoof && !combatHover) {
      thrustTravel(previousThrust, pose.phase < 0 ? 1 : pose.phase, thrustHeading, thrustDelta);
      if (combat) confineStep(support, thrustDelta, 1, radius);
      world.move(support, thrustDelta.x, thrustDelta.z);
      position.x = support.x;
      position.z = support.z;
    }
    if (pose.low && !world.onRoof && world.nearby(support.x, support.z)) brace(dt);
    if (world.onRoof) {
      // Continuous slopes provide a support force even moving downhill.
      position.y = support.y;
      velocity.y = 0;
    } else if (support.y < position.y) {
      velocity.y -= 9.81 * dt;
      position.y += velocity.y * dt;
    }
    if (position.y <= support.y) {
      position.y = support.y;
      velocity.y = 0;
    }
    speed = hypot(velocity.x, velocity.z);
    if (allOut && speed < 0.02 && sprintClock > reaction + 0.11) sprintClock = Math.max(0.94, sprintClock);
    launchAmount = lerp(launchAmount, combat ? 0 : launch, 1 - Math.exp(-dt * 19));
    running = (sprint && speed > 0.04) || (running && speed > BRISK + 0.06);
    runFraming = lerp(runFraming, combat ? 0 : smoothstep(speed, BRISK * 0.94, RUN), 1 - Math.exp(-dt * 5.9));
    if (!pose.locked && speed > 0.11) {
      const change = atan2(velocity.x, velocity.z) - heading;
      heading += atan2(sin(change), cos(change)) * (1 - Math.exp(-dt * 16));
    }
    visual.x = position.x;
    visual.z = position.z;
    visual.y = lerp(visual.y, position.y, 1 - Math.exp(-dt * 26));
    eyeY = lerp(eyeY, visual.y, 1 - Math.exp(-dt * 11));
    climate.windAt(position.x, position.y + 1.39, position.z, wind);
    pose.forward = pose.locked && speed > 0.02 ? (velocity.x * s + velocity.z * c) / speed : 1;
    pose.side = pose.locked && speed > 0.02 ? (velocity.x * c - velocity.z * s) / speed : 0;
    const facing = pose.form === erlangSpear && pose.phase >= 0 && !pose.firstPerson ? thrustHeading : heading;
    visitor.animate(dt, visual, facing, speed, wind, false, running, lean, launchAmount, pose);
  }
  function fitPortraitRange() {
    const frame = visitor.appearance.portrait;
    if (!frame) return camera.aspect<.72?clamp(.54/camera.aspect,1.13,1.24):.9;
    const slope = Math.tan(20 * PI / 180);
    return 1.10 * Math.max(frame.halfHeight / slope + frame.radius,
      frame.radius / Math.sin(Math.atan(slope * camera.aspect)));
  }
  function portraitDistance() {
    const frame = visitor.appearance.portrait;
    const height = frame?.height ?? (camera.aspect < .72 ? 1.59 : 1.55) - Math.max(0, portraitRange - 1) * .24;
    const center = frame?.center ?? 0;
    pivot.set(visual.x + center*sin(heading), visual.y + marineLift + height, visual.z + center*cos(heading));
    const h = cos(portraitPitch);
    direction.set(sin(portraitYaw) * h, sin(portraitPitch), cos(portraitYaw) * h);
    return Math.max(0.09, world.clearance(pivot, direction, portraitRange + 0.09) - 0.09);
  }
  function inspect() {
    const d = portraitDistance();
    camera.position.copy(pivot).addScaledVector(direction, d);
    camera.lookAt(pivot);
    visitor.mesh.visible = d > 0.23;
    weaponSocket.visible = false;
    camera.fov = clamp(40 * Math.min(1.4, portraitRange / d), 40, 56);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function follow(dt, reset = false) {
    clearTerrain(visual,heading,reset ? 0 : dt);
    if (portrait) {
      inspect();
      return;
    }
    const c = cos(yaw),
      s = sin(yaw),
      h = cos(pitch);
    direction.set(-s * h, sin(pitch), -c * h);
    side.set(-c, 0, s);
    const aim = smoothstep(pose.aim, 0, 1);
    const scope = pose.kind === 'sniper' ? aim : 0;
    if (pose.firstPerson) {
      camera.position.set(position.x,eyeY+pose.eye,position.z);
      camera.lookAt(probe.copy(camera.position).sub(direction));
      visitor.mesh.visible=weaponSocket.visible=scope<.5&&pose.kind!=='none';
      updateLens(dt,scope,aim);
      return;
    }
    // As the sight lifts, shorten the boom before the lens sweeps into the
    // ground. The target rises too, retaining the same pitch and centre ray.
    const sky = smoothstep(-pitch, 0.13, 1.26);
    // A melee sight still needs to show the boots during the low and aerial beats.
    const spear = pose.form === erlangSpear && !combatHover;
    const shoulderHeight = 1.41 - 0.365 * pose.low - 0.615 * pose.prone -
      (spear ? .26 * aim * (1 - pose.low) : 0);
    const frame = visitor.appearance.portrait;
    const eyeHeight = frame ? lerp(frame.height + marineLift + .24, shoulderHeight, aim) : shoulderHeight;
    const raised = sky * (0.54 + 0.09 * pose.low + 0.3 * pose.prone) * (1 - scope);
    pivot.set(position.x, eyeY + (eyeHeight + raised) * combatSize, position.z);
    const phone = clamp(camera.aspect * 1.53, 0.6, 1);
    // At high elevations elbows can move between the lens and the centre
    // of the sight. Keep space around the reticle, including on a phone.
    const raisedArms = smoothstep(-pitch, 0.105, 0.56);
    const steep = smoothstep(Math.abs(pitch), 0.94, 1.51);
    const narrow = 1 - smoothstep(camera.aspect, 0.48, 0.8);
    const shoulder =
      (0.42 + 0.04 * raisedArms + 0.105 * steep) * lerp(phone, 1, Math.max(raisedArms, steep)) +
      narrow * (0.016 * pose.prone * (1 - sky) - 0.063 * sky);
    // Keep the lane in front of a weapon clear during strafing. Lifting the
    // sight narrows the same shoulder view instead of crossing the avatar.
    const carried = combat && (pose.kind === 'rifle' || pose.kind === 'sniper' || pose.kind === 'bow');
    const wantOffset = carried ? (viewLocked ? shoulder : 0.83 * phone) : 0;
    carryOffset = reset || !combat ? wantOffset : lerp(carryOffset, wantOffset, 1 - Math.exp(-dt * 15));
    let offset = shoulder * (aim - scope) + Math.max(carryOffset, 0.485 * raisedArms) * (1 - aim);
    if (offset > 0) {
      offset = Math.max(0, world.clearance(pivot, side, offset + 0.135) - 0.135);
      pivot.addScaledVector(side, offset);
    }
    const turning = lastYaw !== yaw || lastPitch !== pitch || lastRange !== range;
    // Ease the following distance with actual speed, independently of yaw.
    // Keep fixed perspective so accelerating cannot pump the background.
    const marine = marineForms[animal];
    const followRange = marine ? Math.max(range, marineRange(marine,camera.aspect) * Math.max(.78,range/4.32)) : range;
    const nominal = combatSize * lerp(
      followRange * (1 - 0.135 * pose.low) + Math.min(0.21, range * 0.045) * runFraming,
      scope ? 0.21 : Math.min(range, spear ? 4.12 : 2.05),
      aim,
    );
    const lensFloor = 0.19 + (0.52 - 0.12 * pose.low - 0.2 * pose.prone) * sky;
    const distance = Math.min(
      nominal,
      Math.max(0.1, ((eyeHeight + raised) * combatSize - lensFloor) / Math.max(0.001, -direction.y)),
    );
    // Look a little to both sides of the camera boom before it reaches a
    // column. Keep the centre and lens-edge rays as hard collision limits.
    if (
      reset ||
      turning ||
      Math.abs(distance - lastDistance) > 1e-5 ||
      lastPivot.distanceToSquared(pivot) > 1e-7
    ) {
      let available = world.clearance(pivot, direction, distance + 0.153);
      for (const offset of [-0.095, 0.095]) {
        origin.copy(pivot).addScaledVector(side, offset);
        available = Math.min(available, world.clearance(origin, direction, available));
      }
      hardLimit = clamp(available - 0.153, 0.075, distance);
      if (world.onRoof) available = world.roofFraming(pivot, direction, available);
      for (let i = 1; world.nearby(pivot.x, pivot.z) && i <= 8; i++) {
        const penalty = 0.49 * i;
        if (available <= penalty + 0.15) break;
        for (const sign of [-1, 1]) {
          const angle = yaw + sign * i * 0.08726646;
          probe.set(-sin(angle) * h, direction.y, -cos(angle) * h);
          origin.set(pivot.x - sign * 0.095 * cos(angle), pivot.y, pivot.z + sign * 0.095 * sin(angle));
          const distance = world.clearance(origin, probe, available - penalty);
          available = Math.min(available, distance + penalty);
        }
      }
      lastPivot.copy(pivot);
      lastYaw = yaw;
      lastPitch = pitch;
      lastRange = range;
      lastDistance = distance;
      boomLimit = clamp(available - 0.153, 0.075, distance);
    }
    // A wall may push the camera between the flukes. Find a clear elevated
    // view while preserving the horizontal bearing used for movement.
    if (marine && !aim && boomLimit < marine.length * .7) {
      const lift = Math.max(.68, pitch);
      probe.set(-s*cos(lift),sin(lift),-c*cos(lift));
      const clear = world.clearance(pivot, probe, nominal+.16)-.16;
      if (clear > boomLimit) {
        direction.copy(probe);
        hardLimit = boomLimit = Math.min(nominal,clear);
        lastYaw = undefined;
      }
    }
    const desired = boomLimit;
    // A side probe may briefly see a column while running parallel to it.
    // Ease those anticipatory adjustments; never ease through an actual hit.
    const sightTransition = aim !== lastAim;
    lastAim = aim;
    const rate = sightTransition ? 23 : desired < safeRange ? (world.onRoof ? 6.9 : 10.2) : 7.5;
    const travel = dt * (sightTransition ? 24 : 3.65);
    safeRange =
      reset || (marine && !aim && safeRange < marine.length*.65) || (turning && safeRange > desired)
        ? desired
        : Math.min(
            hardLimit,
            safeRange + clamp((desired - safeRange) * (1 - Math.exp(-dt * rate)), -travel, travel),
          );
    camera.position.copy(pivot).addScaledVector(direction, safeRange);
    if (offset && !viewLocked) {
      const convergence = aim / (safeRange + 30) + (carried ? (1 - aim) / (safeRange + 22.9) : 0);
      pivot.addScaledVector(side, -offset * safeRange * (1 - sky) * convergence);
    }
    camera.lookAt(pivot);
    // A small hysteresis prevents flickering when squeezed against a wall.
    visitor.mesh.visible = scope < 0.5 && safeRange > (visitor.mesh.visible ? 0.665 : 0.81);
    weaponSocket.visible = visitor.mesh.visible && pose.kind !== 'none' && (!animal || aiming);
    updateLens(dt,scope,aim);
  }
  function updateLens(dt,scope,aim) {
    if (!scope || Math.abs(scopeFov - scopeLens) < 0.001) scopeLens = scopeFov;
    else scopeLens = lerp(scopeLens, scopeFov, 1 - Math.exp(-dt * 19));
    const fov = lerp(62, scope ? scopeLens : 38, aim);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }
  const waterOrbit = {
    get yaw() { return portraitYaw + PI; },
    get pitch() { return portraitPitch; },
    get range() { return portraitRange; },
  };
  function update(dt) {
    if (!active || flying) return;
    advance(dt, step);
    follow(dt);
  }
  return {
    weaponSocket,
    selectAvatar,
    transform,
    characterCast: on => visitor?.appearance.cast(on),
    stormGlow: power => visitor?.appearance.stormGlow(power),
    get skillModel() { return visitor?.group; },
    get avatar() { return avatar; },
    get unaidedFlight() { return !!characters[avatar].unaidedFlight; },
    get animal() { return animal; },
    get marine() { return marineForms[animal]; },
    get marineLift() { return marineLift; },
    get attackPhase() { return pose.form ? pose.phase : -1; },
    get attackForm() { return pose.form; },
    castPalm:id=>visitor?.castPalm(id),
    clearInput:ui.clear,
    struck(pos, v, t, landed, height, tilt=0, bank=0) {
      if(t===0){ui.clear();togglePortrait(false);resetPose();airborne=false;running=false}
      position.copy(pos);visual.copy(pos);velocity.copy(v);
      speed=0;visitor.mesh.visible=true;weaponSocket.visible=false;
      visitor.struck(position,heading,t,landed,height);
      visitor.group.rotation.x=tilt;
      visitor.group.rotation.z=bank;
    },
    rememberView,
    setCombatView,
    setCombatGiant,
    get firstPerson(){return pose.firstPerson},
    setCombat(on) {
      if (combat === on) return;
      if (!on) {
        setCombatGiant(1, false);
        setCombatView(false);
      }
      combat = on;
      sprintClock = -1;
      pushTime = launchAmount = 0;
      if (!flying && !airborne) ui.clear();
    },
    equip,
    setAim,
    setScopeFov,
    get scopeFov() {
      return scopeFov;
    },
    strike,
    clearStrike,
    setStance,
    faceView,
    setViewLock,
    aimDirection: (out = vec3()) => camera.getWorldDirection(out),
    clearance: (origin, direction, maxDistance, rideCamera = false) =>
      world?.clearance(origin, direction, maxDistance, rideCamera) ?? maxDistance,
    get stance() {
      return stance;
    },
    get viewLocked() {
      return viewLocked;
    },
    get viewYaw() {
      return yaw;
    },
    get viewPitch() {
      return pitch;
    },
    get aiming() {
      return aiming;
    },
    get draw() {
      return pose.draw;
    },
    setActive,
    setFlight,
    flyPose,
    waterInput: ui.directionNow,
    setHelm: ui.setHelm,
    get waterOrbit() { return portrait && marineForms[animal] ? waterOrbit : null; },
    waterPose(dt,pos,angle,speed,swimming,slope=0,submerged=false) {
      support.copy(pos);position.copy(pos);visual.copy(pos);eyeY=pos.y;
      airborne=false;velocity.set(sin(angle)*speed,0,cos(angle)*speed);
      heading=angle;visitor.mesh.visible=true;
      if(swimming){
        weaponSocket.visible=false;
        visitor.swim(dt,position,heading,speed,wind,slope,submerged);
      }else visitor.animate(dt,position,heading,0,wind,true,false,0,0,pose);
    },
    flightStick: ui.flightStick,
    get flying() {
      return flying;
    },
    turn,
    turnBy,
    zoom,
    update,
    teleport,
    dropAt,
    landingAt,
    supportAt,
    togglePortrait,
    get portrait() {
      return portrait;
    },
    get humanStatus() { return visitor?.appearance.humanStatus; },
    get running() {
      return running;
    },
    get onRoof() {
      return !!world?.onRoof && !flying && !airborne;
    },
    jump: () => jump(),
    vault: (power = 12.8) => jump(power),
    get airborne() {
      return airborne;
    },
    get stepCount() {
      return visitor?.stepCount ?? 0;
    },
    get heading() {
      return heading;
    },
    reset: () => teleport('court'),
    position,
    velocity,
    radius,
    height,
    get location() {
      return location;
    },
    get active() {
      return active;
    },
  };
}
