import {ALL_SKILLS, PALM_ARTS, ownsSkill, getSkySkill, readSkySkills, learnSkySkill, equipSkySkill, skyRemaining} from '../storage/sky-skills.js';
import {keyHint} from '../../../engine/platform/browser/keyboard-bindings.js';
import {skillPickerStyle} from './skill-picker-style.js';

// Small line drawings echo the silhouette of each spell in the arena.
const motifs={
  rulai:'M14 26v-9a2 2 0 0 1 4 0v5-9a2 2 0 0 1 4 0v8-11a2 2 0 0 1 4 0v11-8a2 2 0 0 1 4 0v14l4-5a2.5 2.5 0 0 1 4 3l-7 11-4 3h-7l-4-5Z M17 29q6 1 6-5 0 6 6 5-4 7-6 6-4-1-6-6Z',
  xianglong:'M10 30q13 14 23 1c6-7-5-12-11-8-8 5-4 10 3 8 4-1 3-5-1-5m15 0q0-11-14-9l-5-6v5l-6-3 1 5-6 4 3 3 6-2m6-8 1-5 3 4 5-2-2 5m-16 5-2-3-6-1m13-1-2 1',
  ziya:'M15 22h18v7H15zM13 29h22v4H13zM20 22v-3l4-5 4 5v3M18 26h12',
  yang:'M9 24Q24 6 39 24Q24 42 9 24ZM24 11v5M24 32v5M18 24a6 6 0 1 0 12 0a6 6 0 1 0-12 0M22 24h4',
  nezha:'M12 30a6 6 0 1 0 12 0a6 6 0 1 0-12 0M24 20a6 6 0 1 0 12 0a6 6 0 1 0-12 0M13 27q-2-8 9-14l-2 7m6 14 9-10',
  lei:'M26 9 13 26h10l-2 13 14-19H24ZM13 19l4-6M31 32l5-6',
  yun:'M12 17Q24 11 36 17l-4 11q-8 7-16 0ZM12 17q12 6 24 0M20 31l-2 4h12l-2-4M24 22v5',
  taiyi:'M11 30C10 9 37 9 37 30l-13 4ZM21 30c-7-5 4-7 3-14q10 9 3 14M18 13l-2-3M30 13l2-3',
  jing:'M24 9v4m-8 7 8-7 8 7H16Zm3 1v4m10-4v4M14 26l6-3m8 0 6 3H14Zm4 1v5m12-5v5M12 33h24l-6-3M24 27v5',
  wenzhong:'M12 10q8 11 20 19l3 5-5-2Q21 20 10 16Zm25 4L14 36m-3-2 5 4m14-23 3 3m-7 1 3 3',
  gongming:'M11 22a13 8-33 1 0 26 4a13 8-33 1 0-26-4M20 25a4 4 0 1 0 8 0a4 4 0 1 0-8 0M13 31l-1 2M32 14l3-1M17 13l-1-2',
  qiong:'M12 32l14-19 5-2-1 5-15 18m-5-6 9 7M22 34l14-16 2-6-5 3-14 17m3-4 6 6',
  bi:'M16 16q12 16 19 18-9-15-19-18Zm16 0Q20 32 13 34q9-15 19-18ZM14 13a3 3 0 1 0 1 0M33 13a3 3 0 1 0 1 0',
  longji:'M10 27q14-18 18-11-10 2-5 7t14-1M12 31q7-6 13-2t11-1M17 35q6-4 11-1',
  tuxing:'M9 31l8-13 3 4 5-12 5 14 2-3 7 10ZM25 16l-3 11 5-3-4 7-2 5',
  huang:'M13 35l16-16m-4 0 11-7-6 12ZM14 30l4 4M19 24q-1-8 4-10M24 28q7 0 10-4',
  deng:'M20 14l4-4 4 4-4 4ZM30 21l4-4 4 4-4 4ZM26 32l4-4 4 4-4 4ZM14 32l4-4 4 4-4 4ZM10 21l4-4 4 4-4 4ZM22 24h4m-2-2v4',
};
const commands={
 basic:'M7 14 18 3l3-1-1 4-10 11M5 12l7 7M8.5 15.5l-5 5M2.3 19.2l2.5 2.5M12 15Q21 14 22 9',
 weapon:'M12 2l2.7 6L12 12 9.3 8zM12 12v10 M4 5l2 6 5 4M20 5l-2 6-5 4M6 18h12M4 13l3 4M20 13l-3 4',
 hero:'M4 15 2 7l6 4 4-8 4 8 6-4-2 8-8 5zM12 9l2 4-2 3-2-3zM4 18l8 4 8-4',
 weather:'M6 13Q1 12 3 8q1-2 4-2 4-7 10 0 7 0 4 6l-3 1M11 9l-4 7 5-1-1 7 7-10h-5l2-3z',
 transform:'M12 16Q3 16 2 4l9 4 1 4 1-4 9-4Q21 16 12 16M12 17l-4 4 4-1 4 1zM6 10l3 2M18 10l-3 2',
 slash:'M2 16Q5 4 22 5 8 8 2 16ZM6 16l10-6 3 1-9 7M5 14l7 6M8 17l-4 4',
 volley:'M12 2l2 4-2 10-2-10zM9 16h6M12 16v6M8 6 5 3l-1 5 4 6zM16 6l3-3 1 5-4 6zM6 17l-4-5m16 5 4-5',
 heaven:'M12 22l3-9V8h-6v5zM12 8V2M6 6l6 2 6-2M3 8l4 9M21 8l-4 9M12 11v6',
  ultimate:'M12 1 9 8l-7 2 6 5-1 7 5-4 5 4-1-7 6-5-7-2z',
};
export function sigil(id){
  if(commands[id])return `<svg viewBox="0 0 24 24" aria-hidden="true" class="sp-art"><path d="${commands[id]}"/></svg>`;
  return `<svg viewBox="0 0 48 48" aria-hidden="true" class="sp-art"><circle cx="24" cy="24" r="19" opacity=".48"/>
    <circle cx="24" cy="24" r="21.5" stroke-dasharray="14 5 2 6" opacity=".72"/><path d="${motifs[id]||motifs.yun}"/></svg>`;
}

export function makeSkillPicker(onClose,onBlade,loadout,onCast,settings){
  const style=document.createElement('style');
  style.textContent=skillPickerStyle + `
    #spell-picker .sp-loadout{display:flex;flex-wrap:wrap;gap:6px 10px;margin:.55rem 0}
    #spell-picker .sp-loadout[hidden]{display:none}
    #spell-picker .sp-loadout label{display:flex;align-items:center;gap:.37em;font-size:12px}
    #spell-picker .sp-loadout select,#spell-picker .sp-loadout button{min-height:32px;max-width:190px;
      color:inherit;background:#172f2d;border:1px solid #d4c79c59;border-radius:8px;padding:4px 7px;font:inherit}
    #spell-picker .sp-loadout button{font-size:12px}
    #spell-picker .sp-loadout kbd{margin-inline-start:.32em;opacity:.76}
  `;document.head.append(style);
  const root=document.createElement('dialog');
  root.id='spell-picker';
  root.setAttribute('aria-labelledby','sp-title');
  root.innerHTML=`<header><h2 id="sp-title">武学与仙法</h2><span></span>
   <button aria-label="关闭技能窗口" title="返回 (Esc)" type="button"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 4l12 12M4 16 16 4"/></svg></button></header>
   <div class="sp-blades" role="group" aria-label="仙剑招式"><span></span>
    <button type="button" data-blade="1">横斩</button>
    <button type="button" data-blade="2">七剑</button>
    <button type="button" data-blade="3">天剑</button>
   </div>
   <div class="sp-loadout" role="group" aria-label="英雄与武器" hidden></div>
   <div class="sp-tools">
    <button type="button" data-filter="all" aria-pressed="true">全部</button>
    <button type="button" data-filter="owned" aria-pressed="false">已掌握</button>
    <button type="button" data-filter="book" aria-pressed="false">待学习</button>
    <button type="button" data-filter="locked" aria-pressed="false">未获得</button>
    <button type="button" class="sp-keys">按键 <kbd></kbd></button>
   </div>
   <div class="sp-body">
    <div class="sp-options" role="group" aria-label="技能列表"></div>
    <section class="sp-focus" aria-live="polite"><div class="sp-sigil"></div><h3></h3>
       <span class="sp-attribution"></span><p></p><div class="sp-state"></div><button type="button"></button><button class="sp-cast-now" type="button">立即施展</button></section>
   </div><footer><span><kbd>O</kbd> 选技能　 <kbd>Y</kbd> 施法</span><span class="sp-bound"></span></footer>`;
  document.body.append(root);
  const q=s=>root.querySelector(s),options=q('.sp-options'),card=q('.sp-focus'),apply=q('.sp-focus button');
  const immediate=q('.sp-cast-now');
  let data,selected,before,blocked;
  q('.sp-keys').onclick=()=>{close();settings?.()};
  immediate.onclick=()=>{const id=selected;close();onCast?.(id)};
  function filter(kind){
    for(const button of root.querySelectorAll('[data-filter]'))button.setAttribute('aria-pressed',String(button.dataset.filter===kind));
    let first;
    for(const button of options.children){
      const state=button.dataset.state;
      button.hidden=kind!=='all' && state!==kind && !(kind==='owned'&&state==='using');
      if(!button.hidden)first??=button;
    }
    if(first)show(first.dataset.id);
  }
  for(const button of root.querySelectorAll('[data-filter]'))button.onclick=()=>filter(button.dataset.filter);
  const known=id=>ownsSkill(data,id),unread=id=>data.books.includes(id);
  const state=id=>data.equipped===id?'using':known(id)?'owned':unread(id)?'book':'locked';
  const caption={using:'已装备',owned:'已学会',book:'可学习',locked:'未获得'};
  function show(id){
    const skill=getSkySkill(id);
    if(!skill)return;
    selected=id;
    for(const b of options.children)b.setAttribute('aria-pressed',String(b.dataset.id===id));
    const cd=skyRemaining(id);
    card.style.setProperty('--gem',skill.color);
    q('.sp-sigil').innerHTML=sigil(id);
    q('h3').textContent=skill.name;
    q('.sp-attribution').textContent=skill.master+'　·　冷却 '+skill.cooldown+' 秒';
    q('p').textContent=skill.description;
    const locked=!known(id)&&!unread(id);
    q('.sp-state').textContent=locked?'在天宫擂台击败'+skill.master+'，获得技能书':unread(id)?'已获得'+skill.book:cd>0?'冷却剩余 '+cd.toFixed(1)+' 秒':(skill.innate?'默认解锁 · ':'')+'可在各地施展';
    immediate.hidden=!onCast||!known(id);
    immediate.disabled=cd>0||!!blocked;
    immediate.textContent=blocked || (cd>0?'冷却 '+cd.toFixed(1)+' 秒':'立即施展'+(keyHint('spell:'+id)?' · '+keyHint('spell:'+id):''));
    apply.disabled=locked;
    apply.title=locked?'需要先在天宫获得这本技能书':'';
    apply.textContent=locked?'尚未获得':unread(id)?'学习并装备':data.equipped===id?'已装备 · 返回':'装备并返回';
  }
  const row=q('.sp-blades');
  row.onclick=e=>{
    const btn=e.target.closest('[data-blade]');
    if(!btn||btn.disabled)return;
    const i=Number(btn.dataset.blade);
    close();
    onBlade(i);
  };
  const kit=q('.sp-loadout');
  function showLoadout(slot) {
    const state=loadout?.(slot);
    kit.hidden=!state;
    kit.replaceChildren();
    if(!state)return;
    function choices(name,values,value,change){
      const label=document.createElement('label'),select=document.createElement('select');
      label.textContent=name;
      for(const [id,title] of values)select.add(new Option(title,id,false,id===value));
      label.append(select);
      select.onchange=()=>change(select.value);
      kit.append(label);
    }
    const redraw=()=>showLoadout(slot);
    choices('角色',state.characters,state.avatar,id=>{state.changeHero(id);redraw()});
    choices('武器',state.weapons,state.weapon,id=>{state.changeWeapon(id);redraw()});
    if(state.shapes)choices('七十二变',state.shapes,state.animal,id=>{close();state.changeShape(id)});
    for(const entry of state.actions){
      const button=document.createElement('button'),key=document.createElement('kbd');
      const prefix=entry.action==='basic'?'普攻 · ':entry.binding==='weaponSkill'?'技能 · ':'';
      button.type='button';button.textContent=prefix+entry.name;key.textContent=entry.key;
      button.setAttribute('aria-keyshortcuts',entry.key);button.append(key);
      button.onclick=()=>{close();state.invoke(entry.action)};
      kit.append(button);
    }
    if(state.reload){
      const button=document.createElement('button');
      button.type='button';button.textContent='补给';
      button.onclick=state.reload;kit.append(button);
    }
  }
  function open(blades){
    if(root.open)return;
    showLoadout(blades?.slot);
    row.hidden=!blades||!onBlade;
    if(!row.hidden){
      row.firstElementChild.textContent=blades.switchGear?'换剑施展':'仙剑即发';
      for(const button of row.querySelectorAll('button')){
        const i=Number(button.dataset.blade)-1;
        const remaining=Math.max(blades.timers.cooldown[i],blades.timers.freeze);
        const name=['横斩','七剑','天剑'][i];
        const reason=blades.blocked||(remaining>.0001?'冷却 '+Math.max(.1,remaining).toFixed(1)+' 秒':'');
        button.disabled=!!reason;
        button.textContent=name+(reason&&remaining>.0001?' '+Math.max(.1,remaining).toFixed(1)+'s':'');
        button.title=reason||(blades.switchGear?'装备仙剑并立即施展':'立即施展')+name+'，保留当前掌法或仙术';
        button.setAttribute('aria-label',name+'，'+button.title);
      }
    }
    before=document.activeElement;
    data=readSkySkills();
    blocked=blades?.blocked;
    q('.sp-keys kbd').textContent=keyHint('keys','⇧ P');
    q('footer kbd').textContent=keyHint('skills','O');
    q('footer kbd:last-of-type').textContent=keyHint('cast','Y');
    q('[data-filter=book]').disabled=!data.books.length;
    q('[data-filter=locked]').disabled=data.learned.length+data.books.length+PALM_ARTS.length===ALL_SKILLS.length;
    q('header span').textContent='可用 '+(data.learned.length+PALM_ARTS.length)+' / '+ALL_SKILLS.length+(data.books.length?'　待学 '+data.books.length:'');
    q('.sp-bound').textContent='当前装备　';
    const b=document.createElement('b');b.textContent=getSkySkill(data.equipped)?.name||'无';q('.sp-bound').append(b);
    const priority=id=>known(id)?0:unread(id)?1:2;
    options.innerHTML=[...ALL_SKILLS].sort((a,b)=>priority(a.id)-priority(b.id)).map(skill=>{
      const id=skill.id,flag=state(id),cd=skyRemaining(id);
      const label=cd>0?cd.toFixed(1)+' 秒':flag==='owned'&&skill.innate?'默认解锁':caption[flag];
      return `<button type="button" class="sp-option" data-id="${id}" data-state="${flag}" style="--gem:${skill.color}" aria-label="${skill.name}，${caption[flag]}">
       ${sigil(id)}<b>${skill.name}<small>${label}</small></b></button>`;
    }).join('');
    filter('all');
    show(data.equipped||data.books[0]||data.learned[0]||ALL_SKILLS[0].id);
    root.showModal();root.scrollTop=0;
    options.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
  function close(){
    if(!root.open)return;
    root.close();
    if(before?.isConnected)before.focus({preventScroll:true});
    before=null;
    onClose();
  }
  function select(button){
    if(button){show(button.dataset.id);button.focus({preventScroll:true});button.scrollIntoView({block:'nearest'})}
  }
  options.onclick=e=>select(e.target.closest('[data-id]'));
  function navigate(key){
    if(key==='Enter'&&options.contains(document.activeElement)&&!apply.disabled){
      apply.click();return true;
    }
    const step=({ArrowUp:-3,ArrowDown:3,ArrowRight:1,ArrowLeft:-1})[key];
    if(!step)return false;
    const shown=[...options.children].filter(el=>!el.hidden);
    const index=shown.findIndex(el=>el.dataset.id===selected);
    select(shown[Math.max(0,Math.min(index+step,shown.length-1))]);
    return true;
  }
  apply.onclick=()=>{
    if(unread(selected)?learnSkySkill(selected):equipSkySkill(selected))close();
    else{data=readSkySkills();show(selected)}
  };
  q('header button').onclick=close;
  root.oncancel=e=>{e.preventDefault();close()};
  root.onclick=e=>{
    if(e.target!==root)return;
    const r=root.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  };
  return {open,close,navigate,get visible(){return root.open},get selected(){return selected}};
}
