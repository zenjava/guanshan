import { chargedStaffStrike } from './form-skills.js';
import { staffCombo, staffHeavy } from './forms.js';

const holdThreshold = 320, fullCharge = 1100, comboGrace = .74, bufferTime = 1;

export function staffAttack() {
  let held = null, queued = null, stage = 0, expires = 0, clock = 0;
  return {
    get holding() { return held !== null; },
    press(source, now) {
      if (held || queued) return false;
      held = { source, now };
      return true;
    },
    release(source, now) {
      if (held?.source !== source) return;
      const heldFor = now-held.now;
      const power = heldFor >= holdThreshold ? Math.min(1,heldFor/fullCharge) : 0;
      queued = { at:clock, heavy:power ? { ...staffHeavy, skill:chargedStaffStrike(power) } : null };
      held = null;
    },
    tap() {
      if (!held && !queued) queued = { at:clock, heavy:null };
    },
    charge(now) {
      return held && now-held.now >= holdThreshold ? Math.min(1, (now-held.now)/fullCharge) : 0;
    },
    update(dt, begin) {
      clock += dt;
      if (!queued) return;
      if (clock-queued.at > bufferTime) { queued = null; return; }
      const index = queued.at <= expires ? stage : 0;
      const move = queued.heavy ?? staffCombo[index];
      if (!begin?.(move)) return;
      queued = null;
      stage = move.heavy ? 0 : (index+1) % staffCombo.length;
      expires = clock + move.seconds + comboGrace;
    },
    cancel(source) {
      if (source === undefined || held?.source === source) held = null;
      if (source === undefined) { queued = null; stage = expires = 0; }
    },
  };
}
