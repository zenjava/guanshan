import { Vector3 } from 'three';
import { assembleActor } from '../../characters/rendering/human/rig.js';
import { ensureHumanAssets, humanAssets } from '../../characters/rendering/human/resources.js';

// Only the current map owns close-ups. Retain one complete actor per style
// across map changes. An inactive system may release its own slots only.
const styles = { masked: 7, civilian: 8, dummy: 12 };
const slots = Object.values(styles).map(id => ({ id }));
const gap = new Vector3(),
  axis = new Vector3();
export const styleFor = kind => styles[kind];

function detach(slot) {
  slot.owner?.show(null);
  slot.owner = null;
  slot.map = null;
}

export function villageDetail(camera) {
  const token = {};
  function clear() {
    for (const slot of slots) if (slot.map === token) detach(slot);
  }
  function update(people, map) {
    if (!map) {
      clear();
      return;
    }
    if (!humanAssets.ready) {
      ensureHumanAssets();
      return;
    }
    const scale = Math.tan(((camera.fov || 62) * Math.PI) / 360) / 0.601;
    axis.set(0, 0, -1).applyQuaternion(camera.quaternion);
    for (const slot of slots) {
      slot.next = null;
      slot.best = 21 ** 2;
    }
    for (const person of people.values()) {
      if (person.map !== map || person.settled) continue;
      const model = person.model;
      const slot = slots.find(s => s.id === model.id);
      gap.subVectors(person.position, camera.position);
      gap.y += 0.96;
      const along = gap.dot(axis);
      if (along < -0.8) continue;
      const d = gap.lengthSq(),
        score = (d * scale ** 2 + 0.49 * Math.max(0, d - along * along)) * (model === slot.owner ? 0.76 : 1);
      if (score < slot.best) {
        slot.best = score;
        slot.next = model;
      }
    }
    const pending = slots.find(s => s.build) || slots.find(s => !s.actor && s.next);
    if (pending) {
      pending.build ??= assembleActor(pending.id, true);
      const part = pending.build.next();
      if (part.done) {
        pending.actor = part.value;
        pending.build = null;
      }
    }
    for (const slot of slots) {
      if (slot.actor && slot.next !== slot.owner) {
        detach(slot);
        if (slot.next) {
          slot.owner = slot.next;
          slot.map = token;
          slot.owner.show(slot.actor);
        }
      }
      slot.next = null;
    }
  }
  return { update, clear };
}
