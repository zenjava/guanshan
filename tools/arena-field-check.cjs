// Exercise the real movement and spawn calculations without a WebGL context.
// Only the rival mesh and terrain elevation are replaced in this check.
const assert = require('node:assert/strict');
const T = require('three');
const script = require('esbuild').buildSync({
  stdin: {
    contents: [
      "export {opponents} from './src/features/arena/application/arena-opponents.js';",
      "export {confineStep,atField,inCover,arenaSite} from './src/features/arena/application/arena-field.js';",
      "export {radius} from './src/features/player/application/walker-world.js';",
    ].join('\n'),
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
  external: ['three', '*/arena-actors.js'],
}).outputFiles[0].text;
const bundle = { exports: {} };
new Function('module', 'exports', 'require', script)(bundle, bundle.exports, (path) =>
  path.endsWith('arena-actors.js') ? { makeRival: () => ({ root: {}, pose() {} }) } : require(path),
);
const { opponents, confineStep, atField, inCover, arenaSite: site, radius } = bundle.exports;
const walker = { position: new T.Vector3() };
const red = opponents({
  scene: new T.Scene(),
  camera: new T.PerspectiveCamera(),
  terrain: { ground: () => 0 },
  walker,
});
let squads = 0, nearest = Infinity;
for (let x = -site.wide + 0.5; x < site.wide; x++) {
  for (let z = -site.deep + 0.5; z < site.deep; z++) {
    walker.position.set(site.x + x, 0, site.z + z);
    for (const n of [8, 12, 16]) {
      red.create(n, ++squads + 1);
      assert.equal(red.remaining, n);
      const occupied = new Set();
      for (const { p } of red.people) {
        assert(atField(p.x, p.z, -0.65) && !inCover(p.x, p.z, 0.68));
        nearest = Math.min(nearest, p.distanceTo(walker.position));
        occupied.add(p.x + '|' + p.z);
      }
      assert.equal(occupied.size, n);
    }
  }
}
assert(nearest >= 12);

let edges = 0;
for (const edge of ['x', 'z']) {
  const tangent = edge === 'x' ? 'z' : 'x';
  const extent = (edge === 'x' ? site.wide : site.deep) - radius;
  for (const sign of [-1, 1]) {
    for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
      for (const drift of [-4, 4]) {
        const p = new T.Vector3(site.x, 0, site.z);
        p[edge] += sign * (extent - 0.03);
        for (let i = 0; i < 3; i++) {
          const v = new T.Vector3(0, 3, 0);
          v[edge] = sign * 8;
          v[tangent] = drift;
          confineStep(p, v, dt, radius);
          p.addScaledVector(v, dt);
          assert(Math.abs(p[edge] - site[edge] - sign * extent) < 1e-8);
          assert.equal(v.y, 3);
          assert.equal(v[tangent], drift);
        }
        const inward = new T.Vector3();
        inward[edge] = sign * -4;
        confineStep(p, inward, dt, radius);
        assert.equal(inward[edge], -4 * sign);
        edges++;
      }
    }
  }
}
console.log({ squads, nearest, edges });
