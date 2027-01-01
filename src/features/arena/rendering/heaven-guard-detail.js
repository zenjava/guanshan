import { Group, MathUtils, Quaternion, Vector3 } from 'three';
import { air } from '../../../world/weather/application/weather.js';
import { assembleActor } from '../../characters/rendering/human/rig.js';
import { sentry } from '../../characters/rendering/human/court.js';
import { ensureHumanAssets, humanAssets } from '../../characters/rendering/human/resources.js';
import { RIFLEMAN, ARCHER, GENERAL } from '../domain/heaven-guards.js';

const { sin, min, max } = Math;
const { clamp, smoothstep } = MathUtils;
const elevation = new Quaternion(),
  axis = new Vector3(1, 0, 0);

function pose(slot, a, step, time) {
  const { group, actor } = slot;
  const moving = a.speed > 0.16;
  const fire = max(0, 1 - a.fire * 7);
  const armed = a.tracking > 0 || a.fire < 0.5;
  const action = a.rank === GENERAL && armed ? RIFLEMAN : a.rank;
  const aim = armed ? max(smoothstep(a.tracking, 0, 0.34), 1 - smoothstep(a.fire, 0.1, 0.5)) : 0;
  const cycle = moving ? step * 72 : (time + a.index * 0.13) * 60;
  const move = moving ? 'walk' : armed ? 'ready' : 'watch';
  const draw = action === ARCHER ? smoothstep(a.fire, 0.01, 0.5) : 1;
  const p = sentry(action, cycle, move, aim * draw);
  const pitch = clamp(a.pitch, -0.85, 0.85);
  p.root.y -= 0.23 * a.low;
  p.pitch += 6 * a.low;
  p.nod += pitch * aim * 38;
  p.look *= 1 - aim;
  if (armed) {
    // Rotate the same two grip targets before solving shoulders and wrists.
    const tilt = elevation.setFromAxisAngle(axis, pitch * aim - fire * 0.12);
    p.weapon.q.premultiply(tilt);
    p.weapon.pos.y -= sin(pitch) * aim * 0.27;
    p.weapon.pos.z -= 0.073 * fire;
  }
  const fall = a.down * a.down;
  group.position.copy(a.p);
  group.position.y += 0.22 * fall;
  group.rotation.set(1.48 * fall, a.yaw, 0, 'YXZ');
  group.updateMatrixWorld();
  actor.pose(p, (time + a.index * 0.17) * 60, {
    x: armed ? 0 : sin(time + a.index) * 5,
    y: armed ? -pitch * 9 : 0,
    sun: air.uMainLight.value,
    reflect: 0.85 - 0.45 * air.uNight.value,
  });
}

// Reserve one reusable articulated character per uniform. Hysteresis prevents
// constant swaps at the distance boundary and when two guards pass each other.
// Never attach scene graph objects to a target used for collision or damage.
export function guardDetail(root, capacity) {
  const slots = [RIFLEMAN, ARCHER, GENERAL].map(rank => ({ rank }));
  const steps = new Float32Array(capacity);
  let time = 0,
    delta = 0;
  const phase = a => steps[a.index] + a.index * 0.382;
  ensureHumanAssets();
  function clear() {
    for (const slot of slots) {
      if (slot.group) slot.group.visible = false;
      slot.owner = slot.next = null;
    }
    time = 0;
    steps.fill(0);
  }
  function begin(t) {
    delta = clamp(t - time, 0, 0.16);
    time = t;
    for (const slot of slots) {
      slot.score = 19 * 19;
      slot.next = null;
    }
  }
  function consider(a, distanceSquared) {
    steps[a.index] = (steps[a.index] + delta * min(1.95, a.speed / 1.18)) % 1;
    if (!humanAssets.ready || distanceSquared > 22 * 22) return;
    const slot = slots[a.rank - 1];
    const score = distanceSquared * (a === slot.owner ? 0.76 : 1);
    if (score >= slot.score) return;
    slot.score = score;
    slot.next = a;
  }
  function prepare() {
    if (!humanAssets.ready) return;
    // The countdown has a stationary fight clock. Build the closest ranks
    // first. If it ends early, distant instances stay usable throughout.
    const slot =
      slots.find(s => s.build) || slots.find(s => !s.actor && s.next) || (time === 0 && slots.find(s => !s.actor));
    if (!slot) return;
    slot.build ??= assembleActor(8 + slot.rank, true);
    const part = slot.build.next();
    if (!part.done) return;
    slot.build = null;
    slot.group = new Group();
    slot.actor = part.value;
    slot.group.add(slot.actor.root);
    root.add(slot.group);
  }
  function commit() {
    prepare();
    for (const slot of slots) {
      const a = slot.next;
      if (!a) {
        slot.owner = null;
        if (slot.group) slot.group.visible = false;
        continue;
      }
      if (!slot.actor) continue;
      slot.group.visible = true;
      slot.owner = a;
      pose(slot, a, phase(a), time);
    }
  }
  return {
    begin,
    consider,
    commit,
    clear,
    phase,
    includes: a => slots[a.rank - 1].owner === a,
    get status() {
      return slots
        .filter(s => s.owner)
        .map(s => ({
          target: s.owner.id,
          rank: s.rank,
          weapon: s.actor.state.weapon.type,
          joints: s.actor.bones.length,
        }));
    },
  };
}
