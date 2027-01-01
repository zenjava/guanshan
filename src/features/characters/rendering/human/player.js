import { inhale } from './expressions.js';
// The locomotion solver owns the contacts, weapon socket and hit volumes. Its
// bind axes differ from the display skeleton. Correct those axes once so that
// wrists, elbows, ankles and knees track the solver even on slopes or in flight.
import { Quaternion } from 'three';
import { characters } from '../../domain/characters.js';
import { makeActor } from './rig.js';
import { strands } from './hair.js';
import { D, down, clamp, sin, smooth } from './sculpt.js';
import { runningArm, readyFingers } from './motion.js';
import { humanAssets, ensureHumanAssets } from './resources.js';
import { air } from '../../../../world/weather/application/weather.js';

const relaxed = [0.24, 0.17, 0.21, 0.25, 0.31];
const trigger = [0.87, 0.46, 0.92, 0.98, 0.96];
const reachWeights = [0.072, 0.082, 0.09, 0.103, 0.133, 0.22, 0.3];
const axis = v => new Quaternion().setFromUnitVectors(down, v.clone().normalize());

function fitLength(bone, ratio) {
  for (const object of bone.children)
    if (!object.isBone) {
      object.scale.y *= ratio;
      object.position.y *= ratio;
    }
}

function fitArm(l, arm) {
  const upper = axis(arm.elbow.position),
    lower = axis(arm.hand.position);
  const undoUpper = upper.clone().invert(),
    undoLower = lower.clone().invert();
  const a = arm.elbow.position.length(),
    b = arm.hand.position.length();
  l.clavicle.position.set(0, 0, 0);
  l.upper.position.copy(arm.arm.position);
  l.upper.position.y -= l.clavicle.parent.position.y;
  l.lower.position.set(0, -a, 0);
  l.twist.position.y = -b * 0.5;
  l.wrist.position.y = -b * 0.5;
  fitLength(l.upper, a / 0.32);
  fitLength(l.lower, b / 0.289);
  const m = new Quaternion(),
    n = new Quaternion(),
    h = new Quaternion(),
    undo = new Quaternion();
  return function copyArm(inverse, swing, phase, hold, kind, grasp) {
    l.upper.quaternion.copy(arm.arm.quaternion).multiply(upper);
    l.lower.quaternion.copy(undoUpper).multiply(arm.elbow.quaternion).multiply(lower);
    l.wrist.quaternion.copy(undoLower).multiply(arm.hand.quaternion);
    if (swing > 0) {
      runningArm(phase + (l.s < 0 ? 0.5 : 0), l.s, m, n, h);
      h.premultiply(undo.copy(n).invert());
      n.premultiply(undo.copy(m).invert());
      m.premultiply(inverse);
      l.upper.quaternion.slerp(m, swing);
      l.lower.quaternion.slerp(n, swing);
      l.wrist.quaternion.slerp(h, swing);
    }
    const curl = hold
      ? (kind === 'rifle' || kind === 'sniper') && l.s < 0
        ? trigger
        : 0.96
      : grasp > 0
        ? grasp
        : swing > 0.28
          ? readyFingers
          : relaxed;
    l.curl(curl, hold);
  };
}

function bind(rig, key) {
  const actor = makeActor(characters[key].figure);
  const { hips, waist, body, spine, chest, shoulder, neck, head, sides, root, face } = actor;
  rig.mesh.add(root);
  waist.position.copy(rig.torso.position);
  body.position.y = -waist.position.y;
  // Match the shorter hip-to-shoulder length without lowering the jaw into the collar.
  body.scale.y = (rig.torso.position.y + rig.chest.position.y + rig.neck.position.y) / 0.558;
  spine.position.copy(rig.chest.position);
  chest.position.set(0, 0, 0);
  shoulder.position.set(0, 0.169, 0);
  neck[0].position.copy(rig.neck.position).sub(shoulder.position);
  for (let i = 1; i < 7; i++) neck[i].position.set(0, rig.head.position.y / 7, 0);
  head.position.set(0, rig.head.position.y / 7, 0);
  face.position.set(0, -0.019, 0.009);
  const limbs = sides.map((l, j) => {
    const src = rig.limbs[j];
    l.thigh.position.copy(src.leg.position);
    l.calf.position.copy(src.shin.position);
    l.foot.position.copy(src.foot.position);
    fitLength(l.thigh, src.shin.position.length() / 0.446);
    fitLength(l.calf, src.foot.position.length() / 0.436);
    return fitArm(l, src);
  });
  const invisibleInFirst = [],
    handles = [],
    armor = new Set(),
    lit = new Map();
  function collect(o, onArm) {
    onArm ||= o === sides[0].upper || o === sides[1].upper;
    if (o.isMesh || o.isLine) {
      if (!onArm) invisibleInFirst.push(o);
      if (key === 'thor' && o.isMesh && o.material.emissive && !o.material.map && o.material.metalness > 0.2)
        armor.add(o);
    }
    if (o.name === '主刀柄' || o.name === '副刀柄') handles.push(o);
    for (const c of o.children) collect(c, onArm);
  }
  collect(root, false);
  const inverse = new Quaternion();
  let firstPerson = false,
    charged = false;
  function glow(power) {
    if (!power && !charged) return;
    for (const mesh of armor) {
      if (!lit.has(mesh)) {
        const coat = mesh.material.clone();
        coat.emissive.setHex(0x187eff);
        lit.set(mesh, { original: mesh.material, coat });
      }
      const { original, coat } = lit.get(mesh);
      coat.emissiveIntensity = power;
      mesh.material = power ? coat : original;
    }
    charged = power > 0;
  }
  function show(on, first, cast, drawn) {
    root.visible = on;
    if (!on) return;
    if (firstPerson !== first) {
      firstPerson = first;
      for (const part of invisibleInFirst) part.visible = !first;
    }
    for (const handle of handles) handle.visible = !cast && (!drawn || handle.name !== '主刀柄');
  }
  const breath = { air: 0, open: 0 };
  function pose(t, swing, phase, kind, fixed) {
    hips.position.copy(rig.hips.position);
    hips.quaternion.copy(rig.hips.quaternion);
    waist.quaternion.copy(rig.torso.quaternion);
    spine.quaternion.copy(rig.chest.quaternion);
    body.quaternion.identity().slerp(spine.quaternion, 0.68);
    inverse.copy(hips.quaternion).multiply(waist.quaternion).multiply(spine.quaternion).invert();
    for (let i = 0; i < 7; i++) neck[i].quaternion.identity().slerp(rig.neck.quaternion, reachWeights[i]);
    head.quaternion.copy(rig.head.quaternion);
    actor.stats.neck = (rig.neck.rotation.y + rig.head.rotation.y) / D;
    for (let j = 0; j < 2; j++) {
      const l = sides[j],
        src = rig.limbs[j];
      l.thigh.quaternion.copy(src.leg.quaternion);
      l.calf.quaternion.copy(src.shin.quaternion);
      l.foot.quaternion.copy(src.foot.quaternion);
      const flex = Math.abs(src.fingers.rotation.z);
      const hold = kind !== 'none' && flex > 0.4;
      limbs[j](inverse, hold || fixed ? 0 : swing, phase, hold, kind, flex > 0.01 ? Math.round(flex * 10) / 10 : 0);
    }
    if (firstPerson) return;
    breath.air = inhale(t);
    breath.open = 0.0016 * breath.air;
    face.emote(breath);
    face.earLight(air.uMainLight.value);
    const u = t % 3.94;
    const blink = smooth(u, 2.66, 2.74) * (1 - smooth(u, 2.76, 2.89));
    const turn = clamp(-rig.head.rotation.y * 25 + sin(t * 0.82) * 3.7, -14, 14);
    const gaze = fixed ? 0 : turn + 3.5 * (smooth(u, 0.52, 0.66) - smooth(u, 1.67, 1.77));
    face.gaze(gaze, fixed ? 0 : sin(t * 1.25) * 2, blink, air.uMainLight.value, 0.85 - 0.45 * air.uNight.value);
  }
  return { actor, show, pose, glow };
}

export function playerHuman(rig) {
  const suits = new Map();
  let active,
    first = false,
    near = false,
    clock = 0,
    hair = null,
    power = 0,
    swing = 0;
  return {
    get loaded() {
      return humanAssets.ready;
    },
    get status() {
      if (!active) return null;
      const { actor } = active;
      const { eyes } = actor.face;
      return {
        id: actor.id,
        joints: actor.bones.length,
        neck: actor.neck.length,
        first,
        near,
        swing,
        mouth: actor.face.expression.open,
        breath: actor.face.expression.air,
        earTriangles: actor.face.outerEars[0].children[0].geometry.index.count / 3,
        blink: eyes[0].userData.state.eyelids.value.x,
        gaze: eyes.map(o => [o.rotation.y / D, -o.rotation.x / D]),
        strands: hair?.object.visible ? hair.geo.instanceCount : 0,
        segments: hair?.object.visible ? hair.geo.drawRange.count - 1 : 0,
        wet: hair?.object.visible ? hair.object.material.uniforms.wet.value : 0,
      };
    },
    inspect(on) {
      near = on;
      active?.actor.face.setDetail(near);
      if (on) ensureHumanAssets();
    },
    glow(value) {
      power = value;
      suits.get('thor')?.glow(value);
    },
    select(id, firstPerson, casting, drawn) {
      first = firstPerson;
      const key = ensureHumanAssets() && characters[id]?.figure ? id : null;
      if (key && !suits.has(key)) {
        suits.set(key, bind(rig, key));
        if (key === 'thor') suits.get(key).glow(power);
      }
      const next = suits.get(key);
      if (next && active !== next) next.actor.face.setDetail(near);
      active = next;
      for (const unit of suits.values()) unit.show(unit === active, firstPerson, casting, drawn);
      if (hair) hair.object.visible = !!active && !first && active.actor.id !== 4;
      return !!active;
    },
    update(dt, wind, speed, run, phase, pose) {
      if (!active) return;
      clock += dt;
      const { actor } = active;
      const kind = pose?.kind || 'none';
      const fixed = !!(pose?.aim > 0.02 || pose?.prone > 0.02 || kind !== 'none');
      swing = fixed ? 0 : run;
      active.pose(clock, swing, phase, kind, fixed);
      if (first) return;
      const x = wind?.x ?? 0,
        z = wind?.z ?? 0;
      const strength = Math.min(9, Math.hypot(x, z) + Math.min(2, speed * 0.23));
      if (actor.face.fur) actor.face.fur(clock, air.uMainLight.value, strength * 0.18, true, near ? 1 : 0.12);
      else {
        hair ??= strands();
        hair.object.visible = true;
        hair.update(actor, clock, dt, {
          compact: !near,
          speed: strength,
          dir: Math.atan2(-z, x) / D,
          rainfall: air.uRain.value,
          sun: air.uMainLight.value,
        });
      }
    },
  };
}
