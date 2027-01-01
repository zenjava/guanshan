import {joinedAtlas} from './joined.js';
import {Vector3} from 'three';
import {scenery,river,drawAtlas} from './compass-art.js';
import {compassStyle} from './compass-style.js';
import {cavern} from '../../../world/atlas/application/sites.js';
import {falls} from '../../../world/water/domain/watershed.js';

const glyph=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const mountain=glyph('M2 19l7-14 5 10 3-6 5 10H2zM6 11l2 1 2-2 2 2');
const waves=glyph('M3 6q2-3 5 0t5 0 5 0 4 0M3 12q2-3 5 0t5 0 5 0 4 0M3 18q2-3 5 0t5 0 5 0 4 0');
const ascent=glyph('M3 18q8 0 17-13M12 5h8v8');
const arrow=glyph('M8 4l8 8-8 8');
const eye=glyph('M2 12q10-15 20 0-10 15-20 0zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0');
const boat=glyph('M2 12l2 5h16l2-5H2ZM3 21q2-2 4 0t4 0 4 0 4 0 3 0M7 12l8-10 2 1-6 9M13 12l2-3m-9 3 3-4');
const chute=glyph('M2 11a10 9 0 0 1 20 0q-3-3-6 0-4-3-8 0-3-3-6 0Zm6 0Q8 5 12 2q4 3 4 9M2 11l8 7m12-7-8 7m-6-7 2 7m6-7-2 7m-4 0h4v4h-4Z');
const arch=glyph('M2 19l1-7 4-6 5-2 6 3 3 6 1 6H2zM8 19v-6l4-3 4 3v6');
const panel=`
  <div class="aw-top">
    <div class="aw-title" id="shanhe-title"><strong>山河图</strong><b>观山</b></div>
    <div class="aw-mode" role="group" aria-label="地图范围">
      <button data-chart="world" aria-pressed="true">${mountain}山河全境</button>
      <button data-chart="river" aria-pressed="false">${waves}沿溪寻景</button>
    </div>
    <button class="aw-close" title="关闭山河图 (Esc)" aria-label="关闭山河图">${glyph('M6 6l12 12M6 18L18 6')}</button>
  </div>
  <div class="aw-body">
    <svg class="aw-ink" aria-hidden="true"></svg>
    <div class="aw-pins" role="group" aria-label="选择目的地"></div>
    <div class="aw-wind" aria-hidden="true">
      <svg viewBox="0 0 80 98">
        <text x="40" y="16" fill="currentColor" text-anchor="middle" stroke="none">北</text>
        <circle cx="40" cy="58" r="28"/><circle cx="40" cy="58" r="24" stroke-dasharray="1 5.28"/>
        <path d="M6 58h68M40 23v69M28 73l12-49 12 49-12-9z" fill="#173632"/>
        <path d="M40 24v40l12 9Z" fill="currentColor"/>
      </svg>
    </div>
    <div class="aw-scale"></div>
  </div>
  <div class="aw-foot">
    <div class="aw-use">
      <div class="aw-intent" role="group" aria-label="前往方式">
        <button data-intent="fly" aria-pressed="true">${ascent}御剑飞行</button>
        <button data-intent="drop" aria-pressed="false">${chute}空降</button>
        <button data-intent="visit" aria-pressed="false">${eye}观景</button>
      </div>
      <span class="aw-tip" role="status">点选地点即可飞往</span>
    </div>
    <div class="aw-rides" role="group" aria-label="空中俯瞰">
      <span>${ascent}空中俯瞰</span>
      <button data-go="fly-snow" aria-label="空中俯瞰霁雪岭">霁雪岭${arrow}</button>
      <button data-go="fly-falls" aria-label="空中俯瞰飞瀑">观飞瀑${arrow}</button>
      <button data-go="fly-lake" aria-label="空中俯瞰青潭">青潭${arrow}</button>
    </div>
    <button data-go="cave-gate" class="aw-entry">${arch}岩洞石门</button>
  </div>`;

// A few projected names, not a second scene or per-frame raycasts. Cull
// everything behind the camera, keep the avatar and the centre clear, and
// never animate a marker across the screen when it was previously hidden.
function flightLabels(){
  const root=document.createElement('div');
  root.id='shanhe-beacons';root.hidden=true;root.setAttribute('aria-hidden','true');
  document.body.append(root);
  const p=new Vector3(),rows=[...scenery,{...falls,name:'溪源瀑布',y:falls.top}].map(site=>{
    const node=document.createElement('i'),range=document.createElement('small');
    node.append(site.name,range);node.hidden=true;root.append(node);
    const y=site.id==='snow-ridge'?site.arrival[1]:site.y;
    return {site,node,range,y,sx:0,sy:0,score:0,distance:0};
  });
  const shown=[];
  let last=-Infinity;
  function hide(){
    if(!root.hidden){root.hidden=true;last=-Infinity;}
  }
  function update(camera,player){
    const now=performance.now();
    if(now-last<92)return;
    last=now;
    const w=innerWidth,h=innerHeight,small=w<640;
    const size=small?112:141,cap=small?2:3;
    const minY=h<451?80:Math.min(h*.23,139);
    shown.length=0;
    // Read the camera once. Entries retain the marker's physical height,
    // while a modest vertical allowance puts the label above the crest.
    for(const r of rows){
      const {site,y}=r;
      r.score=Infinity;
      const d=Math.hypot(site.x-player.x,y-(player.y||0),site.z-player.z);
      if(d<62||d>6700)continue;
      p.set(site.x,y+(site.saint?115:18),site.z).project(camera);
      if(p.z< -1||p.z>1||Math.abs(p.x)>1-size/w||Math.abs(p.y)>1)continue;
      const x=(1+p.x)*w*.5,screenY=(1-p.y)*h*.5-38;
      if(screenY<minY||screenY>h*.72)continue;
      const sy=Math.abs(x-w*.5)<size*.69?Math.min(screenY,h*.38):screenY;
      if(sy<minY)continue;
      r.sx=x;r.sy=sy;r.distance=d;
      r.score=d+800*Math.abs(p.x)+(r.node.hidden?90:0);
    }
    rows.sort((a,b)=>a.score-b.score);
    for(const r of rows){
      const {node,sx:x,sy:y,distance:d}=r;
      if(!Number.isFinite(r.score)||shown.length>=cap||shown.some(t=>Math.abs(t.sx-x)<size&&Math.abs(t.sy-y)<36)){
        node.hidden=true;continue;
      }
      shown.push(r);
      const value=d<1000?Math.round(d)+' 米':(d/1000).toFixed(2)+' 公里';
      if(r.range.textContent!==value)r.range.textContent=value;
      node.style.transform=`translate3d(${Math.round(x)}px,${Math.round(y)}px,0) translate(-50%,-50%)`;
      node.hidden=false;
    }
    if(root.hidden)root.hidden=false;
  }
  return {hide,update};
}

export function createCompass({terrain,walker,go,drop,close,radius,rafting}){
  const style=document.createElement('style');style.textContent=compassStyle;document.head.append(style);
  const map=document.createElement('section');
  map.id='shanhe-map';map.hidden=true;map.setAttribute('role','dialog');map.setAttribute('aria-modal','true');
  map.setAttribute('aria-labelledby','shanhe-title');map.innerHTML=panel;document.body.append(map);
  const pins=map.querySelector('.aw-pins'),paper=map.querySelector('.aw-ink');
  const modes=map.querySelectorAll('[data-chart]'),labels=flightLabels();
  const intents=map.querySelectorAll('[data-intent]'),hint=map.querySelector('.aw-tip');
  const entry=map.querySelector('.aw-entry');
  const joined=joinedAtlas(map,terrain,walker,redraw);
  let previous,near=false,paint=0,intent='fly',projection,press;
  function updateMode(){
    map.classList.toggle('aw-dropping',intent!=='visit');
    for(const b of intents)b.setAttribute('aria-pressed',String(intent===b.dataset.intent));
    const action=intent==='fly'?'飞往':intent==='drop'?'空降到':'前往';
    hint.textContent=intent==='visit'?'点地名观景':'点地名或地图'+(intent==='fly'?'直达':'空降');
    if(!near&&intent==='fly')hint.textContent='点选目的地 · 滚轮缩放';
    pins.setAttribute('aria-label',intent==='visit'?'选择观景地点':intent==='fly'?'选择飞行目的地':'选择空降地点');
    for(const b of pins.querySelectorAll('[data-go]'))b.title=action+b.getAttribute('aria-label');
    for(const wire of paper.querySelectorAll('[data-wire]')){
      const btn=pins.querySelector(`[data-go="${wire.dataset.wire}"]`);
      wire.querySelector('title').textContent=btn.title;
    }
  }
  function redraw(){
    paint=0;
    if(!map.hidden){
      projection=near?drawAtlas(paper,pins,near?river:scenery,near,radius):joined.draw();
      updateMode();
    }
  }
  function onResize(){
    if(!map.hidden&&!paint)paint=requestAnimationFrame(redraw);
  }
  function choose(chart){
    near=chart==='river';map.classList.toggle('linked',!near);joined.reset();
    const showRaft=near&&rafting;
    entry.innerHTML=showRaft?boat+'皮筏漂流':arch+'岩洞石门';
    entry.dataset.go=showRaft?'raft':'cave-gate';
    entry.classList.toggle('aw-raft',!!showRaft);
    for(const btn of modes)btn.setAttribute('aria-pressed',String(btn.dataset.chart===chart));
    pins.innerHTML=(near?river:scenery).map(site=>`
      <button class="aw-${site.tone}" data-go="${site.id}" title="前往${site.name} · ${site.sub}" aria-label="${site.name}">
        <span><b>${site.name}</b><small>${site.sub}</small></span><i class="aw-needle" aria-hidden="true"></i>
      </button>`).join('');
    redraw();
  }
  function land(site){
    if(!site)return;
    if(terrain.outside(site.x,site.z)){
      hint.textContent='请点选陆地或东南海域';return;
    }
    const error=drop(site,intent==='fly');
    if(error)hint.textContent=error;
  }
  function chooseSite(id){
    if(!near&&joined.sites.some(s=>s.id===id)&&!scenery.some(s=>s.id===id))return land(joined.sites.find(s=>s.id===id));
    if(intent==='visit'||id==='raft'||id.startsWith('fly-'))return go(id);
    land(id==='cave-gate'?cavern:(near?river:scenery).find(site=>site.id===id));
  }
  map.addEventListener('pointerdown',e=>{
    press=e.isPrimary?{x:e.clientX,y:e.clientY}:null;
  });
  map.addEventListener('pointercancel',()=>{press=null});
  map.addEventListener('click',e=>{
    if(map.hidden)return;
    e.stopPropagation();
    const start=press;press=null;
    if(e.detail&&start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>9)return;
    const wire=e.target.closest('[data-wire]');
    if(wire)return chooseSite(wire.dataset.wire);
    const b=e.target.closest('button');
    if(!b){
      if(intent==='visit'||!projection||!e.target.closest('.aw-body'))return;
      if(!start||Math.hypot(e.clientX-start.x,e.clientY-start.y)>9)return;
      const rect=paper.getBoundingClientRect();
      if(rect.width&&rect.height)land(projection.unproject(
        (e.clientX-rect.left)*projection.w/rect.width,
        (e.clientY-rect.top)*projection.h/rect.height));
    }
    else if(b.dataset.go)chooseSite(b.dataset.go);
    else if(b.dataset.intent){intent=b.dataset.intent;updateMode()}
    else if(b.dataset.chart)choose(b.dataset.chart);
    else close();
  });
  for(const type of ['pointerover','pointerout','focusin','focusout']){
    pins.addEventListener(type,e=>{
      const id=e.target.closest('button')?.dataset.go;
      if(id)paper.querySelector(`[data-wire="${id}"]`)?.classList.toggle('aw-lit',type==='pointerover'||type==='focusin');
    });
  }
  function keys(e){
    if(map.hidden)return;
    e.stopImmediatePropagation();
    if(e.key==='Escape'){e.preventDefault();if(!e.repeat)close();return}
    if(e.key==='Tab'){
      const rows=map.querySelectorAll('button');
      const first=rows[0],last=rows[rows.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    }
  }
  function open(chart='world'){
    if(map.hidden)previous=document.activeElement;
    labels.hide();intent='fly';press=null;map.hidden=false;choose(chart);
    window.addEventListener('resize',onResize);
    window.addEventListener('keydown',keys,true);
    modes[near?1:0].focus({preventScroll:true});
  }
  function hide(){
    if(map.hidden)return;
    map.hidden=true;
    window.removeEventListener('resize',onResize);
    window.removeEventListener('keydown',keys,true);
    if(paint){cancelAnimationFrame(paint);paint=0;}
    if(previous?.isConnected)previous.focus?.({preventScroll:true});
    previous=null;
  }
  return {open,hide,get visible(){return !map.hidden},
    tick(camera,playerPos,isFreeFlying){
      if(!isFreeFlying||!map.hidden||!playerPos)return labels.hide();
      labels.update(camera,playerPos);
    }};
}
