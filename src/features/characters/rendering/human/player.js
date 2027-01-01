import { attention } from './attention.js';
// The locomotion solver owns the contacts, weapon socket and hit volumes. Its
// bind axes differ from the display skeleton. Correct those axes once so that
// wrists, elbows, ankles and knees track the solver even on slopes or in flight.
import { Euler, Quaternion } from 'three';
import { characters } from '../../domain/characters.js';
import { makeActor, neckTurns } from './rig.js';
import { strands } from './hair.js';
import { clamp, D, down, smooth } from './sculpt.js';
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
    // Decompose forearm twist about the shaft of the radius. This is a pure
    // local Y rotation, so the wrist position and the held item stay fixed.
    const hand = l.wrist.quaternion;
    l.twist.quaternion.set(0, hand.y, 0, hand.w).normalize();
    hand.premultiply(undo.copy(l.twist.quaternion).invert());
    const curl = hold
      ? (kind === 'rifle' || kind === 'sniper') && l.s < 0
        ? trigger
        : 0.96
      : grasp > 0
        ? grasp
        : swing > 0.28
          ? readyFingers
          : relaxed;
    const staff = hold && kind === 'knife' && arm.staffCenter != null;
    l.rodCenter = staff ? arm.staffCenter : 0;
    l.curl(curl, staff ? 'staff' : hold);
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
  const focus = attention(0),
    rotation = new Euler(0, 0, 0, 'YXZ'),
    offset = new Quaternion();
  // Compose on the display bones only, after copying the solver pose. Never
  // feed the idle turn back into the camera, weapon contacts or hit volumes.
  function follow(t, amount) {
    attention(t, null, amount, focus);
    if (!amount) {
      focus.yaw = focus.nod = focus.tilt = focus.x = focus.y = 0;
      focus.smile = focus.brow = focus.asym = focus.squint = focus.lift = 0;
      focus.open = 0.0016 * focus.air;
      focus.distance = 4;
      focus.vergence = Math.atan(0.033 / focus.distance) / D;
      focus.pupil = 1;
    } else {
      // The locomotion head already carries a slow idle pan. Substitute
      // the sampled pan for it, keeping the base neck lean and head pitch.
      head.rotation.y = 0;
      for (let i = 0; i < 8; i++) {
        const joint = i === 7 ? head : neck[i];
        rotation.set(focus.nod * D * (i === 7 ? 0.21 : 0.79 / 7), focus.yaw * D * neckTurns[i], (focus.tilt * D) / 8);
        joint.quaternion.multiply(offset.setFromEuler(rotation));
      }
      actor.stats.neck = rig.neck.rotation.y / D + focus.yaw;
    }
    face.emote(focus);
    face.earLight(air.uMainLight.value);
    face.gaze(focus.x, focus.y, focus.blink, air.uMainLight.value, 0.85 - 0.45 * air.uNight.value, focus);
  }
  function pose(t, swing, phase, kind, fixed, attentionScale) {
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
      const planted = (1 - smooth(src.y || 0, 0.095, 0.21)) * (1 - smooth(Math.abs(src.foot.rotation.x), 0.8, 1.8));
      l.toe.rotation.x = -(src.roll > 0 ? Math.min(0.67, src.roll) : 0) * planted;
      const flex = Math.abs(src.fingers.rotation.z);
      const hold = kind !== 'none' && flex > 0.4;
      limbs[j](inverse, hold || fixed ? 0 : swing, phase, hold, kind, flex > 0.01 ? Math.round(flex * 10) / 10 : 0);
    }
    if (firstPerson) return;
    follow(t, attentionScale);
  }
  return { actor, show, pose, glow, focus };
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
      const { actor, focus } = active;
      const { eyes } = actor.face;
      return {
        id: actor.id,
        joints: actor.bones.length,
        hands: actor.sides.map(l => ({
          side: l.s,
          vertices: l.skin.geometry.attributes.position.count,
          grip: l.handPose,
          shaft: l.handPose === 'staff' ? l.rodCenter : null,
          thumb: l.fingers[0][2].rotation.x,
        })),
        neck: actor.neck.length,
        first,
        near,
        swing,
        mouth: actor.face.expression.open,
        breath: actor.face.expression.air,
        earTriangles: actor.face.outerEars[0].children[0].geometry.index.count / 3,
        blink: focus.blink,
        lids: eyes.map(o => o.userData.state.eyelids.value.x),
        headYaw: focus.yaw,
        focusDistance: focus.distance,
        pupil: focus.pupil,
        vergence: focus.vergence,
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
      const key = ensureHumanAssets() && Number.isInteger(characters[id]?.figure) ? id : null;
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
      const constrained = fixed || (!near && (pose?.locked || pose?.watch > 0.02 || pose?.phase >= 0));
      const scale = constrained ? 0 : near ? 1 : 1 - 0.78 * smooth(speed, 0, 3.4);
      active.pose(clock, swing, phase, kind, fixed, scale);
      if (first) return;
      // Sample relative air in world space before converting to the scalp
      // frame. Turning in still air now sends the free ends behind the head.
      const heading = rig.mesh.parent?.rotation.y ?? 0;
      const advance = clamp(speed * 0.23, -2, 2);
      const x = (wind?.x ?? 0) - Math.sin(heading) * advance,
        z = (wind?.z ?? 0) - Math.cos(heading) * advance;
      const strength = Math.min(9, Math.hypot(x, z));
      actor.fabric?.(clock, pose, speed);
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
