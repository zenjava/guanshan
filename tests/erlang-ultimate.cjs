const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const { Object3D, Scene, Vector3 } = require('three');

const bundle = buildSync({
  stdin: {
    contents: `
      export { erlangUltimate } from './src/features/arena/application/erlang-ultimate.js';
      export { arenaCraterDepth } from './src/features/arena/domain/arena-craters.js';
    `,
    resolveDir: process.cwd(),
  },
  bundle:true, platform:'node', format:'cjs', external:['three'], write:false,
}).outputFiles[0].text;
const fixture = { exports:{} };
new Function('module', 'exports', 'require', bundle)(fixture, fixture.exports, require);
const { erlangUltimate, arenaCraterDepth } = fixture.exports;

const enemy = (id, x, z, hp = 100) => ({ id, hp, p:new Vector3(x, 0, z) });
const moving = enemy('moving', 0, 11);
const people = [moving, enemy('boundary', 8, 11, 9), enemy('second', 16, 2), enemy('third', 27, 0),
  enemy('outside', 8.01, 11)];
const opponents = {
  people,
  get remaining() { return people.filter(enemy => enemy.hp > 0).length; },
  hurt(enemy, damage) {
    enemy.hp -= damage;
    return { id:enemy.id, hit:true, hp:enemy.hp };
  },
};
const walker = {
  airborne:false, firstPerson:true, position:new Vector3(),
  vault() { return this.airborne = true; },
  setCombatView(first) { this.firstPerson = first; },
  setCombatGiant(size, hover) { this.size = size; this.hover = hover; },
  strike(form) { this.attackForm = form; },
  clearStrike() { this.attackForm = null; },
  faceView() {},
};
const scene = new Scene(), model = new Object3D();
scene.add(model);
const terrain = { baseGround:() => 0, ground:(x,z) => 0 - arenaCraterDepth(x,z) };
let impacts = 0, result;
const ultimate = erlangUltimate({
  scene, terrain, walker, opponents, announce() {}, impact() { impacts++; },
});
const advance = seconds => {
  for (let i = 0; i < Math.round(seconds / .01); i++) ultimate.update(.01);
};

assert(ultimate.start(model, value => { result = value; }));
assert(!walker.firstPerson);
advance(.75);
assert.equal(ultimate.status.launched, 1);
assert.equal(walker.size, 9);
assert(walker.hover);
moving.p.x = 3;
advance(.5);
assert.equal(ultimate.status.craters[0].center[0], 3);
assert.equal(ultimate.status.craters[0].radius, 5);
assert.equal(moving.hp, 0);
assert.equal(people[1].hp, 0, 'the exact edge is included');
assert.equal(people[4].hp, 100, 'enemies just outside the first crater survive it');
assert.equal(terrain.ground(3,11), -1.35);
assert.equal(terrain.ground(8.01,11), 0);
advance(1.7);
assert.equal(ultimate.status.launched, 6);
assert.equal(ultimate.status.heavyVolleys, 1);
assert(impacts >= 3);
advance(7.04);
assert(ultimate.casting);
assert.equal(ultimate.status.launched, 18);
assert.equal(ultimate.status.heavyVolleys, 3);
assert.equal(impacts, 18, 'the ground barrage continues after the last enemy is gone');
assert(walker.airborne && walker.hover);
advance(.01);
assert(walker.firstPerson);
assert.equal(walker.size, 1);
assert(!walker.hover);
assert.equal(result.elapsed, 10);
assert(result.hits.length >= 3);
assert(!ultimate.start(model, () => {}), 'the cooldown prevents a second cast');
advance(12);
assert.equal(ultimate.status.craters.length, 0);
assert.equal(terrain.ground(3,11), 0, 'expired craters restore the ground');
advance(6);
walker.airborne = false;
people[3].hp = 100;
assert(ultimate.start(model, value => { result = value; }));
advance(1.2);
ultimate.clear(true);
assert.equal(result, null);
assert.equal(ultimate.status.craters.length, 0);
assert.equal(ultimate.cooldown, 0);
assert.equal(walker.size, 1);
assert(!walker.hover);
assert(!scene.getObjectByName('法天象地 · 剑气'));
console.log('Homing, 5 m crater, lethal hits, 10 s giant form, three heavy volleys and cleanup passed');
