const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const { Vector3, PerspectiveCamera, Scene, Raycaster } = require('three');
const pack = require('../tools/human-pack.cjs');

const bundle = buildSync({
  stdin: {
    contents: `
      export { opponents } from './src/features/arena/application/arena-opponents.js';
      export { createHitQuery } from './src/features/arena/rendering/arena-contact.js';
      export { arenaSite } from './src/features/arena/application/arena-field.js';
      export { loadHumanAssets } from './src/features/characters/rendering/human/resources.js';
    `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'node',
  external: ['three'],
  format: 'cjs',
  write: false,
}).outputFiles[0].text;
const fixture = { exports: {} };
new Function('module', 'exports', 'require', bundle)(fixture, fixture.exports, require);
const { opponents, arenaSite, loadHumanAssets, createHitQuery } = fixture.exports;
const V = (...a) => new Vector3(...a);

async function main() {
  const scene = new Scene(),
    camera = new PerspectiveCamera(62, 1.7, 0.05, 280);
  const walker = { position: V(arenaSite.x, 0, arenaSite.z + 4), velocity: V() };
  const hits = [];
  const red = opponents({
    scene,
    camera,
    walker,
    terrain: { ground: () => 0 },
    onHit: (a, damage) => hits.push([a.id, damage]),
  });
  const step = (frames = 1) => {
    for (let i = 0; i < frames; i++) red.update(1 / 60, false);
    scene.updateMatrixWorld(true);
  };
  camera.position.copy(walker.position).add(V(0, 1.49, 0));
  red.create(8);
  step();
  const [first, second, third] = red.people;
  assert.equal(red.remaining, 8);
  assert.deepEqual(red.rivals, []);
  assert.deepEqual(
    red.people.map(a => a.model.uniform),
    [1, 2, 1, 2, 1, 2, 1, 2]
  );
  assert.equal(first.model.root.getObjectByName('训练步枪').visible, true);
  assert.equal(second.model.root.getObjectByName('长镜训练枪').visible, true);
  global.createImageBitmap = async blob => ({ size: blob.size });
  assert.ok(await loadHumanAssets(pack().body));
  step(26);
  assert.deepEqual(
    red.rivals.map(a => [a.target, a.joints, a.weapon]),
    [
      ['red-0', 71, 'rifle'],
      ['red-1', 71, 'sniper'],
    ]
  );
  const root = first.model.root;
  const person = root.getObjectByName('数字人 · 林地突击手');
  assert.ok(person);
  const hips = person.getObjectByName('骨盆');
  const knee = person.getObjectByName('左膝');
  const before = knee.getWorldPosition(V());
  const relaxed = first.model.muzzle();
  first.tracking = 1;
  first.speed = 1.37;
  first.fire = 0;
  step(4);
  const firing = first.model.muzzle();
  assert.ok(before.distanceTo(knee.getWorldPosition(V())) > 0.025);
  assert.ok(firing.y > relaxed.y + 0.11);
  assert.ok(red.rivals.every(a => a.gripError < 0.00002));
  assert.equal(root.getObjectByName('队员动作').visible, false);
  const chest = first.p.clone().add(V(0, 1.24, 0));
  const direction = V(0, 0, -1);
  const origin = chest.clone().add(V(0, 0, 1.4));
  const ray = new Raycaster(origin, direction, 0, 2);
  const contacts = createHitQuery(ray)(root);
  assert.ok(contacts.length > 0 && contacts.every(hit => hit.object.isMesh && !hit.object.isSkinnedMesh));
  const query = { origin, direction, distance: 2, kind: 'rifle' };
  const impact = red.trace(query);
  assert.equal(impact.id, first.id);
  assert.ok(impact.distance < 1.29);
  assert.equal(red.hit({ ...impact, kind: 'rifle' }).hp, 52);
  first.speed = 0;
  first.low = 1;
  step(6);
  assert.ok(hips.position.y < 0.71);
  assert.ok(red.rivals.every(a => a.gripError < 0.00002));
  // A third rival coming through the scope gets the same complete rig; no
  // stale emitter, duplicate collision surface or detached slot may survive.
  third.p.copy(first.p).add(V(0, 0, 3));
  step();
  assert.equal(third.model.root.getObjectByName(person.name), person);
  assert.equal(root.getObjectByName('队员动作').visible, true);
  assert.ok(!root.getObjectByName(person.name));
  camera.position.z += 45;
  step();
  assert.equal(red.rivals.length, 0);
  camera.fov = 13;
  step();
  assert.equal(red.rivals.length, 2);
  assert.equal(red.remaining, 8);
  assert.equal(red.hit({ id: third.id, kind: 'sniper' }).hp, 0);
  assert.equal(red.hit({ id: third.id, kind: 'rifle' }).hit, false);
  assert.equal(red.remaining, 7);
  assert.deepEqual(hits, [
    [first.id, 48],
    [third.id, 110],
  ]);
  step(22);
  assert.ok(red.rivals.every(a => a.target !== third.id));
  assert.ok(third.model.root.getObjectByName('队员动作').visible);
  red.clear();
  assert.equal(person.parent, null);
  assert.equal(red.remaining, 0);
  assert.deepEqual(red.rivals, []);
  console.log('红队两套服装、步态、抬枪双握点、实模命中、开镜复用、倒地和清场通过');
}
main().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
