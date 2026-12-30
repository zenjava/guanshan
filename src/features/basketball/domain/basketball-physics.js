import { Vector3, Quaternion } from 'three';
import { createCollisionGeometry, floorMaterial, sweep } from './basketball-collision.js';
import { createHands, finiteVector } from './basketball-hands.js';
import { createInterception } from './basketball-intercept.js';
import { createMotion, DT, HZ } from './basketball-motion.js';
import { solveDribble, solveShot } from './basketball-shot.js';

// Single writer for ball state. The simulation owns the 120 Hz clock,
// possession number and shot sequence; this module owns actual separation.
export function createBall(layout, { matchId = null, mass = .62 } = {}) {
  const radius = layout.ballRadius;
  const state = {
    matchId, possessionNo: 0, shotId: null, tick: 0, phase: 'dead', radius,
    p: new Vector3(), v: new Vector3(), q: new Quaternion(), omega: new Vector3(),
    ownerId: null, controllerId: null, hand: null, releaseTick: null,
    catchPoint: null, catchTick: null, catchHand: null, bounces: 0, net: 0, sleeping: false,
    intercepted: null,
  };
  const { p, v, q, omega } = state;
  const hands = createHands(state);
  const defense = createInterception(state, mass, emit);
  const geometry = createCollisionGeometry(layout);
  const motion = createMotion(layout, geometry, state, mass, emit, defense);
  const goal = new Vector3(), saved = new Vector3();
  let playerId = null, seq = 0, stable = 0, unavailable = 0, events = [];

  // step(N) advances [N-1,N]. A wrist release happens at the integer
  // endpoint N. Contacts before it carry the true fractional time.
  function emit(type, elapsed, details) {
    let absolute = state.tick - 1 + elapsed * HZ;
    if (Math.abs(absolute - Math.round(absolute)) < 1e-9) absolute = Math.round(absolute);
    const tick = Math.floor(absolute);
    events.push({
      type, matchId: state.matchId, possessionNo: state.possessionNo, shotId: state.shotId,
      tick, subTick: absolute - tick, seq: ++seq, playerId, hoopId: null,
      p: p.clone(), v: v.clone(), q: q.clone(), omega: omega.clone(), ...details,
    });
  }

  function clearPrediction() {
    state.catchPoint = state.catchTick = state.catchHand = null;
    state.bounces = 0;
  }

  function reset(context) {
    const id = context.matchId ?? state.matchId;
    if (id !== state.matchId) seq = 0;
    playerId = context.controllerId ?? context.playerId;
    stable = unavailable = 0;
    Object.assign(state, {
      matchId: id, possessionNo: context.possessionNo, tick: context.tick ?? 0,
      shotId: null, releaseTick: null, phase: 'held', controllerId: playerId,
      ownerId: playerId, hand: 'both', net: 0, sleeping: false, intercepted: null,
    });
    clearPrediction();
    motion.reset();
    defense.reset();
    defense.update(context.hands || [], playerId, null, 'ready');
    hands.update(context.hands || [], playerId, true);
    const a = hands.forSide('R'), b = hands.forSide('L');
    if (a && b && a.center.distanceToSquared(b.center) < .05 ** 2) p.lerpVectors(a.center, b.center, .5);
    else if (hands.find('hold')) p.copy(hands.find('hold').center);
    else if (finiteVector(context.p)) p.copy(context.p);
    else p.set(4.92, 1.1, 0);
    p.y = Math.max(radius, p.y);
    saved.copy(p);
    v.set(0, 0, 0);
    omega.set(0, 0, 0);
    q.identity();
    return state;
  }

  function snapshot() {
    return { ...state, p: p.clone(), v: v.clone(), q: q.clone(), omega: omega.clone(),
      catchPoint: state.catchPoint?.clone() ?? null };
  }

  function fault(reason, type = 'physicsFault') {
    p.copy(saved);
    v.set(0, 0, 0);
    omega.set(0, 0, 0);
    if (!Number.isFinite(q.lengthSq())) q.identity();
    state.phase = 'dead';
    state.ownerId = state.controllerId = state.hand = null;
    clearPrediction();
    emit(type, DT, { reason });
  }

  function lose() {
    const alreadyLost = state.phase === 'free';
    state.phase = 'free';
    state.ownerId = state.controllerId = state.hand = null;
    stable = unavailable = 0;
    clearPrediction();
    if (!alreadyLost) emit('controlLost', DT, { tLost: state.tick });
  }

  function attach({ sample }, elapsed) {
    state.ownerId = playerId;
    state.hand = sample.frame.hand;
    state.sleeping = false;
    stable = unavailable = 0;
    clearPrediction();
    const point = p.clone().addScaledVector(sample.normal, -radius);
    emit('handContact', elapsed, { hand: state.hand, point, normal: sample.normal.clone() });
    // Only the part of the step AFTER contact may be driven by the palm.
    const remaining = DT - elapsed;
    if (remaining > 1e-7) {
      // Cushion the catch. Keep the incoming velocity for the first part of
      // hand contact, then let the arm's cubic drive take over next tick.
      goal.copy(p).addScaledVector(v, remaining).lerp(sample.center, 20 * remaining);
      follow(goal, remaining, true);
    }
  }

  function follow(target, duration, exposed = false, input = null) {
    v.subVectors(target, p).divideScalar(duration).clampLength(0, 15);
    const obstruction = sweep(state, duration, geometry, 0);
    // A single-hand push is kinematic until an actual interception. The
    // remainder belongs to the same ballistic solver as a free dribble.
    if (exposed) {
      const start = DT - duration;
      const touch = defense.find(start, obstruction?.time ?? duration, 0);
      if (touch && (!obstruction || touch.time < obstruction.time)) {
        p.addScaledVector(v, touch.time);
        motion.spin(touch.time);
        const elapsed = start + touch.time;
        if (input?.dunk && touch.type === 'shotBlocked') {
          // The block itself knocks the ball out of the shooter's hands.
          // Publish the release at that fractional time, immediately before
          // the impulse, so the referee sees one attempt and one block.
          state.shotId = input.nextShotId;
          state.releaseTick = state.tick - 1;
          emit('release', elapsed, { kind: 'dunk', H: 0, hand: state.hand,
            p0: p.clone(), v0: v.clone(), distance: input.dunk.distance,
            hoopId: layout.hoops.plusX.id, blocked: true });
        }
        defense.deflect(touch, elapsed);
        motion.move(true, null, null, elapsed);
        return false;
      }
    }
    p.addScaledVector(v, obstruction ? Math.max(0, obstruction.time - 1e-6) : duration);
    if (obstruction) v.set(0, 0, 0);
    omega.multiplyScalar(Math.exp(-16 * duration));
    motion.spin(duration);
    return p.distanceToSquared(target) <= .010 ** 2;
  }

  function bounce(sample) {
    const frame = sample.frame;
    const launch = solveDribble(p, frame, radius, floorMaterial);
    state.phase = 'dribble';
    state.ownerId = state.hand = null;
    state.catchTick = state.tick + Math.round(HZ * launch.time);
    state.catchPoint = launch.target;
    state.catchHand = frame.catchHand ?? frame.hand;
    state.bounces = 0;
    v.copy(launch.v);
    omega.copy(launch.omega);
    emit('handReleased', DT, {
      hand: frame.hand, point: p.clone().addScaledVector(sample.normal, -radius),
      catchHand: state.catchHand, catchTick: state.catchTick,
    });
  }

  function shoot(input, sample, aligned) {
    const release = input.release, hoop = layout.hoops[release.hoopId || 'plusX'];
    if (!aligned || !sample || sample.frame.intent !== 'release' || state.phase !== 'held' ||
        state.ownerId !== release.playerId || state.controllerId !== release.playerId ||
        !hoop || release.shotId == null || !Number.isFinite(release.H)) {
      fault('handNotReady', 'releaseFailed');
      return;
    }
    const shot = release.kind === 'dunk'
      ? { p0: p.clone(), v0: v.clone(), omega: new Vector3(-v.z,0,v.x).multiplyScalar(.95),
          H: 0, distance: input.dunk?.distance }
      : solveShot({ p, H: release.H, playerId, hands: input.hands, players: input.players }, hoop);
    if (!finiteVector(shot.v0) || !finiteVector(shot.omega)) {
      fault('invalidLaunch', 'releaseFailed');
      return;
    }
    motion.reset();
    clearPrediction();
    state.phase = 'shot';
    state.shotId = release.shotId;
    state.releaseTick = state.tick;
    state.ownerId = state.controllerId = state.hand = null;
    v.copy(shot.v0);
    omega.copy(shot.omega);
    defense.beginShot(hoop);
    emit('release', DT, { ...shot, hand: sample.frame.hand, hoopId: hoop.id, kind: release.kind });
  }

  function constrained(input) {
    const release = input.phase === 'live' && input.release;
    const push = hands.find('push');
    const hold = hands.find('hold'), gather = hands.find('gather');
    const previous = hands.forSide(state.hand);
    let primary = release ? hands.find('release') : push || gather || hold;
    if (!release && !push && gather && state.hand !== 'both') {
      // The guide hand is still approaching. Never move the ball to an
      // isolated support palm just because the primary arm hit its limit.
      primary = previous?.frame.intent === 'gather' || previous?.frame.intent === 'hold' ? previous : null;
    }
    if (!primary) {
      if (release) return fault('missingReleaseHand', 'releaseFailed');
      // A one-tick IK limit should not fling the ball across the court.
      v.set(0, 0, 0);
      stable = 0;
      if (state.phase === 'dribble' || state.phase === 'free') {
        follow(p, DT, true);
        if (state.intercepted) return;
      }
      if (input.phase === 'live' && ++unavailable > 4) lose();
      return;
    }
    unavailable = 0;
    const side = primary.frame.hand;
    const second = hands.forSide(side === 'L' ? 'R' : 'L');
    const together = !push && !release && second &&
      (second.frame.intent === 'gather' || second.frame.intent === 'hold') &&
      primary.center.distanceToSquared(second.center) <= .020 ** 2;
    goal.copy(primary.center);
    if (together) goal.lerp(second.center, .5);
    // 'together' describes the destination. A defender may still reach an
    // exposed ball before the guide hand closes at the end of this step.
    const aligned = follow(goal, DT, !!input.dunk || (state.hand !== 'both' && !release), input);
    if (state.intercepted) return;
    if (release) return shoot(input, primary, aligned);

    if (push && state.phase !== 'free') {
      state.phase = 'dribble';
      state.hand = side;
      stable = 0;
      if (push.frame.detach) {
        if (aligned) bounce(push);
        else lose();
      }
      return;
    }
    state.hand = together ? 'both' : side;
    if (state.phase === 'held') return;
    stable = together && aligned ? stable + 1 : 0;
    if (stable >= 2) {
      const recovery = state.phase === 'free';
      state.phase = 'held';
      state.controllerId = state.ownerId = playerId;
      clearPrediction();
      emit('gathered', DT, { hand: 'both', recovery });
    }
  }

  function step(tick, input) {
    if (tick <= state.tick) return [];
    state.tick = tick;
    events = [];
    hands.update(input.hands || [], playerId);
    defense.update(input.hands || [], playerId, input.players, input.phase, input.dunk);
    const settled = input.phase === 'dead' || input.phase === 'result';
    if (state.intercepted && state.phase !== 'dead') {
      // The referee holds its dead-ball phase for the visible rebound.
      motion.move(true);
    } else if (state.phase === 'shot') {
      motion.move(settled);
    } else if (settled || state.phase === 'dead') {
      state.phase = 'dead';
      state.ownerId = state.controllerId = state.hand = null;
      v.set(0, 0, 0);
      omega.set(0, 0, 0);
      clearPrediction();
    } else if (state.ownerId === playerId && playerId != null) {
      constrained(input);
    } else if (input.release) {
      fault('noControl', 'releaseFailed');
    } else {
      const canReach = state.phase === 'dribble' || (state.phase === 'free' && input.canRecover !== false);
      motion.move(false, canReach ? hands.intercept : null, attach);
      if (!state.intercepted && state.phase === 'dribble' && !state.ownerId &&
          (state.catchTick == null || tick >= state.catchTick + 4 || state.bounces > 1)) lose();
    }
    if (state.intercepted) clearPrediction();
    motion.updateNet();
    if (finiteVector(p) && finiteVector(v) && finiteVector(omega) && Number.isFinite(q.lengthSq())) saved.copy(p);
    else fault('nonFinite');
    return events;
  }

  return { state, reset, step, snapshot };
}
