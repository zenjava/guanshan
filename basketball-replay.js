import { Quaternion, Vector3 } from 'three';
import { courtLayout } from './court-layout.js';

// The recorder consumes completed simulation ticks. A playback frame is an
// independent presentation pose, never an input to the referee or physics.
const HZ = 120, SLOTS = 8 * HZ + 1, TAIL = 96;
const HEAD = 1024, BALL = 32, POSE = 364, HIT = 48, MAX_BYTES = 256 * 1024;
const MAGIC = 0x31425347; // "GSB1", all numbers little-endian
const actors = ['player', 'ai'];
const owners = [null, ...actors], hands = [null, 'L', 'R', 'both'];
const phases = ['held', 'dribble', 'free', 'shot', 'dead'];
const actions = ['idle', 'dribble', 'gather', 'hold', 'stand', 'jump', 'follow', 'defend', 'contest', 'land', 'cheer',
  'dunk', 'finishDunk'];
// Keep the v1 contact codes stable. A defender's hand also produces a
// sub-tick velocity change for live interpolation, even on a scoreless play.
const contacts = ['floorHit', 'boardHit', 'rimHit', 'supportHit', 'shotBlocked', 'ballStolen'];
const markers = new Set(['handContact', 'handReleased', 'gathered', 'release', 'hoopPassed', 'basketScored']);
const landmarks = ['pelvis', 'chest', 'head', 'leftHand', 'rightHand', 'focusPoint'];
const empty = [];
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const mix = (a, b, t) => a + (b - a) * t;
const code = (values, value) => Math.max(0, values.indexOf(value));
const i16 = v => clamp(Math.round(v), -32767, 32767);

function makePose(id) {
  const pose = {
    id, rigVersion: 1, root: new Vector3(), velocity: new Vector3(), heading: 0,
    rotations: new Float32Array(160), translations: new Float32Array(6),
    phase: 'idle', activeHand: null,
  };
  for (let i = 3; i < 160; i += 4) pose.rotations[i] = 1;
  for (const key of landmarks) pose[key] = new Vector3();
  return pose;
}
function makeBall() {
  return {p: new Vector3(), v: new Vector3(), q: new Quaternion(), radius: courtLayout.ballRadius, net: 0};
}
function makeFrame(mode) {
  const poses = {player: makePose('player')};
  if (mode === 'duel') poses.ai = makePose('ai');
  return {mode, actors: poses, poses, ball: makeBall(), score: {player: 0, ai: 0}};
}
function copyPose(out, pose) {
  out.root.copy(pose.root);
  out.velocity.copy(pose.velocity);
  out.heading = pose.heading;
  out.rotations.set(pose.rotations);
  out.translations.set(pose.translations);
  out.phase = pose.phase;
  out.activeHand = pose.activeHand;
  for (const key of landmarks) out[key].copy(pose[key] || pose.root);
}
function copyBall(out, ball) {
  out.p.copy(ball.p);
  out.v.copy(ball.v);
  out.q.copy(ball.q);
  out.net = ball.net || 0;
  out.phase = ball.phase;
  out.ownerId = ball.ownerId;
  out.controllerId = ball.controllerId;
  out.hand = ball.hand;
}
function copyFlags(out, src) {
  out.matchId = src.matchId;
  out.shotId = src.shotId;
  out.attacker = src.attacker;
  out.phase = src.phase;
  out.possessionNo = src.possessionNo;
  out.releaseTick = src.lastShot?.releaseTick ?? src.releaseTick;
  out.resultReason = src.lastResult?.reason ?? src.resultReason;
  out.resultTick = src.lastResult?.tick ?? src.resultTick;
  out.score.player = src.score.player;
  out.score.ai = src.score.ai;
  out.tick = src.tick;
}
function blendPose(out, a, b, t) {
  out.root.lerpVectors(a.root, b.root, t);
  out.velocity.lerpVectors(a.velocity, b.velocity, t);
  const turn = b.heading - a.heading;
  out.heading = t === 1 ? b.heading : a.heading + t * Math.atan2(Math.sin(turn), Math.cos(turn));
  for (let i = 0; i < 160; i += 4) Quaternion.slerpFlat(out.rotations, i, a.rotations, i, b.rotations, i, t);
  for (let i = 0; i < 6; i++) out.translations[i] = mix(a.translations[i], b.translations[i], t);
  const base = t < 1 ? a : b;
  out.phase = base.phase;
  out.activeHand = base.activeHand;
  for (const key of landmarks) out[key].lerpVectors(a[key], b[key], t);
}

// A contact is a knot with two tangents. A straight blend between the two
// enclosing simulation ticks would cut through the backboard on a bank shot.
function blendBall(out, a, b, alpha, hits) {
  const state = alpha < 1 ? a : b;
  out.phase = state.phase;
  out.ownerId = state.ownerId;
  out.controllerId = state.controllerId;
  out.hand = state.hand;
  out.net = mix(a.net, b.net, alpha);
  let left = a, right = b, lo = 0, hi = 1;
  if (hits) {
    for (const h of hits) {
      if (h.subTick <= alpha) { left = h; lo = h.subTick; }
      else { right = h; hi = h.subTick; break; }
    }
  }
  const t = (alpha - lo) / (hi - lo), dt = (hi - lo) / HZ;
  const v0 = left.v, v1 = right.vBefore || right.v;
  out.p.lerpVectors(left.p, right.p, t*t*(3-2*t))
    .addScaledVector(v0, dt*t*(1-t)*(1-t)).addScaledVector(v1, -dt*t*t*(1-t));
  out.q.slerpQuaternions(left.q, right.q, t);
  out.v.lerpVectors(v0, v1, t);
}

function putPosition(view, offset, p) {
  view.setFloat32(offset, p.x, true);
  view.setFloat32(offset+4, p.y, true);
  view.setFloat32(offset+8, p.z, true);
}
function getPosition(view, offset, p) {
  p.set(view.getFloat32(offset, true), view.getFloat32(offset+4, true), view.getFloat32(offset+8, true));
}
function putVelocity(view, offset, v) {
  view.setInt16(offset, i16(v.x * 100), true);
  view.setInt16(offset+2, i16(v.y * 100), true);
  view.setInt16(offset+4, i16(v.z * 100), true);
}
function getVelocity(view, offset, v) {
  v.set(view.getInt16(offset, true), view.getInt16(offset+2, true), view.getInt16(offset+4, true)).multiplyScalar(.01);
}
function putRotation(view, offset, q) {
  view.setInt16(offset, i16(q.x * 32767), true);
  view.setInt16(offset+2, i16(q.y * 32767), true);
  view.setInt16(offset+4, i16(q.z * 32767), true);
  view.setInt16(offset+6, i16(q.w * 32767), true);
}
function getRotation(view, offset, q) {
  q.set(view.getInt16(offset, true), view.getInt16(offset+2, true),
        view.getInt16(offset+4, true), view.getInt16(offset+6, true)).normalize();
}
function packBall(view, offset, ball) {
  putPosition(view, offset, ball.p);
  putRotation(view, offset+12, ball.q);
  putVelocity(view, offset+20, ball.v);
  view.setUint8(offset+26, code(phases, ball.phase));
  view.setUint8(offset+27, code(owners, ball.ownerId));
  view.setUint8(offset+28, code(owners, ball.controllerId));
  view.setUint8(offset+29, code(hands, ball.hand));
  view.setUint16(offset+30, Math.round(clamp(ball.net, 0, 1) * 65535), true);
}
function unpackBall(view, offset, ball) {
  getPosition(view, offset, ball.p);
  getRotation(view, offset+12, ball.q);
  getVelocity(view, offset+20, ball.v);
  ball.phase = phases[view.getUint8(offset+26)];
  ball.ownerId = owners[view.getUint8(offset+27)];
  ball.controllerId = owners[view.getUint8(offset+28)];
  ball.hand = hands[view.getUint8(offset+29)];
  ball.net = view.getUint16(offset+30, true) / 65535;
}
function packPose(view, offset, pose) {
  putPosition(view, offset, pose.root);
  view.setFloat32(offset+12, pose.heading, true);
  for (let i = 0; i < 160; i++) view.setInt16(offset+16+2*i, i16(pose.rotations[i]*32767), true);
  for (let i = 0; i < 6; i++) view.setFloat32(offset+336+4*i, pose.translations[i], true);
  view.setUint8(offset+360, code(actions, pose.phase));
  view.setUint8(offset+361, code(hands, pose.activeHand));
}
function unpackPose(view, offset, pose) {
  getPosition(view, offset, pose.root);
  pose.heading = view.getFloat32(offset+12, true);
  for (let i = 0; i < 160; i += 4) {
    const j = offset+16+2*i;
    const x = view.getInt16(j, true), y = view.getInt16(j+2, true);
    const z = view.getInt16(j+4, true), w = view.getInt16(j+6, true);
    const length = Math.sqrt(x*x + y*y + z*z + w*w);
    pose.rotations[i] = x/length;
    pose.rotations[i+1] = y/length;
    pose.rotations[i+2] = z/length;
    pose.rotations[i+3] = w/length;
  }
  for (let i = 0; i < 6; i++) pose.translations[i] = view.getFloat32(offset+336+4*i, true);
  pose.phase = actions[view.getUint8(offset+360)];
  pose.activeHand = hands[view.getUint8(offset+361)];
}
function packContact(view, offset, hit, start) {
  view.setUint16(offset, hit.tick - start, true);
  view.setUint8(offset+2, contacts.indexOf(hit.type));
  view.setUint32(offset+4, hit.seq, true);
  view.setFloat32(offset+8, Math.min(hit.subTick, .99999994), true);
  putPosition(view, offset+12, hit.p);
  putRotation(view, offset+24, hit.q);
  putVelocity(view, offset+32, hit.vBefore);
  putVelocity(view, offset+38, hit.v);
}
function unpackContact(view, offset, start) {
  const hit = makeBall();
  hit.type = contacts[view.getUint8(offset+2)];
  hit.tick = start + view.getUint16(offset, true);
  hit.seq = view.getUint32(offset+4, true);
  hit.subTick = view.getFloat32(offset+8, true);
  hit.vBefore = new Vector3();
  getPosition(view, offset+12, hit.p);
  getRotation(view, offset+24, hit.q);
  getVelocity(view, offset+32, hit.vBefore);
  getVelocity(view, offset+38, hit.v);
  return hit;
}

const compareHits = (a, b) => a.tick - b.tick || a.subTick - b.subTick || a.seq - b.seq;

function sealClip(goal, first, mode, ring, keys, collisions) {
  const {releaseTick, scoreTick} = goal;
  const endTick = scoreTick + TAIL;
  const startTick = Math.max(first, endTick - SLOTS + 1, Math.min(scoreTick - 5*HZ, releaseTick - HZ));
  if (startTick > releaseTick || releaseTick > scoreTick) return null;
  const actorCount = mode === 'duel' ? 2 : 1;
  const stride = 4 + actorCount * POSE;
  const samples = [], hits = [];
  for (let tick = startTick; tick <= endTick; tick++) {
    const slot = tick % SLOTS;
    if (tick % 4 === 0 || keys[slot] || tick === startTick || tick === endTick ||
        tick === releaseTick || tick === scoreTick) samples.push(tick);
    if (tick !== endTick && collisions[slot]) {
      for (const hit of collisions[slot]) if (hit.tick === tick) hits.push(hit);
    }
  }
  // A partial path could turn an actual bounce into a visually impossible goal.
  if (samples.length > 305 || hits.length > 64) return null;
  const poseOffset = HEAD + (endTick - startTick + 1)*BALL;
  const hitOffset = poseOffset + stride*samples.length;
  const bytes = hitOffset + hits.length*HIT;
  if (bytes > MAX_BYTES) return null;
  const meta = {
    version: 1, courtVersion: 1, rigVersion: 1, hz: HZ, mode, ...goal, startTick, endTick,
    poses: samples.length, contacts: hits.length, poseOffset, hitOffset,
  };
  const header = new TextEncoder().encode(JSON.stringify(meta));
  if (header.byteLength > HEAD - 8) return null;
  const data = new ArrayBuffer(bytes), dst = new Uint8Array(data), view = new DataView(data);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, header.byteLength, true);
  dst.set(header, 8);
  for (let t = startTick; t <= endTick; t++) {
    const offset = (t % SLOTS)*BALL;
    dst.set(ring.subarray(offset, offset+BALL), HEAD+(t-startTick)*BALL);
  }
  for (let i = 0; i < samples.length; i++) {
    const t = samples[i], offset = SLOTS*BALL + (t % SLOTS)*POSE*2;
    view.setUint32(poseOffset + i*stride, t, true);
    dst.set(ring.subarray(offset, offset+actorCount*POSE), poseOffset+i*stride+4);
  }
  for (let i = 0; i < hits.length; i++) packContact(view, hitOffset+i*HIT, hits[i], startTick);
  return {...meta, data, buffer: data, bytes};
}

/**
 * Pass sim.frame (or sim and its event array) after each completed fixed step.
 * interpolate() returns a reusable presentation frame; it never mutates a rig.
 */
export function createBasketballRecorder() {
  // Keep all tick boundaries in the scratch ring so we can cut at any tick.
  // Only the 30 Hz samples and additional contact poses enter a stored clip.
  const ring = new Uint8Array((BALL + 2*POSE)*SLOTS);
  const view = new DataView(ring.buffer), keys = new Uint8Array(SLOTS);
  const collisions = new Array(SLOTS).fill(null);
  const clips = new Map(), scored = new Set();
  let matchId, mode, previous, current, shown, pending, first, last, possession, release;
  let error = null;
  function clear() {
    matchId = mode = current = previous = shown = pending = first = last = possession = release = null;
    collisions.fill(null);
    clips.clear();
    scored.clear();
    error = null;
  }
  function record(source, events) {
    const frame = source.frame || source, state = frame.state || frame;
    const tick = state.tick;
    if (state.matchId !== matchId || !current) {
      clear();
      mode = state.mode;
      matchId = state.matchId;
      current = makeFrame(mode);
      previous = makeFrame(mode);
      shown = makeFrame(mode);
    }
    const changed = state.possessionNo !== possession;
    if (!changed && last != null && tick <= last) return null;
    const poses = frame.poses || frame.actors;
    const player = poses?.player || source.rigs.player.snapshot();
    const reset = changed || last == null || tick !== last + 1 ||
      player.root.distanceToSquared(current.actors.player.root) > .25;
    if (reset) {
      if (pending) error = '片段未保存完整';
      pending = release = null;
      first = tick;
      possession = state.possessionNo;
    }
    const temp = previous;
    previous = current;
    current = temp;
    copyFlags(current, state);
    const ball = frame.ball.state || frame.ball;
    copyBall(current.ball, ball);
    const slot = tick % SLOTS;
    collisions[slot] = null;
    packBall(view, slot*BALL, current.ball);
    let key = false;
    for (let i = 0; i < (mode === 'duel' ? 2 : 1); i++) {
      const id = actors[i], pose = current.actors[id];
      copyPose(pose, id === 'player' ? player : (poses?.[id] || source.rigs[id].snapshot()));
      const old = previous.actors[id];
      if (reset || pose.phase !== old.phase || pose.activeHand !== old.activeHand ||
          (pose.root.y > .001) !== (old.root.y > .001)) key = true;
      if (!reset && old.root.y <= .001 && pose.root.y > .001) keys[(tick-1) % SLOTS] = 1;
      packPose(view, SLOTS*BALL + (2*slot+i)*POSE, pose);
    }
    if (reset) {
      copyFlags(previous, current);
      copyBall(previous.ball, current.ball);
      copyPose(previous.actors.player, current.actors.player);
      if (mode === 'duel') copyPose(previous.actors.ai, current.actors.ai);
    }
    last = tick;
    for (const e of events || frame.events || empty) {
      if ((e.matchId != null && e.matchId !== matchId) ||
          (e.possessionNo != null && e.possessionNo !== possession)) continue;
      if (markers.has(e.type)) key = true;
      if (contacts.includes(e.type)) {
        key = true;
        const time = e.tick ?? tick;
        if (time < first || time < tick - 1 || time > tick) continue;
        const hits = collisions[time % SLOTS] ||= [];
        if (hits.length > 64) continue;
        hits.push({
          type: e.type, tick: time, subTick: e.subTick || 0, seq: e.seq || 0,
          p: (e.p || ball.p).clone(), q: (e.q || ball.q).clone(),
          v: (e.v || ball.v).clone(), vBefore: (e.vBefore || previous.ball.v).clone(),
        });
        if (hits.length > 1) hits.sort(compareHits);
      } else if (e.type === 'release') {
        release = {shotId: e.shotId, tick: e.tick ?? tick, z: (e.p0 || e.p || ball.p).z, kind: e.kind};
      } else if (e.type === 'basketScored' && !scored.has(e.shotId)) {
        const shot = state.lastShot;
        const r = release?.shotId === e.shotId ? release : null;
        if (!r && shot?.shotId !== e.shotId) continue;
        const after = e.scoreAfter || state.score;
        const scorerId = e.scorerId;
        scored.add(e.shotId);
        pending = {
          matchId, shotId: e.shotId, possessionNo: possession, scorerId, kind: r?.kind || shot?.kind,
          distance:e.distance??shot?.distance,
          releaseTick: r?.tick ?? shot.releaseTick, releaseZ: r?.z ?? shot?.p0?.z ?? current.actors[scorerId].root.z,
          scoreTick: e.tick ?? tick, scoreSubTick: e.subTick || 0,
          scoreAfter: {player: after.player, ai: after.ai},
        };
      }
    }
    keys[slot] = key ? 1 : 0;
    if (!pending || tick < pending.scoreTick + TAIL) return null;
    const goal = pending;
    pending = null;
    // A lost clip must never roll back the already accepted goal.
    const clip = sealClip(goal, Math.max(first, state.startTick ?? first), mode, ring, keys, collisions);
    error = clip ? null : '片段未保存完整';
    if (!clip) return null;
    clips.set(clip.shotId, clip);
    if (clips.size > (mode === 'duel' ? 9 : 20)) clips.delete(clips.keys().next().value);
    return clip;
  }
  function interpolate(alpha = 1) {
    if (!current) return null;
    const t = previous.tick === current.tick ? 1 : clamp(alpha, 0, 1);
    copyFlags(shown, t < 1 ? previous : current);
    shown.tick = mix(previous.tick, current.tick, t);
    const hits = previous.tick < current.tick ? collisions[previous.tick % SLOTS] : null;
    blendBall(shown.ball, previous.ball, current.ball, t, hits);
    blendPose(shown.actors.player, previous.actors.player, current.actors.player, t);
    if (mode === 'duel') blendPose(shown.actors.ai, previous.actors.ai, current.actors.ai, t);
    return shown;
  }
  return {
    record, clear, interpolate,
    // Resetting practice can move the player without advancing the clock.
    // Keep other possessions, but never interpolate across that teleport.
    restartSegment(frame) {
      last = null;
      if (frame) record(frame, empty);
    },
    getClip: (id, shotId) => id === matchId ? clips.get(shotId) || null : null,
    get clips() { return Array.from(clips.values()); },
    get error() { return error; },
  };
}

// Decode directly from the packed arrays. Only two neighboring pose samples
// and a display frame are materialized, even for an entire 20-goal practice.
function validNumber(value) { return Number.isFinite(value) && Math.abs(value) <= 1000; }
function validPosition(view, offset) {
  return validNumber(view.getFloat32(offset, true)) && validNumber(view.getFloat32(offset+4, true))
    && validNumber(view.getFloat32(offset+8, true));
}
function validRotation(view, offset) {
  const x = view.getInt16(offset, true), y = view.getInt16(offset+2, true);
  const z = view.getInt16(offset+4, true), w = view.getInt16(offset+6, true);
  const n = x*x + y*y + z*z + w*w;
  return n >= 32760**2 && n <= 32775**2;
}
function openClip(clip) {
  const data = clip instanceof ArrayBuffer ? clip : clip?.data || clip?.buffer;
  if (!data || data.byteLength < HEAD || data.byteLength > MAX_BYTES) return null;
  const view = new DataView(data), size = view.getUint32(4, true);
  if (view.getUint32(0, true) !== MAGIC || size < 2 || size > HEAD-8) return null;
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 8, size)));
  const {startTick: start, endTick: end, releaseTick, scoreTick, mode, scoreAfter, scorerId,
    poses, contacts: count, poseOffset, hitOffset} = meta;
  const n = mode === 'duel' ? 2 : 1, stride = 4 + n*POSE;
  if (meta.version !== 1 || meta.courtVersion !== 1 || meta.rigVersion !== 1 || meta.hz !== HZ ||
      (mode !== 'duel' && mode !== 'practice') || !actors.includes(scorerId) ||
      (mode === 'practice' && scorerId !== 'player') || !validNumber(meta.releaseZ) ||
      (clip.bytes != null && clip.bytes !== data.byteLength) ||
      ['matchId','shotId','version','courtVersion','rigVersion'].some(k => clip[k] != null && clip[k] !== meta[k]) ||
      ![start, end, releaseTick, scoreTick, meta.shotId, scoreAfter.player, scoreAfter.ai, poses, count]
        .every(x => Number.isSafeInteger(x) && x >= 0) ||
      meta.shotId < 1 || scoreAfter[scorerId] < 1 || start > releaseTick || releaseTick > scoreTick ||
      !Number.isFinite(meta.scoreSubTick) || meta.scoreSubTick < 0 || meta.scoreSubTick >= 1 ||
      end !== scoreTick + TAIL ||
      end - start >= SLOTS || poses < 2 || poses > 305 || count > 64 ||
      poseOffset !== HEAD + (end - start + 1)*BALL || hitOffset !== poseOffset+poses*stride ||
      hitOffset+count*HIT !== data.byteLength) return null;
  const knots = new Map(), stamps = new Uint32Array(poses);
  for (let i = HEAD; i < poseOffset; i += BALL) {
    if (!validPosition(view, i) || !validRotation(view, i+12) ||
        view.getUint8(i+26) >= phases.length || view.getUint8(i+27) >= owners.length ||
        view.getUint8(i+28) >= owners.length || view.getUint8(i+29) >= hands.length) return null;
  }
  for (let i = 0; i < poses; i++) {
    const offset = poseOffset+i*stride;
    stamps[i] = view.getUint32(offset, true);
    if (i && (stamps[i] <= stamps[i-1] || stamps[i] > stamps[i-1]+4)) return null;
    for (let j = 0; j < n; j++) {
      const p = offset+4+j*POSE;
      if (!validPosition(view, p) || !validNumber(view.getFloat32(p+12, true)) ||
          !validPosition(view, p+336) || !validPosition(view, p+348) ||
          view.getUint8(p+360) >= actions.length || view.getUint8(p+361) >= hands.length) return null;
      for (let k = 0; k < 40; k++) if (!validRotation(view, p+16+k*8)) return null;
    }
  }
  if (stamps[0] !== start || stamps[poses-1] !== end) return null;
  let prev;
  for (let i = 0; i < count; i++) {
    const offset = hitOffset+i*HIT;
    if (!validPosition(view, offset+12) || !validRotation(view, offset+24)) return null;
    const h = unpackContact(view, offset, start);
    if (!h.type || h.tick >= end || !(h.subTick >= 0 && h.subTick < 1) ||
        (prev && compareHits(h, prev) < 0)) return null;
    if (!knots.has(h.tick)) knots.set(h.tick, []);
    knots.get(h.tick).push(h);
    prev = h;
  }
  return {meta, view, knots, stamps, stride};
}

function readFrame(reader) {
  const {meta, view, stamps, stride, knots} = reader;
  const {mode, scoreAfter, scorerId, startTick, endTick, scoreTick, scoreSubTick, releaseTick} = meta;
  const out = makeFrame(mode), earlier = makeFrame(mode), later = makeFrame(mode);
  const scoreAt = scoreTick + scoreSubTick;
  const hoop = courtLayout.hoops.plusX;
  const tmp = new Vector3(), p = new Vector3();
  out.matchId = meta.matchId;
  out.shotId = meta.shotId;
  out.attacker = out.scorerId = scorerId;
  out.possessionNo = meta.possessionNo;
  out.releaseTick = releaseTick;
  out.scoreTick = scoreTick;
  out.kind = meta.kind;
  out.replay = true;
  out.ballFocus = new Vector3();
  out.side = meta.releaseZ < 0 ? 1 : -1;
  // For a dunk the ball is already over the rim on release. Cut to the
  // low sideline as the shooter plants, keeping the entire leap in one take.
  out.cutTick = meta.kind === 'dunk' ? Math.max(startTick,releaseTick-68) : Infinity;
  // Pick one safe cut on the way down. It is decided once per goal, so
  // scrubbing backwards or changing the playback rate never changes angles.
  for (let t = scoreTick-13; meta.kind !== 'dunk' && t >= Math.max(releaseTick+20, scoreTick-54); t--) {
    getPosition(view, HEAD+(t-startTick)*BALL, p);
    if (p.x > hoop.boardCenter.x || p.distanceToSquared(hoop.center) > 3.1**2) break;
    let clear = true;
    for (const [k,hits] of knots) {
      if (hits.some(h => Math.abs(k+h.subTick-t) < 12)) { clear = false; break; }
    }
    if (clear) out.cutTick = t;
  }
  function loadPose(frame, index) {
    const offset = meta.poseOffset + index*stride + 4;
    unpackPose(view, offset, frame.actors.player);
    if (mode === 'duel') unpackPose(view, offset+POSE, frame.actors.ai);
  }
  let prevIndex = -1;
  return function sample(time) {
    const tick = clamp(time, startTick, endTick);
    const t = Math.min(Math.floor(tick), endTick-1);
    const offset = HEAD + (t-startTick)*BALL;
    unpackBall(view, offset, earlier.ball);
    unpackBall(view, offset+BALL, later.ball);
    blendBall(out.ball, earlier.ball, later.ball, tick-t, knots.get(t));
    // Symmetric camera-only filter. Unlike running a spring during playback,
    // this gives the very same framing when seeking in either direction.
    out.ballFocus.set(0,0,0);
    for (let k = -2; k <= 2; k++) {
      const a = clamp(t+k*6, startTick, endTick), b = clamp(t+1+k*6, startTick, endTick);
      getPosition(view, HEAD+(a-startTick)*BALL, p);
      getPosition(view, HEAD+(b-startTick)*BALL, tmp);
      out.ballFocus.addScaledVector(p.lerp(tmp,tick-t), (3-Math.abs(k))/9);
    }
    let left = 0, right = stamps.length-1;
    while (left+1 < right) {
      const mid = (left+right) >> 1;
      if (stamps[mid] > tick) right = mid;
      else left = mid;
    }
    if (prevIndex !== left) {
      loadPose(earlier, left);
      loadPose(later, right);
      prevIndex = left;
    }
    const u = (tick-stamps[left]) / (stamps[right]-stamps[left]);
    for (const id of actors) {
      const a = earlier.actors[id], b = later.actors[id], pose = out.actors[id];
      if (!pose) continue;
      blendPose(pose,a,b,u);
      pose.velocity.subVectors(b.root,a.root).multiplyScalar(HZ/(stamps[right]-stamps[left]));
      if (tick >= releaseTick) pose.focusPoint.copy(out.ball.p);
      else if (id === scorerId) pose.focusPoint.copy(hoop.center);
      else {
        pose.focusPoint.lerpVectors(earlier.actors[scorerId].root,later.actors[scorerId].root,u);
        pose.focusPoint.y += 1.2;
      }
    }
    out.tick = tick;
    out.phase = tick < releaseTick ? 'live' : tick < scoreAt ? 'flight' : 'dead';
    out.score.player = scoreAfter.player;
    out.score.ai = scoreAfter.ai;
    if (tick < scoreAt) out.score[scorerId]--;
    return out;
  };
}

/** A data-only player. time, duration and seek() use source seconds. */
export function createBasketballReplay(clip, {instant = false} = {}) {
  let reader;
  try { reader = openClip(clip); } catch { return null; }
  if (!reader) return null;
  const {meta} = reader, sample = readFrame(reader);
  const scoreAt = meta.scoreTick + meta.scoreSubTick;
  const start = instant ? Math.max(meta.startTick, scoreAt-180) : meta.startTick;
  const end = instant ? Math.min(meta.endTick, scoreAt+72) : meta.endTick;
  const duration = (end-start)/HZ;
  const slow = (scoreAt-(meta.kind==='dunk'?55:24)-start)/HZ, fast = (scoreAt+24-start)/HZ;
  let time = 0, speed = 1, frame = sample(start);
  const rate = () => instant ? (time >= slow && time < fast ? .5 : 1) : speed;
  function seek(seconds) {
    if (Number.isFinite(seconds)) time = clamp(seconds, 0, duration);
    frame = sample(start + HZ*time);
    return frame;
  }
  function update(dt) {
    if (!(dt > 0 && Number.isFinite(dt)) || time >= duration) return frame;
    // Integrate across both slow-motion boundaries, even on a long frame.
    if (!instant) return seek(time + speed*dt);
    const clock = time + clamp(time-slow, 0, fast-slow) + dt;
    return seek(clock - clamp((clock-slow)/2, 0, fast-slow));
  }
  return {
    meta, instant, duration, seek, update,
    setSpeed(value) { if (value === 1 || value === .5) speed = value; },
    get speed() { return rate(); },
    get frame() { return frame; },
    get time() { return time; },
    get ended() { return time >= duration; },
  };
}

// A reel is an ordered index, not another copy of the recorded poses.
export function basketballHighlights(goals, scorerId = null) {
  return goals.filter(g => (!scorerId || scorerId === 'all' || g.scorerId === scorerId) &&
    (!g.clipStatus || g.clipStatus === 'ready'))
    .sort((a,b) => a.tick-b.tick || a.shotId-b.shotId);
}
