import * as T from 'three';
import {waterHeight} from '../../../world/water/domain/watershed.js';

// Y-up, in metres. The static surface mesh also supplies the visible treads, bridge,
// guard rails and archways. Index it once, before the visitor is added to the scene.
export const radius = 0.23,
  height = 1.74,
  stepHeight = 0.268;
const limit = { left: -51, right: 46, front: 69, back: -32 };
const depth=limit.front-limit.back+1;
// This local grid has fixed one-metre cells. Keep a separate invalid
// index for a capsule overlapping either boundary of the courtyard.
function cellKey(x,z){
  const i=Math.floor(x),j=Math.floor(z);
  return i<limit.left||i>limit.right||j<limit.back||j>limit.front
    ?-1:(i-limit.left)*depth+j-limit.back;
}
const nearby = (x, z) => x > limit.left && x < limit.right && z > limit.back && z < limit.front;
const solid =
  /^(grain|step|brick|arch|plaster|pillar|trim|smoked|timber|field|grass|road|rock|cobble|pave|stone|slab|slateTile|fanBond|fanPillar|fanClay|fanTile|signboard|valley-(?!water|leaf|grass|reed|crop|shrub).+)$/;
// The first three trees in botany.js are on terraces above the base terrain.
const localTrees = [
  [14.236, -5.092, 0.17, 4.061],
  [3.764, -13.062, 0.188, 4.379],
  [-15.842, 7.147, 0.12, 0],
  [15.664, 6.901, 0.12],
  [16.495, 8.11, 0.11],
];
const STRIDE = 16;
export function createWalkerWorld(scene, ground, isBrook = () => false, isBlocked = () => false, region=limit) {
  const grid = new Array((limit.right-limit.left+1)*depth),
    trunks = [];
  let data = new Float32Array(STRIDE * 8192),
    filled = 0;
  let gridLow = Infinity, gridHigh = -Infinity;
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone(),
    ab = a.clone(),
    ac = a.clone(),
    n = a.clone();
  scene.updateMatrixWorld(true);
  const bounds = new T.Box3(),identity=new T.Matrix4();
  let packed;
  function add(m, i, j, k) {
    if(packed){
      // Architectural batches are already in world space. Keep the
      // general path for local coordinates, glTF and packed attributes.
      a.fromArray(packed,i*3);b.fromArray(packed,j*3);c.fromArray(packed,k*3);
    }else{
      const pos = m.geometry.attributes.position;
      a.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(pos, j).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld);
    }
    const x0 = Math.min(a.x, b.x, c.x),
      x1 = Math.max(a.x, b.x, c.x),
      y0 = Math.min(a.y, b.y, c.y),
      y1 = Math.max(a.y, b.y, c.y),
      z0 = Math.min(a.z, b.z, c.z),
      z1 = Math.max(a.z, b.z, c.z);
    if (x0 > region.right || x1 < region.left || y0 > 11.95 || y1 < -12 || z0 > region.front || z1 < region.back)
      return;
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    n.crossVectors(ab, ac);
    const area2 = n.length();
    // Exclude mortar relief, decorative trim and very thin bevels.
    if (area2 < 0.0045 || (m.material.name === 'trim' && area2 < 0.009)) return;
    const start = filled;
    if (start + STRIDE > data.length) {
      const old = data;
      data = new Float32Array(old.length * 2);
      data.set(old);
    }
    a.toArray(data, start);
    b.toArray(data, start + 3);
    c.toArray(data, start + 6);
    data[start + 9] = x0;
    data[start + 10] = x1;
    data[start + 11] = z0;
    data[start + 12] = z1;
    data[start + 13] = y0;
    data[start + 14] = y1;
    gridLow = Math.min(gridLow, data[start + 13]);
    gridHigh = Math.max(gridHigh, data[start + 14]);
    data[start + 15] = Math.abs(n.y) / area2;
    filled += STRIDE;
    for (let x = Math.floor(Math.max(x0, region.left)); x <= Math.min(x1, region.right); x++) {
      for (let z = Math.floor(Math.max(z0, region.back)); z <= Math.min(z1, region.front); z++) {
        const key=(x-limit.left)*depth+z-limit.back;
        (grid[key]??=[]).push(start);
      }
    }
  }
  scene.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh || !m.material || !m.geometry.attributes.position) return;
    const name = m.material.name;
    if (name?.endsWith('-trunk')) {
      trunks.push({
        x: m.position.x,
        y: m.position.y,
        z: m.position.z,
        r: Math.max(0.118, 0.122 * m.scale.x),
      });
      return;
    }
    if (!solid.test(name) || m.material.transparent) return;
    const { index, attributes } = m.geometry;
    // The regional terrain has its own height sampler. Never expand its
    // hundreds of thousands of triangles into the courtyard spatial hash.
    if ((index?.count ?? attributes.position.count) > 900000 && /^(field|grass|rock)$/.test(name)) return;
    if (m.geometry.boundingBox) {
      bounds.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
      if (
        bounds.max.x < region.left ||
        bounds.min.x > region.right ||
        bounds.max.z < region.back ||
        bounds.min.z > region.front
      )
        return;
    }
    const ids = index?.array;
    const p=attributes.position;
    packed=p.itemSize===3&&!p.normalized&&!p.isInterleavedBufferAttribute&&
      p.array instanceof Float32Array&&m.matrixWorld.equals(identity)?p.array:null;
    if (ids) {
      for (let i = 0; i < ids.length; i += 3) add(m, ids[i], ids[i + 1], ids[i + 2]);
    } else for (let i = 0; i < attributes.position.count; i += 3) add(m, i, i + 1, i + 2);
  });
  for (const [x, z, r, y] of localTrees) trunks.push({ x, y: y ?? ground(x, z), z, r });
  const tags = new Uint32Array(filled / STRIDE);
  let query = 0;
  const cosSlope = 0.685;
  // Reuse a small patch of sampled relief as each foot moves, avoiding a
  // scene raycast for every point along the sole and the camera boom.
  const heights = new Map();
  function remoteSample(i, j) {
    const key = i * 65536 + j;
    let v = heights.get(key);
    if (v === undefined) {
      v = ground(i * 0.25, j * 0.25);
      if (heights.size > 16384) heights.clear();
      heights.set(key, v);
    }
    return v;
  }
  function remoteFloor(x, z) {
    const terrace=fieldFloor(x,z);
    if(terrace!==null)return terrace;
    const i = Math.floor(x * 4),
      j = Math.floor(z * 4),
      u = x * 4 - i,
      v = z * 4 - j;
    return (
      (1 - v) * ((1 - u) * remoteSample(i, j) + u * remoteSample(i + 1, j)) +
      v * ((1 - u) * remoteSample(i, j + 1) + u * remoteSample(i + 1, j + 1))
    );
  }
  function forbidden(x, z) {
    return (
      !Number.isFinite(x + z) || Math.abs(x) > 3800 || Math.abs(z) > 3800 || isBlocked(x, z) || isBrook(x, z)
    );
  }
  function floorAt(x, z, feet, step = stepHeight, drop = 0.476, verticalPick = false) {
    if (!verticalPick && forbidden(x, z)) return -Infinity;
    if (!nearby(x, z)) {
      const y = remoteFloor(x, z);
      return Number.isFinite(y) && y <= feet + step && y >= feet - drop ? y : -Infinity;
    }
    const bucket = grid[cellKey(x, z)];
    if (!bucket) return -Infinity;
    let support = -Infinity;
    const high = feet + step,
      low = feet - drop;
    for (let k = 0; k < bucket.length; k++) {
      const t = bucket[k];
      if (
        data[t + 15] < cosSlope ||
        x < data[t + 9] ||
        x > data[t + 10] ||
        z < data[t + 11] ||
        z > data[t + 12] ||
        data[t + 13] > high ||
        data[t + 14] < low ||
        data[t + 14] <= support
      )
        continue;
      const ax = data[t],
        az = data[t + 2],
        u = x - ax,
        v = z - az,
        bx = data[t + 3] - ax,
        bz = data[t + 5] - az,
        cx = data[t + 6] - ax,
        cz = data[t + 8] - az,
        inv = 1 / (bx * cz - bz * cx),
        w = (u * cz - v * cx) * inv,
        q = (v * bx - u * bz) * inv;
      if (w < -0.00001 || q < -0.00001 || w + q > 1.00001) continue;
      const y = data[t + 1] * (1 - w - q) + data[t + 4] * w + data[t + 7] * q;
      if (y > support && y <= high && y >= low) support = y;
    }
    return support;
  }
  // Projects a swept upright capsule onto a vertical obstacle. Clip each edge to
  // the height of the visitor first, so the underside of an arch can be crossed.
  const px = [0, 0, 0, 0, 0, 0],
    pz = [0, 0, 0, 0, 0, 0];
  let X, Z;
  function blockTriangle(t, low, high) {
    if (
      X < data[t + 9] - radius ||
      X > data[t + 10] + radius ||
      Z < data[t + 11] - radius ||
      Z > data[t + 12] + radius ||
      data[t + 13] >= high ||
      data[t + 14] <= low ||
      data[t + 15] >= cosSlope
    )
      return;
    let length = 0;
    for (let j = 0; j < 9; j += 3) {
      const u = t + j,
        v = t + ((j + 3) % 9),
        y = data[u + 1],
        dy = data[v + 1] - y;
      if (y >= low && y <= high) {
        px[length] = data[u];
        pz[length++] = data[u + 2];
      }
      if (!dy) continue;
      const from = dy > 0 ? low : high,
        to = dy > 0 ? high : low;
      for (let k = 0; k < 2; k++) {
        const w = ((k ? to : from) - y) / dy;
        if (w <= 0 || w >= 1) continue;
        px[length] = data[u] + w * (data[v] - data[u]);
        pz[length++] = data[u + 2] + w * (data[v + 2] - data[u + 2]);
      }
    }
    // The rounded caps clear the corner of the next tread while the
    // shins and the full torso still collide with railings.
    const edge = Math.max(0, radius - (data[t + 14] - low), radius - (high - data[t + 13]));
    const r2 = radius * radius - edge * edge;
    let min = r2,
      nx = 0,
      nz = 0;
    for (let j = 0, k = length - 1; j < length; k = j++) {
      const ux = px[k] - px[j],
        uz = pz[k] - pz[j],
        x = X - px[j],
        z = Z - pz[j];
      const l = ux * ux + uz * uz,
        w = l ? Math.max(0, Math.min(1, (x * ux + z * uz) / l)) : 0;
      const dx = x - w * ux,
        dz = z - w * uz,
        d2 = dx * dx + dz * dz;
      if (d2 < min) {
        nx = dx;
        nz = dz;
        min = d2;
      }
    }
    if (min >= r2 || min < 1e-15) return;
    const amount = (Math.sqrt(r2) + 0.0001) / Math.sqrt(min) - 1;
    X += amount * nx;
    Z += amount * nz;
  }
  function solve(x, z, feet) {
    X = x;
    Z = z;
    if (!nearby(x, z)) return;
    const low = feet + stepHeight,
      high = feet + height - 0.008;
    for (let i = 0; i < 3; i++) {
      const ox = X,
        oz = Z;
      query++;
      for (let u = Math.floor(ox - radius); u <= ox + radius; u++)
        for (let v = Math.floor(oz - radius); v <= oz + radius; v++) {
          const bucket = grid[cellKey(u, v)];
          if (!bucket) continue;
          for (let k = 0; k < bucket.length; k++) {
            const t = bucket[k],
              idx = t / STRIDE;
            if (tags[idx] === query) continue;
            tags[idx] = query;
            blockTriangle(t, low, high);
          }
        }
      for (const trunk of trunks) {
        if (trunk.y > high || trunk.y + 4 < low) continue;
        const dx = X - trunk.x,
          dz = Z - trunk.z,
          r = radius + trunk.r,
          d2 = dx * dx + dz * dz;
        if (d2 > 0 && d2 < r * r) {
          const amount = r / Math.sqrt(d2) - 1;
          X += amount * dx;
          Z += amount * dz;
        }
      }
      if (Math.abs(X - ox) + Math.abs(Z - oz) < 0.0001) break;
    }
  }
  // Substeps stay well inside one radius. Do not teleport onto upper floors or
  // through unsupported drops when a step straddles two elevation levels.
  function move(p, dx, dz) {
    const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.038));
    dx /= count;
    dz /= count;
    for (let k = 0; k < count; k++) {
      const floor = floorAt(p.x, p.z, p.y);
      const feet = Number.isFinite(floor) ? floor : p.y;
      solve(p.x + dx, p.z + dz, feet);
      let y = floorAt(X, Z, feet);
      if (!Number.isFinite(y)) {
        if (dx !== 0 && dz !== 0) {
          const sx = X,
            sz = Z;
          y = floorAt(sx, p.z, feet);
          if (Number.isFinite(y)) Z = p.z;
          else {
            y = floorAt(p.x, sz, feet);
            X = p.x;
          }
        }
        if (!Number.isFinite(y)) break;
      }
      p.set(X, y, Z);
    }
    return p;
  }
  // Continuous view ray. The caller also traces two near-plane offsets.
  const ray = new T.Ray(),
    hit = new T.Vector3();
  function clearance(origin, dir, far, rideCamera = false) {
    let result = far;
    ray.set(origin, dir);
    query++;
    const endX = origin.x + dir.x * far,
      endZ = origin.z + dir.z * far,
      endY = origin.y + dir.y * far;
    const left = Math.floor(Math.min(origin.x, endX)),
      right = Math.floor(Math.max(origin.x, endX));
    const back = Math.floor(Math.min(origin.z, endZ)),
      front = Math.floor(Math.max(origin.z, endZ));
    const low = Math.min(origin.y, endY),
      high = Math.max(origin.y, endY);
    if (!nearby(origin.x, origin.z) || !nearby(endX, endZ)) {
      const n = Math.max(1, Math.ceil(far / 0.36));
      for (let i = 1; i <= n; i++) {
        const t = (far * i) / n,
          x = origin.x + dir.x * t,
          z = origin.z + dir.z * t;
        if (!nearby(x, z) && remoteFloor(x, z) + 0.13 >= origin.y + dir.y * t) {
          result = Math.max(0.06, t - far / n);
          break;
        }
      }
    }
    // A long diagonal chase-camera ray only crosses a narrow strip of its
    // bounding rectangle. Clip each X column conservatively, including the
    // boom's clearance margin on both sides. Keep the exact triangle test,
    // the original range, and the full rectangle for all other callers.
    const aboveOrBelow = rideCamera && (low > gridHigh || high < gridLow);
    const clip = rideCamera && right - left > 1 && front - back > 1 &&
      nearby(origin.x, origin.z) && nearby(endX, endZ);
    const inverseX = clip ? 1 / dir.x : 0;
    const pad = 0.21;
    const xEnd = aboveOrBelow ? -Infinity : Math.min(limit.right, right);
    for (let x = Math.max(limit.left, left); x <= xEnd; x++) {
      let zFirst = Math.max(limit.back, back), zLast = Math.min(limit.front, front);
      let yMin = low, yMax = high;
      if (clip) {
        const t0 = (x - pad - origin.x) * inverseX, t1 = (x + 1 + pad - origin.x) * inverseX;
        const start = Math.max(0, Math.min(t0,t1)), end = Math.min(far, Math.max(t0,t1));
        const z0 = origin.z + dir.z * start, z1 = origin.z + dir.z * end;
        const y0 = origin.y + dir.y * start, y1 = origin.y + dir.y * end;
        zFirst = Math.max(zFirst, Math.floor(Math.min(z0,z1) - pad));
        zLast = Math.min(zLast, Math.floor(Math.max(z0,z1) + pad));
        yMin = Math.max(low, Math.min(y0,y1) - pad);
        yMax = Math.min(high, Math.max(y0,y1) + pad);
      }
      for (let z = zFirst; z <= zLast; z++) {
        const bucket = grid[cellKey(x, z)];
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const t = bucket[i],
            idx = t / STRIDE;
          if (tags[idx] === query || data[t + 14] < yMin || data[t + 13] > yMax) continue;
          tags[idx] = query;
          a.fromArray(data, t);
          b.fromArray(data, t + 3);
          c.fromArray(data, t + 6);
          if (ray.intersectTriangle(a, b, c, false, hit)) result = Math.min(result, hit.distanceTo(origin));
        }
      }
    }
    const h = dir.x * dir.x + dir.z * dir.z;
    for (const tree of trunks) {
      const x = origin.x - tree.x,
        z = origin.z - tree.z,
        b = x * dir.x + z * dir.z,
        k = b * b - h * (x * x + z * z - tree.r * tree.r);
      if (k < 0 || h < 0.0001) continue;
      const d = (-b - Math.sqrt(k)) / h,
        y = origin.y + dir.y * d;
      if (d >= 0 && d < result && y > tree.y && y < tree.y + 4) result = d;
    }
    return result;
  }
  const up = new T.Vector3(0, 1, 0),
    foot = new T.Vector3();
  function landing(x, z, hint) {
    if (forbidden(x, z)) return null;
    if (!nearby(x, z)) {
      const y = remoteFloor(x, z);
      if (!Number.isFinite(y)) return null;
      return new T.Vector3(x, Number.isFinite(hint) && Math.abs(hint - y) < 0.18 ? hint : y, z);
    }
    // A map pick comes from above. In particular a bridge deck must win
    // over the creek bed below. Preserve explicit gallery/landing heights.
    let y = Number.isFinite(hint) ? floorAt(x, z, hint, 0.42, 0.66) : -Infinity;
    if (!Number.isFinite(y)) y = floorAt(x, z, 0, 14, 16);
    if (!Number.isFinite(y)) return null;
    solve(x, z, y);
    if (Math.hypot(X - x, Z - z) > 0.29 || forbidden(X, Z)) return null;
    const support = floorAt(X, Z, y);
    if (!Number.isFinite(support)) return null;
    if (clearance(foot.set(X, support + 0.09, Z), up, height - 0.09) < height - 0.1) return null;
    return new T.Vector3(X, support, Z);
  }
  function nearest(x, z, hint) {
    if (!Number.isFinite(x + z)) return null;
    x = T.MathUtils.clamp(x, -3800, 3800);
    z = T.MathUtils.clamp(z, -3800, 3800);
    let p = landing(x, z, hint);
    if (p) return p;
    for (let r = 0.29; r <= 5400; r += r < 4 ? 0.29 : r < 24 ? 0.8 : r * 0.18) {
      const n = Math.min(56, Math.ceil(12 + r * 4));
      for (let i = 0; i < n; i++) {
        const a = (i * Math.PI * 2) / n;
        p = landing(x + Math.cos(a) * r, z + Math.sin(a) * r, r < 2 ? hint : undefined);
        if (p) return p;
      }
    }
    return null;
  }
  function supportAt(x, z) {
    if (!Number.isFinite(x + z)) return NaN;
    // Same longitudinal water-level profile as valley.js. isBrook excludes
    // both bridge decks. A straight descent can stop in shallows but does
    // not turn the water into a path for normal walking.
    if (isBrook(x, z)) return waterHeight(x,z);
    if (nearby(x, z)) {
      const top = floorAt(x, z, 0, 14, 16, true);
      if (Number.isFinite(top)) return top;
    }
    return ground(x, z);
  }
  const dome = new T.Vector3(),
    domeRays = [
      [0, 0],
      [0.15, 0],
      [-0.15, 0],
      [0, 0.15],
      [0, -0.15],
    ];
  function ceiling(p, dy) {
    if (!nearby(p.x, p.z) || p.y > 12) return dy;
    for (const [dx, dz] of domeRays) {
      dome.set(p.x + dx, p.y + height - 0.08, p.z + dz);
      dy = Math.min(dy, Math.max(0, clearance(dome, up, dy + 0.08) - 0.08));
    }
    return dy;
  }
  function airWall(p, dx, dz) {
    solve(p.x + dx, p.z + dz, p.y - 0.135);
    if (Math.hypot(X - p.x, Z - p.z) <= Math.hypot(dx, dz) + 0.002) {
      p.x = X;
      p.z = Z;
    }
  }
  return {
    floorAt,
    move,
    clearance,
    groundLanding: landing,
    nearest,
    nearby,
    supportAt,
    forbidden,
    airWall,
    ceiling,
    isBlocked,
    isBrook,
    triangles: filled / STRIDE,
    trunks,
  };
}

// An explicit roof landing selects a separate support surface. Ground
// queries continue to honour building footprints and bridges independently.
export function withRoofSupport(groundWorld, roofAt) {
  const margin = 0.35;
  const ring = Array.from({ length: 8 }, (_, i) => [
    margin * Math.sin((i * Math.PI) / 4),
    margin * Math.cos((i * Math.PI) / 4),
  ]);
  const sample = (x, z) =>
    Number.isFinite(x + z) && Math.abs(x) <= 3800 && Math.abs(z) <= 3800 ? roofAt?.(x, z) : null;
  let roof = null,
    edgeStart = null;
  function surface(x, z, id = roof) {
    const h = sample(x, z);
    return h && h.id === id && Number.isFinite(h.y) ? h.y : -Infinity;
  }
  function stand(x, z, id, previous, travel = 0) {
    const y = surface(x, z, id);
    // The ridge cap may rise above either tile plane by up to 15 cm.
    if (!Number.isFinite(y) || Math.abs(y - previous) > 0.18 + 1.07 * travel) return -Infinity;
    for (const [dx, dz] of ring) {
      const adjacent = surface(x + dx, z + dz, id);
      if (Math.abs(adjacent - y) > margin * 1.07 + 0.18) {
        // A vertical dismount at an eave is exact. Allow movement back
        // toward the interior without letting it continue over the edge.
        if (
          !edgeStart ||
          id !== edgeStart.id ||
          Math.hypot(x - edgeStart.x, z - edgeStart.z) > 1.3 ||
          (x - edgeStart.x) * edgeStart.nx + (z - edgeStart.z) * edgeStart.nz < 0
        )
          return -Infinity;
      }
    }
    return y;
  }
  function landing(x, z, exact = false) {
    const hit = sample(x, z);
    if (!hit || hit.id == null || !Number.isFinite(hit.y)) return null;
    if (exact) return { x, z, y: hit.y, id: hit.id };
    // If the map pick is at the eaves, move inward on the same building.
    for (let k = 0; k <= 10; k++) {
      const radius = k * 0.115,
        n = k === 0 ? 1 : 16 + k;
      for (let j = 0; j < n; j++) {
        const a = (j * 2 * Math.PI) / n;
        const X = x + Math.sin(a) * radius,
          Z = z + Math.cos(a) * radius;
        const y = stand(X, Z, hit.id, hit.y, radius);
        if (Number.isFinite(y)) return { x: X, y, z: Z, id: hit.id };
      }
    }
    return null;
  }
  function floorAt(x, z, feet, step = stepHeight, drop = 0.476) {
    if (roof === null) return groundWorld.floorAt(x, z, feet, step, drop);
    const y = surface(x, z);
    return y <= feet + step && y >= feet - drop ? y : -Infinity;
  }
  function roofSpeedLimit(p, ux, uz, speed, brake) {
    if (roof === null || speed < 0.01) return speed;
    // v² = 2as. Probe far enough ahead to brake before reaching the
    // support margin, including one fixed tick of travel for discrete steps.
    const horizon = (speed * speed) / (2 * brake) + speed / 60 + 0.065;
    const n = Math.ceil(horizon / 0.19),
      stride = horizon / n;
    let prev = p.y;
    for (let i = 1; i <= n; i++) {
      let d = i * stride;
      const y = stand(p.x + ux * d, p.z + uz * d, roof, prev, stride);
      if (!Number.isFinite(y)) {
        let low = d - stride;
        for (let j = 0; j < 5; j++) {
          const mid = (low + d) * 0.5;
          if (Number.isFinite(stand(p.x + ux * mid, p.z + uz * mid, roof, prev, stride))) low = mid;
          else d = mid;
        }
        return Math.min(speed, Math.sqrt(2 * brake * Math.max(0, low - 0.045)));
      }
      prev = y;
    }
    return speed;
  }
  function move(p, dx, dz) {
    if (roof === null) return groundWorld.move(p, dx, dz);
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.038));
    dx /= n;
    dz /= n;
    for (let i = 0; i < n; i++) {
      const x = p.x + dx,
        z = p.z + dz;
      const y = stand(x, z, roof, p.y, Math.hypot(dx, dz));
      if (Number.isFinite(y)) {
        p.set(x, y, z);
        if (
          edgeStart &&
          ring.every(([dx, dz]) => Math.abs(surface(x + dx, z + dz) - y) <= margin * 1.07 + 0.18)
        )
          edgeStart = null;
        continue;
      }
      // A glancing collision can slide along the eaves, but may never
      // switch to a neighbouring roof just because it shares the height.
      const side = dx ? stand(x, p.z, roof, p.y, Math.abs(dx)) : -Infinity;
      if (Number.isFinite(side)) {
        p.set(x, side, p.z);
        continue;
      }
      const end = dz ? stand(p.x, z, roof, p.y, Math.abs(dz)) : -Infinity;
      if (!Number.isFinite(end)) break;
      p.set(p.x, end, z);
    }
    return p;
  }
  // Cache only the camera's broad-phase height samples. All foot positions,
  // boundary checks and resolved view contacts use the exact roof triangles.
  const cameraCache = new Map();
  function lensHeight(x, z) {
    const i = Math.round(x * 16),
      j = Math.round(z * 16),
      key = i * 131072 + j;
    let y = cameraCache.get(key);
    if (y === undefined) {
      y = sample(i / 16, j / 16)?.y ?? -Infinity;
      if (cameraCache.size >= 8192) cameraCache.clear();
      cameraCache.set(key, y);
    }
    return y;
  }
  function clearance(origin, dir, far, rideCamera = false) {
    const limit = coverDepth(origin,dir,groundWorld.clearance(origin, dir, far, rideCamera));
    if (roof === null) return limit;
    // Also guard against a higher neighbouring building. Refine each
    // possible contact so the boom does not jump between sample intervals.
    const n = Math.ceil(limit / 0.15),
      delta = limit / n;
    const hits = (t) => {
      const y = sample(origin.x + dir.x * t, origin.z + dir.z * t)?.y ?? -Infinity;
      return y + 0.14 >= origin.y + dir.y * t;
    };
    for (let i = 1; i <= n; i++) {
      let t = i * delta;
      if (lensHeight(origin.x + dir.x * t, origin.z + dir.z * t) + 0.235 < origin.y + dir.y * t || !hits(t))
        continue;
      let low = t - delta;
      for (let j = 0; j < 6; j++) {
        const mid = (low + t) * 0.5;
        if (hits(mid)) t = mid;
        else low = mid;
      }
      return low;
    }
    return limit;
  }
  // A crest can rise through the middle of an otherwise long free ray
  // within one frame. Ease the boom before it grazes the ridge, using a
  // continuous lower envelope instead of waiting for a binary hit.
  function roofFraming(origin, dir, far) {
    if (roof === null) return far;
    let limit = far;
    for (let t = 0.25; t < limit; t += 0.105) {
      const h = lensHeight(origin.x + dir.x * t, origin.z + dir.z * t);
      const gap = origin.y + dir.y * t - h;
      if (gap < 2.0) limit = Math.min(limit, t + Math.max(0, gap - 0.33) * 3.13);
    }
    return limit;
  }
  // Swept ballistic integration uses the same capsule and support geometry as
  // walking. Do not project a long fall onto the roof it started from.
  function jumpStep(p, v, dt) {
    const frames = Math.max(1, Math.ceil((dt * Math.max(Math.abs(v.y), Math.hypot(v.x, v.z))) / 0.045));
    const h = dt / frames;
    for (let i = 0; i < frames; i++) {
      const x = p.x,
        z = p.z,
        dx = v.x * h,
        dz = v.z * h;
      groundWorld.airWall(p, dx, dz);
      let tile = sample(p.x, p.z);
      // A building whose roof is below our soles does not block a leap.
      // Near the house the actual wall triangles also permit covered walks.
      if (
        !nearby(p.x, p.z) &&
        groundWorld.isBlocked(p.x, p.z) &&
        (!tile || tile.y > p.y + 0.05) &&
        !groundWorld.isBlocked(x, z)
      ) {
        p.x = x;
        p.z = z;
        tile = sample(x, z);
      }
      v.x = (p.x - x) / h;
      v.z = (p.z - z) / h;
      const rise = h * (v.y - 0.5 * 9.81 * h);
      v.y -= 9.81 * h;
      let next = p.y + rise;
      if (rise > 0) {
        const space = groundWorld.ceiling(p, rise + 0.02);
        if (space < rise) {
          v.y = 0;
          next = p.y + space;
        }
      }
      let support = groundWorld.isBrook(p.x, p.z)
        ? groundWorld.supportAt(p.x, p.z)
        : groundWorld.floorAt(p.x, p.z, p.y, 0.065, 2, true);
      // The tagged roof is the support surface. Skip decorative ridge
      // geometry that belongs to the same half metre of the roof.
      const onTile = tile && tile.y <= p.y + 0.065 && tile.y >= support - 0.23;
      if (onTile) support = tile.y;
      if (Number.isFinite(support) && next <= support && (v.y <= 0 || support > p.y + 0.001)) {
        p.y = support;
        const impact = Math.max(0, -v.y);
        v.y = 0;
        return { id: onTile ? tile.id : null, impact };
      }
      p.y = next;
    }
    return null;
  }
  function eaveAhead(p, x, z) {
    return roof !== null && !Number.isFinite(surface(p.x + x * 0.91, p.z + z * 0.91));
  }
  return {
    ...groundWorld,
    floorAt,
    groundFloorAt: groundWorld.floorAt,
    clearance,
    move,
    roofSpeedLimit,
    roofLanding: landing,
    roofFraming,
    jumpStep,
    eaveAhead,
    selectRoof(id, x, z, y) {
      roof = id ?? null;
      edgeStart = null;
      if (roof === null) return;
      let nx = 0,
        nz = 0;
      for (const [dx, dz] of ring) {
        if (Math.abs(surface(x + dx, z + dz) - y) > margin * 1.07 + 0.18) {
          nx -= dx;
          nz -= dz;
        }
      }
      if (Math.hypot(nx, nz) > 0.01) edgeStart = { id, x, z, nx, nz };
    },
    get onRoof() {
      return roof !== null;
    },
    get roofId() {
      return roof;
    },
  };
}

import {coverDepth,fieldFloor} from '../../arena/application/arena-field.js';
