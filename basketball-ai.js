import { courtLayout } from './court-layout.js';

const rim = courtLayout.hoops.plusX.center;
const targets = [[8.19, 0], [9, -3], [9, 3], [10.5, -1.2], [10.5, 1.2]];
const interval = 12, maxReaction = 24;

function clearance(a, b, x, z) {
  const dx = x - a.x, dz = z - a.z;
  const t = Math.min(1, Math.max(0, ((b.x - a.x) * dx + (b.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a.x + t * dx - b.x, a.z + t * dz - b.z);
}

// Use the same controls as a player. Remember only visible poses and the
// ball, never the opponent's requested release, catch target or shot timing.
export function createBasketballAI(seed) {
  let rng = (seed >>> 0) || 0x812cf21;
  function random() {
    rng ^= rng << 13;
    rng ^= rng >>> 17;
    rng ^= rng << 5;
    return (rng >>> 0) / 4294967296;
  }
  const memory = Array.from({ length: maxReaction + 1 }, () => ({}));
  const input = { x: 0, z: 0, shoot: false, jump: false, steal: false };
  let target, targetTick, blockedAt, turns, hold, side, releaseAt, nextDecision, jumped, challenge;
  let reaction, probeTicks, gap, shade, reachAfter, originX, originZ, moved;

  function observe(tick, actor, ball, pose) {
    const sample = memory[tick % memory.length];
    sample.x = actor.root.x;
    sample.z = actor.root.z;
    sample.vx = actor.velocity.x;
    sample.vz = actor.velocity.z;
    sample.gathering = actor.phase === 'live' && ball.phase === 'held' && ball.controllerId === actor.id;
    sample.dribbling = ball.phase === 'dribble' && ball.controllerId === actor.id;
    sample.bx = ball.p.x;
    sample.by = ball.p.y;
    sample.bz = ball.p.z;
    sample.bvy = ball.v.y;
    // Both shot types start with the same visible dip. Do not look at kind
    // to predict whether this wind-up will turn into a jump.
    sample.dipping = pose?.phase === 'stand' || pose?.phase === 'jump' || pose?.phase === 'dunk';
    sample.airborne = actor.jump;
  }

  function stop() {
    input.x = input.z = 0;
    input.shoot = input.jump = input.steal = false;
    releaseAt = null;
    return input;
  }

  function reset(tick, player, ball) {
    stop();
    for (let i = 0; i < memory.length; i++) observe(i, player, ball);
    target = -1;
    targetTick = nextDecision = tick;
    blockedAt = null;
    turns = 0;
    jumped = false;
    challenge = random() < 0.42;
    hold = random();
    side = random() < 0.5 ? -1 : 1;
    reaction = 12 + Math.floor(random() * 9);
    probeTicks = 96 + Math.floor(random() * 36);
    gap = 1.03 + random() * 0.15;
    shade = side * (0.05 + random() * 0.08);
    reachAfter = 144 + Math.floor(random() * 72);
    originX = player.root.x;
    originZ = player.root.z;
    moved = false;
  }

  function steer(me, x, z, limit = 1) {
    const dx = x - me.x, dz = z - me.z;
    const d = Math.hypot(dx, dz);
    // Leave room for braking and the 100 ms interval between decisions.
    const scale = d < 0.045 ? 0 : Math.min(limit, d * 0.95) / d;
    input.x = dx * scale;
    input.z = dz * scale;
  }

  function pickLane(me, other, tick) {
    let best = -Infinity, selected = 0;
    for (let i = 0; i < targets.length; i++) {
      if (i === target) continue;
      const [x, z] = targets[i];
      const path = clearance(me, other, x, z);
      const space = Math.hypot(x - other.x, z - other.z);
      const travel = Math.hypot(x - me.x, z - me.z);
      const score = Math.min(1.6, path) * 2.7 + Math.min(2.6, space) * 0.45 -
        travel * 0.19 + (i === 0 ? 0.65 : Math.sign(z) * side * 0.09);
      if (score > best) {
        best = score;
        selected = i;
      }
    }
    target = selected;
    targetTick = tick;
    blockedAt = null;
  }

  function offense(state, me, other, d) {
    const tick = state.tick;
    // An opening dribble at walking pace gives a defender time to step in.
    // Reassess the lane after the probe, using the defender's new position.
    if (tick - state.startTick < probeTicks) {
      steer(me, 5.56, side * 0.25, 0.39);
      return;
    }
    const range = Math.hypot(me.x - rim.x, me.z);
    if (target === -1) pickLane(me, other, tick);
    const [x, z] = targets[target];
    const open = d > 1.6 && range >= 1.6 && range <= 5;
    const stalled = clearance(me, other, x, z) < 0.86 || Math.hypot(x - me.x, z - me.z) < 0.45;
    if (stalled) blockedAt ??= tick;
    else blockedAt = null;
    const blocked = blockedAt !== null && tick - blockedAt >= 60 && tick - targetTick >= 60;
    if (open || state.remainingTicks <= 360 || (blocked && turns >= 2)) {
      input.x = input.z = 0;
      input.shoot = open;
      input.jump = !open;
      const h = open ? 48 + Math.floor(25 * hold) : 42 + Math.floor(37 * hold);
      releaseAt = tick + h;
      return;
    }
    if (blocked) {
      turns++;
      side *= -1;
      pickLane(me, other, tick);
    }
    const [tx, tz] = targets[target];
    steer(me, tx, tz);
  }

  function defense(state, ai, other) {
    const me = ai.root, age = state.tick - state.startTick;
    const lead = reaction / 120;
    const x = other.x + lead * other.vx, z = other.z + lead * other.vz;
    const d = Math.hypot(me.x - x, me.z - z);
    const dx = rim.x - other.x, dz = -other.z;
    const length = Math.hypot(dx, dz);
    const nx = length ? dx / length : 1, nz = length ? dz / length : 0;
    const bx = other.bx - other.x, bz = other.bz - other.z;
    const lateral = Math.max(-0.38, Math.min(0.38, bz * nx - bx * nz));
    const close = other.gathering || other.dipping || other.airborne;
    const cushion = close ? 0.71 : gap;
    const offset = close ? lateral * 0.45 : shade + lateral * 0.58;
    steer(me, x + nx * cushion - nz * offset, z + nz * cushion + nx * offset);
    input.shoot = close && d < 1.85;
    moved ||= Math.hypot(other.x - originX, other.z - originZ) > 0.4;
    if (ai.guardJumpTick != null || ai.stealTick != null) return;
    // Commit early on some shooting dips. Otherwise wait for the visible
    // takeoff. A delayed contest can miss, especially against a quick shot.
    const inFront = (me.x - x) * nx + (me.z - z) * nz > d * 0.55;
    if (!jumped && inFront && d < 1.2 && state.tick >= ai.guardUntil &&
        (other.airborne || (challenge && other.dipping))) {
      input.jump = true;
      jumped = true;
      return;
    }
    // A low, descending bounce seen through the reaction delay should be
    // coming back up when the reaching arm extends. A crossover can beat it.
    if (!moved || !other.dribbling || age < reachAfter || state.tick < ai.stealUntil) return;
    const bounce = other.by < (other.bvy < 0 ? 0.63 : 0.26);
    if (bounce && d <= 1.28 && Math.hypot(x + bx - me.x, z + bz - me.z) <= 1.02) {
      input.steal = true;
      reachAfter = age + 216 + Math.floor(random() * 120);
    }
  }

  function decide(state, ai, ball) {
    const tick = state.tick;
    if (state.phase !== 'live' || (ai.attacking && ball.controllerId !== 'ai')) return stop();
    // Release on the scheduled integer step even if this is not a decision step.
    if (releaseAt !== null) {
      if (tick < releaseAt) return input;
      stop();
    }
    if (ai.shot) return stop();
    if (!ai.attacking) input.jump = input.steal = false;
    if (tick < nextDecision) return input;
    nextDecision = tick + interval;
    const delay = ai.attacking ? maxReaction : reaction;
    const other = memory[(tick - delay + memory.length) % memory.length];
    if (ai.attacking) {
      const me = ai.root;
      offense(state, me, other, Math.hypot(me.x - other.x, me.z - other.z));
    } else defense(state, ai, other);
    return input;
  }

  return { reset, observe, decide };
}
