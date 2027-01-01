import {rideTypes} from '../application/rides-drive.js';
import {style,symbols} from './rides-style.js';

const touchKeys={boost:'ShiftLeft',brake:'KeyX',rise:'Space',down:'KeyQ',fastRise:'KeyZ',fastDown:'KeyB'};
export function rideUI({choose,go,exit,swap,cloud,press,stick,action}){
  const layer=document.createElement('section');
  layer.id='rides';layer.hidden=true;layer.setAttribute('aria-label','载具');
  layer.innerHTML=`<style>${style}</style>
    <div class="r-title"><h2></h2><p></p></div>
    <div class="r-tools">
      <button type="button" class="glass r-pill r-clouds" title="Shift + 空格 登临空岛">登临空岛</button>
      <button type="button" class="glass r-pill r-swap">换乘 <kbd>R</kbd></button>
      <button type="button" class="glass r-pill r-exit"><span>返回</span><kbd>Esc</kbd></button>
    </div>
    <div class="r-preview">
      <div>
        <button class="glass r-pill" data-goto="nimbus">筋斗云 · 起飞</button>
        <button class="glass r-pill r-submarine" data-goto="submarine">潜水艇 · 前往青潭</button>
      </div>
      <p>左右切换 · 拖动环视 · 滚轮缩放</p>
      <div class="glass r-board">
        <div class="r-list" role="group" aria-label="选择载具">
          ${Object.entries(rideTypes).map(([id,spec])=>`<button type="button" data-ride="${id}" aria-pressed="false" title="${spec.name}">${symbols[id]}${id==='tank'?'99B 坦克':id==='jet'?'六代机':spec.name}</button>`).join('')}
        </div>
        <button type="button" class="r-primary">出发<svg viewBox="0 0 24 24"><path d="M3 12h18m-8-7 8 7-8 7"/></svg></button>
      </div>
    </div>
    <div class="glass r-meter">
      <div><strong></strong><small></small></div>
      <div><output>0</output><span>km/h</span></div>
      <span></span><i aria-hidden="true"></i>
    </div>
    <div class="r-hint"></div>
    <div class="r-venues" hidden>
      <button class="glass r-pill" data-goto="hunt"><span>狩猎</span> <kbd>H</kbd></button>
      <button class="glass r-pill" data-goto="duel">真人 CS <kbd>C</kbd></button>
      <button class="glass r-pill" data-goto="dive">下潜 <kbd>N</kbd></button>
    </div>
    <div class="r-combat" hidden>
      <div class="r-reticle" aria-hidden="true"><b></b></div>
      <div class="r-weapons">
        <div class="glass r-telemetry"><span class="r-readout"></span><i></i><span class="r-results"></span></div>
        <div class="r-keys">
          <button class="glass r-pill" data-goto="take" hidden>拾取 <kbd>F</kbd></button>
          <button class="glass r-pill" data-goto="round" hidden><span>换空对地</span><kbd>K</kbd></button>
          <button class="glass r-pill" data-goto="target">换靶 <kbd>T</kbd></button>
          <button class="glass r-pill" data-goto="fire"><span>开炮</span><kbd>J</kbd></button>
        </div>
      </div>
    </div>
    <button class="r-stick" type="button" aria-label="方向与油门" tabindex="-1"><svg viewBox="0 0 100 100"><path d="m44 9 6-6 6 6M9 44l-6 6 6 6m35 35 6 6 6-6m35-47 6 6-6 6"/></svg><span></span></button>
    <div class="r-touch">
      <div>
        <button type="button" class="glass" data-action="rise" tabindex="-1"><svg viewBox="0 0 24 24"><path d="M5 14l7-7 7 7"/></svg>上升</button>
        <button type="button" class="glass" data-action="fastRise" tabindex="-1" aria-keyshortcuts="Z" title="按住快速上升（Z）"><svg viewBox="0 0 24 24"><path d="m5 16 7-6 7 6M5 10l7-6 7 6"/></svg>快升</button>
        <button type="button" class="glass" data-action="down" tabindex="-1"><svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7"/></svg>下降</button>
        <button type="button" class="glass" data-action="fastDown" tabindex="-1" aria-keyshortcuts="B" title="按住快速下降（B）"><svg viewBox="0 0 24 24"><path d="m5 8 7 6 7-6M5 14l7 6 7-6"/></svg>快降</button>
      </div>
      <button type="button" class="glass" data-action="brake" tabindex="-1"><svg viewBox="0 0 24 24"><path d="M5 4a11 11 0 0 0 0 16M19 4a11 11 0 0 1 0 16M12 7v5m0 3v1"/><circle cx="12" cy="12" r="7.5"/></svg>制动</button>
      <button type="button" class="glass" data-action="boost" tabindex="-1"><svg viewBox="0 0 24 24"><path d="m5 18 7-7 7 7M5 12l7-7 7 7"/></svg>加速</button>
    </div>
    <div hidden class="glass r-callout" role="status"></div>`;
  document.body.append(layer);
  const $=s=>layer.querySelector(s);
  const combat=$('.r-combat'),reticle=$('.r-reticle'),reading=$('.r-readout'),result=$('.r-results');
  const fire=$('[data-goto="fire"]'),round=$('[data-goto="round"]'),take=$('[data-goto="take"]');
  const target=$('[data-goto="target"]');
  for(const b of layer.querySelectorAll('[data-goto]'))b.onclick=()=>action(b.dataset.goto);
  const controls=Array.from(layer.querySelectorAll('[data-action]'));
  const options=Array.from(layer.querySelectorAll('[data-ride]'));
  const status=$('.r-callout'),meter=$('.r-meter'),count=$('output'),mode=$('small'),detail=$('.r-meter>span');
  const set=(el,t)=>{if(el.textContent!==t)el.textContent=t};
  const pad=$('.r-stick'),knob=$('.r-stick span');
  let stickId=null,calloutTime=0,callout='',menu=false,lastPercent=-1;
  for(const b of options)b.onclick=()=>choose(b.dataset.ride);
  $('.r-primary').onclick=go;
  $('.r-exit').onclick=exit;
  $('.r-swap').onclick=swap;
  $('.r-clouds').onclick=cloud;
  for(const button of controls){
    const key=touchKeys[button.dataset.action];
    let id=null;
    button.onpointerdown=e=>{
      if(id!==null||e.button!==0)return;
      e.preventDefault();
      id=e.pointerId;
      button.setPointerCapture(id);
      button.setAttribute('aria-pressed','true');
      press(key,true);
    };
    button.onpointercancel=button.onlostpointercapture=button.onpointerup=e=>{
      if(id!==e.pointerId)return;
      id=null;
      button.setAttribute('aria-pressed','false');
      press(key,false);
    };
    button.reset=()=>{id=null;button.setAttribute('aria-pressed','false')};
  }

  function drag(e){
    if(stickId!==e.pointerId)return;
    const b=pad.getBoundingClientRect(),r=b.width*.35;
    const x=e.clientX-b.x-b.width*.5,y=e.clientY-b.y-b.height*.5;
    const length=Math.max(r,Math.hypot(x,y)),h=x/length,v=y/length;
    knob.style.transform=`translate(${h*r}px,${v*r}px)`;
    const dead=a=>Math.sign(a)*Math.min(1,Math.max(0,(Math.abs(a)-.10)/.78));
    stick(-dead(h),-dead(v));
  }
  pad.onpointerdown=e=>{
    if(stickId!==null||e.button!==0)return;
    e.preventDefault();
    stickId=e.pointerId;
    pad.setPointerCapture(stickId);drag(e);
  };
  function resetStick(){
    stickId=null;stick(0,0);knob.style.transform='';
  }
  pad.onpointermove=drag;
  pad.onlostpointercapture=pad.onpointercancel=pad.onpointerup=e=>{
    if(stickId===e.pointerId)resetStick();
  };
  function reset(){
    resetStick();
    for(const c of controls)c.reset();
  }

  function hint(text,seconds=2.3){
    callout=text;
    calloutTime=seconds;
    set(status,text);
    status.hidden=!text;
  }
  function show(id,selecting,viaLane,hunting=false){
    const s=rideTypes[id],dragon=id==='dragon',jet=id==='jet',tank=id==='tank';
    menu=selecting;
    document.body.classList.add('riding');
    layer.hidden=false;
    $('.r-tools').hidden=false;
    hint('',0);
    $('.r-preview').hidden=$('.r-title').hidden=!menu;
    $('.r-swap').hidden=pad.hidden=$('.r-touch').hidden=meter.hidden=$('.r-hint').hidden=menu;
    $('.r-clouds').hidden=$('.r-venues').hidden=menu||!dragon;
    $('.r-touch>div').hidden=menu||!(dragon||jet);
    set($('[data-goto="hunt"] span'),hunting?'返回村庄':'狩猎');
    layer.dataset.id=id;
    combat.hidden=menu||!(tank||jet||dragon);
    take.hidden=true;
    target.hidden=dragon;
    round.hidden=!jet;
    reticle.classList.remove('locked');
    set($('.r-exit span'),menu?'返回':id==='horse'?'下马':dragon?'下龙':jet?'降落离机':'下车');
    set($('.r-title h2'),s.name);
    set($('.r-title p'),jet?'山脊起降坪 · 空中演练':tank?'独立炮塔 · 主炮射击':dragon?'云城 · 狩猎 · 真人 CS':(viaLane?'田边村道':s.sub)+' · '+Math.round(s.top*3.6)+' km/h');
    set($('.r-preview>p'),matchMedia('(pointer: coarse)').matches?'点选载具 · 拖动环视 · 双指缩放':'左右切换 · 拖动环视 · 滚轮缩放');
    set($('.r-meter strong'),s.name);
    set($('.r-hint'),jet?'WASD 驾驶 · 悬停 A/D 横移 · 空格升 Q 降 · Shift 加速 · X 减速 · E 返航':tank?'WASD 驾驶 · 拖动瞄准 · 左键开炮 · X 制动':dragon?'WASD 移动 · 悬停 A/D 横移 · 空格升 Q 降 · Shift 加速 · 左键元气炮':'WASD 操纵 · Shift 加速 · X 制动 · 拖动环视 · 双击回正');
    for(const b of options)b.setAttribute('aria-pressed',String(b.dataset.ride===id));
  }
  let previousX,previousY,previousPct;
  function sight({text,score,label,locked,left,top,cooldown,ratio,canTake,swapLabel}){
    if(combat.hidden)return;
    set(reading,text);set(result,score);
    set(fire.firstElementChild,label);
    take.hidden=!canTake;
    if(swapLabel)set(round.firstElementChild,swapLabel);
    const loading=cooldown>0;
    if(loading!==fire.classList.contains('loading')){
      fire.classList.toggle('loading',loading);
      fire.setAttribute('aria-disabled',String(loading));
    }
    const pct=Math.round(ratio*100);
    if(pct!==previousPct){fire.style.setProperty('--reload',pct+'%');previousPct=pct}
    reticle.classList.toggle('locked',locked);
    const x=Math.round(left*1000)*.1,y=Math.round(top*1000)*.1;
    if(x!==previousX){reticle.style.left=x+'%';previousX=x}
    if(y!==previousY){reticle.style.top=y+'%';previousY=y}
  }
  function update(st,dt){
    if(menu)return;
    calloutTime-=dt;
    const msg=calloutTime>0?callout:st.blocked;
    set(status,msg);status.hidden=!msg;
    const horizontal=Math.hypot(st.speed,st.sideSpeed);
    const speed=Math.round(Math.hypot(horizontal,st.climb)*3.6);
    set(count,String(speed));
    const airMode=Math.abs(st.sideSpeed)>.4?(st.sideSpeed>0?'左移':'右移'):'凌空';
    set(mode,st.id==='jet'?st.phase||'待飞':st.flying?airMode:st.speed<-.04?'倒退':st.boost?'加速':!st.grounded?'离地':'越野');
    const pct=Math.min(100,Math.round(100*horizontal/(st.flying&&st.id==='dragon'?98:rideTypes[st.id].top)));
    if(lastPercent!==pct){
      lastPercent=pct;
      meter.style.setProperty('--power',String(pct/100));
    }
    const grade=Math.round(st.grade*180/Math.PI);
    set(detail,st.id==='jet'?'离地 '+Math.round(st.altitude)+' m · 基地 '+Math.round(st.homeDistance||0)+' m':st.flying?'离地 '+Math.round(st.altitude)+' m':'坡度 '+(grade>0?'+':'')+grade+'° · '+(st.travelled>999?(st.travelled*.001).toFixed(1)+' km':Math.round(st.travelled)+' m'));
  }
  function hide(){
    reset();layer.hidden=true;
    document.body.classList.remove('riding');
  }
  function crash(){
    combat.hidden=pad.hidden=meter.hidden=$('.r-touch').hidden=$('.r-swap').hidden=$('.r-hint').hidden=true;
    set($('.r-exit span'),'返回主界面');
    hint('战机坠毁',5);
  }
  return {show,hide,update,reset,hint,sight,crash};
}
