const maxMatches = 100, maxClipMatches = 10, maxBytes = 32 * 1024 * 1024;
const stores = ['matches', 'goals', 'clips'];
const recent = (a, b) => b.startedAt - a.startedAt || String(b.matchId).localeCompare(String(a.matchId));
const goalOrder = (a, b) => a.tick - b.tick || a.shotId - b.shotId;
const range = id => IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]);

function openDatabase(name) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore('matches', { keyPath: 'matchId' }).createIndex('startedAt', 'startedAt');
      db.createObjectStore('goals', { keyPath: ['matchId', 'shotId'] })
        .createIndex('time', ['matchId', 'tick', 'shotId']);
      db.createObjectStore('clips', { keyPath: ['matchId', 'shotId'] });
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) return db.close();
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(new Error('篮球记录库暂不可用'));
    };
  });
}

function read(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transact(db, access, work) {
  const tx = db.transaction(stores, access);
  const done = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('篮球记录事务中断'));
  });
  const tables = {};
  for (const key of stores) tables[key] = tx.objectStore(key);
  let result;
  try {
    // Only await requests belonging to this transaction inside work().
    result = await work(tables);
  } catch (error) {
    try { tx.abort(); } catch {}
    await done.catch(() => {});
    throw error;
  }
  await done;
  return result;
}

// Original matches have no defensive stats. Fill missing values at the
// boundary so old rows can remain in place without a schema migration.
function defensiveStats(row) {
  return {
    blocks: { player: row.blocks?.player ?? 0, ai: row.blocks?.ai ?? 0 },
    steals: { player: row.steals?.player ?? 0, ai: row.steals?.ai ?? 0 },
  };
}

function matchRow(state, entry) {
  const { matchId, mode, seed, startedAt, endedAt, status, winner, score, attempts, possessionNo, tick } = state;
  return {
    matchId, mode, seed, startedAt, endedAt, status, winner, score: { ...score }, attempts: { ...attempts },
    ...defensiveStats(state), possessions: possessionNo, tick, rulesVersion: 1, writing: entry.open,
    clipCount: entry.clips.size, clipBytes: entry.bytes,
  };
}

function goalRow(goal) {
  return { ...goal, p0: { ...goal.p0 }, scoreAfter: { ...goal.scoreAfter } };
}

// Apply the same eviction order to page memory and IndexedDB. A retired
// clip is never a reason to erase its scoring record.
function eviction(rows, freeOne = false) {
  const oldest = rows.filter(r => !r.writing && r.status !== 'playing')
    .sort((a, b) => a.endedAt - b.endedAt || a.startedAt - b.startedAt);
  const drop = new Set(oldest.slice(0, Math.max(0, rows.length - maxMatches)).map(r => r.matchId));
  const clips = new Set();
  let count = 0, bytes = 0;
  for (const row of rows) if (row.clipCount && !drop.has(row.matchId)) {
    count++;
    bytes += row.clipBytes;
  }
  for (const row of oldest) {
    if (count <= maxClipMatches && bytes <= maxBytes && (!freeOne || clips.size || drop.size)) break;
    if (!row.clipCount || drop.has(row.matchId)) continue;
    clips.add(row.matchId);
    count--;
    bytes -= row.clipBytes;
  }
  return { drop, clips };
}

async function trimDatabase(tables, freeOne = false) {
  const rows = await read(tables.matches.getAll());
  const victims = eviction(rows, freeOne);
  for (const id of victims.drop) {
    tables.matches.delete(id);
    tables.goals.delete(range(id));
    tables.clips.delete(range(id));
  }
  for (const row of rows) if (victims.clips.has(row.matchId)) {
    const key = range(row.matchId);
    tables.clips.delete(key);
    const goals = await read(tables.goals.getAll(key));
    for (const goal of goals) if (goal.clipStatus === 'ready') {
      tables.goals.put({ ...goal, clipStatus: 'expired' });
    }
    tables.matches.put({ ...row, clipCount: 0, clipBytes: 0 });
  }
  return victims;
}

// Ordinary HTTP previews can use IndexedDB without exposing Web Locks.
// Coordinate active writers on those origins only while a match is open.
function holdWriter(prefix, id, entry, lockManager) {
  const name = prefix + id;
  if (!lockManager?.request) {
    if (typeof BroadcastChannel === 'function') {
      const channel = new BroadcastChannel(prefix);
      channel.onmessage = e => {
        if (e.data === 'active?') channel.postMessage(name);
      };
      entry.release = () => channel.close();
    }
    return;
  }
  return new Promise((resolve, reject) => {
    lockManager.request(name, { ifAvailable: true }, lock => {
      if (!lock) return reject(new Error('当前场次正在另一页面保存'));
      return new Promise(release => {
        entry.release = release;
        resolve();
      });
    }).catch(reject);
  });
}

async function activeWriters(rows, prefix, lockManager) {
  const expected = new Set(rows.filter(row => row.writing).map(row => prefix + row.matchId));
  if (!expected.size) return new Set();
  if (lockManager?.request) {
    const locks = await lockManager.query?.().catch(() => null);
    return locks && new Set(locks.held.map(l => l.name));
  }
  if (typeof BroadcastChannel !== 'function') return null;
  const held = new Set(), channel = new BroadcastChannel(prefix);
  try {
    await new Promise(resolve => {
      const timer = setTimeout(resolve, 650);
      channel.onmessage = e => {
        if (!expected.has(e.data)) return;
        held.add(e.data);
        if (held.size === expected.size) { clearTimeout(timer); resolve(); }
      };
      channel.postMessage('active?');
    });
    return held;
  } finally {
    channel.close();
  }
}

async function recover(db, prefix, lockManager) {
  // Read possible orphans before querying active locks so a match opened
  // concurrently in another tab cannot be mistaken for an interrupted one.
  const rows = await transact(db, 'readonly', t => read(t.matches.getAll()));
  if (!rows.length) return;
  const held = await activeWriters(rows, prefix, lockManager);
  return transact(db, 'readwrite', async t => {
    const keys = await read(t.clips.getAllKeys());
    const byMatch = new Map();
    for (const [id, shot] of keys) {
      if (!byMatch.has(id)) byMatch.set(id, new Set());
      byMatch.get(id).add(shot);
    }
    const matchIds = new Set(await read(t.matches.getAllKeys()));
    for (const id of byMatch.keys()) if (!matchIds.has(id)) t.clips.delete(range(id));
    for (const row of rows) {
      const id = row.matchId;
      if (row.writing && (!held || held.has(prefix + id))) continue;
      if (!row.writing && row.clipCount === (byMatch.get(id)?.size || 0)) continue;
      const current = await read(t.matches.get(id));
      if (!current || current.tick !== row.tick || current.status !== row.status) continue;
      if (current.writing) {
        current.writing = false;
        if (current.status === 'playing') {
          current.status = 'abandoned';
          current.endedAt = current.startedAt + Math.round(1000 * current.tick / 120);
        }
      }
      const shots = byMatch.get(id);
      const goals = await read(t.goals.getAll(range(id)));
      let count = 0, bytes = 0;
      for (const goal of goals) {
        if (shots?.delete(goal.shotId)) {
          count++;
          bytes += goal.clipBytes || 0;
          if (goal.clipStatus !== 'ready') t.goals.put({ ...goal, clipStatus: 'ready' });
        } else if (goal.clipStatus === 'pending' || goal.clipStatus === 'ready') {
          t.goals.put({ ...goal, clipStatus: 'missing' });
        }
      }
      if (shots) for (const shot of shots) t.clips.delete([id, shot]);
      if (row.writing || current.clipCount !== count || current.clipBytes !== bytes) {
        t.matches.put({ ...current, clipCount: count, clipBytes: bytes });
      }
    }
    return trimDatabase(t);
  });
}

export function createBasketballHistory({ name = 'guanshan-basketball', onChange, lockManager = globalThis.navigator?.locks } = {}) {
  const local = new Map(), prefix = name + '/match/';
  let connection, database, memory = false, pending = 0, queue = Promise.resolve();
  const status = () => memory ? 'memory' : pending ? 'saving' : 'saved';
  function notify() { onChange?.(status()); }
  function forget({ drop, clips }) {
    for (const id of drop) local.delete(id);
    for (const id of clips) {
      const entry = local.get(id);
      if (!entry || entry.open) continue;
      for (const goal of entry.goals.values()) if (goal.clipStatus === 'ready') goal.clipStatus = 'expired';
      entry.clips.clear();
      entry.bytes = 0;
      entry.row = { ...entry.row, clipCount: 0, clipBytes: 0 };
    }
  }

  function trimMemory() {
    forget(eviction(Array.from(local.values(), e => e.row)));
  }

  function connect() {
    // The history drawer may be opened while the first save is in flight.
    // All readers share the same schema upgrade and recovery pass.
    connection ??= openDatabase(name).then(async db => {
      database = db;
      await recover(db, prefix, lockManager);
      return db;
    });
    return connection;
  }

  function enqueue(work, cleanup) {
    pending++;
    queue = queue.then(async () => {
      if (memory) return false;
      try {
        const db = await connect();
        try {
          await work(db);
        } catch (error) {
          if (error.name !== 'QuotaExceededError') throw error;
          forget(await transact(db, 'readwrite', t => trimDatabase(t, true)));
          await work(db);
        }
        return true;
      } catch {
        memory = true;
        return false;
      }
    }).finally(() => {
      cleanup?.();
      pending--;
      notify();
    });
    notify();
    return queue;
  }

  function commit(entry, changes = [], clip = null, expired = [], trim = false, begin = false) {
    const row = entry.row;
    const updates = changes.map(goalRow);
    if (trim) trimMemory();
    return enqueue(async db => {
      if (begin && !entry.release) await holdWriter(prefix, row.matchId, entry, lockManager);
      const victims = await transact(db, 'readwrite', async t => {
        t.matches.put(row);
        for (const goal of updates) t.goals.put(goal);
        for (const id of expired) t.clips.delete([row.matchId, id]);
        if (clip) t.clips.put(clip);
        if (trim) return trimDatabase(t);
      });
      if (victims) forget(victims);
    }, row.writing ? null : () => entry.release?.());
  }

  function begin(state) {
    const entry = { open: true, goals: new Map(), clips: new Map(), bytes: 0 };
    local.set(state.matchId, entry);
    entry.row = matchRow(state, entry);
    return commit(entry, [], null, [], true, true);
  }

  function write(state, goal) {
    const entry = local.get(state.matchId);
    if (!entry?.open) return;
    if (goal) entry.goals.set(goal.shotId, goal);
    entry.row = matchRow(state, entry);
    return commit(entry, goal ? [goal] : []);
  }

  function saveClip(clip) {
    const entry = local.get(clip?.matchId);
    const goal = entry?.goals.get(clip.shotId);
    const data = clip?.buffer || clip?.data;
    if (!entry?.open || !goal || goal.clipStatus !== 'pending' ||
        !(data instanceof ArrayBuffer) || !data.byteLength || data.byteLength > 256 * 1024) {
      return Promise.resolve(false);
    }
    const saved = { ...clip, data, buffer: data, bytes: data.byteLength };
    goal.clipStatus = 'ready';
    goal.clipBytes = saved.bytes;
    entry.clips.set(goal.shotId, saved);
    entry.bytes += saved.bytes;
    const changes = [goal], expired = [];
    if (entry.clips.size > (entry.row.mode === 'practice' ? 20 : 9)) {
      const id = entry.clips.keys().next().value;
      const old = entry.goals.get(id);
      old.clipStatus = 'expired';
      expired.push(id);
      changes.push(old);
      entry.bytes -= old.clipBytes;
      entry.clips.delete(id);
    }
    entry.row = { ...entry.row, clipCount: entry.clips.size, clipBytes: entry.bytes };
    return commit(entry, changes, saved, expired, true);
  }

  function end(state) {
    const entry = local.get(state.matchId);
    if (!entry?.open) return;
    entry.open = false;
    const incomplete = [];
    for (const goal of entry.goals.values()) if (goal.clipStatus === 'pending') {
      goal.clipStatus = 'missing';
      incomplete.push(goal);
    }
    entry.row = matchRow(state, entry);
    return commit(entry, incomplete, null, [], true);
  }

  async function query(work, fallback, merge) {
    await queue;
    if (!memory) {
      try { return await transact(await connect(), 'readonly', work); }
      catch { memory = true; notify(); }
    }
    const current = fallback();
    // A quota failure may leave the database readable. Keep older matches
    // visible while the current session continues in memory.
    if (database && (merge || current == null)) {
      try {
        const stored = await transact(database, 'readonly', work);
        return merge ? merge(stored, current) : stored;
      } catch {}
    }
    return current;
  }
  return {
    begin, write, end, saveClip,
    async list() {
      const rows = await query(t => read(t.matches.getAll()), () => Array.from(local.values(), e => e.row),
        (stored, current) => current.concat(stored.filter(row => !local.has(row.matchId))));
      return rows.sort(recent).slice(0, maxMatches).map(row => ({ ...row, ...defensiveStats(row) }));
    },
    async goals(id) {
      const rows = await query(t => read(t.goals.getAll(range(id))),
        () => Array.from(local.get(id)?.goals.values() || [], goalRow),
        (stored, current) => local.has(id) ? current : stored);
      return rows.sort(goalOrder);
    },
    async getClip(id, shot) {
      const clip = await query(t => read(t.clips.get([id, shot])), () => local.get(id)?.clips.get(shot));
      return clip || null;
    },
    flush: () => queue,
    get status() { return status(); },
  };
}
