import {halls} from '../domain/survey.js';
import {courts} from '../domain/fengdu.js';
const paths={
  exit:'M20 12H4m7-7-7 7 7 7',
  chest:'M2 8 7 3h10l5 5-10 13L2 8ZM2 8h20M7 3l5 18 5-18',
  lamp:'M10 3v2M8 3h8M7 5h10l2 4H5l2-4Zm0 4 1 10h8l1-10m-5 3v4M6 21h12',
  lift:'M4 3H20V21H4zM8 9l4-4 4 4M8 15l4 4 4-4',
  down:'M5 6l7 7 7-7M5 12l7 7 7-7',
  up:'M5 12l7-7 7 7M5 18l7-7 7 7',
  view:'M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 0 0 .01',
  close:'M5 5l14 14M19 5 5 19',gem:'M2 12 12 2l10 10-10 10L2 12Zm7 0 3-3 3 3-3 3-3-3',
};
const icon=k=>`<svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
const style=`
body.in-cave main,body.in-cave #restore,body.in-cave>.shade{visibility:hidden}
#cavern-hud{position:fixed;inset:0;z-index:61;pointer-events:none;--g:clamp(20px,3.1vw,50px);
 --top:max(22px,4vh,env(safe-area-inset-top));--base:max(22px,4vh,env(safe-area-inset-bottom));
 --gold:#ffe1a2;--jade:#adf3e1;--veil:#0b191de3;--line:#d8efea50;color:#fff6e3;
 background:linear-gradient(#02090d92,#01090d00 23%,transparent 68%,#07141799);
 font:14px/1.45 'PingFang SC','Microsoft YaHei',sans-serif;letter-spacing:.025em}
#cavern-hud [hidden],#cavern-hud[hidden]{display:none!important}
#cavern-hud svg{fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}
#cavern-hud button{min-height:40px;border-radius:32px;padding:9px 15px;gap:7px;white-space:nowrap;cursor:pointer;
  background:var(--veil);border:1px solid var(--line);pointer-events:auto;touch-action:none;letter-spacing:.03em}
#cavern-hud button:hover{border-color:var(--gold);background:#233c3d}
#cavern-hud button:focus-visible{outline:2px solid var(--jade);outline-offset:3px}
#cavern-hud button[aria-pressed=true]{color:#fdd98f;background:#463524ed;border-color:#f1c07891}
#cavern-hud button:disabled{cursor:auto;opacity:.58}
#cavern-hud kbd{font:12px system-ui;line-height:17px;padding:0 4px;border:1px solid currentColor;border-radius:4px;opacity:.7}
#cavern-hud .cv-top,#cavern-hud .cv-menu,#cavern-hud .cv-actions,#cavern-hud .cv-name,#cavern-hud .cv-meter{display:flex;gap:9px;align-items:center}
#cavern-hud .cv-top{position:absolute;top:var(--top);left:var(--g);right:var(--g);justify-content:space-between;align-items:flex-start}
#cavern-hud .cv-name,#cavern-hud .cv-place,#cavern-hud .cv-meter{text-shadow:0 2px 6px #000b}
#cavern-hud .cv-name strong{font:400 clamp(38px,4.1vw,67px)/1.07 brush,'Songti SC',serif;letter-spacing:.085em}
#cavern-hud .cv-name em{font:14px/1.2 brush,serif;writing-mode:vertical-rl;background:#893826;border:1px solid #e9ad82;border-radius:3px;padding:4px 3px;letter-spacing:.1em}
#cavern-hud .cv-place{font-size:13px;color:#c0d8d5;margin:8px 0 0;letter-spacing:.18em}
#cavern-hud .cv-meter{font-variant-numeric:tabular-nums;font-size:14px;gap:6px}
#cavern-hud .cv-meter b{font:500 clamp(26px,2.3vw,41px)/1.32 system-ui;letter-spacing:-.03em;color:var(--jade)}
#cavern-hud .cv-meter>span{margin:0 6px 0 0}
#cavern-hud .cv-actions{position:absolute;bottom:var(--base);left:50%;transform:translateX(-50%);gap:8px}
#cavern-hud .cv-actions button{min-height:46px;padding:11px 19px}
#cavern-hud button.cv-key{color:#132f30;background:#bdf3e6;border-color:transparent}
#cavern-hud button.cv-key:hover{background:#e1fff9}
#cavern-hud .cv-hint{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--base) + 58px);
 display:flex;align-items:center;gap:7px;text-align:center;max-width:88vw;text-shadow:0 1px 5px #000;font-size:13px;
 white-space:nowrap;padding:6px 13px;border-radius:17px;background:#0213159e}
#cavern-hud .cv-dial{position:absolute;width:142px;left:var(--g);top:50%;transform:translateY(-38%);
 display:flex;flex-direction:column;align-items:flex-start;gap:2px}
#cavern-hud .cv-dial:before{content:'';position:absolute;left:6px;top:18px;bottom:18px;width:1px;background:#bddbd677}
#cavern-hud .cv-dial button{border:0;background:transparent!important;text-shadow:0 1px 4px #000;min-height:35px;padding:6px 4px 6px 0;font:13px system-ui;letter-spacing:.025em;gap:11px;color:#f8f3e2ba}
#cavern-hud .cv-dial button:before{content:'';width:7px;height:7px;box-sizing:border-box;border-radius:50%;
 margin:0 3px;border:1px solid #d1dbd9;background:#152b2d;z-index:1}
#cavern-hud .cv-dial button[aria-pressed=true]:before{width:13px;height:13px;background:var(--jade);box-shadow:0 0 7px #82fff8d8;border:1px solid white;margin:0}
#cavern-hud .cv-dial button:is(:hover,[aria-pressed=true]){color:var(--jade)}
#cavern-hud .cv-beacon{position:absolute;transform:translate(-50%,-50%);text-align:center;white-space:nowrap;
 font-size:12px;color:#fff2c5;pointer-events:none;text-shadow:0 1px 4px #000}
#cavern-hud .cv-beacon b{display:block;background:#132222c4;border:1px solid #ffda884a;border-radius:24px;padding:5px 11px;font-weight:450}
#cavern-hud .cv-beacon svg{margin-top:5px;filter:drop-shadow(0 0 5px #f7cd60);color:#ffe1a2}
#cavern-hud .cv-foot{position:absolute;bottom:var(--base);left:var(--g);display:flex;align-items:center;gap:9px;font-size:12px;text-shadow:0 1px 5px #000}
#cavern-hud .cv-pop{pointer-events:auto;position:absolute;inset:0;display:grid;place-items:center;background:#0009;touch-action:none;padding:15px}
#cavern-hud .cv-sheet{width:min(402px,95vw);padding:20px;border-radius:24px;background:#102124fa;border:1px solid #bdd3d255;
 max-height:92vh;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;box-shadow:0 10px 40px #0007}
#cavern-hud .cv-sheet>div:first-child{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
#cavern-hud .cv-sheet button{touch-action:pan-y}
#cavern-hud .cv-sheet strong{font:32px brush,serif;letter-spacing:.09em}
#cavern-hud .cv-sheet small{display:block;color:#accac7;line-height:1.7;font-size:13px;margin-bottom:10px}
#cavern-hud .cv-row{display:flex;justify-content:space-between;align-items:center;gap:9px;padding:11px 0;border-top:1px solid #c1dcd924}
#cavern-hud .cv-row b{color:var(--gold);display:flex;align-items:center;gap:7px;font-weight:500}
#cavern-hud .cv-row p{font-size:13px;line-height:1.7;color:#d6e4df;margin:5px 0 0}
#cavern-hud .cv-row small{font-size:12px;margin:1px 0 0}
#cavern-hud .cv-row button{font-size:13px;padding:8px 12px;min-height:36px}
#cavern-hud .cv-row>div:first-child{flex:1}
#cavern-hud .cv-stick,#cavern-hud [data-cv=sprint]{display:none}
#cavern-hud .cv-posture{position:absolute;right:var(--g);bottom:calc(var(--base) + 67px);display:flex;gap:5px}
#cavern-hud .cv-posture button{min-width:43px;padding-inline:9px}
#cavern-hud.cv-city{--gold:#ffe4ae;--jade:#f6cf91;--veil:#1d1221e8;--line:#eeae6a85}
#cavern-hud.cv-city .cv-hint{white-space:normal;line-height:1.65;max-width:84vw;width:max-content;background:#190e1bd1;color:#ffe8c3}
#cavern-hud.cv-city .cv-sheet{background:#211625fa;border-color:var(--line)}
#cavern-hud .cv-menu [data-cv=spring]{color:var(--jade)}
#cavern-hud.cv-city button.cv-key,#cavern-hud [data-cv=city]{background:linear-gradient(#ffe7b9,#eeb670);color:#422010}
#cavern-hud .cv-levels .cv-content{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:15px}
#cavern-hud .cv-levels .cv-content button{display:grid;grid-template-columns:1fr;gap:2px;border-radius:11px;text-align:left;justify-items:start;padding:7px 10px}
#cavern-hud .cv-levels .cv-content button small{font-size:11px;white-space:normal;margin:0;color:#dbb890}
#cavern-hud .cv-levels .cv-content button b{font-size:14px;font-weight:500}
#cavern-hud .cv-hear p{color:#e8d8c5;font-size:15px;line-height:1.79}
#cavern-hud .cv-hear button{margin-top:10px;width:100%;justify-content:center}
@media(max-width:460px){#cavern-hud .cv-levels{padding:13px}#cavern-hud .cv-levels .cv-content button{padding:6px}
 #cavern-hud.cv-city .cv-actions button{padding-inline:10px}
 #cavern-hud.cv-city .cv-name strong{font-size:27px}
 #cavern-hud.cv-city .cv-hint{font-size:12px;width:64vw}
 #cavern-hud .cv-actions button{gap:4px}
}
@media(max-width:1110px){#cavern-hud .cv-foot{display:none}}
@media(max-width:760px),(pointer:coarse){
 #cavern-hud{--g:15px;--base:max(15px,env(safe-area-inset-bottom));--top:max(16px,env(safe-area-inset-top))}
 #cavern-hud kbd,#cavern-hud .cv-menu span,#cavern-hud .cv-foot,#cavern-hud .cv-menu [data-cv=view]{display:none}
 #cavern-hud .cv-menu{gap:5px}
 #cavern-hud .cv-menu button{font-size:13px;padding:8px 10px;min-height:39px;gap:4px}
 #cavern-hud .cv-name strong{font-size:32px}
 #cavern-hud .cv-name em{font-size:11px;padding:2px}
 #cavern-hud .cv-place{font-size:11px}
 #cavern-hud .cv-dial{transform:translateY(-48%)}
 #cavern-hud .cv-stick{display:grid;place-items:center;width:86px;height:86px;border:1px solid #fff7;
   position:absolute;bottom:calc(var(--base) + 72px);left:var(--g);background:#091d2380;border-radius:50%;pointer-events:auto;touch-action:none}
 #cavern-hud .cv-stick i{display:block;width:34px;height:34px;border-radius:50%;background:#d8f6e8da}
 #cavern-hud .cv-actions{gap:5px}
 #cavern-hud .cv-actions button{padding:8px 13px;font-size:13px;min-height:41px}
 #cavern-hud [data-cv=sprint]{display:flex;position:absolute;right:var(--g);bottom:calc(var(--base) + 90px);min-height:51px}
 #cavern-hud .cv-posture{bottom:calc(var(--base) + 149px)}
 #cavern-hud .cv-hint{max-width:94vw;white-space:normal;bottom:calc(var(--base) + 47px);font-size:12px;padding:3px 8px}
}
@media(max-width:380px){
 #cavern-hud .cv-name{gap:3px}
 #cavern-hud .cv-name strong{font-size:25px}
 #cavern-hud .cv-menu button{padding:7px 8px}
}
@media(max-height:530px){
 #cavern-hud{--top:10px;--base:10px}
 #cavern-hud .cv-dial{display:none}
 #cavern-hud .cv-place{display:none}
 #cavern-hud .cv-top{align-items:flex-start}
 #cavern-hud .cv-meter b{font-size:24px}
 #cavern-hud .cv-actions button{min-height:38px;padding:7px 11px}
 #cavern-hud .cv-hint{bottom:calc(var(--base) + 44px)}
 #cavern-hud .cv-stick{bottom:var(--base);transform:scale(.8);transform-origin:left bottom}
 #cavern-hud [data-cv=sprint]{bottom:var(--base)}
 #cavern-hud .cv-posture{bottom:calc(var(--base) + 57px)}
}
`;
const write=(el,t)=>{if(el.textContent!==t)el.textContent=t};
export function display(act){
  const el=document.createElement('div'),css=document.createElement('style');
  el.id='cavern-hud';css.textContent=style;
  el.innerHTML=`<div class="cv-top">
    <div><div class="cv-name"><strong></strong><em>岩洞</em></div>
    <div class="cv-place">地底探险　·　800 亩</div>
    <div class="cv-meter"><span>深度</span><b>0</b> 米</div></div>
    <div class="cv-menu">
      <button data-cv="lamp" aria-label="手电筒" title="手电筒 F">${icon('lamp')}<kbd>F</kbd></button>
      <button data-cv="view" aria-label="切换视角" title="切换视角 V">${icon('view')}</button>
      <button data-cv="collection">${icon('chest')}<span>标本</span><b>0 / 5</b></button>
      <button data-cv="spring" hidden>星海泉</button>
      <button data-cv="exit">${icon('exit')}返回<span>村庄</span></button>
    </div></div>
    <div class="cv-dial" aria-label="升降梯停靠深度">${halls.map((h,i)=>`<button data-cv="ride" data-index="${i}" title="乘梯至${h.name}">${h.depth} m</button>`).join('')}</div>
    <div class="cv-beacon"><b></b>${icon('gem')}</div>
    <div class="cv-foot"><kbd>WASD</kbd> 移动　<kbd>Shift</kbd> 疾跑　拖动环视</div>
    <div class="cv-stick"><i></i></div><button data-cv="sprint">疾跑</button>
    <div class="cv-posture" role="group" aria-label="人物姿势">
      <button type="button" data-cv="crouch" aria-pressed="false" aria-keyshortcuts="C" title="蹲下或起身 (C)">蹲</button>
      <button type="button" data-cv="prone" aria-pressed="false" aria-keyshortcuts="Z" title="趴下后移动可爬行 (Z)">趴</button>
      <button type="button" data-cv="leap" aria-keyshortcuts="K" title="跳跃 (K)">跳</button>
    </div>
    <div class="cv-hint" role="status"></div>
    <div class="cv-actions"><button data-cv="floors">${icon('lift')}升降梯</button>
    <button data-cv="city" hidden>酆都城</button>
    <button data-cv="bench" hidden>审判庭</button>
    <button data-cv="hells" hidden>十八层</button>
    <button data-cv="action" class="cv-key"></button></div>
    <div class="cv-pop" hidden><section class="cv-sheet" role="dialog" aria-modal="true" aria-label="岩洞探索">
    <div><strong></strong><button data-cv="close" aria-label="关闭">${icon('close')}</button></div>
    <small></small><div class="cv-content"></div></section></div>`;
  document.head.append(css);document.body.append(el);
  const $=s=>el.querySelector(s),cmd=id=>$('[data-cv='+id+']');
  const title=$('.cv-name strong'),gauge=$('.cv-meter b'),tally=$('.cv-menu b'),pop=$('.cv-pop'),
    hint=$('.cv-hint'),action=cmd('action'),pin=$('.cv-beacon'),pinText=pin.querySelector('b'),
    dial=[...el.querySelectorAll('.cv-dial button')],content=$('.cv-content');
  el.addEventListener('click',e=>{
    if(e.target===pop)return act('close');
    const b=e.target.closest('[data-cv]');if(!b)return;
    act(b.dataset.cv,+b.dataset.index);
  });
  const pressed=(key,value)=>{const b=cmd(key),flag=String(!!value);if(b.getAttribute('aria-pressed')!==flag)b.setAttribute('aria-pressed',flag)};
  let last='',origin,page=null;
  const place=$('.cv-place'),mark=$('.cv-name em');
  function choosePage(l,ride,court){
    const next=court||(l===halls.length-1&&!ride?'spring':'hall');
    if(page===next)return;
    page=next;
    el.classList.toggle('cv-city',!!court);
    cmd('city').hidden=next!=='spring';
    cmd('floors').hidden=cmd('collection').hidden=$('.cv-dial').hidden=!!court;
    cmd('spring').hidden=cmd('bench').hidden=!court;
    cmd('hells').hidden=!court?.index;
    write(place,court?court.place+'　·　'+(court.index?'第 '+court.index+' 层':'忘川渡'):'地底探险　·　800 亩');
    write(mark,court?'冥府':'岩洞');
  }
  function update({l,depth,ride,bag,lamp,first,sprint,message,mode,label,court,atBench,stance}){
    choosePage(l,ride,court);
    if(court)write(cmd('bench'),atBench?'回城门':'审判庭');
    write(title,court?court.name:ride?'升降井':halls[l].name);write(gauge,String(Math.round(depth)));write(tally,bag.size+' / 5');
    write(hint,message);
    if(hint.hidden===!!message)hint.hidden=!message;
    pressed('lamp',lamp);pressed('view',first);pressed('sprint',sprint);
    pressed('crouch',stance==='crouch');pressed('prone',stance==='prone');
    $('.cv-posture').hidden=!!ride;
    if(last!==mode+label){
      last=mode+label;
      action.innerHTML=icon(mode)+label+' <kbd>E</kbd>';
    }
    for(let i=0;i<dial.length;i++){
      const flag=String(i===(ride?ride.to:l));
      if(dial[i].getAttribute('aria-pressed')!==flag)dial[i].setAttribute('aria-pressed',flag);
    }
  }
  function beacon(visible,x,y,item,dist,side){
    if(pin.hidden===visible)pin.hidden=!visible;
    if(!visible)return;
    pin.style.left=x.toFixed(2)+'%';pin.style.top=y.toFixed(2)+'%';
    write(pinText,(side<0?'‹ ':'')+item+'  '+Math.ceil(dist)+' m'+(side>0?' ›':''));
  }
  function show(key,l,bag){
    const book=key==='collection';
    origin=document.activeElement;
    $('.cv-sheet').classList.toggle('cv-levels',key==='hells');
    if(key==='hells'){
      write($('.cv-sheet strong'),'酆都 · 十八层');
      write($('.cv-sheet small'),'选一层前往。按 E 进入下一层，点审判庭回城。');
      content.innerHTML=courts.slice(1).map(c=>
        '<button data-cv="chamber" aria-pressed="'+(c.index===l)+'" data-index="'+c.index+'"><small>'+String(c.index).padStart(2,'0')+'　'+c.place+'</small><b>'+c.name+'</b></button>').join('');
    }else if(key==='hearing'){
      write($('.cv-sheet strong'),'升堂 · 夜渡案');
      write($('.cv-sheet small'),'阎罗王　「两造陈词已毕，你以为该如何断？」');
      content.innerHTML='<div class="cv-hear"><p>黑无常呈上一册渡簿。今夜末班船误了更，候船的客人都说船夫失信。</p><p>船夫低头道，「我听见河心有人呼救，便折回去了。」</p><button class="cv-key" data-cv="verdict" data-index="1">请孽镜复看渡口</button><button data-cv="verdict" data-index="0">只凭渡簿断案</button></div>';
    }else{showLift(book,l,bag)}
    for(const node of el.children)if(node!==pop)node.inert=true;
    pop.hidden=false;$('.cv-sheet').scrollTop=0;cmd('close').focus({preventScroll:true});
  }
  function showLift(book,l,bag){
    write($('.cv-sheet strong'),book?'岩洞标本':'升降梯');
    write($('.cv-sheet small'),book?'每个岩厅都有一种标本。靠近发光的矿石，按 E 收集。':'乘梯观察井壁，或直达指定深度。返回本站可回到升降台。');
    content.innerHTML=halls.map((h,i)=>{
      const got=bag.has(i);
      return `<div class="cv-row"><div><b>${book?got?icon('chest'):'◇':''}${book?h.item:h.name}</b>
        <small>${book?h.name+'　·　':''}${h.depth} 米${!book&&i===l?'　本站':''}</small>
        ${book&&got?`<p>${h.note}</p>`:''}</div>
        ${book?'':`<button data-index="${i}" data-cv="ride">${i===l?'回到升降台':'乘梯'}</button>`}
        ${i===l&&!book?'':`<button data-index="${i}" data-cv="jump" class="cv-key">${book?got?'再访':'前往':'直达'}</button>`}</div>`;
    }).join('');
    if(!book)content.insertAdjacentHTML('beforeend','<div class="cv-row"><div><b>酆都城</b><small>星海泉深处　·　审判庭与十八层</small></div><button data-cv="city">入城</button></div>');
  }
  function close(){
    pop.hidden=true;
    for(const node of el.children)if(node!==pop)node.inert=false;
    if(origin?.isConnected)origin.focus({preventScroll:true});
  }
  return {el,update,beacon,show,close,stick:$('.cv-stick'),get open(){return !pop.hidden},
    destroy(){css.remove();el.remove()}};
}
