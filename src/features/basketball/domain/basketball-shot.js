// All launch velocities are absolute, in the court frame. Roots, hands and
// the camera may continue moving after release without changing the flight.
import { Vector3, MathUtils } from 'three';

export const GRAVITY = 9.81;
const clamp = MathUtils.clamp;
const slope = Math.tan(47 * Math.PI / 180);

function aim(from, to) {
  const v = new Vector3().subVectors(to, from);
  const time = Math.max(.6, Math.sqrt(2 * Math.max(0, v.y + Math.hypot(v.x, v.z) * slope) / GRAVITY));
  v.multiplyScalar(1 / time);
  v.y += GRAVITY * time / 2;
  return { v, time };
}

function behindBoard(a, b, hoop) {
  const board = hoop.boardCenter;
  if (!board || a.x === b.x) return false;
  const { x, y, z } = hoop.boardSize;
  const t = (board.x - (hoop.sign || 1) * x / 2 - a.x) / (b.x - a.x);
  return t > 0 && t < 1 &&
    Math.abs(a.z + t * (b.z - a.z) - board.z) < z / 2 &&
    Math.abs(a.y + t * (b.y - a.y) - board.y) < y / 2;
}

function contest(frame, hoop, ideal, side) {
  const { p, playerId, hands, players } = frame;
  const direction = ideal.clone().normalize();
  const delta = new Vector3();
  let closest = .55, sign = 1;
  for (const hand of hands || []) {
    if (hand.playerId === playerId || !hand.raised || !hand.reachable || !hand.palm) continue;
    const defender = players?.[hand.playerId];
    if (defender?.root) {
      const dx = p.x - defender.root.x, dz = p.z - defender.root.z;
      if (dx * Math.sin(defender.heading) + dz * Math.cos(defender.heading) < 0) continue;
    }
    if (behindBoard(p, hand.palm, hoop)) continue;
    delta.subVectors(hand.palm, p);
    const lateral = delta.dot(side);
    delta.addScaledVector(direction, -clamp(delta.dot(direction), 0, .70));
    const distance = delta.length();
    if (distance < closest) {
      closest = distance;
      sign = lateral > 0 ? -1 : 1;
    }
  }
  return { C: clamp((.55 - closest) / .40, 0, 1), sign };
}

// The power bar and a defender's actual hands perturb the target once.
// A make or miss is solely a consequence of the subsequent swept trajectory.
export function solveShot(frame, hoop) {
  const p0 = frame.p.clone();
  const center = hoop.center;
  const forward = new Vector3(center.x - p0.x, 0, center.z - p0.z);
  const D = forward.length();
  if (D < 1e-6) forward.set(hoop.sign || 1, 0, 0);
  else forward.divideScalar(D);
  const side = new Vector3(-forward.z, 0, forward.x);
  const H = clamp(frame.H, 0, 120);
  const E = Math.sign(H - 60) * clamp((Math.abs(H - 60) - 6) / 54, 0, 1);
  const { C, sign } = contest(frame, hoop, aim(p0, center).v, side);
  const K = clamp(D / 4, .70, 1.60);
  const target = center.clone()
    .addScaledVector(forward, K * (.55 * E - .10 * C))
    .addScaledVector(side, K * .24 * C * sign);
  const { v: v0, time } = aim(p0, target);
  const omega = side.multiplyScalar(4 * Math.PI);
  return { p0, v0, omega, target, time, D, distance: D, H, C, E };
}

export function dribbleFlight(height, vy, catchHeight, radius, restitution) {
  const impact = Math.sqrt(vy * vy + 2 * GRAVITY * Math.max(0, height - radius));
  const down = (impact + vy) / GRAVITY;
  const rebound = impact * restitution;
  const peak = radius + rebound * rebound / (2 * GRAVITY);
  const y = clamp(catchHeight, radius, Math.max(radius, peak - .005));
  const up = (rebound - Math.sqrt(Math.max(0, rebound * rebound - 2 * GRAVITY * (y - radius)))) / GRAVITY;
  return { impact, down, up, y };
}

// Solve a single bounce, including the same no-slip impulse limit as resolve().
// The outgoing ball has 35% of the spin needed for pure rolling. With shell
// inertia 2mr²/3, at most 2/5 of the remaining slip is removed on impact.
export function solveDribble(p, hand, radius, floor) {
  const target = hand.catchTarget?.clone() || p.clone();
  const vy = hand.dropVy ?? hand.launchVelocity?.y ?? -3.73;
  const { impact, down, up, y } = dribbleFlight(p.y, vy, hand.catchHeight ?? hand.catchTarget?.y ?? .85, radius, floor.e);
  target.y = y;
  const v = new Vector3(target.x - p.x, 0, target.z - p.z);
  const distance = v.length();
  const spin = .35, loss = .4 * (1 - spin);
  const limit = floor.mu * (1 + floor.e) * impact;
  const speed = distance / Math.max(.001, down + up * (1 - loss));
  const initial = loss * speed <= limit ? speed : (distance + limit * up) / Math.max(.001, down + up);
  v.setLength(initial);
  if (!hand.catchTarget && hand.launchVelocity) v.copy(hand.launchVelocity);
  v.y = vy;
  const omega = new Vector3(v.z, 0, -v.x).multiplyScalar(spin / radius);
  return { v, omega, target, time: down + up };
}
