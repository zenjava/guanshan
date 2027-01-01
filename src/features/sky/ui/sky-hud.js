import { formKey } from '../../equipment/ui/form-keys.js';
import {createSkyArmory,armoryList} from './sky-armory.js';
import {getSkySkill,readSkySkills,SKY_SKILLS} from '../../skills/storage/sky-skills.js';

const styles=`
body.skyward main,body.skyward #restore,body.skyward #jump-note{display:none!important}
#cloud-city{position:fixed;inset:0;pointer-events:none;z-index:140;color:#fff9e9;font:14px/1.48 system-ui,sans-serif;--pad:clamp(14px,3.2vw,56px);--gold:#ffe1a3;--ink:#0b2228e8;--edge:#f3e5bd4d;--base:max(4vh,env(safe-area-inset-bottom),15px);font-variant-numeric:tabular-nums}
#cloud-city *{box-sizing:border-box}
#cloud-city [hidden],#cloud-city[hidden]{display:none!important}
#cloud-city button{display:inline-flex;gap:7px;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;background:#0d2b30cf;border-radius:25px;border:1px solid var(--edge);padding:11px 17px;line-height:1.22;font-size:14px;white-space:nowrap;color:#fff8ea;touch-action:none}
#cloud-city button:hover{background:#194849f2;border-color:var(--gold)}
#cloud-city button:active,#cloud-city .held{box-shadow:0 0 12px #fceb9cb8;transform:translateY(1px)}
#cloud-city .gold{background:linear-gradient(115deg,#fff2cf,#efc783);color:#372311;border-color:#fff7dd}
#cloud-city .gold:hover{background:#fff1c6}
#cloud-city button small{opacity:.75;font-size:11px}
#cloud-city .sky-title{position:absolute;top:var(--pad);left:var(--pad);text-shadow:0 2px 12px #041f27,0 1px 2px #12333d66}
#cloud-city h2,#cloud-city h3{font:clamp(29px,3.3vw,52px)/1.05 brush,serif;letter-spacing:.07em;margin:0}
#cloud-city .sky-title span{display:block;font-size:13px;letter-spacing:.08em;margin-top:7px}
#cloud-city .ribbon{display:flex;gap:6px;position:absolute;top:var(--pad);right:var(--pad);flex-wrap:wrap;justify-content:flex-end;max-width:70%}
#cloud-city .pill{background:var(--ink);border:1px solid var(--edge);box-shadow:0 8px 32px #00141926;backdrop-filter:blur(10px);border-radius:24px}
#cloud-city .climb-meter{position:absolute;left:50%;transform:translateX(-50%);width:min(88%,430px);bottom:var(--base);padding:13px 24px}
#cloud-city .climb-meter strong{font:30px/1.1 Georgia,serif;margin-right:3px}
#cloud-city .climb-meter small{color:var(--gold);letter-spacing:.06em}
#cloud-city .track{height:4px;background:#addcdf40;margin:10px auto 5px;border-radius:5px;overflow:hidden}
#cloud-city .track i{display:block;height:100%;width:100%;transform-origin:left;background:linear-gradient(90deg,#68c9c0,#fff1bc)}
#cloud-city .ends{display:flex;align-items:baseline;justify-content:space-between;gap:6px}
#cloud-city .sky-note,#cloud-city .sky-actions{position:absolute;bottom:var(--base);left:50%;transform:translateX(-50%);display:flex;gap:5px;align-items:center;justify-content:center;text-align:center}
#cloud-city .sky-actions{padding:5px}
#cloud-city .sky-actions button{background:transparent;border:0}
#cloud-city .sky-actions button:hover{background:#ffffff21}
#cloud-city .sky-actions button.gold{background:var(--gold)}
#cloud-city[data-mode=overlook] .sky-actions{bottom:var(--base);max-width:97vw}
#cloud-city[data-mode=overlook] .sky-actions button{padding-inline:clamp(7px,2.45vw,17px)}
#cloud-city[data-mode=overlook] .sky-note{bottom:calc(var(--base) + 60px)}
#cloud-city .sky-note{bottom:calc(var(--base) + 61px);text-shadow:0 1px 4px #071420,0 0 11px #001812;font-size:13px;white-space:nowrap}
#cloud-city .sky-tag{position:absolute;top:0;left:0;will-change:transform;margin:0;padding:6px 11px;background:#0a272fc7;font-size:12px;box-shadow:0 2px 12px #10273340}
#cloud-city .sky-tag::before{content:"";width:6px;height:6px;background:var(--gem);transform:rotate(45deg)}
#cloud-city .codex{position:absolute;top:50%;right:var(--pad);transform:translateY(-50%);width:min(90vw,372px);padding:25px;pointer-events:auto;max-height:calc(100% - 2 * var(--pad));overflow:auto;background:linear-gradient(150deg,#183c40f5,#0a1c23f5 75%);scrollbar-width:thin}
#cloud-city h3{font-size:36px;line-height:1.25;margin:6px auto 13px}
#cloud-city .chapter{letter-spacing:.15em;color:var(--gold);font-size:12px}
#cloud-city .codex .x{position:absolute;top:12px;right:12px;background:none;padding:5px;font-size:23px;border:0;width:36px;height:36px}
#cloud-city .codex p{font-size:14px;line-height:1.72;color:#d9e5dc;margin:12px 0}
#cloud-city .codex .footer{display:flex;gap:7px;margin-top:17px;flex-wrap:wrap}
#cloud-city .codex .footer button{flex:1}
#cloud-city .codex .book{border-left:2px solid var(--gem);padding:7px 12px;background:#e6f8ff0c;border-radius:0 9px 9px 0;margin:10px 0 0}
#cloud-city .codex .book p{font-size:13px;margin:4px 0;opacity:.88}
#cloud-city .codex .master{background:transparent;display:flex;width:100%;justify-content:space-between;padding:11px 3px;border:0;border-radius:0;border-bottom:1px solid #ffffff21;text-align:left;line-height:1.45}
#cloud-city .codex .master:hover{background:#ffffff0b}
#cloud-city .master em{font-style:normal;font-size:13px;color:var(--gem)}
#cloud-city .master b{font-weight:500;font-size:15px}
#cloud-city .master i{font-size:11px;color:#d2dedd;font-style:normal}
#cloud-city .battle-bars{display:flex;gap:16px;position:absolute;left:50%;transform:translateX(-50%);top:var(--pad);width:min(65vw,600px);padding:12px 20px;border-radius:18px}
#cloud-city .battle-bars>div{flex:1;min-width:0}
#cloud-city .battle-bars .track{height:7px;margin:6px 0 3px}
#cloud-city .battle-bars .track i{background:linear-gradient(90deg,#359979,#7aead3)}
#cloud-city .battle-bars>div:last-child .track i{background:linear-gradient(90deg,#f2b772,#d95943);transform-origin:right}
#cloud-city .control-row{display:flex;gap:8px;align-items:end;justify-content:flex-end;position:absolute;bottom:var(--base);right:var(--pad)}
#cloud-city .control-row button{padding:9px 13px;min-width:82px;border-radius:21px;flex-direction:column;gap:2px;min-height:55px}
#cloud-city .control-row .gold{min-height:66px}
#cloud-city .control-row button[data-dim=true]{background:#0a192f99;color:#dadcd5}
#cloud-city .ground-posture{position:absolute;left:var(--pad);bottom:calc(var(--base) + 96px);display:flex;gap:5px}
#cloud-city .ground-posture button{min-width:42px;padding-inline:10px}
#cloud-city .ground-posture button[aria-pressed=true]{background:var(--gold);color:#372311}
#cloud-city .ground-posture button:disabled{opacity:.55;cursor:default}
#cloud-city .warning{position:absolute;top:calc(var(--pad) + 76px);left:50%;transform:translateX(-50%);max-width:90%;font-weight:600;white-space:nowrap;text-shadow:0 1px 5px #08161b,0 1px 3px #11242b;text-align:center}
#cloud-city .warning[data-alert=true]{background:#811907da;color:#fff4d9;padding:6px 18px;border:1px solid #ffd8a2;border-radius:22px}
#cloud-city .stick{position:absolute;bottom:var(--base);left:var(--pad);height:106px;width:106px;border-radius:50%;background:#0a273148;border:1px solid #fffc;pointer-events:auto;touch-action:none;display:grid;place-items:center}
#cloud-city .stick i{width:42px;height:42px;background:#fffbe3cf;border-radius:50%;box-shadow:0 5px 13px #17363536;border:2px solid #fff}
#cloud-city .cloud-veil{position:absolute;inset:0;background:radial-gradient(ellipse at 40% 30%,#fffffc,#dae9ef 65%,#a3c7da);opacity:0}
@media(pointer:fine) and (min-width:820px){#cloud-city .stick{display:none}}
@media(min-width:781px) and (max-width:990px){
#cloud-city .battle-bars{left:var(--pad);transform:none;width:min(600px,calc(100vw - 2 * var(--pad) - 168px))}
}
@media(max-width:780px){
#cloud-city{--pad:12px;--base:max(14px,env(safe-area-inset-bottom))}
#cloud-city .sky-title h2{font-size:26px}
#cloud-city .sky-title span{font-size:11px;letter-spacing:0}
#cloud-city button{font-size:13px;padding:10px 12px}
#cloud-city .ribbon{max-width:calc(100vw - 132px);gap:4px}
#cloud-city .ribbon button{padding:10px 11px;font-size:12px}
#cloud-city .sky-note{font-size:12px;white-space:normal;width:95vw;bottom:calc(var(--base) + 143px)}
#cloud-city .sky-actions{bottom:calc(var(--base) + 86px);padding:3px;max-width:97vw;gap:0}
#cloud-city .stick{width:84px;height:84px}
#cloud-city .stick i{height:36px;width:36px}
#cloud-city .codex{padding:19px;width:min(94vw,352px)}
#cloud-city h3{font-size:30px;margin:4px 0}
#cloud-city .battle-bars{left:var(--pad);transform:none;max-width:calc(100% - 146px);width:75%;padding:10px 12px;gap:9px;font-size:12px}
#cloud-city .control-row{gap:4px}
#cloud-city .control-row button{min-width:61px;font-size:12px;padding:7px 9px}
#cloud-city .ground-posture{bottom:calc(var(--base) + 88px)}
#cloud-city[data-mode=fight] .ground-posture{bottom:calc(var(--base) + 150px)}
#cloud-city .warning{font-size:12px;white-space:normal;width:max-content}
#cloud-city .climb-meter{font-size:12px}
}
@media(max-height:530px){
#cloud-city .sky-actions{bottom:var(--base)}
#cloud-city .sky-note{bottom:calc(var(--base) + 56px)}
#cloud-city .ribbon{max-width:76vw}
#cloud-city .climb-meter{padding:8px 19px}
}
@media(max-width:540px){
#cloud-city .battle-bars{padding:8px 10px;gap:6px;font-size:11.5px}
#cloud-city .battle-bars .ends{flex-direction:column;align-items:flex-start;gap:2px;line-height:1.13;white-space:nowrap}
#cloud-city .codex{left:50%;right:auto;width:94vw;transform:translateX(-50%);bottom:var(--base);top:auto;max-height:68vh}
#cloud-city .sky-actions button{padding:10px 12px}
#cloud-city .climb-meter strong{font-size:26px}
}
/* Flight controls are separate from combat and use the same safe edges as the meter. */
#cloud-city:is([data-mode=ascent],[data-mode=return],[data-mode=hover]){--air-l:max(var(--pad),env(safe-area-inset-left));--air-r:max(var(--pad),env(safe-area-inset-right));--air-t:max(var(--pad),env(safe-area-inset-top));--air-b:max(var(--base),calc(env(safe-area-inset-bottom) + 9px))}
#cloud-city:is([data-mode=ascent],[data-mode=return],[data-mode=hover]) .sky-title{top:var(--air-t);left:var(--air-l)}
#cloud-city:is([data-mode=ascent],[data-mode=return],[data-mode=hover]) .ribbon{top:var(--air-t);right:var(--air-r);z-index:1;flex-wrap:nowrap}
#cloud-city .flight-btn{min-height:44px;user-select:none;-webkit-user-select:none}
#cloud-city .flight-btn kbd{font:inherit;font-size:11px;font-weight:500;line-height:1.2;opacity:.85;padding:2px 5px;box-shadow:inset 0 0 0 1px #fffffd4f;border-radius:5px}
#cloud-city .flight-btn.gold kbd{box-shadow:inset 0 0 0 1px #70440952}
#cloud-city .flight-btn[data-act=look] span{min-width:4em}
#cloud-city .air-panel[hidden],#cloud-city .air-limit[hidden],#cloud-city .cloud-veil[hidden],#cloud-city .air-controls[hidden]{display:none!important}
#cloud-city .air-panel{position:absolute;left:50%;transform:translateX(-50%);bottom:var(--air-b);width:min(490px,calc(100% - var(--air-l) - var(--air-r)));padding:13px 17px 10px;border-radius:21px;text-align:center}
#cloud-city .air-meters{display:grid;grid-template-columns:1fr 1fr 1fr;align-items:center}
#cloud-city .air-meters>div{display:grid;gap:3px;white-space:nowrap;line-height:1.17;min-width:0}
#cloud-city .air-meters>div+div{border-left:1px solid #d6eae033}
#cloud-city .air-meters small{color:var(--gold);font-size:12px;letter-spacing:.06em}
#cloud-city .air-meters span{font-size:12px}
#cloud-city .air-meters strong{font:normal 27px/1.12 Georgia,serif;margin-right:4px}
#cloud-city .air-tips{color:#e8efea;font-size:12px;line-height:1.5;margin-top:10px;padding-top:8px;border-top:1px solid #d6eae026}
#cloud-city .air-gesture,#cloud-city .air-controls{display:none}
#cloud-city .air-limit{position:absolute;bottom:calc(100% + 9px);left:50%;transform:translateX(-50%);width:max-content;max-width:100%;color:#ffe4ad;background:#142f32ed;border:1px solid #f4d59a6b;border-radius:19px;padding:5px 14px;font-size:13px}
#cloud-city[data-mode=hover] .stick{display:none}
#cloud-city .air-controls button{width:100%;min-width:0;min-height:65px;padding:8px 0;display:flex;flex-direction:column;border-radius:22px;gap:3px;font-size:13px;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#cloud-city .air-controls button.held{border-color:#fff0b5;background:#286763;color:white;box-shadow:0 0 14px #ffdf9b66}
#cloud-city .air-controls svg{width:19px;height:19px;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;fill:none}
@media(pointer:coarse),(any-pointer:coarse),(max-width:819px){
#cloud-city[data-mode=hover]{--air-stick:clamp(80px,17vw,104px);--air-keys:clamp(184px,49vw,213px)}
#cloud-city .flight-btn kbd,#cloud-city .air-keyboard{display:none}
#cloud-city .air-gesture{display:inline}
#cloud-city[data-mode=hover] .stick:not([hidden]){display:grid;left:var(--air-l);bottom:var(--air-b);width:var(--air-stick);height:var(--air-stick)}
#cloud-city .air-controls:not([hidden]){display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;align-items:end;position:absolute;right:var(--air-r);bottom:calc(var(--air-b) + 4px);width:var(--air-keys)}
#cloud-city .air-panel{bottom:calc(var(--air-b) + max(var(--air-stick),106px) + 12px);width:min(395px,calc(100% - var(--air-l) - var(--air-r)));padding:11px 9px 9px}
#cloud-city .air-meters strong{font-size:23px}
#cloud-city .air-meters span,#cloud-city .air-meters small{font-size:11px}
#cloud-city .air-tips{margin-top:7px;padding-top:6px;font-size:11px}
}
@media(max-width:540px){
#cloud-city:is([data-mode=ascent],[data-mode=return],[data-mode=hover]) .ribbon{max-width:none;gap:5px}
#cloud-city .ribbon .flight-btn{padding:9px 9px}
#cloud-city[data-mode=hover] .sky-title h2{font-size:23px}
#cloud-city .air-meters strong{font-size:21px}
}
@media(max-width:350px){
#cloud-city[data-mode=hover] .sky-title h2{font-size:20px}
#cloud-city .ribbon .flight-btn{padding-inline:6px}
#cloud-city .air-meters strong{font-size:19px}
#cloud-city .air-controls button{min-height:58px;border-radius:18px}
}
@media(max-height:540px) and (min-width:550px) and (any-pointer:coarse),
       (max-height:540px) and (min-width:550px) and (max-width:819px),
       (max-height:540px) and (min-width:550px) and (pointer:coarse){
#cloud-city[data-mode=hover]{--air-stick:clamp(76px,11vw,94px);--air-keys:clamp(157px,25vw,191px);--air-t:max(10px,env(safe-area-inset-top))}
#cloud-city .air-panel{left:calc(var(--air-l) + var(--air-stick) + 9px);right:calc(var(--air-r) + var(--air-keys) + 9px);margin-inline:auto;transform:none;bottom:var(--air-b);width:auto;max-width:365px;padding:10px 5px;border-radius:17px}
#cloud-city .air-meters strong{font-size:clamp(16px,2.8vw,22px);margin-right:2px}
#cloud-city .air-meters span,#cloud-city .air-meters small{font-size:10px}
#cloud-city .air-tips{display:none}
#cloud-city .air-controls button{min-height:59px;border-radius:18px}
#cloud-city .air-limit{font-size:12px}
}
#cloud-city .air-controls:not([hidden]){position:absolute;right:var(--air-r);bottom:var(--air-b);display:grid;grid-template-columns:repeat(3,1fr);width:var(--air-keys,212px);gap:6px}
#cloud-city .air-controls button{min-height:48px;padding:5px 0;border-radius:16px;font-size:12px;line-height:1.15}
#cloud-city .air-controls [data-hold=boost]{grid-row:1/3;align-self:stretch}
#cloud-city .air-controls [data-hold^=fast]{border-color:#f8d28e99;color:#ffe3ad}
@media(max-width:560px){#cloud-city .air-controls button{min-height:44px}}
@media(min-width:820px) and (max-width:1020px) and (pointer:fine){
 #cloud-city .air-controls:not([hidden]){width:161px}
 #cloud-city .air-panel{max-width:420px}
}
`;
const sayings={
 taiyi:'九龙吐火，各守一方。火光未落时就要选定去路，第一步走稳，便可脱身。',
 jing:'我手中玲珑塔有七重檐。塔影将落，先看脚下，再看四周。',
 wenzhong:'雌雄双鞭，一横一纵。听到雷声再动，恐怕就晚了。',
 gongming:'定海珠二十四颗，收放之间自有空隙。你能从中寻到一条路吗？',
 qiong:'两柄剑，一片霞。看这一剑从何处起，就知道下一剑往何处去。',
 bi:'金蛟剪合刃最是厉害。别在两道金光交会之处逗留。',
 longji:'四海皆入一瓶。潮水来了，往潮头迎一步，或许比后退三步更好。',
 tuxing:'你只留心看天，可曾听到脚下的动静？看我来去无踪的本领！',
 huang:'一枪既出，势如奔虎。你若能让我扑空，便是反击的好时机。',
 deng:'这五枚石子各有颜色。想看清它们的来路，先稳住脚步。',
 ziya:'斩将容易，收势最难。看准印落的时机，先避锋芒，再来近前。',
 yang:'天眼见千里，也有照不到的地方。见我额间金光亮起，向两侧闪开。',
 nezha:'两道风火轮，一起转起来可快了！来试试能不能从中间穿过去。',
 lei:'雷响之前，地上先有征兆。别在同一个位置站太久。',
 yun:'金斗一转，阵分内外。看清脚下的光环，方知何处藏身。',
};
const text=(node,value)=>{if(node.textContent!==value)node.textContent=value};
const btn=(id,caption,primary=false)=>`<button type="button" data-act="${id}" class="${primary?'gold':''}">${caption}</button>`;
const flightButton=(id,caption,key='',primary=false)=>`<button type="button" tabindex="-1" data-act="${id}" class="flight-btn${primary?' gold':''}"${key?' aria-keyshortcuts="'+key+'"':''}><span>${caption}</span>${key?'<kbd>'+key.replace('Space','空格')+'</kbd>':''}</button>`;
const holdButton=(id,caption,path)=>`<button type="button" tabindex="-1" data-hold="${id}" class="${id==='rise'?'gold':''}" aria-label="按住${caption}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${path}"/></svg>${caption}</button>`;
const book=sk=>`<div class="book" style="--gem:${sk.color}"><b style="color:${sk.color}">${sk.book}</b><p>${sk.description} 冷却 ${sk.cooldown} 秒。</p></div>`;
const bar=id=>`<div id="${id}"><div class="ends"><b></b><span></span></div><div class="track"><i></i></div></div>`;

export function skyHud(action,stick,press){
  const style=document.createElement('style');
  style.textContent=styles;document.head.appendChild(style);
  const el=document.createElement('section');
  el.setAttribute('aria-label','云上天阙');el.id='cloud-city';el.hidden=true;
  el.innerHTML=`<div class="cloud-veil"></div>
  <div class="sky-title"><h2></h2><span></span></div>
  <div class="ribbon"></div>
  <div class="climb-meter pill"><div class="ends"><div><strong>0</strong>米</div><span></span></div><div class="track"><i></i></div><div class="ends"><small></small><small></small></div></div>
  <div class="air-panel pill" hidden>
    <div class="air-meters">
      <div><small>高度</small><span><strong>0</strong>米</span></div>
      <div><small>水平速度</small><span><strong>0.0</strong>米/秒</span></div>
      <div><small>距起点</small><span><strong>0</strong>米</span></div>
    </div>
    <div class="air-tips"><span class="air-keyboard">WASD 移动　空格升 Q 降　Z 快升 B 快降　Shift 加速</span><span class="air-gesture">摇杆移动 · 拖动转向 · 按住快升或快降</span></div>
    <div class="air-limit" role="status" hidden></div>
  </div>
  <div class="air-controls" hidden>
    ${holdButton('boost','加速','M3 4l6 6-6 6M11 4l6 6-6 6')}
    ${holdButton('lower','下降','M10 3v14M4 11l6 6 6-6')}
    ${holdButton('rise','上升','M10 17V3M4 9l6-6 6 6')}
    ${holdButton('fastDown','快降','M4 4l6 5 6-5M4 10l6 5 6-5')}
    ${holdButton('fastRise','快升','M4 16l6-5 6 5M4 10l6-5 6 5')}
  </div>
  <div class="sky-note"></div><div class="sky-actions pill"></div>
  <div class="stick" aria-label="移动摇杆"><i></i></div>
  <div class="tags">${SKY_SKILLS.map(s=>`<button type="button" class="sky-tag" data-act="meet-${s.id}" style="--gem:${s.color}">${s.master}</button>`).join('')}</div>
  <div class="battle-bars pill">${bar('sky-self')}${bar('sky-foe')}</div>
  <div class="warning"></div>
  <div class="ground-posture" role="group" aria-label="人物姿势" hidden>
    <button type="button" data-act="crouch" aria-pressed="false" aria-keyshortcuts="C" title="蹲下或起身 (C)">蹲</button>
    <button type="button" data-act="prone" aria-pressed="false" aria-keyshortcuts="Z" title="趴下后移动可爬行 (Z)">趴</button>
    <button type="button" data-act="leap">跳</button>
  </div>
  <div class="control-row">${['dodge','cast','attack'].map((s,i)=>`<button data-hold="${s}" class="${i===2?'gold':''}"><span></span><small></small></button>`).join('')}</div>
  <div class="codex pill" role="dialog" aria-label="天阙" hidden></div>`;
  document.body.appendChild(el);
  const q=s=>el.querySelector(s);
  const kit=createSkyArmory(el,press);
  const veil=q('.cloud-veil'),title=q('.sky-title'),ribbon=q('.ribbon'),meter=q('.climb-meter'),
    actions=q('.sky-actions'),note=q('.sky-note'),disc=q('.stick'),thumb=q('.stick i'),
    tags=q('.tags'),card=q('.codex'),bars=q('.battle-bars'),row=q('.control-row'),hint=q('.warning');
  const tagMap=new Map([...tags.children].map(n=>[n.dataset.act.slice(5),n]));
  const airPanel=q('.air-panel'),airKeys=q('.air-controls'),limit=q('.air-limit');
  const [airHeight,airSpeed,airDistance]=airPanel.querySelectorAll('strong');
  const postureRow=q('.ground-posture'),[crouch,prone,leap]=postureRow.children;
  function posture(stance,airborne){
    for(const button of [crouch,prone]){
      const pressed=String(button.dataset.act===stance);
      if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
    }
    for(const button of postureRow.children)button.disabled=airborne;
  }
  const airPresses=new Map(),meters=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
  const battlePresses=new Map();
  row.children[1].setAttribute('aria-keyshortcuts','Y L');
  let grip=null,lookLabel=null,skillButton=null;
  function stopAirPress(n){
    const pointer=airPresses.get(n);
    if(pointer===undefined)return;
    airPresses.delete(n);n.classList.remove('held');
    if(n.hasPointerCapture(pointer))n.releasePointerCapture(pointer);
    press(n.dataset.hold,false);
  }
  function release(){
    if(grip!==null&&(el.dataset.mode==='walk'||el.dataset.mode==='fight')&&disc.hasPointerCapture(grip))
      disc.releasePointerCapture(grip);
    kit.release();grip=null;thumb.style.transform='';stick(0,0);
    for(const n of row.children){
      const id=battlePresses.get(n);
      battlePresses.delete(n);
      if(id!==undefined&&n.hasPointerCapture(id))n.releasePointerCapture(id);
      press(n.dataset.hold,false,true);n.classList.remove('held');
    }
    for(const n of airPresses.keys())stopAirPress(n);
  }
  disc.onpointerdown=e=>{e.preventDefault();grip=e.pointerId;disc.setPointerCapture(grip);disc.onpointermove(e)};
  disc.onpointermove=e=>{
    if(grip!==e.pointerId)return;
    const b=disc.getBoundingClientRect(),r=b.width*.32;
    const x=e.clientX-b.left-b.width*.5,y=e.clientY-b.top-b.height*.5;
    const d=Math.max(r,Math.hypot(x,y));
    thumb.style.transform=`translate(${r*x/d}px,${r*y/d}px)`;stick(x/d,-y/d);
  };
  disc.onlostpointercapture=disc.onpointercancel=disc.onpointerup=e=>{if(e.pointerId===grip){grip=null;thumb.style.transform='';stick(0,0)}};
  el.onclick=e=>{
    const id=e.target.closest('[data-act]')?.dataset.act;
    if(id==='select-skill'){
      e.preventDefault();e.stopPropagation();
      document.dispatchEvent(new CustomEvent('guanshan-select-skill'));
      return;
    }
    if(id)action(id);
  };
  // Avoid retaining focus on a flight button. Space must keep controlling height.
  ribbon.onpointerdown=e=>{if(e.target.closest('.flight-btn,[data-act="select-skill"]'))e.preventDefault()};
  for(const n of airKeys.children){
    n.onpointerdown=e=>{
      if(e.button!==0||airPresses.has(n))return;
      e.preventDefault();n.setPointerCapture(e.pointerId);airPresses.set(n,e.pointerId);
      n.classList.add('held');press(n.dataset.hold,true);
    };
    n.onpointerup=n.onlostpointercapture=n.onpointercancel=e=>{
      if(airPresses.get(n)===e.pointerId)stopAirPress(n);
    };
    n.oncontextmenu=e=>e.preventDefault();
  }
  for(const n of row.children){
    n.onpointerdown=e=>{
      if(e.button!==0||battlePresses.has(n))return;
      e.preventDefault();battlePresses.set(n,e.pointerId);
      n.classList.add('held');press(n.dataset.hold,true);n.setPointerCapture(e.pointerId);
    };
    n.onpointerup=n.onlostpointercapture=n.onpointercancel=e=>{
      if(battlePresses.get(n)!==e.pointerId)return;
      battlePresses.delete(n);n.classList.remove('held');press(n.dataset.hold,false,e.type!=='pointerup');
    };
    n.onclick=e=>{if(e.detail===0){press(n.dataset.hold,true);press(n.dataset.hold,false)}};
  }
  function view(mode,dragon=false){
    kit.hide();card.hidden=true;ribbon.hidden=false;skillButton=null;
    const transit=mode==='ascent'||mode==='return',hover=mode==='hover',walk=mode==='walk',fight=mode==='fight',wide=mode==='panorama'||mode==='overlook';
    release();el.dataset.mode=mode;el.hidden=mode==='off';veil.style.opacity=0;veil.hidden=!transit;
    tags.hidden=!walk;disc.hidden=!walk&&!fight&&!hover;
    postureRow.hidden=!walk&&!fight;
    leap.setAttribute('aria-keyshortcuts',fight?'N':'K N');leap.title=fight?'跳跃 (N)':'跳跃 (K)';
    airPanel.hidden=airKeys.hidden=!hover;limit.hidden=true;lookLabel=null;
    actions.hidden=note.hidden=!walk&&!wide;
    title.hidden=fight;bars.hidden=row.hidden=hint.hidden=!fight;meter.hidden=!transit;
    title.querySelector('h2').textContent=({ascent:dragon?'乘龙登云':'登云',return:'归向观山',hover:dragon?'乘龙悬停':'空中悬停',panorama:'云城全景',overlook:'俯瞰大地'})[mode]||'云上天阙';
    title.querySelector('span').textContent=hover?'观山村上空':transit?'观山村　／　南天门':'村庄上空 10,000 米';
    if(transit){
      ribbon.innerHTML=flightButton('hover','悬停','X',true)+(mode==='ascent'?flightButton('back','终止升空'):'');
      return;
    }
    if(hover){
      ribbon.innerHTML=flightButton('ascend','继续登云','Shift+Space',true)+flightButton('look','俯瞰大地','F')+flightButton('back','降回村庄','V');
      lookLabel=ribbon.querySelector('[data-act=look] span');
      return;
    }
    if(fight){
      ribbon.innerHTML='<button type="button" data-act="select-skill" aria-keyshortcuts="O" title="选择已学技能（O）">技能 <small>O</small></button>'+btn('withdraw','退场');
      skillButton=ribbon.firstElementChild;
      return;
    }
    if(wide){
      ribbon.innerHTML=btn('close','返回人物',true);
      actions.innerHTML=mode==='overlook'
        ?btn('panorama','云城全景')+btn('land-all','全景')+btn('land-snow','雪山')+btn('land-falls','瀑布山')+btn('land-lake','青潭')
        :btn('panorama','云城全景')+btn('overlook','俯瞰大地');
      note.textContent='拖动环顾 · 滚轮调焦';
    }else{
      ribbon.innerHTML=btn('panorama','云城全景')+btn('overlook','俯瞰大地')+btn('back','返回村庄');
      actions.innerHTML=btn('masters','拜访神仙',true)+btn('arena','八卦擂台')+btn('books','技能书');
      note.textContent=innerWidth<760?'摇杆移动 · 拖动转向':'WASD 移动 · 空格奔跑 · 拖动转向 · R 拜访';
    }
  }
  function survey(id){
    const captions={all:'村庄上空 10,000 米',snow:'霁雪岭 · 雪道 4,650 米',falls:'瀑布山 · 海拔 1,200 米',lake:'青潭 · 100 亩'};
    title.querySelector('span').textContent=captions[id];
    for(const button of actions.querySelectorAll('[data-act^="land-"]')){
      const selected=button.dataset.act==='land-'+id;
      button.classList.toggle('gold',selected);
      button.setAttribute('aria-pressed',selected);
    }
    note.textContent=(id==='all'?'拖动环顾':'上北下南 · 拖动平移')+(innerWidth<760?' · 双指缩放':' · 滚轮调焦');
  }
  function show(kicker,title,body,footer){
    kit.hide();
    if(!airKeys.hidden){release();airPanel.hidden=airKeys.hidden=true}
    disc.hidden=tags.hidden=note.hidden=actions.hidden=ribbon.hidden=bars.hidden=row.hidden=hint.hidden=postureRow.hidden=true;
    card.innerHTML=`<button type="button" data-act="close" aria-label="关闭" class="x">×</button><div class="chapter">${kicker}</div><h3>${title}</h3>${body}<div class="footer">${footer}</div>`;
    card.hidden=false;card.scrollTop=0;
  }
  function list(mode){
    const library=mode==='books',challenge=mode==='arena',data=readSkySkills();
    const items=SKY_SKILLS.map(s=>{
      const own=data.learned.includes(s.id),bound=data.equipped===s.id,loose=data.books.includes(s.id);
      const link=library&&(own||loose)?'book':challenge?'fight':'meet';
      const flag=bound?'已装备':own?'已学':loose?'待学':challenge?'迎战':'拜访';
      return `<button class="master" style="--gem:${s.color}" data-act="${link}-${s.id}"><b>${s.master}</b> <em>${s.name}</em><i>${flag} ›</i></button>`;
    }).join('');
    const desc=library?'战胜神仙后，打开技能书学习。按 O 选择已学法术，在战斗中按 Y 施放。换招会保留各招的冷却时间。':
      challenge?'J 攻击，K 闪避，Y 或 L 施法。按 O 换招，按 G 更换装备。首次战胜每位神仙都可获得一本技能书。':'选一位神仙前往拜访，也可以步行到身边交谈。';
    show(library?`已学 ${data.learned.length} / ${SKY_SKILLS.length} · 未读 ${data.books.length}`:'封神演义 · 云上会友',library?'技能书':challenge?'八卦擂台':'拜访神仙',
      items+'<p>'+desc+'</p>',library&&data.equipped?btn('cs','下凡试招',true):btn('close','返回漫步'));
  }
  function greet(id){
    const s=getSkySkill(id);
    show('云城 · 拜访',s.master,`<p>${sayings[id]}</p>${book(s)}`,btn('fight-'+id,'上擂台切磋',true)+btn('close','告辞'));
  }
  function reward(id,result=null,learnedNow=false){
    const s=getSkySkill(id),data=readSkySkills(),current=data.equipped===id,owned=data.learned.includes(id);
    if(result&&!result.won){
      show('八卦擂台 · '+s.master,'惜败',`<p>${sayings[id]}</p>`,btn('fight-'+id,'再战一次',true)+btn('close','回到岛上'));
      return;
    }
    const caption=result?(result.duplicate?'已收录此卷':'获得技能书'):learnedNow?'习得新招':current?'已装备':'藏书阁';
    const body=book(s)+(current?'<p>已装备。战斗中按 Y 施法，天宫擂台也可按 L。按 O 选择其他已学招式。</p>':'');
    const footer=current?btn('cs','下凡试招',true)+btn('books','其他技能'):btn((owned?'equip-':'learn-')+id,owned?'装备':'学习并装备',true)+btn('close','稍后再看');
    show(result?`切磋获胜 · ${result.seconds.toFixed(1)} 秒`:'天阙 · 技能书',caption,body,footer);
  }
  function flight(alt,v,remain,opacity,goingUp,free){
    const rounded=Math.max(0,Math.round(alt));
    if(el.dataset.mode==='hover'){
      if(!free)return;
      text(airHeight,meters.format(rounded));
      text(airSpeed,Math.max(0,free.speed??0).toFixed(1));
      text(airDistance,meters.format(Math.max(0,free.distance??0)));
      text(lookLabel,free.down?'平视':'俯瞰大地');
      text(limit,free.limit||'');
      if(limit.hidden!==!free.limit)limit.hidden=!free.limit;
      return;
    }
    text(meter.querySelector('strong'),meters.format(rounded));
    text(meter.querySelector('span'),Math.abs(v).toFixed(0)+' 米/秒');
    text(meter.querySelector('small'),goingUp?(alt>9940?'抵近南天门':alt>7200?'穿越云海':alt>1000?'凌空而上':'离开村落'):'返回起飞处');
    text(meter.querySelector('small:last-child'),remain.toFixed(1)+' 秒');
    meter.querySelector('i').style.transform='scaleX('+Math.min(1,rounded/10000)+')';
    veil.style.opacity=opacity;
  }
  function armory(state){
    show('随身行囊 · 村庄与天宫共用','装备',armoryList(state),
      btn('reload','补给弹药',true)+btn('slot-0','收起装备')+btn('close','返回'));
  }
  function battle(s,verb='攻击',attackTime=s.attackCd,staffCharge=null,pair=false){
    if(skillButton&&skillButton.hidden!==(s.phase!=='fight'))skillButton.hidden=s.phase!=='fight';
    for(const [b,name,hp,max] of [[bars.firstChild,'我'+(s.shield?' · 护盾 '+Math.ceil(s.shield):''),s.hp,s.maxHp],[bars.lastChild,s.enemyName,s.enemyHp,s.enemyMaxHp]]){
      text(b.querySelector('b'),name);text(b.querySelector('span'),Math.ceil(hp)+' / '+max);
      b.querySelector('i').style.transform='scaleX('+Math.max(0,hp/max)+')';
    }
    for(const [i,caption,key,d] of [[0,'闪避',pair?'空格':'K',s.dodgeCd],[1,s.skill.name,'Y / L',s.castCd],[2,verb,pair?'技能 '+formKey('weapon'):'J',attackTime]]){
      const n=row.children[i],remaining=d>0?(i===1?Math.max(.1,d):d).toFixed(1):'';
      const charging=i===2&&staffCharge>0;
      text(n.firstChild,charging?'蓄力':caption);
      text(n.lastChild,charging?Math.floor(staffCharge*100)+'%':d>0?remaining+'s':key);
      if(i===1){
        if(n.dataset.skill!==s.skill.id){
          n.dataset.skill=s.skill.id;
          n.firstChild.style.color=s.skill.color;
        }
        const title=caption+(d>0?' · 冷却剩余 '+remaining+' 秒':'（Y 或 L）');
        if(n.title!==title)n.title=title;
      }
      if(i===2){
        const title=staffCharge!==null?'点按 J 接续五段普攻 · 长按后松开蓄力重击':caption+'（J）';
        if(n.title!==title)n.title=title;
      }
      const dim=String(d>0&&i!==2);
      if(n.dataset.dim!==dim)n.dataset.dim=dim;
    }
    text(hint,s.warning||s.hint||'');hint.dataset.alert=String(!!s.warning);
  }
  function tag(id,x,y,visible){
    const n=tagMap.get(id);n.hidden=!visible;
    if(visible)n.style.transform=`translate(${x}px,${y}px) translate(-50%,-100%)`;
  }
  return {view,flight,tag,show,list,greet,reward,battle,release,armory,survey,posture,loadout:kit.update,hide:()=>{kit.hide();if(!airKeys.hidden)release();el.hidden=true}};
}
