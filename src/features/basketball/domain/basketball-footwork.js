import { confinePlayer } from './court-layout.js';

// Both the runner and the hand forecasting a return use this court step.
// Recompute velocity from displacement so a sideline stops only the blocked axis.
export function stepCourtStride(p, v, x, z, acceleration, dt) {
  const dx = x - v.x, dz = z - v.z;
  const fraction = Math.min(1, acceleration * dt / (Math.hypot(dx, dz) || 1));
  const previousX = p.x, previousZ = p.z;
  p.x += (v.x + fraction * dx) * dt;
  p.z += (v.z + fraction * dz) * dt;
  confinePlayer(p);
  v.x = (p.x - previousX) / dt;
  v.z = (p.z - previousZ) / dt;
}

export function adjustReceivingStride(actor, ball, remaining, limitSpeed) {
  if (!actor.attacking || ball.ownerId || ball.phase !== 'dribble' || !ball.catchPoint || remaining <= 0) return;
  const { root, velocity, targetVelocity: desired, heading } = actor;
  const running = actor.sprinting || Math.hypot(ball.v.x, ball.v.z) > 2.2;
  const stopping = !desired.x && !desired.z;
  if (stopping && !velocity.x && !velocity.z) return;
  if (!running && (actor.shot || stopping || remaining > .1)) return;

  const { x, y, z } = ball.catchPoint;
  const side = (ball.catchHand === 'L' ? 1 : -1) * (y < .60 ? .30 : y < .76 ? .345 : .332);
  const front = y < .60 ? .39 : y < .76 ? .263 : .29;
  const c = Math.cos(heading), s = Math.sin(heading);
  const stride = running ? desired : velocity;
  const dx = x - root.x - stride.x * remaining - c * side - s * front;
  const dz = z - root.z - stride.z * remaining + s * side - c * front;
  const miss = Math.hypot(dx, dz);
  const reach = running ? .23 : .12;
  if (miss <= reach) return;

  const correction = Math.min(running ? 2 * limitSpeed : .75, (miss - reach) / remaining) / miss;
  if (stopping) {
    // Carry only existing momentum toward a gather. The runner can stop
    // short and reach out without reversing direction or pulling the ball.
    const projection = (dx * velocity.x + dz * velocity.z) / (velocity.x ** 2 + velocity.z ** 2);
    const carry = Math.max(0, Math.min(1, correction * projection));
    desired.set(velocity.x * carry, 0, velocity.z * carry);
  } else {
    desired.x += dx * correction;
    desired.z += dz * correction;
    desired.clampLength(0, limitSpeed);
  }
}
