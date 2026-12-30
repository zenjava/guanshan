import { vec3 } from '../../../engine/spatial/coordinates.js';
import {makeLine,reserveLift,stationSites} from '../domain/snow-lift-path.js';
import {liftView} from '../rendering/lift-view.js';
const {min,max}=Math;
const clockPhase = (t, cycle) => t - Math.floor(t / cycle) * cycle;

function makeSeat() {
  return {
    kind: 'chair', position: vec3(), yaw: 0, blend: 0, bar: 0, walk: 0, clearance: 0,
    right: vec3(), up: vec3(), forward: vec3(),
    camera: vec3(), target: vec3(),
  };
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

export function createSnowLift({ scene, camera, route, env }) {
  const sites = stationSites(route);
  const lines = [makeLine(route, sites, 1), makeLine(route, sites, 2)];
  const view=liftView(scene,lines,env);
  const rider = makeSeat();
  const idle = { active: false, kind: null, progress: 0, remaining: 0,
    from: null, to: null, phase: '', done: false };
  const status = { ...idle };
  let trip = null, time = 0, disposed = false;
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
      view.seat(line,t,time,rider,route);
    }
    view.draw(trip ? rider.camera : camera.position,time,trip);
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
    view.dispose();
  }
  update(0);
  return { board, update, skip, cancel, get seat() { return trip ? rider : null; },
    status, reserved: (x, z, r = 0) => reserveLift(sites, x, z, r), dispose };
}
