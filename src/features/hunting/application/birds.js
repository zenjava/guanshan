import { clamp, lerp, smoothstep } from '../../../engine/core/scalars.js';
import { vec3, unitRotation, angles } from '../../../engine/spatial/coordinates.js';
import {plumage,cable,swallowRig,pheasantRig,poseLeg,swallowLoop} from '../rendering/bird-rigs.js';
// Adult male silver pheasant, Lophura nycthemera.
// The Taishan (Meishan Township) record supports the species. Sex, perch,
// plumage and daily behaviour in this forest margin are an interpretation.
import { flockGame } from './flock.js';
import { meadowRoute, glade } from '../domain/bird-flight.js';
import { createPerches } from '../rendering/bird-perches.js';
const { sin, cos, abs, min, max, sqrt, PI } = Math,
  tau = 2 * PI;
const v = vec3;
const up = v(0, 1, 0);
function buildSwallow(scene, material, index, circuit) {
  const site = circuit?.site,
    grounded = site?.support === 'ground';
  const slope = unitRotation().setFromUnitVectors(up, site?.normal || up);
  const slopeMix = unitRotation();
  const {root,body,legs,head,lids,tail,wings}=swallowRig(scene,material,index,grounded);
  let pass = 0,
    curve = circuit?.curve || swallowLoop(index, pass),
    distance = 0,
    watching = false,
    prev = 0;
  let t = index * 0.406,
    rest = index ? 0.79 : 4.238,
    phase = index * 2.9,
    flying = !!circuit && (!site || circuit.slot >= 2),
    held = 0;
  if (circuit && flying) distance = circuit.start * curve.getLength();
  if (site && !flying) held = rest = circuit.slot === 0 ? 17.6 : 14.8;
  const target = v(),
    drift = v(),
    headPos = v(),
    velocity = v(),
    waypoint = v();
  let speed = circuit && flying ? circuit.speed : 0,
    roll = 0;
  const attitude = angles(0, 0, 0, 'YZX'),
    orientation = unitRotation();
  const tick = (time, camera, air) => {
    const dt = clamp(time - prev, 0, 0.11);
    prev = time;
    t += dt;
    const rain = air?.uRain?.value ?? 0;
    const gust = air?.uVelocity?.value;
    const speedX = gust?.x ?? 0,
      speedZ = gust?.y ?? 0;
    if (!flying && !watching && (site || rain < 0.06)) {
      held = max(held - dt, 0);
      rest -= dt;
      if (rest <= 0) launch();
    }
    const tangent = curve.getTangentAt(clamp(distance / curve.getLength(), 0, 1), velocity);
    const tailWind = speedX * tangent.x + speedZ * tangent.z;
    const length = curve.getLength();
    if (flying) {
      const desired = clamp((circuit?.speed ?? 8.534) - 4.791 * tangent.y + tailWind * 0.369, 4.3, 13.1);
      const braking = circuit && !site ? 1 : 0.13 + 0.87 * smoothstep(length - distance, 0, 2.17);
      speed = lerp(speed, desired * braking, 1 - Math.exp(-7.11 * dt));
      distance += speed * dt;
      if (distance >= length && circuit && !site) distance %= length;
      else if (distance >= length) {
        flying = false;
        distance = 0;
        pass++;
        speed = 0;
        if (site) {
          rest = 11.3 + 3.35 * sin(pass * 4.09 + circuit.slot * 1.68);
          held = 0;
        } else {
          rest = 5.97 + 3.1 * sin(pass * 3.91 + index * 6.1) + index * 2.93;
          curve = swallowLoop(index, pass);
        }
      }
    }
    const u = distance / length;
    const continuous = circuit && !site;
    const settle = continuous ? length : length - distance;
    const opening = continuous
      ? 1
      : flying
        ? smoothstep(distance, 0, 0.227) * (1 - smoothstep(0.416 - settle, 0.212, 0.416))
        : 0;
    const flight = continuous ? 1 : flying ? smoothstep(distance, 0, 1.38) * smoothstep(settle, 0, 2.2) : 0;
    const landing = flying ? 1 - smoothstep(settle, 0.15, 3) : 0;
    const skyRoot = curve.getPointAt(u, root.position);
    const landYaw = site?.yaw ?? -0.131 + index * 0.38;
    const yaw = -Math.atan2(tangent.z, tangent.x);
    let delta = Math.atan2(sin(yaw - landYaw), cos(yaw - landYaw));
    if (!site && settle < 2.2 && delta > 0) delta -= tau;
    const future = curve.getTangentAt(min(1, u + 0.009), waypoint);
    const turn = continuous ? 1 : smoothstep(distance, 0, 1.81) * smoothstep(settle, 0, 1);
    const desiredBank =
      clamp(Math.atan((future.z * tangent.x - future.x * tangent.z) * speed * speed * 0.077), -1.105, 1.105) *
      turn;
    roll = lerp(roll, desiredBank, 1 - Math.exp(-14 * dt));
    const bank = roll * opening;
    drift
      .set(speedX, 0, speedZ)
      .multiplyScalar(flight * 0.053 * (0.54 + 0.46 * sin(t * 1.36 + index * 0.93)));
    skyRoot.add(drift);
    skyRoot.y += flight * (0.163 * sin(t * 2.77 + index * 0.444) + 0.072 * sin(t * 3.41));
    const glide = smoothstep(sin(t * 3.1 + index * 2.9 + 0.418 * sin(6.27 * t)), -0.56, 0.21);
    const takeoff = continuous ? 0 : 1 - smoothstep(distance, 0.731, 4);
    const power = max(landing, takeoff, glide * 0.846, smoothstep(tangent.y, -0.24, 0.23) * 0.69);
    phase += dt * tau * (6.14 + 2.22 * power + 0.031 * (speed - tailWind));
    const stroke = power * (0.885 * sin(phase) + 0.146 * sin(2 * phase - 0.337));

    attitude.set(bank, landYaw + flight * delta, flight * Math.asin(clamp(tangent.y, -0.824, 0.824)), 'YZX');
    orientation.setFromEuler(attitude);
    if (grounded && flight < 1) orientation.premultiply(slopeMix.identity().slerp(slope, 1 - flight));
    if (dt > 0 && !watching && (flying || !site)) root.quaternion.rotateTowards(orientation, dt * 7.24);
    else root.quaternion.copy(orientation);
    // 地面停留时低头觅食，啄食动作只影响躯干和颈部，双脚仍紧贴同一地面。
    const groundRest = grounded ? 1 - flight : 0;
    const pick =
      grounded && !flying
        ? Math.pow(max(0, cos(3.15 * t + 0.41 * sin(4.34 * t))), 8) * smoothstep(rest, 0.2, 1.1)
        : 0;
    body.rotation.z =
      0.338 -
      0.386 * flight +
      0.151 * landing -
      0.069 * stroke * opening +
      0.014 * sin(t * 3.31) -
      0.21 * groundRest -
      0.675 * pick;
    body.position.set(
      0,
      0.0326 + 0.0007 * cos(6.81 * t) + 0.0041 * opening * sin(phase + 0.843) - 0.003 * pick,
      0,
    );
    const swivel = 0.612 * Math.tanh(4.391 * sin(t * 1.67 + 0.631 * sin(2.432 * t))) + 0.113 * cos(t * 3.98);
    head.rotation.set(
      0.095 * sin(t * 2.03) - bank * 0.471,
      swivel * (1 - flight) * (1 - 0.83 * pick) + bank * 0.129,
      -body.rotation.z + lerp(0.061 + 0.117 * sin(t * 2.94), -1.043, pick),
    );
    lids.scale.y = max(0.0001, 1 - abs(mod(t + 0.253 * sin(t), 3.323) - 1.41) / 0.065);
    lids.visible = lids.scale.y > 0.012;
    legs.position.y = 0.023 * opening;
    legs.rotation.z = -1.2 * opening;
    legs.visible = opening < 0.97;
    tail.rotation.set(
      0.05 * sin(t * 2.31),
      -0.157 * bank + 0.041 * sin(t * 3.095),
      0.061 + 0.044 * sin(t * 4.08) + 0.18 * landing - 0.094 * groundRest,
    );
    tail.morphTargetInfluences[0] =
      opening * clamp(0.26 + abs(bank) * 0.54 + 0.13 * stroke + 0.65 * landing, 0.118, 1);
    for (const { s, wing, joint } of wings) {
      joint.rotation.x = -s * (opening * (0.073 + stroke + 0.37 * landing) + 0.016 * sin(3 * t + s));
      joint.rotation.y = s * 0.074 * opening * (0.963 * cos(phase) * power + 0.134 * bank);
      joint.rotation.z = 0.179 * opening * cos(phase) * power;
      const bend = opening * power * (0.5 + 0.493 * cos(phase - 0.136));
      wing.morphTargetInfluences[0] = opening - bend;
      wing.morphTargetInfluences[1] = bend;
    }
    const offset = -0.028;
    target.copy(root.position).add(headPos.set(offset, 0.027, 0).applyQuaternion(root.quaternion));
    root.visible = !camera || camera.position.distanceToSquared(target) < 85 * 85;
  };
  tick.watch = (active) => {
    watching = active;
    if (active) {
      flying = false;
      distance = 0;
      rest = 2.2;
      tick(prev, null, null);
    }
  };
  function launch() {
    flying = true;
    distance = 0;
    speed = site ? 1.56 : 2.4;
  }
  tick.actor = {
    root,
    body,
    wings,
    circuit,
    get airborne() {
      return flying;
    },
    get mayLaunch() {
      return !watching && !flying && held <= 0;
    },
    launch,
    reset(time, duration = 0) {
      held = 0;
      roll = 0;
      if (site && duration > 0) {
        distance = 0;
        speed = 0;
        flying = false;
        rest = held = duration;
      } else if (circuit) {
        flying = true;
        distance = curve.getLength() * circuit.start;
        speed = circuit.speed;
      } else {
        flying = false;
        distance = 0;
        rest = 1.65 + index * 0.7;
      }
      prev = time;
      tick(prev);
    },
    flush() {
      if (!watching && !flying && held <= 0) rest = site ? min(rest, 0.27) : 0;
    },
  };
  tick.target = target;
  tick(0);
  return tick;
}

function buildPheasant(scene, mat, ground) {
  const {root,body,neck,face,blink,tail,wings,feet}=pheasantRig(scene,mat);
  const watchPoint = v(),
    weatherRefuge = v(-5.64, 0, -21.97);
  const sunlit = v(1.94, 0, -20.65);
  const home = () => sunlit.clone();
  let anchored = false,
    prev = 0,
    t = 1.645;
  let state = 'rest',
    phase = 0,
    duration = 7.4,
    start = home(),
    end = home(),
    yaw = -0.134,
    heading = yaw,
    initialYaw = yaw,
    drift = 0;
  let walkCycle = 0.048,
    legPower = 0,
    serial = 0;
  const wind = v();
  function next(rain) {
    const old = state;
    const set = (action, d) => {
      state = action;
      phase = 0;
      duration = d;
    };
    start.copy(end);
    serial++;
    if (old === 'turn') {
      end.copy(destination);
      const distance = start.distanceTo(end);
      set(
        distance > 2.4 ? 'burst' : 'walk',
        distance > 2.4 ? 1.07 + distance * 0.048 : distance / 0.31 + 0.4,
      );
      return;
    }
    if ((old === 'walk' || old === 'burst') && (!rain || end.distanceTo(weatherRefuge) < 0.05)) {
      set('rest', 3.13 + 2.61 * (1 + sin(3.73 * serial)));
      return;
    }
    if (rain && end.distanceTo(weatherRefuge) < 0.05) {
      set('shelter', 7.16);
      return;
    }
    if (rain) destination.copy(weatherRefuge);
    else {
      const j = mod(routeStep++, 4);
      destination.copy(locations[j]);
    }
    initialYaw = yaw;
    heading = -Math.atan2(destination.z - start.z, destination.x - start.x);
    heading = yaw + Math.atan2(sin(heading - yaw), cos(heading - yaw));
    set('turn', 0.421 + 0.36 * abs(heading - yaw));
  }
  const locations = [v(3.35, 0, -21.02), v(-3.8, 0, -21.73), v(-2.73, 0, -20.94), sunlit];
  const destination = v();
  let routeStep = 0;
  root.position.copy(sunlit);
  const tick = (time, camera, air) => {
    const dt = clamp(time - prev, 0, 0.1);
    prev = time;
    const rain = (air?.uRain?.value ?? 0) > 0.062;
    const a = air?.uVelocity?.value;
    wind.set(a?.x ?? 0, 0, a?.y ?? 0);
    t += dt;
    if (!anchored) {
      phase += dt;
      if (phase >= duration || (rain && state === 'rest') || (state === 'shelter' && !rain)) next(rain);
    }
    const u = clamp(phase / duration, 0, 1);
    const fly = state === 'burst',
      walking = state === 'walk',
      turning = state === 'turn';
    const progress = walking || turning ? smoothstep(u, 0, 1) : u;
    const p = root.position.copy(start).lerp(end, progress);
    drift = 0;
    const wingAir = fly ? smoothstep(u, 0, 0.122) * (1 - smoothstep(u, 0.91, 1)) : 0;
    const above = fly ? sin(u * PI) : 0;
    if (turning) yaw = lerp(initialYaw, heading, progress);
    if (fly) {
      drift = 0.096 * above;
      p.addScaledVector(wind, drift);
    }
    const floor = ground(p.x, p.z);
    p.y = floor + above * (0.994 + sin(PI * 2 * u) * 0.087);
    root.rotation.y = yaw;
    let walk = walking
      ? smoothstep(u, 0.01, 0.154) * (1 - smoothstep(u, 0.869, 1))
      : turning
        ? sin(u * PI)
        : 0;
    walkCycle += walking
      ? (dt * 6 * u * (1 - u) * start.distanceTo(end)) / (duration * 0.295)
      : turning
        ? dt * 1.71
        : 0;
    legPower = lerp(legPower, walk, 1 - Math.exp(-19 * dt));
    const peck =
      state === 'rest' && !rain
        ? max(
            0,
            -0.11 +
              0.79 * Math.pow(max(0, cos(t * 1.68 + 0.53 * sin(2.37 * t))), 13) +
              0.37 * Math.pow(max(0, sin(1.78 * t - 0.38)), 21),
          )
        : 0;
    const stepCycle = walkCycle * tau;
    const alert = 0.1 * sin(0.817 * t + 0.82 * sin(2.3 * t)) + 0.048 * sin(t * 2.61);
    const flap = sin(phase * tau * 5.71 + 0.173 * sin(phase * 5));
    body.position.set(
      0,
      0.209 +
        0.003 * sin(t * 4.87) +
        0.008 * legPower * sin(2 * stepCycle) -
        0.046 * peck +
        0.019 * wingAir * flap -
        (rain ? 0.019 : 0),
      0,
    );
    body.rotation.set(
      0.018 * sin(0.714 * t) + 0.058 * sin(stepCycle) * legPower,
      0,
      -0.89 * peck + 0.019 * sin(t * 3.84) + wingAir * (0.211 * cos(PI * u) - 0.057 * flap),
    );
    neck.rotation.z =
      0.087 * sin(t * 1.77) - peck * 0.86 - 0.74 * wingAir + 0.155 * legPower * cos(2 * stepCycle);
    neck.rotation.y = alert;
    face.rotation.set(
      0.124 * sin(t * 1.18),
      0.49 * Math.tanh(3.6 * sin(t * 1.18 + 0.176 * sin(t * 3.77))) + 0.124 * sin(4.75 * t),
      -peck * 0.125 +
        0.682 * wingAir -
        0.82 * neck.rotation.z * (1 - wingAir) * (1 - peck) +
        0.071 * sin(t * 3.514),
    );
    blink.scale.y = max(0.004, 1 - abs(mod(t + 0.2 * sin(t), 3.41) - 1.62) / 0.083);
    blink.visible = blink.scale.y > 0.01;
    tail.rotation.set(
      0.037 * sin(t * 1.94),
      0.077 * sin(t * 1.93 - 0.4) + 0.042 * sin(stepCycle) * legPower + drift * 0.17,
      0.008 * sin(t * 4.745) + 1.04 * peck + 0.153 * wingAir,
    );
    tail.morphTargetInfluences[0] = wingAir * (0.831 + 0.16 * flap);
    for (const { s, joint, mesh } of wings) {
      joint.rotation.x = -s * (wingAir * (0.87 * flap + 0.12) + 0.015 * sin(t * 3 + s));
      const bend = wingAir * (0.5 + 0.493 * cos(phase * tau * 5.71));
      mesh.morphTargetInfluences[0] = wingAir - bend;
      mesh.morphTargetInfluences[1] = bend;
    }
    for (const leg of feet) {
      const q = mod(walkCycle + (leg.s > 0 ? 0 : 0.5), 1);
      const step = q < 0.61 ? 0.0915 - q * 0.3 : -0.0915 + 0.183 * smoothstep(q, 0.61, 1);
      const lift = legPower * 0.046 * sin(PI * clamp((q - 0.61) / 0.39, 0, 1));
      poseLeg(
        leg,
        body.position,
        v(0.011 + step * legPower + leg.s * 0.012 * (1 - legPower), lift, 0),
        wingAir,
      );
    }
    watchPoint.copy(p).add(v(-0.13 * cos(yaw), 0.218, 0.13 * sin(yaw)));
    root.visible = !camera || camera.position.distanceToSquared(p) < 90 * 90;
  };
  tick.target = watchPoint;
  tick.watch = (active) => {
    anchored = active;
    if (active) {
      start.copy(sunlit);
      end.copy(sunlit);
      state = 'rest';
      phase = 0;
      duration = 6.74;
      yaw = -0.126;
      routeStep = 0;
      legPower = 0;
      drift = 0;
      root.position.set(start.x, ground(start.x, start.z), start.z);
      watchPoint.copy(root.position).add(v(-0.13 * cos(yaw), 0.218, 0.13 * sin(yaw)));
    }
  };
  tick(0);
  return tick;
}
const mod = (a, b) => ((a % b) + b) % b;
export function createBirds(scene, ground) {
  const wet = { value: 0 },
    mat = plumage(wet);
  const pheasant = buildPheasant(scene, mat, ground);
  cable(scene, mat);
  const swallows = [buildSwallow(scene, mat, 0), buildSwallow(scene, mat, 1)];
  const tick = (time, camera, air) => {
    wet.value = air?.uWet?.value ?? 0;
    pheasant(time, camera, air);
    flock.step(time, camera, air);
  };
  const flock = flockGame(
    swallows,
    (i, site, exactGround) => buildSwallow(scene, mat, 2 + i, meadowRoute(i, exactGround || ground, site)),
    (exactGround) => createPerches(scene, glade, ground, exactGround),
  );
  Object.assign(tick, flock);
  tick.target = pheasant.target;
  tick.watch = pheasant.watch;
  return tick;
}
