import {plainKey} from '../../engine/platform/browser/keyboard-bindings.js';
import {browserStorage} from '../../engine/platform/browser/storage.js';
import {sceneGroups} from './scene-catalog.js';
import {allDestinations} from './scene-destinations.js';
import {sceneArt} from './scene-art.js';
import {ico,emblem} from './scene-icons.js';
import {bindShortcutEditor} from './shortcut-editor.js';
import css from './scene-menu.css';

const storageKey='guanshan.navigation.v1';
const $=id=>document.getElementById(id);
function button(text,cls) {
  const button=document.createElement('button');
  button.type='button';
  button.className=cls;
  button.textContent=text;
  return button;
}

export function bindSceneMenu({shortcuts, allowed, prepare, launch, follow, refresh, pauseControls, skills}) {
  const style=document.createElement('style');
  style.textContent=css;
  document.head.append(style);
  const trigger=$('scene-open'),dialog=$('scene-menu'),scenes=$('scene-list'),settings=$('shortcut-list');
  const search=$('scene-search'),filters=$('scene-filters'),status=$('shortcut-status');
  const cards=new Map(),pinned=new Set();
  let recent=[],isSettings=false,filter=-1,parent='',resume=null;
  const editor=bindShortcutEditor({shortcuts,refresh:update});
  const consumed=new Set();

  function persist() {
    try {browserStorage.set(storageKey,JSON.stringify({pinned:[...pinned],recent}))}
    catch {status.hidden=false;status.textContent='浏览器不允许保存，本次更改仅在当前页面生效。'}
  }
  function close() {
    if (!dialog.open) return;
    editor.cancel();
    dialog.close();
    trigger.setAttribute('aria-expanded','false');
    resume?.();
    resume=null;
  }
  function visit(id) {
    recent=[id,...recent.filter(key=>key!==id)].slice(0,6);
    persist();
    close();
  }
  for (const scene of allDestinations) {
    const {id,name,description,buttonId,children}=scene;
    const row=document.createElement('div');
    row.className='scene-item';
    const card=id==='chick'?document.createElement('a'):button('','scene-card');
    card.className='scene-card';
    card.id=buttonId ?? 'scene-'+id;
    card.dataset.scene=id;
    card.innerHTML='<span class="scene-land"></span><span class="scene-copy"><strong class="scene-name"></strong><kbd class="scene-key"></kbd><small></small></span>';
    const hint=card.querySelector('kbd');
    card.querySelector('strong').textContent=name;
    card.querySelector('small').textContent=description;
    if (id==='chick') {
      card.href='chick/index.html';
      card.dataset.version=dialog.dataset.chickVersion;
      const badge=document.createElement('span');
      badge.className='scene-save';
      badge.hidden=true;
      card.querySelector('.scene-copy').append(badge);
    }
    if (id==='atlas') {
      card.setAttribute('aria-haspopup','dialog');
      card.setAttribute('aria-controls','shanhe-map');
    }
    if (id==='guide') card.setAttribute('aria-controls','tour-guide');
    if (!buttonId) card.onclick=()=>scene.parent?follow(id):launch(id);
    card.addEventListener('click',()=>visit(id),true);
    row.append(card);
    const star=button('','scene-star');
    star.innerHTML=ico('star',16);
    star.setAttribute('aria-label','收藏'+name);
    star.onclick=()=>{
      if (pinned.has(id)) pinned.delete(id);
      else pinned.add(id);
      persist();render(false);
    };
    row.append(star);
    if (children.length) {
      const branch=button(children.length+' 处','scene-branch');
      branch.insertAdjacentHTML('beforeend',ico('right',12));
      branch.setAttribute('aria-label','查看'+name+'的分支');
      branch.onclick=()=>{parent=id;search.value='';render()};
      row.append(branch);
    }
    scenes.append(row);
    cards.set(id,{scene,row,card,star,hint});
  }
  try {
    const data=JSON.parse(browserStorage.get(storageKey));
    if (Array.isArray(data?.recent)) recent=data.recent.filter(id=>cards.has(id)).slice(0,6);
    if (Array.isArray(data?.pinned)) data.pinned.filter(id=>cards.has(id)).forEach(id=>pinned.add(id));
  } catch {}

  function update() {
    for (const [id,{card,hint}] of cards) {
      hint.textContent=shortcuts.label('scene:'+id);
      hint.hidden=!hint.textContent;
      if (id!=='chick') card.title=card.querySelector('small').textContent+(hint.hidden?'':' ('+hint.textContent+')');
    }
    for (const [id,action] of [['scene-open','menu'],['scene-skills','skills'],['shortcut-open','keys']]) {
      const label=shortcuts.label(action);
      $(id).querySelector('kbd').textContent=label;
      $(id).title=$(id).getAttribute('aria-label')+' ('+label+')';
    }
    refresh();
  }
  function render(top=true) {
    const words=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const match=(...parts)=>words.every(word=>parts.join(' ').toLowerCase().includes(word));
    let count=0;
    if (isSettings) {
      count=editor.filter(filter,match);
    } else {
      for (const [id,{scene,row,star,card}] of cards) {
        row.hidden=parent ? scene.parent!==parent :
          filter===-2 ? !pinned.has(id) : filter===-3 ? !recent.includes(id) :
          (filter!==-1 && filter!==scene.group) || (!words.length && !!scene.parent);
        if (row.hidden || !match(id,scene.name,scene.label,scene.description)) {row.hidden=true;continue}
        row.style.order=filter===-3?recent.indexOf(id):0;
        star.setAttribute('aria-pressed',String(pinned.has(id)));
        const art=card.firstElementChild;
        if (!art.firstChild) art.append(sceneArt(scene));
        count++;
      }
    }
    $('scene-empty').hidden=!!count;
    $('scene-empty').textContent=words.length?'没有匹配项，试试其他关键词。':filter===-2?'点亮场景旁的星标即可收藏。':'还没有最近到访的场景。';
    $('scene-result').textContent=count+(isSettings?' 项':' 处');
    $('scene-return').hidden=!parent;
    $('scene-return').textContent=parent?'‹  '+cards.get(parent).scene.name:'';
    for (const tab of filters.children) tab.setAttribute('aria-pressed',String(!parent && +tab.dataset.index===filter));
    if (top) (isSettings?settings:scenes).scrollTop=0;
  }
  function show(bindings) {
    isSettings=bindings;
    filter=-1;parent='';search.value='';
    status.hidden=!bindings;
    status.textContent='';
    scenes.hidden=bindings;
    settings.hidden=!bindings;
    $('shortcut-toolbar').hidden=!bindings;
    $('scene-menu-title').textContent=bindings?'快捷键':'场景与玩法';
    $('scene-tab').setAttribute('aria-pressed',String(!bindings));
    $('shortcut-tab').setAttribute('aria-pressed',String(bindings));
    search.placeholder=bindings?'搜索操作、玩法或按键':'搜索地点、玩法与分支';
    filters.replaceChildren();
    function add(index,text) {
      const item=button(text,'scene-filter');
      item.dataset.index=index;
      item.onclick=()=>{parent='';filter=index;render()};
      filters.append(item);
    }
    add(-1,'全部');
    (bindings?shortcuts.groups:sceneGroups).forEach(({label},i)=>add(i,label));
    if (!bindings) {add(-2,'收藏');add(-3,'最近')}
    render();
  }
  function open(bindings=false) {
    if (dialog.open) return;
    if (!allowed()) {
      if (!bindings || !(resume=pauseControls())) return;
    } else prepare();
    shortcuts.clear();
    $('scene-tab').disabled=!!resume;
    $('scene-skills-tab').disabled=!!resume;
    show(bindings);
    dialog.showModal();
    trigger.setAttribute('aria-expanded','true');
    $(bindings?'shortcut-tab':'scene-tab').focus();
  }
  $('scene-mark').innerHTML=emblem;
  $('scene-search-mark').innerHTML=ico('search',18);
  for (const [id,icon] of [['scene-open','navigation'],['shortcut-open','keys'],['scene-skills','skills']])
    $(id).insertAdjacentHTML('afterbegin',ico(icon,17));
  $('scene-tab').onclick=()=>show(false);
  $('shortcut-tab').onclick=()=>show(true);
  $('scene-return').onclick=()=>{parent='';render()};
  $('scene-skills').onclick=()=>skills();
  $('scene-skills-tab').onclick=()=>{close();skills()};
  $('shortcut-open').onclick=()=>open(true);
  trigger.onclick=()=>open();
  search.oninput=()=>render();
  $('scene-close').onclick=close;
  dialog.oncancel=e=>{e.preventDefault();close()};
  dialog.addEventListener('click',e=>{
    if (e.target===dialog && !dialog.matches(':hover')) close();
  });
  update();

  return {
    activate(id){if (allowed()) cards.get(id)?.card.click()},
    previous(){if (allowed()) cards.get(recent.find(id=>id!=='chick' && id!==location.hash.slice(1)))?.card.click()},
    settings(id){open(true);if(dialog.open&&id)editor.begin(id)},
    key(e) {
      if (e.type==='keyup' && consumed.delete(e.code)) {
        if (dialog.open && editor.active) editor.key(e);
        e.preventDefault();e.stopImmediatePropagation();
        return true;
      }
      if (!dialog.open) return false;
      e.stopImmediatePropagation();
      if (e.type==='keyup') return true;
      consumed.add(e.code);
      if (editor.active) editor.key(e);
      else if (plainKey(e) && e.code==='Escape') {
        e.preventDefault();
        if (search.value) {search.value='';render()}
        else if (parent) {parent='';render()}
        else close();
      }
      return true;
    },
    refresh:update,
  };
}
