import { MathUtils, Vector3 } from 'three';
import { air } from '../../../world/weather/application/weather.js';
import { assembleActor } from '../../characters/rendering/human/rig.js';
import { armament, motion } from '../../characters/rendering/human/motion.js';
import { ensureHumanAssets, humanAssets } from '../../characters/rendering/human/resources.js';

const { sin, cos, PI, max, tan } = Math;
const { clamp, smoothstep, lerp } = MathUtils;
const degrees = 180 / PI;

// Keep the combat controller's stride clock, travel axes, recoil and tracking.
// The two grips are both solved against the same tilted receiver in rig.pose.
function advance(actor, a) {
  const { posture, phase, pace, elapsed, flinch, run } = a.model.gait;
  const moving = smoothstep(pace, 0.06, 0.81);
  const sprint = run > 0.55;
  const p = motion(sprint ? 'run' : 'walk', phase * (sprint ? 44 : 72), actor.id);
  const { forward, side, low, kick } = posture;
  const breath = sin(2.47 * elapsed + a.index * 1.54);
  const focus = max(smoothstep(a.tracking, 0, 0.32), 1 - smoothstep(a.fire, 0.08, 0.62));
  const scan = (1 - focus) * (sin(1.84 * elapsed) * 11 + sin(elapsed * 2.7 + a.index) * 6);
  for (let j = 0; j < 2; j++) {
    const s = j === 0 ? -1 : 1;
    const f = p.foot[j],
      stride = f.z * moving * (1 - 0.44 * low);
    f.x = lerp(s * 0.155, f.x, moving) + stride * side * 0.72;
    f.z = s * 0.112 * (1 - moving) + stride * forward;
    f.y *= moving * (1 - 0.4 * low);
    p.toe[j] *= moving;
    p.footYaw[j] += 22 * side * moving;
  }
  p.root.x *= moving;
  p.root.y = lerp(0.933, p.root.y, moving) - 0.243 * low + 0.003 * breath;
  p.root.z = 0.035 * focus - 0.093 * low;
  p.hipTurn = p.hipTurn * moving - 6;
  p.yaw = p.yaw * moving * 0.32 - 13 - 13 * focus + scan * 0.36;
  p.pitch = 5 + 4 * focus + 7 * low + 6 * run + 0.7 * breath - 8 * flinch;
  p.roll = p.roll * moving + 1 + 6 * focus;
  p.tilt = 2 + 13 * focus + 8 * flinch;
  p.look = scan - 2 * focus;
  const tilt = clamp(posture.pitch, -1.17, 1.17) * focus - 0.117 * kick;
  p.nod = 2 + 4 * focus + breath + tilt * 38;
  armament(
    p,
    lerp(-0.061, -0.098, focus) + scan * 0.0018,
    lerp(-0.26, -0.012, focus) + breath * 0.005 - sin(tilt) * 0.28,
    lerp(0.328, 0.377, focus) - 0.071 * kick - 0.28 * (1 - cos(tilt)),
    27 * (1 - focus) + scan * 0.24,
    -32 * (1 - focus) + breath * 0.48 - tilt * degrees,
    -9 * (1 - focus),
    0.28,
    'gun'
  );
  actor.pose(p, (elapsed + a.index * 0.17) * 60, {
    x: scan * 0.36,
    y: -tilt * 8,
    sun: air.uMainLight.value,
    reflect: 0.87 - 0.47 * air.uNight.value,
  });
}

// A single 71-joint rig per uniform. Keep the current owner unless a new
// candidate is appreciably closer in screen space. A zoomed sight changes
// the ordering without bypassing world culling or creating new opponents.
export function rivalDetail() {
  const slots = [1, 2].map(id => ({ id }));
  const axis = new Vector3(),
    gap = new Vector3();
  ensureHumanAssets();
  function release(slot) {
    slot.owner?.show(null);
    slot.owner = slot.next = null;
  }
  function update(people, camera, clock) {
    if (!humanAssets.ready) return;
    axis.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const scale = tan(((camera.fov || 62) * PI) / 360) / 0.601;
    for (const slot of slots) {
      slot.next = null;
      slot.best = 20 ** 2;
    }
    for (const a of people) {
      if (!a.model || a.down > 0.28 || !a.model.root.visible) continue;
      gap.subVectors(a.p, camera.position);
      gap.y += 1;
      const distance = gap.lengthSq();
      if (distance * scale ** 2 > 24 ** 2) continue;
      const along = gap.dot(axis);
      if (along < -0.6) continue;
      const slot = slots[a.model.uniform - 1];
      const lateral = max(0, distance - along * along);
      const score = (distance * scale ** 2 + lateral * 0.65) * (slot.owner === a.model ? 0.72 : 1);
      if (score >= slot.best) continue;
      slot.best = score;
      slot.next = a;
    }
    // Build in small increments during countdown. Keep the crowd mesh active
    // until a complete rig is available, also when the player skips the timer.
    const build =
      slots.find(s => s.build) ||
      slots.find(s => !s.actor && s.next) ||
      (clock === 0 && slots.find(s => !s.actor));
    if (build) {
      build.build ??= assembleActor(build.id, true);
      const part = build.build.next();
      if (part.done) {
        build.actor = part.value;
        build.build = null;
      }
    }
    for (const slot of slots) {
      const a = slot.next;
      if (!slot.actor) continue;
      if (a?.model !== slot.owner) {
        release(slot);
        if (a) {
          slot.owner = a.model;
          slot.owner.show(slot.actor);
        }
      }
      if (a) {
        slot.target = a.id;
        slot.owner.root.updateWorldMatrix(true, false);
        advance(slot.actor, a);
      }
    }
  }
  return {
    update,
    clear() {
      for (const slot of slots) release(slot);
    },
    get status() {
      return slots
        .filter(s => s.owner)
        .map(({ target, id, actor }) => ({
          target,
          uniform: id,
          joints: actor.bones.length,
          weapon: id === 1 ? 'rifle' : 'sniper',
          gripError: actor.stats.handError,
        }));
    },
  };
}
