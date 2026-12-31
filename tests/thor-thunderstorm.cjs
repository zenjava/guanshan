const assert = require('node:assert/strict');
const {buildSync} = require('esbuild');
const {PerspectiveCamera, Scene, Vector3} = require('three');

const {outputFiles} = buildSync({
  stdin:{resolveDir:process.cwd(), contents:`
    export {createClimate} from './src/world/weather/application/physics.js';
    export {lightningSystem} from './src/world/weather/application/climate-lightning.js';
    export {createMapPeople,nearestMaskedTarget} from './src/features/people/application/village-people.js';
    export {thunderstorm} from './src/features/characters/domain/characters.js';
  `},
  write:false, bundle:true, platform:'node', format:'cjs', external:['three'],
});
const fixture = {exports:{}};
new Function('module','exports','require',outputFiles[0].text)(fixture,fixture.exports,require);
const {createClimate,lightningSystem,createMapPeople,nearestMaskedTarget,thunderstorm} = fixture.exports;
const scene = new Scene(), sky = new Scene(), camera = new PerspectiveCamera();
let position = 0;
const people = createMapPeople({scene,camera,landingAt:() => new Vector3(++position * 5,0,0)});
people.update(1,'village',new Vector3(),0);
assert.equal(people.status.length,8);

const climate = createClimate();
Object.assign(climate.target,{cloud:.823,rate:2,wind:1.6});
const air = {uFlash:{value:0},uStrikeCloud:{value:new Vector3()},uStrikePoint:{value:new Vector3()}};
let wall = 0, dangers = 0;
const events = [], skyEnemy = new Vector3(7,1.1,8);
const lightning = lightningSystem(scene,climate,air,{
  camera, clock:() => wall, deliver:event => events.push(event),
  danger:() => ({prepare(){dangers++;},cancel(){},hit(){assert.fail('skill struck its caster');}}),
  strikeEnemy:(stage,from) => stage === sky ? skyEnemy : nearestMaskedTarget(stage,from)?.strike(),
});
const frame = (stage,seconds) => {
  for(let i=0;i<seconds*10;i++) {
    wall+=.1;
    lightning.stormFrame(stage,camera);
  }
};
assert.equal(thunderstorm.seconds,30);
climate.setStormOverride(true);
assert.deepEqual([climate.state.storm,climate.state.rainRate,climate.state.rain],[1,20,1]);
assert.equal(climate.target.storm,0);
for (let i=0;i<4;i++) {
  // Natural and manually triggered bolts share the same valid targets.
  frame(scene,.1);
  lightning.trigger();
  frame(scene,3.4);
}
assert.equal(people.status.filter(p=>p.kind==='masked' && p.downAt!==null).length,4);
assert(people.status.filter(p=>p.kind==='civilian').every(p=>p.downAt===null));
assert.equal(events.length,4);
frame(scene,10);
assert.equal(lightning.trigger(),false);
assert.equal(events.length,4,'no random strike when the scene has no enemies');
frame(sky,2);
assert.deepEqual(air.uStrikePoint.value.toArray(),skyEnemy.toArray());
assert.equal(events.length,5);
const snow = new Scene();
const mountainPeople = createMapPeople({
  scene:snow, camera, landingAt:() => new Vector3(-5,0,0), perKind:1,
});
mountainPeople.update(2,'snow',new Vector3(),0);
assert(nearestMaskedTarget(snow,camera.position));
assert(!nearestMaskedTarget(scene,camera.position));
mountainPeople.dispose();
assert(!nearestMaskedTarget(snow,camera.position));
assert(events.every(e=>e.hostile && !e.person));
assert.equal(dangers,0);
climate.setStormOverride(false);
lightning.clear();
assert.equal(air.uFlash.value,0);
assert.deepEqual([climate.state.cloud,climate.state.rainRate,climate.state.wind,climate.state.storm],[.823,2,1.6,0]);
assert(!sky.getObjectByName('雷雨 · 空间放电通道'));
climate.target.storm=1;
for(let i=0;i<100;i++){wall+=.1;lightning.update();}
assert(dangers>0 && events.some(e=>!e.hostile),'ordinary thunderstorms resume their own targeting');
console.log('即时暴雨、天气恢复、黑衣人筛选、跨场景定向落雷和自然雷雨回归通过');
