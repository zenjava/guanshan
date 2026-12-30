import { Vector3 } from 'three';
import { HZ } from './basketball-motion.js';
import { finiteVector } from './basketball-hands.js';

// Both endpoints are actual skin positions. The moving segment spans the
// palm and finger pad, not a reach radius around the defender's root.
function track(hand) {
  return {
    hand, id: null, valid: false, enabled: false,
    palm: new Vector3(), tip: new Vector3(), a: new Vector3(), b: new Vector3(),
    va: new Vector3(), vb: new Vector3(),
  };
}

// Time to the supporting plane of a sphere along one moving hand endpoint.
// Until one endpoint crosses it, no point in the segment can hit the ball.
function planeTime(gap, rate, acceleration) {
  if (rate >= 0 && acceleration <= 0) return Infinity;
  const square = rate * rate + 2 * acceleration * gap;
  if (square < 0) return Infinity;
  const speed = Math.sqrt(square);
  return rate >= 0 ? (rate + speed) / acceleration : 2 * gap / (speed - rate);
}

export function createInterception(ball, mass, emit) {
  const hands = [track('L'), track('R')];
  const segment = new Vector3(), offset = new Vector3(), relative = new Vector3();
  const normal = new Vector3(), palm = new Vector3(), velocity = new Vector3();
  const towards = new Vector3();
  let target = null, active = false, dunking = false;

  function reset() {
    target = null;
    active = dunking = false;
    for (const hand of hands) hand.valid = hand.enabled = false;
  }

  function beginShot(hoop) {
    target = hoop.center;
    towards.subVectors(target, ball.p).setY(0).normalize();
  }

  function update(frames, attacker, players, phase, dunk) {
    active = false;
    // A dunk is blockable during its upward drive, before the ball starts
    // descending through the ring. A grounded hold is still protected.
    dunking = !!dunk && phase === 'live' && ball.phase === 'held';
    const shooting = phase === 'flight' && ball.phase === 'shot';
    // A rebound, including one travelling upwards, is never a blockable shot.
    if (shooting && ball.v.y <= 0) target = null;
    for (const hand of hands) {
      const hadSample = hand.valid;
      hand.valid = hand.enabled = false;
      for (const frame of frames) {
        if (!frame.playerId || frame.playerId === attacker || frame.hand !== hand.hand ||
          !finiteVector(frame.palm)) continue;
        // Keep the previous pose even while the action is winding up. The
        // first active step must sweep the incoming hand, not just its endpoint.
        const continuous = hadSample && hand.id === frame.playerId;
        const fingertip = finiteVector(frame.fingertip) ? frame.fingertip : frame.palm;
        hand.a.copy(continuous ? hand.palm : frame.palm);
        hand.b.copy(continuous ? hand.tip : fingertip);
        hand.palm.copy(frame.palm);
        hand.tip.copy(fingertip);
        hand.va.subVectors(hand.palm, hand.a).multiplyScalar(HZ);
        hand.vb.subVectors(hand.tip, hand.b).multiplyScalar(HZ);
        hand.valid = true;
        hand.id = frame.playerId;
        const defender = players?.[hand.id];
        // The take-off sample still has its feet on the floor. With a live
        // actor, require the airborne pose as well as the block animation.
        const action = shooting || dunking
          ? (dunking || target) && frame.blocking && (!defender || (defender.jump && (!defender.root || defender.root.y > 0)))
          : phase === 'live' && frame.stealing;
        hand.enabled = !!action && frame.reachable !== false;
        active ||= hand.enabled;
        break;
      }
    }
  }

  function contact(hand, elapsed, duration, g, block) {
    let t = 0;
    const { p, v, radius } = ball;
    for (let count = 0; count < 24 && t <= duration; count++) {
      const frameTime = elapsed + t;
      palm.copy(hand.a).addScaledVector(hand.va, frameTime);
      segment.copy(hand.b).addScaledVector(hand.vb, frameTime).sub(palm);
      offset.copy(p).addScaledVector(v, t).sub(palm);
      offset.y -= g * t * t * .5;
      const length2 = segment.lengthSq();
      const u = length2 > 1e-12 ? Math.max(0, Math.min(1, offset.dot(segment) / length2)) : 0;
      normal.copy(offset).addScaledVector(segment, -u);
      const distance = normal.length();
      if (distance < 1e-9) return null;
      normal.divideScalar(distance);
      const gap = distance - radius;
      const vy = v.y - g * t;
      if (block && vy <= 0) return null;
      const speed = normal.dot(v) - normal.y * g * t;
      if (gap <= 1e-6) {
        velocity.lerpVectors(hand.va, hand.vb, u);
        const closing = normal.dot(velocity) - speed;
        // A hand leaving an already overlapping pose is not a new impact.
        if (closing <= 1e-5) return null;
        if (block && target && ((target.x - p.x - v.x * t) * towards.x +
          (target.z - p.z - v.z * t) * towards.z <= 0)) return null;
        return {
          time: t, defenderId: hand.id, hand: hand.hand, normal: normal.clone(),
          point: palm.clone().addScaledVector(segment, u),
          velocity: velocity.clone(),
          type: block ? 'shotBlocked' : 'ballStolen',
        };
      }
      const a = offset.dot(normal) - radius;
      const b = a - segment.dot(normal);
      const step = Math.min(
        planeTime(a, speed - hand.va.dot(normal), g * normal.y),
        planeTime(b, speed - hand.vb.dot(normal), g * normal.y),
      );
      if (!(step > 0) || step > duration - t + 1e-10) return null;
      t = Math.min(duration, t + step);
    }
    return null;
  }

  function find(elapsed, duration, g) {
    if (!active || ball.intercepted || duration < 0) return null;
    const block = ball.phase === 'shot' || dunking;
    if (dunking) {
      if (ball.v.y <= 0) return null;
    } else if (block) {
      if (!target || ball.releaseTick == null || ball.tick <= ball.releaseTick || ball.v.y <= 0) return null;
    } else if ((ball.phase !== 'dribble' && ball.phase !== 'free') || ball.hand === 'both') return null;
    let first = null;
    for (const hand of hands) {
      if (!hand.enabled) continue;
      const hit = contact(hand, elapsed, first?.time ?? duration, g, block);
      if (hit && (!first || hit.time < first.time)) first = hit;
    }
    return first;
  }

  function deflect(hit, elapsed) {
    const { v, omega, radius } = ball;
    const { type, normal: n, point, defenderId, hand } = hit;
    const block = type === 'shotBlocked';
    const vBefore = v.clone(), omegaBefore = omega.clone();
    // A moving, compliant hand imparts both a normal impulse and tangential
    // spin. A downward swat is applied only after geometric contact.
    const arm = n.clone().multiplyScalar(-radius);
    relative.crossVectors(omega, arm).add(v).sub(hit.velocity);
    // Bound the delivered impulse rather than the whole hand speed. A fast
    // sideways sweep must retain its true normal component at contact.
    const vn = relative.dot(n), rebound = Math.min(12, Math.max(0, -vn)) * (block ? 1.32 : 1.18);
    const slip = relative.addScaledVector(n, -vn);
    const friction = Math.min(.4, .55 * rebound / Math.max(1e-9, slip.length()));
    v.addScaledVector(n, rebound).addScaledVector(slip, -friction);
    omega.addScaledVector(arm.cross(slip), -1.5 * friction / (radius * radius));
    if (block) v.y = Math.min(v.y, -.55 - .27 * vBefore.y + .24 * Math.max(-9, Math.min(0, hit.velocity.y)));
    else v.y = Math.min(v.y, .65);
    v.clampLength(0, block ? 9 : 6);
    const impulse = v.clone().sub(vBefore).multiplyScalar(mass);
    ball.ownerId = ball.controllerId = ball.hand = null;
    ball.intercepted = type;
    ball.phase = 'free';
    ball.sleeping = false;
    active = false;
    target = null;
    emit(type, elapsed, {
      defenderId, hand, point, normal: n, vBefore, omegaBefore,
      speed: v.length(), impulse, strength: impulse.length(),
    });
  }

  return {
    update, beginShot, find, deflect, reset,
    get active() { return active; },
    endShot() { target = null; },
  };
}
