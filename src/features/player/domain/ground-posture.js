import { clamp, smoothstep } from '../../../engine/core/scalars.js';

const levels = { stand: 0, crouch: 1, prone: 2 };
export const toggleStance = (current, next) => current === next ? 'stand' : next;
export const isStance = value => Object.hasOwn(levels, value);

export function blendStance(level, stance, dt, rate, pose) {
  const step = dt * rate;
  level += clamp(levels[stance] - level, -step, step);
  pose.low = smoothstep(level, 0, 1);
  pose.prone = smoothstep(level, 1, 2);
  return level;
}

export function postureSpeed({ low, prone }) {
  return 1 - .42 * low - .31 * prone;
}

// Ground games that own their horizontal collision keep the jump height
// relative to their floor. The village walker uses its swept capsule instead.
export function createGroundPosture() {
  const pose = { low: 0, prone: 0 };
  let stance = 'stand', level = 0, time = 0, height = 0, velocity = 0, pending = false;
  return {
    pose,
    get stance() { return stance; },
    get airborne() { return pending || time > 0; },
    get time() { return time; },
    get height() { return height; },
    get velocity() { return velocity; },
    reset() {
      stance = 'stand';
      level = time = height = velocity = pose.low = pose.prone = 0;
      pending = false;
    },
    toggle(next) {
      if (!pending && !time && isStance(next)) stance = toggleStance(stance, next);
    },
    jump() {
      if (pending || time) return false;
      stance = 'stand';
      pending = true;
      return true;
    },
    update(dt, sprint = false, ceiling = Infinity) {
      if (sprint) stance = 'stand';
      level = blendStance(level, stance, dt, pending || sprint ? 8.2 : 5.35, pose);
      if (dt <= 0 || (!pending && !time) || level > 0) return false;
      if (pending) {
        velocity = 3.48;
        pending = false;
      }
      time += dt;
      const next = height + (velocity - 4.905 * dt) * dt;
      velocity -= 9.81 * dt;
      if (next > ceiling && velocity > 0) velocity = 0;
      height = Math.max(0, Math.min(next, ceiling));
      if (height > 0) return false;
      const impact = Math.max(0, -velocity);
      time = velocity = 0;
      return impact;
    },
  };
}
