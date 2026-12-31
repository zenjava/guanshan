const assert = require('node:assert/strict');
const {buildSync} = require('esbuild');
const {PerspectiveCamera, Scene, Vector3} = require('three');

const {outputFiles} = buildSync({
  stdin:{resolveDir:process.cwd(), contents:`
    export {createClimate} from './src/world/weather/application/physics.js';
    export {lightningSystem} from './src/world/weather/application/climate-lightning.js';
    export {createMapPeople,nearestMaskedTarget} from './src/features/people/application/village-people.js';
    export {thunderstorm} from './src/features/characters/domain/characters.js';
    export {createThorStorm} from './src/features/characters/application/thor-storm.js';
  `},
  write:false, bundle:true, platform:'node', format:'cjs', external:['three'],
});
const fixture = {exports:{}};
new Function('module','exports','require',outputFiles[0].text)(fixture,fixture.exports,require);
const {createClimate,lightningSystem,createMapPeople,nearestMaskedTarget,thunderstorm,createThorStorm} = fixture.exports;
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
  camera, clock:() => wall, deliver:event => events.push({...event,at:wall}),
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
frame(sky,4.2);
assert.deepEqual(air.uStrikePoint.value.toArray(),skyEnemy.toArray());
const sustained = events.slice(4);
assert.equal(sustained.length,4);
for(let i=1;i<sustained.length;i++) assert(Math.abs(sustained[i].at-sustained[i-1].at-1)<.0001);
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

const castScene = new Scene();
const victims = Array.from({length:12},(_,id) => ({
  id, hits:0, point:new Vector3(id + 3,1.2,4),
}));
let now=0, thunders=0;
const storm = createThorStorm({
  clock:() => now,
  thunder:() => thunders++,
  target(stage,from,excluded,range) {
    assert.equal(stage,castScene);
    assert.equal(range,55);
    const victim = victims.find(victim => !excluded.has(victim.id));
    if (!victim) return null;
    return {id:victim.id,strike() { victim.hits++; return victim.point; }};
  },
});
storm.start({scene:castScene,camera,origin:new Vector3(),yaw:0});
assert(storm.frame(castScene,camera));
now=.7;
assert(storm.frame(castScene,camera));
const actor=castScene.getObjectByName('雷神 · 腾空施法');
assert(actor.position.y>5);
assert.equal(storm.status.launched,0);
for(let i=71;i<=210;i++) {
  now=i/100;
  storm.frame(castScene,camera);
}
assert.equal(storm.status.launched,10);
assert.equal(storm.status.hits,10);
assert(victims.slice(0,10).every(victim=>victim.hits===1));
assert(victims.slice(10).every(victim=>victim.hits===0));
assert.equal(thunders,1);
assert(!castScene.getObjectByName('雷神 · 透明巨像').visible);
assert.equal(castScene.getObjectByName('雷神 · 十米蓝光').geometry.parameters.width,20);
now=3;
assert(!storm.frame(castScene,camera));
assert(storm.status.spirit);
assert(castScene.getObjectByName('雷神 · 透明巨像').position.z<0);
now=29;
storm.frame(castScene,camera);
assert(storm.status.spirit);
now=30;
assert(!storm.frame(castScene,camera));
assert(!castScene.getObjectByName('雷暴天气 · 雷神升空'));
let reset=0, power;
storm.start({scene:castScene,camera,origin:new Vector3(),launch:()=>({
  glow(value){power=value;}, restore(){reset++;},
})});
now=33.5;
storm.frame(castScene,camera);
assert(power>0);
assert.equal(reset,1);
storm.frame(sky,camera);
assert.equal(power,0);
assert.equal(reset,1);
assert(!castScene.getObjectByName('雷暴天气 · 雷神升空'));
console.log('起飞顺序、十个不重复目标、每秒落雷、十米光环、透明巨像与切场清理通过');
