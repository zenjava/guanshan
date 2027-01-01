const assert = require('node:assert/strict');
const {PerspectiveCamera, Scene, Vector3} = require('three');
const {outputFiles} = require('esbuild').buildSync({
  stdin:{resolveDir:process.cwd(), contents:`
    export {createThorStorm} from './src/features/characters/application/thor-storm.js';
    export {thunderAt} from './src/features/characters/application/thunder-cue.js';
    export {hammerLightning} from './src/features/equipment/rendering/hammer-lightning.js';
  `},
  write:false, bundle:true, platform:'node', format:'cjs', external:['three'],
});
const fixture={exports:{}};
new Function('module','exports','require',outputFiles[0].text)(fixture,fixture.exports,require);
const {createThorStorm,thunderAt,hammerLightning}=fixture.exports;
const scene=new Scene(), other=new Scene(), camera=new PerspectiveCamera();
camera.position.set(0,1.4,8);
camera.lookAt(0,1.4,0);
camera.updateMatrixWorld();
const source=new Vector3(-9,1.4,-4);
const near=thunderAt('charge',source,camera,340);
assert.equal(near.distance,15);
assert.equal(near.delay,15/340);
assert(near.pan<-.5);
camera.lookAt(0,1.4,16);
camera.updateMatrixWorld();
assert(thunderAt('charge',source,camera).pan>.5);

const cue=[],flash=[];
let ends=0,soft=false,restored=0;
const storm=createThorStorm({
  target:()=>null,cue:detail=>cue.push(detail),
  weather:{
    localStorm:s=>s===other, softLightning:()=>soft, soundSpeed:()=>340,
    endStorm(){ends++;},
    setStormLight(head,foot,power){flash.push({head,foot,power});},
  },
});
function step(seconds) {storm.advance(seconds);storm.frame(scene,camera);}
const stage={scene,camera,origin:new Vector3(),hammerTip:point=>point.set(.24,1.8,.6),launch:()=>({glow(){},restore(){restored++;}})};
storm.start(stage);
step(.84);
const mesh=scene.getObjectByName('雷神 · 分叉先导与回击');
assert(mesh.visible && mesh.geometry.instanceCount>280);
assert.equal(storm.status.hits,0);
assert.deepEqual(cue,[{thor:'begin',independent:false}]);
step(.062);
assert.equal(cue[1].thor,'charge');
assert.equal(cue[1].delay,cue[1].distance/340);
assert(flash.at(-1).power>.4);
assert(flash.at(-1).head.y>flash.at(-1).foot.y+100);
const age=storm.status.age;
for(let i=0;i<64;i++)step(0);
assert.equal(storm.status.age,age);
assert.equal(cue.length,2);
soft=true;
step(2.77);
assert.equal(cue[2].thor,'cloud');
assert(cue[2].distance>100 && cue[2].delay>.28);
assert(flash.at(-1).power>0 && flash.at(-1).power<=.086);
assert.equal(restored,1);
step(30-storm.status.age);
assert.equal(cue.at(-1).thor,'end');
assert.equal(storm.status.phase,'finished');
assert.equal(ends,1);assert.equal(restored,1);
assert.equal(scene.children.length,0);
storm.start({...stage,scene:other});
assert(cue.at(-1).independent);
storm.frame(other,camera);
storm.frame(scene,camera);
assert.equal(ends,2);
assert.equal(restored,2);
assert.equal(other.children.length,0);
assert.equal(cue.at(-1).thor,'end');

for(const gold of [false,true]){
  const hammer=hammerLightning(scene,(x,z)=>new Vector3(x,.15*x,z),10,null,gold);
  const bolt=scene.getObjectByName('雷神之锤 · 放电通道');
  assert(bolt.geometry.instanceCount>460 && bolt.geometry.instanceCount<=832);
  const level=bolt.material.uniforms.uFlash.value;
  hammer.fade(.17);
  assert(bolt.material.uniforms.uFlash.value<level);
  assert.equal(scene.getObjectByName('雷击 · 地面水雾与电火花').geometry.drawRange.count,70);
  hammer.dispose();
  assert.equal(scene.children.length,0);
}
console.log('雷暴声程、方位、真实分叉、柔和雷光、空场零伤、暂停、切场和锤击回收通过');
