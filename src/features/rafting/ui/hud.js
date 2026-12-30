const style=`
body.at-raft main,body.at-raft #restore,body.at-raft #jump-note{display:none!important}
#raft-ui{position:fixed;inset:0;z-index:18;--ivory:#fff7df;--coral:#ffca72;--mint:#acf5db;--glass:#092d2fe6;
  color:var(--ivory);font:500 14px/1.45 system-ui,"PingFang SC",sans-serif;letter-spacing:.04em;
  background:linear-gradient(180deg,#08252568,transparent 22%,transparent 75%,#071e2438);
  pointer-events:auto;user-select:none;-webkit-user-select:none;touch-action:none;overflow:hidden;outline:none;
  --x:max(22px,3vw,env(safe-area-inset-left));--top:max(19px,3.4vh,env(safe-area-inset-top));
  --bottom:max(18px,4vh,env(safe-area-inset-bottom))}
#raft-ui [hidden],#raft-ui[hidden]{display:none!important}
#raft-ui *{box-sizing:border-box}
#raft-ui button{font:inherit;letter-spacing:inherit;background:var(--glass);color:inherit;border:1px solid #e1fced54;
  border-radius:28px;min-height:40px;padding:9px 16px;display:inline-flex;gap:6px;align-items:center;justify-content:center;
  cursor:pointer;touch-action:none;-webkit-tap-highlight-color:transparent;white-space:nowrap}
#raft-ui button:hover{border-color:#fff5cc}
#raft-ui button:focus-visible{outline:3px solid #f8df8b;outline-offset:3px}
#raft-ui button:active,#raft-ui button[data-held]{background:var(--mint);color:#092c2c}
#raft-ui svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
#raft-ui .rf-actions{position:absolute;top:var(--top);right:var(--x);display:flex;gap:7px}
#raft-ui .rf-sound{padding:0;width:41px}
#raft-ui .rf-sound[aria-pressed=false] .rf-on,#raft-ui .rf-sound[aria-pressed=true] .rf-off{display:none}
#raft-ui .rf-title{position:absolute;top:var(--top);left:var(--x);text-shadow:0 2px 9px #071616;display:flex;align-items:center;gap:14px}
#raft-ui .rf-title strong{font:700 32px/1.25 "Kaiti SC",STKaiti,KaiTi,serif;letter-spacing:.06em}
#raft-ui .rf-title span{padding:1px 0 1px 14px;border-left:1px solid #fff6d890;letter-spacing:.08em}
#raft-ui .rf-dash{position:absolute;left:var(--x);top:calc(var(--top) + 55px);padding:10px 16px 13px;
  border-radius:16px;border:1px solid #d9ecd53d;background:#092e30d1;min-width:245px;font-variant-numeric:tabular-nums}
#raft-ui .rf-line{display:flex;align-items:baseline;justify-content:space-between;gap:10px;line-height:1.5}
#raft-ui .rf-line strong{font-size:21px;letter-spacing:0;color:var(--mint)}
#raft-ui .rf-line small{font-size:11px;letter-spacing:0;opacity:.88}
#raft-ui .rf-gauge{margin-top:8px;background:#ffffff38;height:4px;border-radius:5px;overflow:hidden}
#raft-ui .rf-gauge i{display:block;height:100%;width:100%;transform:scaleX(0);transform-origin:0;background:var(--coral)}
#raft-ui .rf-panel{position:absolute;bottom:var(--bottom);left:50%;transform:translateX(-50%);
  border-radius:24px;border:1px solid #fff9d950;box-shadow:0 9px 34px #08242938;background:var(--glass);
  width:max-content;max-width:calc(100vw - 30px);text-align:center;padding:19px 23px 20px}
#raft-ui .rf-panel b{font:700 21px/1.2 "Kaiti SC",STKaiti,KaiTi,serif;letter-spacing:.08em}
#raft-ui .rf-panel p{margin:7px 0 15px;color:#d8e6d9;line-height:1.7}
#raft-ui .rf-panel div{display:flex;gap:9px;flex-wrap:wrap;justify-content:center}
#raft-ui .rf-panel button{background:#d9efdf12}
#raft-ui .rf-panel .rf-primary{background:var(--coral);color:#40260b;font-weight:650;border-color:transparent}
#raft-ui .rf-pads{position:absolute;bottom:var(--bottom);left:var(--x);right:var(--x);display:flex;gap:8px;align-items:center}
#raft-ui .rf-pads button{height:49px;padding:0 18px;font-size:14px;border-radius:30px}
#raft-ui .rf-pads button:nth-child(3){margin-left:auto}
#raft-ui .rf-pads button:last-child{background:#ffce7e;color:#30230d}
#raft-ui .rf-pads button[data-held]{background:var(--mint);color:#092c2c;transform:translateY(2px)}
#raft-ui kbd{font:600 11px/1.1 system-ui;border:1px solid currentColor;border-radius:4px;opacity:.73;padding:3px 4px}
#raft-ui .rf-note{position:absolute;bottom:calc(var(--bottom) + 65px);left:50%;transform:translateX(-50%);
  background:#072b2ee6;color:var(--ivory);padding:9px 17px;border-radius:22px;white-space:nowrap}
#raft-ui .rf-note:empty{display:none}
@media(pointer:coarse){#raft-ui kbd,#raft-ui .rf-keys{display:none}}
@media(max-width:710px){
  #raft-ui{--x:max(12px,env(safe-area-inset-left));--top:max(13px,env(safe-area-inset-top));font-size:12px}
  #raft-ui .rf-title{display:block}#raft-ui .rf-title strong{font-size:23px}
  #raft-ui .rf-title span{display:block;border:none;padding:3px 0}
  #raft-ui .rf-actions{gap:4px}#raft-ui .rf-actions button{min-height:37px;padding:8px 11px}
  #raft-ui .rf-sound{width:37px}
  #raft-ui .rf-dash{top:calc(var(--top) + 59px);padding:7px 12px 10px;min-width:209px}
  #raft-ui .rf-line strong{font-size:18px}
  #raft-ui .rf-panel{width:calc(100% - 24px);max-width:475px;padding:15px 11px}
  #raft-ui .rf-panel b{font-size:19px}
  #raft-ui .rf-panel p{margin-bottom:11px}
  #raft-ui .rf-panel div{gap:6px}
  #raft-ui .rf-panel button{padding:8px 11px;min-height:42px}
  #raft-ui .rf-pads{gap:5px}#raft-ui .rf-pads button{padding:0 14px;height:54px}
  #raft-ui kbd{display:none}
}
@media(max-width:360px){
  #raft-ui .rf-actions button{padding:7px 8px}#raft-ui .rf-actions{gap:3px}
  #raft-ui .rf-pads button{padding:0 11px}
}
@media(max-height:485px){
  #raft-ui{--top:10px;--bottom:max(10px,env(safe-area-inset-bottom));--x:16px;font-size:12px}
  #raft-ui .rf-title strong{font-size:23px}
  #raft-ui .rf-dash{top:calc(var(--top) + 42px);padding:5px 10px 8px;min-width:204px}
  #raft-ui .rf-line strong{font-size:16px}#raft-ui .rf-gauge{margin-top:5px}
  #raft-ui .rf-panel{padding:8px 12px 10px;width:max-content;border-radius:20px}
  #raft-ui .rf-panel b{font-size:17px}#raft-ui .rf-panel p{margin:2px 0 5px}
  #raft-ui .rf-panel button{min-height:34px;padding:5px 12px}
  #raft-ui .rf-note{bottom:var(--bottom)}
  #raft-ui .rf-pads button{padding:0 13px;height:42px}
}
`;
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const icons={
  sound:'<path d="M3 9h4l5-5v16l-5-5H3z"/><path class="rf-on" d="M16 8q4 4 0 8M19 5q7 7 0 14"/><path class="rf-off" d="m16 9 6 6m0-6-6 6"/>',
  start:'<path d="M7 4v16l12-8z" fill="currentColor"/>',
  arrow:'<path d="M20 12H4l7-7m-7 7 7 7"/>',
  left:'<path d="M15 5l-7 7 7 7"/>',right:'<path d="M9 5l7 7-7 7"/>'
};
const icon=id=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[id]+'</svg>';
const name={left:'左',right:'右',power:'加速',brake:'刹桨'};
const keys={left:'A',right:'D',power:'W',brake:'S'};
export function makeHUD(command,input){
  const ui=document.createElement('div');
  ui.id='raft-ui';ui.tabIndex=-1;ui.setAttribute('role','region');ui.setAttribute('aria-label','皮筏漂流');
  ui.innerHTML=`
    <style>${style}</style>
    <div class="rf-title"><strong>皮筏漂流</strong><span id="raft-stage"></span></div>
    <div class="rf-actions">
      <button class="rf-sound" data-do="sound" aria-label="声音">${icon('sound')}</button>
      <button data-do="pause" title="Esc 暂停">暂停</button>
      <button data-do="retry" title="R 重来">重来</button>
      <button data-do="exit">${icon('arrow')}退出</button>
    </div>
    <div class="rf-dash" id="raft-progress">
      <div class="rf-line"><div><strong id="raft-speed"></strong> <small>km/h</small></div><span id="raft-distance"></span><span id="raft-timer"></span></div>
      <div class="rf-line"><small id="raft-score"></small><small id="raft-current"></small></div>
      <div class="rf-gauge"><i></i></div>
    </div>
    <div class="rf-note" role="status"></div>
    <div class="rf-pads"></div>
    <div class="rf-panel">
      <b></b><p></p>
      <div>
        <button class="rf-primary" data-do="start"></button>
        <button data-do="source">五瀑全程</button>
        <button data-do="pool">瀑脚出发</button>
        <button data-do="choose">选择起点</button>
        <button data-do="lake">前往青潭</button>
      </div>
    </div>
  `;
  document.body.append(ui);
  const $=s=>ui.querySelector(s),button=k=>$('[data-do="'+k+'"]');
  const info=$('.rf-panel'),title=$('.rf-panel b'),hint=$('.rf-panel p'),pads=$('.rf-pads'),timer=$('#raft-timer');
  const speed=$('#raft-speed'),current=$('#raft-current'),distance=$('#raft-distance'),score=$('#raft-score');
  const stage=$('#raft-stage'),note=$('.rf-note'),line=$('.rf-gauge i'),progress=$('#raft-progress');
  const arrows={};
  for(const key of ['left','right','brake','power']){
    const b=arrows[key]=document.createElement('button');
    b.innerHTML=(key==='left'?icon('left'):'')+name[key]+(key==='right'?icon('right'):'')+'<kbd>'+keys[key]+'</kbd>';
    b.setAttribute('aria-label',name[key]);
    b.onpointerdown=e=>{
      if(e.button!==0)return;
      e.preventDefault();b.setPointerCapture(e.pointerId);input(e.pointerId,key);
    };
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>input(e.pointerId,null);
    pads.append(b);
  }
  ui.oncontextmenu=e=>e.preventDefault();
  ui.onclick=e=>{
    const btn=e.target.closest('[data-do]');
    if(btn)command(btn.dataset.do);
  };
  function setMode(mode,r){
    const ready=mode==='ready',playing=mode==='run',done=mode==='done';
    info.hidden=playing;progress.hidden=ready;pads.hidden=!playing;
    button('pause').hidden=!playing;button('retry').hidden=!playing;
    button('source').hidden=button('pool').hidden=!ready;
    button('choose').hidden=ready;
    button('lake').hidden=!done;
    button('start').innerHTML=icon('start')+(ready?'主瀑出发':done?'再漂一次':'继续漂流');
    note.textContent='';
    title.textContent=ready?'越过飞瀑，顺流至青潭':done?'抵达青潭':'漂流已暂停';
    hint.textContent=done?'用时 '+clock(r.time)+'  ·  穿门 '+r.hits+'/'+r.gates.length+'  ·  最长连过 '+r.best+' 门':
      ready?'穿过双色旗门。主瀑落差 98 米，五瀑全程从山泉出发。':'顺水自动前进，左右划桨调整航向。';
    if(!done)hint.insertAdjacentHTML('beforeend','<span class="rf-keys"><br>A / D 转向　W 加速　S 刹桨　Esc 暂停</span>');
    ui.focus({preventScroll:true});
  }
  function press(state){
    for(const key in arrows)arrows[key].toggleAttribute('data-held',!!state[key]);
  }
  function update(mode,run,muted){
    const r=run.r;
    const set=(el,t)=>{if(el.textContent!==t)el.textContent=t};
    set(stage,mode==='ready'?'溪源至青潭':r.stage);
    set(note,mode==='run'?run.message():'');
    set(speed,''+Math.round(3.6*r.speed));set(distance,Math.floor(r.travel)+' 米');set(timer,clock(r.time));
    set(score,'旗门 '+r.hits+' / '+r.gates.length);
    set(current,r.air?'瀑降 '+r.air.drop+' 米':'流速 '+r.flow.toFixed(1)+' m/s');
    line.style.transform='scaleX('+r.progress+')';
    button('sound').setAttribute('aria-pressed',String(!muted));
  }
  return {show(on){ui.hidden=!on},setMode,press,update};
}
