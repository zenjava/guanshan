import { sampleThrust } from '../../../equipment/domain/erlang-sequence.js';
import { V, TAU, smooth, sin, cos, lerp, min } from './sculpt.js';
import { motion, armament } from './motion.js';
import { sentry } from './court.js';

export function chain(frame) {
  const a = sampleThrust(frame, []),
    p = motion('idle', 0, 0);
  p.root.fromArray(a, 1);
  p.foot[1].fromArray(a, 4);
  p.foot[0].fromArray(a, 7);
  p.footYaw = [-37, 7];
  p.toe = [min(46, 98 * p.foot[0].y), min(35, 67 * p.foot[1].y)];
  [p.yaw, p.pitch, p.roll] = a.slice(10, 13);
  p.look = a[16] * 0.72;
  p.nod = -a[17] * 0.51 + 3;
  p.tilt = p.roll * 0.3;
  armament(p, ...a.slice(13, 20));
  p.weapon.frame = frame;
  p.weapon.roll = a.slice(20);
  return p;
}

function hold(f, id) {
  if (id >= 9) return sentry(id - 8, f, 'ready');
  let p = motion('idle', f, id),
    v = 0.5 - 0.5 * cos((f * TAU) / 240),
    aim = smooth(v, 0.13, 0.81);
  p.foot[0].set(-0.17, 0, -0.123);
  p.foot[1].set(0.165, 0, 0.161);
  p.root.y = 0.9 - 0.064 * aim;
  p.pitch = 5 + 7 * aim;
  p.yaw = -14 - 11 * aim;
  p.nod = 1 + 4 * aim;
  p.look = 2 - 6 * aim;
  if (id === 1 || id === 2 || id === 3)
    return armament(p, -0.135, -0.246 + aim * 0.195, 0.329, -6 + aim * 3, -29 + aim * 30, 4 - 4 * aim, 0.32, 'gun');
  if (id === 0 || id === 4) {
    armament(
      p,
      -0.21,
      -0.267 + 0.15 * aim,
      0.253 + 0.21 * aim,
      14 - 12 * aim,
      15 - 14 * aim,
      -23 + 32 * aim,
      0.463 - 0.109 * aim
    );
    p.weapon.roll = [lerp(-141, -119, aim), lerp(78, 67, aim)];
    return p;
  }
  p.hand[1].set(0.326, 1.04 + 0.09 * aim, 0.3 + 0.06 * aim);
  p.curl = 0.41;
  p.yaw = 9 - 24 * aim;
  return armament(
    p,
    -0.315 + 0.109 * aim,
    -0.353 + 0.195 * aim,
    0.28 + 0.2 * aim,
    -17 + 23 * aim,
    52 - 39 * aim,
    17 - 19 * aim,
    0,
    'one'
  );
}

// Rehearsal coordinates include full root travel. In game the existing
// controller consumes this travel, clips it at obstacles and samples terrain.
export function actionPose(name, frame, id) {
  if (name === 'combo') return chain(frame);
  if (name === 'guard') return hold(frame, id);
  const p = motion(name, frame, id);
  if (name === 'walk' || name === 'run') {
    const u = frame / (name === 'walk' ? 72 : 44);
    p.look = 2.2 * sin(u * TAU);
    p.stride = name === 'walk' ? 1.26 : 1.9;
    p.walk = u * p.stride;
    p.path = V(0, 0, p.walk);
  }
  if (name === 'idle') {
    p.foot[0].set(-0.163, 0, -0.085);
    p.foot[1].set(0.16, 0, 0.11);
    p.root.y -= 0.017;
    p.yaw *= 1.7;
    p.look *= 1.5;
    p.hand[0].set(-0.304, 0.911, 0.141);
    p.hand[1].set(0.313, 0.954, 0.107);
    if (id === 6) {
      p.hand[1].set(0.273, 1.204, 0.225);
      p.curl = 0.414;
    }
  }
  return p;
}
