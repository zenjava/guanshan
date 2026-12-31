import { courtStyle } from './basketball-style.js';
import { dunkAvailable, dunkDistance, dunkRange } from '../domain/basketball-dunk.js';

const paths={
  back:'M9 5 2 12l7 7M3 12h18',next:'M9 5l7 7-7 7',prev:'M15 5l-7 7 7 7',
  close:'M5 5l14 14M5 19 19 5',play:'M6 3l14 9-14 9Z',pause:'M8 4v16M16 4v16',
  film:'M2 4h20v16H2ZM6 4v16M18 4v16M2 9h4M2 15h4M18 9h4M18 15h4M10 9l4 3-4 3Z',
  replay:'M4 10a8 8 0 1 1 1.9 7M4 5v5h5M10 9l5 3-5 3Z',
  court:'M2 5h20v14H2ZM12 5v14M12 9a3 3 0 1 1 0 6 3 3 0 1 1 0-6M2 9h4v6H2M22 9h-4v6h4',
  ball:'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20M4.93 4.93l14.14 14.14M4.93 19.07 19.07 4.93M2.2 10A7.9 7.9 0 0 1 14 21.8M10 2.2A7.9 7.9 0 0 0 21.8 14',
  help:'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20M9 9a3.1 3.1 0 1 1 4.7 2.7c-1 .5-1.7 1.1-1.7 2.2M12 17v.2',
  pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  silent:'M3 9h4l5-5v16l-5-5H3ZM16 10l5 5m0-5-5 5',
  sound:'M3 9h4l5-5v16l-5-5H3ZM16 8q3 4 0 8M19 5q6 7 0 14',
  rewind:'M19 5 9 12l10 7ZM5 5v14',forward:'M5 5l10 7-10 7ZM19 5v14',
};
const icon=key=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
const button=(cmd,text,style='',extra='')=>`<button type="button" data-act="${cmd}" class="${style}" ${extra}>${text}</button>`;
const smallBtn=(cmd,key,label,style='')=>button(cmd,icon(key),'bb-icon '+style,`title="${label}" aria-label="${label}"`);
const name=id=>id==='ai'?'阿榕':'你';
const kind=k=>k==='dunk'?'灌篮':k==='jump'?'跳投':'站投';
const length=g=>Number(g.distance).toFixed(1)+' 米';
const pct=(made,all)=>all?Math.round(made*100/all)+'%':'—';
const outcome=s=>s.status==='abandoned'?'中途离场':s.status==='playing'?'进行中':
  s.mode==='practice'?'练投结束':s.winner==='player'?'你赢了':s.winner==='ai'?'阿榕获胜':'平局';
const modeLabel=s=>s.mode==='practice'?'自由练投':'半场单挑';
const scoreText=s=>s.mode==='practice'?s.score.player+' / '+s.attempts.player:s.score.player+' ∶ '+s.score.ai;
const summary=s=>s.mode==='practice'?(s.attempts.player?'命中率 '+pct(s.score.player,s.attempts.player):'尚未出手'):outcome(s);
const stamp=t=>new Date(t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const reasons={miss:'未命中',out:'出界',timeout:'进攻超时',lost:'失去球权',fault:'重新发球'};
const change=(n,text)=>{if(n.textContent!==String(text))n.textContent=text};
const setHidden=(n,value)=>{if(n.hidden!==value)n.hidden=value};
const playerPanel=id=>`<div class="bb-side bb-${id}"><span>${name(id)}<small>${id==='ai'?'23':'07'}</small></span><b>0</b></div>`;
const back=smallBtn('back','close','返回','bb-close');
const loadMessage='正在读取本机记录…';
const copyStorage={saving:'正在保存',saved:'已保存在本机',memory:'仅本页可看，刷新后可能丢失'};

export function createCourtUI({action,seek,silent}){
  const style=document.createElement('style');style.textContent=courtStyle;document.head.append(style);
  const root=document.createElement('section');
  root.id='basketball';root.tabIndex=-1;root.setAttribute('aria-label','观山篮球场');root.hidden=true;
  root.innerHTML=`
    <div class="bb-live" hidden>
      <div class="bb-top">
        ${smallBtn('pause','pause','暂停比赛','bb-glass')}
        <div class="bb-flex"><span class="bb-extra">${button('reset','回罚球线','bb-glass')}</span>${smallBtn('mute','sound','场景声音','bb-glass')}</div>
      </div>
      <div class="bb-scoreboard">
        ${playerPanel('player')}
        <div class="bb-mid"><small></small><strong></strong></div>
        ${playerPanel('ai')}
      </div>
      <div class="bb-info">
        <span class="bb-signal" aria-live="polite"></span>
        <div class="bb-meter" hidden><span></span><div class="bb-bar"><i class="bb-needle"></i></div></div>
        <span class="bb-caption"></span>
      </div>
      <div class="bb-pad" data-play="stick" aria-label="移动摇杆"><i>W</i><i>A</i><i>S</i><i>D</i><div class="bb-knob"></div></div>
      <div class="bb-posture" role="group" aria-label="移动与姿势">
        <button class="bb-glass" type="button" data-play="run" aria-pressed="false" aria-keyshortcuts="Shift" title="移动时按住加速 (Shift)">加速</button>
        <button class="bb-glass" type="button" data-play="crouch" aria-pressed="false" aria-keyshortcuts="C" title="蹲下或起身 (C)">蹲</button>
        <button class="bb-glass" type="button" data-play="prone" aria-pressed="false" aria-keyshortcuts="Z" title="趴下后移动可爬行 (Z)">趴</button>
        <button class="bb-glass" type="button" data-play="leap" aria-keyshortcuts="K" title="跳跃 (K)">跳</button>
      </div>
      <div class="bb-play">
        <button class="bb-glass" type="button" data-play="steal" hidden><span>断球</span><small>E</small></button>
        <button class="bb-glass" type="button" data-play="dunk" title="持球进入篮筐前方 2.2 米内，轻点灌篮"><span>灌篮</span><small>F</small></button>
        <button class="bb-glass" type="button" data-play="jump"><span>跳投</span><small>J</small></button>
        <button type="button" data-play="shoot"><span>投篮</span><small>空格</small></button>
      </div>
    </div>
    <div class="bb-replay" hidden>
      <div class="bb-top">
        <div class="bb-moment"><b></b><span></span></div>
        ${button('end-replay','跳过','bb-glass')}
      </div>
      <div class="bb-playerbar">
        ${smallBtn('previous','rewind','上一球')}
        ${smallBtn('toggle','pause','暂停回放')}
        ${smallBtn('next','forward','下一球')}
        <input aria-label="回放进度" type="range" min="0" max="1" step="0.001" value="0">
        <span></span>${button('speed','1×')}
      </div>
    </div>
    <div class="bb-layer" hidden></div>
    <div class="bb-note" role="status" hidden></div>`;
  document.body.append(root);
  const $=s=>root.querySelector(s);
  const live=$('.bb-live'),replay=$('.bb-replay'),layer=$('.bb-layer'),note=$('.bb-note');
  const board=$('.bb-scoreboard'),mid=$('.bb-mid'),period=$('.bb-mid small'),seconds=$('.bb-mid strong');
  const side=$('.bb-player'),against=$('.bb-ai'),own=side.querySelector('b'),other=against.querySelector('b');
  const label=against.querySelector('span'),caption=$('.bb-caption'),signal=$('.bb-signal');
  const meter=$('.bb-meter'),needle=$('.bb-needle'),advice=$('.bb-meter span');
  const shot=$('[data-play=shoot]'),jump=$('[data-play=jump]'),reset=$('[data-act=reset]');
  const steal=$('[data-play=steal]'),dunk=$('[data-play=dunk]'),actions=[jump,shot,steal,dunk];
  const shootText=shot.firstElementChild,jumpText=jump.firstElementChild;
  const posture=$('.bb-posture');
  const time=$('.bb-playerbar span'),slider=$('.bb-playerbar input'),toggle=$('[data-act=toggle]');
  const speed=$('[data-act=speed]'),bar=$('.bb-playerbar');
  let timer,storage='saved',scrubbing=false;
  function focus(){
    if(!root.hidden)root.focus({preventScroll:true});
  }
  root.addEventListener('click',e=>{
    const target=e.target.closest('[data-act]');
    if(target&&!target.disabled)action(target.dataset.act);
  });
  slider.onpointerdown=()=>{scrubbing=true;action('scrub')};
  slider.oninput=()=>seek(slider.valueAsNumber);
  const stopScrub=()=>{if(scrubbing){scrubbing=false;action('seeked')}};
  slider.addEventListener('change',stopScrub);
  slider.addEventListener('pointercancel',stopScrub);
  slider.addEventListener('pointerup',stopScrub);
  slider.addEventListener('lostpointercapture',stopScrub);
  function announce(text){
    clearTimeout(timer);note.hidden=false;note.textContent=text;
    timer=setTimeout(()=>note.hidden=true,2600);
  }
  function storeStatus(value){
    storage=value;
    const label=$('[data-storage]');
    if(label)change(label,copyStorage[value]);
  }
  function sound(){
    const muted=silent();
    for(const b of root.querySelectorAll('[data-act=mute]')){
      b.innerHTML=icon(muted?'silent':'sound');
      b.title=muted?'开启声音':'静音';
      b.setAttribute('aria-label',b.title);
    }
  }
  function show(view,content,wide=false){
    root.hidden=false;note.hidden=true;
    live.hidden=view!=='live';replay.hidden=view!=='replay';scrubbing=false;
    layer.hidden=!content;
    layer.className=view==='menu'?'bb-wrap':'bb-modal';
    layer.innerHTML=!content?'':view==='menu'?content:`<div class="bb-card ${wide?'bb-wide':''}" role="dialog" aria-modal="true" aria-label="球场面板">${content}</div>`;
    if(content)storeStatus(storage);
    if(view==='live')sound();
    focus();
  }
  function menu(){
    show('menu',`
      <div class="bb-top">
        ${button('leave',icon('back')+'返回村庄','bb-glass')}
        ${button('help',icon('help')+'玩法','bb-glass')}
      </div>
      <div class="bb-intro">
        <div class="bb-eyebrow">观山村 · 小学旁</div>
        <div class="bb-title"><strong>山间球场</strong><i class="bb-seal">南安</i></div>
        <div class="bb-stack">
          ${button('duel',icon('court')+'<span>半场单挑<small>对阵阿榕 · 先得 5 分</small></span>'+icon('next'),'bb-mode bb-solid')}
          ${button('practice',icon('ball')+'<span>自由练投<small>不限时 · 练习运球与跳投</small></span>'+icon('next'),'bb-mode bb-glass')}
          ${button('history',icon('film')+'比赛记录与集锦'+icon('next'),'bb-index')}
        </div>
      </div>
      <div class="bb-legend">${icon('pin')}福建 · 南安 · 眉山乡</div>`);
  }
  function help(){
    show('help',`${back}<div class="bb-eyebrow">山间球场</div><div class="bb-brush">上场指南</div>
      <div class="bb-help">
        <p><b>移动</b>WASD、方向键或左侧摇杆。W 向篮架移动。移动时按住 Shift 或「加速」可冲刺，松开减速。触屏也可把摇杆推到外沿，腾出另一只手投篮。</p>
        <p><b>投篮</b>按住空格站投，按住 J 跳投。也可以长按屏幕按钮。白线走进绿色区时松开，约半秒。</p>
        <div class="bb-sample"></div>
        <p><b>灌篮</b>持球进入篮筐前方 2.2 米以内，灌篮键亮起后按 F 或轻点一次。角色会收球起跳，举球时仍可能被封盖。</p>
        <p><b>断球</b>贴到阿榕运球的一侧，趁球弹起按 E 伸手断球。他双手收球后就抢不到了。</p>
        <p><b>封盖</b>挡在阿榕和篮筐之间。按住空格举手干扰，看他屈膝投篮时按 J 起跳，手碰到上升的球才能盖帽。</p>
        <p><b>单挑</b>每攻 12 秒，球离手才算出手。从上向下穿过篮圈得 1 分，随后换手。先到 5 分获胜，24 攻后按比分结算。</p>
        <p><b>练投</b>每球后原位归球，最多 100 次。暂停可回罚球线或结束练投。</p>
        <p class="bb-muted">Esc 暂停或离开回放。暂停时可设置进球回放。场次和集锦只保存在当前浏览器。</p>
        ${button('back','知道了','bb-solid')}
      </div>`,true);
  }
  function begin(s){
    const practice=s.mode==='practice';
    show('live');
    board.setAttribute('aria-label',modeLabel(s)+'计分板');
    label.innerHTML=practice?'出手<small>次数</small>':'阿榕<small>23</small>';
    reset.hidden=!practice;
    own.textContent=other.textContent='0';
    side.querySelector('span').innerHTML=practice?'命中<small>次数</small>':'你<small>07</small>';
    against.classList.toggle('bb-ai',!practice);
    against.style.color=practice?'var(--cream)':'';
    reset.disabled=false;
  }
  function hud(sim){
    const s=sim.state,p=sim.players.player,practice=s.mode==='practice',attacking=s.attacker==='player';
    const ready=s.phase==='ready',open=s.phase==='live',shotState=p.shot;
    for(const button of posture.children){
      const disabled=!open||p.jump||p.leapTick!==null||!!shotState||p.guardJumpTick!==null||p.stealTick!==null;
      if(button.disabled!==disabled)button.disabled=disabled;
      if(button.dataset.play!=='leap'){
        const pressed=String(button.dataset.play==='run'?p.sprinting:p.stance===button.dataset.play);
        if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
      }
    }
    change(own,s.score.player);
    change(other,practice?s.attempts.player:s.score.ai);
    change(period,practice?'命中率':'第 '+s.possessionNo+' 攻');
    change(seconds,practice?pct(s.score.player,s.attempts.player):
      s.phase==='flight'||s.phase==='dead'?'—':(Math.ceil(s.remainingTicks/12)/10).toFixed(1));
    const mark=attacking?'true':'false';
    if(side.dataset.ball!==mark){
      side.dataset.ball=mark;
      against.dataset.ball=attacking?'false':'true';
      change(shootText,attacking?'投篮':'举手');
      change(jumpText,attacking?'跳投':'封盖');
      setHidden(steal,attacking);
      setHidden(dunk,!attacking);
    }
    const low=(!practice&&open&&s.remainingTicks<=360)+'';
    if(mid.dataset.short!==low)mid.dataset.short=low;
    const cooldown=attacking?0:Math.max(0,p.guardUntil-s.tick);
    change(jump.lastElementChild,cooldown?(Math.ceil(cooldown/12)/10).toFixed(1)+' s':'J');
    const wait=attacking?0:Math.max(0,p.stealUntil-s.tick);
    const rising=!attacking&&s.phase==='flight'&&sim.ball.v.y>0;
    const lunging=p.stealTick!=null;
    const contesting=p.guardJumpTick!=null;
    const inRange=attacking&&open&&!shotState&&p.hasBall&&dunkAvailable(p);
    const available=String(inRange);
    if(dunk.dataset.ready!==available)dunk.dataset.ready=available;
    change(steal.lastElementChild,wait?(Math.ceil(wait/12)/10).toFixed(1)+' s':'E');
    for(const el of actions){
      const blocked=(!open&&!(el===jump&&rising)||!!(attacking&&shotState?.H!=null)||
        !!(el===jump&&(cooldown||lunging))||el===steal&&(!!wait||contesting)||el===shot&&lunging||
        el===dunk&&(!p.hasBall||!!shotState))+'';
      if(el.getAttribute('aria-disabled')!==blocked)el.setAttribute('aria-disabled',blocked);
    }
    if(practice){
      const off=!ready&&(!open||!!shotState);
      if(reset.disabled!==off){
        reset.disabled=off;
        reset.title=off?'请等当前球结束后再归位':'回到罚球线';
      }
    }
    const dunking=shotState?.kind==='dunk';
    const aiming=!!shotState&&open&&attacking&&!dunking;
    setHidden(meter,!aiming);
    let main='',tip='';
    if(ready){
      main=(practice?'练投':attacking?'你进攻':'你防守')+' · '+Math.ceil(s.readyTicks/120);
      tip=practice?'靠近篮筐 · 按 F 或点灌篮':attacking?'先得 5 分 · 每攻 12 秒':'贴近运球侧 · E 断球 · J 封盖';
    }else if(s.lastResult){
      const result=s.lastResult;
      const stopped=result.reason==='stolen'||result.reason==='blocked';
      main=stopped?name(result.defenderId)+(result.reason==='stolen'?'抢断':'盖帽'):
        result.reason==='scored'?(attacking?'你得 1 分':'阿榕得 1 分'):reasons[result.reason];
      tip=stopped?'交换球权':s.lastShot?kind(s.lastShot.kind)+' · '+length(s.lastShot):practice?'原位归球':'交换球权';
    }else if(s.phase==='flight'){
      tip=name(s.attacker)+'的'+kind(s.lastShot.kind)+' · '+length(s.lastShot);
      if(attacking&&s.lastShot.kind!=='dunk'&&s.lastShot.H<54)tip+=' · 松得偏早';
      if(attacking&&s.lastShot.kind!=='dunk'&&s.lastShot.H>66)tip+=' · 松得偏晚';
    }else if(s.lostTick!=null){
      tip=attacking?'追上篮球，重新控球':'对手失控 · E 断球';
    }else if(dunking){
      tip=p.jump?'腾空灌篮':shotState.gatheredTick==null?'灌篮 · 收球中':'灌篮 · 蹬地起跳';
    }else if(aiming){
      const h=shotState.H??(s.tick-shotState.pressTick);
      const locked=shotState.H!=null;
      needle.style.left='calc('+Math.min(100,h*100/120).toFixed(2)+'% - 2px)';
      change(advice,locked?(h<54?'偏早':h>66?'偏晚':'时机正好'):h<54?'在绿色区松开':h>66?'偏晚，松开投篮':'现在松开');
      tip=kind(shotState.kind)+(locked?' · 即将出手':' · 蓄力中');
    }else if(!attacking)tip=lunging?'伸手断球':contesting?'起跳封盖':
      sim.ball.phase==='held'?'对手收球 · J 起跳封盖':p.guard?'举手干扰 · J 封盖':'贴近运球侧 · E 断球 · J 封盖';
    else if(inRange)tip=innerWidth>760?'F 灌篮 · 空格投篮 · J 跳投':'轻点灌篮 · 长按投篮或跳投';
    else if(p.dunkDeniedUntil>s.tick){
      const gap=dunkDistance(p)-dunkRange;
      tip=gap>0?'再靠近篮筐 '+(Math.ceil(gap*10)/10).toFixed(1)+' 米':'请回到篮筐正面灌篮';
    }else tip=innerWidth>760?'WASD 移动 · Shift 加速 · 空格投篮 / J 跳投':'摇杆外沿加速 · 长按投篮或跳投';
    change(signal,main);setHidden(signal,!main);change(caption,tip);
  }
  function resultLine(s){
    if(s.mode==='practice')return `<div class="bb-result"><div class="bb-solo"><b>${scoreText(s)}</b><div class="bb-muted">命中 / 出手　·　${summary(s)}</div></div></div>`;
    const person=id=>`<div><strong class="bb-${id}">${name(id)}</strong><div><b>${s.score[id]}</b></div><div class="bb-muted">${s.attempts[id]} 次出手 · ${pct(s.score[id],s.attempts[id])}</div><div class="bb-muted">${s.steals?.[id]||0} 抢断 · ${s.blocks?.[id]||0} 盖帽</div></div>`;
    return `<div class="bb-result">${person('player')}<span>∶</span>${person('ai')}</div>`;
  }
  const saving='<span data-storage class="bb-muted"></span>';
  const controls=(s,again)=>`<div class="bb-rowbuttons">
        ${button('reel',icon('film')+'本场集锦','bb-dim',s.goals.length?'':'disabled title="本场还没有进球"')}
        ${button('again',again,'bb-dim')}
      </div>
      <div class="bb-rowbuttons">${button('menu','球场首页')}${button('leave','返回村庄')}</div>`;
  function pause(s,instant,resetAllowed){
    const practice=s.mode==='practice';
    show('pause',`<div class="bb-eyebrow">${modeLabel(s)}</div>
      <div class="bb-brush">比赛暂停</div>
      <div class="bb-flex bb-spread"><b>${practice?'命中 / 出手 ':'你　'}${scoreText(s)}${practice?'':'　阿榕'}</b>${saving}</div>
      <div class="bb-stack" style="margin-top:14px">
        ${button('auto','进球后自动回放<i></i>','bb-toggle',`aria-pressed="${instant}"`)}
        ${button('resume',icon('play')+'继续比赛','bb-solid')}
        ${practice?'<div class="bb-rowbuttons">'+button('reset','回罚球线','bb-dim',resetAllowed?'':'disabled title="本球出手后才能归位"')+button('finish','结束练投','bb-dim')+'</div>':''}
        ${controls(s,'重新开始')}
      </div>`);
  }
  function result(s){
    show('result',`<div class="bb-flex bb-spread"><div class="bb-eyebrow">${modeLabel(s)}</div>${saving}</div>
      <div class="bb-brush">${outcome(s)}</div>
      ${resultLine(s)}
      <div class="bb-stack">
        ${s.goals.length?button('all',icon('play')+'播放本场集锦','bb-hot'):''}
        ${controls(s,'再来一场')}
      </div>`);
  }
  function records(list){
    const content=!list?loadMessage:!list.length?'还没有记录。打完第一场，就能在这里重温进球。':list.map((s,i)=>
      button('match-'+i,`<div class="bb-data">${modeLabel(s)}<small>${stamp(s.startedAt)} · ${summary(s)}</small></div><b>${scoreText(s)}</b>${icon('next')}`,'bb-entry')).join('');
    show('history',`${back}<div class="bb-eyebrow">本机 · 最近 100 场</div><div class="bb-brush">比赛记录</div>
      <div class="bb-muted">单挑显示比分，练投显示命中 / 出手。${saving}</div>
      <div class="bb-entries">${content}</div>`,true);
  }
  function gallery(s,goals,who,canPlay){
    const filters=[['','全部'],['player','你'],['ai','阿榕']];
    let total=0;
    const entries=goals?.map((g,i)=>{
      if(who&&who!==g.scorerId)return '';
      const playable=canPlay(g);
      if(playable)total++;
      const fail=g.clipStatus==='expired'?'已过期':g.clipStatus==='pending'?'未生成':'无片段';
      return button('goal-'+i,`<div class="bb-data"><span class="bb-${g.scorerId}">${name(g.scorerId)} · ${kind(g.kind)}</span><small>第 ${g.possessionNo} 攻 · ${length(g)}</small></div>
        <b>${s.mode==='duel'?g.scoreAfter.player+' ∶ '+g.scoreAfter.ai:'第 '+g.scoreAfter.player+' 球'}</b>
        ${playable?icon('play'):'<span class="bb-muted">'+fail+'</span>'}`,'bb-entry',playable?'':`disabled title="${fail}，保留进球记录"`);
    }).join('');
    show('reel',`${back}<div class="bb-eyebrow">${modeLabel(s)} · ${stamp(s.startedAt)}</div><div class="bb-brush">进球集锦</div>
      <div class="bb-flex bb-spread"><strong>${scoreText(s)}　${summary(s)}</strong>${saving}</div>
      ${s.mode==='duel'?'<div class="bb-filters">'+filters.map(([id,title])=>button('filter-'+id,title,'',`aria-pressed="${id===who}"`)).join('')+'</div>':''}
      ${total?button('all',icon('play')+'连续播放 '+total+' 球','bb-hot','style="width:100%;margin-top:12px"'):''}
      <div class="bb-entries">${!goals?loadMessage:entries||'<div class="bb-empty">还没有进球</div>'}</div>
      <div class="bb-muted bb-line">保留最近 10 场的回放，最多 32 MB。每场练投保留最近 20 球。失效片段仍显示进球记录。</div>`,true);
  }
  function clip(play,index,total,goal){
    show('replay');
    const g=play.meta,auto=play.instant;
    change($('.bb-moment b'),auto?'进球回放':'集锦 '+(index+1)+' / '+total);
    const measured=Number.isFinite(g.distance)?g:goal;
    change($('.bb-moment span'),name(g.scorerId)+' · '+kind(g.kind)+(Number.isFinite(measured?.distance)?' · '+length(measured):'')+
      (g.mode==='duel'?'　'+g.scoreAfter.player+' ∶ '+g.scoreAfter.ai:''));
    change($('[data-act=end-replay]'),auto?'跳过':'返回');
    bar.hidden=auto;
    slider.max=play.duration;
    for(const [cmd,off] of [['previous',index===0],['next',index===total-1]]){
      const b=$('[data-act='+cmd+']');
      b.hidden=total<=1;b.disabled=off;
      b.title=off?(index===0?'已经是第一球':'已经是最后一球'):(cmd==='next'?'下一球':'上一球');
    }
    progress(play,false);
  }
  function progress(play,paused){
    if(play.instant)return;
    if(!scrubbing)slider.value=play.time;
    change(time,play.time.toFixed(1)+' / '+play.duration.toFixed(1));
    change(speed,play.speed+'×');
    const key=paused?(play.ended?'replay':'play'):'pause';
    if(toggle.dataset.key!==key){
      toggle.dataset.key=key;toggle.innerHTML=icon(key);
      toggle.title=paused?(play.ended?'重播此球':'继续播放'):'暂停回放';
      toggle.setAttribute('aria-label',toggle.title);
    }
  }
  function setAuto(on){
    $('[data-act=auto]')?.setAttribute('aria-pressed',String(on));
  }
  function hide(){
    clearTimeout(timer);note.hidden=true;root.hidden=true;layer.replaceChildren();
  }
  function insets(view){
    const w=innerWidth,h=innerHeight,small=w<=680,short=h<=560&&w/h>=1.2;
    if(view==='menu'){
      const card=$('.bb-intro')?.getBoundingClientRect();
      const portrait=small&&!short;
      return {left:portrait?0:Math.ceil(card?.right||w*.36),top:short?50:68,right:0,
        bottom:portrait?Math.ceil(card?h-card.top:h*.56):short?14:30};
    }
    if(view==='replay')return {top:short?52:small?84:78,bottom:bar.hidden?10:short?60:95};
    return {top:short?56:small?70:98,bottom:short?60:small?213:115};
  }
  return {root,menu,help,begin,hud,pause,result,records,gallery,clip,progress,hide,announce,insets,
    storeStatus,sound,setAuto,focus};
}
