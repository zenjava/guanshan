import { Vector3 } from 'three';
import { courtLayout } from './court-layout.js';
import { createBasketballAI } from './basketball-ai.js';
import { createBall } from './basketball-physics.js';
import { createBasketballReferee } from './basketball-referee.js';
import { dunkImpulse, dunkDistance, dunkAvailable, planDunk, strideDunk } from './basketball-dunk.js';
import { blendStance, postureSpeed, toggleStance } from '../../player/domain/ground-posture.js';

const hz = 120, radius = 0.35, speed = 4.2, brake = 18;
const rim = courtLayout.hoops.plusX.center;
const idle = { x: 0, z: 0, shoot: false, jump: false, steal: false };
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

function makePlayer(id) {
  return {
    id, root: new Vector3(), velocity: new Vector3(), previous: new Vector3(),
    heading: 0, attacking: false, hasBall: false, phase: 'ready', jump: false,
    jumpTick: null, jumpAge: -1, jumpSpeed: 0, guard: false, guardJumpTick: null, guardUntil: 0,
    stealTick: null, stealUntil: 0, stealSide: 1, heldSteal: false,
    shot: null, heldShoot: false, heldJump: false, heldDunk: false, dunkDeniedUntil: 0, opponent: null,
    stance: 'stand', level: 0, posture: {low: 0, prone: 0}, leapTick: null,
  };
}

function face(actor, target, instant = false) {
  const dx = target.x - actor.root.x, dz = target.z - actor.root.z;
  if (dx * dx + dz * dz < 1e-8) return;
  const desired = Math.atan2(dx, dz);
  if (instant) {
    actor.heading = desired;
    return;
  }
  // Crossing under the basket must not flip the entire rig in one frame.
  const delta = desired - actor.heading;
  const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
  actor.heading += clamp(turn, -9 / hz, 9 / hz);
}

function limit(p) {
  p.x = clamp(p.x, radius, courtLayout.halfLength - radius);
  p.z = clamp(p.z, radius - courtLayout.halfWidth, courtLayout.halfWidth - radius);
}

// A planted shooter must not slide because the defender runs into them.
// Resolve any displacement rejected by a sideline against the other actor.
function separate(a, b) {
  const p = a.root, q = b.root;
  const dx = q.x - p.x, dz = q.z - p.z;
  const d = Math.hypot(dx, dz);
  if (d >= 2 * radius) return;
  const nx = d ? dx / d : 1, nz = d ? dz / d : 0;
  const share = a.shot ? 0 : b.shot ? 1 : 0.5;
  const gap = 2 * radius - d;
  p.x -= nx * gap * share;
  p.z -= nz * gap * share;
  limit(p);
  const remaining = 2 * radius - ((q.x - p.x) * nx + (q.z - p.z) * nz);
  q.x += nx * remaining;
  q.z += nz * remaining;
  limit(q);
  const rest = 2 * radius - ((q.x - p.x) * nx + (q.z - p.z) * nz);
  p.x -= nx * rest;
  p.z -= nz * rest;
  limit(p);
}

function cancel(actor) {
  if (actor.shot?.H == null) actor.shot = null;
  actor.guard = actor.guardJumpTick !== null;
  actor.heldShoot = actor.heldJump = actor.heldSteal = actor.heldDunk = false;
}

function actions(actor, intent, ball, tick) {
  if (intent.cancel) {
    cancel(actor);
    return;
  }
  const press = intent.shoot && !actor.heldShoot;
  const leap = intent.jump && !actor.heldJump;
  const swipe = intent.steal && !actor.heldSteal;
  const dunk = intent.dunk && !actor.heldDunk;
  actor.heldDunk = !!intent.dunk;
  actor.heldShoot = !!intent.shoot;
  actor.heldJump = !!intent.jump;
  actor.heldSteal = !!intent.steal;
  if (!actor.attacking) {
    if (leap && !actor.jump && actor.stealTick === null && tick >= actor.guardUntil) {
      actor.guardJumpTick = tick;
      actor.guardUntil = tick + 120;
    } else if (swipe && actor.phase === 'live' && !actor.jump && actor.guardJumpTick === null &&
               actor.stealTick === null && tick >= actor.stealUntil) {
      actor.stealTick = tick;
      actor.stealUntil = tick + 95;
      // Choose the reaching shoulder once. Keep it committed if the
      // dribbler changes hands, so a crossover can evade an early swipe.
      const x=ball.p.x-actor.root.x+.076*ball.v.x, z=ball.p.z-actor.root.z+.076*ball.v.z;
      actor.stealSide = x*Math.cos(actor.heading)-z*Math.sin(actor.heading) < 0 ? -1 : 1;
    }
    actor.guard = (actor.stealTick === null && !!intent.shoot) || actor.guardJumpTick !== null;
    return;
  }
  if (!actor.hasBall) return;
  if (dunk && !actor.shot && !actor.jump) {
    if (dunkAvailable(actor)) {
      actor.shot = {
        kind: 'dunk', pressTick: tick, H: 0, T: null, distance: dunkDistance(actor),
        gatheredTick: ball.phase === 'held' ? tick : null, releaseTick: null,
      };
      actor.dunkDeniedUntil = 0;
    } else actor.dunkDeniedUntil = tick + hz;
  }
  if (!actor.shot && !actor.jump && (press || leap)) {
    actor.shot = {
      kind: leap ? 'jump' : 'stand', pressTick: tick, H: null, T: null,
      gatheredTick: ball.phase === 'held' ? tick : null, releaseTick: null,
    };
  }
  const shot = actor.shot;
  if (!shot || shot.H !== null) return;
  const h = tick - shot.pressTick;
  if (h >= hz || !(shot.kind === 'jump' ? intent.jump : intent.shoot)) shot.H = Math.min(hz, h);
}

function updatePosture(actor, intent, tick, live, ball) {
  const free = live && !actor.shot && !actor.jump && actor.leapTick === null &&
    actor.guardJumpTick === null && actor.stealTick === null;
  if (free) {
    if (intent.crouch) actor.stance = toggleStance(actor.stance, 'crouch');
    if (intent.prone) actor.stance = toggleStance(actor.stance, 'prone');
    if (intent.leap) actor.leapTick = tick + 22;
  }
  const freshAction = intent.shoot && !actor.heldShoot || intent.jump && !actor.heldJump ||
    intent.dunk && !actor.heldDunk || intent.steal && !actor.heldSteal;
  const stand = !live || actor.jump || actor.shot || actor.leapTick !== null ||
    actor.guardJumpTick !== null || actor.stealTick !== null || freshAction || intent.run;
  if (stand) actor.stance = 'stand';
  const highReturn = ball.controllerId === actor.id && ball.catchPoint?.y > .72;
  const pose = highReturn && actor.stance === 'prone' ? 'crouch' : actor.stance;
  actor.level = blendStance(actor.level, pose, 1 / hz, stand ? 16 : 5.35, actor.posture);
}

function armShot(actor, tick) {
  const shot = actor.shot;
  if (!shot || shot.T !== null || shot.H === null || shot.gatheredTick === null) return;
  if (Math.hypot(actor.velocity.x, actor.velocity.z) > brake * 18 / hz + 1e-7) return;
  if (shot.kind === 'dunk') return planDunk(actor,tick);
  shot.T = tick;
  shot.releaseTick = tick + 54;
}

function move(actor, intent, ball, tick) {
  const p = actor.root, v = actor.velocity;
  actor.previous.copy(p);
  if (actor.shot?.approach && (actor.phase === 'live' || actor.jump)) {
    strideDunk(actor,tick);
    return;
  }
  let x = intent.x || 0, z = intent.z || 0;
  if (actor.shot?.kind === 'dunk' && ball.phase === 'dribble' && !ball.ownerId && ball.catchPoint) {
    // Keep the last running step on the line of a detached dribble. Braking
    // immediately here would strand a forward bounce beyond the arms.
    x = v.x / speed;
    z = v.z / speed;
  } else if (actor.phase !== 'live' || actor.shot || actor.guardJumpTick !== null) {
    x = z = 0;
  } else if (actor.stealTick !== null) {
    // Plant the lead foot, make a short step and recover. A mistimed swipe
    // leaves a real opening, with no teleport to a distant ball.
    const age = tick - actor.stealTick;
    const drive = .42 * Math.sin(Math.PI * clamp(age / 24, 0, 1));
    const balance = .32 + .68 * clamp((age - 27) / 27, 0, 1);
    x = x * balance + Math.sin(actor.heading) * drive;
    z = z * balance + Math.cos(actor.heading) * drive;
  } else if (actor.attacking && !actor.hasBall && ball.phase === 'free') {
    // Only the original attacker can reach for a fumbled ball. The hand
    // collision still decides whether the rescue actually succeeds.
    x = (ball.p.x - p.x) * 2.5;
    z = (ball.p.z - p.z) * 2.5;
  }
  const walking = actor.id === 'player' && intent.run === false && actor.shot?.kind !== 'dunk';
  const maxSpeed = walking ? 2.85 : speed;
  const limitSpeed = maxSpeed * postureSpeed(actor.posture);
  let k = limitSpeed / Math.max(1, Math.hypot(x, z));
  x *= k;
  z *= k;
  // A small adjustment of the final stride (at most 7.5 cm) lets the
  // torso meet a returning dribble. Never move the ball, pull an idle
  // player along, override a shot's braking or force a missed catch.
  const remaining = (ball.catchTick - tick + 1) / hz;
  if (actor.attacking && !actor.shot && (x || z) && !ball.ownerId && ball.phase === 'dribble' &&
      ball.catchPoint && remaining > 0 && remaining <= 0.1) {
    const low = ball.catchPoint.y < 0.76;
    const crawl = ball.catchPoint.y < .60;
    const side = (ball.catchHand === 'L' ? 1 : -1) * (crawl ? .30 : low ? .345 : .332);
    const front = crawl ? .39 : low ? .263 : .29;
    const c = Math.cos(actor.heading), s = Math.sin(actor.heading);
    const ex = ball.catchPoint.x - p.x - v.x * remaining - c * side - s * front;
    const ez = ball.catchPoint.z - p.z - v.z * remaining + s * side - c * front;
    const miss = Math.hypot(ex, ez);
    if (miss > 0.12) {
      const correction = Math.min(0.75, (miss - 0.12) / remaining) / miss;
      x += ex * correction;
      z += ez * correction;
      k = limitSpeed / Math.max(limitSpeed, Math.hypot(x, z));
      x *= k;
      z *= k;
    }
  }
  const dx = x - v.x, dz = z - v.z;
  const maxDelta = (actor.shot || (!x && !z) ? brake : 12) / hz;
  const f = Math.min(1, maxDelta / (Math.hypot(dx, dz) || 1));
  if (!actor.jump) {
    v.x += f * dx;
    v.z += f * dz;
  }
  p.x += v.x / hz;
  p.z += v.z / hz;
  limit(p);
}

function jump(actor, tick, ball) {
  const shot = actor.shot;
  const jumpShot = shot?.kind === 'jump' && shot.T !== null && tick === shot.T + 18;
  const dunk = shot?.kind === 'dunk' && tick === shot.launchTick;
  const jumpGuard = actor.guardJumpTick !== null && tick === actor.guardJumpTick + 12;
  if (!actor.jump && actor.leapTick !== null && actor.phase !== 'live') actor.leapTick = null;
  const leap = actor.leapTick !== null && tick >= actor.leapTick && !actor.jump &&
    (!actor.hasBall || (ball.ownerId === actor.id && ball.phase === 'held'));
  if (jumpShot || jumpGuard || dunk || leap) {
    actor.jumpSpeed = dunk ? dunkImpulse : jumpShot ? 2.9 : 3.21;
    actor.jump = true;
    actor.jumpTick = tick;
  }
  if (!actor.jump) return;
  actor.jumpAge = tick - actor.jumpTick;
  const t = actor.jumpAge / hz;
  actor.root.y = t * (actor.jumpSpeed - 4.905 * t);
  actor.velocity.y = actor.jumpSpeed - 9.81 * t;
  if (actor.jumpAge > 0 && actor.root.y <= 0) {
    actor.root.y = actor.velocity.y = 0;
    actor.jump = false;
    actor.jumpTick = actor.guardJumpTick = actor.leapTick = null;
    actor.jumpAge = -1;
    actor.guard = !actor.attacking && actor.heldShoot;
  }
}

function place(actor, state, x, z) {
  actor.root.set(x, 0, z);
  actor.previous.copy(actor.root);
  actor.velocity.set(0, 0, 0);
  actor.attacking = actor.id === state.attacker;
  actor.hasBall = actor.attacking;
  actor.phase = state.phase;
  actor.guard = actor.jump = false;
  actor.heldShoot = actor.heldJump = actor.heldSteal = actor.heldDunk = false;
  actor.dunkDeniedUntil = 0;
  actor.stealTick = null;
  actor.stealUntil = 0;
  actor.shot = actor.jumpTick = actor.guardJumpTick = null;
  actor.leapTick = null;
  actor.stance = 'stand';
  actor.level = actor.posture.low = actor.posture.prone = 0;
  actor.guardUntil = actor.jumpSpeed = 0;
  actor.jumpAge = -1;
  actor.heading = actor.attacking ? Math.PI / 2 : -Math.PI / 2;
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' +
    Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

// There is no rAF here. The scene supplies exactly one input per 1/120 s
// step and owns interpolation, replay and pausing between these boundaries.
export function createBasketballSimulation({
  mode = 'duel', rigs, seed = Math.floor(Math.random() * 4294967296),
  matchId = makeId(), onEvent, history,
}) {
  const practice = mode === 'practice';
  const players = { player: makePlayer('player') };
  const actors = [players.player];
  let ai;
  if (!practice) {
    ai = createBasketballAI(seed);
    players.ai = makePlayer('ai');
    actors.push(players.ai);
    Object.defineProperty(players.player, 'opponent', { value: players.ai, enumerable: false });
    Object.defineProperty(players.ai, 'opponent', { value: players.player, enumerable: false });
  }
  const ball = createBall(courtLayout, { matchId });
  const ref = createBasketballReferee({ mode, seed, matchId, history });
  const { state } = ref;
  const hands = [], poses = {};
  const frame = { state, players, ball: ball.state, poses, events: [] };
  const fallback = new Vector3();
  const physicsInput = { hands, players, attacker: 'player', phase: 'ready', release: null, canRecover: true };
  let closed = false;

  function publish(events) {
    frame.events = events;
    frame.ball = ball.state;
    if (onEvent) for (const event of events) onEvent(event, state);
    return events;
  }

  function pose(events) {
    for (const actor of actors) {
      actor.phase = state.phase;
      actor.hasBall = actor.id === ball.state.controllerId;
      const rig = rigs[actor.id];
      poses[actor.id] = rig.finishPose(state.tick, actor, ball.state, events) || rig.snapshot();
    }
  }

  function resetActors(keepPoint = false) {
    const attack = players[state.attacker];
    const x = practice ? keepPoint ? attack.root.x : 8.19 : 4.5;
    const z = keepPoint ? attack.root.z : 0;
    place(attack, state, x, z);
    face(attack, rim, true);
    if (attack.opponent) place(attack.opponent, state, 6.5, 0);
    hands.length = 0;
    for (const actor of actors) {
      const initial = rigs[actor.id].reset(actor, state.tick);
      if (initial) hands.push(...initial);
    }
    fallback.copy(attack.root);
    fallback.y = 1.1;
    fallback.x += Math.sin(attack.heading) * 0.42;
    fallback.z += Math.cos(attack.heading) * 0.42;
    ball.reset({ matchId, possessionNo: state.possessionNo, controllerId: state.attacker,
      playerId: state.attacker, hands, tick: state.tick, p: fallback });
    frame.ball = ball.state;
    pose([]);
    ai?.reset(state.tick, players.player, ball.state);
  }

  function step(input = idle) {
    if (closed || state.awaitingNext || state.phase === 'result') return publish([]);
    const events = [];
    ref.advance(events);
    const { tick, attacker, phase } = state;
    const offense = players[attacker];
    const isLive = phase === 'live';
    const cpu = ai?.decide(state, players.ai, ball.state);
    for (const actor of actors) {
      const intent = actor.id === 'ai' ? cpu : input;
      actor.phase = phase;
      actor.hasBall = actor.id === ball.state.controllerId;
      updatePosture(actor, intent, tick, isLive, ball.state);
      if (actor.stealTick !== null && tick - actor.stealTick >= 54) actor.stealTick = null;
      if (actor.leapTick === null && (isLive || (!actor.attacking && phase === 'flight' && ball.state.v.y > 0))) {
        actions(actor, intent, ball.state, tick);
      }
      else {
        actor.heldShoot = !!intent.shoot;
        actor.heldJump = !!intent.jump;
        actor.heldSteal = !!intent.steal;
        actor.heldDunk = !!intent.dunk;
        actor.guard = actor.guardJumpTick !== null;
      }
      move(actor, intent, ball.state, tick);
    }
    if (!practice) separate(players.player, players.ai);
    hands.length = 0;
    for (const actor of actors) {
      const p = actor.root, last = actor.previous;
      actor.velocity.x = (p.x - last.x) * hz;
      actor.velocity.z = (p.z - last.z) * hz;
      if (isLive && actor.attacking) armShot(actor, tick);
      if (actor.shot?.releaseTick != null && tick > actor.shot.releaseTick +
          (actor.shot.kind === 'dunk' ? 69 : 42)) actor.shot = null;
      jump(actor, tick, ball.state);
      if (!actor.shot && !actor.jump) {
        const marking = !actor.attacking && phase === 'flight' && ball.state.v.y > 0;
        face(actor, isLive || phase === 'ready' || marking ? actor.attacking ? rim : actor.opponent.root : ball.state.p);
      }
      hands.push(...rigs[actor.id].planHands(tick, actor, ball.state));
    }
    const shot = offense.shot;
    physicsInput.phase = phase;
    physicsInput.attacker = attacker;
    physicsInput.canRecover = state.lostTick === null || tick - state.lostTick <= 90;
    physicsInput.dunk = isLive && shot?.kind === 'dunk' && offense.jump ? shot : null;
    physicsInput.nextShotId = state.shotId + 1;
    physicsInput.release = isLive && shot?.releaseTick === tick ?
      { playerId: attacker, kind: shot.kind, H: shot.H, shotId: state.shotId + 1, hoopId: courtLayout.hoops.plusX.id } : null;
    const physical = ball.step(tick, physicsInput);
    if (physical.length) events.push(...physical);
    if (isLive && shot) {
      if (ball.state.controllerId !== attacker && ball.state.phase !== 'shot') offense.shot = null;
      else if (ball.state.phase === 'held' && shot.gatheredTick === null) {
        shot.gatheredTick = tick;
        armShot(offense, tick);
      }
    }
    ref.consume(physical, ball.state, offense, events);
    if (state.phase === 'dead' && !state.lastShot) offense.shot = null;
    pose(events);
    ai?.observe(tick, players.player, ball.state, poses.player);
    return publish(events);
  }

  function next() {
    const events = [];
    if (closed || !ref.next(events)) return false;
    if (state.phase === 'ready') resetActors(practice);
    publish(events);
    return true;
  }

  function resetPractice() {
    if (closed || !practice || state.status !== 'playing' ||
      (state.phase !== 'live' && state.phase !== 'ready')) return false;
    state.lostTick = null;
    // Do not include the repositioning cut in a later highlight.
    if (state.phase === 'live') state.startTick = state.tick + 1;
    resetActors();
    return true;
  }

  function finishPractice() {
    const events = [];
    if (closed || !ref.finishPractice(events)) return false;
    publish(events);
    return true;
  }

  function close() {
    if (closed) return;
    closed = true;
    ref.close();
    hands.length = 0;
  }

  resetActors();
  return {
    step, state, players, frame, rigs, next, close, resetPractice, finishPractice,
    cancelInput: () => cancel(players.player),
    get ball() { return ball.state; },
  };
}
