import {sigil} from './skill-picker.js';

export function createSpellDock(open,cast){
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
  document.addEventListener('guanshan-select-skill',open);
  choose.onclick=open;
  trigger.onclick=cast;
  let shown='',countdown='';
  const caption=trigger.querySelector('span');
  function draw(where,skill,t){
    if(!where){
      if(!dock.hidden)dock.hidden=true;
      return;
    }
    if(dock.dataset.where!==where){
      dock.dataset.where=where;
      (where==='hunt'?gearDock:document.body).append(dock);
    }
    if(dock.hidden)dock.hidden=false;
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
    const label=t>0?Math.max(.1,t).toFixed(1)+' 秒':skill.name;
    if(countdown!==label){
      countdown=label;
      caption.textContent=label;
      trigger.setAttribute('aria-disabled',String(t>0));
      trigger.disabled=t>0;
      trigger.setAttribute('aria-label','施放'+skill.name+(t>0?'，冷却剩余 '+label:''));
      trigger.title=t>0?skill.name+'冷却中 · '+label:'施放'+skill.name+' (Y)';
    }
  }
  return {
    draw,
    announce(msg){feedback.textContent=msg;feedback.hidden=false},
    clear(){if(!feedback.hidden)feedback.hidden=true},
  };
}
