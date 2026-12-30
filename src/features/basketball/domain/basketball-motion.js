import { Quaternion, Vector3 } from 'three';
import { GRAVITY } from './basketball-shot.js';
import { floorMaterial, resolve, sweep } from './basketball-collision.js';
import { createSensors } from './basketball-sensors.js';

export const HZ = 120;
export const DT = 1 / HZ;

function exitTime(position, speed, limit) {
  if (Math.abs(position) > limit) return 0;
  return speed ? (Math.sign(speed) * limit - position) / speed : Infinity;
}

export function createMotion(layout, geometry, ball, mass, emit, defense) {
  const { p, v, omega, q, radius } = ball;
  const axis = new Vector3(), rotation = new Quaternion();
  const sensors = createSensors(layout);
  const contacts = new Map();
  let closed = false, resting = 0;

  function reset() {
    sensors.reset();
    contacts.clear();
    closed = false;
    resting = 0;
  }

  function spin(time) {
    const speed = omega.length();
    if (speed < 1e-8) return;
    axis.copy(omega).divideScalar(speed);
    rotation.setFromAxisAngle(axis, speed * time);
    q.premultiply(rotation).normalize();
  }

  function advance(time, g) {
    p.addScaledVector(v, time);
    p.y -= .5 * g * time * time;
    v.y -= g * time;
    spin(time);
  }

  function impact(hits, elapsed) {
    if (ball.phase === 'shot') defense?.endShot();
    const vBefore = v.clone(), omegaBefore = omega.clone();
    let representative, strength = 0;
    const impulse = new Vector3();
    // Adjacent tube segments may meet at one physical point. Solve the
    // manifold in stable order, with one aggregate replay/sound event.
    for (let iteration = 0; iteration < (hits.length === 1 ? 1 : 4); iteration++) {
      for (const hit of hits) {
        const contact = resolve(ball, hit, radius, mass, iteration === 0);
        if (!contact) continue;
        impulse.add(contact.impulse);
        // Ground contact settles a shot even on a simultaneous base impact.
        if (contact.strength > strength && representative?.shape.type !== 'floorHit') {
          representative = hit;
          strength = contact.strength;
        }
      }
    }
    if (representative) {
      const { normal, shape } = representative;
      const floor = shape.type === 'floorHit';
      const point = p.clone().addScaledVector(normal, -radius);
      const outside = floor && (point.x < 0 || point.x > layout.halfLength || Math.abs(point.z) > layout.halfWidth);
      const previous = contacts.get(shape.id);
      const time = ball.tick - 1 + elapsed * HZ;
      contacts.set(shape.id, time);
      if (previous === undefined || time - previous > 1.01 || strength > .15) {
        emit(shape.type, elapsed, {
          hoopId: shape.hoopId, colliderId: shape.id, point, normal: normal.clone(), outside,
          vBefore, omegaBefore, impulse, strength,
        });
      }
      if (floor) {
        if (outside || ball.phase === 'shot') closed = true;
        if (ball.phase === 'dribble') {
          ball.bounces++;
          // Use the actual outgoing velocity, including tangential friction,
          // to update where the receiver must meet the ascending ball.
          if (ball.catchPoint && v.y > 0) {
            const targetY = Math.min(ball.catchPoint.y, radius + v.y * v.y / (2 * GRAVITY));
            const up = (v.y - Math.sqrt(Math.max(0, v.y * v.y - 2 * GRAVITY * (targetY - radius)))) / GRAVITY;
            ball.catchPoint.copy(p).addScaledVector(v, up).setY(targetY);
            ball.catchTick = Math.round(time + up * HZ);
          }
        }
      }
    }
    for (const hit of hits) {
      if (hit.shape.type === 'floorHit') {
        p.y = radius;
        if (Math.abs(v.y) < 1e-7) v.y = 0;
      } else {
        p.addScaledVector(hit.normal, Math.max(0, .000005 - hit.gap));
      }
    }
  }

  function roll(time) {
    // Static support does not imply no slip. Transfer momentum to spin with
    // the same inertia as impact(), instead of creating rolling energy.
    const x = v.x + radius * omega.z, z = v.z - radius * omega.x;
    const slip = Math.hypot(x, z);
    const friction = floorMaterial.mu * GRAVITY;
    const slideTime = Math.min(time, .4 * slip / friction);
    if (slip > 0) {
      const dv = friction * slideTime / slip;
      v.x -= dv * x;
      v.z -= dv * z;
      omega.x += 1.5 * dv * z / radius;
      omega.z -= 1.5 * dv * x / radius;
    }
    const speed = Math.hypot(v.x, v.z);
    const factor = speed > 0 ? Math.max(0, 1 - .6 * (time - slideTime) / speed) : 1;
    v.x *= factor;
    v.z *= factor;
    omega.x *= factor;
    omega.z *= factor;
    omega.y *= Math.exp(-5 * time);
  }

  // All times inside this solver are seconds since the last integer tick.
  // A catch truncates free flight, leaving the controller to handle the
  // remainder under the palm constraint.
  function interval(elapsed, duration, depth, findHand, attach) {
    const end = elapsed + duration;
    let loops = 0;
    while (end - elapsed > 1e-10) {
      if (++loops > 8) {
        if (depth >= 2) {
          ball.phase = 'dead';
          v.set(0, 0, 0);
          omega.set(0, 0, 0);
          ball.controllerId = ball.ownerId = ball.hand = null;
          emit('physicsFault', elapsed, { reason: 'contactLimit' });
          return true;
        }
        const half = (end - elapsed) / 2;
        return interval(elapsed, half, depth + 1, findHand, attach) ||
          interval(elapsed + half, half, depth + 1, findHand, attach);
      }
      const g = p.y <= radius + 1e-8 && v.y === 0 ? 0 : GRAVITY;
      const remaining = end - elapsed;
      const hit = sweep(ball, remaining, geometry, g);
      const exit = Math.min(exitTime(p.x, v.x, layout.outerHalfLength), exitTime(p.z, v.z, layout.outerHalfWidth));
      const limit = Math.min(hit?.time ?? remaining, exit);
      const hand = !closed && findHand?.(elapsed, limit, g);
      // The defender has an independent sweep. A catch, an out-of-bounds
      // crossing or a solid surface reached first truncates the open path.
      const touch = !closed && defense?.find(elapsed, hand ? hand.time : limit, g);
      const intercepted = touch && (!hand || touch.time < hand.time) &&
        (!hit || touch.time < hit.time) && touch.time < exit;
      const travel = intercepted ? touch.time : hand ? hand.time : limit;
      const gate = !closed && ball.phase === 'shot' && sensors.observe(ball, travel, g);
      if (gate) {
        advance(gate.time, g);
        emit('hoopPassed', elapsed + gate.time, { hoopId: gate.hoopId });
        closed = true;
      }
      advance(travel - (gate ? gate.time : 0), g);
      if (!g) roll(travel);
      elapsed += travel;
      if (intercepted) {
        defense.deflect(touch, elapsed);
        closed = true;
        // Finish the step with the new velocity, never reattach or score.
        continue;
      }
      if (hand) {
        attach(hand, elapsed);
        return true;
      }
      if (exit <= limit && exit < remaining) {
        emit('outOfBounds', elapsed, { reason: 'apron' });
        closed = true;
        ball.phase = 'dead';
        ball.ownerId = ball.controllerId = ball.hand = null;
        v.set(0, 0, 0);
        omega.set(0, 0, 0);
        return true;
      }
      if (!hit) break;
      impact(hit.hits, elapsed);
    }
    return false;
  }

  function move(settled, findHand, attach, start = 0) {
    if (settled) closed = true;
    // A defender can swipe a stationary loose ball even after the attacker's
    // recovery window has closed. Sleeping only suppresses passive motion.
    if (!ball.sleeping || findHand || (!closed && defense?.active)) {
      interval(start, DT - start, 0, findHand, attach);
    }
    const quiet = !ball.ownerId && p.y <= radius + 1e-8 && v.lengthSq() < .04 ** 2 && omega.lengthSq() < .5 ** 2;
    resting = quiet ? resting + 1 : 0;
    if (resting >= 24) {
      v.set(0, 0, 0);
      omega.set(0, 0, 0);
      ball.sleeping = true;
    }
  }

  return { reset, move, spin, updateNet: () => sensors.updateNet(ball, DT) };
}
