import {createSpellDock} from '../ui/spell-dock.js';
import { makeSkillPicker } from '../ui/skill-picker.js';
import { currentSkySkill, skyRemaining, tickSkySkills, readSkySkills, PALM_ARTS } from '../storage/sky-skills.js';
import { createOutdoorSkills } from './outdoor-skills.js';
import { animalForms, characters, thunderstorm } from '../../characters/domain/characters.js';
import { formById, goldenStaff, erlangSpear } from '../../equipment/domain/forms.js';
import { createStageCombat } from './stage-combat.js';

// These two scenes already own their combat input and damage queues. All
// other playable scenes use the same travelling cast controller.
const canCast=mode=>!!mode&&mode!=='arena'&&mode!=='fight';
const mounted=new Set(['ride','dragon','dragon-hunt','range']);
const separateClock=new Set(['lake','deep','ski','lookout','court','cave','raft','race','drift']);
export function createBattleSkills({scene,camera,canvas,walker,terrain,wildlife,birds,people,
  equipment,notice,session,summonStorm,stageEnemies}){
  const {getMode,getStage,timers}=session;
  const gear=equipment.travellingGear;
  const portable=createStageCombat({walker,equipment,targets:stageEnemies,notice:announce,selectShape:session.selectShape});
  const picker=makeSkillPicker(restore,castBlade,loadout);
  const actionKeys={BracketLeft:'weapon',BracketRight:'hero',Period:'transform',KeyN:'ultimate'};
  let from='',outdoor,lastMode='',timer=0,feedbackTime=0;
  function announce(msg){
    if(session.hint(msg))return;
    if(lastMode!=='hunt')return notice(msg);
    dock.announce(msg);feedbackTime=1.4;
  }
  function restore(){
    const mode=from;
    from='';
    session.resume(mode);
    draw(getMode());
  }
  function invoke(action, slot = session.combatStage(), animal) {
    if(action==='weather')return slot && tryStorm(session.weatherStage());
    if(action==='weapon'&&gear.kind==='sword')return castBlade(1);
    if(action==='weapon'&&slot?.nativeWeapon&&!slot.nativeArena)return equipment.attack();
    return portable.use(action,slot,animal);
  }
  function tryStorm(stage) {
    if(!stage || !summonStorm(thunderstorm.seconds,stage))return false;
    announce(thunderstorm.name+' · '+thunderstorm.seconds+' 秒');
    return true;
  }
  function loadout(slot) {
    if(!slot || slot.nativeArena)return null;
    const hero=characters[walker.avatar];
    const form=gear.form;
    const ultimate=form===goldenStaff?'擎天镇山':form===erlangSpear?'法天象地':'';
    const actions=[];
    if(hero.ability)actions.push({action:'hero',name:walker.avatar==='wukong'?'毫毛分身':hero.ability,key:']'});
    if(walker.avatar==='thor')actions.push({action:'weather',name:thunderstorm.name,key:'Z'});
    if(ultimate)actions.push({action:'ultimate',name:ultimate,key:'N'});
    if(gear.kind!=='none')actions.push({action:'weapon',name:form===goldenStaff?'普攻':form?.action??gear.specs[gear.kind]?.action,key:'['});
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
  function launch(mode,index){
    switchStage(mode);
    const stage=getStage(mode),provider=mounted.has(mode)?session.provider:undefined;
    outdoor??=createOutdoorSkills({scene:stage?.scene||scene,camera:stage?.camera||camera,walker,terrain,wildlife,birds,
      people:stage?.people ?? (!stage?.scene || stage.scene===scene ? people : null),
      notice:announce});
    if(index)outdoor.blade(mode,provider,stage,index,timers);
    else outdoor.cast(mode,provider,stage);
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
  function cast(){
    const mode=getMode();
    if(!canCast(mode)||picker.visible)return;
    if(!currentSkySkill())return open();
    launch(mode);
    draw(mode);
  }
  const dock=createSpellDock(open,cast);
  function key(e){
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
    if(!mode||(e.code==='KeyY'&&!canCast(mode)))return false;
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
    if(!canCast(mode))return dock.draw('');
    const skill=currentSkySkill();
    dock.draw(mounted.has(mode)?'ride':mode,skill,skill?skyRemaining(skill.id):0);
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
    else if(canCast(mode))timer-=dt;
  }
  return {key,release,update,open,close:picker.close,prepareRender:portable.prepareRender,cancelInput:portable.cancelCharge,get visible(){return picker.visible},
    get status(){
      const saved=readSkySkills();
      return {...saved,mode:getMode(),open:picker.visible,selected:picker.visible?picker.selected:'',
        available:[...PALM_ARTS.map(s=>s.id),...saved.learned],
        blades:{cooldown:[...timers.cooldown],count:[...timers.count]},
        cooldown:skyRemaining(saved.equipped),outdoor:outdoor?.status,portable:portable.status};
    }};
}
