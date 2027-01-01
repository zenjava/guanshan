const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const { Group, Vector3 } = require('three');
const pack = require('../tools/human-pack.cjs');
const bundle = buildSync({
  stdin: {
    contents: `
      export { createVisitor } from './src/features/player/rendering/walker-visitor.js';
      export { runFoot, sideStep } from './src/features/player/domain/body-motion.js';
      export { loadHumanAssets } from './src/features/characters/rendering/human/resources.js';
      export { makeActor } from './src/features/characters/rendering/human/rig.js';
      export { actionPose, chain } from './src/features/characters/rendering/human/action-clips.js';
      export { library, links, stages, roles } from './src/features/characters/ui/studio/clips.js';
    `,
    resolveDir: process.cwd(),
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
  createVisitor,
  loadHumanAssets,
  actionPose,
  chain,
  runFoot,
  sideStep,
  makeActor,
  library,
  links,
  stages,
  roles,
} = fixture.exports;

async function main() {
  global.createImageBitmap = async blob => ({ size: blob.size });
  assert(await loadHumanAssets(pack().body));
  let count = 0,
    worst = 0,
    worstFeet = 0;
  for (let id = 0; id < 12; id++) {
    const actor = makeActor(id);
    assert.equal(actor.bones.length, 71);
    const movements = id === 0 ? { ...library, combo: { end: 144, phases: [[18], [48], [81], [123]] } } : library;
    for (const [name, clip] of Object.entries(movements)) {
      let held = 0,
        feet = 0;
      for (const f of [0, ...clip.phases.map(v => v[0]), clip.end]) {
        const p = actionPose(name, f, id);
        actor.pose(p, f, {});
        for (const b of actor.bones) assert(b.matrixWorld.elements.every(Number.isFinite), roles[id] + name + f);
        held = Math.max(held, actor.stats.handError);
        feet = Math.max(feet, actor.stats.footError);
        if (name === 'guard' || name === 'combo') assert(actor.weapon.visible, name + roles[id]);
        count++;
      }
      assert(held < 0.0005, 'grip error ' + roles[id] + ' ' + name + ' ' + held);
      assert(feet < 0.0005, 'boot error ' + roles[id] + ' ' + name + ' ' + feet);
      worst = Math.max(worst, held);
      worstFeet = Math.max(worstFeet, feet);
    }
    const baseline = actionPose('watch', 40, id);
    actor.pose(baseline, 40);
    const original = actor.neck.map(n => n.quaternion.clone());
    actor.pose(baseline, 40, { neck: 4, bend: 7 });
    for (const [j, b] of actor.neck.entries()) {
      const angle = b.quaternion.angleTo(original[j]);
      assert(j === 4 ? angle > 0.1 : angle < 1e-6, 'independent cervical rotation');
    }
  }
  assert.equal(links.length, 3);
  for (const [i, link] of links.entries()) {
    assert.equal(link.start, stages[i].contact);
    assert.equal(link.end, stages[i + 1].contact);
    assert.deepEqual(chain(link.start).foot, actionPose('combo', stages[i].contact, 0).foot);
  }
  assert.equal(Object.keys(library).length, 11);
  for (let i = 0; i <= 33; i++) {
    const u = i / 100,
      foot = runFoot(u, []);
    assert(Math.abs(foot[1] + 1.9 * u - 0.234) < 1e-7, 'stance world position');
  }
  const ready = sideStep(0, []),
    transfer = sideStep(0.5, []);
  assert(transfer[1] > 0.8 && ready[2] > transfer[2] && transfer[4] > transfer[1]);
  // Terrain and the sky duel feed the shared player renderer; a direction
  // change must mirror the transfer, and stop must release the bank.
  const actor = createVisitor({ floorAt: () => 0 }, new Group(), false);
  const origin = new Vector3(),
    wind = new Vector3();
  function lean(evadeSide, evade) {
    actor.animate(1 / 60, origin, 0, 0, wind, true, false, 0, 0, { kind: 'knife', evade, evadeSide });
    return actor.mesh.getObjectByName('Spine').rotation.z;
  }
  const one = lean(1, 24 / 84),
    other = lean(-1, 24 / 84);
  assert(one < -0.14 && other > 0.14);
  assert(Math.abs(lean(1, 0)) < 0.001);
  const q = actor.mesh.getObjectByName('Upper arm 1').quaternion.clone();
  for (let i = 1; i <= 15; i++) actor.leap(1 / 60, origin, 0, 0.5, 2, i / 60, { kind: 'none' });
  assert(q.angleTo(actor.mesh.getObjectByName('Upper arm 1').quaternion) > 0.9);
  console.log('12 bodies, 11 clips, 3 links, neck, stance, mirrored dodge and jump passed', {
    count,
    worst,
    worstFeet,
  });
}
main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
