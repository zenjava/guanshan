import * as T from 'three';
import { createStepper } from '../../../engine/core/fixed-step.js';
import { climate } from '../../../world/weather/application/weather.js';
import { isBrook } from '../../../world/terrain/application/valley.js';
import { createWalkerWorld, withRoofSupport, radius, height } from './walker-world.js';
import { createVisitor } from '../rendering/walker-visitor.js';
import { combatSpeed, combatStep } from '../../arena/domain/arena-motion.js';
import { arenaSensitivity } from '../../arena/input/arena-sensitivity.js';
import { confineStep } from '../../arena/application/arena-field.js';
import { reaction, targetSpeed, sprintStart } from '../domain/walker-sprint.js';

const { sin, cos, atan2, hypot, PI } = Math;
const { clamp, lerp } = T.MathUtils;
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
const keysAllowed = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
  'Space',
  'KeyK',
  'KeyC',
  'KeyZ',
]);
function controls(teleport, togglePortrait, halt, jump, toggleStance, onSprint) {
  const panel = document.createElement('div');
  panel.id = 'walker-controls';
  panel.hidden = true;
  panel.innerHTML = `
 <style>
 #walker-controls{position:absolute;left:var(--gap);bottom:max(5vh,32px);display:grid;gap:14px;justify-items:center;pointer-events:auto}
 #walker-places{display:flex;align-items:center;gap:5px;border-radius:23px;padding:0 12px;height:35px;position:relative}
 #walker-places>svg{width:15px;height:15px;flex:none}
 #walker-places>select{cursor:pointer;font:inherit;font-size:13px;appearance:none;-webkit-appearance:none;border:0;outline:none;color:inherit;background:none;padding:0 19px 0 22px;margin:0 -19px 0 -22px;height:100%;width:108px;position:relative;text-align:center;text-align-last:center;pointer-events:auto;z-index:1}
 #walker-places:focus-within,#walker-stick:focus-visible{outline:2px solid #ffe6af;outline-offset:2px}
 #walker-places>select option{color:#241508;background:#fff8e9}
 #walker-stick{display:grid;place-items:center;position:relative;width:106px;height:106px;padding:0;border-radius:50%;touch-action:none;cursor:grab;background:rgba(20,34,35,.37);pointer-events:auto;border:1px solid #fff9;-webkit-tap-highlight-color:transparent}
 #walker-stick:active{cursor:grabbing}
 #walker-stick svg{position:absolute;inset:5%;width:90%;height:90%;stroke-width:1.8;opacity:.85}
 #walker-stick span{position:absolute;left:31%;top:31%;width:38%;height:38%;border:1px solid #fffe;border-radius:50%;background:#fff6dfdc;box-shadow:0 2px 8px #0004;pointer-events:none}
 #walker-stick[data-running=true] span{background:#f6ce84}
 #walker-jump{position:absolute;bottom:61px;left:calc(100% + 9px);width:51px;height:51px;padding:4px 0;gap:1px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.05;font-size:11px;letter-spacing:.06em;touch-action:manipulation}
 #walker-jump svg{width:20px;height:20px}
 #walker-jump:active{transform:scale(.94);color:#f6ce84}
 @media(max-width:760px),(max-height:515px){#walker-jump{width:45px;height:45px;left:calc(100% + 1px);bottom:0}}
 #walker-portrait{height:35px;border-radius:23px;padding:0 15px;gap:7px;font-size:13px;letter-spacing:.06em;justify-self:stretch;justify-content:center}
 #walker-portrait svg{width:16px;height:16px}
 #walker-portrait[aria-pressed=true]{background:#fff9e9;color:#4e2d1b}
 @media(max-width:760px),(max-height:515px){#walker-portrait{height:30px;padding:0 8px;font-size:12px}}
 @media(max-width:1050px),(max-height:700px){#walker-controls{bottom:max(137px,env(safe-area-inset-bottom));gap:10px}}
 @media(max-width:760px){#walker-controls{left:16px}#walker-stick{width:94px;height:94px}#walker-places{height:32px;padding:0 8px}#walker-places select{font-size:12px;width:99px}}
 @media(max-height:515px){#walker-controls{bottom:73px;gap:7px;left:max(12px,env(safe-area-inset-left))}#walker-stick{width:76px;height:76px}#walker-places{height:29px}}
 </style>
 <button type="button" id="walker-jump" class="glass" title="跳跃 (K)" aria-keyshortcuts="K">
 <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 10 6-6 6 6M12 4v13M5 20h14"/></svg><span>跳跃</span>
 </button>
 <button type="button" id="walker-portrait" class="glass" aria-pressed="false" title="近看人物 · 拖动环视 · 移动返回">
 <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2M4 7V3h4m8 0h4v4"/></svg>
 <span>近看人物</span>
 </button>
 <label id="walker-places" class="glass">
 <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/></svg>
 <select id="walker-place" aria-label="切换行走起点" title="切换行走起点"><option value="custom" hidden disabled>地图落点</option>${Object.entries(
   places,
 )
   .map(([key, [name]]) => '<option value="' + key + '">' + name + '</option>')
   .join('')}</select>
 <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></label>
 <button id="walker-stick" class="glass" type="button" aria-label="拖动摇杆行走，推到边缘快跑" title="拖动行走 · 推到边缘快跑">
 <svg viewBox="0 0 100 100" aria-hidden="true"><path d="m44 10 6-6 6 6M44 90l6 6 6-6M10 44l-6 6 6 6m80-12 6 6-6 6"/></svg><span></span>
 </button>`;
  document.querySelector('main').append(panel);
  const stick = panel.querySelector('#walker-stick'),
    knob = stick.querySelector('span'),
    jumpButton = panel.querySelector('#walker-jump'),
    portrait = panel.querySelector('#walker-portrait'),
    selector = panel.querySelector('select');
  portrait.onclick = () => togglePortrait();
  jumpButton.onclick = () => {
    if (!restricted()) jump();
  };
  const buttons = new Set();
  const axis = new T.Vector2();
  let drag = null,
    flying = false;
  const restricted = () =>
    !!document.querySelector(
      'dialog[open],#light:not([hidden]),#climate:not([hidden]),#jump-map:not([hidden]),#gear-pouch:not([hidden]),body.round-menu,body.jumping,main[inert]',
    );
  function blocked(e) {
    if (restricted()) {
      clear();
      return true;
    }
    return (
      panel.hidden ||
      e.target?.closest?.('input,textarea,select,[contenteditable=true]') ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey
    );
  }
  function release() {
    drag = null;
    axis.set(0, 0);
    knob.style.transform = '';
    stick.dataset.running = 'false';
  }
  function clear() {
    buttons.clear();
    release();
    halt();
  }
  function adjust(e) {
    if (drag !== e.pointerId) return;
    const b = stick.getBoundingClientRect();
    axis
      .set(e.clientX - b.left - b.width * 0.5, e.clientY - b.top - b.height * 0.5)
      .divideScalar(b.width * 0.455)
      .clampLength(0, 1);
    const scale = b.width * 0.315;
    knob.style.transform = 'translate(' + axis.x * scale + 'px,' + axis.y * scale + 'px)';
    stick.dataset.running = String(axis.length() > 0.89);
  }
  stick.onpointerdown = (e) => {
    if (drag !== null || restricted()) return;
    e.preventDefault();
    stick.setPointerCapture(e.pointerId);
    drag = e.pointerId;
    adjust(e);
  };
  stick.onpointermove = adjust;
  stick.onpointerup =
    stick.onpointercancel =
    stick.onlostpointercapture =
      (e) => {
        if (drag === e.pointerId) release();
      };
  selector.onchange = () => {
    teleport(selector.value);
    selector.blur();
  };
  window.addEventListener(
    'keydown',
    (e) => {
      if (flying || !keysAllowed.has(e.code) || blocked(e)) return;
      if(e.code.startsWith('Shift')&&document.querySelector('#gear-scope:not([hidden])'))return;
      if (!e.code.startsWith('Shift')) e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat && !buttons.has(e.code)) return;
      if (!buttons.has(e.code) && !e.repeat) {
        if (e.code === 'Space') onSprint();
        if (e.code === 'KeyK') jump();
        if (e.code === 'KeyC') toggleStance('crouch');
        if (e.code === 'KeyZ') toggleStance('prone');
      }
      buttons.add(e.code);
    },
    true,
  );
  window.addEventListener(
    'keyup',
    (e) => {
      const wasHeld = buttons.delete(e.code);
      if (wasHeld && e.code === 'Space') {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', clear);
  document.addEventListener('focusin', () => {
    if (restricted()) clear();
  });
  const pressed = (a, b) => Number(buttons.has(a) || buttons.has(b));
  const direction = new T.Vector2();
  function directionNow() {
    if ((buttons.size || drag !== null) && restricted()) clear();
    const right = pressed('KeyD', 'ArrowRight'),
      left = pressed('KeyA', 'ArrowLeft');
    const forward = pressed('KeyW', 'ArrowUp'),
      back = pressed('KeyS', 'ArrowDown');
    direction.set(right - left, forward - back);
    const pace = buttons.has('Space') ? RUN : pressed('ShiftLeft', 'ShiftRight') ? BRISK : WALK;
    if (direction.lengthSq() > 0) return direction.normalize().multiplyScalar(pace);
    const d = axis.length();
    // Space on its own is a forward sprint. Opposite movement keys cancel
    // rather than falling through to the automatic forward direction.
    if (d < 0.087) {
      if (buttons.has('Space') && !right && !left && !forward && !back) direction.y = RUN;
      return direction;
    }
    const speed = d <= 0.89 ? pace * clamp((d - 0.087) / 0.57, 0, 1) : lerp(pace, RUN, (d - 0.89) / 0.11);
    return direction.set(axis.x, -axis.y).multiplyScalar(speed / d);
  }
  function showPortrait(on) {
    portrait.setAttribute('aria-pressed', String(on));
    portrait.querySelector('span').textContent = on ? '返回行走' : '近看人物';
  }
  function setFlight(on) {
    flying = on;
    clear();
    portrait.hidden = on;
    jumpButton.hidden = on;
    panel.querySelector('#walker-places').hidden = on;
  }
  function flightStick() {
    if (!flying || axis.length() < 0.087 || restricted()) return { x: 0, y: 0 };
    return { x: axis.x, y: -axis.y };
  }
  return {
    panel,
    selector,
    clear,
    directionNow,
    showPortrait,
    setFlight,
    flightStick,
    sprintHeld: () => buttons.has('Space'),
  };
}
export function createWalker({ scene, camera, canvas, ground, isBlocked, roofAt }) {
  const position = new T.Vector3(),
    velocity = new T.Vector3(),
    support = new T.Vector3();
  const direction = new T.Vector3(),
    origin = new T.Vector3(),
    side = new T.Vector3(),
    pivot = new T.Vector3(),
    probe = new T.Vector3(),
    lastPivot = new T.Vector3();
  let lastYaw,
    lastPitch,
    lastRange,
    lastDistance,
    lastAim = 0,
    boomLimit,
    hardLimit,
    carryOffset = 0,
    runFraming = 0;
  const visual = new T.Vector3(),
    wind = { x: 0, z: 0 };
  const weaponSocket = new T.Group();
  weaponSocket.name = 'Visitor grip';
  weaponSocket.visible = false;
  let combat = false,bodyGeometry,armGeometry;
  const ui = controls(teleport, togglePortrait, halt, jump,
    (s) => setStance(stance === s ? 'stand' : s),
    () => { if(combat) aiming = false; },
  );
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
  const posture = { stand: 0, crouch: 1, prone: 2 };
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
    if (!Object.hasOwn(posture, s) || flying || airborne) return false;
    if (portrait) togglePortrait(false);
    stance = s;
    return true;
  }
  function equip(kind, form = null) {
    if (!['none', 'knife', 'bow', 'rifle', 'sniper'].includes(kind)) return false;
    if (pose.kind === kind && pose.form === form) return true;
    setAim(false);
    pose.kind = kind;
    pose.form = form;
    pose.phase = -1;
    pose.aim = pose.draw = pose.kick = pose.swing = 0;
    strikeTime = 1;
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
  function strike() {
    if (pose.kind === 'none' || !active || flying || portrait) return false;
    strikeTime = 0;
    if (pose.form) pose.phase = 0;
    return true;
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
  function setCombatView(first){
    if(!visitor||pose.firstPerson===first||(!combat&&first))return;
    const mesh=visitor.mesh;
    if(first&&!armGeometry){
      // Keep the real hands, sleeves and IK-driven weapon. Reuse the
      // skinned attributes, filtering the index so the head cannot cover
      // the camera when crouching, sprinting or looking straight down.
      bodyGeometry=mesh.geometry;
      armGeometry=new T.BufferGeometry();
      for(const [name,attr] of Object.entries(bodyGeometry.attributes))armGeometry.setAttribute(name,attr);
      const isArm=mesh.skeleton.bones.map(b=>/^(Upper arm|Elbow|Wrist|Knuckles|Fingertips) /.test(b.name));
      const {skinIndex}=bodyGeometry.attributes,src=bodyGeometry.index.array,indices=[];
      for(const g of bodyGeometry.groups){
        const start=indices.length;
        for(let j=g.start;j<g.start+g.count;j+=3){
          if(isArm[skinIndex.getX(src[j])])indices.push(src[j],src[j+1],src[j+2]);
        }
        if(start<indices.length)armGeometry.addGroup(start,indices.length-start,g.materialIndex);
      }
      armGeometry.setIndex(indices);
    }
    mesh.geometry=first?armGeometry:bodyGeometry;
    pose.firstPerson=first;
    lastYaw=undefined;
    if(first)heading=yaw;
    follow(0,true);
  }
  function resetPose() {
    stance = 'stand';
    aiming = false;
    strikeTime = 1;
    pose.phase = -1;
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
    const delta = dt * (stand ? 8.2 : combat ? 5.35 : 3.05);
    level += clamp(posture[stance] - level, -delta, delta);
    pose.low = T.MathUtils.smoothstep(level, 0, 1);
    pose.prone = T.MathUtils.smoothstep(level, 1, 2);
    const advance = (v, target, rate) => v + clamp(target - v, -dt * rate, dt * rate);
    pose.aim = advance(pose.aim, Number(aiming), combat && pose.kind !== 'sniper' ? 8.5 : 4.8);
    strikeTime = Math.min(1, strikeTime + dt);
    pose.kick = Math.sin(Math.PI * Math.min(1, strikeTime / 0.21)) * Math.exp(-9 * strikeTime);
    pose.swing = Math.sin(Math.PI * T.MathUtils.smoothstep(strikeTime, 0, 0.43));
    if (pose.form) {
      pose.phase = strikeTime < pose.form.seconds ? strikeTime / pose.form.seconds : -1;
      pose.swing = Math.sin(Math.PI * Math.max(0, pose.phase));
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
      T.MathUtils.smoothstep(-pitch, 0.14, 1.26) *
      (pose.locked ? 1 : T.MathUtils.smoothstep(cos(yaw - heading), 0.32, 0.98));
    if (combat) {
      combatSpeed(dir, pose, WALK, BRISK, RUN);
      return;
    }
    if (pose.low || pose.aim) {
      // Full joystick travel remains usable for crawling and sighted movement.
      // Keep the full joystick range available until the player requests a sprint.
      if (!stand)
        dir
          .clampLength(0, WALK)
          .multiplyScalar((1 - 0.42 * pose.low - 0.31 * pose.prone) * (1 - 0.33 * pose.aim));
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
    ui.showPortrait(next);
    if (!next) return;
    ui.clear();
    resetPose();
    portraitYaw = heading;
    portraitPitch = 0.046;
    portraitRange = 0.9;
    // A visitor can stop with their nose to a door. Open on the nearest
    // unblocked front or side angle in that case, never behind the wall.
    for (let i = 0; i <= 12; i++) {
      const sign = i % 2 ? -1 : 1;
      portraitYaw = heading + (sign * Math.ceil(i / 2) * PI) / 6;
      if (portraitDistance() > 0.46) break;
    }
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
    ui.selector.value = key;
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
    visitor.animate(0, position, heading, 0, wind, true, false, 0, 0, pose);
    if (key === 'custom') visitor.land();
    if (active) follow(0, true);
    return true;
  }
  function setActive(on) {
    if (!on && flying) setFlight(false);
    if (active === on) return;
    active = on;
    ui.panel.hidden = !on;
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
    ui.panel.hidden = !active && !on;
    visitor.group.visible = active || on;
    visitor.mesh.visible = true;
    if (!on) {
      visitor.animate(0, position, heading, 0, wind, true, false, 0, 0, pose);
      advance = createStepper(60, 12);
    }
  }
  function flyPose(dt, pos, angle, roll = 0, climb = 0, metres = 0) {
    if (!flying) setFlight(true);
    position.copy(pos);
    visual.copy(pos);
    support.copy(pos);
    eyeY = pos.y;
    heading = yaw = angle;
    speed = metres;
    velocity.set(sin(angle) * cos(climb), sin(climb), cos(angle) * cos(climb)).multiplyScalar(metres);
    climate.windAt(pos.x, pos.y + 1.4, pos.z, wind);
    visitor.fly(dt, position, angle, roll, climb, metres, wind);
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
      portraitRange = clamp(portraitRange * factor, 0.44, 2.9);
      return;
    }
    range = clamp(range * factor, 1.68, 7.25);
  }
  function jump() {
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
    velocity.y = pose.low > 0 ? 0 : 3.48;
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
    if (airtime === 0) velocity.y = 3.48;
    const len = dir.length();
    airtime += dt;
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
  function step(dt) {
    const dir = ui.directionNow(),
      s = sin(yaw),
      c = cos(yaw);
    const wet = climate.wetAt(position.x, position.y + 0.12, position.z);
    advancePose(dt, dir);
    jumpCooldown = Math.max(0, jumpCooldown - dt);
    if (airborne) {
      leapStep(dt, dir);
      return;
    }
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
    const grade = T.MathUtils.smoothstep(Math.abs(slope), 0.125, 0.31);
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
          T.MathUtils.smoothstep(sprintClock, 0, reaction) *
          (1 - T.MathUtils.smoothstep(sprintClock, reaction, 0.83));
        const throttle = clamp((moveSpeed - BRISK) / (RUN - BRISK), 0, 1);
        const steep = T.MathUtils.smoothstep(Math.abs(slope), 0.015, 0.23);
        requested = Math.min(reference, lerp(BRISK, 12.36, throttle), lerp(12.36, RUN, steep));
      } else sprintClock = -1;
      let target = requested * (1 - (allOut ? 0.27 : 0.104) * wet) * gradeScale;
      if (moveSpeed > 0.01) pushTime = Math.min(0.24, pushTime + dt);
      else pushTime = 0;
      const load = 0.54 + 0.46 * T.MathUtils.smoothstep(pushTime, 0, 0.145);
      const traction = (1 - 0.36 * wet) / Math.sqrt(1 + 0.43 * slope * slope);
      const drive =
        (allOut
          ? 10.3 - 7.62 * T.MathUtils.smoothstep(speed, 2.3, 11.8)
          : (sprint ? 5.13 - 1.75 * clamp(speed / RUN, 0, 1) ** 2 : 6.42) * load) *
        traction *
        (1 - 0.23 * slope);
      const brake =
        9.81 * (0.72 + 0.21 * T.MathUtils.smoothstep(speed, 3.5, 10) - 0.31 * wet) * (1 + 0.24 * slope);
      const lateral = 9.81 * 0.62 * traction;
      if (allOut && speed > 0.2) {
        const alignment = (ux * velocity.x + uz * velocity.z) / speed;
        // Lose the straight-line advantage when making a sharp cut.
        target *= 0.37 + 0.63 * T.MathUtils.smoothstep(alignment, 0.73, 0.996);
      }
      // Scan inside the current braking distance. Near stairs shorten the
      // stride before the leading shoe meets a riser. At walls leave only
      // the last centimetres to the capsule solver.
      if (allOut && target > 1.5 && world.nearby(position.x, position.z)) {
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
        clamp((-sideForce * scale) / 9.81, -0.23, 0.23) * T.MathUtils.smoothstep(speed, 1, 3),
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
    runFraming = lerp(runFraming, combat ? 0 : T.MathUtils.smoothstep(speed, BRISK * 0.94, RUN), 1 - Math.exp(-dt * 5.9));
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
    visitor.animate(dt, visual, heading, speed, wind, false, running, lean, launchAmount, pose);
  }
  function portraitDistance() {
    pivot.set(visual.x, visual.y + 1.55 - Math.max(0, portraitRange - 1) * 0.24, visual.z);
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
    if (portrait) {
      inspect();
      return;
    }
    const c = cos(yaw),
      s = sin(yaw),
      h = cos(pitch);
    direction.set(-s * h, sin(pitch), -c * h);
    side.set(-c, 0, s);
    const aim = T.MathUtils.smoothstep(pose.aim, 0, 1);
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
    const sky = T.MathUtils.smoothstep(-pitch, 0.13, 1.26);
    const eyeHeight = 1.41 - 0.365 * pose.low - 0.615 * pose.prone;
    const raised = sky * (0.54 + 0.09 * pose.low + 0.3 * pose.prone) * (1 - scope);
    pivot.set(position.x, eyeY + eyeHeight + raised, position.z);
    const phone = clamp(camera.aspect * 1.53, 0.6, 1);
    // At high elevations elbows can move between the lens and the centre
    // of the sight. Keep space around the reticle, including on a phone.
    const raisedArms = T.MathUtils.smoothstep(-pitch, 0.105, 0.56);
    const steep = T.MathUtils.smoothstep(Math.abs(pitch), 0.94, 1.51);
    const narrow = 1 - T.MathUtils.smoothstep(camera.aspect, 0.48, 0.8);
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
    const nominal = lerp(
      range * (1 - 0.135 * pose.low) + Math.min(0.21, range * 0.045) * runFraming,
      scope ? 0.21 : Math.min(range, 2.05),
      aim,
    );
    const lensFloor = 0.19 + (0.52 - 0.12 * pose.low - 0.2 * pose.prone) * sky;
    const distance = Math.min(
      nominal,
      Math.max(0.1, (eyeHeight + raised - lensFloor) / Math.max(0.001, -direction.y)),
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
    const desired = boomLimit;
    // A side probe may briefly see a column while running parallel to it.
    // Ease those anticipatory adjustments; never ease through an actual hit.
    const sightTransition = aim !== lastAim;
    lastAim = aim;
    const rate = sightTransition ? 23 : desired < safeRange ? (world.onRoof ? 6.9 : 10.2) : 7.5;
    const travel = dt * (sightTransition ? 24 : 3.65);
    safeRange =
      reset || (turning && safeRange > desired)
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
    weaponSocket.visible = visitor.mesh.visible && pose.kind !== 'none';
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
  function update(dt) {
    if (!active || flying) return;
    advance(dt, step);
    follow(dt);
  }
  return {
    weaponSocket,
    get attackPhase() { return pose.form ? pose.phase : -1; },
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
    get firstPerson(){return pose.firstPerson},
    setCombat(on) {
      if (combat === on) return;
      if (!on) setCombatView(false);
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
    setStance,
    faceView,
    setViewLock,
    aimDirection: (out = new T.Vector3()) => camera.getWorldDirection(out),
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
    get running() {
      return running;
    },
    get onRoof() {
      return !!world?.onRoof && !flying && !airborne;
    },
    jump,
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
