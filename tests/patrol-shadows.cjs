const assert = require('node:assert/strict');
const T = require('three');
const { buildSync } = require('esbuild');
const bundle = buildSync({
  entryPoints: ['src/world/graphics/shadow-region.js'],
  bundle: true, write: false, platform: 'node', external: ['three'],
}).outputFiles[0].text;
const fixture = { exports: {} };
new Function('module', 'exports', 'require', bundle)(fixture, fixture.exports, require);
const light = new T.DirectionalLight();
const shadow = light.shadow;
Object.assign(shadow.camera, { left: -25, right: 25, top: 25, bottom: -25 });
shadow.matrix.makeScale(.02, .02, .02).setPosition(.5, .5, 0);
const map = shadow.map = new T.WebGLRenderTarget(1000, 1000);
const renderer = { shadowMap: { type: T.PCFSoftShadowMap, needsUpdate: true } };
const draw = fixture.exports.shadowRegion(new T.Scene(), renderer, light);
const visitor = new T.Vector3();
const npc = new T.Vector3(9, 0, 0);
function tick(t, people, moving = false) {
  let region;
  renderer.shadowMap.needsUpdate = moving || !t;
  draw(() => {
    if (renderer.shadowMap.needsUpdate && map.scissorTest) region = map.scissor.clone();
    renderer.shadowMap.needsUpdate = false;
  }, visitor, t, moving, people);
  assert.equal(map.scissorTest, false);
  return region;
}
// #person, stationary visitor. The walking NPC is outside the visitor's patch.
tick(0, [npc]);
const first = tick(.016, [npc]);
assert.ok(first && first.x + first.z > 700, 'refresh the patrol even when the visitor stands still');
npc.x = -8;
const second = tick(.032, [npc], true);
assert.ok(second.x < 320 && second.x + second.z > 700, 'erase the previous shadow too');
const last = tick(.048, []);
assert.ok(last && last.x < 320);
assert.equal(tick(.064, []), undefined);
assert.equal(draw.stats.full, 1);
assert.equal(draw.stats.region, 3);
