import * as T from 'three';
import { PLATFORM, makeLine, reserveLift, stationSites } from '../domain/snow-lift-path.js';
import { liftWorkshop } from '../rendering/snow-lift-mesh.js';
import { BAR_PIVOT, CABIN_FLOOR, CHAIR_HIP, vehiclePools } from '../rendering/snow-lift-vehicles.js';
import { infrastructure, updateStructures } from '../rendering/snow-lift-stations.js';

const { sin, cos, exp, min, max, PI } = Math;
const { smoothstep, clamp } = T.MathUtils;
const clockPhase = (t, cycle) => t - Math.floor(t / cycle) * cycle;

function makeSeat() {
  return {
    kind: 'chair', position: new T.Vector3(), yaw: 0, blend: 0, bar: 0, walk: 0, clearance: 0,
    right: new T.Vector3(), up: new T.Vector3(), forward: new T.Vector3(),
    camera: new T.Vector3(), target: new T.Vector3(),
  };
}

// Pivot at the clamp, not at the seat. The cabin is free to stay plumb on a
// pitched span. Each wheel train adds a damped impulse to a longer wind sway.
function hang(line, p, time, wind, matrix, euler) {
  const free = smoothstep(min(p.s, line.length - p.s), PLATFORM, 24);
  let pitch = 0, roll = 0;
  if (free) {
    const seconds = p.down ? line.leg - p.time : p.time;
    let lag = Infinity;
    for (const tower of line.pylons) {
      const age = p.down ? tower.time - seconds : seconds - tower.time;
      if (age >= 0 && age < lag) lag = age;
    }
    const kick = lag < 7 ? exp(-.71 * lag) * sin(2.18 * lag) : 0;
    const cross = clamp((wind?.x || 0) * (p.down ? -1 : 1) * .0038, -.062, .062);
    const mass = line.cabin ? .75 : 1;
    roll = free * mass * (cross + .022 * sin(time * 1.61 + p.z * .031)
      + .009 * sin(time * 2.47 + p.z * .081) + .025 * kick);
    pitch = free * mass * (.013 * sin(time * 1.84 + p.z * .022) + .044 * kick);
  }
  matrix.makeRotationFromEuler(euler.set(pitch, p.heading, roll, 'YXZ'));
  matrix.setPosition(p.x, p.y, p.z);
}

function transfer(line, t, seat, body, route) {
  const left = line.leg - t, cabin = line.cabin;
  const enter = smoothstep(t, cabin ? 1.93 : .44, cabin ? 3.14 : 1.52);
  const leave = 1 - smoothstep(left, cabin ? 2.11 : 1.43, cabin ? 3.25 : 2.5);
  const sitting = enter * (1 - leave);
  const bar = smoothstep(t, 1.87, 3.31) * smoothstep(left, 2.78, 4.16);
  const position = seat.position;
  let yaw = PI;
  if (cabin) {
    const board = smoothstep(t, .91, 2.26), exit = 1 - smoothstep(left, .67, 2.36);
    const inside = board * (1 - exit);
    seat.walk = inside;
    const step = .028 * sin(PI * inside * 4) ** 2;
    position.set(1.982 - 1.697 * inside, CABIN_FLOOR + .91 - sitting * .37 + step,
      .676 * sitting + .216 * (inside - sitting));
    yaw = (exit - (1 - board)) * PI * .5;
  } else {
    // Approach the back of the skier, lift, then let the skier slide clear
    // before the carriage begins to turn around the return wheel.
    seat.walk = 0;
    position.set(.3195, CHAIR_HIP + .365 * (1 - sitting),
      (1 - enter) * .962 + leave * (.413 + 1.265 * (1 - smoothstep(left, 0, 1.93))));
  }
  position.applyMatrix4(body);
  seat.kind = line.kind;
  seat.blend = sitting;
  seat.bar = cabin ? 0 : bar;
  seat.yaw = yaw;
  seat.right.set(cos(yaw), 0, sin(yaw)).transformDirection(body);
  seat.up.set(0, 1, 0).transformDirection(body);
  seat.forward.set(sin(yaw), 0, -cos(yaw)).transformDirection(body);
  seat.clearance = cabin ? 0 : clamp(position.y - .54 - route.height(position.x, position.z) - .1, 0, 2);
  // View from the outboard side. The line ascends on the right-hand rope,
  // so neither the downhill carriers nor the mast crosses the camera ray.
  const open = smoothstep(min(t, left), line.platformTime, line.platformTime + 5);
  seat.camera.set((cabin ? 4.37 : 3.41) + open * 1.65, (cabin ? 1.03 : 1.39) + open * 1.32,
    cabin ? 3.9 + open * 2.46 : 3.372 + open * 1.424).add(position);
  seat.target.set(-.23 - open * 1.532, .363 - open * .964, -.153 - open * 1.128).add(position);
}

function stage(line, t) {
  const left = line.leg - t;
  if (left <= 0) return '已到站';
  if (line.cabin) {
    if (t < .92) return '开门上车';
    if (t < 3.15) return '登厢入座';
    if (t < 4.67) return '关门准备出站';
    if (left < .68) return '取回雪板';
    if (left < 3.25) return '离开吊厢';
    if (left < 4.71) return '到站开门';
  } else {
    if (t < 1.67) return '登椅落座';
    if (t < 3.33) return '放下护栏';
    if (left < 2.53) return '滑离吊椅';
    if (left < 4.21) return '抬起护栏';
  }
  if (t < line.platformTime + 5) return '驶出站台';
  if (left < line.platformTime + 6) return '减速进站';
  return line.cabin ? '吊厢上行' : '吊椅上行';
}

function doorOpen(time) {
  return smoothstep(time, 0, .87) * (1 - smoothstep(time, 3.56, 4.65));
}

export function createSnowLift({ scene, camera, route, env }) {
  const root = new T.Group();
  root.name = '霁雪岭 · 林线与峰顶索道';
  const kit = liftWorkshop(root), sites = stationSites(route);
  const lines = [makeLine(route, sites, 1), makeLine(route, sites, 2)];
  infrastructure(kit, lines);
  for (const line of lines) vehiclePools(kit, line);
  kit.finish();
  scene.add(root);

  const rider = makeSeat();
  const idle = { active: false, kind: null, progress: 0, remaining: 0,
    from: null, to: null, phase: '', done: false };
  const status = { ...idle };
  const body = new T.Matrix4(), piece = new T.Matrix4(), local = new T.Matrix4();
  const clampPose = new T.Matrix4(), rot = new T.Euler(), sample = {};
  const eye = new T.Vector3();
  let trip = null, time = 0, disposed = false;
  const far = env?.compact ? 770 : 1120, near = env?.compact ? 63 : 99;

  function paintVehicle(line, t, occupied) {
    line.sample(t, sample);
    const p = sample, kit = line.parts;
    const d2 = (eye.x - p.x) ** 2 + (eye.z - p.z) ** 2 + (eye.y - p.y) ** 2;
    if (!occupied && d2 > far * far) return;
    hang(line, p, time, env?.wind, body, rot);
    if (!occupied && d2 > near * near) {
      kit.distant.put(body);
      return;
    }
    clampPose.makeRotationFromEuler(rot.set(-p.pitch, p.heading, 0, 'YXZ'));
    kit.grip.put(clampPose.setPosition(p.x, p.y, p.z));
    kit.body.put(body);
    if (line.cabin) {
      kit.glass.put(body);
      const open = doorOpen(min(p.time, line.leg - p.time));
      for (let side = -1; side <= 1; side += 2) {
        local.makeTranslation(.077 * smoothstep(open, 0, .24), 0, side * open * .573);
        piece.multiplyMatrices(body, local);
        kit['door' + side].put(piece);
        kit['glass' + side].put(piece);
      }
      if (occupied && t < line.leg - .46) kit[trip.board].put(body);
    } else {
      const closed = smoothstep(p.time, 1.87, 3.31) * smoothstep(line.leg - p.time, 2.78, 4.16);
      local.makeRotationX(-1.974 * (1 - closed));
      local.setPosition(...BAR_PIVOT);
      kit.bar.put(piece.multiplyMatrices(body, local));
    }
  }

  function update(dt) {
    if (disposed) return;
    const delta = Number.isFinite(dt) && dt > 0 ? dt : 0;
    time += delta;
    for (const line of lines) line.clock = clockPhase(line.clock + delta, line.loop);
    if (trip) {
      const { line, rate } = trip;
      const t = trip.elapsed = min(line.leg, trip.elapsed + delta * rate);
      line.clock = t;
      status.done = t >= line.leg;
      status.remaining = (line.leg - t) / rate;
      status.progress = t / line.leg;
      status.phase = stage(line, t);
      line.sample(t, sample);
      hang(line, sample, time, env?.wind, body, rot);
      transfer(line, t, rider, body, route);
      eye.copy(rider.camera);
    } else eye.copy(camera.position);
    for (const line of lines) {
      updateStructures(line, eye, time);
      for (const pool of line.pools) pool.reset();
      for (let i = 0; i < line.count; i++) {
        const t = clockPhase(line.clock + i * line.interval, line.loop);
        paintVehicle(line, t, trip?.line === line && i === 0);
      }
      for (const pool of line.pools) pool.flush();
    }
  }

  function board(station, board = 'ski', foot = 1) {
    if (disposed || trip || (station !== 1 && station !== 2)) return false;
    const line = lines[station - 1];
    trip = { line, elapsed: 0, board: board === 'snowboard' ? 'snowboard' : 'ski',
      foot, rate: 1, skipped: false };
    Object.assign(status, { active: true, kind: line.kind, from: line.from, to: line.to });
    update(0);
    return true;
  }
  function skip() {
    if (!trip || status.done || trip.skipped) return false;
    trip.skipped = true;
    trip.elapsed = max(trip.elapsed, trip.line.leg - 4.75);
    trip.rate = max(1, (trip.line.leg - trip.elapsed) / 1.8);
    update(0);
    return true;
  }
  function cancel() {
    if (!trip) return;
    trip = null;
    Object.assign(status, idle);
    update(0);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancel();
    root.removeFromParent();
    kit.dispose();
  }
  update(0);
  return { board, update, skip, cancel, get seat() { return trip ? rider : null; },
    status, reserved: (x, z, r = 0) => reserveLift(sites, x, z, r), dispose };
}
