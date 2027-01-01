// Positions are ground contacts in metres. Only advance over short tested
// segments, using the same landing function as the map's spawn checks.
const { PI, sin, cos, hypot, atan2, min, max, abs } = Math;
const turn = angle => atan2(sin(angle), cos(angle));
const clamp = (x, a, b) => min(b, max(a, x));
const options = [0, 0.46, -0.46, 0.93, -0.93, 1.46, -1.46, 2.07, -2.07, 2.63, -2.63, PI];

export function createPatrol(origin, heading, kind, serial) {
  const speed = kind === 'masked' ? 1.31 : kind === 'dummy' ? 0.92 : 1.08;
  return {
    homeX: origin.x,
    homeZ: origin.z,
    heading,
    yaw: heading,
    phase: (serial * 0.381966) % 1,
    stride: kind === 'dummy' ? 1.02 : 1.19,
    pace: speed * (1 + 0.071 * sin(serial * 4.53)),
    distance: 0,
    speed: 0,
    seed: serial,
    offset: serial,
    retry: false,
    wait: 0,
    change: 1.55 + 0.49 * (serial % 4),
    leg: null,
    grade: 0,
  };
}

function occupied(p, x, z, other, gap) {
  if (!other || abs(other.y - p.y) > 1.55) return false;
  const next = (other.x - x) ** 2 + (other.z - z) ** 2;
  return next < gap ** 2 && next < (other.x - p.x) ** 2 + (other.z - p.z) ** 2;
}

function crowd(person, people, player, x, z) {
  const p = person.position;
  if (occupied(p, x, z, player, 1.05)) return true;
  for (const other of people.values()) {
    if (other === person || other.map !== person.map) continue;
    if (occupied(p, x, z, other.position, other.downAt === null ? 0.89 : 1.16)) return true;
  }
  return false;
}

function landing(at, p, dx, dz, length) {
  const x = p.x + length * dx,
    z = p.z + length * dz;
  const q = at(x, z, p);
  if (!q || !Number.isFinite(q.y) || abs(q.y - p.y) > 0.024 + length * 0.69) return null;
  // A landing helper may choose a nearby safe place instead of the supplied
  // destination. Never use such a correction to cross a wall or a stream.
  return abs(q.x - x) + abs(q.z - z) < 0.025 ? q : null;
}

function plan(person, people, player, at, clear) {
  const { position: p, patrol: s } = person;
  const home = hypot(s.homeX - p.x, s.homeZ - p.z);
  let bearing = s.heading;
  const side = s.seed % 2 ? -1 : 1;
  if (home > 6.3) bearing = atan2(s.homeX - p.x, s.homeZ - p.z) + 0.37 * side;
  else if (s.change <= 0) {
    s.seed++;
    bearing += side * (0.58 + 0.77 * (1 + sin(s.seed * 2.38)) * 0.5);
    s.change = 2.86 + 0.84 * sin(s.seed * 4.81);
    if (s.seed % 3 === 1) s.wait = 0.27 + 0.14 * (s.seed % 4);
  }
  const span = s.retry ? 0.22 : 0.36;
  for (const offset of options) {
    const heading = turn(bearing + offset * side);
    const dx = sin(heading),
      dz = cos(heading);
    const x = p.x + span * dx,
      z = p.z + span * dz;
    if (crowd(person, people, player, x, z)) continue;
    const step = landing(at, p, dx, dz, span);
    if (!step) continue;
    const ahead = landing(at, p, dx, dz, span * 2);
    if (!ahead || abs(step.y - ahead.y) > 0.27 || !clear(p, ahead)) continue;
    // Probe both sides at the contact. This also keeps shoulders off rails.
    if (!landing(at, step, dz, -dx, 0.21) || !landing(at, step, -dz, dx, 0.21)) continue;
    s.retry = false;
    s.heading = heading;
    s.grade = (step.y - p.y) / span;
    s.leg = step;
    return;
  }
  s.retry = true;
  s.heading = turn(s.heading + side * 1.28);
  s.wait = 0.24;
  s.grade = 0;
}

export function advancePatrol(person, dt, people, player, at, clear) {
  const { position: p, patrol: s } = person;
  if (!(dt > 0)) return;
  dt = min(dt, 0.12);
  s.wait = max(0, s.wait - dt);
  s.change -= dt;
  if (!s.leg && !s.wait) plan(person, people, player, at, clear);
  const delta = turn(s.heading - s.yaw);
  s.yaw = turn(s.yaw + clamp(delta, -2.8 * dt, 2.8 * dt));
  const wanted = s.leg && !s.wait ? s.pace * clamp(1.15 - abs(delta), 0, 1) : 0;
  s.speed += (wanted - s.speed) * (1 - Math.exp(-dt * 10));
  if (!s.leg || s.wait || !wanted) return;
  const dx = s.leg.x - p.x,
    dz = s.leg.z - p.z;
  const length = hypot(dx, dz),
    step = min(s.speed * dt, length);
  const f = step / max(0.00001, length);
  const x = p.x + dx * f,
    z = p.z + dz * f;
  if (crowd(person, people, player, x, z)) {
    s.leg = null;
    s.heading = turn(s.yaw + (s.seed % 2 ? 1 : -1) * 1.35);
    return;
  }
  p.x = x;
  p.z = z;
  p.y += (s.leg.y - p.y) * f;
  s.distance += step;
  s.phase += step / s.stride;
  if (length - step < 0.0001) s.leg = null;
}
