import { formKey } from './form-keys.js';
import { erlangSpear, goldenStaff } from '../domain/forms.js';

const svg = (paths, view = '0 0 24 24') =>
  '<svg viewBox="' + view + '" aria-hidden="true">' + paths + '</svg>';
const pack = svg(
  '<path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M7 6h10a3 3 0 0 1 3 3v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a3 3 0 0 1 3-3ZM4 13l4 1h8l4-1M8 12v4m8-4v4M9 10h6"/>',
);
const ring = svg(
  '<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/>',
);
const claw = svg(
  '<path d="M8 13q4-6 8 0l3 4c2 4-3 5-5 4q-2-1-4 0c-2 1-7 0-5-4ZM7 7c-1-5 4-6 4-1s-3 6-4 1Zm10 0c1-5-4-6-4-1s3 6 4 1ZM2 11c-1-4 3-5 3-1s-2 5-3 1Zm20 0c1-4-3-5-3-1s2 5 3 1Z"/>',
);
const track = svg(
  '<path d="m11 18 5-9 7 11h-9m0 0H2l7-13 4 7m2-2 2 2 1-2M6 11l2 2 2-2"/><circle cx="17" cy="4.5" r="2.2"/>',
);
const use = svg('<path d="M18 5a9 9 0 1 1-5-2M15 6l6-4-4 7m-6 4 5-5"/><circle cx="10" cy="14" r="3"/>');
const close = svg('<path d="m6 6 12 12M6 18 18 6"/>');
const reload = svg('<path d="M4 11a8 8 0 0 1 13.7-5.7L21 9m0-6v6h-6m5 4a8 8 0 0 1-13.7 5.7L3 15m6 0H3v6"/>');
const marks = {
  sword:'<path d="m15 33 16-9 50-15-12 7-36 12-16 8ZM26 18l11 16M21 28l4 6m-12 2 3-1m1-2-10 2-2 4"/>',
  knife:
    '<path d="m8 24 20-4 8 1 4-3 43-6q-8 12-23 14l-21 2-4-2-6-1-19 5-4-2Z"/><path d="M31 21 33 16l3 13m4-5 17-1q14-1 23-9M14 24l1 4m4-5 1 4m4-5 1 4"/>',
  bow: '<path d="M15 37Q5 15 16 6q9 0 30 9Q67 5 76 6q11 9 2 31M16 6l30 30L76 6M11 27Q7 0 31 12l10 5h10l12-5Q86 0 82 27M46 1v39m-4-34 4-5 4 5m-8 27 4-4 4 4" transform="rotate(-17 46 19) translate(0 1) scale(1 .95)"/>',
  rifle:
    '<path d="m5 28 20-7 2-3h24l2-2h10l2 4h20l4-2v6H65l-2 2H49l2 8-7 1-2-9h-7l-3 6h-5l1-7L7 34Zm31-10v-4h6v4m-1 9q-2 4-6 0m13-6h13m13-1v-3h2v3M24 23l-14 6"/>',
  sniper:
    '<path d="M3 24h12l6-3h38l2 1h29v3H60l-4 2H42v5h-7v-5h-8l-4 6h-4l1-7L5 34H3Zm26-3v-5m12 5v-5m-20-5h6l2 2h12l4-3h7v8h-6l-5-2H29l-2 1h-6Zm14 1V9h3v3M6 24v-4h9l3 3m29 1h8m29-2v3"/>',
};
const icon = (k) => svg(marks[k], '0 0 94 42');
export { icon as gearIcon };
const ticklines = Array.from({ length: 17 }, (_, i) => {
  const p = i * 9,
    k = i % 4 === 0 ? 4.8 : 2.1;
  return [1, -1]
    .map((s) => '<path d="M' + p * s + ' ' + -k + 'v' + k * 2 + 'M' + -k + ' ' + p * s + 'h' + k * 2 + '"/>')
    .join('');
}).join('');
const style = `
#gear{position:fixed;inset:0;pointer-events:none;--linen:#ffefd2;--shell:#142520ed;--warm:#efd29d;--rail:var(--gap);font-variant-numeric:tabular-nums}
#gear *{box-sizing:border-box}
#gear button{touch-action:manipulation}
#gear kbd{font:11px system-ui;box-shadow:inset 0 0 0 1px #fff6;border-radius:5px;padding:1px 5px;opacity:.83}
#gear-dock{display:grid;justify-items:start;position:absolute;left:var(--rail);top:clamp(200px,40vh,calc(100vh - 421px));gap:6px}
#gear-toggle{height:44px;gap:9px;padding:0 13px;border-radius:24px;font-size:14px;letter-spacing:.08em;background:#1b302bd1}
#gear-toggle:hover,#gear-toggle[aria-expanded=true]{background:#354b41}
#gear-toggle .pack{display:grid;place-items:center}
#gear-toggle[data-kind]:not([data-kind=none]) .pack svg{width:39px;height:26px;stroke-width:2.65}
#gear-toggle small{color:var(--linen);font-size:12px;letter-spacing:0}
#gear-help{background:#10251fba;text-shadow:0 1px 3px #0005;padding:6px 10px;border-radius:21px;font-size:11px;letter-spacing:.04em}
#gear-pouch{z-index:17;pointer-events:auto;position:absolute;left:var(--rail);top:50%;transform:translateY(-50%);width:min(334px,calc(100vw - 2 * var(--rail)));padding:18px 18px 17px;border-radius:24px;background:radial-gradient(ellipse at 76% 0%,#64745b61,transparent 58%),var(--shell);display:grid;gap:13px;box-shadow:0 12px 50px #0411074d,inset 0 0 0 3px #10241824;max-height:calc(100vh - 34px);overflow:auto;overscroll-behavior:contain;touch-action:pan-y}
#gear-pouch .gear-head{display:flex;align-items:center;gap:8px}
#gear-title{font:30px/1 brush,serif;letter-spacing:.04em;white-space:nowrap}
#gear-total{margin-left:auto;font-size:12px;display:flex;align-items:center;gap:5px;color:var(--warm);letter-spacing:.05em}
#gear-total svg{width:16px;height:16px}
#gear-total strong{font-weight:500;font-size:15px}
#gear-exit{width:31px;height:31px;border-radius:50%;background:#fff1}
#gear-exit svg{width:18px;height:18px}
#gear-items{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#gear-items button{position:relative;flex-direction:column;border-radius:14px;border:1px solid #d0d8b33d;gap:2px;background:linear-gradient(134deg,#fbffea13,#fbffea03);height:100px;text-align:left}
#gear-items button:focus-visible{outline-color:#fff0c0}
#gear-items button:hover{background-color:#ffecce12}
#gear-items button[aria-pressed=true]{border-color:#fff3cf;background-color:var(--linen);color:#3b3226}
#gear-items button[aria-pressed=true] kbd{box-shadow:inset 0 0 0 1px #4a321e69;color:#5b4129}
#gear-items kbd{position:absolute;left:8px;top:8px}
#gear-items .gear-check{position:absolute;right:9px;top:9px;width:15px;height:15px;stroke-width:2.4;display:none;color:#aa4420}
#gear-items [aria-pressed=true] .gear-check{display:block}
#gear-items .figure{width:100%;height:51px;display:grid;place-items:end center}
#gear-items .figure svg{color:var(--warm);width:74%;height:42px;stroke-width:1.47;filter:drop-shadow(0 1px 2px #0013)}
#gear-items button[data-gear=bow] .figure svg{height:50px;width:65%;transform:rotate(-15deg);overflow:visible}
#gear-items button[aria-pressed=true] .figure svg{color:#80532b;filter:none}
#gear-items .caption{width:100%;padding:0 13px;display:flex;align-items:baseline;justify-content:space-between}
#gear-items .caption b{font-size:15px;font-weight:500;letter-spacing:.07em}
#gear-items .caption small{font-size:12px;opacity:.8}
#gear-actions{display:flex;justify-content:space-between;align-items:center;gap:10px}
#gear-actions button{justify-content:center;gap:6px;flex:1;font-size:13px;letter-spacing:.07em;border:1px solid #ffefd442;border-radius:19px;height:37px}
#gear-actions svg{width:17px;height:17px}
#gear-actions button[disabled]{opacity:.56;cursor:default}
#gear-hunt{height:45px;gap:9px;color:#3e2d1b;background:var(--linen);border-radius:23px;letter-spacing:.1em;font-size:15px}
#gear-hunt:hover{background:#ffdfaa}
#gear-pouch .gear-hint{font-size:12px;line-height:1.6;text-align:center;margin:-2px 0;color:#e4e7db;letter-spacing:.06em}
#gear-pouch .touch-tip{display:none}
#gear-tools{position:absolute;display:flex;align-items:center;gap:10px;right:calc(var(--rail) + 70px);bottom:133px}
#gear-tools button{flex-direction:column;height:53px;width:53px;gap:3px;font-size:11px;line-height:1.1;border-radius:50%;background:#0b2722a8}
#gear-tools #gear-fire{width:61px;height:61px;background:#53321fd9;border:1px solid #ffedceba;touch-action:none;user-select:none;-webkit-touch-callout:none}
#gear-tools #gear-fire:active{background:#a64721}
#gear-tools #gear-aim[aria-pressed=true]{background:var(--linen);color:#3e2d1b}
#gear-tools #gear-fire[data-wait=true]{border-color:#ffe49f6e}
#gear-focus,#gear-scope{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);pointer-events:none}
#gear-focus{display:grid;place-items:center;width:1px;height:1px}
#gear-cross,#gear-impact,#gear-scope>svg{position:absolute}
#gear-cross{color:#fff;width:38px;height:38px;filter:drop-shadow(0 0 1px #151617) drop-shadow(0 0 1px #151617);stroke-width:1.8px}
#gear-cross circle{stroke:none;fill:#fff8d6}
#gear-scope{border-radius:50%;width:81vmin;height:81vmin;box-shadow:0 0 0 4px #141b19,0 0 0 7px #272b29,0 0 0 8px #101510,0 0 1px 150vmax #06100fd9,inset 0 0 35px 10px #06100fc2}
#gear-scale{position:absolute;top:calc(50% + 31vmin);left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:1px;padding:2px;background:#11221ee3;box-shadow:0 0 0 1px #ffefd23f;border-radius:22px;color:#fff2cc;pointer-events:auto}
#gear-scale button{width:34px;height:32px;border-radius:50%;font-size:19px;background:transparent}
#gear-scale button:active,#gear-scale button:hover{background:#fff2}
#gear-scale output{display:block;width:50px;text-align:center;font-size:13px;letter-spacing:.04em}
body:has(#gear-scope:not([hidden])) canvas{cursor:grab}
body:has(#gear-scope:not([hidden])) canvas.scope-drag{cursor:grabbing}
#gear-scope svg{inset:0;width:100%;height:100%;color:#18211ef5;stroke-width:.6;filter:drop-shadow(0 0 1px #e5e8e27a)}
#gear-scope circle{fill:#ff6543;stroke:#650701;stroke-width:.6}
#gear-impact{width:45px;height:45px;stroke-width:2.4;color:#ffe0a0;filter:drop-shadow(0 0 3px #1e1508)}
#gear-feedback{position:absolute;transform:translate(-50%,-50%);top:calc(50% + 68px);left:50%;max-width:78%;white-space:nowrap;color:var(--linen);background:#14231fda;padding:7px 15px;letter-spacing:.08em;border-radius:20px;line-height:1.2;font-size:13px}
body.gear-in-sight canvas{cursor:none}
body.gear-in-sight :is(.brand,#tour-ui,#pins,#zoom,#home,#jump-open,#heading-lock,#walker-portrait,#walker-places,#fly,#walker-jump,#lower,.tools){visibility:hidden}
body.gear-in-sight #walker-controls{opacity:.85;z-index:1}
body.gear-in-sight #side{z-index:1}
body.gear-in-sight #stance-keys{opacity:.84}
body.gear-in-sight #gear-help{background:#122720b8}
body.gear-in-sight #gear-toggle{border-color:#ffefd45e}
body.gear-open :is(#gear-dock,#gear-tools,#walker-controls,#tour-ui){visibility:hidden}
body.gear-open #gear-pouch{animation:gear-unfold .16s ease-out}
@keyframes gear-unfold{from{opacity:.15;transform:translateY(calc(-50% + 7px))}}
@media(max-width:1050px),(max-height:700px){
 #gear-tools{right:calc(var(--rail) + 58px);bottom:142px}
 #gear-dock{top:clamp(190px,36vh,calc(100vh - 436px))}
}
@media(max-width:760px){
 #gear{--rail:max(16px,env(safe-area-inset-left))}
 #gear-toggle{font-size:13px;gap:7px;height:39px;padding:0 11px}
 #gear-dock{top:clamp(159px,31vh,calc(100vh - 375px))}
 #gear-toggle kbd,#gear-tools kbd,#gear-help,#gear-pouch .desktop-tip{display:none}
 #gear-pouch .touch-tip{display:inline}
 body.gear-open :is(#side,#stance-keys){visibility:hidden}
 #gear-tools{gap:7px;flex-direction:column;right:calc(var(--rail) + 50px);bottom:137px}
 #gear-tools button{width:45px;height:45px;font-size:11px}
 #gear-tools #gear-fire{width:50px;height:50px}
 #gear-tools button svg{width:18px;height:18px}
 #gear-pouch{gap:10px;padding:15px 14px;left:50%;translate:-50% 0}
 #gear-items button{height:91px}
 #gear-items .caption{padding:0 9px}
 #gear-total{letter-spacing:0}
 #gear-title{font-size:27px}
 #gear-scope{width:89vmin;height:89vmin}
}
@media(pointer:coarse){
 #gear-pouch .desktop-tip,#gear-help,#gear-toggle kbd{display:none}
 #gear-pouch .touch-tip{display:inline}
}
@media(max-height:620px) and (min-height:516px){
 #gear-dock{top:155px}
 #gear-help{display:none}
}
@media(max-height:515px){
 #gear{--rail:max(12px,env(safe-area-inset-left))}
 #gear-dock{top:69px;left:min(32vw,200px)}
 #gear-toggle{height:35px;padding:0 9px;font-size:12px}
 #gear-tools{bottom:max(74px,env(safe-area-inset-bottom));right:calc(var(--rail) + 63px);flex-direction:row}
 #gear-tools button{height:44px;width:44px}
 #gear-tools #gear-fire{height:49px;width:49px}
 #gear-help{display:none}
 body.gear-open :is(#lower,#side,#stance-keys){visibility:hidden}
 #gear-pouch{gap:7px;padding:12px;left:50%;translate:-50% 0}
 #gear-items button{height:73px}
 #gear-items .figure{height:39px}
 #gear-items .figure svg,#gear-items button[data-gear=bow] .figure svg{height:32px}
 #gear-title{font-size:24px}
 #gear-hunt{height:38px}
 #gear-actions button{height:33px}
}
@media(max-width:760px) and (orientation:portrait){
 /* The arena reserves its top row for health and match controls. */
 body.gear-in-sight:not(.in-arena) #gear-dock{top:max(21px,env(safe-area-inset-top))}
 body.gear-in-sight:not(.in-arena) #side #stance-keys{display:flex;position:fixed;top:max(21px,env(safe-area-inset-top));right:max(16px,env(safe-area-inset-right))}
 body.gear-in-sight #stance-keys button{width:38px;height:32px}
 body.gear-in-sight #walker-controls{bottom:max(24px,env(safe-area-inset-bottom))}
 body.gear-in-sight #gear-tools{right:max(16px,env(safe-area-inset-right));bottom:max(28px,env(safe-area-inset-bottom));flex-direction:row;gap:14px}
 body.gear-in-sight #gear-tools button{width:51px;height:51px}
 body.gear-in-sight #gear-tools #gear-fire{width:58px;height:58px}
}
@media(max-width:560px) and (max-height:725px){body:not(.gear-in-sight) #gear-feedback{top:calc(50% - 62px)}}
#gear-destinations{display:flex;gap:7px}
#gear-destinations button{height:42px;flex:1;gap:6px;font-size:14px;border-radius:24px;color:#3c2a18;background:var(--linen);letter-spacing:.04em}
#gear-destinations button{gap:4px;letter-spacing:0;flex:1 0 auto;font-size:13px}
#gear-destinations svg{width:17px;height:17px}
#gear-destinations #gear-birds{background:#d6e4d1;color:#243c2d}
@media(max-width:365px){#gear-destinations button{font-size:12px;gap:3px}}
#gear-scale #scope-rate{font-size:12px;width:45px;margin-left:4px;background:#fffff210;color:#f9e5ba}
#gear-scale #scope-rate[aria-pressed=true]{background:#fff0c9;color:#352d1f}
@media(max-height:527px),(max-width:500px){#gear-scale{top:calc(50% + 25vmin)}body.in-arena #gear-scale{top:calc(50% + 25vmin)}}
#gear-destinations #gear-arena{color:#ffedcd;background:#824127}
#gear-destinations #gear-arena:hover{background:#a14e2b}
@media(max-height:640px){#gear-pouch{gap:8px}#gear-items button{height:77px}#gear-items .figure{height:40px}}
#gear-fire[data-form]{width:auto;min-width:62px;border-radius:30px;padding:0 10px;white-space:nowrap}
#gear-tools[data-pair] #gear-basic,#gear-tools[data-pair] #gear-fire{width:auto;min-width:72px;height:55px;padding:0 12px;gap:4px;border-radius:19px;white-space:nowrap;line-height:1.2}
#gear-tools[data-pair] #gear-basic{background:#103a35ed;color:#d8f8e8;border:1px solid #9bdab99c}
#gear-tools[data-pair] #gear-fire{background:#5b351fed;color:#ffe6b5}
#gear-tools[data-pair] button span{font-size:13px}
#gear-tools[data-pair] small{font-size:11px;opacity:.84}
#gear-tools[data-pair] kbd{margin-inline-start:4px}
#gear-tools[data-pair] #gear-fire>svg{display:none}
#gear-tools[data-pair] button[data-wait=true]{filter:saturate(.46);opacity:.74}
#gear-tools[data-pair] button:active{filter:brightness(1.35)}
@media(max-width:760px){
 #gear-tools[data-pair] #gear-basic,#gear-tools[data-pair] #gear-fire{min-width:57px;height:48px;padding:0 7px;border-radius:16px}
 #gear-tools[data-pair] button span{font-size:11px}
 body.gear-in-sight #gear-tools[data-pair],body.in-arena #gear-tools[data-pair]{gap:5px}
}
#gear-tools #gear-ultimate{width:auto;min-width:62px;padding:0 10px;border-radius:28px;white-space:nowrap;color:#ffe6aa}
#gear-tools #gear-ultimate[data-wait=true]{color:#d9d5c8}
#gear-tools #gear-ultimate[data-active=true]{border-color:#9ceaff;color:#d8f7ff}
@media(pointer:coarse){#gear-fire kbd{display:none}}
#gear-charge{position:absolute;right:0;bottom:100%;margin:0 0 5px;width:88px;height:7px;accent-color:#ffd477}
@media(prefers-reduced-motion:reduce){body.gear-open #gear-pouch{animation:none}}
`;

export const arsenal = {
  knife: { slot: 1, name: '山刀', action: '挥刀', delay: 0.48 },
  bow: { slot: 2, name: '弓箭', action: '放箭', delay: 0.66, capacity: 14, unit: '支' },
  rifle: { slot: 3, name: '步枪', action: '开火', delay: 0.225, capacity: 24, unit: '发' },
  sniper: { slot: 4, name: '狙击枪', action: '开火', delay: 0.98, capacity: 6, unit: '发' },
  sword:{slot:5,name:'仙剑',action:'横斩',delay:.55},
};
const modal = 'dialog[open],#light:not([hidden]),#jump-map:not([hidden]),#climate:not([hidden]),main[inert]';
export function makeHud() {
  const root = document.createElement('section');
  root.id = 'gear';
  root.hidden = true;
  root.setAttribute('aria-label', '随身装备');
  const rows = Object.entries(arsenal)
    .map(
      ([k, x]) =>
        '<button data-gear="' +
        k +
        '" aria-pressed="false" aria-keyshortcuts="' +
        x.slot +
        '" title="选择' +
        x.name +
        ' (' +
        x.slot +
        ')">' +
        '<kbd>' +
        x.slot +
        '</kbd><svg class="gear-check" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 5 5L20 6"/></svg>' +
        '<span class="figure">' +
        icon(k) +
        '</span><span class="caption"><b>' +
        x.name +
        '</b><small></small></span></button>',
    )
    .join('');
  root.innerHTML = `
  <style>${style}</style>
  <div id="gear-scope" hidden><svg aria-hidden="true" viewBox="-200 -200 400 400">
    <path d="M-196 0H-3M3 0h193M0-196V-3M0 3v193"/>
    <path stroke-width="3" d="M-196 0h64M132 0h64M0 132v64"/>
    <g stroke-width=".58">${ticklines}</g><circle r="1.45"/>
  </svg></div>
  <div id="gear-scale" aria-label="狙击镜倍率" hidden><button aria-label="缩小倍率" title="缩小倍率">−</button><output>5.0×</output><button aria-label="放大倍率" title="放大倍率">+</button><button id="scope-rate" title="降低镜头移动速度，可按住 Shift" aria-pressed="false">微调</button></div>
  <div id="gear-focus" aria-hidden="true">
    <svg id="gear-cross" viewBox="-20 -20 40 40" hidden>
      <path d="M-15 0h8M7 0h8M0-15v8M0 7v8"/><circle r="1.85"/>
    </svg>
    <svg id="gear-impact" hidden viewBox="-20 -20 40 40"><path d="m-16-16 8 8M8 8l8 8m-32 0 8-8M8-8l8-8"/></svg>
  </div>
  <div id="gear-feedback" hidden role="status" aria-live="polite"></div>
  <div id="gear-dock">
    <button type="button" id="gear-toggle" class="glass" aria-controls="gear-pouch" aria-expanded="false" aria-label="选择装备" title="随身装备 (G)" aria-keyshortcuts="G">
      <span class="pack">${pack}</span><span class="gear-label">装备</span><small hidden></small><kbd>G</kbd>
    </button>
    <div id="gear-help" hidden>右键瞄准 · 左键使用</div>
  </div>
  <div id="gear-tools" hidden>
    <button type="button" class="glass" id="gear-aim" title="切换瞄准 · 也可按住右键" aria-pressed="false">${ring}<span>瞄准</span></button>
    <button type="button" class="glass" id="gear-basic" hidden><small>普攻<kbd></kbd></small><span></span></button>
    <button type="button" class="glass" id="gear-fire" aria-keyshortcuts="[" title="使用当前装备 · 左键或 [">${use}<small hidden>技能<kbd></kbd></small><span>使用</span><kbd aria-hidden="true">[</kbd></button>
    <button type="button" class="glass" id="gear-ultimate" hidden aria-keyshortcuts="N"><span></span><kbd>N</kbd></button>
    <progress id="gear-charge" max="1" value="0" hidden aria-label="金箍棒蓄力"></progress>
  </div>
  <section id="gear-pouch" class="glass" aria-labelledby="gear-title" hidden>
    <div class="gear-head">
      <strong id="gear-title">随身装备</strong>
      <span id="gear-total">${claw}猎获 <strong>0</strong></span>
      <button id="gear-exit" title="关闭 (Esc)" aria-label="关闭装备面板">${close}</button>
    </div>
    <div id="gear-items">${rows}
      <button type="button" id="gear-traditional" aria-pressed="false" aria-label="十八般兵器" title="打开兵器谱，查看和装备十八般兵器">
        <span class="figure"><svg viewBox="0 0 94 42" aria-hidden="true"><path d="m19 36 43-26 16-4-11 11-45 22ZM35 19l10 16m8-19 3 5m-25 10 4 5M16 37l-4 4m5-14-7 2m3-9 3 4m9-12 49 26m-6-7 5-7M18 5l15 2-3 10-13 4-7-14 8-2ZM26 6l-3 5 3 7M64 22l8 5 3-3m-7 11 9 2"/></svg></span>
        <span class="caption"><b>十八般兵器</b><small>›</small></span>
      </button></div>
    <div id="gear-actions">
      <button id="gear-stow" aria-keyshortcuts="0" title="收起装备 (0)">收起装备 <kbd>0</kbd></button>
      <button id="gear-stock" aria-keyshortcuts="T">${reload}<span>补给</span><kbd>T</kbd></button>
    </div>
    <p class="gear-hint"><span class="desktop-tip">右键瞄准 · 左键使用 · 0 收起</span><span class="touch-tip">点按瞄准，再拖动画面调整方向</span></p>
    <div id="gear-destinations"><button id="gear-hunt" title="前往 40 亩猎场，按 J 切换动物栖息地。未选装备时自动带上弓箭">${track}林间猎场</button><button id="gear-birds" title="前往飞鸟停栖点，自动开镜"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6q6 1 10 6 5-3 9-1l-4 2Q16 18 9 16l-6 4 3-5-5-3 6 .4Q4 10 3 6Z"/></svg>飞鸟</button><button id="gear-arena" title="前往山地真人 CS 演武场">${ring}真人 CS</button></div>
  </section>`;
  document.querySelector('main').append(root);
  const $ = (s) => root.querySelector(s);
  const ui = {
    root,
    pouch: $('#gear-pouch'),
    toggle: $('#gear-toggle'),
    close: $('#gear-exit'),
    cards: [...root.querySelectorAll('[data-gear]')],
    stow: $('#gear-stow'),
    refill: $('#gear-stock'),
    hunt: $('#gear-hunt'),
    basic: $('#gear-basic'),
    fire: $('#gear-fire'),
    ultimate: $('#gear-ultimate'),
    aim: $('#gear-aim'),
    traditional: $('#gear-traditional'),
    birds: $('#gear-birds'),
    arena: $('#gear-arena'),
    show(on){root.hidden=!on},
    message(text){
      if(text!=null)ui.feedback.textContent=text;
      ui.feedback.hidden=text==null;
    },
    showHit(on){ui.impact.toggleAttribute('hidden',!on)},
    wait(on){
      if(ui.fire.dataset.wait!==String(on)){
        ui.fire.dataset.wait=ui.basic.dataset.wait=String(on);
      }
    },
    focusCard(kind,canvas){
      if(!ownsFocus(canvas))return;
      const card=ui.cards.find(c=>c.dataset.gear===kind)||ui.cards[0];
      card.focus({preventScroll:true});
    },
    feedback: $('#gear-feedback'),
    impact: $('#gear-impact'),
  };
  const chargeMeter = $('#gear-charge');
  const ultimateKey = ui.ultimate.querySelector('kbd');
  const ultimateName = ui.ultimate.querySelector('span');
  function staffCharge(charge) {
    chargeMeter.hidden = !charge;
    chargeMeter.value = charge;
  }
  function ultimateStatus(name, cooldown, remaining = 0) {
    ui.ultimate.hidden = cooldown === null;
    const waiting = String(cooldown > 0 && !remaining);
    const active = String(remaining > 0);
    if (ui.ultimate.dataset.wait !== waiting) ui.ultimate.dataset.wait = waiting;
    if (ui.ultimate.dataset.active !== active) ui.ultimate.dataset.active = active;
    if (ultimateName.textContent !== name) {
      ultimateName.textContent = name;
      ui.ultimate.title = name ? '发动' + name + '（N）' : '';
    }
    const label = remaining > 0 ? '生效 '+Math.ceil(remaining)+'s' : cooldown > 0 ? Math.ceil(cooldown)+'s' : 'N';
    if (ultimateKey.textContent !== label) ultimateKey.textContent = label;
  }
  function display(kind, ammo, score, form = null, infiniteAmmo = false) {
    const x = form || arsenal[kind],
      label = x?.name ?? '装备';
    const entry = ui.traditional;
    entry.setAttribute('aria-pressed',String(!!form));
    $('#gear-tools').toggleAttribute('data-pair',!!form?.basic);
    ui.basic.hidden=$('#gear-fire small').hidden=!form?.basic;
    $('#gear-fire > kbd').hidden=!!form?.basic;
    const key = form?.basic && formKey('basic'), skill = form?.basic && formKey('weapon');
    if (ui.toggle.dataset.kind !== kind || ui.toggle.dataset.form !== (form?.id || '') ||
        (form?.basic && (ui.basic.getAttribute('aria-keyshortcuts') !== key || ui.fire.getAttribute('aria-keyshortcuts') !== skill+' ['))) {
      ui.toggle.dataset.form = form?.id || '';
      ui.fire.toggleAttribute('data-form', !!form);
      ui.toggle.dataset.kind = kind;
      $('#gear-toggle .pack').innerHTML = form ? entry.querySelector('.figure').innerHTML : x ? icon(kind) : pack;
      $('#gear-toggle .gear-label').textContent = label;
      $('#gear-fire span').textContent = form === goldenStaff ? '普攻' : x?.action || '使用';
      ui.fire.title = form === goldenStaff ? '左键或 [ 接续五段普攻 · 长按左键蓄力' :
        kind === 'rifle' ? '[ 单发 · 按住左键连发' : '使用当前装备 · 左键或 [';
      if (form?.basic) {
        $('#gear-basic span').textContent=form.basic.action;
        $('#gear-basic kbd').textContent=key;
        $('#gear-fire small kbd').textContent=skill;
        ui.basic.title='普攻 · '+form.basic.action+'（'+key+'）';
        ui.fire.title='技能 · '+form.action+'（'+skill+'、左键或 [）';
        ui.basic.setAttribute('aria-keyshortcuts',key);
        ui.fire.setAttribute('aria-keyshortcuts',skill+' [');
      } else ui.fire.setAttribute('aria-keyshortcuts','[');
      staffCharge(0);
      ultimateStatus('', null);
    }
    $('#gear-tools').hidden = !x || kind==='sword';
    const rest = $('#gear-toggle small');
    rest.hidden = !x?.capacity;
    rest.textContent = x?.capacity ? (infiniteAmmo ? '∞' : ammo[kind] + ' / ' + x.capacity) : '';
    ui.toggle.setAttribute('aria-label', (x ? x.name + ' ' + rest.textContent + '，' : '') + '选择装备');
    $('#gear-total strong').textContent = String(score);
    for (const el of ui.cards) {
      const k = el.dataset.gear,
        a = arsenal[k];
      el.setAttribute('aria-pressed', String(kind === k && !form));
      el.querySelector('small').textContent = a.capacity ? (infiniteAmmo ? '∞' : ammo[k]) + ' ' + a.unit : k==='sword'?'剑法三式':'近身';
    }
    ui.stow.disabled = !x;
    ui.stow.title = !x ? '当前未装备' : '收起装备 (0)';
    const full = ui.cards.every((el) => {
      const k = el.dataset.gear;
      return !arsenal[k].capacity || ammo[k] >= arsenal[k].capacity;
    });
    ui.refill.disabled = infiniteAmmo || full;
    ui.refill.title = infiniteAmmo ? '箭矢和弹药无限' : full ? '箭矢和弹药已满' : '补满箭矢和弹药 (T)';
    $('#gear-stock span').textContent = infiniteAmmo ? '无限' : full ? '已满' : '补给';
    const help = $('#gear-help');
    help.hidden = !x || !!form?.basic;
    if (x) help.textContent = form === goldenStaff ? '[ 五段普攻 · 长按左键蓄力' :
      form === erlangSpear ? '[ 四段突刺 · 步战大招 N' :
      form ? '[ '+form.action+' · G 换装' :
      kind==='sword'?'横斩 Q · 七剑 E · 天剑 X':x.capacity && !ammo[kind] ? '按 T 补给' :
      kind==='sniper'?($('#gear-scope').hidden?'右键开镜 · [ 开火':'滚轮变倍 · [ 开火'):
      kind==='rifle'?'[ 单发 · 按住左键连发':'右键瞄准 · [ ' + x.action;
  }
  function reticle(active, scoped) {
    document.body.classList.toggle('gear-in-sight', active);
    if(ui.toggle.dataset.kind==='sniper')$('#gear-help').textContent=active?'拖动瞄准 · 滚轮变倍 · 单击开火':'右键开镜 · 拖动瞄准';
    ui.aim.setAttribute('aria-pressed', String(active));
    $('#gear-aim span').textContent = active ? '收镜' : '瞄准';
    $('#gear-scope').hidden = $('#gear-scale').hidden = !active || !scoped;
    $('#gear-cross').toggleAttribute('hidden', !active || scoped);
  }
  function panel(on) {
    document.body.classList.toggle('gear-open', on);
    ui.toggle.setAttribute('aria-expanded', String(on));
    ui.pouch.hidden = !on;
  }
  const zoomOutput=$('#gear-scale output');
  function scale(fov){
    const text=(Math.tan(Math.PI*62/360)/Math.tan(Math.PI*fov/360)).toFixed(1)+'×';
    if(text!==zoomOutput.textContent)zoomOutput.textContent=text;
  }
  const suppressed=()=>document.hidden||document.body.classList.contains('clean');
  const ownsFocus=canvas=>ui.pouch.matches(':focus-within')||document.activeElement===canvas;
  const modalOpen=()=>!!document.querySelector(modal);
  return Object.assign(ui, {suppressed,ownsFocus,modalOpen,display,reticle,panel,scale,
    staffCharge,ultimateStatus,zoomBtns:[...root.querySelectorAll('#gear-scale button:not(#scope-rate)')]});
}
