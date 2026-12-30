import * as T from 'three';
import { CELL, SIZE, createSnowGrid } from './snow-surface-grid.js';
import { createTrailMaterial } from './snow-surface-material.js';

const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));
const smooth = x => x * x * (3 - 2 * x);
const contact = () => ({ valid: false, x: 0, z: 0, yaw: 0 });

export function createSnowSurface({ env, camera, renderer }) {
  const status = {
    length: 0, segments: 0, passes: 0, blocks: 0,
    maxDepth: 0, maxRidge: 0, depth: 0, packed: 0, fill: 0,
  };
  const grid = createSnowGrid(env, status, renderer);
  const material = createTrailMaterial({
    near: grid.near, far: grid.far, sun: env.sun || new T.Vector3(.52, .61, -.59).normalize(),
  });
  const previous = [contact(), contact()];
  const snow = {};
  const clumps = [], spare = [];
  let tick = 1, currentBoard, lastX = 0, lastY = 0, lastZ = 0, connected = false;

  function breakTrail() {
    connected = false;
    previous[0].valid = previous[1].valid = false;
    tick += 128;
    status.depth = status.packed = 0;
  }

  // Only macroscopic clumps affect the solver. Emit, fly and settle them on
  // the fixed physics clock. Render-only powder can vary with the frame rate.
  function toss(board, state, index) {
    const drive = clamp((state.slip || 0) * .11 + Math.abs(state.edge || 0) * .72 +
      (state.impact || 0) * .62);
    if (drive < .19 || state.speed < 2 || board.pressure < .18 ||
        (tick + index * 3) % (drive > .6 ? 5 : 9) !== 0) return;
    const scale = Math.max(.08, 1 - (state.packed ?? .68));
    const side = Math.sign(state.lateralSlip || -state.edge || (index ? 1 : -1));
    const sin = Math.sin(board.yaw), cos = Math.cos(board.yaw);
    const seed = .5 + .5 * Math.sin(tick * 7.783 + index);
    const lateral = side * (state.board === 'ski' ? .065 : .14);
    const speed = side * (.58 + 2.3 * drive) * (.74 + .4 * seed);
    const forward = state.speed * (.035 + .074 * seed);
    const c = spare.pop() || {};
    c.t = 0;
    c.life = .154 + .118 * drive + .066 * seed;
    c.x = board.x + cos * lateral - .38 * sin;
    c.z = board.z + sin * lateral + .38 * cos;
    c.y = board.y + .38 * Math.tan(board.slope || 0) + .024;
    c.vx = cos * speed + sin * forward;
    c.vz = sin * speed - cos * forward;
    c.vy = speed * Math.tan(state.bank || 0) - forward * Math.tan(board.slope || 0) +
      4.905 * c.life - .024 / c.life;
    c.radius = .016 + .021 * scale * drive;
    c.mm = Math.round(1 + 8 * scale * drive);
    clumps.push(c);
  }
  function settle(dt) {
    for (let i = clumps.length - 1; i >= 0; i--) {
      const c = clumps[i];
      c.t += dt;
      if (c.t < c.life) continue;
      const x = (c.x + c.vx * c.life) / CELL - .5;
      const z = (c.z + c.vz * c.life) / CELL - .5;
      for (let b = Math.round(z) - 1; b <= Math.round(z) + 1; b++) {
        for (let a = Math.round(x) - 1; a <= Math.round(x) + 1; a++) {
          const y = Math.round(c.mm * Math.max(0, 1 - .54 * ((a - x) ** 2 + (b - z) ** 2)));
          if (y <= 0) continue;
          const block = grid.edit(a >> 6, b >> 6);
          const u = a & 63, v = b & 63, index = u + v * SIZE;
          const old = block.cells[index];
          if (old && ((old & 255) - 128 >= y || (old & 255) < 128)) continue;
          if (!old) block.count++;
          block.cells[index] = 128 + y;
          block.minX = Math.min(block.minX, u); block.maxX = Math.max(block.maxX, u);
          block.minZ = Math.min(block.minZ, v); block.maxZ = Math.max(block.maxZ, v);
          grid.dirty.add(block);
          status.maxRidge = Math.max(status.maxRidge, .001 * y);
        }
      }
      spare.push(c);
      clumps[i] = clumps[clumps.length - 1];
      clumps.pop();
    }
  }

  // Rasterise the curved, rolled running surface, weighting the boot zone
  // above the shovel and tail. A weakly loaded inside ski can lose contact.
  function press(x, z, yaw, board, state, single) {
    const load = clamp(board.pressure * (single ? 1 : 2), 0, 2.7);
    const yieldLoad = clamp((load - .1) / .86, 0, 1.45);
    if (yieldLoad < .01) return;
    const edge = board.roll ?? state.edge ?? 0;
    const roll = smooth(clamp(Math.abs(edge) / .73));
    const width = single ? .134 : .059;
    const tread = width * (1 - roll) + (single ? .036 : .031) * roll;
    const shift = Math.sign(edge) * (width - tread);
    const half = (single ? .655 : .715) * Math.cos(board.slope || 0);
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const slip = clamp((state.slip || 0) / 7);
    const side = Math.sign(state.lateralSlip || -edge);
    const loose = clamp(1 - (state.packed ?? .68));
    const depth = clamp((state.depth ?? .075) * 1000, 0, 250);
    const limit = Math.round(Math.min(120, depth, 14 + 150 * loose ** 1.64));
    const pressure = Math.sqrt(yieldLoad) * (1 + .26 * roll + .3 * (state.impact || 0));
    const cut = Math.min(limit, (6 + depth * (.045 + .52 * loose)) * pressure);
    if (cut < .5) return;
    const packing = Math.round(255 * loose * clamp((.68 + .085 * loose) * pressure, 0, .94));
    const bias = clamp(((board.front || 0) - (board.rear || 0)) / board.pressure, -.78, .78);
    const lip = .052 + .04 * loose + .056 * slip;
    const radius = width + lip + .046;
    const ex = Math.abs(sin) * half + Math.abs(cos) * radius;
    const ez = Math.abs(cos) * half + Math.abs(sin) * radius;
    const x0 = Math.floor((x - ex) / CELL), x1 = Math.floor((x + ex) / CELL);
    const z0 = Math.floor((z - ez) / CELL), z1 = Math.floor((z + ez) / CELL);
    // Keep cell lookups within a tile on the hot path. The same world-space
    // footprint is evaluated on both sides of every block boundary.
    for (let bz = z0 >> 6; bz <= z1 >> 6; bz++) {
      const minZ = Math.max(z0, bz * SIZE), maxZ = Math.min(z1, bz * SIZE + 63);
      for (let bx = x0 >> 6; bx <= x1 >> 6; bx++) {
        const minX = Math.max(x0, bx * SIZE), maxX = Math.min(x1, bx * SIZE + 63);
        let block = null;
        for (let j = minZ; j <= maxZ; j++) {
          const dz = (j + .5) * CELL - z;
          for (let i = minX; i <= maxX; i++) {
            const dx = (i + .5) * CELL - x;
            const along = (sin * dx - cos * dz) / half;
            if (Math.abs(along) >= 1) continue;
            const curve = along * along;
            const across = dx * cos + dz * sin - shift * (1 + .085 * curve);
            const dist = Math.abs(across) - tread * (1 + .14 * curve);
            if (dist >= lip + .022) continue;
            const bearing = smooth(Math.min(1, (1 - curve) * 1.55)) * (1 + .28 * bias * along);
            const cover = smooth(clamp(.5 - dist / .047));
            const depthHere = Math.min(limit, Math.round(cut * bearing * cover));
            let mound = 0;
            if (!depthHere && dist > 0) {
              const shoulder = (dist - .021) / lip;
              const windrow = Math.max(0, 1 - (shoulder - .35) ** 2 * 3.4);
              const thrust = .19 + loose * .09 + .32 * slip * Math.sign(across) * side;
              const grain = .83 + .34 * (((i * 1921 ^ j * 1531) & 255) / 255);
              mound = Math.round(Math.min(29, cut * bearing * windrow * thrust * grain));
            }
            if (depthHere <= 0 && mound <= 0) continue;
            if (!block) block = grid.edit(bx, bz);
            const u = i & 63, v = j & 63, index = u + v * SIZE;
            const old = block.cells[index], oldY = old ? (old & 255) - 128 : 0;
            let y, packed;
            if (depthHere > 0) {
              const visit = block.visits[index];
              // A feathered tip crossing an old trench does not yet count as
              // another loaded pass. Wait for the weight-bearing section.
              const loaded = depthHere >= -oldY * .59;
              const revisit = oldY < 0 && loaded && (!visit || ((tick - visit) & 65535) > 72);
              if (loaded) block.visits[index] = tick & 65535;
              const oldPacked = old >>> 8;
              // The same footprint is present for many 120 Hz steps. Only a
              // distinct pass may permanently squeeze it a second time.
              const extra = revisit ? Math.round(Math.min(.14 * depthHere,
                Math.max(0, limit + oldY) * .2) * (1 - oldPacked / 320)) : 0;
              y = Math.min(oldY - extra, -depthHere);
              packed = Math.max(oldPacked, Math.round(packing * Math.min(1, bearing * cover)));
              if (extra) packed = Math.max(oldPacked, Math.min(Math.round(loose * 255), packed + 7));
              status.maxDepth = Math.max(status.maxDepth, -.001 * y);
            } else {
              if (oldY < 0 || oldY >= mound) continue;
              y = mound;
              packed = 0;
              status.maxRidge = Math.max(status.maxRidge, y * .001);
            }
            const word = (packed << 8) | (y + 128);
            if (word === old) continue;
            block.cells[index] = word;
            if (!old) block.count++;
            block.minX = Math.min(block.minX, u);
            block.maxX = Math.max(block.maxX, u);
            block.minZ = Math.min(block.minZ, v);
            block.maxZ = Math.max(block.maxZ, v);
            grid.dirty.add(block);
          }
        }
      }
    }
    grid.sample(x + cos * shift, z + sin * shift, snow);
    status.depth = Math.max(status.depth, -snow.offset);
    status.packed = Math.max(status.packed, snow.packed);
  }

  function stamp(state, dt) {
    tick++;
    settle(dt);
    if (state.board !== currentBoard) { breakTrail(); currentBoard = state.board; }
    if (!state.grounded || state.pose === 'lift' || state.pose === 'ready' || state.fallen ||
        !state.boards?.length || (state.speed < .11 && !(state.impact > .08))) {
      if (connected) breakTrail();
      return;
    }
    const distance = Math.hypot(state.x - lastX, state.y - lastY, state.z - lastZ);
    if (connected && distance > Math.max(1.2, state.speed * dt * 3)) breakTrail();
    status.depth = status.packed = 0;
    const single = state.board === 'snowboard';
    let cut = false;
    for (let i = 0; i < state.boards.length; i++) {
      const board = state.boards[i], old = previous[i];
      if (!board.grounded || board.pressure <= (single ? .11 : .055)) {
        old.valid = false;
        continue;
      }
      const dx = board.x - old.x, dz = board.z - old.z;
      const delta = board.yaw - old.yaw;
      const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
      const lateral = Math.abs(dx * Math.cos(board.yaw) + dz * Math.sin(board.yaw));
      // Sample fast sideways sweeps more densely than straight glides.
      const steps = old.valid ? clamp(Math.ceil(Math.max((lateral + .72 * Math.abs(turn)) / .036,
        Math.hypot(dx, dz) / .22)), 1, 16) : 1;
      for (let j = 1; j <= steps; j++) {
        const t = 1 - j / steps;
        press(board.x - dx * t, board.z - dz * t, board.yaw - turn * t, board, state, single);
      }
      old.x = board.x;
      old.z = board.z;
      old.yaw = board.yaw;
      old.valid = true;
      toss(board, state, i);
      status.segments++;
      cut = true;
    }
    if (cut) {
      if (connected) status.length += distance;
      else status.passes++;
      lastX = state.x; lastY = state.y; lastZ = state.z;
    }
    connected = cut;
  }

  function update(dt, state) {
    const focus = state.pose === 'lift' && camera ? camera.position : state;
    grid.update(dt, focus);
    material.focus.set(focus.x, focus.z);
  }
  function dispose() {
    breakTrail();
    clumps.length = spare.length = 0;
    material.dispose();
    grid.dispose();
  }
  return { decorate: material.decorate, sample: grid.sample, stamp, breakTrail, update, status, clumps, dispose };
}
