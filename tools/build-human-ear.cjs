const fs = require('node:fs');
const { createHash } = require('node:crypto');
const { gzipSync } = require('node:zlib');
const { join } = require('node:path');
const { auricle } = require('../assets/human-sources.json');
// Supply the CC0 MakeHuman hm08 mesh from the source listed in the credits.
// OBJ indices are 1-based and specific to this release.
if (!process.argv[2]) throw Error('Usage: node tools/build-human-ear.cjs path/to/base.obj [output.gz]');
const raw = fs.readFileSync(process.argv[2]);
if (createHash('sha256').update(raw).digest('hex') !== auricle.sha256)
  throw Error('MakeHuman hm08 source SHA-256 mismatch');
const lines = raw.toString('utf8').split(/\r?\n/);
const sourcePoints = [
  null,
  ...lines.filter(s => s.startsWith('v ')).map(l => l.trim().split(' ').slice(1, 4).map(Number)),
];
let body = false,
  polys = [];
for (let l of lines) {
  if (l.startsWith('g ')) body = l === 'g body';
  if (!body || !l.startsWith('f ')) continue;
  polys.push(
    l
      .slice(2)
      .trim()
      .split(/\s+/)
      .map(s => Number(s.split('/')[0]))
  );
}
const filterNear = set => polys.filter(f => f.some(i => set.has(i)));
const all = set => polys.filter(f => f.every(i => set.has(i)));
function edgeMap(faces) {
  let map = new Map();
  for (let [k, p] of faces.entries())
    p.forEach((a, j) => {
      let b = p[(j + 1) % p.length],
        key = a > b ? b + ':' + a : a + ':' + b;
      if (!map.has(key)) map.set(key, { a, b, k: [] });
      map.get(key).k.push(k);
    });
  return map;
}
function border(faces) {
  return [...edgeMap(faces).values()].filter(e => e.k.length === 1);
}
function components(faces) {
  let groups = [];
  const edges = edgeMap(faces),
    neighbors = faces.map(() => []);
  for (let { k } of edges.values())
    if (k.length === 2) {
      neighbors[k[0]].push(k[1]);
      neighbors[k[1]].push(k[0]);
    }
  let free = new Set(faces.keys());
  while (free.size > 0) {
    let r = [free.keys().next().value];
    free.delete(r[0]);
    for (let i = 0; i < r.length; i++)
      for (let j of neighbors[r[i]])
        if (free.has(j)) {
          r.push(j);
          free.delete(j);
        }
    groups.push(r.map(i => faces[i]));
  }
  return groups.sort((a, b) => b.length - a.length);
}
const pinna = components(all(new Set(sourcePoints.map((v, i) => i).filter(i => i >= 12012 && i < 12345))))[0];
const q = filterNear(new Set(pinna.flat())),
  seam = border(q),
  order = [seam[0].a];
while (order.length < seam.length) {
  let x = seam.find(o => o.a === order.at(-1));
  if (!x) throw Error('nonmanifold');
  order.push(x.b);
}
if (q.length !== 324 || order.length !== 24) throw Error('wrong source');
const indices = [...new Set(q.flat())],
  edgeSet = new Set(order),
  rootSet = new Set(border(pinna).map(v => v.a));
const sub = (a, b) => a.map((v, i) => v - b[i]),
  scale = (a, b) => a.map(v => v * b),
  add = (a, b) => a.map((v, i) => v + b[i]),
  mix = (a, b, v) => add(scale(a, 1 - v), scale(b, v));
const mean = vs => scale(vs.reduce(add), 1 / vs.length);
const vec = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => scale(a, 1 / (Math.hypot(...a) || 1)),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  clamp = x => Math.min(1, Math.max(0, x));
// Catmull-Clark subdivision carries the temple and root weights through
// both resolutions. The sculpt and occlusion pass use millimetres.
function bake(steps) {
  let points = indices.map(i => {
    let [x, y, z] = sourcePoints[i],
      r = edgeSet.has(i) ? 1 : 0,
      x0 = 100 * (x - 0.7),
      y0 = 100 * (y - 7.09),
      z0 = 100 * (z - 0.51);
    return [x0, y0, z0, r, rootSet.has(i) ? 1 : 0];
  });
  let faces = q.map(f => f.map(i => indices.indexOf(i)));
  function step() {
    let base = points,
      center = faces.map(f => mean(f.map(i => base[i]))),
      edge = edgeMap(faces);
    let neighbours = base.map(() => ({ p: [], f: [], b: [] })),
      nextVertex = points.length + center.length;
    const edgeKey = (a, b) => (a < b ? a + ':' + b : b + ':' + a);
    let edges = Array.from(edge.values()).map(e => {
      let { a, b, k } = e;
      neighbours[a].p.push(b);
      neighbours[b].p.push(a);
      if (k.length === 1) {
        neighbours[a].b.push(b);
        neighbours[b].b.push(a);
      }
      e.id = nextVertex++;
      return mean([base[a], base[b], ...(k.length === 1 ? [] : k.map(i => center[i]))]);
    });
    faces.forEach((f, i) => {
      for (let v of f) neighbours[v].f.push(i);
    });
    let smooth = base.map((v, i) => {
      let { p, f, b } = neighbours[i],
        n = p.length;
      if (b.length) return mix(v, mean(b.map(k => base[k])), 0.25);
      let F = mean(f.map(k => center[k])),
        avg = mean(p.map(k => base[k]));
      return scale(add(add(F, avg), scale(v, n - 2)), 1 / n);
    });
    let groups = [];
    faces.forEach((f, i) =>
      f.forEach((v, j) =>
        groups.push([
          v,
          edge.get(edgeKey(v, f[(j + 1) % f.length])).id,
          base.length + i,
          edge.get(edgeKey(v, f[(j + f.length - 1) % f.length])).id,
        ])
      )
    );
    points = [...smooth, ...center, ...edges];
    faces = groups;
  }

  for (let k = 0; k < steps; k++) step();
  let tris = faces.flatMap(([a, b, c, d]) => [a, b, c, a, c, d]);
  function surfaceNormals() {
    const vertices = points.map(p => p.slice(0, 3));
    const normals = vertices.map(() => [0, 0, 0]);
    for (let j = 0; j < tris.length; j += 3) {
      let [a, b, c] = tris.slice(j, j + 3).map(k => vertices[k]),
        n = unit(vec(sub(b, a), sub(c, a)));
      for (let k = j; k < j + 3; k++) normals[tris[k]] = add(normals[tris[k]], n);
    }
    normals.forEach((n, i) => (normals[i] = unit(n)));
    return { vertices, normals };
  }
  require('./ear-folds.cjs')(points, surfaceNormals().normals);
  const { vertices, normals } = surfaceNormals();
  // Rasterize an orthographic depth buffer from a Fibonacci sphere. Integrate
  // blocked directions over each vertex's outward hemisphere with cosine weights.
  function occlusion(n = 172) {
    const N = 360,
      S = (N - 4) / 68,
      offset = N * 0.5;
    let count = vertices.length,
      total = new Float64Array(count),
      weight = new Float64Array(count);
    let buf = new Float32Array(N * N),
      x = new Float32Array(count),
      y = new Float32Array(count),
      z = new Float32Array(count);
    for (let k = 0; k < n; k++) {
      let a = k * 2.399963229728653,
        h = ((k + 0.5) * 2) / n - 1,
        r = Math.sqrt(1 - h * h);
      const dir = [r * Math.cos(a), h, r * Math.sin(a)],
        right = unit(vec([0, 1, 0], dir)),
        up = vec(dir, right);
      buf.fill(-99);
      for (let i = 0; i < count; i++) {
        let p = vertices[i];
        x[i] = offset + S * dot(p, right);
        y[i] = offset + S * dot(p, up);
        z[i] = dot(p, dir);
      }
      for (let j = 0; j < tris.length; j += 3) {
        const a = tris[j],
          b = tris[j + 1],
          c = tris[j + 2];
        let ax = x[a],
          ay = y[a],
          bx = x[b],
          by = y[b],
          cx = x[c],
          cy = y[c];
        let dx = bx - ax,
          dy = by - ay,
          sx = cx - ax,
          sy = cy - ay;
        let den = dx * sy - sx * dy;
        if (Math.abs(den) < 0.000001) continue;
        const m = 1 / den;
        let y0 = Math.ceil(Math.min(ay, by, cy)),
          y1 = Math.floor(Math.max(ay, by, cy)),
          x0 = Math.ceil(Math.min(ax, bx, cx)),
          x1 = Math.floor(Math.max(ax, bx, cx));
        for (let py = y0; py <= y1; py++)
          for (let px = x0; px <= x1; px++) {
            const X = px - ax,
              Y = py - ay,
              u = (X * sy - Y * sx) * m,
              v = (dx * Y - dy * X) * m;
            if (u < 0 || v < 0 || u + v > 1) continue;
            let depth = z[a] + u * (z[b] - z[a]) + v * (z[c] - z[a]),
              i = py * N + px;
            if (depth > buf[i]) buf[i] = depth;
          }
      }
      for (let i = 0; i < count; i++) {
        const w = dot(dir, normals[i]);
        if (w <= 0.025) continue;
        const d = buf[Math.round(y[i]) * N + Math.round(x[i])] - z[i];
        total[i] += (d > 0.16 / Math.max(0.2, w) ? 1 : 0) * w;
        weight[i] += w;
      }
    }
    return [...total].map((v, i) => v / weight[i]);
  }
  let ao = occlusion();
  let links = vertices.map(() => []);
  for (let { a, b } of edgeMap(faces).values()) {
    links[a].push(b);
    links[b].push(a);
  }
  for (let k = 0; k < 3; k++)
    ao = ao.map((v, i) => 0.42 * v + (0.58 * links[i].reduce((s, j) => s + ao[j], 0)) / links[i].length);
  const data = Buffer.alloc(points.length * 9);
  points.forEach(([x, y, z, seam, root], i) => {
    for (let j = 0; j < 3; j++) data.writeInt16LE(Math.round([x, y, z][j] * 960), i * 9 + j * 2);
    data.writeUInt8(Math.round(clamp(seam) * 255), i * 9 + 6);
    data.writeUInt8(Math.round(clamp(root) * 255), i * 9 + 7);
    data.writeUInt8(Math.round(clamp(ao[i]) * 255), i * 9 + 8);
  });

  // Store the oriented root loop too, so the runtime doesn't have to walk
  // tens of thousands of triangle edges to construct the medial return.
  const ring = new Map(border(faces).map(({ a, b }) => [a, b]));
  const loop = [ring.keys().next().value];
  while (loop.length < ring.size) loop.push(ring.get(loop.at(-1)));
  if (new Set(loop).size !== 24 * 2 ** steps || ring.get(loop.at(-1)) !== loop[0])
    throw Error('Ear attachment is not a single closed ring');
  const header = Buffer.alloc(8);
  header.writeUInt16LE(points.length, 0);
  header.writeUInt16LE(loop.length, 2);
  header.writeUInt32LE(faces.length, 4);
  const ringBytes = Buffer.alloc(loop.length * 2);
  loop.forEach((index, i) => ringBytes.writeUInt16LE(index, 2 * i));
  // Delta code each of the four corners independently and separate the
  // byte planes so gzip can exploit the regular subdivision topology.
  const count = faces.length,
    corners = Buffer.alloc(count * 8);
  for (let corner = 0; corner < 4; corner++) {
    let previous = 0;
    for (let i = 0; i < count; i++) {
      const next = faces[i][corner],
        delta = next - previous,
        offset = 2 * corner * count + i;
      corners[offset] = delta;
      corners[offset + count] = delta >> 8;
      previous = next;
    }
  }
  return Buffer.concat([header, ringBytes, corners, data]);
}
const bytes = gzipSync(Buffer.concat([bake(1), bake(3)]), { level: 9 });
const out = process.argv[3] || join(__dirname, '..', auricle.path);
fs.writeFileSync(out, bytes);
console.log('Ear mesh ·', bytes.length, 'bytes');
