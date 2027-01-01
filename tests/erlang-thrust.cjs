const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const { Group, Vector3, Scene } = require('three');

const bundle = buildSync({
  stdin: {
    contents: `
      export { createVisitor } from './src/features/player/rendering/walker-visitor.js';
      export { thrustStep } from './src/features/player/domain/thrust-step.js';
      export { erlangSpear, erlangWaveMotion } from './src/features/equipment/domain/forms.js';
      export { advanceFormSkill, startFormSkill } from './src/features/equipment/domain/form-skills.js';
      export { glint } from './src/features/equipment/rendering/armoury/trail.js';
      export * from './src/features/equipment/domain/erlang-sequence.js';
    `,
    resolveDir: process.cwd(),
  },
  write: false, bundle: true, platform: 'node', format: 'cjs', external: ['three'],
}).outputFiles[0].text;
const fixture = { exports: {} };
new Function('module', 'exports', 'require', bundle)(fixture, fixture.exports, require);
const { createVisitor, thrustStep, erlangSpear, erlangWaveMotion, advanceFormSkill, startFormSkill,
  thrustFrame, thrustPhase, sampleThrust, glint, thrusts } = fixture.exports;

const socket = new Group(), visitor = createVisitor({ floorAt: () => 0 }, socket, false);
const track = new Float64Array(22), root = visitor.group, p = new Vector3(), wind = new Vector3();
const bone = name => root.getObjectByName(name);
const at = name => bone(name).getWorldPosition(new Vector3());
const close = (a, b, msg, tol = 1e-5) => assert.ok(Math.abs(a-b) < tol, msg + ' ' + a + ' vs ' + b);
const pose = { kind: 'knife', form: erlangSpear, phase: -1 };
function tick(frame, speed = 0) {
  pose.phase = frame < 0 ? -1 : thrustPhase(frame);
  sampleThrust(Math.max(0, frame), track);
  p.set(track[1], 0, track[3]);
  visitor.animate(1/120, p, 0, speed, wind, frame === 0, false, 0, 0, pose);
  root.updateMatrixWorld(true);
}
let old = null, previous = -1;
const contacts = [];
for (let f = 0; f <= 144; f += .5) {
  tick(f);
  close(thrustFrame(pose.phase), f, 'clock round trip');
  assert(pose.phase > previous);
  previous = pose.phase;
  const tip = socket.localToWorld(new Vector3(0,0,erlangSpear.tip));
  if (old) assert(old.distanceTo(tip) < .16, 'tip discontinuity at ' + f);
  old = tip;
  for (const s of [-1,1]) {
    const hand = bone('Wrist ' + s).localToWorld(new Vector3(-s*.027,-.085,.006));
    const contact = socket.localToWorld(new Vector3(0,0,s*track[19]*.5));
    close(hand.distanceTo(contact), 0, 'grip at ' + f);
    const foot = at('Boot ' + s), i = s > 0 ? 4 : 7, lift = track[i+1];
    const toe = (s > 0 ? Math.min(35,67*lift) : Math.min(46,98*lift))*Math.PI/180;
    close(foot.x, track[i], 'foot lateral');
    close(foot.z, track[i+2], 'foot longitudinal');
    close(foot.y, lift+.083*Math.cos(toe)+.193*Math.sin(toe), 'sole clearance');
  }
  if (thrusts.some(hit => hit.contact === f)) {
    const pulse = erlangSpear.skill.pulses[contacts.length];
    close(pose.phase, erlangSpear.impact + pulse.offset, 'gameplay impact');
    contacts.push({ tip, hip: at('Pelvis'), toe: at('Boot 1') });
  }
}
assert.equal(contacts.length, 4);
const [level, low, rise, dive] = contacts;
assert(level.tip.y > 1 && level.tip.y < 1.35 && level.tip.z > 2.55, 'level');
assert(low.hip.x < -.3 && low.tip.y < .55 && low.tip.z > 2.4, 'low');
assert(rise.tip.y > 2 && rise.toe.y > .3, 'rising');
assert(dive.hip.y > 1 && dive.toe.y > .2 && dive.tip.y < .6 && dive.tip.z > 3.3, 'aerial');
const ready = socket.position.clone();
tick(-1);
close(ready.distanceTo(socket.position), 0, 'ready after recovery');
for (const hz of [5, 30, 60, 144]) {
  const cast = startFormSkill(erlangSpear, new Vector3(), Math.PI/2), pulses = [], travel = new Vector3();
  const delta = thrustStep(), step = new Vector3();
  for (let time = 0; time < 1;) {
    const next = Math.min(1, time + 1 / (hz * erlangSpear.seconds));
    travel.add(delta(time, next, cast.heading, step));
    advanceFormSkill(cast, next, hit => pulses.push(hit.damage));
    time = next;
  }
  assert.deepEqual(pulses, [24,27,31,42]);
  close(travel.x, 1.386, 'heading-relative travel');
  close(travel.z, 0, 'lateral recovery');
}
const scene = new Scene(), trail = glint(scene), [ribbon] = scene.children;
for (const t of thrusts) {
  for (const f of [t.contact-1, t.contact]) {
    tick(f);
    trail.update(.016, socket, erlangSpear, pose.phase);
  }
  assert(ribbon.visible);
  assert.equal(ribbon.material.color.getHex(), t.color);
}
tick(48);
trail.update(.016, socket, erlangSpear, -1);
assert(!ribbon.visible);
tick(-1);
close(ready.distanceTo(socket.position), 0, 'cancel recovery');
pose.form = erlangWaveMotion;
tick(48);
assert(Math.abs(socket.rotation.y - track[16]*Math.PI/180) > .05, 'ultimate retains its old clip');
trail.dispose();
assert(!scene.children.length);
console.log('Four contacts, 289 half-frames, two grips, foot IK, four clock rates, trails and cancellation passed');
