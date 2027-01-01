const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const { Vector3, Scene, PerspectiveCamera } = require('three');
const bundle = buildSync({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
    export { createVillagePeople, createMapPeople, nearestMaskedTarget } from './src/features/people/application/village-people.js';
    export { courtToWorld, worldToCourt } from './src/features/basketball/domain/court-layout.js';
    export { createPatrol, advancePatrol } from './src/features/people/domain/patrol.js';
    export { loadHumanAssets } from './src/features/characters/rendering/human/resources.js';
  `,
  },
  write: false,
  bundle: true,
  platform: 'node',
  format: 'cjs',
  external: ['three'],
}).outputFiles[0].text;
const fixture = { exports: {} };
new Function('module', 'exports', 'require', bundle)(fixture, fixture.exports, require);
const {
  courtToWorld,
  worldToCourt,
  createVillagePeople,
  createMapPeople,
  nearestMaskedTarget,
  createPatrol,
  advancePatrol,
  loadHumanAssets,
} = fixture.exports;
const V = (...v) => new Vector3(...v);
function terrain(x, z) {
  if (Math.abs(x) > 8 || Math.abs(z) > 8 || Math.hypot(x, z) < 1.3 || (x > 1.9 && x < 2.82 && z > 0 && z < 6))
    return null;
  return V(x, 0.22 * x + 0.12 * z, z);
}
function paths() {
  const people = new Map();
  const player = terrain(-3, 0);
  for (const [n, x, z, yaw, kind] of [
    [1, -1.5, 3, 1.57, 'masked'],
    [2, 1.05, 3, -1.57, 'civilian'],
    [3, -2, -3, 0.1, 'dummy'],
  ]) {
    const position = terrain(x, z);
    people.set(n, { position, patrol: createPatrol(position, yaw, kind, n), map: 'course', downAt: null });
  }
  let turns = 0,
    slower = 0;
  for (let i = 0; i < 2000; i++) {
    for (const person of people.values()) {
      const { patrol: p, position } = person;
      const before = position.clone(),
        yaw = p.yaw;
      advancePatrol(person, 1 / 40, people, player, terrain, () => true);
      if (Math.abs(yaw - p.yaw) > 0.02) turns++;
      if (p.speed < 0.35) slower++;
      assert.ok(position.distanceTo(before) < 0.05);
      const floor = terrain(position.x, position.z);
      assert.ok(floor && Math.abs(position.y - floor.y) < 1e-6);
      assert.ok(position.distanceTo(player) >= 1.05);
      for (const other of people.values()) {
        if (person !== other) assert.ok(position.distanceTo(other.position) >= 0.889);
      }
    }
  }
  assert.ok(turns > 120 && slower > 80);
  for (const a of people.values()) assert.ok(a.patrol.distance > 18, a.patrol.distance);
}
function sideline() {
  const scene = new Scene(),
    camera = new PerspectiveCamera(60, 1.7, 0.1, 500);
  const player = courtToWorld(0, 0, 0);
  camera.position.copy(player).add(V(0, 1.6, 1));
  camera.lookAt(player.clone().add(V(0, 1, 12)));
  camera.updateMatrixWorld();
  const population = createVillagePeople({
    scene,
    camera,
    walker: { position: player, landingAt: (x, z) => V(x, player.y, z), clearance: (_, __, n) => n },
    terrain: { ground: () => player.y, roofAt: () => null },
  });
  for (let i = 0; i < 65; i++) {
    // A clean menu updates the crowd, without ticking a live match.
    population.update(0, 'basketball', player, 0, 1 / 18);
    for (const person of population.status) {
      const point = worldToCourt(...person.position);
      assert.ok(Math.abs(point.x) >= 14.82 || Math.abs(point.z) >= 8.17);
    }
  }
  assert.ok(population.status.some(p => p.walked > 1.6));
  const sample = population.status;
  population.update(0, 'basketball', player, 0, 0);
  assert.deepEqual(population.status, sample);
  population.dispose();
}
async function main() {
  paths();
  const camera = new PerspectiveCamera(60, 1.7, 0.1, 220),
    scene = new Scene();
  const player = V(0, 0, 0);
  const ground = (x, z) => V(x, 0.045 * x + 0.036 * z, z);
  camera.position.set(0, 1.57, 0);
  camera.lookAt(0, 1.13, 10);
  camera.updateMatrixWorld();
  const people = createMapPeople({
    scene,
    camera,
    landingAt: ground,
    training: true,
    perKind: 1,
    playerPosition: () => player,
  });
  const prev = Math.random;
  let seed = 15;
  Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  try {
    let time = 0;
    const tick = (dt = 1 / 60, map = 'hall-0') => {
      time += dt;
      people.update(time, map, map ? player : null, 0);
      scene.updateMatrixWorld(true);
    };
    tick();
    assert.deepEqual(
      people.status.map(x => x.style),
      [7, 8, 12]
    );
    assert.ok(people.status.every(x => x.joints === 0));
    global.createImageBitmap = async b => ({ size: b.size });
    assert.ok(await loadHumanAssets(require('../tools/human-pack.cjs')().body));
    for (let i = 0; i < 89; i++) tick();
    assert.ok(people.status.every(x => x.walked > 0.45));
    assert.ok(
      people.status.every(x => x.joints === 71),
      JSON.stringify(people.status)
    );
    const ids = people.status.map(x => x.id);
    let target;
    people.forEachMasked(x => {
      target = x;
    });
    const detailed = target.model.actor;
    assert.ok(people.shadowPositions.includes(target.position), "近处巡逻黑衣人需要逐帧更新阴影");
    const leftKnee = detailed.sides[1].calf;
    const knee = leftKnee.getWorldPosition(V());
    const body = target.model.root;
    assert.ok(body.getObjectByName('数字人 · 蒙面黑衣人'));
    assert.ok(scene.getObjectByName('数字人 · 竹篓山民'));
    assert.ok(scene.getObjectByName('数字人 · 训练木偶'));
    const anchors = [null, null];
    let planted = 0,
      maxSlip = 0;
    for (let i = 0; i < 182; i++) {
      tick();
      const { position, point, patrol, model } = target;
      assert.ok(position.distanceTo(model.root.position) < 1e-6);
      assert.ok(point.distanceTo(position.clone().add(V(0, 0.93, 0))) < 1e-6);
      assert.ok(Math.abs(position.y - ground(position.x, position.z).y) < 1e-5);
      const a = model.actor;
      if (a) assert.ok(a.hips.position.y > 0.67, 'ankle target lowered the body too far');
      if (a)
        for (let j = 0; j < 2; j++) {
          const u = (patrol.phase + j * 0.5) % 1;
          if (u > 0.12 && u < 0.46 && a.state.ankles && patrol.speed > patrol.pace * 0.9) {
            const ankle = a.sides[j].foot.getWorldPosition(V());
            if (anchors[j]) {
              planted++;
              maxSlip = Math.max(maxSlip, ankle.distanceTo(anchors[j]));
            }
            anchors[j] = ankle;
          } else anchors[j] = null;
        }
    }
    assert.ok(planted > 20 && maxSlip < 0.012, JSON.stringify({ planted, maxSlip }));
    assert.ok(knee.distanceTo(leftKnee.getWorldPosition(V())) > 0.4);
    const stopped = people.status;
    tick(0);
    assert.deepEqual(people.status, stopped);
    const contact = people.trace({
      kind: 'rifle',
      origin: target.point.clone().add(V(0, 0.22, -1.5)),
      direction: V(0, 0, 1),
      distance: 3,
      previous: 0,
      progress: 1,
    });
    assert.equal(contact.id, target.id);
    for (const id of ids.slice(1))
      assert.equal(people.hit({ kind: 'lightning', id, direction: V(0, 0, 1) }), null);
    assert.equal(nearestMaskedTarget(scene, player)?.id, target);
    assert.ok(people.hit({ ...contact, kind: 'rifle', direction: V(0, 0, 1) }).fallen);
    assert.equal(people.hit({ ...contact, kind: 'rifle', direction: V(0, 0, 1) }), null);
    const fallen = target.position.clone();
    for (let i = 0; i < 42; i++) tick();
    assert.ok(target.position.equals(fallen));
    assert.equal(nearestMaskedTarget(scene, player), undefined);
    assert.equal(target.settled, true);
    tick(0.05, null);
    assert.equal(people.status.length, 0);
    assert.equal(people.shadowPositions.length, 0);
    assert.equal(detailed.root.parent, null);
    tick(0.03, 'court-1');
    assert.ok(people.status.every(p => !ids.includes(p.id)));
    tick(31);
    assert.equal(body.parent, null);
    console.log('地图人物巡走、地形避障、脚底着地、现有结算和场景清理通过', { planted, maxSlip });
  } finally {
    people.dispose();
    Math.random = prev;
  }
  assert.equal(scene.children.length, 0);
  sideline();
}
main().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
