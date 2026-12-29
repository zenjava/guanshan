// Keep information near the edge of the view. Only project labels for
// opponents visible above cover, and sort by range before resolving overlaps.
import * as T from 'three';
import {arenaSite} from './arena-field.js';
import { setupSensitivity } from './arena-sensitivity.js';
import { sigil } from './skill-picker.js';
const css = `
#arena{position:fixed;inset:0;pointer-events:none;font-family:system-ui,sans-serif;font-variant-numeric:tabular-nums;--sand:#ffe9bc;--dark:#102320eb;--hot:#fd835a}
#arena button{pointer-events:auto;touch-action:manipulation}
#arena button:focus-visible{outline:2px solid #ffe1a2;outline-offset:3px}
#arena button:disabled{cursor:default}
#arena-vital,#arena-controls,#sword-casts,#arena-sign{position:absolute}
#arena-vital{left:var(--gap);top:var(--gap);min-width:195px;max-width:48vw;background:var(--dark);padding:12px 16px 13px;border-radius:17px;border:1px solid #f1ebc13b}
#arena-vital>div{display:flex;gap:7px;line-height:1.1;align-items:center;color:#ffedc9;font-size:14px;letter-spacing:.04em}
#arena-vital strong{font-weight:650;margin-left:auto}
#arena-vital small{font:11px/1.1 system-ui;color:#ccdacd}
#arena-vital #arena-ward{font-weight:650;color:#a4ffdd;white-space:nowrap}
#arena-vital:has(#arena-ward:not([hidden])) #arena-total{display:none}
#arena-vital svg{width:17px;height:17px;color:#84e1bd}
#arena progress{border:0;padding:0;-webkit-appearance:none;appearance:none;display:block;width:100%;background:#f3dfc640;height:7px;border-radius:10px;overflow:hidden}
#arena progress::-webkit-progress-bar{background:#f3dfc62b}
#arena progress::-webkit-progress-value{background:var(--hp,#79dfb3);transition:width .16s}
#arena progress::-moz-progress-bar{background:var(--hp,#79dfb3)}
#arena-vital progress{margin:9px 0 0}
#arena-vital[data-low=true]{--hp:#fd8158}
#arena-controls{right:var(--gap);top:var(--gap);display:flex;align-items:center;gap:8px}
#arena-controls button,#arena-join{border-radius:30px;font-size:14px;display:flex;gap:6px;align-items:center;background:var(--dark);color:#ffedcc;padding:10px 16px;letter-spacing:.02em;box-shadow:inset 0 0 0 1px #f7dba53b}
#arena-controls button:hover{background:#314d44}
#arena-controls #arena-leave{gap:0}
@media(max-width:700px){#arena-leave span{display:none}}
#arena-look[aria-pressed=true]{background:#d8f3dc;color:#182d25}
#arena-camera{display:flex;gap:inherit}
#arena-camera button{touch-action:none}
#arena-controls #arena-skill-picker{color:#eed9ff;box-shadow:inset 0 0 0 1px #dcc1ff80}
#arena-controls #arena-view[aria-pressed=true]{background:#d8f3dc;color:#182d25}
#arena-camera kbd{font:inherit;opacity:.75}
body.in-arena #gear-fire{touch-action:none}
body.round-menu :is(#arena-controls,#arena-centre,#arena-sign,#arena-pins,#arena-bearing,#arena-pain){display:none}
@media(min-width:1000px) and (pointer:fine){#arena-pause::after{content:"Esc";font-size:12px;opacity:.76}}
@media(max-width:1040px){#arena-camera{position:absolute;right:0;top:calc(100% + 9px);white-space:nowrap}}
@media(max-width:760px) and (orientation:portrait){#arena-camera{top:111px;flex-direction:column;align-items:flex-end}}
@media(max-width:700px),(pointer:coarse){#arena-camera kbd{display:none}}
@media(max-width:700px),(pointer:coarse){#arena-controls #arena-look{display:none}}
#arena-join{position:absolute;left:50%;transform:translateX(-50%);top:24%;padding:13px 21px}
#arena-sign{top:17%;left:50%;transform:translateX(-50%);white-space:nowrap;background:#142722d9;border:1px solid #ffe2b440;color:#ffecc7;border-radius:24px;padding:10px 18px;font-size:14px}
#sword-casts{left:50%;bottom:clamp(125px,19vh,174px);display:flex;gap:8px;transform:translateX(-50%)}
#sword-casts button{position:relative;display:grid;justify-items:center;align-content:center;gap:2px;height:72px;width:73px;border:1px solid #caefda80;background:radial-gradient(at 50% -20%,#326571e3,#0e2626eb 80%);color:#d5fff2;font-size:12px;border-radius:40% 40% 23px 23px;box-shadow:inset 0 0 0 3px #08232170,0 4px 18px #07161129}
#sword-casts button:last-child{color:#ffdea3;border-color:#eedba886;background:radial-gradient(at 50% -20%,#8c5c2c,#35251ce6 76%)}
#sword-casts svg{width:33px;height:33px;stroke-width:1.35;filter:drop-shadow(0 0 5px #57ffeb59)}
#sword-casts button:not(:disabled):hover{border-color:#fff2c6;transform:translateY(-2px)}
#sword-casts kbd{position:absolute;top:3px;left:1px;background:#efe6d2;color:#252419;border-radius:50%;font:11px/19px system-ui;width:19px}
#sword-casts output{position:absolute;inset:0;display:grid;place-items:center;border-radius:inherit;background:conic-gradient(#14211df2 var(--cool),#152124a1 0);font-size:19px;color:#ffead0}
#arena-controls #arena-magic{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);display:grid;justify-items:center;align-content:center;gap:2px;padding:0;width:73px;height:72px;border:1px solid var(--magic);border-radius:40% 40% 23px 23px;box-shadow:inset 0 0 0 3px #14132270,0 4px 18px #07161129;background:radial-gradient(at 50% -20%,#65537e,#211f34ed 80%);color:var(--magic);font-size:12px;white-space:nowrap;touch-action:none}
#arena[data-magic] #sword-casts{transform:translateX(calc(-50% - 40.5px))}
#arena[data-magic] #arena-magic{transform:translateX(calc(-50% + 121.5px))}
#arena-controls #arena-magic:enabled:hover{filter:brightness(1.21)}
#arena-magic svg{width:33px;height:33px;stroke-width:1.7;stroke:currentColor;fill:none;filter:drop-shadow(0 0 5px currentColor)}
#arena-magic[data-spell=xianglong] span{font-size:min(12px,2.6vw);letter-spacing:0}
#arena-magic kbd{position:absolute;top:3px;left:1px;border-radius:50%;width:19px;background:#efe6d2;color:#252419;font:11px/19px system-ui}
#arena-magic output{position:absolute;inset:0;display:grid;place-items:center;align-content:center;border-radius:inherit;background:conic-gradient(#191831f5 var(--cool),#21233ac9 0);color:#fff4d4;font-size:18px}
#arena-magic[data-ward] output{white-space:pre-line;font-size:13px;line-height:1.42;background:#102d2ef0;color:#acffdb}
#arena-centre{position:absolute;top:50%;left:50%;width:4px;height:4px;border-radius:50%;transform:translate(-50%,-50%);background:#fff8df;box-shadow:0 0 0 1px #181809bc,0 0 4px #0008}
#arena-centre:after,#arena-centre:before{content:"";position:absolute;top:1px;width:5px;height:2px;border-radius:1px;background:#fffce1ce;box-shadow:0 0 1px #12120e}
#arena-centre:after{left:10px}
#arena-centre:before{right:10px}
#arena-pins{position:absolute;inset:0;overflow:hidden}
.rival-tag{position:absolute;left:0;top:0;line-height:1;display:flex;flex-direction:column;align-items:center;gap:4px;color:#fff3dc;background:#3c251ede;padding:5px 7px;border:1px solid #f9865c85;border-radius:8px;font-size:11px;min-width:49px;will-change:transform;--hp:#ff8062}
#arena .rival-tag progress{height:4px}
#arena-pins .rival-tag[data-far]{padding:0;gap:0;background:transparent;border:none;width:10px;min-width:10px;height:8px;will-change:auto}
#arena-pins .rival-tag[data-far]>*{display:none}
#arena-pins .rival-tag[data-far]::after{bottom:0;filter:drop-shadow(0 1px 1px #351506);border-top-color:#ff9469cb}
.rival-tag::after{content:'';position:absolute;bottom:-5px;left:50%;margin-left:-4px;border-top:5px solid #ff855b;border-left:4px solid transparent;border-right:4px solid transparent}
#arena-pain{position:absolute;inset:0;background:radial-gradient(ellipse closest-side at 50% 50%,transparent 56%,#cf321900 72%,#ba31198a 151%);opacity:0;transition:opacity .14s}
#arena-bearing{position:absolute;left:50%;top:50%;width:27vmin;height:27vmin;margin:-13.5vmin 0 0 -13.5vmin;border-radius:50%;background:conic-gradient(from -25deg,#da4b3200,#ff5628 25deg,#dc492b00 50deg,transparent 55deg);mask:radial-gradient(closest-side,transparent 88%,black 91%)}
#arena-result{pointer-events:auto;position:fixed;inset:0;margin:auto;width:min(354px,calc(100vw - 32px));padding:26px 26px 21px;box-sizing:border-box;border-radius:24px;background:radial-gradient(ellipse at 0% -50%,#64755766,transparent 73%),#132521fa;text-align:center;color:#fff4d7;border:1px solid #f8e4b842;box-shadow:0 18px 60px #06171355;max-height:calc(100dvh - 24px);overflow:auto;font:14px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums}
#arena-result::backdrop{background:#06161278;backdrop-filter:blur(4px)}
#arena-result h2{font:36px/1.3 brush,serif;font-weight:400;letter-spacing:.05em;margin:0}
#arena-result p{font-size:13px;color:#d5dac8;line-height:1.55;margin:7px 0 19px}
#arena-result div{display:flex;gap:8px}
#arena-result .restart-size{display:flex;align-items:center;gap:9px;font-size:12px;letter-spacing:.08em;color:#b9caba;margin:17px 0 10px}
#arena-result .restart-size::before,#arena-result .restart-size::after{content:"";flex:1;height:1px;background:#fff5de26}
#arena-result button{min-height:38px;font-size:14px;flex:1;border-radius:22px;background:#f7efe010;border:1px solid #fff5de33;letter-spacing:.06em}
#arena-result button[aria-pressed=true]{background:#cfedd330;border-color:#b5f0d4;color:#b3ffdf}
#arena-result .actions{margin-top:16px}
#arena-result .arena-feel{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:2px 8px;text-align:left;margin:15px 0 0;padding:9px 14px 6px;background:#08171361;border-radius:14px;font-size:13px;letter-spacing:.025em}
#arena-result #arena-rate{color:#ffdda7;font-weight:600}
#arena-result #arena-default{min-height:28px;padding:0 3px;font-size:12px;color:#c5d9ce;border:0;background:none}
#arena-result #arena-sensitivity{grid-column:1/-1;accent-color:#f3cb87;cursor:pointer;min-width:0;width:100%;margin:0;height:26px;touch-action:pan-y}
#arena-result #arena-resume,#arena-result.end #arena-ready{width:100%;min-height:46px;background:#ffedc5;color:#28190f;font-size:16px;font-weight:600}
#arena-result #arena-resume::before{content:"";display:inline-block;border:6px solid transparent;border-left:10px solid currentColor;margin-right:4px}
#arena-result #arena-select-skill{width:100%;margin-top:9px;border-color:#e3cbff61;color:#eedbff}
#arena-select-skill kbd{font:inherit;opacity:.74}
#arena-result #arena-exit{border-color:transparent;background:transparent;color:#e0dfcd}
#arena-result button:hover{filter:brightness(1.1);text-decoration:underline}
#arena-results-line{font-size:12px;color:var(--sand)}
body.in-arena :is(.brand,.tools,#lower,#tour-ui,#zoom,#home,#jump-open,#walker-portrait,#walker-places,.tip){visibility:hidden}
body.in-arena :is(#gear-destinations,#fly,#jump-note){display:none}
body.in-arena #sword-casts{bottom:calc(18px + env(safe-area-inset-bottom))}
body.in-arena #gear-dock{top:calc(var(--gap) + 90px)}
body.in-arena #walker-controls{bottom:calc(23px + env(safe-area-inset-bottom))}
body.in-arena #side{bottom:104px}
body.in-arena #gear-tools{bottom:calc(46px + env(safe-area-inset-bottom));right:var(--rail)}
body.in-arena #gear-scale{top:calc(50% + 30vmin)}
body.gear-open #arena,body.clean #arena,body.exploring #arena{visibility:hidden}
body.round-menu :is(#walker-controls,#gear,#side,#sword-casts){visibility:hidden}
body.round-menu #arena{z-index:4}
@media(max-width:810px),(max-height:590px){
 #arena-vital{min-width:140px;padding:10px 12px;border-radius:14px}
 #arena-vital>div{font-size:12px;gap:4px}
 #arena-controls{gap:5px}
 #arena-controls button{font-size:12px;padding:9px 12px}
 #arena-sign{font-size:12px;top:22%;padding:8px 11px}
 #sword-casts{gap:5px;bottom:26%}
 #sword-casts button{width:54px;height:55px;font-size:11px;border-radius:19px}
 #sword-casts svg{width:24px;height:24px}
 #sword-casts kbd{display:none}
 #arena-controls #arena-magic{width:54px;height:55px;font-size:11px;border-radius:19px}
 #arena[data-magic] #sword-casts{transform:translateX(calc(-50% - 29.5px))}
 #arena[data-magic] #arena-magic{transform:translateX(calc(-50% + 88.5px))}
 #arena-magic svg{width:24px;height:24px}
 #arena-magic kbd{display:none}
 .rival-tag{font-size:10px;min-width:37px;gap:3px;padding:4px 5px}
}
@media(max-width:760px) and (orientation:portrait){
 body.in-arena #gear-dock{top:calc(var(--gap) + 66px)}
 body.in-arena #sword-casts,body.in-arena #arena-controls #arena-magic{bottom:calc(117px + env(safe-area-inset-bottom))}
 body.in-arena #side #stance-keys{display:flex;position:fixed;top:calc(var(--gap) + 63px);right:var(--gap)}
 body.in-arena #side{bottom:185px}
 body.in-arena #gear-tools{flex-direction:row;bottom:calc(26px + env(safe-area-inset-bottom))}
 body.in-arena #gear-feedback{top:38%}
 body.in-arena:has(#gear-scope:not([hidden])) :is(#sword-casts,#arena-controls #arena-magic){bottom:calc(108px + env(safe-area-inset-bottom))}
}
@media(max-height:495px){body.in-arena #arena-controls #arena-magic{bottom:12px}}
@media(max-height:495px){body.in-arena #gear-dock{top:84px;left:var(--rail)}body.in-arena #side{bottom:88px}body.in-arena #gear-tools{bottom:17px}body.in-arena #sword-casts{bottom:12px}#arena-sign{top:21%}#arena-result{padding:14px 22px}#arena-result h2{font-size:29px}#arena-result p{margin:8px 0 12px}}
@media(max-width:1040px) and (max-height:590px) and (orientation:landscape){#arena-sign{top:max(22%,calc(var(--gap) + 86px))}}
@media(max-width:370px){#arena-vital{min-width:126px;padding:9px 8px}#arena-controls button{padding:8px}#arena-vital svg{display:none}#arena-vital small{font-size:10px}#arena-vital>div{font-size:11px}}
`;
const sword = (x, y, angle) =>
  '<path transform="translate(' +
  x +
  ' ' +
  y +
  ') rotate(' +
  angle +
  ')" d="M0 0V-5m-4 0h8m-6 0v-13l2-6 2 6v13"/>';
const art = [
  [1, '横斩', 'Q', sword(5, 30, 47) + '<path d="M2 19Q11 2 33 10Q17 8 9 19"/>'],
  [2, '七剑', 'E', sword(15, 31, -25) + sword(18, 27, 0) + sword(21, 31, 25)],
  [
    3,
    '天剑',
    'X',
    sword(18, 3, 180) + '<ellipse cx="18" cy="27" rx="14" ry="5"/><path d="m7 18 4 5m18-5-4 5"/>',
  ],
];
const text = (el, s) => {
  if (el.textContent !== s) el.textContent = s;
};
export function duelUi({ camera, restart, choose:selectMatch, leave, pause, cast, castSky, changeView }) {
  const root = document.createElement('div');
  root.id = 'arena';
  root.innerHTML =
    '<style>' +
    css +
    '</style>' +
    '<div id="arena-centre" hidden></div><div id="arena-pain"></div><div id="arena-bearing" hidden></div><div id="arena-pins"></div>' +
    '<section id="arena-vital" hidden><div><svg viewBox="0 0 22 22"><path d="M8 3h6v5h5v6h-5v5H8v-5H3V8h5Z"/></svg>生命 <strong>100</strong><small id="arena-total"> / 100</small><small id="arena-ward" hidden></small></div><progress value="100" max="100" aria-label="我的生命"></progress></section>' +
    '<div id="arena-controls" hidden><div id="arena-camera">' +
    '<button id="arena-skill-picker" type="button" title="选择技能 (O)" aria-haspopup="dialog" aria-keyshortcuts="O">技能 <kbd>O</kbd></button>' +
    '<button id="arena-reverse" title="回身 180°" aria-keyshortcuts="R">回身 <kbd>R</kbd></button>' +
    '<button id="arena-view" title="切换第一人称和第三人称" aria-pressed="false" aria-keyshortcuts="V"><span>第一人称</span> <kbd>V</kbd></button></div>' +
    '<button id="arena-look" title="按 P 切换鼠标锁定，按 Esc 暂停" aria-pressed="false" aria-keyshortcuts="P">锁定鼠标 P</button><button id="arena-pause" title="暂停游戏 (Esc)" aria-keyshortcuts="Escape"></button><button id="arena-leave" aria-label="退出对战" title="退出对战，返回村庄">退出<span>对战</span></button>' +
    '<button id="arena-magic" aria-keyshortcuts="Y" hidden><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="14"/><path d="m18 5 3.6 9.4L31 18l-9.4 3.6L18 31l-3.6-9.4L5 18l9.4-3.6ZM8 8l4 4m12 12 4 4m0-20-4 4M12 24l-4 4"/><circle cx="18" cy="18" r="2.6"/></svg><span></span><kbd>Y</kbd><output hidden></output></button></div>' +
    '<button id="arena-join" hidden>进入真人 CS 演武场</button><span id="arena-sign" hidden></span>' +
    '<div id="sword-casts" hidden>' +
    art
      .map(
        ([id, label, key, icon]) =>
          '<button data-art="' +
          id +
          '" title="' +
          label +
          ' (' +
          key +
          ')" aria-keyshortcuts="' +
          key +
          '"><svg viewBox="0 0 36 36">' +
          icon +
          '</svg>' +
          label +
          '<kbd>' +
          key +
          '</kbd><output hidden></output></button>',
      )
      .join('') +
    '</div>' +
    '<dialog id="arena-result" aria-labelledby="arena-heading" aria-describedby="arena-score"><h2 id="arena-heading"></h2><p id="arena-score"></p>' +
    '<button id="arena-resume">继续游戏</button>' +
    '<button id="arena-select-skill" type="button" aria-haspopup="dialog" aria-keyshortcuts="O">选择技能 <kbd>O</kbd></button>' +
    '<div class="arena-feel"><label for="arena-sensitivity">视角灵敏度</label><output id="arena-rate" for="arena-sensitivity"></output>' +
    '<button type="button" id="arena-default" title="恢复到 60%">恢复默认</button>' +
    '<input type="range" id="arena-sensitivity" min="20" max="120" step="5" value="60"></div>' +
    '<span class="restart-size" id="arena-size"></span><div><button id="arena-options">换地图 · 骑龙 · 调整人数</button></div>' +
    '<div class="actions"><button id="arena-ready">开始</button><button id="arena-exit">退出对战</button></div></dialog>';
  document.querySelector('main').append(root);
  setupSensitivity(root);
  const $ = (id) => root.querySelector('#arena-' + id);
  const centre = $('centre'),
    meter = $('vital'),
    self = meter.querySelector('progress'),
    value = meter.querySelector('strong'),
    controls = $('controls'),
    sign = $('sign'),
    join = $('join'),
    pulse = $('pain'),
    bearing = $('bearing');
  const panel = $('result'),
    pauseBtn = $('pause'),
    skills = root.querySelector('#sword-casts');
  const buttons = [...skills.querySelectorAll('button')],
    pins = $('pins'),
    markers = [];
  let pick = 8,
    clock = 0;
  $('options').onclick=()=>selectMatch();
  for (const e of buttons) e.onclick = () => cast(+e.dataset.art);
  pauseBtn.onclick = () => pause(true);
  const viewButton = $('view'), magic = $('magic'), wardText = $('ward');
  const selectSkill = () => document.dispatchEvent(new CustomEvent('guanshan-select-skill'));
  function touchButton(button, action) {
    // A secondary touch (the other thumb is moving or firing) does not
    // produce the usual click. Keep native activation for mouse and keys.
    let secondary = null;
    button.onpointerdown = e => {
      secondary = e.pointerType === 'touch' && !e.isPrimary ? e.pointerId : null;
    };
    button.onpointerup = e => {
      if (e.pointerId !== secondary) return;
      if (button.contains(document.elementFromPoint(e.clientX, e.clientY))) action();
    };
    button.onclick = e => {
      if (secondary !== null && e.detail) return;
      action();
    };
  }
  touchButton(viewButton, () => changeView('KeyV'));
  touchButton($('reverse'), () => changeView('KeyR'));
  touchButton($('skill-picker'), selectSkill);
  $('select-skill').onclick = selectSkill;
  touchButton(magic, castSky);
  $('ready').onclick = () => restart(pick);
  $('resume').onclick = () => pause(false);
  panel.oncancel = e => e.preventDefault();
  join.onclick = () => selectMatch();
  $('exit').onclick = $('leave').onclick = leave;
  function prompt(state, n, remaining, time, wave) {
    document.body.classList.toggle('round-menu', !!state);
    if (!state) {
      if (panel.open) panel.close();
      return;
    }
    // The pouch hides the HUD. A pause from that menu stops the frame loop
    // before update() can reveal it, so show the dialog's parent now.
    root.hidden = false;
    pick=n;
    const paused = state === 'pause';
    panel.classList.toggle('end', !paused);
    $('heading').textContent = paused ? '游戏已暂停' : '本轮结束';
    $('score').textContent = '第 ' + wave + ' 波　·　累计淘汰 ' + (wave * n - remaining) + ' 人　·　' +
      Math.floor(time/60) + ':' + String(Math.floor(time%60)).padStart(2,'0');
    $('size').textContent = arenaSite.plan.name+' · '+(n+1)+' 人场';
    $('ready').textContent = paused ? '重新开始' : '再来一局';
    $('resume').hidden = !paused;
    $('select-skill').hidden = !paused;
    if (!panel.open) panel.showModal();
    $(paused ? 'resume' : 'ready').focus({preventScroll:true});
  }
  const pt = new T.Vector3();
  let marked;
  function renderPins(list, lockId) {
    let target;
    const entries = [],
      coords = [];
    const w = innerWidth,
      h = innerHeight;
    const crowd = list.length > 16;
    let full = 0;
    const cap = w < 740 ? 4 : 7;
    for (const a of list) {
      if (!a.hp || !a.showLabel) continue;
      pt.copy(a.p);
      pt.y += 1.99 - 0.45 * a.low;
      const d = pt.distanceToSquared(camera.position);
      pt.project(camera);
      if (pt.z < 0 || pt.z > 1 || Math.abs(pt.x) > 0.96 || Math.abs(pt.y) > 0.93) continue;
      const offset = pt.x * pt.x + pt.y * pt.y;
      const important = a.id === lockId || a.hp < 100 || d < 17 * 17 || offset < .027;
      const rank = a.id === lockId ? -1 : !crowd ? d :
        (important ? 0 : 100000) + d + offset * 1150;
      entries.push({ a, x: 0.5 * w * (pt.x + 1), y: 0.5 * h * (1 - pt.y), d: rank, important });
    }
    entries.sort((a, b) => a.d - b.d);
    const used = new Set();
    for (const { a, x, y, important } of entries) {
      const small = crowd && (!important || full >= cap);
      if (y < 52) continue;
      const overlap = coords.some(c => Math.abs(c.x - x) <
        (small && c.small ? 13 : w < 740 ? 46 : 61) &&
        Math.abs(c.y - y) < (small && c.small ? 12 : 32));
      if (overlap) continue;
      const i = a.index,
        tag = markers[i] ?? document.createElement('div');
      if (!markers[i]) {
        markers[i] = tag;
        tag.className = 'rival-tag';
        tag.innerHTML =
          '<span></span><progress value="100" max="100" aria-label="' + a.name + '的生命"></progress>';
        pins.append(tag);
      }
      coords.push({ x, y, small });
      used.add(i);
      if (lockId === a.id) target = tag;
      tag.toggleAttribute('data-far', small);
      if (!small) {
        full++;
        text(tag.firstChild, a.name + (a.hp < 100 ? ' ' + a.hp : ''));
        if (tag.lastChild.value !== a.hp) tag.lastChild.value = a.hp;
      }
      tag.style.transform =
        'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-100%)';
      tag.hidden = false;
    }
    markers.forEach((m, i) => {
      if (!used.has(i)) m.hidden = true;
    });
    if (marked !== target) {
      marked?.removeAttribute('data-target');
      target?.setAttribute('data-target','');
      marked = target;
    }
  }
  function renderMagic(skill, alongside, intermission) {
    if (!skill && magic.hidden && wardText.hidden) return;
    magic.toggleAttribute('hidden', !skill);
    root.toggleAttribute('data-magic', !!skill && alongside);
    root.toggleAttribute('data-spell', !!skill);
    wardText.toggleAttribute('hidden', !skill?.shield);
    if (skill?.shield) {
      text(wardText, '盾 ' + skill.shield);
      const detail = '混元金斗 · 剩余 ' + skill.shieldTime.toFixed(1) + ' 秒';
      if (wardText.title !== detail) wardText.title = detail;
    }
    if (!skill) return;
    const shade = magic.lastElementChild;
    if (magic.dataset.spell !== skill.id) {
      magic.dataset.spell = skill.id;
      magic.style.setProperty('--magic', skill.color);
      magic.querySelector('svg').outerHTML=sigil(skill.id);
      text(magic.querySelector('span'), skill.name);
      magic.setAttribute('aria-label', '施放' + skill.name + ' (Y)');
    }
    const t = skill.cooldown;
    const ward = skill.shield > 0 && skill.id === skill.shieldId;
    const wait = intermission ? '等待下一波对手' : t > 0 ? '还需 ' + t.toFixed(1) + ' 秒' : skill.description;
    const title = skill.name + ' (Y) · ' + wait;
    if (magic.title !== title) magic.title = title;
    magic.toggleAttribute('disabled', t > 0 || intermission > 0);
    magic.toggleAttribute('data-ward', ward);
    shade.toggleAttribute('hidden', t <= 0);
    if (t > 0) {
      text(shade, ward ? '盾 ' + skill.shield + '\n' + skill.shieldTime.toFixed(1) + ' 秒' : t.toFixed(1));
      shade.style.setProperty('--cool', ((t / skill.cooldownMax) * 100).toFixed(1) + '%');
    }
  }
  function update(s) {
    const { active, visible, sword, near, hp, n, remaining, roster, info, flash, angle, cooldown, delay } = s;
    root.hidden = !visible;
    if (!visible) return;
    centre.hidden = !s.sight;
    meter.hidden = controls.hidden = !active;
    join.hidden = active || !near;
    skills.hidden = !sword;
    renderMagic(s.sky, sword, s.intermission);
    sign.hidden = !info;
    if (info) text(sign, info);
    const strength = active ? flash : 0;
    pulse.style.opacity = String(strength);
    bearing.hidden = strength < 0.02;
    if (strength) {
      bearing.style.transform = 'rotate(' + angle + 'rad)';
      bearing.style.opacity = String(Math.min(1, strength * 2));
    }
    if (active) {
      if(viewButton.getAttribute('aria-pressed')!==String(s.firstPerson)){
        viewButton.setAttribute('aria-pressed',String(s.firstPerson));
        text(viewButton.firstElementChild,s.firstPerson?'第三人称':'第一人称');
      }
      if (self.value !== hp) self.value = hp;
      text(value, String(hp));
      meter.dataset.low = String(hp <= 30);
      text(pauseBtn, '第' + s.wave + '波 ' + remaining + '/' + n + ' ⏸');
    }
    renderPins(active ? roster : [], s.lockId);
    if (sword)
      for (const [i, btn] of buttons.entries()) {
        const t = Math.max(cooldown[i], s.freeze || 0),
          shade = btn.lastChild;
        btn.disabled = t > 0;
        shade.hidden = t <= 0;
        const title = art[i][1] + ' (' + art[i][2] + ')';
        if (t > 0) {
          text(shade, t.toFixed(1));
          btn.title = title + ' · 还需 ' + t.toFixed(1) + ' 秒';
          shade.style.setProperty('--cool', ((t / delay[i]) * 100).toFixed(1) + '%');
        } else if (btn.title !== title) btn.title = title;
      }
  }
  root.hidden = true;
  return { prompt, update, renderMagic };
}
