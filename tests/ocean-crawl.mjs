import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { createVisitor } from '../src/features/player/rendering/walker-visitor.js';

const makeVisitor = () => createVisitor({ floorAt: () => 0 }, new Group(), false);
const wind = { x: 0, z: 0 };
const surface = new Vector3(8000, -.54, 15000);
const samples = 240;
const step = 1 / (.636 * samples);
const point = (visitor, name) => visitor.mesh.skeleton.getBoneByName(name).getWorldPosition(new Vector3());

test('ocean crawl on the actual visitor rig alternates arms, kicks six times and loops without flips', () => {
  const visitor = makeVisitor();
  const bones = visitor.mesh.skeleton.bones;
  let last, first;
  const kicks = [-1, 1].map(s => ({ leg: visitor.mesh.skeleton.getBoneByName('Thigh ' + s), peaks: 0 }));
  for (let i = 0; i <= samples; i++) {
    visitor.swim(i ? step : 0, surface, 0, 1.26, wind);
    visitor.group.updateMatrixWorld(true);
    if (last) for (const [j, bone] of bones.entries()) {
      assert.ok(bone.quaternion.angleTo(last[j]) < .12, bone.name + ' discontinuity');
    }
    last = bones.map(bone => bone.quaternion.clone());
    first ??= last;
    for (const k of kicks) {
      const angle = k.leg.rotation.x;
      if (k.before < k.previous && angle < k.previous) k.peaks++;
      k.before = k.previous;
      k.previous = angle;
    }
    if (i === 0 || i === samples / 2) {
      const s = i === 0 ? 1 : -1;
      assert.ok(point(visitor, 'Wrist ' + s).z > surface.z + .75);
      assert.ok(point(visitor, 'Wrist ' + -s).z < surface.z - .12);
    }
    if (i === 170) {
      assert.ok(point(visitor, 'Elbow 1').y > .17);
      assert.ok(point(visitor, 'Wrist -1').y < -.44);
      const mouth = visitor.mesh.skeleton.getBoneByName('Head').localToWorld(new Vector3(0, .05, .095));
      assert.ok(mouth.y > 0);
    }
  }
  assert.deepEqual(kicks.map(k => k.peaks), [3, 3]);
  for (const [j, bone] of bones.entries()) assert.ok(bone.quaternion.angleTo(first[j]) < 1e-6);
  assert.equal(visitor.stepCount, 0);
});

test('slope affects the swimmer, diving suppresses breathing, and standing restores the ground pose', () => {
  const visitor = makeVisitor();
  const underwater = new Vector3(9000, -300, -4300);
  visitor.swim(170 * step, surface, Math.PI / 2, 1.26, wind, .2, false);
  assert.ok(Math.abs(visitor.group.rotation.x - (Math.PI / 2 - Math.atan(.326))) < 1e-6);
  visitor.swim(0, underwater, Math.PI / 2, 1.26, wind, .2, true);
  assert.equal(visitor.group.rotation.x, Math.PI / 2);
  assert.ok(Math.abs(visitor.group.position.y - underwater.y) < .01);
  const head = visitor.mesh.skeleton.getBoneByName('Head');
  assert.ok(head.getWorldDirection(new Vector3()).y < -.9);
  assert.ok(point(visitor, 'Head').x > underwater.x + .35);
  const origin = new Vector3();
  visitor.animate(0, origin, 0, 0, wind, true);
  assert.equal(visitor.group.rotation.x, 0);
  assert.ok(point(visitor, 'Head').y > 1.5);
  assert.ok(point(visitor, 'Boot 1').y < .1);
});
