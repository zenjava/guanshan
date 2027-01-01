const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const { PerspectiveCamera, Scene, Vector3 } = require('three');

const code = buildSync({
  stdin:{resolveDir:process.cwd(),contents:`
    export {createStageCombat} from './src/features/skills/application/stage-combat.js';
    export {formById} from './src/features/equipment/domain/forms.js';
    export {arenaCraters} from './src/features/arena/domain/arena-craters.js';
  `},
  write:false,bundle:true,platform:'node',format:'cjs',external:['three'],
}).outputFiles[0].text;
const fixture={exports:{}};
new Function('module','exports','require',code)(fixture,fixture.exports,require);
const {createStageCombat,formById,arenaCraters}=fixture.exports;
const terrain=new Scene(), other=new Scene(), camera=new PerspectiveCamera();
camera.position.set(0,3,-7);
camera.lookAt(0,1.2,10);
camera.updateMatrixWorld();
const stage={scene:terrain,camera,origin:new Vector3(),yaw:0,mode:'ski',projection:true,wideView:true,tickWeapon:true};
const walker={avatar:'thor',animal:''};
let form, ammo=2, wait=0;
const gear={
  select(id){form=formById.get(id)??null;return true},
  get form(){return form},
  kind:'knife',
  specs:{knife:{action:'挥刀'},rifle:{action:'开火'}},
  spendForm(move){if(wait>0)return false;wait=move.seconds;return true},
  spend(){if(wait>0 || ammo<=0)return false;ammo--;wait=.2;return true},
  tickWeapon(dt){wait=Math.max(0,wait-dt)},
};
const enemies=Array.from({length:3},(_,i)=>({
  id:i,hp:100,p:new Vector3(i*.35,0,1+i*.55),
  hurt(from,damage){
    if(this.hp<=0)return {hit:false};
    this.hp-=damage;return {hit:true};
  },
}));
const portable=createStageCombat({
  walker, equipment:{travellingGear:gear},
  selectShape(id){walker.animal=id;return true},
  targets:slot=>slot.scene===terrain?enemies.slice():[],
  notice(){},
});
const advance=(seconds,slot=stage)=>{
  for(let i=0;i<Math.round(seconds*50);i++)portable.frame(.02,slot);
};

for(const [id,move] of formById){
  gear.select(id);
  assert(portable.use('weapon',stage),id);
  advance(Math.max(2,move.seconds+.3));
  assert.equal(portable.status.form,id);
}
assert(enemies.some(enemy=>enemy.hp<100));
gear.select('none');
assert(portable.use('weapon',stage));
advance(.55);
assert.equal(portable.status.name,'挥刀');
assert(!portable.supports('weapon',{...stage,nativeWeapon:true}));
gear.select('jingubang');
assert(portable.staffKey(stage,true,0));
assert(portable.staffKey(stage,false,850));
advance(1.2);
assert.equal(portable.status.name,'蓄力重击');
assert(portable.use('ultimate',stage));
advance(4.5);
assert.equal(portable.status.name,'擎天镇山');

for(const [id,name] of [['thor','雷神重砸'],['zoro','三刀流·裂风斩'],['wukong','毫毛分身、七十二变']]){
  walker.avatar=id;
  assert(portable.use('hero',stage),id);
  advance(1.6);
  assert.equal(portable.status.name,name);
}
assert(portable.use('transform',stage,'swallow'));
advance(.18);
assert.equal(walker.animal,'swallow');
assert(terrain.getObjectByName('swallow · 七十二变')?.visible);
const home=camera.position.clone(),orientation=camera.quaternion.clone();
for (const id of ['giantSquid','blueWhale','tigerShark']) {
  assert(portable.use('transform',stage));
  advance(.16);
  assert.equal(walker.animal,id);
  const model=terrain.getObjectByName(id+' · 七十二变');
  assert(model?.visible);
  const restore=portable.prepareRender(terrain,camera);
  if(id==='blueWhale')assert(camera.position.distanceTo(stage.origin)>27);
  restore();
  assert(camera.position.equals(home)&&camera.quaternion.equals(orientation));
}
const lake={...stage,mode:'deep',swimmer:{visible:true},swimSpeed:2};
advance(.16,lake);
const undo=portable.prepareRender(terrain,camera);
assert.equal(lake.swimmer.visible,false);
assert.equal(terrain.getObjectByName('tigerShark · 七十二变').position.y,0);
undo();
assert(lake.swimmer.visible);
assert(portable.use('transform',stage,''));
walker.avatar='yang';
assert(portable.use('hero',stage));
advance(3);
assert(terrain.getObjectByName('法天象地 · 剑气') || terrain.getObjectByName('法天象地 · 陨坑'));
const original=camera.position.clone();
const restore=portable.prepareRender(terrain,camera);
assert(!camera.position.equals(original));
restore();
assert(camera.position.equals(original));
assert.equal(arenaCraters.length,0,'a separate map never changes a live arena terrain cut');
advance(.1,{...stage,scene:other,mode:'cave'});
assert(!terrain.getObjectByName('跨场景技能 · 施法动作'));
assert(!terrain.getObjectByName('法天象地 · 剑气'));
gear.select('none');
gear.kind='rifle';
assert(portable.use('weapon',{...stage,scene:other,mode:'cave'}));
assert.equal(ammo,1);
assert(!portable.use('weapon',{...stage,scene:other,mode:'cave'}),'cooldown applies between maps');
console.log('跨场景英雄技能、21 套兵器、长按蓄力、弹药冷却和切图清理通过');
