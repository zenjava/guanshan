import { createEdgeSolver } from './snow-contact-edges.js';
import { createGuide } from './snow-contact-guide.js';
import { createParkContact } from './snow-park.js';

const G = 9.80665, MASS = 78;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const follow = (x, target, rate, dt) => x + (target - x) * (1 - Math.exp(-rate * dt));
const approach = (x, target, delta) => x + clamp(target - x, -delta, delta);

function readTerrain(state, q, n) {
  state.s = q.s;
  state.d = q.d;
  state.surfaceY = q.y;
  state.routeYaw = q.yaw;
  state.slope = q.slope;
  state.bank = q.bank;
  state.curvature = q.curvature;
  state.width = q.width;
  state.scale = q.scale;
  state.segment = q.segment;
  state.lane = q.lane;
  state.depth = q.depth;
  state.packed = q.packed;
  const sin = Math.sin(q.yaw), cos = Math.cos(q.yaw);
  const grade = Math.tan(q.slope), bank = Math.tan(q.bank);
  n.y = 1 / Math.sqrt(1 + grade * grade + bank * bank);
  n.x = (sin * grade - cos * bank) * n.y;
  n.z = (-cos * grade - sin * bank) * n.y;
}

function setVelocity(state, yaw, speed, n) {
  const sx = Math.sin(yaw), cz = Math.cos(yaw);
  const pitch = Math.atan2(n.x * sx - n.z * cz, n.y);
  const horizontal = speed * Math.cos(pitch);
  state.vx = sx * horizontal;
  state.vz = -cz * horizontal;
  state.vy = -Math.sin(pitch) * speed;
  state.speed = speed;
  state.yaw = yaw;
  state.airPitch = pitch;
  state.airRoll = Math.asin(clamp(n.x * cz + n.z * sx, -1, 1));
}

function fall(s, cause) {
  if (s.fallen) return;
  s.fallen = true;
  s.fallTime = 0;
  s.charge = 0;
  s.fallCause = cause;
  s.falls++;
  s.impact = 1;
}

function deflect(s, nx, nz, kind) {
  const closing = -nx * s.vx - nz * s.vz;
  if (closing <= 0) return;
  const loss = closing > 3.4 ? .44 : .78;
  s.vx = (s.vx + 1.24 * nx * closing) * loss;
  s.vz = (s.vz + 1.24 * nz * closing) * loss;
  s.vy *= loss;
  s.impact = clamp(s.impact + closing * .17);
  s.lastCollision = kind;
  if (closing > 3.4) fall(s, kind);
}

// Fences are finite spans in course coordinates, with a two-sided capsule
// around the net. Snow beyond an unguarded edge remains accessible.
function guardrail(route, s, q) {
  if (!route.barrier || Math.abs(q.d) < q.width * .5 + .3 || s.y > q.y + 1.12) return false;
  const side = Math.sign(q.d), limit = route.barrier(q.s, side, s.plan);
  const penetration = Math.abs(q.d) - limit;
  const reach = .36 + .38 * Math.abs(Math.sin(s.boardYaw - q.yaw));
  if (Math.abs(penetration) > reach) return false;
  const direction = s.d * side < limit ? -1 : 1;
  const nx = Math.cos(q.yaw) * side * direction, nz = Math.sin(q.yaw) * side * direction;
  const distance = reach - direction * penetration;
  s.x += nx * distance;
  s.z += nz * distance;
  deflect(s, nx, nz, q.s >= 4240 && q.s <= 4320 ? 'bridge' : 'net');
  return true;
}

// Sweep the body and both ends of each blade. A single centre ray would
// miss sideways ski tips when checking speed and clip through narrow trunks.
function obstacleProbe(forest) {
  let t, nx, nz, kind;
  function scan(dx, dz, x, z, r, y) {
    const c = forest.sweep(x, z, x + dx, z + dz, r, y);
    if (!c || c.t >= t || c.nx * dx + c.nz * dz >= 0) return;
    t = c.t;
    nx = c.nx;
    nz = c.nz;
    kind = c.kind;
  }
  return function move(s, dt) {
    const dx = s.vx * dt, dz = s.vz * dt;
    t = 2;
    if (forest) {
      scan(dx, dz, s.x, s.z, .34, s.y);
      const single = s.board === 'snowboard';
      for (const b of s.boards) {
        const length = single ? .68 : .77, r = single ? .15 : .095;
        const run = Math.cos(b.slope) * length, drop = Math.sin(b.slope) * length;
        const x = Math.sin(b.yaw) * run, z = -Math.cos(b.yaw) * run;
        scan(dx, dz, b.x + x, b.z + z, r, b.y - drop);
        scan(dx, dz, b.x - x, b.z - z, r, b.y + drop);
      }
    }
    if (t > 1) {
      s.x += dx;
      s.z += dz;
      return false;
    }
    s.x += dx * t + nx * .025;
    s.z += dz * t + nz * .025;
    deflect(s, nx, nz, kind);
    return true;
  };
}

export function createSnowContact({ route, surface, forest, env, forces = {} }) {
  const s = {}, n = {}, ground = {}, oldSnow = {};
  const guide = createGuide(route);
  const edges = createEdgeSolver(route, surface);
  const move = obstacleProbe(forest);
  const park=route.park?createParkContact(route.park):null;
  let single, jumpHeld, phase, carveEdge, edgeRate, bodyRate, rollRate, pitchRate, turnSide, brakeTime;
  const friction = forces.friction !== false, plastic = forces.plasticity !== false;

  function reset({ s: start = 0, d = 0, board = 'ski', foot = 1, plan = {}, speed = 0 } = {}) {
    single = board === 'snowboard';
    jumpHeld = false;
    phase = carveEdge = edgeRate = bodyRate = rollRate = pitchRate = brakeTime = 0;
    turnSide = single ? foot : 1;
    const q = route.at(start, d, plan, ground);
    Object.assign(s, {
      board, foot, plan, x: q.x, y: q.y, z: q.z, boardYaw: q.yaw,
      edge: 0, lean: 0, crouch: .15, charge: 0, impact: 0, slip: 0, lateralSlip: 0,
      pressureL: 0, pressureR: 0, wedge: 0, skidAngle: 0, takeoff: 0,
      drive: 0, tuck: 0, brake: 0, pole: 0, polePhase: 0, unstable: 0, steer: 0, check: 0,
      grounded: true, airTime: 0, lastAirTime: 0, clearance: 0, landingSpeed: 0,
      touchdownDelay: 0, lateSki: 0,
      parked: speed <= 0, fallen: false, fallTime: 0, falls: 0, fallCause: '', lastCollision: '',
      targetSpeed: 0, brakeForce: 0, turnForce: 0, gripLimit: 0, dragForce: 0,
    });
    readTerrain(s, q, n);
    s.normalLoad = n.y;
    setVelocity(s, q.yaw, Math.max(0, speed), n);
    guide.reset(d);
    park?.reset();
    edges.configure(s);
    edges.solve(s, n, 1 / 120);
    return s;
  }

  function controls(dt, input) {
    s.takeoff = Math.max(0, s.takeoff - dt * 3.4);
    s.touchdownDelay = Math.max(0, s.touchdownDelay - dt);
    s.impact *= Math.exp(-dt * 5.7);
    s.unstable *= Math.exp(-dt * 1.8);
    if (s.fallen) {
      s.fallTime += dt;
      if (s.fallTime >= 2.8 && s.grounded) {
        s.fallen = false;
        s.fallTime = 0;
        guide.reset(s.d);
        if (s.speed < .3) setVelocity(s, s.routeYaw, 0, n);
      }
    }
    const drive = s.fallen ? 0 : clamp(input.drive || 0, -1, 1);
    s.steer = s.fallen ? 0 : clamp(input.steer || 0, -1, 1);
    const held = !!input.jump && !s.fallen;
    if (drive > .02 || Math.abs(s.steer) > .02 || held) s.parked = false;
    s.drive = follow(s.drive, drive, 12, dt);
    s.tuck = follow(s.tuck, input.tuck && !s.fallen ? 1 : 0, 7, dt);
    brakeTime = input.brake ? brakeTime + dt : 0;
    s.brake = follow(s.brake, input.brake ? 1 : Math.max(0, -drive) * .58, 10, dt);
    if (s.grounded && held) s.charge = clamp(s.charge + dt / .62);
    if (jumpHeld && !held && s.grounded && !s.fallen && s.charge > 0) {
      const impulse = (single ? 1.9 : 2.05) + s.charge * 2.32;
      s.vx += n.x * impulse;
      s.vy += n.y * impulse;
      s.vz += n.z * impulse;
      s.grounded = false;
      s.takeoff = 1;
      s.airTime = s.charge = s.normalLoad = 0;
    }
    jumpHeld = held;
    const compression = .12 + .52 * s.tuck + .42 * s.charge + .18 * Math.abs(s.edge)
      + .19 * s.brake + .6 * s.impact + .09 * Math.max(0, s.normalLoad - 1) - .24 * s.takeoff;
    s.crouch = follow(s.crouch, clamp(compression), 13, dt);
  }

  function onSlope(dt, input, ax, ay, az) {
    // At a standstill the sidecut cannot make a turn. Step the unweighted
    // skis around, also allowing a stopped uphill-facing rider to push off.
    if (!s.parked && !s.fallen && !input.brake && s.speed < .8) {
      const error = Math.atan2(Math.sin(s.routeYaw - s.yaw), Math.cos(s.routeYaw - s.yaw));
      const faceSlope = Math.abs(s.steer) < .03 && (s.drive > .01 || input.assist !== false);
      const pivot = faceSlope ? clamp(error * 3.5, -1.8, 1.8) : 1.85 * s.steer;
      s.yaw += pivot * (1 - s.speed / .8) * dt;
    }
    const v = s.speed, sy = Math.sin(s.yaw), cy = Math.cos(s.yaw);
    const pitch = Math.atan2(n.x * sy - n.z * cy, n.y);
    const cosPitch = Math.cos(pitch);
    const fx = sy * cosPitch, fy = -Math.sin(pitch), fz = -cy * cosPitch;
    // f x n is the tangent pointing across the skis to the rider's right.
    const rx = fy * n.z - fz * n.y, ry = fz * n.x - fx * n.z, rz = fx * n.y - fy * n.x;
    const along = fx * ax + fy * ay + fz * az;
    const cross = rx * ax + ry * ay + rz * az;
    const normal = G * s.normalLoad;
    const assist = input.assist !== false && !s.fallen;
    const radius = single ? 14.3 : 17.2;
    const flex = 1 + clamp((s.bend - .006) * 7.5, -.05, .12);
    const sidecut = v * v * flex / radius;
    const pivot = single ? .32 : .4;
    const leverage = sidecut + pivot * v;
    const effort = guide.request(s, assist, s.steer, v * cosPitch, cross, leverage, dt);
    const demand = Math.asin(clamp(effort, -.9, .9)) * (1 - .57 * s.brake);
    // Unload before changing from toe to heel edge. The outer leg of a
    // parallel turn can transfer load more rapidly between independent skis.
    const switching = demand * carveEdge < 0;
    const response = single ? (switching ? 10 : 14) : 18;
    edgeRate += (response * response * (demand - carveEdge) - 1.76 * response * edgeRate) * dt;
    carveEdge = clamp(carveEdge + edgeRate * dt, -1.13, 1.13);
    if (Math.abs(carveEdge) > .065 && s.brake < .2) turnSide = Math.sign(carveEdge);
    const bite = Math.sin(carveEdge);
    const release = single && switching ? clamp(1 - Math.abs(edgeRate) * .075, .51, 1) : 1;
    const shear = normal * s.grip * (.51 + 1.16 * Math.abs(bite)) * release;
    const toe = bite * pivot / 3.8;
    // Sidecut and the impulse required to cancel cross-edge motion compete
    // for the same finite snow shear budget. Beyond it the ski washes out.
    const lateralSpeed = v * Math.sin(toe);
    const requested = sidecut * bite + lateralSpeed * 3.8 + .65 * s.yawMoment;
    const sideForce = clamp(requested, -shear, shear);
    const wash = Math.abs(requested - sideForce);
    const slide = clamp(wash / Math.max(3, shear));
    s.unstable = Math.max(s.unstable, slide * clamp((v - 9) / 14));
    const mu = friction ? single ? .060 : .054 : 0;
    const loss = normal * (mu + (plastic ? s.snowDrag : 0));
    const skidLoss = plastic ? Math.abs(sideForce) * (.29 * Math.abs(toe) + .28 * slide) : 0;
    const deepSnow = clamp((Math.abs(s.d) - s.width * .5) / 6);
    const soft = plastic ? deepSnow * (.027 * v * v + 2.3 * clamp(v / 3)) : 0;
    const canPush = v < 4.8 && s.drive > 0 && !input.brake && !s.fallen;
    phase = canPush ? (phase + dt * (single ? 1.14 : 1.32)) % 1 : 0;
    s.polePhase = phase;
    s.pole = canPush ? Math.sin(Math.PI * phase) ** 2 : 0;
    const push = s.pole * s.drive * (single ? 3.6 : 4.8) * clamp((4.8 - v) * .65);
    const coast = along - loss - skidLoss - soft + push;
    const check = assist ? clamp(coast + (v - s.targetSpeed) * 1.65, 0, 8) : 0;
    s.check = follow(s.check, check, 8, dt);
    const maxBrake = normal * (single ? 1.29 : 1.24) * clamp(s.grip, .74, 1.05);
    const frictionDemand = s.fallen ? 1.03 * normal : Math.max(s.brake * maxBrake, s.check);
    const braking = Math.min(maxBrake, frictionDemand);
    const power = clamp(braking / Math.max(1, maxBrake));
    const steeringLoss = clamp(1 - .7 * power * power, .24, 1);
    const applied = sideForce * steeringLoss;
    s.brakeForce = braking * MASS;
    s.turnForce = applied * MASS;
    s.gripLimit = shear * MASS;
    // On skis the tails spread before both blades rotate into a hockey
    // stop. A snowboard uses one broadside skid throughout.
    const parallel = single ? 1 : clamp((brakeTime - .23) * 2.35) * clamp((v - 1) / 3);
    const wedge = single ? 0 : (1 - parallel) * Math.min(.18, .115 * s.brake + .11 * power);
    s.wedge = follow(s.wedge, wedge, 13, dt);
    const skid = toe + turnSide * (.28 * slide + power * (single ? .65 : .2)
      + parallel * s.brake * (single ? .67 : 1.02));
    s.skidAngle = approach(s.skidAngle, clamp(skid, -1.4, 1.4), dt * (single ? 3 : 4.2));
    // A transverse stop bites with the uphill edge. That pressure supports
    // braking, not a second turn acceleration in the carving direction.
    const stopEdge = s.brake * Math.sin(s.skidAngle) * parallel;
    s.edge = clamp(carveEdge + .56 * stopEdge, -1.13, 1.13);
    s.lateralSlip = -v * Math.sin(s.skidAngle);
    s.slip = Math.abs(s.lateralSlip) + v * Math.sin(s.wedge);
    const lean = clamp(Math.atan2(applied, Math.max(3, normal)) + .075 * s.edge + .19 * stopEdge, -.97, .97);
    bodyRate += (145 * (lean - s.lean) - 20 * bodyRate) * dt;
    s.lean += bodyRate * dt;
    // The normal steering impulse rotates tangent velocity without doing
    // work. Only friction, skid and drag take energy out of the turn.
    let speed = Math.max(0, v + (coast - braking) * dt);
    if (speed < .12 && (input.brake || input.drive < -.5 || s.parked)) {
      speed = 0;
      s.parked = true;
    }
    if (s.parked) speed = 0;
    const rotation = clamp((cross + applied) * dt / Math.max(.72, v), -.18, .18);
    const forward = speed * Math.cos(rotation), sideways = speed * Math.sin(rotation);
    s.vx = fx * forward + rx * sideways;
    s.vy = fy * forward + ry * sideways;
    s.vz = fz * forward + rz * sideways;
    s.airPitch = pitch;
    s.airRoll = Math.asin(clamp(n.x * cy + n.z * sy, -1, 1));
    return speed;
  }

  function flight(dt, ax, ay, az) {
    s.airTime += dt;
    s.normalLoad = s.slip = s.lateralSlip = s.pole = s.polePhase = s.turnForce = s.brakeForce = 0;
    s.vx += ax * dt;
    s.vy += ay * dt;
    s.vz += az * dt;
    s.y += s.vy * dt;
    const inertia = 1 + .48 * s.tuck;
    const horizontal = Math.hypot(s.vx, s.vz);
    // In a standing hop the flight vector can be vertical. Keep the base
    // near the landing slope so a neutral hop has a level touchdown.
    const slope = Math.atan2(n.x * Math.sin(s.yaw) - n.z * Math.cos(s.yaw), n.y);
    const targetPitch = slope + clamp(Math.atan2(-s.vy, horizontal) - slope, -.42, .42)
      * clamp(horizontal / 5) + .22 * s.drive;
    const targetRoll = .37 * s.steer;
    pitchRate += (22 * inertia * (targetPitch - s.airPitch) - 7 * pitchRate) * dt;
    rollRate += (27 * inertia * (targetRoll - s.airRoll) - 8 * rollRate) * dt;
    s.airPitch += pitchRate * dt;
    s.airRoll += rollRate * dt;
    s.skidAngle = follow(s.skidAngle, .71 * s.steer, 2.65 * inertia, dt);
    s.edge = follow(s.edge, .28 * s.steer, 4, dt);
    carveEdge = s.edge;
    edgeRate *= Math.exp(-dt * 10);
    s.lean = follow(s.lean, targetRoll, 5, dt);
  }

  function land(closing) {
    const yaw = s.yaw + s.skidAngle;
    const pitch = Math.atan2(n.x * Math.sin(yaw) - n.z * Math.cos(yaw), n.y);
    const bank = Math.asin(clamp(n.x * Math.cos(yaw) + n.z * Math.sin(yaw), -1, 1));
    const lean = Math.sin(s.airRoll - bank);
    const delay = Math.abs(lean) * (single ? .26 : .4) / Math.max(1, closing);
    // Roll determines which ski bears the initial impact. Do not write a
    // second trail until the elevated ski has reached the snow.
    s.touchdownDelay = single ? 0 : clamp(delay - 1 / 240, 0, .18);
    s.lateSki = -Math.sign(lean);
    const mismatch = Math.abs(s.airPitch - pitch) + .55 * Math.abs(s.skidAngle);
    const severity = closing + Math.max(0, mismatch - .21) * 5.3 + Math.max(0, delay - .045) * 9;
    const limit = 7.25 + 1.42 * s.crouch;
    s.lastAirTime = s.airTime;
    s.landingSpeed = closing;
    s.grounded = true;
    s.airTime = s.clearance = 0;
    s.impact = clamp(severity / limit);
    s.unstable = clamp((severity - limit * .59) / (limit * .41));
    if (severity > limit) fall(s, 'landing');
    s.normalLoad = 1 + Math.min(2.2, closing * .34);
    pitchRate = rollRate = 0;
  }

  function step(dt, input = {}) {
    if (!(dt > 0)) return s;
    controls(dt, input);
    const wind = env?.wind;
    const ux = s.vx - (wind?.x || 0), uy = s.vy - (wind?.y || 0), uz = s.vz - (wind?.z || 0);
    // Retain the original aerodynamic calibration for existing run records.
    // 2650 m is the density reference, independent of the atlas datum.
    const rho = 1.225 * Math.exp(-(s.y + 2650) / 8500);
    const area = (single ? .545 : .505) - .255 * s.tuck - .052 * Math.max(0, s.drive);
    const drag = forces.drag === false ? 0 : .5 * rho * area * Math.hypot(ux, uy, uz) / MASS;
    const ax = -drag * ux, ay = -G - drag * uy, az = -drag * uz;
    s.dragForce = MASS * drag * Math.hypot(ux, uy, uz);
    let speed;
    const oldY=s.y;
    if (s.grounded) speed = onSlope(dt, input, ax, ay, az);
    else flight(dt, ax, ay, az);
    const oldX=s.x,oldZ=s.z;
    let collided = move(s, dt);
    let sample = route.sample(s.x, s.z, s.plan, ground);
    if (guardrail(route, s, sample)) {
      collided = true;
      sample = route.sample(s.x, s.z, s.plan, ground);
    }
    if(park&&park.step(s,sample,dt,oldX,oldZ,oldY))collided=true;
    readTerrain(s, sample, n);
    const snowTop = s.surfaceY + (s.grounded || !surface ? 0 : surface.sample(s.x, s.z, oldSnow).offset);
    // The guide has no access to this constraint. At a convex crest a
    // negative support reaction releases the rider into a ballistic arc.
    const out = s.vx * n.x + s.vy * n.y + s.vz * n.z;
    if (s.grounded) {
      const required = -(ax * n.x + ay * n.y + az * n.z) - out / dt;
      if (!collided && required < -.18 && speed > 1) {
        s.grounded = false;
        s.y = s.surfaceY + Math.max(.001, out * dt * .5);
        s.normalLoad = 0;
        s.airTime = dt;
        s.charge = 0;
      } else {
        s.normalLoad = follow(s.normalLoad, clamp(required / G, .04, 3.5), 27, dt);
        s.y = s.surfaceY;
        if (collided) speed = Math.hypot(s.vx - n.x * out, s.vy - n.y * out, s.vz - n.z * out);
      }
    } else if (s.y <= snowTop && out <= 0) {
      land(-out);
      speed = Math.hypot(s.vx - n.x * out, s.vy - n.y * out, s.vz - n.z * out);
      speed *= 1 - .07 * s.unstable;
      s.y = s.surfaceY;
    }
    if (s.grounded) {
      const yaw = speed > .001 ? Math.atan2(s.vx - n.x * out, -s.vz + n.z * out) : s.yaw;
      setVelocity(s, yaw, speed, n);
    } else {
      s.speed = Math.hypot(s.vx, s.vy, s.vz);
      if (Math.hypot(s.vx, s.vz) > .05) s.yaw = Math.atan2(s.vx, -s.vz);
      s.clearance = Math.max(0, s.y - snowTop);
    }
    s.boardYaw = s.yaw + s.skidAngle;
    edges.solve(s, n, dt);
    return s;
  }

  reset();
  return { state: s, reset, step,park, dispose() { s.boards.length = 0; } };
}
