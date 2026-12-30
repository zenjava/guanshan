// Chrome acceptance panel only. Run the same public controller, contact
// solver, route and fixed-step driver as gameplay, without a renderer or RAF.
import { createStepper } from '../src/world/weather/application/physics.js';
import { createSnowContact } from '../src/features/snow/domain/snow-contact.js';
import { createSnowRoute } from '../src/features/snow/domain/snow-route.js';
import { createSnowSurface } from '../src/features/snow/rendering/snow-surface.js';
import { speedCases } from './snow-speed-cases.js';
import {parkCases} from './snow-park-cases.js';

const dt = 1 / 120;
const gates = [0, 540, 1530, 2130, 2895, 3870, 4650];
const plans = {
  main: { black: false, blue: false }, black: { black: true, blue: false },
  blue: { black: false, blue: true }, both: { black: true, blue: true },
};
const round = x => Math.round(x * 1000) / 1000;
const manual = { assist: false };

function straight(slope) {
  const cos = Math.cos(slope), sin = Math.sin(slope);
  function at(s, d = 0, plan, q = {}) {
    q.x = q.d = d;
    q.y = 430 - s * sin;
    q.z = -s * cos;
    q.s = s;
    q.slope = slope;
    q.yaw = q.bank = q.curvature = q.segment = 0;
    q.width = 100;
    q.scale = 1;
    q.depth = .045;
    q.packed = .86;
    q.lane = 'main';
    return q;
  }
  return { at, sample: (x, z, plan, q) => at(-z / cos, x, plan, q) };
}

function baseline(board) {
  const slope = .36;
  const inclined = createSnowContact({ route: straight(slope),
    forces: { drag: false, friction: false, plasticity: false } });
  const run = inclined.reset({ board, speed: 3.5 });
  for (let i = 0; i < 360; i++) inclined.step(dt, manual);
  const acceleration = (run.speed - 3.5) / 3, ideal = 9.80665 * Math.sin(slope);
  const error = Math.abs(acceleration / ideal - 1);
  inclined.dispose();
  const route = straight(0), flat = createSnowContact({ route });
  const rider = flat.reset({ board, speed: 16 });
  let reversed = false, coasts = 0;
  for (; coasts < 4800 && rider.speed > .00001; coasts++) {
    const before = rider.s;
    flat.step(dt, manual);
    if (rider.s < before - 1e-8) reversed = true;
  }
  const coastSpeed = rider.speed, coastDistance = rider.s;
  flat.reset({ board, speed: 16 });
  const brake = { assist: false, brake: true };
  for (let i = 0; i < 600; i++) {
    const before = rider.s;
    flat.step(dt, brake);
    if (rider.s < before - 1e-8) reversed = true;
  }
  const brakeSpeed = rider.speed, brakeDistance = rider.s, parked = rider.parked;
  flat.reset({ board, speed: 12 });
  const turn = { assist: false, steer: .58 };
  for (let i = 0; i < 100; i++) flat.step(dt, turn);
  const edge = round(rider.edge), rightTravel = round(rider.d);
  const pressure = [round(rider.pressureL), round(rider.pressureR)];
  turn.steer *= -1;
  for (let i = 0; i < 100; i++) flat.step(dt, turn);
  const reverseEdge = round(rider.edge);
  flat.reset({ board, speed: 13 });
  const jump = { assist: false, jump: true };
  let peak = 0, inAir = 0, leakedLoad = 0;
  for (let i = 0; i < 300; i++) {
    jump.jump = i < 80;
    flat.step(dt, jump);
    if (rider.grounded) continue;
    inAir++;
    peak = Math.max(peak, rider.clearance);
    leakedLoad = Math.max(leakedLoad, rider.pressureL + rider.pressureR);
  }
  const landed = rider.grounded && !rider.fallen;
  const landingSpeed = round(rider.landingSpeed);
  flat.dispose();
  // A trunk at the foot of a flat test pad. Only a forward crossing hits.
  const forest = { sweep(x, z, x1, z1, radius) {
    if (z <= -11 + radius || z1 > -11 + radius) return null;
    return { x, z: -11 + radius, nx: 0, nz: 1, kind: 'tree', t: (z + 11 - radius) / (z - z1) };
  } };
  const collision = createSnowContact({ route, forest });
  const hit = collision.reset({ board, speed: 14 });
  let fell = false;
  for (let i = 0; i < 540; i++) {
    collision.step(dt, manual);
    fell ||= hit.fallen;
  }
  const recovered = fell && !hit.fallen && hit.lastCollision === 'tree' && hit.s < 11;
  collision.dispose();
  return {
    board, pass: error < .01 && coastSpeed < .001 && !reversed && brakeSpeed === 0
      && parked && brakeDistance < coastDistance && edge > .1 && rightTravel > 0 && reverseEdge < -.1
      && peak > .45 && landed && leakedLoad === 0 && recovered,
    acceleration: round(acceleration), expected: round(ideal), errorPercent: round(error * 100),
    coastSeconds: round(coasts * dt), coastDistance: round(coastDistance), coastSpeed: round(coastSpeed),
    brakeDistance: round(brakeDistance), brakeSpeed: round(brakeSpeed), reversed, parked,
    edge, reverseEdge, rightTravel, pressure, jumpHeight: round(peak), airSeconds: round(inAir * dt),
    landed, landingSpeed, leakedLoad, fell, recovered,
  };
}

// Exercise input transitions on actual course gradients and the real CPU
// snow grid. Each board gets fresh snow and its own controller.
function interaction(route, board) {
  const surface = createSnowSurface({ env: { time: 0, weather: 'clear', compact: true } });
  const motion = createSnowContact({ route, surface });
  const rider = motion.state;
  let badValues = 0, unexpectedFalls = 0, airLoad = 0;
  function start(s, speed, d = 0, plan = {}) {
    surface.breakTrail();
    motion.reset({ s, d, speed, plan, board });
  }
  function ride(ticks, input = {}, observe, stamp = false) {
    for (let i = 0; i < ticks; i++) {
      motion.step(dt, input);
      if (stamp) surface.stamp(rider, dt);
      if (observe) observe(i);
      if (!rider.grounded) airLoad = Math.max(airLoad, rider.pressureL + rider.pressureR);
      if (!Number.isFinite(rider.x + rider.y + rider.z + rider.vx + rider.vy + rider.vz + rider.edge +
        rider.targetSpeed + rider.pressureL + rider.pressureR + rider.lean + rider.airPitch)) badValues++;
    }
  }

  start(95, 12);
  ride(158, { steer: .67 });
  const right = round(rider.d);
  ride(316, { steer: -.68 });
  const left = round(rider.d);
  unexpectedFalls += rider.falls;
  start(95, 12);
  ride(134, { assist: false, steer: -.62 });
  const freeTurn = round(rider.d);
  start(625, 16);
  ride(630);
  const upright = round(rider.speed);
  start(625, 16);
  ride(630, { tuck: true });
  const tucked = round(rider.speed);
  unexpectedFalls += rider.falls;

  start(3130, 17);
  let broadside = 0, brakeEdge = 0, wedge = 0;
  ride(540, { brake: true }, () => {
    broadside = Math.max(broadside, Math.abs(rider.skidAngle));
    brakeEdge = Math.max(brakeEdge, Math.abs(rider.edge));
    wedge = Math.max(wedge, rider.wedge);
  });
  const parked = rider.parked && rider.speed === 0;
  const halt = rider.s;
  ride(180);
  const drift = round(Math.abs(rider.s - halt));
  let pole = 0;
  ride(330, { drive: 1 }, () => { pole = Math.max(pole, rider.pole); });
  const restarted = round(rider.speed);
  unexpectedFalls += rider.falls;

  start(2944, 14.5);
  ride(81, { jump: true });
  const charged = round(rider.charge);
  let height = 0, impact = 0;
  ride(260, {}, () => {
    height = Math.max(height, rider.clearance);
    impact = Math.max(impact, rider.impact);
  });
  const airSeconds = round(rider.lastAirTime), landed = rider.grounded && !rider.fallen;
  unexpectedFalls += rider.falls;

  const forks = [];
  for (const lane of ['black', 'blue']) {
    const gate = lane === 'black' ? 1530 : 2895;
    const plan = { black: false, blue: false };
    start(gate - 45, 15, 0, plan);
    ride(55, { steer: .42 });
    plan[lane] = true;
    let maxStep = 0, last = rider.s, minRoom = Infinity;
    ride(1240, {}, () => {
      maxStep = Math.max(maxStep, Math.abs(rider.s - last));
      minRoom = Math.min(minRoom, rider.width * .5 - Math.abs(rider.d));
      last = rider.s;
    });
    forks.push({ lane: rider.lane, selected: lane, s: round(rider.s), maxStep: round(maxStep),
      minRoom: round(minRoom), pass: rider.lane === lane && rider.s > gate + 50 && minRoom > 0 && maxStep < .5 });
    unexpectedFalls += rider.falls;
  }

  // Compare two visits at the identical world point. The second pass may
  // deepen the groove slightly, but should displace less snow than the first.
  function traces(d) {
    let x, z, first, packed;
    for (let pass = 0; pass < 2; pass++) {
      start(2963, 11, d);
      ride(32, manual, i => {
        if (!pass && i === 14) {
          x = rider.boards[0].x;
          z = rider.boards[0].z;
        }
      }, true);
      const sample = surface.sample(x, z, {});
      if (!pass) { first = -sample.offset; packed = sample.packed; }
      else {
        const extra = -sample.offset - first;
        return { first: round(first), extra: round(extra), packed: round(packed),
          secondPacked: round(sample.packed), pass: first > 0 && extra >= -.001 && extra < first };
      }
    }
  }
  const ice = traces(0), powder = traces(route.at(2963).width * .435);
  start(4257, 13, route.at(4257).width * .5 - 1.45);
  ride(207, { assist: false, steer: .85 });
  const guardrail = rider.lastCollision === 'bridge' && rider.d < route.barrier(rider.s, 1, rider.plan);
  motion.dispose();
  surface.dispose();
  return {
    board, pass: right > 1 && left < -1 && freeTurn < -.5 && tucked > upright + .4 && parked && !drift
      && restarted > 1 && pole > .5 && broadside > .65 && brakeEdge > .15 && charged > .9
      && airSeconds > .25 && height > .35 && landed && !airLoad && !badValues && !unexpectedFalls
      && forks.every(f => f.pass) && ice.pass && powder.pass && powder.first > ice.first && guardrail,
    right, left, freeTurn, upright, tucked, parked, drift, restarted, pole: round(pole),
    broadside: round(broadside), brakeEdge: round(brakeEdge), wedge: round(wedge),
    charged, height: round(height), impact: round(impact), airSeconds, landed, airLoad, forks,
    ice, powder, guardrail, badValues, unexpectedFalls,
  };
}

function survey(route, plan) {
  const distances = [], angles = [], widths = [], a = {}, b = {}, q = {};
  let inverseError = 0;
  for (let segment = 0; segment < 6; segment++) {
    let distance = 0, steepest = -90, narrowest = Infinity;
    route.at(gates[segment], 0, plan, a);
    for (let i = gates[segment] + 1; i <= gates[segment + 1]; i++) {
      route.at(i, 0, plan, b);
      distance += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      steepest = Math.max(steepest, b.slope * 180 / Math.PI);
      narrowest = Math.min(narrowest, b.width);
      if (i % 5 === 0) {
        const d = (i % 10 ? 1 : -1) * b.width * .27;
        route.at(i, d, plan, q);
        route.sample(q.x, q.z, plan, q);
        inverseError = Math.max(inverseError, Math.abs(q.s - i), Math.abs(q.d - d));
      }
      a.x = b.x; a.y = b.y; a.z = b.z;
    }
    distances.push(round(distance));
    angles.push(round(steepest));
    widths.push(round(narrowest));
  }
  return { distances, maxSlopeDegrees: angles, minWidths: widths, inverseError: round(inverseError) };
}

function downhill(options, route, board, name, fps) {
  const plan = plans[name];
  const motion = createSnowContact({ route, surface: options.surface, forest: options.forest, env: options.env });
  const rider = motion.reset({ board, foot: options.foot || 1, speed: 3.5, plan });
  const advance = createStepper(120), input = { assist: true, ...options.input };
  const times = [], segmentSeconds = [], pressureMax = [0, 0], falls = [], lanes = [];
  let distance = 0, previous = 0, peakSpeed = 0, peakOffset = 0, minSpeed = Infinity, minRoom = Infinity;
  let airSteps = 0, jumps = 0, elapsed = 0, peakAir = 0, minPressure = Infinity, stopped = 0;
  let gate = 1, issue = '', lastS = 0, stale = 0, maxSlip = 0;
  options.surface?.breakTrail?.();
  function tick(h, time) {
    if (gate === gates.length || issue) return;
    const start = rider.s, wasGrounded = rider.grounded;
    motion.step(h, input);
    if (options.stamp) options.surface?.stamp(rider, h);
    elapsed = time;
    if (!Number.isFinite(rider.s + rider.speed + rider.y + rider.pressureL + rider.pressureR)) {
      issue = 'non-finite';
      return;
    }
    if (rider.falls > falls.length) falls.push({ s: round(rider.s), cause: rider.fallCause });
    const crossed = rider.s >= gates[gate] && start < gates[gate];
    const fraction = crossed ? (gates[gate] - start) / (rider.s - start) : 1;
    distance += h * rider.speed * (gate === 6 ? fraction : 1);
    peakSpeed = Math.max(peakSpeed, rider.speed);
    minSpeed = Math.min(minSpeed, rider.speed);
    peakOffset = Math.max(peakOffset, Math.abs(rider.d));
    minRoom = Math.min(minRoom, rider.width * .5 - Math.abs(rider.d));
    maxSlip = Math.max(maxSlip, rider.slip);
    if (rider.speed < .1) stopped++;
    if (!rider.grounded) {
      if (wasGrounded) jumps++;
      airSteps++;
      peakAir = Math.max(peakAir, rider.clearance);
    } else minPressure = Math.min(minPressure, rider.pressureL + rider.pressureR);
    pressureMax[0] = Math.max(pressureMax[0], rider.pressureL);
    pressureMax[1] = Math.max(pressureMax[1], rider.pressureR);
    lanes[rider.segment] ||= rider.lane;
    if (crossed) {
      const crossing = time - (1 - fraction) * h;
      times.push(round(crossing));
      segmentSeconds.push(round(crossing - previous));
      previous = crossing;
      gate++;
      if (gate === gates.length) elapsed = crossing;
    }
    if (rider.s > lastS + 1) { lastS = rider.s; stale = time; }
    if (time - stale > 12) issue = 'stalled';
    if (time > 500) issue = 'timeout';
  }
  while (gate < gates.length && !issue) advance(1 / fps, tick);
  const result = {
    board, plan: name, fps, lanes, completed: !issue, issue, endS: round(rider.s),
    seconds: round(elapsed), times, segmentSeconds, distance: round(distance), meanSpeed: round(distance / elapsed),
    peakSpeed: round(peakSpeed), minSpeed: round(minSpeed), maxSlip: round(maxSlip),
    falls: rider.falls, fallEvents: falls, stoppedSteps: stopped, peakOffset: round(peakOffset), minRoom: round(minRoom),
    jumps, airSeconds: round(airSteps * dt), maxClearance: round(peakAir),
    maxPressure: pressureMax.map(round), minGroundPressure: round(minPressure),
  };
  motion.dispose();
  return result;
}

export function runMotionCases(options = {}) {
  if(options.park)return parkCases(options.full);
  if (options.speed) return speedCases();
  const boards = options.boards || ['ski', 'snowboard'];
  const names = options.plans || ['main', 'black', 'blue', 'both'];
  const result = { baseline: boards.map(baseline), terrain: {}, runs: [], summary: [] };
  if (options.terrain === false && !options.interaction) return result;
  const route = options.route || createSnowRoute();
  if (options.interaction) result.interaction = boards.map(board => interaction(route, board));
  if (options.terrain === false) return result;
  for (const name of names) result.terrain[name] = survey(route, plans[name]);
  for (const board of boards) {
    for (const name of names) {
      const count = name === 'main' ? Math.max(1, options.repeats || 1) : 1;
      const group = [];
      for (let i = 0; i < count; i++) {
        const fps = options.fps || [60, 30, 120][i % 3];
        const run = downhill(options, route, board, name, fps);
        group.push(run);
        result.runs.push(run);
      }
      const clean = group.filter(run => run.completed && !run.falls && !run.stoppedSteps);
      const times = clean.map(run => run.seconds).sort((a, b) => a - b), mid = times.length >> 1;
      const median = times.length ? (times.length % 2 ? times[mid] : (times[mid] + times[mid - 1]) / 2) : null;
      let gateSpread = 0;
      for (let i = 0; i < 6 && clean.length; i++) {
        const crossings = clean.map(run => run.times[i]);
        gateSpread = Math.max(gateSpread, Math.max(...crossings) - Math.min(...crossings));
      }
      result.summary.push({ board, plan: name, runs: group.length, clean: clean.length, median,
        inTarget: name === 'main' ? median >= 285 && median <= 315 : null,
        gateSpread: clean.length > 1 ? round(gateSpread) : null });
    }
  }
  return result;
}
