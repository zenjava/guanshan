const assert = require('node:assert/strict');
const {buildSync} = require('esbuild');
const {Group,PerspectiveCamera,Scene,Vector3} = require('three');

const fixture={exports:{}};
const code=buildSync({
  stdin:{resolveDir:process.cwd(),contents:`
    export {forms,divineWeapons,formById,sampleForm} from './src/features/equipment/domain/forms.js';
    export {startFormSkill,advanceFormSkill,formZoneContains} from './src/features/equipment/domain/form-skills.js';
    export {formSkillEffects} from './src/features/equipment/rendering/form-skill-effects.js';
    export {createStageCombat} from './src/features/skills/application/stage-combat.js';
    export {skyWeapons} from './src/features/sky/application/sky-weapons.js';
  `},
  write:false,bundle:true,platform:'node',format:'cjs',external:['three'],
}).outputFiles[0].text;
new Function('module','exports','require',code)(fixture,fixture.exports,require);
const {forms,divineWeapons,formById,sampleForm,startFormSkill,advanceFormSkill,
  formZoneContains,formSkillEffects,createStageCombat,skyWeapons}=fixture.exports;

const scene=new Scene(), origin=new Vector3(), camera=new PerspectiveCamera();
const effects=formSkillEffects(scene,(x,z)=>Math.sin(x+z)*.53);
assert.equal(forms.length,18);
assert.equal(new Set(forms.map(f=>f.basic.action)).size,18);
assert(divineWeapons.every(f=>!f.basic));
for(const skill of forms){
  const basic=skill.basic;
  assert(basic.isBasic && basic.action!==skill.action && basic.seconds<skill.seconds);
  assert.equal(basic.id,skill.id);
  assert.equal(basic.grip,skill.grip);
  assert.equal(basic.tip,skill.tip);
  assert.deepEqual(sampleForm(basic,0,[]),sampleForm(skill,0,[]));
  assert.deepEqual(sampleForm(basic,1,[]),sampleForm(skill,1,[]));
  assert.equal(sampleForm(basic,basic.impact,[])[1],0);
  assert.equal(basic.skill.pulses.length,1);
  const pulse=basic.skill.pulses[0];
  assert(pulse.damage>0 && pulse.damage<skill.skill.pulses.reduce((s,p)=>p.damage+s,0));
  assert.equal(pulse.zones.length,1);
  const cast=startFormSkill(basic,origin,Math.PI/2);
  const near=new Vector3(basic.reach-.02,0,0);
  assert(formZoneContains(cast,pulse.zones[0],near));
  assert(!formZoneContains(cast,pulse.zones[0],new Vector3(basic.reach+.02,0,0)));
  assert(!formZoneContains(cast,pulse.zones[0],new Vector3(-1,0,0)));
  assert(!advanceFormSkill(cast,basic.impact-.01,()=>assert.fail('early contact')));
  assert(advanceFormSkill(cast,basic.impact,p=>effects.show(cast,p)));
  assert(!scene.getObjectByName('兵器 · 火星'),'no hit sparks on a missed short attack');
  assert(!scene.getObjectByName('兵器 · 刃光'),'skill waves must not play for a basic attack');
  advanceFormSkill(cast,1,()=>assert.fail('duplicate contact'));
  effects.show(cast,pulse,null,[{point:near}]);
  assert(scene.getObjectByName('兵器 · 火星').parent.position.equals(near));
  effects.clear();
  assert.equal(scene.children.length,0);

  // Simulate one long frame crossing all pulses. Each lane lives at the
  // rotation and offset used by the hit query, including angled double hooks.
  const full=startFormSkill(skill,new Vector3(1,0,3),-.43);
  assert(advanceFormSkill(full,1,p=>effects.show(full,p)));
  const zones=skill.skill.pulses.flatMap(p=>p.zones);
  const waves=scene.children.filter(n=>n.name==='兵器 · '+skill.action);
  assert.equal(waves.length,zones.length,skill.id);
  for(const [i,wave] of waves.entries()){
    const z=zones[i], a=full.heading+(z.angle??0);
    assert.equal(wave.rotation.y,a);
    assert(Math.abs(wave.position.x-1-(z.side??0)*Math.cos(a)-(z.ahead??0)*Math.sin(a))<1e-6);
    assert(wave.getObjectByName('兵器 · 刃光'));
  }
  for(const dt of [.01,.11,.19]){
    effects.update(dt);
    scene.traverse(node=>{
      if(node.geometry)assert(node.geometry.attributes.position.array.every(Number.isFinite),skill.id);
    });
  }
  effects.update(1);
  assert.equal(scene.children.length,0,'all zone meshes retired');
}

const spear=formById.get('qiang');
const gear={
  form:spear,kind:'knife',cooldown:0,model:new Group(),skills:{},specs:{},attach(){},detach(){},
  spendForm(move){if(this.cooldown || this.form.id!==move.id)return false;this.cooldown=move.seconds;return true},
  tickWeapon(dt){this.cooldown=Math.max(0,this.cooldown-dt)},
};
const stage={scene,camera,origin,yaw:0,mode:'cave',projection:true,tickWeapon:true};
const targets=[1.4,5,1.8].map((z,i)=>({
  id:i,hp:100,p:new Vector3(0,0,z),exposed:()=>i!==2,
  hurt(from,power){this.hp-=power;return {hit:true}},
}));
const portable=createStageCombat({
  walker:{avatar:'default',animal:''},equipment:{travellingGear:gear},targets:()=>targets,notice(){},
});
assert(portable.use('basic',stage));
assert(!portable.use('weapon',stage));
portable.frame(1,stage);
assert.deepEqual(targets.map(t=>t.hp),[77,100,100]);
assert(portable.use('weapon',stage));
portable.frame(1,stage);
assert.deepEqual(targets.map(t=>t.hp),[21,44,100]);
assert(portable.use('basic',stage));
gear.form=formById.get('jian');
portable.frame(1,stage);
assert.deepEqual(targets.map(t=>t.hp),[21,44,100],'switching weapons cancels a pending hit');
portable.frame(.02,{...stage,scene:new Scene()});
assert.equal(scene.children.length,0);

gear.form=spear;
const dealt=[];
const opponent={position:new Vector3(0,0,5)};
const sky=skyWeapons({
  camera,scene,gear,player:{position:origin,heading:0,defeat:0},opponent,
  combat:{canUseGear:true,status:{phase:'fight'},strike(power){dealt.push(power);return true}},
  grip:new Group(),sword:new Group(),people:{strikeForm(){return []}},palace:{floorAt(){return 0}},
});
function frame(dt){
  gear.tickWeapon(dt);
  sky.update(dt,0,true,false,0,0,{});
  sky.afterPose(dt);
}
sky.enter();
frame(.01);
assert(sky.formAction('basic',0));
assert.equal(sky.status.move,spear.basic.action);
assert(!sky.formAction('weapon',0));
frame(1);
assert.equal(dealt.length,0);
assert(sky.action('weapon',0));
frame(1);
opponent.position.z=1.5;
assert(sky.action('basic',0));
frame(1);
assert.deepEqual(dealt,[56*.61,23*.61]);
assert.equal(sky.status.hits,2);
sky.leave();
assert(!sky.formAction('weapon',0));
assert.equal(scene.children.length,0);
console.log('十八件兵器普攻与技能、命中帧、范围特效、换装中断、跨场景和天宫擂台判定通过');
