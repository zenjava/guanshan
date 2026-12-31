const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const { Vector3 } = require('three');

const bundle = buildSync({
  stdin: {
    contents: `
      export { divineWeapons, erlangSpear, forms, sampleForm } from './src/features/equipment/domain/forms.js';
      export { advanceFormSkill, formZoneContains, startFormSkill } from './src/features/equipment/domain/form-skills.js';
    `,
    resolveDir: process.cwd(),
  },
  write: false, bundle: true, platform: 'node', format: 'cjs',
}).outputFiles[0].text;
const result = { exports: {} };
new Function('module', 'exports', 'require', bundle)(result, result.exports, require);
const { divineWeapons, erlangSpear, forms, sampleForm, advanceFormSkill, formZoneContains, startFormSkill } = result.exports;

assert.equal(forms.length, 18);
assert.equal(new Set(forms.map(form => form.action)).size, 18);
const soundSignatures = new Set();
const patterns = new Set();
for (const form of [...forms, ...divineWeapons]) {
  const { sound, pulses } = form.skill;
  assert(pulses.length && sound.every(Number.isFinite));
  soundSignatures.add(sound.join(','));
  patterns.add(JSON.stringify(pulses.map(pulse => pulse.zones)));
  const origin = new Vector3(50, 0, -20);
  const cast = startFormSkill(form, origin, Math.PI / 2);
  origin.setScalar(0);
  assert.deepEqual(cast.origin.toArray(), [50, 0, -20]);
  assert(pulses.every((pulse, i) => {
    const due = form.impact + pulse.offset;
    return due >= 0 && due <= 1 && (!i || pulse.offset > pulses[i - 1].offset);
  }));
  const hits = [];
  assert.equal(advanceFormSkill(cast, 0, pulse => hits.push(pulse)), false);
  assert.equal(advanceFormSkill(cast, 1, pulse => hits.push(pulse)), true);
  assert.equal(advanceFormSkill(cast, 1, pulse => hits.push(pulse)), true);
  assert.deepEqual(hits, pulses);
  for (const pulse of pulses) {
    let count = 0;
    for (let x = 41; x <= 59; x += .4)
      for (let z = -29; z <= -11; z += .4)
        if (pulse.zones.some(zone => formZoneContains(cast, zone, { x, z }))) count++;
    assert(count > 2, form.action + ' must be able to hit several targets');
    assert(!pulse.zones.some(zone => formZoneContains(cast, zone, { x:80, z:-20 })));
  }
}
assert.equal(soundSignatures.size, 21);
assert.equal(patterns.size, 21);

const [dao, qiang] = forms;
function covers(form, x, z) {
  const cast = startFormSkill(form, new Vector3(50, 0, -20), Math.PI / 2);
  return form.skill.pulses[0].zones.some(zone => formZoneContains(cast, zone, { x, z }));
}
assert(covers(dao, 51, -18));
assert(!covers(dao, 48, -20));
assert(covers(qiang, 57, -20.75));
assert(covers(qiang, 55, -19.3));
assert(!covers(qiang, 55, -18.5));
assert.equal(erlangSpear.skill.pulses.length, 4);
const spear = startFormSkill(erlangSpear, new Vector3(50, 0, -20), Math.PI / 2);
const pose = new Float32Array(8);
for (const pulse of erlangSpear.skill.pulses) {
  const [zone] = pulse.zones;
  assert.equal(zone.kind, 'line');
  assert(formZoneContains(spear, zone, { x:52.7, z:-20 }));
  assert(!formZoneContains(spear, zone, { x:49.99, z:-20 }));
  assert(!formZoneContains(spear, zone, { x:52, z:-19 }));
  sampleForm(erlangSpear, erlangSpear.impact + pulse.offset, pose);
  assert(Math.abs(pose[1]) < .001 && pose[6] > .6, 'each hit coincides with the forward thrust');
}
console.log('21 unique form patterns and casting sounds, including all four forward thrusts');
