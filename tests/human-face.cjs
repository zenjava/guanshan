const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const { gzipSync, gunzipSync } = require('node:zlib');
const { Vector3 } = require('three');
const pack = require('../tools/human-pack.cjs');
const fixture = { exports: {} };
const home = './src/features/characters/rendering/human/';
const result = buildSync({
  stdin: {
    contents: `export {loadHumanAssets,humanAssets} from '${home}resources.js'
 export {makeActor,assembleActor} from '${home}rig.js'
 export {attention} from '${home}attention.js'
 export {gazeTracker} from './src/features/characters/ui/studio/gaze.js'
 export {motion} from '${home}motion.js'`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'node',
  external: ['three'],
  write: false,
});
new Function('module', 'exports', 'require', result.outputFiles[0].text)(fixture, fixture.exports, require);
const { loadHumanAssets, humanAssets, makeActor, assembleActor, motion, attention, gazeTracker } = fixture.exports;

function brokenEar(body) {
  const [source, layout] = body;
  const parts = [],
    data = Buffer.from(source, 'base64');
  let offset = 0;
  for (const [name, size] of layout) {
    const bytes = data.subarray(offset, offset + size);
    if (name === 'ear.gz') {
      const raw = gunzipSync(bytes);
      raw.writeUInt32LE(0xffffffff, 4);
      parts.push([name, gzipSync(raw)]);
    } else parts.push([name, bytes]);
    offset += size;
  }
  return [Buffer.concat(parts.map(p => p[1])).toString('base64'), parts.map(([k, b]) => [k, b.length])];
}

function testGaze() {
  const sample = frame => attention(frame / 60);
  const result = {};
  for (let frame = 0; frame < 480; frame++) {
    const pose = attention(frame / 60, null, 1, result);
    assert.equal(pose, result);
    assert.ok(Object.values(pose).every(Number.isFinite));
    assert.ok(Math.abs(pose.x) <= 28 && pose.y >= -19 && pose.y <= 18);
    for (const side of [-1, 1]) {
      const lid = pose.blink + (side * pose.bias) / 2;
      assert.ok(lid >= 0 && lid <= 1);
    }
    const repeat = sample(frame + 480);
    for (const k of Object.keys(pose)) assert.ok(Math.abs(pose[k] - repeat[k]) < 1e-10, k);
  }
  const glance = sample(67),
    turn = sample(101);
  assert.ok(glance.x < -24 && Math.abs(glance.yaw) < 0.5);
  assert.ok(turn.yaw < -13 && turn.x > -11);
  assert.ok(sample(137).bias < -0.2 && sample(140).blink > 0.99);
  assert.ok(sample(280).vergence > 3 && sample(280).pupil < 1);
  // Peak and recoil include the underlying tilt, not just the nod impulse.
  assert.ok(Math.abs(sample(368).nod - 4.6942) < 0.0001 && sample(368).smile > 0.6);
  assert.ok(Math.abs(sample(388).nod + 1.7432) < 0.0001);
  const gaze = gazeTracker();
  gaze.target(45, -22, 0);
  assert.deepEqual([gaze.targetX, gaze.targetY], [29, -16]);
  const first = gaze.sample(0, 1 / 60, false);
  assert.ok(first.x > 10 && first.yaw < 1 && gaze.active());
  gaze.range = 45;
  const close = gaze.sample(0, 0, true);
  assert.ok(!gaze.active() && close.vergence > 4 && close.yaw > 14);
  gaze.range = 400;
  const far = gaze.sample(0, 0, true, true, 75);
  assert.ok(far.pupil > close.pupil && far.vergence < 0.5);
  assert.equal(far.blink, 0.75);
  assert.equal(far.bias, 0);
  gaze.clear('sequence');
  assert.equal(gaze.sample(0), undefined);
  gaze.clear();
  assert.deepEqual(gaze.sample(1), sample(60));
  console.log('Natural gaze, asynchronous lids, near focus, manual target and repeated 480-frame cycle passed');
}

async function check() {
  testGaze();
  global.createImageBitmap = async blob => ({ size: blob.size });
  const { body } = pack();
  await assert.rejects(loadHumanAssets(brokenEar(body)), /耳廓网格长度不符/);
  assert.equal(humanAssets.ready, false);
  assert.equal(humanAssets.face, null);
  const pending = loadHumanAssets(body);
  assert.equal(loadHumanAssets(body), pending);
  assert.ok(await pending);
  const { field, close } = humanAssets.ears;
  assert.deepEqual([field.count, field.loop.length, field.indices.length / 3], [1321, 48, 2592]);
  assert.deepEqual([close.count, close.loop.length, close.indices.length / 3], [20833, 192, 41472]);
  const actor = makeActor(3),
    face = actor.face;
  actor.pose(motion('idle', 0, 3), 0);
  const mesh = name => {
    const o = face.getObjectByName(name);
    assert.ok(o, name);
    return o;
  };
  const ear = face.parts.ear,
    back = ear.back();
  for (const side of [-1, 1]) {
    const node = mesh((side > 0 ? '左' : '右') + '耳 · 连续耳廓');
    assert.equal(node.children.length, 1);
    assert.equal(node.scale.x, side);
    assert.ok(node.position.x * side > 0.065);
    const g = node.children[0].geometry;
    assert.equal(g.attributes.anatomy.itemSize, 4);
    assert.equal(g.index.count / 3, 41472);
  }
  const base = ear.groups[0].geometry;
  const front = new Vector3(),
    rear = new Vector3();
  for (let i = 0; i < close.loop.length; i++) {
    front.fromBufferAttribute(base.attributes.position, close.loop[i]);
    rear.fromBufferAttribute(back.geometry.attributes.position, i);
    assert.ok(front.equals(rear), 'medial cap must share the entire boundary');
  }
  const triangles = () => {
    let count = 0;
    face.traverseVisible(o => {
      if (o.geometry?.index) count += o.geometry.index.count / 3;
    });
    return count;
  };
  const full = triangles();
  face.setDetail(false);
  const compact = triangles();
  assert.ok(compact < full * 0.65);
  assert.equal(ear.groups[0].geometry.index.count / 3, 2592);
  face.setDetail(true);
  assert.equal(ear.groups[0].geometry, base);
  const lip = mesh('上唇 · 唇峰'),
    low = mesh('下唇 · 唇珠'),
    jaw = mesh('下颌'),
    tongue = mesh('舌体');
  const ala = mesh('左鼻翼'),
    lining = mesh('左鼻前庭');
  assert.ok(!jaw.parent.visible);
  const at = (mesh, index) => mesh.getVertexPosition(index, new Vector3());
  const center = 87;
  assert.ok(at(lip, center).distanceTo(at(low, center)) < 0.00001);
  const rest = at(lining, 0),
    tongueY = tongue.position.y;
  face.emote({ air: 1, open: 0.85, talk: 1 });
  assert.ok(at(lining, 0).distanceTo(rest) > 0.00001);
  assert.equal(ala.morphTargetInfluences[0], 1);
  assert.ok(at(lip, center).y - at(low, center).y > 0.009);
  assert.ok(jaw.parent.visible && jaw.rotation.x > 0.09);
  assert.ok(tongue.position.y !== tongueY);
  const opened = at(lip, center);
  face.emote({ open: 0.85, round: 1 });
  assert.ok(at(lip, center).z - opened.z > 0.002);
  face.emote();
  assert.equal(jaw.rotation.x, 0);
  assert.ok(at(lining, 0).equals(rest));
  assert.equal(lip.morphTargetInfluences[3], 0);
  const guard = assembleActor(9, true);
  let stage = guard.next();
  while (!stage.done) stage = guard.next();
  assert.equal(stage.value.face.outerEars[0].children[0].geometry.index.count / 3, 2592);
  assert.equal(stage.value.face.getObjectByName('口腔内壁'), undefined);
  console.log('Ear packet rejection/retry, continuous return, aperture motion, lip/jaw reset, compact guard passed', {
    full,
    compact,
  });
}
check().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
