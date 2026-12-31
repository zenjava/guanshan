// Standalone entry for the Chrome extension's isolated page. Nothing here
// runs at import time. Do not import this file from the village entry point.
import { createBasketballSimulation } from '../src/features/basketball/domain/basketball-simulation.js';
import { createBasketballReferee } from '../src/features/basketball/domain/basketball-referee.js';
import { createBasketballHistory } from '../src/features/basketball/storage/basketball-history.js';
import { createBasketballRig } from '../src/features/basketball/rendering/basketball-rig.js';
import { courtLayout } from '../src/features/basketball/domain/court-layout.js';
import { createBall } from '../src/features/basketball/domain/basketball-physics.js';
import { createBasketballRecorder, createBasketballReplay, basketballHighlights } from '../src/features/basketball/domain/basketball-replay.js';
import { retention, archiveSize, failedWrite, hundredShots, interrupted } from './basketball-storage-scenarios.js';

const testDatabase = 'guanshan-basketball-scenarios-v1';
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
const now = () => performance.now();
const idle = {}, stand = { shoot: true }, jump = { jump: true };
const round = n => Math.round(1000 * n) / 1000;

function check(ok, reason) {
  if (!ok) throw new Error(reason);
}

function describe(sim) {
  const { tick, phase, attacker, lastResult, possessionNo } = sim.state;
  return '第' + possessionNo + '攻 ' + attacker + ' t=' + tick + ' ' + phase +
    '/' + sim.ball.phase + (lastResult ? ' ' + lastResult.reason : '');
}

// The driver feeds button levels through the same interface as the UI. One
// invocation performs exactly one complete, unmodified simulation step.
function trial(rigs, mode, history, record) {
  const sim = createBasketballSimulation({ mode, seed: 237, rigs, history });
  const recorder = record ? createBasketballRecorder() : null;
  const { state, players } = sim;
  const ids = Object.keys(players);
  const counts = { bounces: 0, catches: 0, lost: 0, makes: 0, shots: 0, clips: 0, ends: 0 };
  const seen = new Set(), attempts = new Set();
  const log = { counts, last: null, firstLoss: null, opposed: false, guarded: false, blocked: false };
  const sample = () => JSON.stringify([state.tick, state.possessionNo, state.score, state.attempts,
    state.attacker, state.phase, state.next, sim.ball.p.toArray(), sim.ball.v.toArray(), players.player.root.toArray()]);
  recorder?.record(sim.frame);
  function step(input) {
    const { catchPoint, catchTick, catchHand } = sim.ball;
    const events = sim.step(input);
    const clip = recorder?.record(sim.frame);
    if (clip) {
      counts.clips++;
      history?.saveClip(clip);
    }
    check(Number.isFinite(sim.ball.p.lengthSq() + sim.ball.v.lengthSq()), '球坐标或速度无效');
    for (const actor of ids) {
      const p = players[actor].root;
      check(Number.isFinite(p.lengthSq()) && p.x >= .34999 && p.x <= 13.65001 &&
        Math.abs(p.z) <= 7.15001 && p.y >= 0, '球员越界 ' + actor);
    }
    if (players.ai) {
      const p = players.player.root, q = players.ai.root;
      check(Math.hypot(p.x-q.x, p.z-q.z) >= .6999, '球员重叠');
      log.opposed ||= players.ai.guard;
      log.guarded ||= players.player.guard;
      log.blocked ||= players.player.jump && !players.player.attacking;
    }
    for (const e of events) {
      if (e.type === 'physicsFault' || e.type === 'releaseFailed') {
        throw new Error(e.type + ' ' + e.reason);
      }
      if (e.type === 'controlLost') {
        counts.lost++;
        if (!log.firstLoss) {
          const actor = players[state.attacker];
          const point = v => v && v.toArray().map(round);
          log.firstLoss = { tick: state.tick, catchTick, hand: catchHand, aim: point(catchPoint),
            root: point(actor.root), velocity: point(actor.velocity), ball: point(sim.ball.p) };
        }
      }
      if (e.type === 'floorHit' && e.shotId == null) counts.bounces++;
      if (e.type === 'handContact' && counts.bounces > 0 && sim.ball.phase === 'dribble') {
        counts.catches++;
      }
      if (e.type === 'release') {
        const actor = players[e.playerId], request = actor.shot;
        check(!attempts.has(e.shotId) && e.shotId === counts.shots + 1, '出手编号重复或不连续');
        if(e.kind==='dunk'){
          check(actor.jump && e.H===0,'没有起跳或要求额外蓄力');
          if(e.blocked) check(events.some(a=>a.type==='shotBlocked'&&a.shotId===e.shotId),'空中未触球提前离手');
          else {
            check(request?.gatheredTick!=null && request.gatheredTick<=request.T &&
              request.launchTick<e.tick && e.tick===request.releaseTick,'灌篮离手时机异常');
            check(e.p0.y>courtLayout.hoops.plusX.center.y+courtLayout.ballRadius+courtLayout.tubeRadius &&
              e.v0.y < -2.3,'未在圈上方压球 '+[round(e.p0.y),round(e.v0.y)]);
          }
        }else{
          check(request?.T != null && request.gatheredTick != null &&
            request.gatheredTick <= request.T && e.tick === request.T + 54,
            '未收稳或离手时机异常');
          check(e.H === request.H && e.H >= 0 && e.H <= 120, '实际按压步数与出手不符');
          const expected = e.kind === 'jump' ? .429 : 0;
          check(Math.abs(actor.root.y - expected) < .005, '离手时脚底高度异常');
        }
        attempts.add(e.shotId);
        counts.shots++;
        log.last = { kind: e.kind, h: e.H, error: e.E, height: round(e.p0.y), tick: e.tick,
          point: e.p0.clone(), root: actor.root.clone() };
      }
      if (e.type === 'basketScored') {
        check(attempts.has(e.shotId) && !seen.has(e.shotId), '无出手或重复计分');
        seen.add(e.shotId);
        counts.makes++;
        check(state.score.player + state.score.ai === counts.makes &&
          e.scoreAfter[e.scorerId] === state.score[e.scorerId], '比分与进球不一致');
      }
      if (e.type === 'possessionEnd') counts.ends++;
      if (e.type === 'ballStolen' || e.type === 'shotBlocked') {
        check(e.playerId === state.attacker && e.defenderId !== state.attacker && log.contact?.no!==state.possessionNo,
          '错误或重复防守接触');
        check(e.v.distanceTo(e.vBefore) > .1 && e.point.distanceTo(e.p) < .13 &&
          sim.ball.intercepted === e.type, '接触未改变球速或超出球面');
        log.contact = { no:state.possessionNo, defender:e.defenderId, hand:e.hand, tick:state.tick, type:e.type,
          at:e.p.clone(), y:round(e.p.y), lift:round(players[e.defenderId].root.y) };
      }
    }
    check(state.attempts.player + state.attempts.ai === counts.shots, '实际出手次数不一致');
  }
  return { sim, recorder, step, log, sample };
}

function verifyReplay(t, clip) {
  const { sim, log } = t;
  const before = t.sample();
  const full = createBasketballReplay(clip), instant = createBasketballReplay(clip, { instant: true });
  check(full && instant && full.duration > 0, '片段不可解码');
  const scorer = full.meta.scorerId;
  const atRelease = full.seek((full.meta.releaseTick - full.meta.startTick) / 120);
  check(atRelease.ball.p.distanceTo(log.last.point) < .001 &&
    atRelease.actors[scorer].root.distanceTo(log.last.root) < .01, '离手时回放与实况不同');
  const after = sim.state.score[scorer];
  for (let i = 0; i < 2; i++) {
    check(full.seek(0).score[scorer] === after - 1, '片头比分错误');
    check(full.seek(full.duration).score[scorer] === after, '片尾比分错误');
  }
  instant.update(10);
  check(instant.ended && t.sample() === before, '播放后实况发生变化');
  const short = clip.buffer.slice(0, 128);
  check(!createBasketballReplay({ ...clip, data: short, buffer: short }), '错误接收截断片段');
  return { bytes: clip.bytes, seconds: round(full.duration) };
}

// Deterministic single-step contact fixture, independent of AI reaction
// delays. Feed hand samples into the same constraint, sweep and referee as
// a duel. Neither contact nor score events are supplied by the test.
function dunkContest() {
  const at=(x,y,z)=>courtLayout.hoops.plusX.center.clone().set(x,y,z);
  function duel(jumping,offset,up) {
    const matchId='dunk-contest';
    const ref=createBasketballReferee({mode:'duel',matchId,seed:237});
    const s=ref.state,events=[];
    while(s.phase==='ready')ref.advance(events);
    const right={playerId:'player',hand:'R',intent:'hold',reachable:true,
      palm:at(11.96,2.22,.16),normal:at(1,0,0)};
    const guard={playerId:'ai',hand:'L',blocking:true,reachable:true,
      palm:at(12.08,2.36,.16+offset),fingertip:at(12.08,2.45,.16+offset)};
    const hands=[right,guard];
    const players={player:{root:at(11.79,.69,.02),jump:true},
      ai:{root:at(12.52,jumping?.39:0,.02+offset),jump:jumping}};
    const ball=createBall(courtLayout,{matchId});
    ball.reset({matchId,possessionNo:1,controllerId:'player',hands,tick:s.tick});
    const input={hands,players,attacker:'player',phase:'live',dunk:{distance:1.74},nextShotId:1};
    right.palm.y+=up?.07:-.07;
    ref.advance(events);
    const physical=ball.step(s.tick,input);
    ref.consume(physical,ball.state,players.player,events);
    if(!jumping||offset||!up){
      check(!ball.state.intercepted&&s.phase==='live'&&!s.attempts.player&&!s.blocks.ai,
        '脚未离地、偏离球面或球已下落时误判盖帽');
      return;
    }
    const hit=physical.find(e=>e.type==='shotBlocked');
    const launch=physical.find(e=>e.type==='release');
    check(hit&&launch?.kind==='dunk'&&hit.shotId===launch.shotId&&
      hit.subTick===launch.subTick&&hit.subTick>0&&hit.subTick<1&&hit.seq>launch.seq,
      '未按实际触球时刻记录灌篮离手和封盖');
    check(hit.vBefore.y>0&&hit.v.y<0&&Math.abs(hit.point.distanceTo(hit.p)-courtLayout.ballRadius)<.0001,
      '手掌未触球或没有压下上升中的篮球');
    check(s.attempts.player===1&&s.blocks.ai===1&&!s.score.player&&!s.goals.length&&
      s.lastResult?.reason==='blocked'&&s.lastResult.defenderId==='ai','单挑灌篮被盖后计数错误');
    input.phase='dead';input.dunk=null;
    for(let i=0;i<108;i++){
      ref.advance(events);
      ref.consume(ball.step(s.tick,input),ball.state,players.player,events);
    }
    check(s.awaitingNext&&ball.state.p.distanceTo(hit.p)>.35&&ref.next(events)&&s.attacker==='ai'&&
      !ref.next(events)&&s.attempts.player===1&&s.blocks.ai===1,'单挑封盖未保留反弹或重复判罚');
    return {height:round(hit.p.y),subTick:round(hit.subTick),incoming:round(hit.vBefore.y),
      rebound:round(hit.v.y),attempts:s.attempts.player,blocks:s.blocks.ai};
  }
  duel(false,0,true);
  duel(true,.28,true);
  duel(true,0,false);
  return duel(true,0,true);
}

// Independent event-boundary fixtures. They do not inject goals into a
// physical game or count as measured player/AI shooting performance.
function ruleEdges() {
  const id = 'referee-fixture', held = { controllerId: 'player', phase: 'held' };
  const shot = { phase: 'shot' };
  const launch = { type: 'release', matchId: id, shotId: 1, kind: 'stand', H: 60,
    playerId: 'player', p0: { x: 8.5, y: 1.94, z: 0 }, seq: 1, subTick: 0 };
  const hoop = { type: 'hoopPassed', matchId: id, shotId: 1, hoopId: 'plusX', seq: 3 };
  const make = () => createBasketballReferee({ mode: 'duel', seed: 237, matchId: id });
  function run(off, contactFirst, lateRelease) {
    const ref = make(), s = ref.state, events = [];
    while (s.tick < 1680) {
      ref.advance(events);
      if (s.remainingTicks === 0 && !lateRelease) {
        ref.consume([{ ...launch, tick: s.tick }], shot, {}, events);
      } else ref.consume([], held, {}, events);
    }
    if (lateRelease) {
      ref.advance(events);
      ref.consume([{ ...launch, tick: s.tick }], shot, {}, events);
      check(s.lastResult?.reason === 'timeout' && !s.attempts.player, '进攻钟超时后仍接受离手');
      return;
    }
    check(s.phase === 'flight' && s.attempts.player === 1, '压哨出手无效');
    while (s.tick < 2400) {
      ref.advance(events);
      const incoming = [];
      if (s.tick === 2400) {
        incoming.push({ ...hoop, tick: 2400, subTick: off }, { ...hoop, tick: 2400, subTick: off, seq: 4 });
        if (contactFirst) incoming.push({ type: 'floorHit', matchId: id, shotId: 1,
          tick: 2399, subTick: .9, seq: 2, point: { x: 14, z: 7.5 } });
      }
      ref.consume(incoming, shot, {}, events);
    }
    const expected = off === 0 && !contactFirst ? 1 : 0;
    check(s.score.player === expected && events.filter(e => e.type === 'basketScored').length === expected,
      '飞行时限或重复进球判定异常');
    if (contactFirst) check(s.lastResult.reason === 'miss', '压线先落地判定错误');
  }
  run(0, false, false);
  run(.01, false, false);
  run(0, true, false);
  run(0, false, true);

  const ref = make(), s = ref.state, events = [];
  for (let i = 0; i < 24; i++) {
    const possession = { ...held, controllerId: s.attacker };
    for (let n = 0; !s.awaitingNext && n < 1750; n++) {
      ref.advance(events);
      ref.consume([], possession, {}, events);
    }
    check(s.lastResult?.reason === 'timeout' && ref.next(events), '进攻超时未换手');
  }
  check(s.phase === 'result' && s.winner === 'draw' &&
    events.filter(e => e.type === 'matchEnd').length === 1, '24 攻和局未正确收尾');
  return { cutoff: 1440, flight: 720, drawAfter: s.possessionNo };
}

// Never open the village database, even when testing reloads. Two independent
// connections exercise actual structured-clone decoding, not an in-page cache.
let writer, reader;

export async function runScenarios(progress = () => {}) {
  const started = now(), cases = [], failures = [];
  const rigs = {};
  let active, ticks = 0, slice = now();
  async function breathe() {
    await nextFrame();
    slice = now();
  }
  function open(mode = 'practice', history = null, record = false) {
    active?.sim.close();
    active?.recorder?.clear();
    active = trial(rigs, mode, history, record);
    return active;
  }
  async function scenario(name, run) {
    progress(name);
    await breathe();
    const t0 = now();
    try {
      const metrics = await run();
      cases.push({ name, ok: true, ms: Math.round(now() - t0), ...metrics });
    } catch (error) {
      const context = active ? ' · ' + describe(active.sim) + ' · 漏接 ' + active.log.counts.lost : '';
      const reason = String(error?.message || error).slice(0, 180) + context;
      const failure = { name, reason };
      if (active?.log.firstLoss) failure.firstLoss = active.log.firstLoss;
      failures.push(failure);
      cases.push({ name, ok: false, ms: Math.round(now() - t0) });
    } finally {
      active?.sim.close();
      active?.recorder?.clear();
      active = null;
    }
  }
  async function until(t, done, maxSteps, controls) {
    const { sim } = t;
    for (let i = 0; i < maxSteps && !done(sim.state); i++) {
      if (sim.state.awaitingNext || sim.state.phase === 'result') break;
      t.step(controls ? controls(sim.state, i) : idle);
      if ((++ticks & 63) === 0 && now() - slice >= 12) await breathe();
    }
    check(done(sim.state), '未在预期步数内到达目标状态');
  }
  const ready = t => until(t, s => s.phase === 'live', 241);
  async function shoot(t, button, duration) {
    const { state } = t.sim, before = state.attempts.player;
    await until(t, s => s.awaitingNext, 1160, (_, i) => i < duration ? button : idle);
    const { last, counts } = t.log;
    check(state.attempts.player === before + 1 && counts.ends === 1, '未产生唯一一次有效离手');
    check(last.kind === (button.jump ? 'jump' : 'stand') && last.h === Math.min(duration, 120),
      '投篮类型或锁力步数不符');
    return { h: last.h, y: last.height, result: state.lastResult.reason };
  }

  try {
    await scenario('裁判边界与 24 攻和局', ruleEdges);
    await scenario('单挑灌篮起跳封盖、反弹换手与三种防误判', dunkContest);
    await scenario('练投第 100 次出手与重复判罚', hundredShots);
    await scenario('练投 21 球、11 场集锦与 101 场记录', retention);
    await scenario('回放库 32 MiB 容量边界', archiveSize);
    await scenario('写入中断后保留比分与片段', failedWrite);
    await scenario('刷新恢复与多页隔离', () => interrupted(navigator.locks));
    await scenario('无 Web Locks 的刷新恢复与多页隔离', () => interrupted(null));
    await scenario('建立独立篮球骨架', async () => {
      rigs.player = createBasketballRig('player');
      await breathe();
      rigs.ai = createBasketballRig('ai');
      const count = rigs.player.mesh.skeleton.bones.length;
      check(count === 40 && rigs.ai.mesh.skeleton.bones.length === 40 &&
        rigs.player.mesh.skeleton !== rigs.ai.mesh.skeleton, '骨架数量或实例不符');
      return { bones: count };
    });
    if (rigs.player && rigs.ai) {
      await scenario('远距离 F 拒绝，长按不自动灌篮',async()=>{
        const t=open();
        await ready(t);
        const p=t.sim.players.player;
        t.step({dunk:true});
        check(!p.shot && p.dunkDeniedUntil>t.sim.state.tick,'没有给出距离提示');
        await until(t,()=>p.root.x>=10.45,145,()=>({x:1,dunk:true}));
        check(!p.shot&&!t.log.counts.shots,'长按越界自动发动');
        return {x:round(p.root.x)};
      });
      await scenario('跑动中收球灌篮、压腕、穿网、落地和回放',async()=>{
        const t=open('practice',null,true), {sim,log}=t;
        const p=sim.players.player;
        await ready(t);
        await until(t,()=>p.root.x>=10.45,145,()=>({x:1}));
        check(p.hasBall,'冲向篮筐时失控');
        t.step({dunk:true});
        check(p.shot?.kind==='dunk','灌篮键未生效');
        let passed=0,net=0,apex=0,finish=false,impact=false;
        const events=[];
        await until(t,s=>s.awaitingNext,540,()=>{
          for(const e of sim.frame.events){
            if(e.type==='hoopPassed'){
              check(e.v.y<0&&log.counts.shots===1,'未离手或自下而上进球');
              passed++;
            }
            if(e.type==='release')check(!sim.state.score.player,'球未穿网已计分');
            if(['release','hoopPassed','basketScored'].includes(e.type))events.push(e.type);
          }
          apex=Math.max(apex,p.root.y); net=Math.max(net,sim.ball.net);
          finish ||= sim.frame.poses.player.phase==='finishDunk';
          impact ||= apex>1&&!p.jump&&p.root.y===0;
          return {dunk:true};
        });
        check(events.join('/')==='release/hoopPassed/basketScored' && passed===1 && net>0 &&
          log.counts.shots===1&&log.counts.clips===1&&log.counts.ends===1&&log.counts.makes===1,
          '灌篮流程异常 '+JSON.stringify({events,net,counts:log.counts}));
        check(finish&&impact&&sim.state.goals[0].kind==='dunk','无随挥、落地或灌篮记录');
        const clip=t.recorder.getClip(sim.state.matchId,sim.state.shotId);
        const playback=verifyReplay(t,clip);
        const reel=createBasketballReplay(clip);
        check(reel.meta.kind==='dunk'&&reel.frame.cutTick<reel.meta.releaseTick,'回放未切换到起跳近景');
        return {apex:round(apex),net:round(net),releaseY:log.last.height,...playback};
      });
      await scenario('罚球线站投', async () => {
        const t = open();
        await ready(t);
        const metrics = await shoot(t, stand, 60);
        check(t.log.counts.makes === 1 && t.sim.state.goals.length === 1, '无干扰理想站投未进');
        check(t.sim.next() && !t.sim.next() && t.sim.state.attacker === 'player', '练投归球异常');
        return metrics;
      });
      await scenario('跳投、存档与进球回放', async () => {
        writer ??= createBasketballHistory({ name: testDatabase });
        const t = open('practice', writer, true);
        const { sim, recorder } = t, { state } = sim;
        await ready(t);
        const metrics = await shoot(t, jump, 60);
        check(t.log.counts.makes === 1 && t.log.counts.clips === 1,
          recorder.error || '无干扰跳投未生成唯一片段');
        const { matchId, shotId } = state;
        const clip = recorder.getClip(matchId, shotId);
        check(clip && clip.bytes <= 256 * 1024, '缺失或超限片段');
        const playback = verifyReplay(t, clip);
        check(sim.finishPractice() && sim.next() && !sim.next() && state.phase === 'result',
          '练投未能只结算一次');
        sim.close();
        await writer.flush();
        check(writer.status === 'saved', '独立库写入未成功，当前仅内存可用');
        reader ??= createBasketballHistory({ name: testDatabase });
        const saved = (await reader.list()).find(row => row.matchId === matchId);
        const goals = await reader.goals(matchId);
        check(saved?.status === 'finished' && saved.clipCount === 1 && saved.score.player === 1 &&
          saved.attempts.player === 1, '独立重读场次或比分不符');
        check(goals.length === 1 && goals[0].shotId === shotId &&
          basketballHighlights(goals, 'player').length === 1 && basketballHighlights(goals, 'ai').length === 0,
          '进球明细或筛选不符');
        const stored = await reader.getClip(matchId, shotId);
        check(stored && stored.bytes === clip.bytes, '独立重读片段失败');
        verifyReplay(t, stored);
        return { ...metrics, ...playback, storage: reader.status };
      });
      await scenario('短按与长按自动锁力', async () => {
        const early = open();
        await ready(early);
        const short = await shoot(early, stand, 10);
        const late = open();
        await ready(late);
        const long = await shoot(late, jump, 150);
        check(early.log.last.error < 0 && late.log.last.error > 0, '偏早和偏晚的出手偏差方向不符');
        return { short: short.h, long: long.h, outcomes: [short.result, long.result] };
      });
      await scenario('运球、停步、变向与急停投篮', async () => {
        const t = open(), { sim, log } = t;
        const player = sim.players.player;
        await ready(t);
        await until(t, () => log.counts.catches >= 2, 260, () => ({ x: .12, z: .31 }));
        const atTurn = player.root.z;
        check(atTurn > .45, '未完成横移');
        const stop = sim.state.tick + 11;
        await until(t, s => s.tick >= stop, 11);
        check(Math.hypot(player.velocity.x, player.velocity.z) < .05, '松开摇杆后仍在滑动');
        await until(t, () => log.counts.catches >= 4, 230, () => ({ x: .1, z: -.33 }));
        check(player.velocity.z < -.5 && player.root.z < atTurn - .4, '未完成反向移动');
        const metrics = await shoot(t, stand, 60);
        check(log.counts.bounces >= 4 && log.counts.lost === 0 &&
          Math.hypot(player.velocity.x, player.velocity.z) < .01, '普通运球不连续或出手后未站稳');
        return { ...metrics, bounces: log.counts.bounces, catches: log.counts.catches };
      });
      await scenario('冲刺启动、横切、减速与运球重力', async () => {
        const t=open(), {sim,log}=t, p=sim.players.player, ball=sim.ball;
        await ready(t);
        // Start while the first stationary bounce is still in flight.
        await until(t,()=>!!ball.catchPoint,60);
        let peak=0, ballistic=0, impacts=0, bounced=false;
        function travel(input,steps) {
          for(let i=0;i<steps;i++) {
            const y=ball.p.y, vy=ball.v.y, detached=ball.phase==='dribble'&&!ball.ownerId;
            t.step(input);
            peak=Math.max(peak,p.velocity.length());
            if(detached&&!ball.ownerId&&!sim.frame.events.length) {
              check(Math.abs(ball.p.y-(y+vy/120-.5*9.81/120**2))<1e-7,'离手后偏离重力轨迹');
              ballistic++;
            }
            for(const e of sim.frame.events) {
              if(e.type==='floorHit') {
                check(!bounced&&e.vBefore.y<0&&e.v.y>0&&Math.abs(e.p.y-ball.radius)<1e-5,'地面反弹次数、方向或高度异常');
                bounced=true;
                impacts++;
              }
              if(e.type==='handContact'){
                check(bounced,'球未落地就被接住');
                bounced=false;
              }
            }
            check(ball.p.y>=ball.radius-1e-6,'球穿过地板');
          }
        }
        travel({z:1,run:true},95);
        check(peak>5.4&&p.sprinting,'冲刺没有提速');
        travel({x:-1,run:true},64);
        check(p.velocity.x<-4,'冲刺变向失败');
        travel({x:-1,run:false},55);
        const walk=p.velocity.length();
        check(!p.sprinting&&Math.abs(walk-2.85)<.05,'松开加速未回到常速');
        travel({},85);
        check(p.velocity.length()<.02&&log.counts.lost===0&&log.counts.catches>=4&&
          impacts>=4&&ballistic>=75,'连续移动运球漏接或步数不足');
        return {peak:round(peak),walk:round(walk),catches:log.counts.catches,impacts,ballistic};
      });
      await scenario('暂停、取消与重开', async () => {
        const t = open();
        await ready(t);
        let untilTick = t.sim.state.tick + 21;
        await until(t, s => s.tick === untilTick, 21, () => stand);
        check(t.sim.players.player.shot?.H === null, '未进入未锁力蓄力状态');
        t.sim.cancelInput();
        const frozen = t.sample();
        await breathe();
        check(t.sample() === frozen, '没有推进模拟时仍改变了状态');
        untilTick += 42;
        await until(t, s => s.tick === untilTick, 42);
        check(!t.sim.players.player.shot && t.log.counts.shots === 0, '恢复后误投');
        await until(t, () => t.sim.players.player.shot?.H === 60, 65, (_, i) => i < 60 ? jump : idle);
        t.sim.cancelInput();
        await until(t, s => s.phase === 'flight', 160);
        check(t.log.counts.shots === 1, '锁力后恢复丢失出手');
        check(t.sim.finishPractice() && t.sim.state.phase === 'flight', '收工时丢失在飞的投篮');
        await until(t, s => s.awaitingNext, 850);
        check(t.sim.next() && t.sim.state.phase === 'result', '飞行结束后未结算');
        const old = t.sim.state.matchId;
        const fresh = open();
        const stopped = t.sample();
        t.sim.step(stand);
        check(stopped === t.sample() && fresh.sim.state.matchId !== old && fresh.sim.state.shotId === 0 &&
          fresh.sim.state.tick === 0 && !fresh.sim.state.goals.length, '重开后旧局或新局状态异常');
        return { releases: t.log.counts.shots };
      });
      await scenario('单挑进攻超时', async () => {
        const t = open('duel');
        await ready(t);
        await until(t, s => s.phase === 'dead', 1440);
        const { state } = t.sim;
        const elapsed = state.tick - state.startTick;
        check(elapsed === 1440 && state.lastResult.reason === 'timeout' &&
          state.attempts.player === 0, '无人投篮未按 12 秒结算');
        await until(t, s => s.awaitingNext, 60);
        check(t.sim.next() && state.attacker === 'ai' && !t.sim.next(), '超时后未准确换手');
        return { elapsed, bounces: t.log.counts.bounces };
      });
      async function defendAt(kind, jabAt, gap,side=.08,expect=true) {
        const t = open('duel'), {sim, log} = t, {state, players} = sim;
        await ready(t);
        await shoot(t, stand, 10);
        check(sim.next() && state.attacker==='ai', '未切到防守回合');
        log.contact = null;
        await ready(t);
        const p=players.player, a=players.ai;
        let start=-1, apex=0, near=10, age=0, last=0;
        await until(t,s=>s.awaitingNext,2000,(s,i)=>{
          const dx=a.root.x-p.root.x,dz=a.root.z-p.root.z;
          const d=Math.hypot(dx,dz);
          const v=Math.min(1,Math.max(-.65,(d-gap)*1.12));
          if (s.phase==='live' && !log.contact && d<near)near=d;
          if (a.shot?.T!=null && start<0)start=i;
          apex=Math.max(apex,p.root.y);
          const steal=kind==='E'&&i===jabAt;
          const jump=kind==='J'&&start>=0&&i===start+jabAt;
          if (steal||jump){age=i;last=d}
          if (kind==='J') {
            // Shade toward the shooting shoulder between the attacker and hoop.
            const ux=12.425-a.root.x,uz=-a.root.z,mag=Math.hypot(ux,uz);
            return {x:1.52*(dx+(ux*gap+side*uz)/mag),z:1.52*(dz+(uz*gap-side*ux)/mag),jump};
          }
          return {x:v*dx/d,z:v*dz/d,steal,jump};
        });
        const c=log.contact;
        const out={reason:state.lastResult.reason, kind, age, gap:round(last), start, apex:round(apex), near:round(near),
          type:c?.type, lift:c?.lift, y:c?.y, tick:c?.tick};
        check(!!c===expect && age>0 && (kind!=='J'||apex>.45), '手球接触与站位不符 '+JSON.stringify(out));
        if (c) {
          const block=kind==='J', field=block?'blocks':'steals';
          check(c.defender==='player' && c.type===(block?'shotBlocked':'ballStolen') &&
            state.lastResult.defenderId==='player' && state[field].player===1 &&
            state.attempts.ai===Number(block) && !state.score.ai && log.counts.ends===2, '防守统计有误');
          check(!block || c.lift>.05, '没有跳起的封盖');
          check(state.tick>=c.tick+108 && sim.ball.p.distanceTo(c.at)>.35,'未保留偏转轨迹');
          check(sim.next()&&state.attacker==='player'&&!sim.next(),'防守成功未换手');
        }
        return out;
      }
      await scenario('玩家迎球抢断',async()=>defendAt('E',55,1.27));
      await scenario('玩家起跳封盖',async()=>defendAt('J',14,.77,-.08));
      await scenario('玩家侧面封盖',async()=>defendAt('J',14,.92,.24));
      await scenario('玩家远距离跳防不误判',async()=>defendAt('J',14,1.18,-.24,false));
      await scenario('断球长按不连发且不能打断起跳', async()=>{
        const t=open('duel');
        await ready(t);
        await shoot(t,stand,10);
        check(t.sim.next(),'没有进入防守');
        t.log.contact=null;
        await ready(t);
        const p=t.sim.players.player;
        const start=t.sim.state.tick;
        await until(t,s=>s.tick>=start+110,115,()=>({x:1,steal:true}));
        check(p.stealUntil===start+96&&p.stealTick==null&&!t.log.contact,
          '长按持续发动 '+[p.stealUntil-start,p.stealTick,t.log.contact?.type]);
        t.step({jump:true});
        for(let i=0;i<26;i++)t.step({steal:true});
        check(p.jump && p.stealTick==null,'空中意外发动抢断');
        return {lift:round(p.root.y)};
      });
      await scenario('完整单挑、攻防与终局', async () => {
        const t = open('duel', null, true);
        const { sim, log } = t, { state } = sim;
        const guardJump = { shoot: true, jump: true };
        for (let i = 0; i < 24 && state.phase !== 'result'; i++) {
          if (i % 4 === 0) progress('完整单挑 · 第 ' + (i + 1) + ' 攻');
          check(state.attacker === (i % 2 ? 'ai' : 'player'), '攻守次序异常');
          await until(t, s => s.awaitingNext, 2550, s => {
            if (s.phase !== 'live') return idle;
            const age = s.tick - s.startTick;
            if (s.attacker === 'player') return age < 60 ? jump : idle;
            return age === 20 ? guardJump : stand;
          });
          const before = t.sample();
          sim.step(jump);
          check(before === t.sample(), '回放等待阶段仍在推进');
          check(state.lastResult.reason !== 'fault', '对局中发生物理故障');
          if (state.next === 'result' && state.lastResult.reason === 'scored') {
            const winnerClip = t.recorder.getClip(state.matchId, state.shotId);
            check(winnerClip, '制胜球没有回放');
            verifyReplay(t, winnerClip);
          }
          check(sim.next() && !sim.next(), '一次进攻被重复结算');
        }
        const { score, attempts, winner, possessionNo } = state;
        check(state.phase === 'result' && state.status === 'finished' &&
          (Math.max(score.player, score.ai) === 5 || possessionNo === 24), '始终未到有效终场');
        check(winner === (score.player === score.ai ? 'draw' : score.player > score.ai ? 'player' : 'ai'),
          '胜负与比分不一致');
        check(attempts.player && attempts.ai && log.opposed && log.guarded && log.blocked,
          '没有覆盖双方实际出手、举手与跳防');
        check(log.counts.ends === possessionNo && log.counts.clips === log.counts.makes,
          '进攻数、得分或集锦数量不符');
        return { score, attempts, possessions: possessionNo, clips: log.counts.clips, lost: log.counts.lost };
      });
    }
  } finally {
    rigs.ai?.dispose();
    rigs.player?.dispose();
  }
  const result = { pass: cases.length - failures.length, fail: failures.length, total: cases.length,
    ms: Math.round(now() - started), ticks, failures, cases };
  progress('完成 ' + result.pass + '/' + result.total + ' 项');
  return result;
}
