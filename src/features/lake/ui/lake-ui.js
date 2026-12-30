import {species,lures,bands} from '../storage/lake-species.js';
import {lakeStyle} from './lake-style.js';
import {palaceRoute} from '../domain/palace.js';
import {kingRoute} from '../domain/palace-court.js';
export const lakeModes={'lake':'码头','fishing':'钓鱼','swim':'游泳','dive':'潜水','submarine':'潜艇','dragon-dive':'骑龙'};
const paths={
 palace:'M2 21h20M4 18h16M6 18v-5m12 5v-5m-8 5v-5m4 5v-5M2 11l2 2h16l2-2M4 11l8-5 8 5M7 7l5-4 5 4M12 3V1',
 sound:'M3 9h4l5-4v14l-5-4H3z M15 9q3 3 0 6M18 6q6 6 0 12',
 muted:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
 lake:'M3 11 12 4l9 7M6 9v9m12-9v9M2 18q3-2 6 0t6 0 7 0M9 13h6',
 fishing:'M2 21 12 4q5-3 9 3m-1-1v11a3 3 0 1 1-6 0v-2l2 2M5 15l3 2',
 swim:'M3 15l8-6-5-4 5-2m0 6 6 5m-2-8a2 2 0 1 1 4 0 2 2 0 0 1-4 0ZM2 20q3-3 6 0t6 0 8 0',
 dive:'M4 6q8-2 15 0v7q0 3-4 3l-3-3-3 3q-5 0-5-3Zm18-4v15q0 5-5 5h-4v-2M7 9h2',
 submarine:'M8 10h8a5 5 0 1 1 0 10H8a5 5 0 0 1 0-10ZM3 14l-2-2v6l2-2M10 10V6h5v4M12 6V3h3M8 15h1m3 0h1m3 0h1',
 'dragon-dive':'m9 6-3-4 7 3 3-3v5l6 3-3 3-6-2-3 3c12-1 9 10-1 7l-6-4c8 4 13 0 6 0C1 17 0 9 9 6ZM15 8h.1',
 book:'M2 4q5-2 10 1 5-3 10-1v16q-5-2-10 1-5-3-10-1ZM12 5v16',
 back:'M20 12H4m6-7-7 7 7 7',x:'M6 6l12 12M6 18 18 6',auto:'M5 13l7 7 7-7M5 5l7 7 7-7',up:'M5 13l7-7 7 7',down:'M5 10l7 7 7-7',
};
const icon=k=>`<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const text=(el,s)=>{if(el.textContent!==s)el.textContent=s};
export function lakeUI({command,input,book,aim,print}){
  const style=document.createElement('style'),root=document.createElement('div');
  style.textContent=lakeStyle;document.head.append(style);
  root.id='lake-ui';root.hidden=true;
  root.innerHTML=`<div class="lc-top">
    <div class="lc-name"><strong>青潭</strong><small>百亩深潭</small></div>
    <div class="lc-controls"><button data-command="sound"></button><button data-command="book">${icon('book')}鱼谱 <kbd>R</kbd></button><button data-command="exit">${icon('back')}返回<span>村庄</span></button></div></div>
    <div class="lc-gauge"><div><span>下潜深度</span><em></em></div>
      <strong>0.0</strong> <small>米</small><div class="lc-track"><i></i></div><p></p>
      <button data-command="auto">${icon('auto')}<b></b></button>
      <button data-command="fly" hidden>${icon('up')}<span></span></button></div>
    <div class="lc-near"></div>
    <div class="lc-court" hidden>
      <button data-command="${kingRoute}" aria-keyshortcuts="8">${icon('palace')}拜见龙王 <kbd>8</kbd></button>
      <button data-command="talk" aria-keyshortcuts="E" hidden><span></span><kbd>E</kbd></button>
    </div>
    <div class="lc-dialog" hidden>
      <div aria-live="polite">
        <div class="lc-browse">
          <button data-command="prev-guest" aria-keyshortcuts="ArrowLeft" aria-label="上一位">‹</button>
          <b></b><span></span><small></small>
          <button data-command="next-guest" aria-keyshortcuts="ArrowRight" aria-label="下一位">›</button>
        </div>
        <p></p>
      </div>
      <div class="lc-talk-actions">
        <button data-command="inspect-king">近看</button>
        <button data-command="next-line" aria-keyshortcuts="E">再聊一句 <kbd>E</kbd></button>
        <button data-command="close-talk" aria-keyshortcuts="Escape">返回探索</button>
      </div>
    </div>
    <div class="lc-inspect" hidden>
      <button data-command="prev" aria-label="上一种鱼">‹</button>
      <b></b>
      <button data-command="next" aria-label="下一种鱼">›</button>
      <button data-command="stop-study">结束近看</button>
    </div>
    <button data-command="ashore" hidden>上岸 <kbd>E</kbd></button>
    <div class="lc-gear"><label>水层<select aria-label="垂钓水层">${bands.map((b,i)=>`<option value="${i}">${b.name} · ${b.at} m</option>`).join('')}</select></label>
      <label>鱼饵<select aria-label="垂钓鱼饵">${lures.map((l,i)=>`<option value="${i}">${l}</option>`).join('')}</select></label>
    </div>
    <div class="lc-note" role="status"></div>
    <div class="lc-stick"><i></i></div>
    <div class="lc-pressure" hidden><span>线张力</span><span>收线</span><div><i></i></div></div>
    <div class="lc-reel"><button data-hold="KeyF"></button><button data-command="cancel">收竿</button></div>
    <div class="lc-motion">
     <button data-hold="KeyZ">快升</button><button data-hold="Space">${icon('up')}上浮</button>
     <button data-hold="KeyB">快潜</button><button data-hold="KeyQ">${icon('down')}下潜</button>
    </div>
    <div class="lc-mode" role="group" aria-label="水上活动">${Object.entries(lakeModes).map(([id,title])=>`<button data-command="${id}">${icon(id)}${title}</button>`).join('')}
      <button data-command="${palaceRoute}" title="直达潭底龙宫 (7)" aria-keyshortcuts="7">${icon('palace')}龙宫</button>
    </div>
    <dialog id="lake-book" aria-label="青潭鱼谱"><div class="lc-head"><h2>青潭鱼谱</h2><small></small><button data-command="close" aria-label="关闭鱼谱">${icon('x')}</button></div>
      <div class="lc-tabs" role="group" aria-label="鱼类水层">${bands.map((b,i)=>`<button data-list="${i}">${b.name}</button>`).join('')}</div>
      <div class="lc-species"></div>
      <div class="lc-detail"><div><b></b><p></p></div><div class="lc-actions"><button data-command="study">近看</button><button data-command="target">带饵去钓</button></div></div>
      <small>取材自多地淡水鱼。深潭、水层与饵料偏好为游戏设定。</small></dialog>`;
  document.body.append(root);
  const $=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
  const note=$('.lc-note'),gauge=$('.lc-gauge'),near=$('.lc-near'),atlas=$('#lake-book'),
    fish=$('.lc-species'),info=$('.lc-detail'),panel=$('.lc-gear'),reel=$('.lc-reel'),
    lines=$('.lc-pressure'),buttons=all('.lc-mode button'),stick=$('.lc-stick'),knob=$('.lc-stick i');
  const [levels,bait]=all('select');
  const court=$('.lc-court'),dialog=$('.lc-dialog'),talk=$('[data-command=talk]');
  let selected,prev='',joystick=null;
  function display(id){
    selected=species[id];
    const f=selected,row=book.list[id];
    for(const b of fish.children)b.setAttribute('aria-pressed',String(+b.dataset.f===id));
    text(info.querySelector('b'),f.name+'　·　'+f.style+'　·　'+lures[f.bait]);
    text(info.querySelector('p'),row?.caught?'钓获 '+row.caught+' 条　最大 '+(row.best*100).toFixed(1)+' cm':row?.seen?'已在水下观察到':'尚未发现');
  }
  function list(b){
    for(const k of all('[data-list]'))k.setAttribute('aria-pressed',String(+k.dataset.list===b));
    fish.innerHTML=species.filter(f=>f.band===b).map(f=>{
      const row=book.list[f.id],seen=row?.seen;
      return `<button data-f="${f.id}" data-seen="${!!seen}" aria-label="${f.name}"><img alt="" draggable="false" src="${print(f)}"><b>${f.name}</b><small>${row?.caught?'钓获 '+row.caught:seen?'已观察':'未发现'}</small></button>`;
    }).join('');
    display(b*20);fish.scrollTop=0;
  }
  function openBook(b,id){
    if(atlas.open)return;
    const {kinds,seen,total}=book.status;
    text($('.lc-head small'),'观察 '+seen+'　钓获 '+kinds+' / '+total+' 种');
    list(b);atlas.showModal();
    if(id!=null){display(id);fish.querySelector('[data-f="'+id+'"]')?.scrollIntoView({block:'nearest'})}
  }
  function hideBook(){if(atlas.open)atlas.close()}
  atlas.oncancel=e=>{e.preventDefault();command('close')};
  root.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const d=b.dataset;
    if(d.command==='prev'||d.command==='next')command('study',(+root.dataset.focus+(d.command==='next'?1:-1)+species.length)%species.length);
    else if(d.command)command(d.command,selected?.id);
    else if(d.list)list(+d.list);
    else if(d.f)display(+d.f);
    else if(d.hold&&e.detail===0){input(d.hold,true);input(d.hold,false)}
  };
  levels.onchange=()=>command('level',+levels.value);
  bait.onchange=()=>command('bait',+bait.value);
  for(const b of all('[data-hold]')){
    let held=null;
    b.onpointerdown=e=>{
      if(held!==null)return;
      e.preventDefault();held=e.pointerId;b.setPointerCapture(held);
      b.dataset.held='1';input(b.dataset.hold,true);
    };
    b.onlostpointercapture=e=>{
      if(held===e.pointerId){held=null;delete b.dataset.held;input(b.dataset.hold,false)}
    };
  }
  const move=e=>{
    if(e.pointerId!==joystick)return;
    const box=stick.getBoundingClientRect(),r=box.width*.36;
    const x=e.clientX-box.x-box.width/2,y=e.clientY-box.y-box.height/2;
    const gain=1/Math.max(r,Math.hypot(x,y));
    knob.style.transform=`translate(${x*gain*r}px,${y*gain*r}px)`;
    aim(x*gain,-y*gain);
  };
  stick.onpointerdown=e=>{joystick=e.pointerId;stick.setPointerCapture(joystick);move(e)};
  stick.onpointermove=move;
  stick.onlostpointercapture=()=>{joystick=null;knob.style.transform='';aim(0,0)};
  function update(s){
    const {mode,depth,bottom,speed,automatic,catching,zone}=s;
    const fishing=mode==='fishing',moving=!fishing&&mode!=='lake',surface=mode==='swim';
    // A direct audience opens before the first dive/fishing HUD paint.
    lines.hidden=!fishing||catching.phase!=='reel';
    if(mode!==prev){
      prev=mode;root.dataset.mode=mode;
      for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.command===mode));
      panel.hidden=reel.hidden=!fishing;gauge.hidden=stick.hidden=!moving;
      $('.lc-motion').hidden=!moving;
    }
    text($('.lc-name strong'),s.palace?'龙宫':'青潭');
    text($('.lc-name small'),s.audience?s.guestZone+'　·　拖动环视':lakeModes[mode]+(s.palace?'　·　潭底 5,000 米':'　·　100 亩'));
    court.hidden=!s.palace||!!s.audience||!!s.observe;
    talk.hidden=!s.resident||s.resident==='青潭龙王';
    if(!talk.hidden)text(talk.firstElementChild,'与'+s.resident+'交谈');
    dialog.hidden=!s.audience;
    root.classList.toggle('lc-audience',!!s.audience);
    if(s.audience){
      text(dialog.querySelector('b'),s.speaker);
      text(dialog.querySelector('span'),s.title);
      text(dialog.querySelector('small'),s.guestNumber+' / '+s.courtCount);
      text(dialog.querySelector('p'),s.speech);
      text($('[data-command=inspect-king]'),s.portraitClose?'全身':'近看');
      $('[data-command=next-line]').hidden=s.lastLine;
      $('.lc-inspect').hidden=true;
      return;
    }
    const portal=$('[data-command=dragon-palace]');
    portal.title=(s.palace?'前往'+s.nextView:'直达潭底龙宫')+' (7)';
    const focus=$('.lc-inspect'),on=!!s.observe;
    focus.hidden=!on;
    $('[data-command=ashore]').hidden=!s.canWalk||!surface||bottom>=2.35;
    if(moving){
      gauge.hidden=stick.hidden=$('.lc-motion').hidden=on;
    }
    if(on){
      root.dataset.focus=s.observeId;
      text(focus.querySelector('b'),s.observe);
      text(note,zone+' · '+depth+' m　拖动环视 · 滚轮或双指缩放');
      near.hidden=lines.hidden=true;
      return;
    }
    const n=s.closest;
    near.hidden=!moving||!n||!!s.palace;
    if(!near.hidden)text(near,n.name+'　'+n.style+' · '+n.distance.toFixed(1)+' m');
    if(moving){
      text($('.lc-gauge em'),zone);
      text($('.lc-gauge strong'),depth.toFixed(1));
      $('.lc-track i').style.width=(depth/50)+'%';
      text($('.lc-gauge p'),'水深 '+bottom.toFixed(1)+' m　'+speed.toFixed(1)+' m/s');
      const atBottom=depth>=s.maximum-.01;
      text($('.lc-gauge b'),automatic?'停止巡航':atBottom?'已抵潭底':'潜至潭底');
      $('.lc-gauge b').closest('button').disabled=atBottom&&!automatic;
      const launch=$('.lc-gauge [data-command=fly]');
      launch.hidden=mode!=='dragon-dive';
      if(!launch.hidden)text(launch.lastElementChild,s.rising?'停止上浮 N':'出水腾空 N');
      text($('.lc-note'),s.rising?'正在上浮 · 出水后继续骑龙飞行':automatic?'自动向潭心下潜 · 移动可接管':
        s.palace?(s.edge?'请绕开殿柱或飞檐':'自由探索')+' · 点龙宫前往'+s.nextView+' · 码头返回':
        atBottom?'抵达 5000 米 · WASD 探索潭底 · 按 Z 快速上浮':s.edge?'已到岸边或潭底，可转向或上浮':
        surface?'WASD 游泳 · Q 下潜 · 拖动环视':'WASD 移动 · 空格上浮 · Q 下潜 · Z / B 加速');
    }else if(!fishing)text(note,'钓鱼、游泳、潜水已解锁 · 选择一种活动入水');
    const c=catching;
    if(fishing){
      if(levels.value!==String(c.band))levels.value=c.band;
      if(bait.value!==String(c.bait))bait.value=c.bait;
      root.dataset.phase=c.phase;
      panel.hidden=!['ready','lost','caught'].includes(c.phase);
      text(note,c.message);
      const button=$('.lc-reel button');
      text(button,c.phase==='bite'?'提竿 F':c.phase==='reel'?'收线 F':c.phase==='cast'||c.phase==='wait'?'等候':'抛竿 F');
      $('.lc-reel [data-command=cancel]').hidden=c.phase==='ready';
      if(!lines.hidden){
        text(lines.children[1],'收线 '+c.progress+'%');
        lines.querySelector('i').style.width=(c.tension*100)+'%';
      }
    }
  }
  function sound(off){
    const button=$('[data-command=sound]');
    button.title=(off?'开启声音':'静音')+' · U';
    button.setAttribute('aria-label',off?'开启声音':'静音');
    button.innerHTML=icon(off?'muted':'sound');
  }
  return {openBook,hideBook,update,sound,get visible(){return atlas.open},show(){root.hidden=false},hide(){hideBook();root.hidden=true;prev=''}};
}
