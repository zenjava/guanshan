const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const { Vector3, Group, PerspectiveCamera, Scene, Quaternion } = require('three');
const pack = require('../tools/human-pack.cjs');

const bundle = buildSync({
  stdin: {
    contents: `
    export {createVisitor} from './src/features/player/rendering/walker-visitor.js';
    export {humanAssets,loadHumanAssets} from './src/features/characters/rendering/human/resources.js';
    export {motion} from './src/features/characters/rendering/human/motion.js';
    export {createHeavenGuards} from './src/features/arena/rendering/arena-heaven-guards.js';
    export {guardRank} from './src/features/arena/domain/heaven-guards.js';
    export {racks} from './src/features/equipment/rendering/armoury/models.js';
    export {air} from './src/world/weather/application/weather.js';
  `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  external: ['three'],
  write: false,
}).outputFiles[0].text;
const fixture = { exports: {} };
new Function('module', 'exports', 'require', bundle)(fixture, fixture.exports, require);
const { createVisitor, humanAssets, loadHumanAssets, motion, createHeavenGuards, guardRank, racks, air } =
  fixture.exports;
const at = o => o.getWorldPosition(new Vector3());
const named = (root, name) => {
  const obj = root.getObjectByName(name);
  assert.ok(obj, 'Missing ' + name);
  return obj;
};
const checkTransform = o =>
  assert.ok(o.matrixWorld.elements.every(Number.isFinite), o.name + ' has an invalid transform');

function checkSkeleton(root) {
  const bones = [];
  root.traverse(o => {
    checkTransform(o);
    if (o.isBone) bones.push(o);
  });
  assert.equal(bones.length, 71);
  assert.equal(new Set(bones.map(o => o.name)).size, 71);
  let n = named(root, '枕骨');
  for (let i = 1; i <= 7; i++) {
    n = n.parent;
    assert.equal(n.name, 'C' + i);
  }
  for (const side of ['左', '右']) {
    for (const joint of ['肩', '肘', '腕', '髋', '膝', '踝']) named(root, side + joint);
    for (const digit of ['拇指', '食指', '中指', '无名指', '小指']) {
      let o = named(root, side + digit + '尖');
      for (const joint of digit === '拇指' ? ['IP', 'MCP', 'CMC'] : ['DIP', 'PIP', 'MCP']) {
        o = o.parent;
        assert.equal(o.name, side + digit + ' ' + joint);
      }
      assert.equal(o.parent.name, side + '腕');
    }
    const eye = named(root, side + '眼 · 眼球');
    assert.deepEqual(
      eye.children.map(m => m.name),
      ['巩膜', '虹膜与瞳孔', '角膜']
    );
  }
}
function visitor() {
  const socket = new Group(),
    v = createVisitor({ floorAt: () => 0 }, socket);
  const origin = new Vector3(),
    wind = new Vector3(4, 0, -1);
  const tick = (pose = {}, speed = 0, phase = 0, reset = false) => {
    v.animate(1 / 60, origin, 0.31, speed, wind, reset, speed > 2, 0, 0, pose, phase);
    v.group.updateMatrixWorld(true);
  };
  tick({}, 0, 0, true);
  return { v, tick, socket };
}
function testPlayer({ v, tick }) {
  tick();
  const ap = v.appearance;
  const person = named(v.mesh, '数字人 · 山行访客');
  assert.equal(v.mesh.layers.mask, 0);
  checkSkeleton(person);
  const skin = named(person, '手部连续皮肤');
  assert.equal(skin.geometry.attributes.position.count, 62058);
  assert.equal(skin.geometry.index.count, 124112 * 3);
  const initial = skin.geometry.attributes.position.array.slice();
  assert.equal(ap.humanStatus.strands, 100000);
  assert.equal(ap.humanStatus.segments, 6);
  ap.inspect(true);
  air.uRain.value = 1;
  let blink = 0,
    min = Infinity,
    max = -Infinity;
  for (let frame = 0; frame < 180; frame++) {
    tick();
    const s = ap.humanStatus;
    blink = Math.max(blink, s.blink);
    max = Math.max(max, s.gaze[0][0]);
    min = Math.min(min, s.gaze[0][0]);
  }
  assert.equal(ap.humanStatus.segments, 24);
  assert.ok(ap.humanStatus.wet > 0.9);
  const strands = named(person, '逐根发丝');
  assert.ok(strands.material.uniforms.wind.value.length() > 0.004);
  assert.ok(blink > 0.98 && max - min > 2);
  air.uRain.value = 0;
  ap.inspect(false);
  for (let frame = 0; frame < 65; frame++) tick({}, 4, (frame / 44) % 1);
  assert.ok(ap.humanStatus.wet < 0.65 && ap.humanStatus.swing > 0.99);
  assert.ok(initial.some((x, i) => Math.abs(x - skin.geometry.attributes.position.array[i]) > 0.01));
  const up = at(named(person, '右肩')),
    q = new Quaternion(),
    down = new Vector3(0, -1, 0);
  for (let frame = 0; frame < 44; frame++) {
    tick({}, 4, frame / 44);
    // The world starts its cycle on the left foot. The clip starts on the right.
    const p = motion('run', (frame + 22) % 44, 3);
    for (const [side, j] of [
      ['右', 0],
      ['左', 1],
    ]) {
      const upper = named(person, side + '肩'),
        elbow = named(person, side + '肘'),
        wrist = named(person, side + '腕');
      const arm = at(elbow).sub(at(upper)).normalize(),
        fore = at(wrist).sub(at(elbow)).normalize();
      const angle = (arm.angleTo(fore) * 180) / Math.PI;
      const bend = (fore.angleTo(down.clone().applyQuaternion(wrist.getWorldQuaternion(q))) * 180) / Math.PI;
      assert.ok(angle >= 68 && angle < 109, 'elbow ' + angle);
      assert.ok(bend < 6, 'wrist ' + bend);
      const world = v.group.getWorldQuaternion(q);
      const expected = down.clone().applyQuaternion(p.running[j].upper).applyQuaternion(world);
      assert.ok(
        arm.distanceTo(expected) < 0.001,
        'arm phase drifted from the run clip ' + side + ' ' + frame + ': ' + arm.distanceTo(expected)
      );
    }
  }
  assert.ok(up.y > 1.15);
  tick({ kind: 'rifle', aim: 0.8, locked: true, pitch: 0.15 });
  const held = ap.humanStatus;
  assert.equal(held.headYaw, 0);
  assert.equal(held.pupil, 1);
  assert.equal(held.focusDistance, 4);
  assert.equal(held.gaze[0][0], -held.gaze[1][0]);
  tick();
  assert.ok(ap.humanStatus.focusDistance < 4);
  ap.view(true);
  for (const kind of ['rifle', 'sniper', 'bow', 'knife']) {
    tick({ kind, firstPerson: true, eye: 1.51, aim: 0.8, locked: true, pitch: 0.15 });
    assert.equal(ap.humanStatus.strands, 0);
    assert.equal(ap.humanStatus.first, true);
    assert.ok(!named(person, '巩膜').visible && skin.visible);
    for (const [side, s] of [
      ['右', -1],
      ['左', 1],
    ]) {
      const wrist = named(person, side + '腕');
      const contact = named(v.mesh, 'Wrist ' + s);
      assert.ok(at(wrist).distanceTo(at(contact)) < 1e-6, 'weapon grip ' + kind);
      assert.ok(wrist.getWorldQuaternion(q).angleTo(contact.getWorldQuaternion(new Quaternion())) < 1e-5);
    }
  }
  ap.view(false);
  for (const [id, role, n] of [
    ['yang', '杨戬', 0],
    ['thor', '雷神', 5],
    ['zoro', '三刀游侠', 6],
    ['wukong', '孙悟空', 4],
    ['default', '山行访客', 3],
  ]) {
    ap.select(id);
    tick();
    const model = named(v.mesh, '数字人 · ' + role);
    assert.ok(model.visible);
    assert.equal(ap.humanStatus.id, n);
    checkSkeleton(model);
    assert.equal(v.mesh.children.filter(o => o.name.startsWith('数字人 · ') && o.visible).length, 1);
    assert.equal(named(v.mesh, '封神 · 杨戬 · 可操控角色').visible, false);
    if (id === 'yang') {
      named(model, '银甲 · 云纹护心');
      named(model, '银甲 · 天眼额饰');
      assert.equal(ap.humanStatus.strands, 100000);
      const ribbons = named(model, '银甲 · 双飘带').children;
      assert.equal(ribbons.length, 2);
      const shape = ribbons[0].geometry.attributes.position;
      const initial = shape.array.slice();
      tick({}, 3.1, 0.33);
      assert(shape.array.every(Number.isFinite));
      assert(shape.array.some((x, i) => Math.abs(x - initial[i]) > 0.05));
      ap.view(true);
      tick();
      assert(ribbons.every(o => !o.visible));
      ap.view(false);
      tick();
      assert(ribbons.every(o => o.visible));
    }
    if (id === 'thor') {
      ap.stormGlow(0.81);
      let lit = 0;
      model.traverse(o => {
        if (o.material?.emissiveIntensity === 0.81) lit++;
      });
      assert.ok(lit > 0);
      ap.stormGlow(0);
    }
    if (id === 'zoro') {
      const main = named(model, '主刀柄'),
        other = named(model, '副刀柄');
      ap.cast(true);
      assert.ok(!main.visible && !other.visible);
      ap.cast(false);
      assert.ok(main.visible && other.visible);
      ap.pose(0, 0, 'knife', 'jian');
      assert.ok(!main.visible && other.visible);
    }
    if (id === 'wukong') {
      ap.inspect(true);
      tick();
      assert.equal(ap.humanStatus.strands, 0);
      const zones = ['额顶 · 逆生', '颊颌 · 放射', '枕侧 · 顺生', '面中 · 绒毛'];
      assert.equal(
        zones.reduce((sum, name) => sum + named(model, name).geometry.instanceCount, 0),
        173500
      );
      ap.transform('tiger');
      tick();
      assert.equal(ap.humanStatus, null);
      assert.ok(!model.visible);
      ap.transform('');
      tick();
      assert.ok(model.visible);
    }
  }
  ap.select('yang');
  tick();
  assert.equal(ap.humanStatus.id, 0);
  assert.equal(ap.humanStatus.joints, 71);
  ap.select('default');
  tick();
  assert.equal(named(v.mesh, '数字人 · 山行访客'), person);
}
function testScabbard() {
  const rack = racks();
  const curved = rack.get('jian', 'zoro');
  const straight = rack.get('jian', 'default');
  assert.notEqual(curved, straight);
  assert.equal(straight, rack.get('jian', 'yang'));
  assert.equal(curved, rack.get('jian', 'zoro'));
  assert.equal(curved.name, '白鞘弯刀');
  const hilt = named(curved, '主刀柄');
  assert(hilt.position.z > 0 && hilt.position.z < 0.14);
  let reach = 0;
  curved.traverse(o => {
    if (!o.isMesh) return;
    const vertices = o.geometry.attributes.position;
    assert(vertices.array.every(Number.isFinite));
    for (let j = 0; j < vertices.count; j++) reach = Math.max(reach, vertices.getZ(j));
  });
  assert(reach > 0.95 && reach < 0.98);
  assert.equal(rack.get('erlang', 'zoro'), rack.get('erlang'));
  rack.dispose();
}
function testGuards() {
  const scene = new Scene(),
    camera = new PerspectiveCamera(59, 1.6, 0.01, 250);
  camera.position.set(0, 1.45, 6);
  camera.lookAt(0, 1, 0);
  camera.updateMatrixWorld();
  const guards = createHeavenGuards(scene, 1000);
  const target = (i, x, z, type = i % 2 ? 'bow' : 'rifle') => ({
    id: 'red-' + i,
    index: i,
    p: new Vector3(x, 0, z),
    type,
    rank: guardRank(type, i),
    yaw: 0.21,
    pitch: 0.12,
    speed: 1.24,
    hp: 100,
    hit: 9,
    down: 0,
    tracking: 0,
    fire: 8,
    low: 0,
  });
  const people = [
    target(0, -1, 0),
    target(1, 1, 0),
    target(2, 0, 0, 'deity'),
    target(4, 0, 0),
    target(6, 2, -20),
    target(7, 0, 12),
  ];
  let time = 0;
  function step() {
    guards.update(people, camera, (time += 1 / 60));
    const info = guards.status;
    assert.equal(info.detailed.length + info.instanced.reduce((n, x) => n + x, 0), info.visible);
    assert.ok(info.detailed.length <= 3);
    return info;
  }
  // Staged assembly must not leave holes or duplicate enemies at any step.
  assert.equal(step().detailed.length, 0);
  for (let i = 0; i < 33; i++) {
    const s = step();
    assert.equal(s.visible, 4);
  }
  const s = step();
  assert.equal(s.visible, 4);
  assert.deepEqual(s.instanced, [1, 0, 0]);
  assert.deepEqual(
    s.detailed.map(r => r.weapon),
    ['gun', 'bow', 'command']
  );
  const group = named(scene, '天庭 · 天兵天将');
  for (const name of ['持枪天兵', '持弓天兵', '镇门天将']) checkSkeleton(named(group, '数字人 · ' + name));
  const knee = named(group, '左膝'),
    prior = at(knee);
  people[0].tracking = 0.9;
  people[1].fire = 0.05;
  for (let i = 0; i < 11; i++) step();
  assert.equal(guards.status.detailed[2].weapon, 'gun');
  assert.ok(at(knee).distanceTo(prior) > 0.008);
  people[0].hp = 0;
  people[0].hit = 3.21;
  const culled = step();
  assert.equal(culled.visible, 3);
  assert.equal(culled.detailed.length, 2);
  const allocated = group.children.length;
  guards.hide();
  assert.ok(!group.visible);
  camera.position.z = 37;
  camera.updateMatrixWorld();
  assert.equal(step().detailed.length, 0);
  camera.position.z = 6;
  camera.updateMatrixWorld();
  people[0].hp = 100;
  assert.equal(step().detailed.length, 3);
  assert.equal(group.children.length, allocated);
  guards.hide();
}
async function main() {
  assert.equal(humanAssets.ready, false);
  const player = visitor();
  assert.notEqual(player.v.mesh.layers.mask, 0);
  const ap = player.v.appearance;
  ap.select('yang');
  player.tick();
  assert.equal(ap.humanStatus, null);
  assert.equal(named(player.v.mesh, '封神 · 杨戬 · 可操控角色').visible, true);
  global.createImageBitmap = async blob => ({ size: blob.size });
  const data = pack();
  assert.equal(Object.keys(data.portraits).length, 8);
  for (const n of [0, 3, 4, 5, 6, 9, 10, 11])
    assert(data.portraits['person' + n]?.startsWith('data:image/jpeg;base64,'));
  assert.ok(await loadHumanAssets(data.body));
  assert.equal(await loadHumanAssets(data.body), true);
  player.tick();
  assert.equal(ap.humanStatus.id, 0);
  assert(named(player.v.mesh, '数字人 · 杨戬').visible);
  assert.equal(named(player.v.mesh, '封神 · 杨戬 · 可操控角色').visible, false);
  ap.select('default');
  player.tick();
  testPlayer(player);
  testScabbard();
  testGuards();
  console.log(
    'Digital human · skeleton, eye motion, skin, running, weather, grips, costumes, transformations and guard levels passed'
  );
}
main().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
