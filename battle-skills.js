import { makeSkillPicker, sigil } from './skill-picker.js';
import { currentSkySkill, skyRemaining, tickSkySkills, readSkySkills, PALM_ARTS } from './sky-skills.js';
import { createOutdoorSkills } from './outdoor-skills.js';

// These two scenes already own their combat input and damage queues. All
// other playable scenes use the same travelling cast controller.
const canCast=mode=>!!mode&&mode!=='arena'&&mode!=='fight';
const mounted=new Set(['ride','dragon','dragon-hunt','range']);
const separateClock=new Set(['lake','deep','ski','lookout','court','cave','raft','race','drift']);
export function createBattleSkills({scene,camera,canvas,walker,terrain,wildlife,birds,
  flight,rides,duel,journey,equipment,pauseWorld,notice,getMode,getStage,clearStage}){
  const dock=document.createElement('div');
  dock.id='spell-dock';dock.hidden=true;
  dock.innerHTML='<button data-skill-open aria-keyshortcuts="O" title="选择技能 (O)">技能 <kbd>O</kbd></button>'+
    '<button data-skill-cast aria-keyshortcuts="Y" hidden><i></i><span></span><kbd>Y</kbd></button>';
  const [choose,trigger]=dock.children;
  const feedback=document.createElement('span');
  feedback.className='sp-feedback';feedback.hidden=true;
  feedback.setAttribute('role','status');
  dock.append(feedback);
  const gearDock=document.getElementById('gear-dock');
  const picker=makeSkillPicker(restore,castBlade);
  let from='',paused=false,outdoor,lastMode='',shown='',countdown='',timer=0,feedbackTime=0;
  function announce(msg){
    if(rides.active)return rides.showSkillHint(msg);
    if(lastMode!=='hunt')return notice(msg);
    feedback.textContent=msg;feedback.hidden=false;feedbackTime=1.4;
  }
  function restore(){
    const arena=from==='arena';
    from='';
    if(arena){
      if(duel.active){
        duel.refreshSkill();
        if(!paused)duel.pause(false);
      }
    }else{
      if(journey.active)journey.clearSkillInput(false);
      clearStage();
      if(!journey.active&&!rides.active&&equipment.aiming!==walker.aiming)walker.setAim(equipment.aiming);
      canvas.focus({preventScroll:true});
      pauseWorld(false);
    }
    draw(getMode());
  }
  function open(){
    if(picker.visible)return;
    const mode=getMode();
    if(!mode)return;
    from=mode;
    if(from==='arena'){
      paused=duel.paused;
      if(!paused)duel.pause(true,{silent:true});
    }else{
      equipment.pauseInput();
      walker.clearInput();
      if(flight.active)flight.clear();
      if(rides.active)rides.clearSkillInput();
      if(journey.active)journey.clearSkillInput(true);
      clearStage();
      pauseWorld(true);
    }
    picker.open({
      timers:duel.bladeSkills,
      switchGear:mode!=='walk'&&mode!=='fight'&&equipment.kind!=='sword',
      blocked:mode==='arena'&&paused?'请先继续对战':'',
    });
  }
  function launch(mode,index){
    switchStage(mode);
    const stage=getStage(mode),provider=mounted.has(mode)?rides.spellProvider:undefined;
    outdoor??=createOutdoorSkills({scene:stage?.scene||scene,camera:stage?.camera||camera,walker,terrain,wildlife,birds,
      notice:announce});
    if(index)outdoor.blade(mode,provider,stage,index,duel.bladeSkills);
    else outdoor.cast(mode,provider,stage);
  }
  // Quick sword buttons are one-shot actions. They never change the equipped
  // book, or bind Q/E/X over flight, movement or vehicle controls.
  function castBlade(index){
    const mode=getMode();
    if(!mode||picker.visible||!duel.bladeSkills.ready(index-1))return;
    if(mode==='walk'||mode==='fight')return journey.castBlade(index);
    if(mode==='arena'||mode==='hunt'&&!walker.portrait)return duel.cast(index,true);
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
  document.addEventListener('guanshan-select-skill',open);
  choose.onclick=open;
  trigger.onclick=cast;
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
      /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)||
      (e.code!=='KeyO'&&e.code!=='KeyY'))return false;
    const mode=getMode();
    if(!mode||(e.code==='KeyY'&&!canCast(mode)))return false;
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat)(e.code==='KeyO'?open:cast)();
    return true;
  }
  function draw(mode){
    timer=.1;
    if(!canCast(mode)){
      if(!dock.hidden)dock.hidden=true;
      return;
    }
    const where=mounted.has(mode)?'ride':mode;
    if(dock.dataset.where!==where){
      dock.dataset.where=where;
      (where==='hunt'?gearDock:document.body).append(dock);
    }
    if(dock.hidden)dock.hidden=false;
    const skill=currentSkySkill();
    if(!skill){
      if(shown){trigger.hidden=true;shown=countdown=''}
      return;
    }
    if(shown!==skill.id){
      shown=skill.id;countdown='';
      trigger.style.setProperty('--gem',skill.color);
      trigger.firstElementChild.innerHTML=sigil(skill.id);
      trigger.hidden=false;
    }
    const t=skyRemaining(skill.id);
    const label=t>0?Math.max(.1,t).toFixed(1)+' 秒':skill.name;
    if(countdown!==label){
      countdown=label;
      trigger.querySelector('span').textContent=label;
      trigger.setAttribute('aria-disabled',String(t>0));
      trigger.disabled=t>0;
      trigger.setAttribute('aria-label','施放'+skill.name+(t>0?'，冷却剩余 '+label:''));
      trigger.title=t>0?skill.name+'冷却中 · '+label:'施放'+skill.name+' (Y)';
    }
  }
  function switchStage(mode){
    if(mode!==lastMode){
      outdoor?.clear();outdoor=null;
      feedback.hidden=true;feedbackTime=0;
      lastMode=mode;timer=0;
    }
  }
  function update(dt){
    const mode=getMode();
    switchStage(mode);
    if(mode&&!picker.visible&&dt>0){
      tickSkySkills(dt);
      if(separateClock.has(mode))duel.bladeSkills.tick(dt);
      if(feedbackTime>0&&(feedbackTime-=dt)<=0)feedback.hidden=true;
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
        blades:{cooldown:[...duel.bladeSkills.cooldown],count:[...duel.bladeSkills.count]},
        cooldown:skyRemaining(saved.equipped),outdoor:outdoor?.status};
    }};
}
