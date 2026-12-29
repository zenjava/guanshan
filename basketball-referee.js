import { courtLayout } from './court-layout.js';

const rim = courtLayout.hoops.plusX;
const attackTicks = 1440, flightTicks = 720;
const byTime = (a, b) => a.tick - b.tick || (a.subTick || 0) - (b.subTick || 0) || (a.seq || 0) - (b.seq || 0);

function outside(event) {
  const p = event.point || event.p;
  return event.outside || event.outOfBounds ||
    (p && (p.x < 0 || p.x > courtLayout.halfLength || Math.abs(p.z) > courtLayout.halfWidth));
}

// Only this module changes the possession, attempts, score and result. No
// rendering, playback or storage callback can manufacture a scoring event.
export function createBasketballReferee({ mode, seed, matchId, history }) {
  const practice = mode === 'practice';
  const state = {
    mode, seed, matchId, startedAt: Date.now(), endedAt: null, tick: 0,
    phase: 'ready', status: 'playing', winner: null, next: null, awaitingNext: false,
    possessionNo: 1, attacker: 'player', possessionTick: 0, readyTicks: 240, startTick: 240,
    remainingTicks: practice ? null : attackTicks, deadUntil: 0,
    score: { player: 0, ai: 0 }, attempts: { player: 0, ai: 0 },
    blocks: { player: 0, ai: 0 }, steals: { player: 0, ai: 0 },
    shotId: 0, lastShot: null, lastResult: null, goals: [], lostTick: null,
  };
  let uncontrolled = null, finishRequested = false;
  history?.begin(state);

  function finish() {
    if (state.status !== 'playing') return;
    state.status = 'finished';
    state.endedAt = Date.now();
    if (!practice) {
      const { player, ai } = state.score;
      state.winner = player === ai ? 'draw' : player > ai ? 'player' : 'ai';
    }
    state.next = 'result';
  }

  function settle(reason, events, event) {
    if (state.phase !== 'live' && state.phase !== 'flight') return;
    const { lastShot, attacker, possessionNo } = state;
    const tick = event?.tick ?? state.tick;
    const scored = reason === 'scored';
    const defended = reason === 'blocked' || reason === 'stolen';
    state.phase = 'dead';
    // Contacts can fall between two steps. Show all 108 ticks starting at
    // the first settled frame, preserving the actual contact time below.
    state.deadUntil = defended ? state.tick + 108 : tick + (scored ? 120 : 60);
    state.lastResult = { reason, playerId: attacker, tick, shotId: lastShot?.shotId ?? null };
    if (defended) {
      state.lastResult.defenderId = event.defenderId;
      const counts = reason === 'blocked' ? state.blocks : state.steals;
      counts[event.defenderId]++;
    }
    state.next = 'possession';
    let goal;
    if (scored) {
      state.score[attacker]++;
      goal = {
        matchId, shotId: lastShot.shotId, scorerId: attacker, possessionNo,
        releaseTick: lastShot.releaseTick, kind: lastShot.kind, distance: lastShot.distance,
        p0: lastShot.p0, tick, scoreAfter: { ...state.score }, clipStatus: 'pending',
      };
      state.goals.push(goal);
    }
    if (practice ? finishRequested || state.attempts.player >= 100 :
      state.score[attacker] >= 5 || possessionNo >= 24) finish();
    // Submit the match and optional goal together before exposing the score to
    // the recorder. Its clip will be written separately after the tail frames.
    history?.write(state, goal);
    if (goal) events.push({ type: 'basketScored', ...goal, subTick: event.subTick || 0 });
    events.push({ type: 'possessionEnd', matchId, possessionNo, ...state.lastResult, next: state.next });
  }

  function released(event) {
    if (event.playerId !== state.attacker || event.shotId !== state.shotId + 1 ||
      (!practice && event.tick > state.startTick + attackTicks)) return;
    const p = event.p0 || event.p;
    state.phase = 'flight';
    state.shotId = event.shotId;
    state.attempts[state.attacker]++;
    state.lastShot = {
      shotId: state.shotId, playerId: state.attacker, releaseTick: event.tick,
      kind: event.kind, H: event.H, C: event.C || 0,
      p0: { x: p.x, y: p.y, z: p.z },
      // A dunk leaves the hand right over the hoop. Show the horizontal
      // distance at the start of the move, preserving the true p0 for replay.
      distance: event.kind==='dunk' && Number.isFinite(event.distance) ? event.distance :
        Math.hypot(p.x - rim.center.x, p.z - rim.center.z),
    };
    history?.write(state);
  }

  function advance(events) {
    state.tick++;
    if (state.phase === 'ready') {
      state.readyTicks = state.startTick - state.tick;
      if (state.readyTicks <= 0) {
        state.phase = 'live';
        events.push({ type: 'possessionStart', matchId, tick: state.tick,
          possessionNo: state.possessionNo, playerId: state.attacker });
      }
    }
    if (!practice && state.phase === 'live') {
      state.remainingTicks = Math.max(0, state.startTick + attackTicks - state.tick);
    }
  }

  function consume(physical, ball, shooter, events) {
    if (state.phase === 'dead') {
      if (state.tick >= state.deadUntil && !state.awaitingNext) {
        state.awaitingNext = true;
        events.push({ type: 'nextReady', matchId, tick: state.tick, next: state.next,
          shotId: state.lastResult.shotId, possessionNo: state.possessionNo });
      }
      return;
    }
    if (state.phase !== 'live' && state.phase !== 'flight') return;
    if (physical.length > 1) physical.sort(byTime);
    const defender = state.attacker === 'player' ? 'ai' : 'player';
    for (const event of physical) {
      if (event.matchId !== matchId || event.tick < state.startTick ||
          (event.possessionNo != null && event.possessionNo !== state.possessionNo)) continue;
      const defended = !practice && event.playerId === state.attacker && event.defenderId === defender;
      if (state.phase === 'live') {
        if (event.type === 'release') released(event);
        else if (event.shotId == null) {
          if (event.type === 'ballStolen' && defended) return settle('stolen', events, event);
          if (event.type === 'controlLost') state.lostTick ??= event.tick;
          if (event.type === 'outOfBounds' || (event.type === 'floorHit' && outside(event))) {
            return settle('out', events, event);
          }
        }
        continue;
      }
      const time = event.tick + (event.subTick || 0);
      if (event.shotId !== state.shotId || time < state.lastShot.releaseTick ||
          time > state.lastShot.releaseTick + flightTicks) continue;
      if (event.type === 'shotBlocked' && defended) return settle('blocked', events, event);
      if (event.type === 'hoopPassed' && event.hoopId === rim.id) return settle('scored', events, event);
      if (event.type === 'floorHit') return settle(outside(event) ? 'out' : 'miss', events, event);
      if (event.type === 'outOfBounds') return settle('out', events, event);
    }
    if (state.phase === 'flight') {
      if (state.tick >= state.lastShot.releaseTick + flightTicks) settle('miss', events);
      else if (ball.phase === 'dead') settle('fault', events);
      return;
    }
    // An on-time release has already had the chance to beat the buzzer.
    if (state.remainingTicks === 0) return settle('timeout', events);
    if (ball.phase === 'dead') return settle('fault', events);
    if (ball.controllerId === state.attacker) {
      state.lostTick = uncontrolled = null;
    } else {
      uncontrolled ??= state.tick;
      if (state.lostTick !== null) {
        const elapsed = state.tick - state.lostTick;
        if (elapsed >= 120 || (elapsed >= 90 && ball.ownerId !== state.attacker)) return settle('lost', events);
      } else if (state.tick - uncontrolled >= 120) return settle('fault', events);
    }
    const shot = shooter.shot;
    if (shot && ((shot.releaseTick != null && state.tick >= shot.releaseTick) ||
      (shot.gatheredTick == null && state.tick - shot.pressTick >= 120))) settle('fault', events);
  }

  function result(events) {
    state.phase = 'result';
    state.next = null;
    state.awaitingNext = false;
    events.push({ type: 'matchEnd', matchId, tick: state.tick, winner: state.winner, score: { ...state.score } });
  }

  function next(events) {
    if (!state.awaitingNext || state.phase !== 'dead') return false;
    if (state.next === 'result') {
      result(events);
      return true;
    }
    state.awaitingNext = false;
    state.next = null;
    state.possessionNo++;
    if (!practice) state.attacker = state.attacker === 'player' ? 'ai' : 'player';
    state.possessionTick = state.tick;
    state.readyTicks = 120;
    state.startTick = state.tick + state.readyTicks;
    state.remainingTicks = practice ? null : attackTicks;
    state.phase = 'ready';
    state.deadUntil = 0;
    state.lastShot = state.lastResult = state.lostTick = uncontrolled = null;
    return true;
  }

  function finishPractice(events) {
    if (!practice || state.status !== 'playing') return false;
    finishRequested = true;
    if (state.phase !== 'flight') {
      finish();
      history?.write(state);
      if (state.phase !== 'dead') result(events);
    }
    return true;
  }

  function close() {
    if (state.status === 'playing') {
      state.status = 'abandoned';
      state.endedAt = Date.now();
    }
    history?.end(state);
  }
  return { state, advance, consume, next, close, finishPractice };
}
