import * as T from 'three';

// Sparse 2.56 m blocks. The fine field is also the contact solver's source.
// A nonzero word stores a signed millimetre offset (bias 128) and extra packing.
export const CELL = .04;
export const SIZE = 64;
const METRES = CELL * SIZE;
const AREA = SIZE * SIZE;
const key = (x, z) => x + z * 65536;
const height = word => word ? (word & 255) - 128 : 0;

// The two toroidal textures scroll a block at a time. Only incoming strips
// and the patches touched by the boards need to be sent to WebGL.
function createWindow(count, stride, renderer) {
  const side = count * stride, mask = count - 1;
  const data = new Uint8Array(side * side * 4);
  const texture = new T.DataTexture(data, side, side, T.RGBAFormat);
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.generateMipmaps = false;
  texture.name = stride === SIZE ? '近景雪层' : '索道雪痕';
  // Three's DataTexture updateRanges issue a separate transfer per scanline.
  // A short turn could cost 100+ transfers. Coalesce neighbours into boxes,
  // including the split at the rolling texture's edges.
  const patches = [];
  let countDirty = 0, uploaded = false, changed = false;
  texture.onUpdate = () => { uploaded = true; };
  texture.needsUpdate = true;
  const slots = Array(count * count).fill(null);
  let left = Infinity, top = Infinity;
  const slot = (x, z) => (x & mask) + (z & mask) * count;
  const contains = block => block.x >= left && block.x < left + count &&
    block.z >= top && block.z < top + count;

  function region(x, z, right, bottom) {
    if (!uploaded || !renderer || countDirty > 12) return;
    for (let i = 0; i < countDirty; i++) {
      const box = patches[i];
      if (right < box.min.x - 8 || x > box.max.x + 8 ||
          bottom < box.min.y - 8 || z > box.max.y + 8) continue;
      box.min.set(Math.min(box.min.x, x), Math.min(box.min.y, z));
      box.max.set(Math.max(box.max.x, right), Math.max(box.max.y, bottom));
      return;
    }
    const box = patches[countDirty] ||= new T.Box2();
    box.min.set(x, z);
    box.max.set(right, bottom);
    countDirty++;
  }

  function write(x, z, block, partial) {
    const index = slot(x, z);
    if (!block && !slots[index]) return;
    slots[index] = block;
    const detail = stride === SIZE;
    const x0 = stride * (x & mask), z0 = stride * (z & mask);
    const xMin = partial && detail ? block.minX : 0;
    const zMin = partial && detail ? block.minZ : 0;
    const xMax = partial && detail ? block.maxX : stride - 1;
    const zMax = partial && detail ? block.maxZ : stride - 1;
    const width = 4 * (xMax + 1 - xMin);
    for (let j = zMin; j <= zMax; j++) {
      const row = 4 * ((z0 + j) * side + x0 + xMin);
      if (!block) {
        data.fill(0, row, row + width);
      } else if (detail) {
        for (let i = xMin, k = row; i <= xMax; i++, k += 4) {
          const word = block.cells[j * SIZE + i], y = height(word);
          data[k] = y < 0 ? -y : 0;
          data[k + 1] = y > 0 ? y : 0;
          data[k + 2] = word >>> 8;
          data[k + 3] = word ? 255 : 0;
        }
      } else {
        data.set(block.overview.subarray(j * width, (j + 1) * width), row);
      }
    }
    region(x0 + xMin, z0 + zMin, x0 + xMax + 1, z0 + zMax + 1);
    changed = true;
  }

  function follow(cx, cz, read) {
    const x0 = cx - count / 2, z0 = cz - count / 2;
    if (left === x0 && top === z0) return;
    const oldX = left, oldZ = top;
    left = x0;
    top = z0;
    // The intersection already contains the correct world coordinates.
    for (let z = z0; z < z0 + count; z++) {
      const newRow = z < oldZ || z >= oldZ + count;
      for (let x = x0; x < x0 + count; x++) {
        if (!newRow && x >= oldX && x < oldX + count) {
          x = oldX + count - 1;
          continue;
        }
        if (!slots[slot(x, z)] && !read.has(key(x, z))) continue;
        const block = read.get(key(x, z));
        if (block && stride === SIZE) expand(block);
        write(x, z, block, false);
      }
    }
  }
  function patch(block) {
    if (contains(block)) write(block.x, block.z, block, true);
  }
  function commit() {
    if (!changed) return;
    // Between frames the renderer has no unpack skips or row override.
    // Copy from the CPU atlas by byte offset so we do not need to query
    // WebGL state (a GPU round trip in copyTextureToTexture). Three owns the
    // binding cache and the texture lifetime. If its backing handle is not
    // available, including after context restore, use a normal full upload.
    const handle = countDirty && countDirty <= 12 && renderer?.properties?.get(texture)?.__webglTexture;
    if (handle && renderer.state?.bindTexture) {
      const gl = renderer.getContext();
      renderer.state.bindTexture(gl.TEXTURE_2D, handle);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, side);
      try {
        for (let i = 0; i < countDirty; i++) {
          const { min, max } = patches[i];
          gl.texSubImage2D(gl.TEXTURE_2D, 0, min.x, min.y, max.x - min.x, max.y - min.y,
            gl.RGBA, gl.UNSIGNED_BYTE, data, 4 * (side * min.y + min.x));
        }
      } finally {
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
        renderer.state.unbindTexture();
      }
    } else texture.needsUpdate = true;
    countDirty = 0;
    changed = false;
  }
  function dispose() {
    texture.dispose();
    slots.fill(null);
  }
  return { texture, spacing: METRES / stride, span: count * METRES, slots, contains,
    patch, follow, commit, dispose };
}

function expand(block) {
  if (!block.cells) {
    const cells = block.cells = new Uint16Array(AREA);
    const compact = block.compact;
    for (let i = 0; i < compact.length; i += 2) cells[compact[i]] = compact[i + 1];
    block.compact = null;
  }
  return block;
}

function archive(block) {
  block.visits = null;
  if (!block.cells || block.count >= AREA / 2) return;
  const compact = new Uint16Array(block.count * 2);
  for (let i = 0, j = 0; i < AREA; i++) {
    const word = block.cells[i];
    if (word) { compact[j++] = i; compact[j++] = word; }
  }
  block.cells = null;
  block.compact = compact;
}

// Aerial view keeps the peak depth of narrow cuts and a coverage-weighted
// intensity. Pure averaging would erase the two narrow ski tracks.
function downsample(block) {
  const cells = block.cells;
  for (let z = 0, k = 0; z < SIZE; z += 8) {
    for (let x = 0; x < SIZE; x += 8, k += 4) {
      let depth = 0, ridge = 0, packing = 0, count = 0;
      for (let j = 0; j < 8; j++) {
        const first = (z + j) * SIZE + x;
        for (let i = first; i < first + 8; i++) {
          const word = cells[i];
          if (!word) continue;
          const y = height(word);
          if (y < 0) {
            depth = Math.max(depth, -y);
            packing = Math.max(packing, word >>> 8);
            count++;
          } else ridge = Math.max(ridge, y);
        }
      }
      const weight = Math.min(.86, count * .067);
      block.overview[k] = depth * weight;
      block.overview[k + 1] = ridge * (1 - weight) * .45;
      block.overview[k + 2] = Math.max(packing, depth ? 160 : 0) * weight;
      block.overview[k + 3] = (depth || ridge) ? 255 : 0;
    }
  }
}

export function createSnowGrid(env, status, renderer) {
  const blocks = new Map(), dirty = new Set(), active = new Set();
  const near = createWindow(env.compact ? 8 : 16, SIZE, renderer);
  const far = createWindow(128, 8, renderer);
  let fill = 0, lastFill = 0, centerX = Infinity, centerZ = Infinity;

  function age(block) {
    const amount = Math.floor(fill) - block.snow;
    if (!amount) return block;
    const { cells } = expand(block);
    let count = 0;
    for (let i = 0; i < AREA; i++) {
      const word = cells[i];
      if (!word) continue;
      const y = height(word);
      const depth = Math.max(0, Math.abs(y) - amount);
      const packing = Math.max(0, (word >>> 8) - amount * 4);
      cells[i] = depth ? (packing << 8) | (128 + Math.sign(y) * depth) : 0;
      if (depth) count++;
    }
    block.snow = Math.floor(fill);
    block.count = count;
    block.minX = block.minZ = 0;
    block.maxX = block.maxZ = SIZE - 1;
    dirty.add(block);
    return block;
  }

  function edit(x, z) {
    const id = key(x, z);
    let block = blocks.get(id);
    if (!block) {
      block = {
        x, z, cells: new Uint16Array(AREA), visits: null, compact: null,
        overview: new Uint8Array(8 * 8 * 4), count: 0, snow: Math.floor(fill),
        minX: SIZE, minZ: SIZE, maxX: -1, maxZ: -1,
      };
      blocks.set(id, block);
      status.blocks = blocks.size;
    }
    if (!block.visits) block.visits = new Uint16Array(AREA);
    active.add(block);
    return age(expand(block));
  }
  function read(x, z) {
    const block = blocks.get(key(x >> 6, z >> 6));
    if (!block) return 0;
    if (!block.cells) { expand(block); active.add(block); }
    if (block.snow !== Math.floor(fill)) age(block);
    return block.cells[(x & 63) + (z & 63) * SIZE];
  }
  function sample(x, z, out = {}) {
    const u = x / CELL - .5, v = z / CELL - .5;
    const a = Math.floor(u), b = Math.floor(v), fx = u - a, fz = v - b;
    const p = read(a, b), q = read(a + 1, b), r = read(a, b + 1), s = read(a + 1, b + 1);
    const w = (1 - fx) * (1 - fz), t = fx * (1 - fz), l = (1 - fx) * fz, m = fx * fz;
    out.offset = .001 * (height(p) * w + height(q) * t + height(r) * l + height(s) * m);
    out.packed = ((p >>> 8) * w + (q >>> 8) * t + (r >>> 8) * l + (s >>> 8) * m) / 255;
    return out;
  }
  function update(dt, position) {
    fill += dt * (env.weather === 'storm' ? .027 : env.weather === 'snow' ? .009 : 0);
    status.fill = fill * .001;
    const x = Math.round(position.x / METRES), z = Math.round(position.z / METRES);
    const moved = x !== centerX || z !== centerZ;
    if (moved) {
      centerX = x;
      centerZ = z;
      near.follow(x, z, blocks);
      far.follow(x, z, blocks);
      for (const block of near.slots) if (block) active.add(block);
    }
    if ((moved && fill >= 1) || lastFill !== Math.floor(fill)) {
      lastFill = Math.floor(fill);
      for (const block of far.slots) {
        if (block && block.snow !== lastFill) age(block);
      }
    }
    for (const block of dirty) {
      downsample(block);
      near.patch(block);
      far.patch(block);
      block.minX = block.minZ = SIZE;
      block.maxX = block.maxZ = -1;
      if (!near.contains(block)) archive(block);
    }
    dirty.clear();
    if (moved) {
      for (const block of active) {
        if (!near.contains(block)) { archive(block); active.delete(block); }
      }
    }
    near.commit();
    far.commit();
  }
  function dispose() {
    blocks.clear();
    active.clear();
    dirty.clear();
    near.dispose();
    far.dispose();
  }
  return { near, far, edit, dirty, sample, update, dispose };
}
