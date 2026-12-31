import {createSpellDock} from '../ui/spell-dock.js';
import { makeSkillPicker } from '../ui/skill-picker.js';
import { currentSkySkill, skyRemaining, tickSkySkills, readSkySkills, PALM_ARTS } from '../storage/sky-skills.js';
import { createOutdoorSkills } from './outdoor-skills.js';
import { thunderstorm } from '../../characters/domain/characters.js';

// These two scenes already own their combat input and damage queues. All
// other playable scenes use the same travelling cast controller.
const canCast=mode=>!!mode&&mode!=='arena'&&mode!=='fight';
const mounted=new Set(['ride','dragon','dragon-hunt','range']);
const separateClock=new Set(['lake','deep','ski','lookout','court','cave','raft','race','drift']);
export function createBattleSkills({scene,camera,canvas,walker,terrain,wildlife,birds,people,
  equipment,notice,session,summonStorm}){
  const {getMode,getStage,timers}=session;
  const picker=makeSkillPicker(restore,castBlade);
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
  function open(){
    if(picker.visible)return;
    const mode=getMode();
    if(!mode)return;
    from=mode;
    const paused=session.pause(mode);
    picker.open({
      timers,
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
      }else if(picker.navigate(e.code))e.preventDefault();
      return true;
    }
    if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target?.isContentEditable||
      /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName))return false;
    if(e.code==='KeyZ' && walker.avatar==='thor'){
      if(!session.weatherAllowed())return false;
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat && summonStorm(thunderstorm.seconds))notice(thunderstorm.name+' · '+thunderstorm.seconds+' 秒');
      return true;
    }
    if(e.code!=='KeyO'&&e.code!=='KeyY')return false;
    const mode=getMode();
    if(!mode||(e.code==='KeyY'&&!canCast(mode)))return false;
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat)(e.code==='KeyO'?open:cast)();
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
    if(mode&&!picker.visible&&dt>0){
      tickSkySkills(dt);
      if(separateClock.has(mode))timers.tick(dt);
      if(feedbackTime>0&&(feedbackTime-=dt)<=0)dock.clear();
      outdoor?.update(dt,mode);
    }
    if(timer<=0)draw(mode);
    else if(canCast(mode))timer-=dt;
  }
  return {key,update,open,close:picker.close,get visible(){return picker.visible},
    get status(){
      const saved=readSkySkills();
      return {...saved,mode:getMode(),open:picker.visible,selected:picker.visible?picker.selected:'',
        available:[...PALM_ARTS.map(s=>s.id),...saved.learned],
        blades:{cooldown:[...timers.cooldown],count:[...timers.count]},
        cooldown:skyRemaining(saved.equipped),outdoor:outdoor?.status};
    }};
}
