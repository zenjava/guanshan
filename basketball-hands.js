import { Vector3 } from 'three';
import { HZ } from './basketball-motion.js';

const vec = () => new Vector3();
const samples = () => ({
  previous: vec(), palm: vec(), normal: vec(), center: vec(), velocity: vec(),
  tip: vec(), previousTip: vec(), tipVelocity: vec(), valid: false, hasTip: false,
});
export const finiteVector = v => !!v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

// Keep copies: animations reuse their two hand objects every tick.
export function createHands(ball) {
  const left = samples(), right = samples();
  const slots = [left, right];
  const offset = vec(), travel = vec(), difference = vec();
  const tipOffset = vec(), tipTravel = vec();

  function update(frames, id, reset = false) {
    for (const sample of slots) {
      const wasValid = sample.valid && !reset;
      sample.valid = false;
      sample.frame = null;
      const side = sample === left ? 'L' : 'R';
      for (const frame of frames) {
        if (frame.playerId !== id || frame.hand !== side || frame.reachable === false ||
          !finiteVector(frame.palm) || !finiteVector(frame.normal) || frame.normal.lengthSq() < .5) continue;
        sample.valid = true;
        sample.frame = frame;
        sample.previous.copy(wasValid ? sample.palm : frame.palm);
        sample.palm.copy(frame.palm);
        sample.velocity.subVectors(sample.palm, sample.previous).multiplyScalar(HZ);
        sample.normal.copy(frame.normal).normalize();
        sample.center.copy(frame.palm).addScaledVector(sample.normal, ball.radius);
        if (finiteVector(frame.fingertip)) {
          sample.previousTip.copy(wasValid && sample.hasTip ? sample.tip : frame.fingertip);
          sample.tip.copy(frame.fingertip);
          sample.tipVelocity.subVectors(sample.tip, sample.previousTip).multiplyScalar(HZ);
          sample.hasTip = true;
        } else sample.hasTip = false;
        break;
      }
    }
  }

  function find(intent) {
    for (const sample of slots) if (sample.frame?.intent === intent) return sample;
    return null;
  }
  function forSide(side) {
    const sample = side === 'L' ? left : side === 'R' ? right : null;
    return sample?.valid ? sample : null;
  }

  // Relative sweep against the receiving palm disk. Over one fixed step the
  // deviation of the ballistic path from its chord is at most 0.086 mm.
  function intercept(elapsed, duration, g) {
    const recovering = ball.phase === 'free';
    if (!recovering && (!ball.bounces || ball.tick < ball.catchTick - 4 || ball.tick > ball.catchTick + 4)) return null;
    let best = null;
    for (const sample of slots) {
      const frame = sample.frame;
      if (!frame || (frame.intent !== 'receive' && frame.intent !== 'gather')) continue;
      if (!recovering && ball.catchHand && ball.catchHand !== frame.hand) continue;
      const { previous, velocity, normal } = sample;
      offset.subVectors(ball.p, previous).addScaledVector(velocity, -elapsed);
      travel.subVectors(ball.v, velocity).multiplyScalar(duration);
      travel.y -= .5 * g * duration * duration;
      const clearance = offset.dot(normal) - ball.radius;
      const closing = -travel.dot(normal);
      if (clearance < -.010 || clearance - closing > .010 || closing < -1e-6) continue;
      let alpha = closing > 1e-6 ? Math.min(1, Math.max(0, clearance / closing)) : 1;
      // A leading fingertip can meet the ball just before the palm. Intersect
      // its moving surface point with the sphere, retaining the palm gate.
      if (sample.hasTip) {
        tipOffset.subVectors(ball.p, sample.previousTip).addScaledVector(sample.tipVelocity, -elapsed);
        tipTravel.subVectors(ball.v, sample.tipVelocity).multiplyScalar(duration);
        tipTravel.y -= .5 * g * duration * duration;
        const a = tipTravel.lengthSq(), b = tipOffset.dot(tipTravel);
        const c = tipOffset.lengthSq() - ball.radius ** 2, discriminant = b * b - a * c;
        if (a > 1e-10 && b < 0 && c >= 0 && discriminant >= 0) {
          const first = c / (Math.sqrt(discriminant) - b);
          if (first < alpha && Math.abs(clearance - closing * first) <= .010) alpha = first;
        }
      }
      const gap = clearance - closing * alpha;
      difference.copy(offset).addScaledVector(travel, alpha).addScaledVector(normal, -ball.radius - gap);
      if (Math.abs(gap) > .010 || difference.lengthSq() > .045 ** 2) continue;
      // A co-moving hand is acceptable only for a genuine grazing touch.
      if (closing <= 1e-6 && Math.abs(gap) > .001) continue;
      const time = alpha * duration;
      if (!best || time < best.time) best = { sample, time };
    }
    return best;
  }
  return { update, find, forSide, intercept };
}
