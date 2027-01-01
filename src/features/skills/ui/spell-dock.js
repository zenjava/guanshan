import {keyHint} from '../../../engine/platform/browser/keyboard-bindings.js';
import {characters} from '../../characters/domain/characters.js';
import {ALL_SKILLS} from '../storage/sky-skills.js';
import {sigil} from './skill-picker.js';
import {placeDeck} from './dock-placement.js';
import css from './spell-dock.css';

const bladeNames=['横斩','七剑','天剑'];
const bladeColors=['#92ffdf','#9cd3ff','#ffdb91'];
const bladeIcons=['slash','volley','heaven'];
const ownKey=code=>code.replace('⇧ ','Shift+');
const heroColors={basic:'#f8d78f',weapon:'#ffc07a',hero:'#8de3ff',weather:'#aebdff',transform:'#9ef2bb',ultimate:'#ffce73'};

export function createSpellDock({open,cast,castBlade,invoke,settings}){
  const style=document.createElement('style');
  style.textContent=css;
  document.head.append(style);
  const dock=document.createElement('section');
  dock.id='spell-dock';
  dock.hidden=true;
  dock.setAttribute('aria-label','随身技能');
  dock.innerHTML=`<div class="sp-top">
    <button type="button" data-skill-open>技能 <kbd></kbd></button>
    <span class="sp-hero"></span><span class="sp-count"></span>
    <span class="sp-primary"></span>
    <button type="button" class="sp-collapse" aria-expanded="true" aria-label="收起技能栏" aria-controls="spell-deck">⌄</button>
  </div><div id="spell-deck" role="group" aria-label="已掌握技能"></div>
  <span class="sp-feedback" role="status" hidden></span>`;
  document.body.append(dock);
  const choose=dock.querySelector('[data-skill-open]');
  const navigation=document.getElementById('scene-skills');
  const grid=dock.querySelector('#spell-deck');
  const fold=dock.querySelector('.sp-collapse');
  const primary=dock.querySelector('.sp-primary');
  const feedback=dock.querySelector('.sp-feedback');
  const cards=new Map();
  let signature='',folded=false,layoutFrame,recheck;
  function layout(){
    if(!dock.hidden)placeDeck(dock,cards.size,folded);
  }
  function scheduleLayout(){
    cancelAnimationFrame(layoutFrame);
    clearTimeout(recheck);
    layoutFrame=requestAnimationFrame(layout);
    // Allow the venue's own entrance transition and HUD to settle.
    recheck=setTimeout(layout,360);
  }
  window.addEventListener('resize',scheduleLayout);
  document.addEventListener('guanshan-select-skill',open);
  choose.onclick=open;
  fold.onclick=()=>{
    folded=!folded;
    grid.hidden=folded;
    fold.textContent=folded?'⌃':'⌄';
    fold.setAttribute('aria-expanded',String(!folded));
    fold.setAttribute('aria-label',folded?'展开技能栏':'收起技能栏');
    scheduleLayout();
  };
  function add(id,name,icon,color,binding,trigger){
    const button=document.createElement('button');
    button.type='button';
    button.style.setProperty('--gem',color);
    button.innerHTML=sigil(icon)+'<span></span><kbd></kbd><output hidden></output>';
    button.querySelector('span').textContent=name;
    button.style.setProperty('--letters',String(name.length));
    button.onclick=()=>{
      trigger();
      if(button.matches(':focus:not(:focus-visible)'))button.blur();
    };
    button.oncontextmenu=e=>{
      e.preventDefault();
      settings?.(binding);
    };
    grid.append(button);
    cards.set(id,{button,name,binding,key:button.querySelector('kbd'),overlay:button.querySelector('output')});
    return button;
  }
  function rebuild(data){
    cards.clear();
    grid.replaceChildren();
    for(const {action,name,binding} of data.actions){
      const btn=add(action,name,action,heroColors[action],binding,()=>invoke(action));
      btn.dataset.skillAction=action;
    }
    bladeNames.forEach((name,i)=>{
      const btn=add('sword:'+(i+1),name,bladeIcons[i],bladeColors[i],'sword:'+(i+1),()=>castBlade(i+1));
      btn.dataset.quickBlade=i+1;
    });
    for(const skill of data.skills){
      const btn=add(skill.id,skill.name,skill.id,skill.color,'spell:'+skill.id,()=>cast(skill.id));
      btn.dataset.spellId=skill.id;
      if(skill.id===data.primary)btn.dataset.skillCast='';
    }
    dock.querySelector('.sp-hero').textContent=characters[data.avatar]?.name || '';
    dock.querySelector('.sp-count').textContent='已掌握 '+data.skills.length+' / '+ALL_SKILLS.length;
    scheduleLayout();
  }
  function update(id,time){
    const card=cards.get(id);
    if(!card)return;
    const {button,key,overlay,name,binding}=card;
    const text=time>0?Math.max(.1,time).toFixed(1):'';
    const hotkey=keyHint(binding);
    if(card.time===text && card.hotkey===hotkey)return;
    card.time=text;
    card.hotkey=hotkey;
    if(hotkey)button.setAttribute('aria-keyshortcuts',ownKey(hotkey));
    else button.removeAttribute('aria-keyshortcuts');
    key.textContent=hotkey.replace('⇧ ','⇧');
    key.hidden=!hotkey;
    button.disabled=!!text;
    button.setAttribute('aria-disabled',String(!!text));
    overlay.hidden=!text;
    overlay.textContent=text;
    const prefix=binding==='basic'?'普攻 · ':binding==='weaponSkill'?'技能 · ':'';
    const label='施放'+prefix+name+(text?'，冷却剩余 '+text+' 秒':'');
    button.setAttribute('aria-label',label);
    button.title=label+(hotkey?' ('+hotkey+')':'')+' · 右键改键';
  }
  function draw(where,data){
    if(!where){
      dock.hidden=true;
      return;
    }
    const visible=!dock.hidden;
    dock.hidden=false;
    const grouped=['scenic','hunt','fly'].includes(where) && !!navigation?.getClientRects().length &&
      getComputedStyle(navigation).visibility==='visible' && !navigation.closest('[inert]');
    if(choose.hidden!==grouped){
      scheduleLayout();
      choose.hidden=grouped;
      choose.toggleAttribute('data-skill-open',!grouped);
      navigation?.toggleAttribute('data-skill-open',grouped);
    }
    const next=[where,data.avatar,data.gear,data.primary,...data.skills.map(s=>s.id),...data.actions.map(a=>a.name)].join('|');
    if(next!==signature){
      dock.dataset.where=where;
      signature=next;
      rebuild(data);
    } else if(!visible) scheduleLayout();
    const pickerKey=keyHint('skills','O');
    if(choose.lastElementChild.textContent!==pickerKey){
      choose.lastElementChild.textContent=pickerKey;
      choose.title='技能与装备 ('+pickerKey+')';
      choose.setAttribute('aria-keyshortcuts',ownKey(pickerKey));
    }
    const title='主招 '+keyHint('cast','Y')+' · '+(cards.get(data.primary)?.name||'');
    if(primary.textContent!==title)primary.textContent=title;
    for(const skill of data.skills)update(skill.id,data.remaining(skill.id));
    for(const entry of data.actions)update(entry.action,entry.cooldown);
    for(let i=0;i<3;i++)update('sword:'+(i+1),Math.max(data.timers.cooldown[i],data.timers.freeze));
  }
  return {
    draw,
    announce(message){feedback.textContent=message;feedback.hidden=false},
    clear(){feedback.hidden=true},
  };
}
