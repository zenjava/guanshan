// A site has exactly one world transform. Broad phase, narrow phase and all
// rendering levels use this transform, even when a tree is behind the camera.
export function seedStream(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

const tau = 2 * Math.PI;
const cell = 12, patch = 72;
const address = (i, j) => i + 8192 * j;
const clamp = v => Math.max(0, Math.min(1, v));
const main = {}, blue = { blue:true };

// Signed distance from a candidate to the *edge*, not to the centre.
// The inside of a bend gets a longer sight line, and at a merge the two
// corridors are tested independently (their groomed widths need not match).
function clearOfRuns(route) {
  const near = {}, other = {};
  function margin(p) {
    const s = p.s;
    if (s > 4200 && s < 4360 && Math.abs(p.d) < 92) return -Infinity;
    if (s > 1590 && s < 2070 && p.lane === 'black') return -Infinity;
    const edge = Math.abs(p.d) - p.width * .5;
    const inside = p.curvature * p.d > 0;
    const bend = (inside ? 11 : 3) * clamp(Math.abs(p.curvature) * 40);
    const merge = Math.min(Math.abs(s - 1530), Math.abs(s - 2130),
      Math.abs(s - 2895), Math.abs(s - 3870));
    const room = Math.max(13 * clamp(1 - merge / 89), 15 * clamp(1 - s / 54),
      14 * clamp((s - 4550) / 90));
    return edge - Math.max(4 + bend, room);
  }
  return (x, z, radius) => {
    if (route.nearest) route.nearest(x, z, near);
    else route.sample(x, z, main, near);
    if (margin(near) < radius) return null;
    if (near.s > 2780 && near.s < 3990) {
      route.sample(x, z, near.lane === 'blue' ? main : blue, other);
      if (margin(other) < radius) return null;
    }
    return near;
  };
}

export function plantMountain(route, lift, trees, stones) {
  const grid = new Map(), patches = new Map(), clear = clearOfRuns(route);
  const line = {}, random = seedStream(481937);
  const range = (a, b) => a + (b - a) * random();
  let reach = 0;
  function add(kind, model, x, z, width, height, angle, shade) {
    const tree = kind === 'tree';
    const extent = width * model.extent;
    if (lift?.reserved(x, z, extent)) return;
    const p = clear(x, z, tree ? Math.max(0, extent - 3) : extent);
    if (!p) return;
    const edge = Math.abs(p.d) - .5 * p.width;
    // Do not seed groves over the glacier when curves fold a distant ribbon
    // of trees back towards the mountain. The timberline is deliberately ragged.
    if (tree && (p.s < 2310 || edge > 252)) return;
    const i = Math.floor(x / cell), j = Math.floor(z / cell);
    // Adjacent crowns can interlock above the ground. The root systems still
    // need room, especially on the downhill side of a mature spruce.
    const gap = tree ? width * .745 : extent * .67;
    for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) {
      const list = grid.get(address(u, v));
      if (!list) continue;
      for (const site of list) {
        const dx = x - site.x, dz = z - site.z;
        if (dx * dx + dz * dz < (gap + site.gap) ** 2) return;
      }
    }
    const y = p.y;
    // Keep the leader at its true height. The first section of every stem
    // extends below the snow to absorb the coarser outer terrain tessellation.
    if (tree && y > 588 + 21 * Math.sin(.054 * x + .02 * z)) return;
    const radius = tree ? model.trunk * width : extent;
    reach = Math.max(reach, radius);
    const site = { kind, model, x, y, z, width, height, c:Math.cos(angle), s:Math.sin(angle),
      gap, radius, shade, edge };
    const key = address(i, j);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(site);
    const tile = address(Math.floor(x / patch), Math.floor(z / patch));
    if (!patches.has(tile)) patches.set(tile, []);
    patches.get(tile).push(site);
    model.count++;
  }

  // Talus aprons and small broken-off slabs below the parent stone. Parallel
  // strata share the local strike, but individual blocks overturn on descent.
  function moraine(s, side, out, size, count) {
    route.at(s, 0, main, line);
    const d = side * (.5 * line.width + out);
    const x = line.x + d * Math.cos(line.yaw), z = line.z + d * Math.sin(line.yaw);
    const strike = .43 * Math.sin(x * .031 - z * .009) + range(-.2, .2);
    for (let k = 0; k < count; k++) {
      const r = k === 0 ? size : size * range(.17, .64);
      const u = k === 0 ? 0 : range(-1.28, 1.28) * size;
      const v = k === 0 ? 0 : range(-2.75, .83) * size;
      const model = stones[Math.floor(random() * stones.length)];
      add('rock', model, x + u, z + v, r, r * range(.58, 1.39),
        strike + (k ? range(-.91, .91) : 0), range(.76, 1.1));
    }
  }
  moraine(54, -1, 15, 5.3, 8);
  moraine(93, 1, 13, 3.9, 5);
  for (let s = 37; s < 4640; s += range(16, 38)) {
    const side = random() < .5 ? -1 : 1;
    const high = s < 2510;
    if (s > 1580 && s < 2070 && side > 0) continue;
    const outer = high && random() < .57;
    const r = outer ? range(2.4, 7.5) : range(1.1, high ? 4.3 : 2.4);
    moraine(s, side, outer ? range(23, 93) : range(6.3, 18), r, 3 + Math.floor(random() * 7));
  }

  // Jittered ribbons follow both runs. A low-frequency field makes meadows
  // break up the tree wall, with isolated saplings at their fringes. Heights
  // vary in families so sheltered stands do not look like random fence posts.
  function stand(plan, first, last, from, to, step) {
    for (let s = first; s < last; s += step / line.scale) {
      route.at(s, 0, plan, line);
      const a = Math.cos(line.yaw), b = Math.sin(line.yaw);
      for (const side of [-1, 1]) for (let offset = from; offset < to; offset += step) {
        const d = (.5 * line.width + offset + step * random()) * side;
        const along = range(-.51, .51) * step;
        const x = line.x + d * a + along * b, z = line.z + d * b - along * a;
        const patchiness = .38 * Math.sin(.037 * x + .024 * z) +
          .29 * Math.cos(.068 * x - .047 * z) + .33 * Math.sin(.014 * x - .035 * z);
        const belt = clamp((s - 2350 + 118 * patchiness) / 745);
        const valley = clamp((s - 3950) / 730);
        const density = (.22 + .76 * belt - .19 * valley + .32 * patchiness) *
          (offset < 14 ? .74 : 1);
        if (random() > density) continue;
        const seedling = random() < .18;
        const small = seedling || belt < range(.23, .69);
        const model = small ? trees[0] : trees[random() < .52 + .19 * patchiness ? 1 : 2];
        const height = (seedling ? range(1.75, 6.6) : range(3.3, 7.7) + belt * range(3.8, 13.8)) *
          (1 + .16 * patchiness);
        const width = height * model.spread * range(.74, 1.23);
        const angle = small && !seedling ? range(-.53, .5) : tau * random();
        add('tree', model, x, z, width, height, angle, range(.7, 1.17));
      }
    }
  }
  for (const [plan, start, end] of [[main, 2320, 4850], [blue, 2870, 3910]]) {
    stand(plan, start, end, 4, 52, 4.9);
    stand(plan, start, end, 52, 116, 5.85);
    stand(plan, start, end, 116, 242, 8.15);
  }
  // Light gaps on the fringe contain small family groups of saplings.
  // Collect parents first so new seedlings cannot seed another generation.
  const parents = [];
  for (const sites of patches.values()) for (const p of sites) {
    if (p.kind === 'tree' && p.height > 8 && p.edge < 128 && random() < .17) parents.push(p);
  }
  for (const p of parents) {
    const aspect = tau * random(), n = 1 + Math.floor(3*random());
    for (let i = 0; i < n; i++) {
      const a = aspect + .72 * i, d = p.width * range(1, 1.51) + .72;
      const h = range(1.35, 4.88);
      add('tree', trees[0], p.x + d*Math.cos(a), p.z + d*Math.sin(a),
        h*range(.19,.28), h, tau*random(), range(.66,1.03));
    }
  }

  // Contact queries walk only the cells intersected by this small swept box.
  // No projected route samples or render-state lookups on the physics path.
  function sweep(x0, z0, x1, z1, radius, y) {
    const pad = radius + reach;
    const i0 = Math.floor((Math.min(x0, x1) - pad) / cell);
    const i1 = Math.floor((Math.max(x0, x1) + pad) / cell);
    const j0 = Math.floor((Math.min(z0, z1) - pad) / cell);
    const j1 = Math.floor((Math.max(z0, z1) + pad) / cell);
    const dx = x1 - x0, dz = z1 - z0, length2 = dx * dx + dz * dz;
    let hit = null;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const list = grid.get(address(i, j));
      if (!list) continue;
      for (const site of list) {
        const x = x0 - site.x, z = z0 - site.z, r = radius + site.radius;
        const t = length2 ? clamp(-(x * dx + z * dz) / length2) : 0;
        if ((x + t * dx) ** 2 + (z + t * dz) ** 2 > r * r) continue;
        const h = (y - site.y) / site.height;
        if (h > site.model.top || y + 1.9 < site.y - site.height) continue;
        const contact = site.kind === 'tree'
          ? hitTree(x, z, dx, dz, r, length2)
          : hitStone(x, z, dx, dz, radius, site, h);
        if (contact && (!hit || contact.t < hit.t)) {
          hit = contact;
          hit.x = x0 + hit.t * dx;
          hit.z = z0 + hit.t * dz;
          hit.kind = site.kind;
        }
      }
    }
    return hit;
  }
  return { sweep, patch, patches, address, dispose() { grid.clear(); patches.clear(); } };
}

function enterCircle(x, z, dx, dz, r, length2) {
  const b = x * dx + z * dz, c = x * x + z * z - r * r;
  if (c <= 0) return b > 0 ? Infinity : 0;
  if (b >= 0 || length2 < 1e-12) return Infinity;
  const det = b * b - length2 * c;
  return det < 0 ? Infinity : c / (Math.sqrt(det) - b);
}

function hitTree(x, z, dx, dz, r, length2) {
  const t = enterCircle(x, z, dx, dz, r, length2);
  if (t > 1) return null;
  const u = x + t * dx, v = z + t * dz, len = Math.hypot(u, v);
  if (len < 1e-8) return { t, nx:1, nz:0 };
  return { t, nx:u / len, nz:v / len };
}

// In local space the Minkowski sum of a convex footprint and a ski/body
// radius consists of translated faces connected by circular arcs. AABB or
// supporting-line tests alone would snag the skier on the absent corners.
function hitStone(wx, wz, vx, vz, radius, site, height) {
  const { c, s, width, model } = site;
  const x = (c * wx - s * wz) / width, z = (s * wx + c * wz) / width;
  const dx = (c * vx - s * vz) / width, dz = (s * vx + c * vz) / width;
  const r = radius / width, length2 = dx * dx + dz * dz;
  let hull = model.sections[0];
  for (const layer of model.sections) if (height >= layer.y) hull = layer;
  let t = Infinity, nx = 0, nz = 0, deepest = -Infinity, ux = 0, uz = 0;
  for (const edge of hull.edges) {
    const u = x - edge.x, v = z - edge.z;
    const distance = edge.nx * u + edge.nz * v;
    const approach = edge.nx * dx + edge.nz * dz;
    if (distance > deepest) {
      deepest = distance;
      ux = edge.nx;
      uz = edge.nz;
    }
    if (distance >= 0 && (approach < 0 || (distance <= r && approach === 0))) {
      const f = distance <= r ? 0 : (r - distance) / approach;
      const along = edge.nx * (v + f * dz) - edge.nz * (u + f * dx);
      if (f < t && f <= 1 && along >= 0 && along <= edge.length) {
        t = f;
        nx = edge.nx;
        nz = edge.nz;
      }
    }
    const near = enterCircle(u, v, dx, dz, r, length2);
    if (near < t && near <= 1) {
      const a = u + near * dx, b = v + near * dz, len = Math.hypot(a, b);
      if (len > 1e-8) {
        t = near;
        nx = a / len;
        nz = b / len;
      }
    }
  }
  if (deepest <= 0) {
    if (ux * dx + uz * dz > 0) return null;
    t = 0;
    nx = ux;
    nz = uz;
  }
  return t > 1 ? null : { t, nx:c * nx + s * nz, nz:c * nz - s * nx };
}
