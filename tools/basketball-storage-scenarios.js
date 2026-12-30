// Browser-only isolation. Every scenario owns a fresh name on the loopback
// test origin. No user history or production database is touched.
import { createBasketballHistory } from '../src/features/basketball/storage/basketball-history.js';
import { createBasketballReferee } from '../src/features/basketball/domain/basketball-referee.js';
import { createBasketballReplay } from '../src/features/basketball/domain/basketball-replay.js';

function expect(ok, message) {
  if (!ok) throw new Error(message);
}

async function isolated(run, lockManager) {
  const name = 'guanshan-scenarios-temporary-' + crypto.randomUUID();
  const open = () => createBasketballHistory({ name, lockManager });
  const history = open();
  const start = Date.now();
  async function save(index, shots = 1, bytes = 64, seed = 237) {
    const matchId = 'fixture-' + index;
    const state = { matchId, mode:'practice', seed, startedAt:start + index * 2,
      status:'playing', score:{ player:0, ai:0 }, attempts:{ player:0, ai:0 },
      possessionNo:1, tick:0 };
    await history.begin(state);
    try {
      for (let shotId = 1; shotId <= shots; shotId++) {
        state.score.player = state.attempts.player = state.possessionNo = shotId;
        state.tick += 600;
        const goal = { matchId, shotId, scorerId:'player', kind:'stand', possessionNo:shotId,
          tick:state.tick, scoreAfter:{ ...state.score }, clipStatus:'pending' };
        history.write(state, goal);
        const data = new ArrayBuffer(bytes);
        const written = await history.saveClip({ matchId, shotId, data });
        if (history.status !== 'memory') expect(written, '未写入第 ' + shotId + ' 球');
      }
    } finally {
      state.status = 'finished';
      state.endedAt = state.startedAt + 1;
      await history.end(state);
    }
    return matchId;
  }
  try {
    return await run({ history, open, save, name });
  } finally {
    await history.flush();
    await new Promise((resolve,reject) => {
      const task = indexedDB.deleteDatabase(name);
      task.onsuccess = resolve;
      task.onerror = () => reject(task.error);
    });
  }
}

// Byte payloads below exercise the archive only. They intentionally contain
// no recorded poses. A real clip is persisted and decoded in the jump case.
export const retention = () => isolated(async ({ history, open, save }) => {
  const first = await save(1, 21);
  const goals = await history.goals(first);
  expect(goals.length === 21 && goals[0].clipStatus === 'expired' &&
    goals.slice(1).every(g=>g.clipStatus === 'ready'), '第 21 球未只淘汰首个片段');
  expect(!await history.getClip(first,1) && (await history.getClip(first,2))?.bytes === 64, '片段键与记录不符');
  for (let i = 2; i <= 11; i++) await save(i);
  const other = open();
  const matches = await other.list();
  expect(history.status === 'saved' && matches.length === 11 && matches[10].clipCount === 0 &&
    matches[10].score.player === 21 && matches.slice(0,10).every(m => m.clipCount === 1), '第 11 场清理顺序或比分错误');
  expect((await other.goals(first)).every(g=>g.clipStatus === 'expired'), '清理回放时遗漏记录标记');
  for (let i = 12; i <= 101; i++) await save(i, 0);
  const final = await other.list();
  expect(final.length === 100 && final[0].matchId === 'fixture-101' &&
    final[99].matchId === 'fixture-2' && !(await other.goals(first)).length, '第 101 场清理错误');
  const bad = await other.getClip('fixture-2',1);
  expect(bad && !createBasketballReplay(bad), '坏片段被当成有效回放');
  return { matches:final.length, clips:final.filter(m=>m.clipCount).length, practice:goals.length-1 };
});

export const archiveSize = () => isolated(async ({ history, open, save }) => {
  const max = 256 * 1024;
  for (let n = 1; n <= 6; n++) await save(n,20,max);
  await save(7,8,max);
  const reader = open();
  const bytes = async () => (await reader.list()).reduce((a,r) => a+r.clipBytes,0);
  const limit = await bytes();
  expect(limit === 32 * 1024 * 1024, '到达 32 MiB 前错误清理');
  await save(8,1,1);
  const after = await bytes();
  const rows = await reader.list();
  expect(history.status === 'saved' && after === 27 * 1024 * 1024 + 1 && rows[7].clipCount === 0 &&
    rows[7].score.player === 20 && rows[6].clipCount === 20, '容量超出后清理次序错误');
  return { limit, after };
});

export const failedWrite = () => isolated(async ({ history, save }) => {
  await save(1);
  // The uncloneable fixture seed makes IDB reject the row without modifying
  // device quota, permissions or any browser setting.
  const id = await save(2,2,32,()=>{});
  const all = await history.list();
  expect(history.status === 'memory' && all.length === 2 && all[0].score.player === 2 &&
    (await history.goals(id)).length === 2 && (await history.getClip(id,1))?.bytes === 32 &&
    (await history.getClip('fixture-1',1))?.bytes === 64, '持久写入失败后丢失比赛或片段');
  return { storage:history.status, matches:all.length };
});

// Simulate a reload after the scoring transaction, before the replay tail
// has been committed. A second, genuinely active writer must remain live.
export const interrupted = lockManager => isolated(async ({ history, open, name }) => {
  const row = { matchId:'live', mode:'duel', seed:237, startedAt:Date.now(), tick:450,
    status:'playing', score:{player:1,ai:0}, attempts:{player:1,ai:0}, possessionNo:1 };
  await history.begin(row);
  try {
    const id='interrupted';
    await new Promise((resolve, reject) => {
      const request=indexedDB.open(name);
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        const db=request.result, tx=db.transaction(['matches','goals'],'readwrite');
        tx.objectStore('matches').put({...row, matchId:id, writing:true, clipCount:0,clipBytes:0});
        tx.objectStore('goals').put({matchId:id,shotId:1,tick:400,clipStatus:'pending'});
        tx.oncomplete=()=>{db.close();resolve()};
        tx.onabort=()=>{db.close();reject(tx.error)};
      };
    });
    const other=open(),rows=await other.list();
    const old=rows.find(r=>r.matchId===id), live=rows.find(r=>r.matchId==='live');
    expect(live?.writing && live.status==='playing','另一个页面正在打的比赛被关闭');
    expect(old && !old.writing && old.status==='abandoned' && old.score.player===1 &&
      (await other.goals(id))[0]?.clipStatus==='missing','刷新后未恢复中断场次或未保留比分');
    return {active:live.status, interrupted:old.status, points:old.score.player};
  } finally {
    await history.end({...row,status:'abandoned',endedAt:Date.now()});
  }
},lockManager);

export function hundredShots() {
  const matchId = 'practice-100-fixture', events = [];
  const ref = createBasketballReferee({ mode:'practice', seed:237, matchId });
  const s=ref.state;
  for (let n=1; n<=100; n++) {
    while(s.phase==='ready') ref.advance(events);
    expect(s.phase==='live' && s.possessionNo===n, '第 '+n+' 次出手前提前结束');
    const release = { type:'release', matchId, shotId:n, playerId:'player', kind:'jump',
      tick:s.tick, p0:{ x:8, y:2.37, z:0 }, H:60 };
    ref.consume([release], { phase:'shot' }, {}, events);
    ref.advance(events);
    const basket = { type:'hoopPassed', matchId, shotId:n, tick:s.tick, hoopId:'plusX' };
    ref.consume([basket,basket], {phase:'shot'}, {}, events);
    for(let i=0;!s.awaitingNext && i<122;i++){
      ref.advance(events);
      ref.consume([],{}, {}, events);
    }
    expect(ref.next(events) && !ref.next(events), '重复归球');
  }
  expect(s.phase==='result' && s.attempts.player===100 && s.score.player===100 &&
    s.goals.length===100 && events.filter(e=>e.type==='matchEnd').length===1,'第 100 球未正常终场');
  return { attempts:s.attempts.player, makes:s.score.player };
}
