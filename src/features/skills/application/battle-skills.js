import {keyHint} from '../../../engine/platform/browser/keyboard-bindings.js';
import {createSpellDock} from '../ui/spell-dock.js';
import { makeSkillPicker } from '../ui/skill-picker.js';
import { currentSkySkill, skyRemaining, tickSkySkills, readSkySkills, availableSkySkills, learnedSkySkill, PALM_ARTS } from '../storage/sky-skills.js';
import { createOutdoorSkills } from './outdoor-skills.js';
import { animalForms, characters, thunderstorm } from '../../characters/domain/characters.js';
import { formById, goldenStaff, erlangSpear } from '../../equipment/domain/forms.js';
import { createStageCombat } from './stage-combat.js';

// These two scenes already own their combat input and damage queues. All
// other playable scenes use the same travelling cast controller.
const nativeSpells=mode=>mode==='arena'||mode==='fight';
const mounted=new Set(['ride','dragon','dragon-hunt','range']);
const separateClock=new Set(['lake','deep','ski','lookout','court','cave','raft','race','drift']);
export function createBattleSkills({scene,camera,canvas,walker,terrain,wildlife,birds,people,
  equipment,notice,session,summonStorm,stageEnemies,settings}){
  const {getMode,getStage,timers}=session;
  const gear=equipment.travellingGear;
  const portable=createStageCombat({walker,equipment,targets:stageEnemies,notice:announce,selectShape:session.selectShape});
  const picker=makeSkillPicker(restore,castBlade,loadout,cast,settings);
  const actionKeys={BracketLeft:'weapon',BracketRight:'hero',Period:'transform',KeyN:'ultimate'};
  let from='',outdoor,lastMode='',timer=0,feedbackTime=0;
  function announce(msg){
    if(session.hint(msg))return;
    if(lastMode!=='hunt' && !separateClock.has(lastMode))return notice(msg);
    dock.announce(msg);feedbackTime=1.4;
  }
  function restore(){
    const mode=from;
    from='';
    session.resume(mode);
    draw(getMode());
  }
  function invoke(action, slot = session.combatStage(), animal) {
    if(!slot)return false;
    if(action==='weather')return tryStorm(session.weatherStage());
    if((action==='basic'||action==='weapon') && gear.form?.basic) {
      if(slot.formAction)return slot.formAction(action);
      if(slot.nativeWeapon)return equipment.attack(action);
    }
    if(slot.nativeArena&&['hero','ultimate','transform'].includes(action))return session.arenaAction(action,animal);
    if(action==='weapon'&&gear.kind==='sword')return castBlade(1);
    if(action==='weapon'&&slot.nativeWeapon)return equipment.attack();
    return portable.use(action,slot,animal);
  }
  function tryStorm(stage) {
    if(!stage || !summonStorm(thunderstorm.seconds,stage))return false;
    announce(thunderstorm.name+' · '+thunderstorm.seconds+' 秒');
    return true;
  }
  function actionsFor(slot) {
    const actions=[];
    const avatar=walker.avatar,hero=characters[avatar],form=gear.form;
    const cooldown=id=>slot.nativeArena?session.arenaCooldown(id):portable.cooldown(id);
    const add=(action,name,id=action,time=0)=>actions.push({action,name,binding:id,key:keyHint(id),cooldown:time});
    if(form?.basic) {
      add('basic',form.basic.action||'普攻','basic',gear.cooldown);
      add('weapon',form.action,'weaponSkill',gear.cooldown);
    } else if(gear.kind!=='none' && gear.kind!=='sword') {
      add('weapon',form===goldenStaff?'普攻':form?.action??gear.specs[gear.kind]?.action,'weapon',gear.cooldown);
    }
    if(hero.ability) add('hero',avatar==='wukong'?'毫毛分身':hero.ability,'hero',cooldown(avatar==='yang'?'erlang':avatar));
    if(avatar==='thor')add('weather',thunderstorm.name);
    if(avatar==='wukong')add('transform','七十二变');
    if(form===goldenStaff || (form===erlangSpear && avatar!=='yang')){
      const shared=mounted.has(slot.mode)||['lake','deep','walk','fight','overlook','panorama'].includes(slot.mode);
      add('ultimate',form===goldenStaff?'擎天镇山':'法天象地',shared?'ultimateShared':'ultimate',cooldown(form.id));
    }
    return actions;
  }
  function loadout(slot) {
    if(!slot || slot.nativeArena)return null;
    const actions=actionsFor(slot);
    return {avatar:walker.avatar,animal:walker.animal,weapon:equipment.selection,
      characters:Object.entries(characters).map(([id,x])=>[id,x.name]),
      weapons:[['none','空手'],...Object.entries(gear.specs).map(([id,x])=>[id,x.name]),
        ...[...formById].map(([id,x])=>[id,x.name])],
      shapes:walker.avatar==='wukong'?[['','恢复本体'],...Object.entries(animalForms)]:null,
      changeHero:session.selectAvatar, changeWeapon:gear.select,
      changeShape:id=>invoke('transform',undefined,id),
      actions, invoke,
      reload:gear.specs[gear.kind]?.capacity ? gear.reload : null,
    };
  }
  function open(){
    if(picker.visible)return;
    const mode=getMode();
    if(!mode)return;
    from=mode;
    const slot=session.combatStage();
    portable.cancelCharge();
    const paused=session.pause(mode);
    picker.open({
      timers,slot,
      switchGear:mode!=='walk'&&mode!=='fight'&&equipment.kind!=='sword',
      blocked:mode==='arena'&&paused?'请先继续对战':'',
    });
  }
  function launch(mode,index,skill){
    switchStage(mode);
    const stage=getStage(mode),provider=mounted.has(mode)?session.provider:undefined;
    outdoor??=createOutdoorSkills({scene:stage?.scene||scene,camera:stage?.camera||camera,walker,terrain,wildlife,birds,
      people:stage?.people ?? (!stage?.scene || stage.scene===scene ? people : null),
      notice:announce});
    return index ? outdoor.blade(mode,provider,stage,index,timers) : outdoor.cast(mode,provider,stage,skill);
  }
  // Quick sword buttons are one-shot actions. They never change the equipped
  // book, or bind Q/E/X over flight, movement or vehicle controls.
  function castBlade(index){
    const mode=getMode();
    if(!mode||picker.visible||!timers.ready(index-1))return;
    if(session.castBlade(mode,index))return;
    if(equipment.kind!=='sword'&&!equipment.travellingGear.select('sword'))return;
    launch(mode,index);
  }
  function cast(id){
    const mode=getMode();
    if(!mode||picker.visible||!session.combatStage())return false;
    const skill=id?learnedSkySkill(id):currentSkySkill();
    if(!skill){
      announce('尚未掌握此招，可在技能面板查看获取方式');
      return false;
    }
    if(skyRemaining(skill.id)>0){
      announce(skill.name+' · 冷却 '+skyRemaining(skill.id).toFixed(1)+' 秒');
      return false;
    }
    const fired=nativeSpells(mode)?session.castSkill(mode,skill.id):launch(mode,null,skill);
    draw(mode);
    return fired;
  }
  const dock=createSpellDock({open,cast,castBlade,invoke,settings});
  function key(e,intent){
    if(picker.visible){
      e.stopImmediatePropagation();
      if(e.ctrlKey||e.metaKey||e.altKey)return true;
      if(e.code==='Escape'||e.code==='KeyO'){
        e.preventDefault();
        if(!e.repeat)picker.close();
      }else if(e.target?.tagName!=='SELECT' && picker.navigate(e.code))e.preventDefault();
      return true;
    }
    if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target?.isContentEditable||
      /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName))return false;
    const martial=intent==='basic'||intent==='weaponSkill';
    if(martial || intent==='ultimateShared' || intent?.startsWith('spell:') || intent?.startsWith('sword:') || intent?.startsWith('blade:')){
      const slot=session.combatStage();
      if(!slot)return false;
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat){
        if(martial)invoke(intent==='basic'?'basic':'weapon',slot);
        else if(intent==='ultimateShared')invoke('ultimate',slot);
        else if(intent.startsWith('spell:'))cast(intent.slice(6));
        else castBlade(Number(intent.slice(6)));
      }
      return true;
    }
    if(e.code==='KeyZ' && walker.avatar==='thor'){
      const stage=session.weatherStage();
      if(!stage)return false;
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat)tryStorm(stage);
      return true;
    }
    const action=actionKeys[e.code];
    if(action) {
      const slot=session.combatStage();
      if(!portable.supports(action,slot))return false;
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat && !(action==='weapon'&&portable.staffKey(slot,true,performance.now())))invoke(action,slot);
      return true;
    }
    if(e.code!=='KeyO'&&e.code!=='KeyY')return false;
    const mode=getMode();
    if(!mode||(e.code==='KeyY'&&nativeSpells(mode)))return false;
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat)(e.code==='KeyO'?open:cast)();
    return true;
  }
  function release(e) {
    if(e.code!=='BracketLeft' || !portable.charging)return false;
    const slot=session.combatStage();
    if(!slot || !portable.staffKey(slot,false,performance.now()))portable.cancelCharge();
    e.preventDefault();e.stopImmediatePropagation();
    return true;
  }
  function draw(mode){
    timer=.1;
    if(!mode||picker.visible)return dock.draw('');
    const slot=session.combatStage();
    if(!slot)return dock.draw('');
    dock.draw(mode,{
      skills:availableSkySkills(),primary:currentSkySkill()?.id,remaining:skyRemaining,
      actions:actionsFor(slot),timers,avatar:walker.avatar,gear:equipment.selection,
    });
  }
  function switchStage(mode){
    if(mode!==lastMode){
      outdoor?.clear();outdoor=null;
      dock.clear();feedbackTime=0;
      lastMode=mode;timer=0;
    }
  }
  function update(dt){
    const mode=getMode();
    switchStage(mode);
    if(!picker.visible)portable.frame(dt,dt>0?session.combatStage():null);
    if(mode&&!picker.visible&&dt>0){
      tickSkySkills(dt);
      if(separateClock.has(mode))timers.tick(dt);
      if(feedbackTime>0&&(feedbackTime-=dt)<=0)dock.clear();
      outdoor?.update(dt,mode);
    }
    if(timer<=0)draw(mode);
    else timer-=dt;
  }
  return {key,release,update,open,close:picker.close,prepareRender:portable.prepareRender,cancelInput:portable.cancelCharge,get visible(){return picker.visible},
    get status(){
      const saved=readSkySkills();
      return {...saved,mode:getMode(),open:picker.visible,selected:picker.visible?picker.selected:'',
        available:[...PALM_ARTS.map(s=>s.id),...saved.learned],
        blades:{cooldown:[...timers.cooldown],count:[...timers.count]},
        cooldowns:Object.fromEntries(availableSkySkills().map(s=>[s.id,skyRemaining(s.id)])),
        cooldown:skyRemaining(saved.equipped),outdoor:outdoor?.status,portable:portable.status};
    }};
}
