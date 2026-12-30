// The guide can only ask the rider to edge or skid. It never advances s,
// rotates the velocity or supplies power. All force limits are in the solver.
import {chuteProfile} from './snow-route.js';
const cruise = [12.6, 18.15, 15.05, 17.25, 15.25, 15.75];
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// These are ceilings for the optional skid assist, never velocity changes.
// The grade and snow create the acceleration. As the merge approaches
// reserve enough distance to lose the excess energy before the next turn.
function chuteLimit(state) {
  const run = (state.s - chuteProfile.start) * state.scale;
  const extra = 1.45 * state.tuck + .55 * Math.max(0, state.drive);
  const entry = 18.15 + extra;
  const exit = 17.25 + extra;
  const acceleration = Math.sqrt(entry * entry + 7.6 * Math.max(0, run - 105));
  const braking = Math.sqrt(exit * exit + 7 * Math.max(0, chuteProfile.length - run - 18));
  return Math.min(acceleration, 34 + extra, braking);
}

export function createGuide(route) {
  const near = {}, far = {};
  let offset = 0;

  function reset(d) {
    offset = d;
  }

  function request(state, assist, steer, horizontal, lateralForce, turnPower, dt) {
    state.targetSpeed = 0;
    if (!assist) {
      offset = state.d;
      return steer;
    }
    const scale = Math.max(.1, state.scale);
    // The first look-ahead compensates boot/edge response time. The second
    // allows a speed check before entering a tightening bend.
    const horizon = Math.max(2, state.speed * .18) / scale;
    const p = route.at(state.s + horizon, 0, state.plan, near);
    const q = route.at(state.s + Math.max(9, state.speed * 1.65) / scale, 0, state.plan, far);
    const width = Math.min(state.width, q.width);
    const room = Math.max(2, width * .5 - 3.2);
    // Keep the chosen line for a while after release. Recentring is gradual
    // and manual cross-slope travel takes priority when steering.
    const manual = Math.abs(steer);
    const transverse = steer * Math.min(8.5, horizontal * .51);
    const outward = steer * offset > 0 ? clamp((room - Math.abs(offset)) / 4, 0, 1) : 1;
    const rate = transverse * outward - offset * (1 - manual) * .26;
    offset = clamp(offset + rate * dt, -room, room);
    const error = clamp(offset - state.d, -6, 6);
    const yawError = Math.atan2(Math.sin(state.yaw - state.routeYaw), Math.cos(state.yaw - state.routeYaw));
    const drift = horizontal * Math.sin(yawError);
    const curvature = .30 * state.curvature + .70 * p.curvature;
    const radiusFactor = Math.max(.5, 1 - curvature * state.d);
    const centripetal = horizontal * horizontal * curvature * Math.cos(yawError) / radiusFactor;
    const correction = 1.38 * error + 2.25 * (rate - drift);
    const steerDemand = centripetal + correction - lateralForce;
    const peak = Math.max(.0001, Math.abs(curvature) / radiusFactor, .84 * Math.abs(q.curvature));
    const confidence = clamp(.85 + .15 * state.grip, .76, 1.06);
    const corner = Math.sqrt((7.65 + .7 * state.tuck) * confidence / peak);
    const intent = 1 + .16 * state.tuck + .14 * Math.max(0, state.drive) + .055 * manual;
    const speed = state.lane === 'black' ? chuteLimit(state)
      : (state.lane === 'blue' ? 15.1 : cruise[state.segment]) * intent;
    state.targetSpeed = Math.min(speed, corner);
    return clamp(steerDemand / Math.max(.5, turnPower), -1, 1);
  }

  return { reset, request };
}
