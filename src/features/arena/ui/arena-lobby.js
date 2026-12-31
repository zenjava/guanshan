import { characters } from '../../characters/domain/characters.js';
import { arenas, mapFor, matchOptions, MATCH_RULES, MATCH_SIZES, HEAVEN, WORLD, WORLD_OPPONENTS } from '../domain/arena-layouts.js';
import { lobbyStyle } from './arena-lobby-style.js';

const dragonIcon='<path d="M11 8 6 3l8 3 3-5 1 6 5 2-3 4-5-2-3 4c6 0 8 4 5 7-4 4-11 1-14-3 7 3 10 2 9 0-2-2-9 0-10-4-1-2 2-6 9-7Z"/><circle cx="17.7" cy="9" r=".7"/>';
const footIcon='<path d="M10 5a3 3 0 1 1 6 0 3 3 0 0 1-6 0ZM4 13l6-4 5 2 8-5m-8 5 2 5-6-1-4 7m4-7 3 3 6 4M6 10l-3 6m13-8 2 3"/>';
const icon=d=>'<svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65" aria-hidden="true">'+d+'</svg>';

function thumbnail(p){
  const {wide:w,deep:d}=p;
  const m=Math.max(w,d)*1.08;
  const network=p.id==='meadow'?'M-3 26C-1 8 4 -5 1 -25M-24 1Q0 3 24 -6':
    p.id==='alleys'?'M-46 0H46M0 44V-44M-39 -44V44M39 -44V44':
    p.id===HEAVEN?'M0 102V-72M-54 -55V55H54V-55ZM-83 0H83':'M-60 23H60M-60 -23H60M0 52V-52';
  const blocks=p.blocks.map(({u,v,w,d,h})=>`<rect x="${u-w/2}" y="${v-d/2}" width="${w}" height="${d}" rx=".22" opacity="${h>1.8?.95:.61}"/>`).join('');
  return `<svg class="match-diagram" viewBox="${-m*1.78} ${-m} ${m*3.56} ${m*2}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
   <defs><pattern id="paper-${p.id}" width="${m/6}" height="${m/6}" patternUnits="userSpaceOnUse"><path stroke="#fff" stroke-opacity=".12" fill="none" stroke-width="${m/100}" d="M0 0V${m/6}H${m/6}"/></pattern></defs>
   <rect x="${-m*1.78}" y="${-m}" width="${m*3.56}" height="${m*2}" fill="${p.paper}"/><rect x="${-m*1.78}" y="${-m}" width="${m*3.56}" height="${m*2}" fill="url(#paper-${p.id})"/>
   <path d="${network}" stroke="currentColor" stroke-opacity=".19" stroke-width="${m*.115}" fill="none"/>
   <rect x="${-w}" y="${-d}" width="${w*2}" height="${d*2}" rx=".8" stroke="currentColor" stroke-opacity=".8" stroke-width="${m*.014}" fill="#07182244"/>
   <g fill="#0008" transform="translate(${m*.025} ${m*.03})">${blocks}</g><g fill="currentColor">${blocks}</g>
   <g transform="translate(0 ${p.spawn}) scale(${m/20})"><circle r="2.1" fill="#8ffbdb" opacity=".23"/><path d="M0-1.75 1.39 1.3 0 .7-1.39 1.3Z" fill="#c6fff5" stroke="#b9fbde" stroke-width=".3"/></g></svg>`;
}
export function createMatchLobby({start,cancel}){
  const el=document.createElement('dialog');
  const style=document.createElement('style');
  style.textContent=lobbyStyle;document.head.append(style);
  el.id='match-lobby';
  el.setAttribute('aria-labelledby','match-heading');
  el.innerHTML=`<div class="match-top"><div><h2 id="match-heading">真人 CS</h2><span>选择战场</span></div>
    <button class="match-close" aria-label="关闭战场选择" title="返回 (Esc)">${icon('<path d="M6 6L20 20M6 20L20 6"/>')}</button></div>
    <div class="match-places" role="group" aria-label="对战场景">
      ${arenas.map(m=>`<button data-map="${m.id}" style="--ink:${m.ink}" aria-label="${m.name}">${thumbnail(m)}
        <span class="map-size">${m.wide*2} × ${m.deep*2} m</span><span class="map-title">${m.name}<small>${m.tag}</small></span></button>`).join('')}
    </div>
    <p class="match-info"></p>
    <div class="match-line"><h3>出战方式</h3><div role="group" aria-label="出战方式">
      <button data-choice="foot">${icon(footIcon)}步战</button><button data-choice="dragon">${icon(dragonIcon)}骑龙</button></div></div>
    <div class="match-line match-characters"><h3>角色造型</h3><div role="group" aria-label="角色造型">
      ${Object.entries(characters).map(([id, {name, ability, shortcut}]) =>
        `<button data-avatar="${id}"><strong>${name}</strong>${ability ? `<small>${ability}${shortcut ? '、' + shortcut : ''}</small>` : ''}</button>`).join('')}</div></div>
    <div class="match-line"><h3>同场人数</h3><div role="group" aria-label="同场人数">
      ${MATCH_SIZES.map(n=>`<button data-n="${n}">${n===WORLD_OPPONENTS?'全图 ':''}${n+1} 人</button>`).join('')}</div></div>
    <div class="match-line match-rules"><h3>对局模式</h3><div role="group" aria-label="对局模式">
      ${Object.entries(MATCH_RULES).map(([id, {name}])=>`<button data-rule="${id}">${name}</button>`).join('')}</div></div>
    <div class="match-bottom"><div aria-live="polite"><b></b><small></small></div><button class="match-start"></button></div>`;
  document.body.append(el);
  const get=q=>el.querySelector(q);
  let map,n,dragon,rule,avatar,before,info='';
  function refresh(){
    const field=mapFor(map);
    const pressed=(btn,on)=>btn.setAttribute('aria-pressed',String(on));
    for(const btn of el.querySelectorAll('[data-map]'))pressed(btn,btn.dataset.map===map);
    for(const btn of el.querySelectorAll('[data-choice]'))pressed(btn,(btn.dataset.choice==='dragon')===dragon);
    for(const btn of el.querySelectorAll('[data-avatar]'))pressed(btn,btn.dataset.avatar===avatar);
    get('.match-characters').hidden = dragon;
    for(const btn of el.querySelectorAll('[data-rule]'))pressed(btn,btn.dataset.rule===rule);
    for(const btn of el.querySelectorAll('[data-n]')){
      pressed(btn,+btn.dataset.n===n);
      const next=matchOptions(map,+btn.dataset.n);
      btn.title=next.map!==map?'选择后切换至'+mapFor(next.map).name:'你和 '+btn.dataset.n+' 名 AI 对战';
    }
    get('.match-info').textContent=info||field.hint;
    get('.match-bottom b').textContent=field.name+'　·　你和 '+n+' 名 AI';
    get('.match-bottom small').textContent=dragon?'J 元气炮　空格升空　Q 下降　O 技能':'鼠标开火　V 切换视角　O 技能　Esc 暂停';
    get('.match-start').textContent=dragon?'骑龙出战':'开始步战';
  }
  function close(launch){
    if(!el.open)return;
    el.close();
    if(launch)start({map,n,dragon,rule,avatar});
    else {
      if(before?.isConnected)before.focus({preventScroll:true});
      cancel();
    }
    before=null;
  }
  function show(options){
    if(el.open)return;
    before=document.activeElement;
    ({map,n,dragon,rule,avatar}=options);
    info='';refresh();el.showModal();el.scrollTop=0;
    (get('[data-map][aria-pressed=true]')||get('[data-n][aria-pressed=true]')).focus({preventScroll:true});
  }
  el.onclick=e=>{
    const button=e.target.closest('button');
    if(!button)return;
    info='';
    const d=button.dataset;
    if(d.map){
      map=d.map;
      if(map===HEAVEN)n=mapFor(map).max;
      else if(n>mapFor(map).max){
        n=mapFor(map).max;
        info=mapFor(map).name+'最多容纳 '+(n+1)+' 人。';
      }
    }else if(d.n){
      const previousMap=map;
      ({n,map}=matchOptions(map,+d.n));
      if(previousMap!==WORLD&&map==='alleys'&&previousMap!==map)
        info='已切换到更大的赤砖古巷，也可选择山海货场。';
    }else if(d.choice)dragon=d.choice==='dragon';
    else if(d.rule)rule=d.rule;
    else if(d.avatar)avatar=d.avatar;
    else return close(button.classList.contains('match-start'));
    refresh();
  };
  el.oncancel=e=>{e.preventDefault();close(false)};
  function key(e){
    if(!el.open)return false;
    e.stopImmediatePropagation();
    if(e.code==='Escape'){e.preventDefault();if(!e.repeat)close(false)}
    return true;
  }
  return {show,key,get visible(){return el.open},cancel:()=>close(false)};
}
