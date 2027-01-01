import { clamp, smoothstep } from '../../../engine/core/scalars.js';

const { abs, atan, exp, hypot, max, min, PI, sin, sqrt } = Math;

// Route-constrained point mass. SI units, positive roll lowers the +Z wing.
// See docs/birds.md for the measured anchors vs. animation parameters.
export function flightState(index) {
  return { phase: index * 2.9, power: 1, glide: false, roll: 0, speed: 0, airspeed: 0 };
}

export function advanceSwallow(state, dt, tangent, ahead, windX, windZ, distance, remaining) {
  const departing = distance < 4;
  const braking = remaining < 5;
  // Change in horizontal direction per metre, including the slope projection.
  const curvature = (tangent.x * ahead.z - tangent.z * ahead.x) / 1.5;
  const turn = smoothstep(distance, 0, 1.8) * smoothstep(remaining, 0, 1.8);
  const steps = Math.ceil(dt * 120);
  let travel = 0;
  for (let i = 0; i < steps; i++) {
    const h = dt / steps;
    const v = state.speed;
    const air = hypot(v * tangent.x - windX, v * tangent.y, v * tangent.z - windZ);
    state.airspeed = air;
    const bank = clamp(atan(v * v * curvature / 9.81), -1.105, 1.105) * turn;
    state.roll += (bank - state.roll) * (1 - exp(-11 * h));

    // Hysteresis prevents switching between a power stroke and a glide each frame.
    // Headwinds and steep climbs require extra effort to keep making progress.
    const deficit = max(0, 7.5 - v);
    if (departing || braking || air < 8.6 || v < 6.8) state.glide = false;
    else if (v > 7.5 && (air > 9.55 || (abs(bank) > .85 && air > 9.1) || (tangent.y < -.13 && air > 9)))
      state.glide = true;
    state.power += ((state.glide ? 0 : 1) - state.power) * (1 - exp(-31 * h));
    const hz = 7.55 + .085 * (clamp(air, 4, 14) - 8.8) ** 2;
    state.phase = (state.phase + h * 2 * PI * hz) % (2 * PI);

    const thrust = state.power * (4.3 + 1.45 * max(0, 9.5 - air, 2.5 * deficit) + 7 * max(0, tangent.y));
    const drag = .038 * air ** 2 + 1.45 * sin(state.roll) ** 2;
    const next = v + h * (thrust - drag - 9.81 * tangent.y);
    // Limit groundspeed in tight bends; reserve enough runway to flare at 9 m/s².
    const limit = min(13.1, sqrt(22 / max(.01, abs(curvature))));
    const approachLimit = sqrt(1 + 18 * max(0, remaining - travel));
    const cruise = clamp(next, departing ? 1.56 : 3.2, max(limit, v - 12 * h));
    state.speed = min(approachLimit, braking ? v + h * 2 : cruise);
    travel += state.speed * h;
  }
  return travel;
}
