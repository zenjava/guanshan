export function createWalkerPanel(places){
  const panel = document.createElement('div');
  panel.id = 'walker-controls';
  panel.hidden = true;
  panel.innerHTML = `
 <style>
 #walker-controls{position:absolute;left:var(--gap);bottom:max(5vh,32px);display:grid;gap:14px;justify-items:center;pointer-events:auto}
 #walker-places{display:flex;align-items:center;gap:5px;border-radius:23px;padding:0 12px;height:35px;position:relative}
 #walker-places>svg{width:15px;height:15px;flex:none}
 #walker-places>select{cursor:pointer;font:inherit;font-size:13px;appearance:none;-webkit-appearance:none;border:0;outline:none;color:inherit;background:none;padding:0 19px 0 22px;margin:0 -19px 0 -22px;height:100%;width:108px;position:relative;text-align:center;text-align-last:center;pointer-events:auto;z-index:1}
 #walker-places:focus-within,#walker-stick:focus-visible{outline:2px solid #ffe6af;outline-offset:2px}
 #walker-places>select option{color:#241508;background:#fff8e9}
 #walker-stick{display:grid;place-items:center;position:relative;width:106px;height:106px;padding:0;border-radius:50%;touch-action:none;cursor:grab;background:rgba(20,34,35,.37);pointer-events:auto;border:1px solid #fff9;-webkit-tap-highlight-color:transparent}
 #walker-stick:active{cursor:grabbing}
 #walker-stick svg{position:absolute;inset:5%;width:90%;height:90%;stroke-width:1.8;opacity:.85}
 #walker-stick span{position:absolute;left:31%;top:31%;width:38%;height:38%;border:1px solid #fffe;border-radius:50%;background:#fff6dfdc;box-shadow:0 2px 8px #0004;pointer-events:none}
 #walker-stick[data-running=true] span{background:#f6ce84}
 #walker-jump{position:absolute;bottom:61px;left:calc(100% + 9px);width:51px;height:51px;padding:4px 0;gap:1px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.05;font-size:11px;letter-spacing:.06em;touch-action:manipulation}
 #walker-jump svg{width:20px;height:20px}
 #walker-jump:active{transform:scale(.94);color:#f6ce84}
 @media(max-width:760px),(max-height:515px){#walker-jump{width:45px;height:45px;left:calc(100% + 1px);bottom:0}}
 #walker-portrait{height:35px;border-radius:23px;padding:0 15px;gap:7px;font-size:13px;letter-spacing:.06em;justify-self:stretch;justify-content:center}
 #walker-portrait svg{width:16px;height:16px}
 #walker-portrait[aria-pressed=true]{background:#fff9e9;color:#4e2d1b}
 @media(max-width:760px),(max-height:515px){#walker-portrait{height:30px;padding:0 8px;font-size:12px}}
 @media(max-width:1050px),(max-height:700px){#walker-controls{bottom:max(137px,env(safe-area-inset-bottom));gap:10px}}
 @media(max-width:760px){#walker-controls{left:16px}#walker-stick{width:94px;height:94px}#walker-places{height:32px;padding:0 8px}#walker-places select{font-size:12px;width:99px}}
 @media(max-height:515px){#walker-controls{bottom:73px;gap:7px;left:max(12px,env(safe-area-inset-left))}#walker-stick{width:76px;height:76px}#walker-places{height:29px}}
 </style>
 <button type="button" id="walker-jump" class="glass" title="跳跃 (K)" aria-keyshortcuts="K">
 <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 10 6-6 6 6M12 4v13M5 20h14"/></svg><span>跳跃</span>
 </button>
 <button type="button" id="walker-portrait" class="glass" aria-pressed="false" title="近看人物 · 拖动环视 · 移动返回">
 <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2M4 7V3h4m8 0h4v4"/></svg>
 <span>近看人物</span>
 </button>
 <label id="walker-places" class="glass">
 <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/></svg>
 <select id="walker-place" aria-label="切换行走起点" title="切换行走起点"><option value="custom" hidden disabled>地图落点</option>${Object.entries(
   places,
 )
   .map(([key, [name]]) => '<option value="' + key + '">' + name + '</option>')
   .join('')}</select>
 <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></label>
 <button id="walker-stick" class="glass" type="button" aria-label="拖动摇杆行走，推到边缘快跑" title="拖动行走 · 推到边缘快跑">
 <svg viewBox="0 0 100 100" aria-hidden="true"><path d="m44 10 6-6 6 6M44 90l6 6 6-6M10 44l-6 6 6 6m80-12 6 6-6 6"/></svg><span></span>
 </button>`;
  document.querySelector('main').append(panel);
  const stick = panel.querySelector('#walker-stick'),
    knob = stick.querySelector('span'),
    jumpButton = panel.querySelector('#walker-jump'),
    portrait = panel.querySelector('#walker-portrait'),
    selector = panel.querySelector('select');
  return {panel,stick,knob,jumpButton,portrait,selector};
}
