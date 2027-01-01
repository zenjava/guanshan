const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {PerspectiveCamera,Scene,Vector3}=require('three');
const fixture={exports:{}};
const entry=buildSync({
  stdin:{resolveDir:process.cwd(),contents:`
    export * from './src/features/skills/storage/sky-skills.js';
    export {createSkyCombat} from './src/features/sky/application/sky-combat.js';
    export {createSkillSession} from './src/features/skills/application/skill-session.js';
    export {createVillageShortcuts,shortcutScope} from './src/app/input/village-shortcuts.js';
  `},write:false,bundle:true,platform:'node',external:['three'],
}).outputFiles[0].text;
const store=new Map([['guanshan.keyboard.v1',JSON.stringify({map:['Shift+Digit2']})]]);
global.localStorage={
  getItem:key=>store.get(key)??null,
  setItem:(key,value)=>store.set(key,value),
};
new Function('module','exports','require',entry)(fixture,fixture.exports,require);
const s=fixture.exports;
assert.deepEqual(s.availableSkySkills().map(skill=>skill.id),['rulai','xianglong']);
assert.equal(s.useSkySkill(s.getSkySkill('ziya')),false);
assert.equal(s.useSkySkill({...s.getSkySkill('rulai'),cooldown:0}),false);
assert.equal(s.useSkySkill(s.getSkySkill('xianglong')),true);
assert.equal(s.currentSkySkill().id,'rulai');
assert.ok(s.skyRemaining('xianglong')>0);
assert.equal(s.useSkySkill(s.getSkySkill('xianglong')),false);
assert.equal(s.useSkySkill(s.getSkySkill('rulai')),true);
s.tickSkySkills(6);
assert.equal(s.skyRemaining('rulai'),0);
assert.ok(s.skyRemaining('xianglong')>0);
s.tickSkySkills(1);
for (const book of s.SKY_SKILLS) {
  const count=s.availableSkySkills().length;
  s.awardSkyBook(book.id);
  assert.equal(s.availableSkySkills().length,count);
  assert.equal(s.useSkySkill(book),false);
  assert.equal(s.learnSkySkill(book.id),true);
  assert.equal(s.availableSkySkills().length,count+1);
}
assert.equal(s.availableSkySkills().length,17);
s.equipSkySkill('rulai');
const before=JSON.stringify([...store.entries()]);
for(const skill of s.availableSkySkills())assert.equal(s.useSkySkill(skill),true);
assert.equal(JSON.stringify([...store.entries()]),before);
assert.equal(s.currentSkySkill().id,'rulai');
s.tickSkySkills(99);

// The sparring arena buffers a direct spell, then spends its own cooldown
// only when the existing animation reaches release.
const scene=new Scene(),camera=new PerspectiveCamera(45,1,.1,250);
camera.position.set(0,5,10);camera.lookAt(0,0,0);camera.updateMatrixWorld();
const actor=()=>({position:new Vector3(),speed:0});
const duel=s.createSkyCombat({scene,camera,player:actor(),opponent:actor()});
assert.ok(duel.start('ziya'));
duel.update(.1,{cast:'xianglong'});
assert.equal(s.skyRemaining('xianglong'),0);
duel.update(.2);duel.update(.15);
assert.ok(s.skyRemaining('xianglong')>0);
assert.equal(duel.status.lastCast,'xianglong');
assert.equal(duel.status.skill.id,'rulai');
assert.equal(duel.status.castCd,0);
duel.dispose();

const keys=s.createVillageShortcuts();
assert.equal(keys.label('map'),'⇧ 2');
assert.equal(keys.label('spell:xianglong'),'');
assert.equal(keys.set('spell:xianglong','Shift+Digit7').swap,true);
assert.equal(keys.set('spell:xianglong','Shift+Digit7',0,true).saved,true);
assert.equal(keys.action({code:'Digit7',shiftKey:true},'rides'),'spell:xianglong');
keys.reset();
const armed=s.shortcutScope({mode:5,equipment:{travellingGear:{form:{basic:{}}}}});
assert.equal(keys.action({code:'KeyJ'},armed),'basic');
assert.equal(keys.action({code:'KeyJ',shiftKey:true},armed),'map');
assert.equal(keys.action({code:'KeyK',shiftKey:true},armed),'jump');
assert.deepEqual(keys.keys('jump',armed),['Shift+KeyK']);
assert.equal(keys.label('map',armed),'⇧ J');
assert.equal(keys.set('map','Comma',1).saved,true);
assert.equal(keys.label('map',armed),'⇧ J / ,');
assert.equal(keys.label('map','walk'),'J / ,');
assert.equal(keys.action({code:'Comma'},armed),'map');
assert.equal(keys.set('map',null,1).saved,true);
assert.equal(keys.action({code:'KeyK'},'walk'),'jump');
assert.equal(keys.action({code:'KeyK'},'rides:armed'),'weaponSkill');
assert.equal(keys.action({code:'KeyK',shiftKey:true},'rides:armed'),'mode:rides:K');
assert.equal(keys.set('basic','KeyK').swap,true);
assert.equal(keys.set('basic','KeyK',0,true).saved,true);
assert.equal(keys.action({code:'KeyK'},armed),'basic');
assert.equal(keys.action({code:'KeyJ'},armed),'weaponSkill');
assert.equal(keys.action({code:'KeyJ',shiftKey:true},armed),'map');
assert.equal(s.createVillageShortcuts().action({code:'KeyK'},armed),'basic');

const calls=[];
const shared=s.createSkillSession({
  duel:{castSkill:id=>calls.push('arena:'+id)},journey:{castSkill:id=>calls.push('sky:'+id)},
  journeys:{cave:{active:false}},activities:{active:false},coastStage:()=>({origin:'boat'}),
});
shared.castSkill('arena','jing');shared.castSkill('fight','yang');
assert.deepEqual(calls,['arena:jing','sky:yang']);
assert.equal(shared.getStage('hunt').origin,'boat');
console.log('17 招掌握校验、独立冷却与存档、天宫出招、跨场景路由和 J/K 冲突交换通过');
