import {CARS} from '../domain/cars.js';
import {GRID,TIME,score} from '../domain/handling.js';
import {clamp,STEP} from '../domain/course.js';

const style=`
body.drifting main{visibility:hidden!important}
#hq {
  --amber:#ffc95d;--paper:#fff6df;--ink:#102021;--pad:clamp(16px,3.55vw,64px);
  position:fixed;inset:0;z-index:8;color:var(--paper);user-select:none;touch-action:none;
  background:linear-gradient(180deg,#0b181dbb,transparent 26%,transparent 72%,#0a181cb5);
  font:14px/1.4 "PingFang SC","Microsoft Yahei",sans-serif;font-variant-numeric:tabular-nums;
}
#hq [hidden]{display:none!important}
#hq:focus{outline:0}
#hq button{color:var(--paper);padding:.67em .97em;background:#102122ca;border:1px solid #ede6cc45;border-radius:8px;gap:7px}
#hq button:hover{background:#314442}
#hq button:active,#hq button.hold{background:#f8bd50;color:var(--ink);transform:translateY(1px)}
#hq i{font-style:normal}
#hq small{font-size:12px;letter-spacing:.08em}
#hq kbd{font:600 12px/1.3 monospace;display:inline-block;padding:2px 5px;border:1px solid #fff0;border-bottom-color:#fff7;background:#ffffff26;border-radius:4px;color:var(--paper)}
#hq .hq-actions{position:absolute;display:flex;right:var(--pad);top:max(20px,env(safe-area-inset-top));gap:7px;z-index:2}
#hq .hq-actions button{backdrop-filter:blur(12px)}
#hq[data-phase=garage]{background:linear-gradient(180deg,#0f1c20a1,transparent 36%,transparent 53%,#071819b8),
  linear-gradient(90deg,#0d1b1c55,transparent 27%,transparent 62%,#081922af)}
#hq .hq-brand{position:absolute;left:var(--pad);top:6.6%;line-height:1;text-shadow:0 2px 8px #092225a1}
#hq .hq-brand strong{font:clamp(50px,5.7vw,104px)/1 brush,serif;letter-spacing:.02em}
#hq .hq-brand b{display:inline-block;vertical-align:top;padding:4px 3px;margin-left:.3em;font:19px/1 brush,serif;writing-mode:vertical-rl;letter-spacing:.15em;border:1px solid #ffe0a8;background:#ae392a;transform:rotate(3deg);border-radius:4px}
#hq .hq-brand div{letter-spacing:.34em;margin-top:11px;font:italic 600 12px/1.4 Arial,sans-serif;color:#ffe2aa}
#hq .hq-wheel{position:absolute;inset:0 38% 0 0;cursor:grab;touch-action:none}
#hq .hq-wheel:active{cursor:grabbing}
#hq .hq-spec{position:absolute;bottom:8%;left:var(--pad);pointer-events:none;text-shadow:0 2px 7px #071213}
#hq .hq-name{font:bold italic clamp(26px,3vw,54px)/1.15 Arial,sans-serif;letter-spacing:-.025em}
#hq .hq-spec span{display:block;margin-top:8px;letter-spacing:.08em;color:#f4e7cb}
#hq .hq-card{position:absolute;right:var(--pad);top:53%;transform:translateY(-50%);width:clamp(302px,29vw,426px);
  background:linear-gradient(135deg,#102328ed,#142525dd);border:1px solid #eee2ba47;
  box-shadow:0 12px 48px #10191d50;border-radius:17px;padding:clamp(16px,1.67vw,28px);backdrop-filter:blur(16px);touch-action:pan-y}
#hq .hq-label{display:flex;justify-content:space-between;align-items:center;color:#fae3af;font-size:13px;letter-spacing:.12em}
#hq .hq-label b{color:var(--paper);font:bold italic 21px Arial}
#hq .hq-cars{display:grid;gap:4px;margin:10px 0 20px}
#hq .hq-cars button{display:grid;grid-template-columns:17px 1fr auto;align-items:center;text-align:left;background:#07171680;border:1px solid transparent;padding:10px 14px}
#hq .hq-cars small{color:#d6ddcd}
#hq .hq-cars b{font:italic bold 19px Arial}
#hq .hq-cars i{width:11px;height:20px;transform:skew(-16deg);border-radius:2px;box-shadow:inset -2px -3px #0002}
#hq button[aria-pressed=true]{border-color:var(--amber);color:#ffde94;background:#f8b5421f}
#hq .hq-way{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0 16px}
#hq .hq-way svg{width:24px;height:15px;fill:none;stroke:currentColor;stroke-width:2}
#hq .hq-camera-choice{display:flex;align-items:center;justify-content:space-between;gap:9px;margin:0 0 14px}
#hq .hq-camera-choice .hq-label{letter-spacing:.05em;white-space:nowrap}
#hq .hq-lens{display:flex;gap:2px;background:#06141599;border-radius:9px;padding:3px}
#hq .hq-lens button{font-size:13px;line-height:1.3;padding:7px 11px;background:none;border:1px solid transparent}
#hq .hq-lens button[aria-pressed=true]{color:#192523;background:#ffd079}
#hq .hq-modes{margin-bottom:12px}
#hq .hq-modes button{flex:1;font-weight:650}
#hq .hq-order{margin:12px 0 0;padding:0;list-style:none;background:#07171680;border-radius:10px;overflow:hidden}
#hq .hq-order li{display:grid;grid-template-columns:20px 7px 1fr 1fr auto;align-items:center;gap:8px;text-align:left;padding:8px 12px}
#hq .hq-order li[aria-current]{color:#ffdb84;background:#ffbf421c;font-weight:700}
#hq .hq-order i{height:14px;transform:skew(-12deg)}
#hq .hq-order b{font:bold italic 15px Arial}
#hq .hq-clock small{white-space:nowrap;letter-spacing:0}
#hq .hq-place{display:block;color:var(--amber);font-weight:700}
@media(min-aspect-ratio:123/100) and (min-height:731px){
  #hq .hq-card:not(.hq-modal){top:calc(50% + 27px);max-height:calc(100vh - 96px);overflow:auto}
}
#hq .hq-actions [data-do=camera]{border-color:#fed69080}
#hq .hq-primary{font-weight:650;letter-spacing:.1em;background:var(--amber);color:#292416;width:100%;padding:13px 9px;border:0;font-size:16px}
#hq .hq-primary:hover{background:#ffdb8b}
#hq .hq-tips{display:block;color:#d4ddcf;text-align:center;font-size:12px;margin:11px 0 0;letter-spacing:0}
#hq .hq-clock{text-align:center;position:absolute;left:50%;transform:translateX(-50%);top:max(14px,env(safe-area-inset-top));text-shadow:0 1px 6px #111b18;width:186px}
#hq .hq-clock strong{font:italic bold clamp(29px,3vw,50px)/1 Arial;display:block;color:#fffdf2}
#hq .hq-meter{height:4px;background:#f9eec641;margin:6px 0;overflow:hidden;border-radius:3px}
#hq .hq-meter i{height:100%;width:100%;background:var(--amber);display:block;transform-origin:left}
#hq .hq-route{position:absolute;left:var(--pad);top:max(20px,env(safe-area-inset-top));max-width:34vw}
#hq .hq-map{border-radius:17px;background:linear-gradient(137deg,#091f21c9,#10211fc4);border:1px solid #e7dcb84d;
  overflow:hidden;width:clamp(130px,13vw,198px);backdrop-filter:blur(8px)}
#hq .hq-map svg{display:block;width:100%;height:auto;aspect-ratio:152/132}
#hq .hq-route strong{font-size:17px;color:var(--amber);letter-spacing:.06em;display:block}
#hq .hq-caption{padding:9px 12px;background:#0d1b1daf}
#hq .hq-speed{position:absolute;bottom:max(5.5vh,env(safe-area-inset-bottom));left:var(--pad);text-shadow:0 2px 7px #121a1a}
#hq .hq-speed b{font:bold italic clamp(50px,6vw,96px)/.98 Arial}
#hq .hq-speed i{font:bold italic 19px/1 Arial;color:#fbda92}
#hq .hq-speed .hq-meter{height:7px;margin:10px 0;background:repeating-linear-gradient(90deg,#fff6 0 7px,transparent 7px 9px)}
#hq .hq-speed .hq-meter i{background:linear-gradient(90deg,#c1ebe0,#ffc760 73%,#f57148)}
#hq .hq-speed span{color:#f6f2e8;font-weight:600}
#hq .hq-feedback{position:absolute;left:50%;top:28%;transform:translateX(-50%);text-align:center;
  font:bold italic clamp(20px,2.3vw,36px)/1 Arial,sans-serif;color:var(--amber);text-shadow:0 2px 6px #000a;white-space:nowrap}
#hq .hq-count{position:absolute;inset:33% 0 auto;text-align:center;color:#ffde80;font:italic bold clamp(90px,14vw,216px)/1 Arial;text-shadow:0 2px 19px #081718a8}
#hq .hq-keys{position:absolute;bottom:5%;right:var(--pad);background:#0b1b1ca8;padding:9px 14px;border-radius:7px;color:#edead9;font-size:13px}
#hq .hq-pads{display:none}
#hq .hq-layer{position:absolute;inset:0;display:grid;place-items:center;background:#05141690;backdrop-filter:blur(5px);z-index:4}
#hq .hq-layer .hq-card{position:relative;inset:auto;transform:none;text-align:center;width:min(391px,91vw);max-height:94vh;overflow:auto}
#hq .hq-layer strong{display:block;font:44px/1.17 brush,serif;margin-bottom:8px}
#hq .hq-layer p{color:#dce3d7;margin:12px 0 20px}
#hq .hq-layer button{width:100%;margin-top:7px}
#hq .hq-layer .hq-result{font:bold italic 38px/1.18 Arial;color:var(--amber)}
#hq .hq-sub{display:flex;gap:8px}
#hq .hq-sub button{flex:1}
@media (pointer:coarse),(max-width:770px){
  #hq .hq-keys{display:none}
  #hq .hq-pads{position:absolute;bottom:max(20px,env(safe-area-inset-bottom));left:var(--pad);right:var(--pad);display:flex;justify-content:space-between;align-items:flex-end;pointer-events:none}
  #hq .hq-pads div{display:flex;align-items:flex-end;gap:7px;pointer-events:auto}
  #hq .hq-pads button{width:clamp(51px,9vw,79px);height:clamp(60px,11vw,88px);padding:0;border-radius:15px;touch-action:none;user-select:none}
  #hq .hq-pads button:not(.hold){background:#11211db8}
  #hq .hq-pads button[data-hold=gas]{height:clamp(80px,14vw,113px);border-color:#ffcb69}
  #hq .hq-pads button[data-hold=hand]{align-self:flex-start;margin-top:-17px}
  #hq .hq-speed{bottom:max(28px,env(safe-area-inset-bottom));left:49%;transform:translateX(-50%);white-space:nowrap}
  #hq .hq-speed b{font-size:38px}
  #hq .hq-speed i{font-size:14px}
  #hq .hq-speed .hq-meter{height:4px;margin:4px 0}
  #hq .hq-speed small{font-size:10px}
  #hq .hq-pads button[data-hold=left],#hq .hq-pads button[data-hold=right]{font-size:27px}
  #hq .hq-actions{gap:4px}
  #hq .hq-actions button{font-size:13px;padding:9px}
  #hq kbd{display:none}
}
@media (max-height:730px) and (min-aspect-ratio:123/100){
  #hq .hq-camera-choice{margin-bottom:9px}
  #hq .hq-card:not(.hq-modal){max-height:calc(100vh - 83px);overflow:auto;top:69px;transform:none;padding:13px}
  #hq .hq-cars button{padding:6px 9px}
  #hq .hq-cars b{font-size:16px}
  #hq .hq-cars,#hq .hq-way{margin:5px 0 11px}
  #hq .hq-actions{top:14px}
  #hq .hq-map{width:125px}
  #hq .hq-caption{padding:5px 9px}
  #hq .hq-tips{margin-top:7px}
  #hq .hq-brand strong{font-size:46px}
}
@media (max-height:510px){
  #hq .hq-card:not(.hq-modal){width:39vw;min-width:260px;top:54px;max-height:calc(100vh - 66px);padding:9px}
  #hq .hq-cars{grid-template-columns:1fr 1fr;gap:3px}
  #hq .hq-cars button{grid-template-columns:10px 1fr;padding:5px 8px}
  #hq .hq-cars small,#hq .hq-tips,#hq .hq-speed small{display:none}
  #hq .hq-label b{font-size:15px}
  #hq .hq-way button,#hq .hq-primary{padding:7px}
  #hq .hq-actions{top:9px}
  #hq .hq-route{top:10px}
  #hq .hq-map{width:110px}
  #hq .hq-route strong{font-size:13px}
  #hq .hq-caption small{font-size:10px}
  #hq .hq-brand{top:8%}
  #hq .hq-brand div{font-size:9px}
  #hq .hq-actions button{font-size:12px;padding:7px}
  #hq .hq-spec span{font-size:11px}
  #hq .hq-clock{width:108px}
  #hq .hq-clock small{font-size:10px}
  #hq .hq-clock strong{font-size:23px}
}
@media (max-aspect-ratio:123/100){
  #hq .hq-camera-choice{margin-bottom:10px}
  #hq .hq-lens button{padding:8px clamp(12px,4vw,22px)}
  #hq .hq-card:not(.hq-modal){top:auto;bottom:max(14px,env(safe-area-inset-bottom));left:50%;
    transform:translateX(-50%);width:min(94vw,480px);padding:12px;max-height:45vh;overflow:auto}
  #hq .hq-brand{top:5%}
  #hq .hq-brand strong{font-size:41px}
  #hq .hq-brand b{font-size:13px}
  #hq .hq-brand div{font-size:9px;letter-spacing:.19em}
  #hq .hq-cars{grid-template-columns:repeat(3,1fr);gap:4px;margin:6px 0 12px}
  #hq .hq-cars button{grid-template-columns:10px 1fr;padding:6px 9px}
  #hq .hq-cars small{display:none}
  #hq .hq-cars b{font-size:16px}
  #hq .hq-cars i{height:15px;width:8px}
  #hq .hq-way{margin:5px 0 10px}
  #hq .hq-way button,#hq .hq-primary{padding:9px}
  #hq .hq-spec{bottom:auto;top:51%;max-width:96vw}
  #hq .hq-spec span{font-size:11px;margin-top:2px}
  #hq .hq-name{font-size:19px}
  #hq .hq-label b{font-size:17px}
  #hq .hq-tips{font-size:11px;margin-top:7px}
  #hq .hq-wheel{inset:0 0 42%}
  #hq .hq-map{width:108px}
  #hq .hq-caption{padding:7px 8px}
  #hq .hq-route strong{font-size:13px}
  #hq .hq-route small{font-size:10px}
  #hq .hq-clock{width:112px;top:22px}
  #hq .hq-clock small{font-size:11px}
  #hq[data-phase=race] .hq-actions,#hq[data-phase=count] .hq-actions{max-width:95px;flex-wrap:wrap;justify-content:flex-end}
  #hq .hq-actions button{font-size:11px;padding:8px 9px}
  #hq .hq-speed{bottom:122px;left:var(--pad);transform:none}
  #hq .hq-brand div{max-width:53vw}
}
@media (max-width:570px){
  #hq .hq-speed{bottom:122px;left:var(--pad);transform:none}
  #hq .hq-card:not(.hq-modal){max-height:42vh}
  #hq .hq-spec{top:49%}
  #hq .hq-tips{display:none}
  #hq .hq-clock{width:94px}
  #hq .hq-clock strong{font-size:26px}
  #hq .hq-map{width:93px}
  #hq .hq-route small{letter-spacing:0}
  #hq .hq-pads div{gap:4px}
}
@media(max-aspect-ratio:4/5) and (min-height:560px){
  #hq.hq-pov .hq-speed{bottom:auto;top:calc(max(22px,env(safe-area-inset-top)) + 69px);
    left:50%;transform:translateX(-50%);width:clamp(94px,30vw,148px);
    padding:4px 7px 6px;background:#0d1b1db0;border:1px solid #f6f0d320;border-radius:10px;
    text-align:center;white-space:normal;line-height:1.05}
  #hq.hq-pov .hq-speed b{font-size:26px}
  #hq.hq-pov .hq-speed i{font-size:11px}
  #hq.hq-pov .hq-speed small{display:block;font-size:10px;letter-spacing:0;white-space:pre-line}
  #hq.hq-pov .hq-speed .hq-meter{margin:3px 0}
}
`;

const clock=s=>Math.floor(s/60).toString().padStart(2,'0')+':'+(s%60).toString().padStart(2,'0');
export function userInterface(track){
  const root=document.createElement('div');
  root.id='hq';root.tabIndex=-1;root.setAttribute('role','region');
  root.setAttribute('aria-label','黄旗尖漂移赛车');
  root.innerHTML=`<style>${style}</style>
    <div class="hq-actions">
      <button data-do="camera" aria-keyshortcuts="c" title="切换第一人称和第三人称"><kbd>C</kbd><i>第一人称</i></button>
      <button data-do="reset" title="回到路中央"><kbd>R</kbd>复位</button>
      <button data-do="pause"><kbd>P</kbd>暂停</button>
      <button data-do="volume" title="切换全局音效"></button>
      <button data-do="exit" title="返回观山村">返回村庄</button>
    </div>
    <div class="hq-garage">
      <div class="hq-wheel" title="拖动预览汽车"></div>
      <div class="hq-brand"><strong>黄旗尖</strong><b>漂移</b><div>HUANGQIJIAN · HILL SPRINT</div></div>
      <div class="hq-spec"><div class="hq-name"></div><span></span></div>
      <div class="hq-card">
        <div class="hq-lens hq-modes" role="group" aria-label="比赛模式">
          <button data-do="sprint">五车竞速</button><button data-do="solo">单人漂移</button>
        </div>
        <div class="hq-label">选择赛车 <b>05:00</b></div>
        <div class="hq-cars">${CARS.map((c,i)=>`<button data-car="${i}" aria-label="${c.name} ${c.id}">
          <i style="background:${c.hue}"></i><b>${c.id}</b><small>${c.title}</small></button>`).join('')}</div>
        <div class="hq-label">赛道方向<small class="hq-best"></small></div>
        <div class="hq-way">
          <button data-dir="1"><svg viewBox="0 0 24 15"><path d="M1 13 21 2m-8 0h8v8"/></svg>上山</button>
          <button data-dir="-1"><svg viewBox="0 0 24 15"><path d="M1 2 21 13m-8 0h8V5"/></svg>下山</button>
        </div>
        <div class="hq-camera-choice">
          <span class="hq-label">比赛视角</span>
          <div class="hq-lens" role="group" aria-label="比赛视角">
            <button data-do="chase" aria-pressed="true" title="从车后跟随，观察整车和弯道">第三人称</button>
            <button data-do="cockpit" aria-pressed="false" title="从驾驶座观察仪表和后视镜">第一人称</button>
          </div>
        </div>
        <button class="hq-primary" data-do="start">开始比赛　→</button>
        <small class="hq-tips">5 分钟内跑得越远、漂移越久，得分越高</small>
      </div>
    </div>
    <div class="hq-racing">
      <div class="hq-clock"><strong>05:00</strong><div class="hq-meter"><i></i></div><span class="hq-place"></span><small>0 分</small></div>
      <div class="hq-route"><div class="hq-map">
        <svg viewBox="0 0 152 132" aria-label="前方道路">
          <path d="M76 0V132M0 66H152" stroke="#fff" stroke-opacity=".12" stroke-dasharray="2 4"/>
          <path id="hq-trace" stroke="#ede0ba" stroke-opacity=".8" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          <path id="hq-lane" stroke="#6c7668" stroke-width="4" fill="none" stroke-linejoin="round"/>
          <g id="hq-field" stroke="#142120" stroke-width="1.2">${'<circle r="3.1"/>'.repeat(CARS.length-1)}</g>
          <path id="hq-cursor" d="M76 94L83 111L76 108L69 111Z" fill="#ffae37" stroke="white" stroke-width="1.2"/>
        </svg>
        <div class="hq-caption"><strong></strong><small></small></div>
      </div></div>
      <div class="hq-feedback"></div>
      <div class="hq-speed"><div><b>0</b> <i>km/h</i></div><div class="hq-meter"><i></i></div><small></small></div>
      <div class="hq-count" aria-live="polite"></div>
      <div class="hq-keys"><kbd>W</kbd> 油门　<kbd>S</kbd> 刹车　<kbd>A</kbd> <kbd>D</kbd> 转向　<kbd>空格</kbd> 手刹漂移</div>
      <div class="hq-pads"><div><button data-hold="left" aria-label="左转">‹</button><button data-hold="right" aria-label="右转">›</button></div>
        <div><button data-hold="hand">手刹</button><button data-hold="brake">刹车</button><button data-hold="gas">油门</button></div>
      </div>
    </div>
    <div class="hq-layer" hidden>
      <div class="hq-card hq-modal" role="dialog" aria-modal="true" aria-labelledby="hq-message">
        <strong id="hq-message"></strong><div class="hq-result"></div>
        <ol class="hq-order" aria-label="比赛排名"></ol><p></p>
        <button class="hq-primary" data-do="resume">继续比赛</button>
        <button data-do="restart">重新比赛</button>
        <div class="hq-sub"><button data-do="garage">返回车库</button><button data-do="exit">回到村庄</button></div>
      </div>
    </div>`;
  document.body.appendChild(root);
  const el=s=>root.querySelector(s),button=id=>el('[data-do="'+id+'"]');
  const garage=el('.hq-garage'),racing=el('.hq-racing'),layer=el('.hq-layer'),actions=el('.hq-actions');
  const speed=el('.hq-speed b'),rpm=el('.hq-speed .hq-meter i'),detail=el('.hq-speed small');
  const timer=el('.hq-clock strong'),bar=el('.hq-clock i'),points=el('.hq-clock small');
  const path=el('#hq-trace'),lane=el('#hq-lane'),cursor=el('#hq-cursor');
  const arrow=el('.hq-caption strong'),route=el('.hq-caption small'),feedback=el('.hq-feedback');
  const counter=el('.hq-count'),cameraLabel=button('camera').querySelector('i');
  let cockpit;
  const place=el('.hq-place'),field=el('#hq-field'),dots=Array.from(field.children),order=el('.hq-order');
  function select(r,high,sprint){
    button('sprint').setAttribute('aria-pressed',sprint);
    button('solo').setAttribute('aria-pressed',!sprint);
    field.style.display=sprint?'':'none';place.hidden=!sprint;
    el('.hq-tips').textContent=sprint?'与 4 名 AI 同场，5 分钟内按各自净里程排名':'5 分钟内跑得越远、漂移越久，得分越高';
    root.querySelectorAll('[data-car]').forEach(b=>b.setAttribute('aria-pressed',CARS[+b.dataset.car]===r.car));
    root.querySelectorAll('[data-dir]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.dir===r.dir));
    el('.hq-name').textContent=r.car.name;
    el('.hq-spec span').textContent=r.car.title+'　·　'+r.car.redline+' RPM　·　拖动查看车身';
    el('.hq-best').textContent=high?'最佳 '+high+(sprint?' m':' 分'):'25 处发卡弯';
  }
  function phase(state,r,high,competition){
    const over=state==='finish',blocked=state==='pause'||over,showroom=state==='garage';
    root.dataset.phase=state;
    garage.hidden=!showroom;racing.hidden=showroom;layer.hidden=!blocked;actions.hidden=blocked;
    racing.inert=blocked;
    for(const id of ['camera','pause','reset'])button(id).hidden=showroom;
    button('volume').hidden=!showroom;
    button('exit').hidden=!showroom;
    if(blocked){
      el('#hq-message').textContent=over?'比赛结束':'比赛暂停';
      order.hidden=!competition;
      if(competition){
        el('.hq-result').textContent='第 '+competition.rank+' 名';
        order.replaceChildren(...competition.standings().map((v,i)=>{
          const row=document.createElement('li');
          if(v.player)row.setAttribute('aria-current','true');
          row.innerHTML='<b>'+(i+1)+'</b><i style="background:'+v.car.hue+'"></i><span>'+v.name+
            '</span><b>'+v.car.id+'</b><span>'+v.distance.toFixed(1)+' m</span>';
          return row;
        }));
      }else el('.hq-result').textContent=score(r)+' 分';
      el('.hq-layer p').textContent=(r.dir>0?'上山':'下山')+' · '+r.car.id+' · 行驶 '+(Math.max(0,r.s-GRID)/1000).toFixed(2)+
        ' km · 漂移 '+Math.round(r.drift)+' m · 最长连漂 '+r.best.toFixed(1)+' 秒'+(over?' · 最佳 '+high+(competition?' m':' 分'):'');
      button('resume').hidden=over;button('restart').classList.toggle('hq-primary',over);
      button(over?'restart':'resume').focus({preventScroll:true});
    }else root.focus({preventScroll:true});
  }
  function draw(r,state,count,first,hint,competition){
    if(first!==cockpit){
      cockpit=first;root.classList.toggle('hq-pov',first);
      button('chase').setAttribute('aria-pressed',!first);
      button('cockpit').setAttribute('aria-pressed',first);
      const other=first?'第三人称':'第一人称';
      cameraLabel.textContent=other;
      button('camera').title='切换到'+other+'（C）';
      button('camera').setAttribute('aria-label','切换到'+other);
    }
    if(state==='garage')return;
    const sec=Math.ceil(r.timeLeft);
    timer.textContent=clock(sec);timer.style.color=sec<=15?'#ffc56a':'';
    bar.style.transform='scaleX('+r.timeLeft/TIME+')';
    if(competition){
      const list=competition.standings(),index=list.findIndex(v=>v.player);
      const gap=Math.abs(list[index].distance-list[index?index-1:1].distance);
      place.textContent='第 '+(index+1)+' / '+list.length+' 名';
      points.textContent=gap<.05?'并列出发':(index?'距前车 ':'领先 ')+gap.toFixed(1)+' m';
    }else points.textContent=score(r)+' 分';
    speed.textContent=Math.round(r.speed*3.6);rpm.style.transform='scaleX('+clamp(r.rpm/r.car.redline,0,1)+')';
    detail.textContent=r.gear+' 挡　'+Math.round(r.rpm)+' RPM'+(first?'\n':'　')+((r.s-GRID)/1000).toFixed(2)+' km';
    counter.textContent=state==='count'?Math.ceil(count):state==='race'&&r.elapsed<.62?'出发':'';
    feedback.textContent=hint||(r.hit>.08?'擦碰护栏 −20':r.drifting?'漂移 ×'+r.bonus+'　'+Math.round(Math.abs(r.slip)*180/Math.PI)+'°':'');
    const p=r.pose,idx=Math.round(p.s/STEP),rows=track.rows,hairpin=rows[idx].hairpin;
    let poly='',nearest=0,dir=0,radius=0;
    // Read the prepared centreline directly. A 4 m chord deviates by less
    // than a tenth of one SVG unit on the tightest bend.
    for(let j=-3;j<=33;j++){
      const q=rows[idx+j*r.dir*2];
      if(!q)continue;
      const i=(q.s-p.s)*r.dir;
      const x=(q.x-p.x)*p.rx+(q.z-p.z)*p.rz,z=(q.x-p.x)*p.rz-(q.z-p.z)*p.rx;
      poly+=(poly?'L':'M')+(76+x).toFixed(1)+' '+(104-z).toFixed(1);
      if(i>=0&&i<98&&Math.abs(q.k)>.018){
        if(!dir){nearest=Math.round(i);dir=Math.sign(q.k)*r.dir}
        if(Math.sign(q.k)*r.dir===dir&&i-nearest<35)radius=Math.max(radius,Math.abs(q.k));
      }
    }
    path.setAttribute('d',poly);lane.setAttribute('d',poly);
    competition?.rivals.forEach((v,i)=>{
      const dot=dots[i],q=v.pose,dx=q.x-p.x+q.rx*v.offset,dz=q.z-p.z+q.rz*v.offset;
      dot.setAttribute('fill',v.car.hue);
      dot.setAttribute('cx',76+dx*p.rx+dz*p.rz);
      dot.setAttribute('cy',104-dx*p.rz+dz*p.rx);
      dot.style.display=v.s-r.s>134||v.s-r.s< -26?'none':'';
    });
    cursor.setAttribute('transform','translate('+r.offset+' 0) rotate('+(r.heading+r.slip)*57.3+' 76 104)');
    if(hairpin){
      const distance=r.dir>0?hairpin.enter-p.s:p.s-hairpin.end;
      const far=r.dir>0?hairpin.end-p.s:p.s-hairpin.enter;
      if(far>=0&&distance<=125){
        const side=hairpin.side*r.dir;
        // Keep an immediately preceding S-bend visible until it unwinds.
        if(distance<42||!dir||dir===side||nearest>30){
          const target=hairpin.speed;
          const brake=r.speed*3.6>target+4&&
            r.speed*r.speed>(target/3.6)**2+14*Math.max(0,distance-r.speed*.6);
          arrow.textContent=(side>0?'右':'左')+'发卡弯';
          arrow.style.color=brake?'#ff906b':'';
          route.textContent=(brake?'减速':distance>0?Math.ceil(distance)+' m':'弯中')+' · '+target+' km/h';
          return;
        }
      }
    }
    const suggested=Math.round(3.6*Math.sqrt(9.4/Math.max(.003,radius)));
    const slow=radius&&r.speed*3.6>suggested+7&&r.speed*r.speed>(suggested/3.6)**2+15*nearest;
    arrow.textContent=dir?(dir>0?'右':'左')+(radius>.026?'急弯':'弯')+(nearest>1?' '+nearest+' m':''):'前方缓弯';
    arrow.style.color=slow?'#ff916c':'';
    route.textContent=slow?'刹车至 '+suggested+' km/h':(r.dir>0?'上山':'下山')+' · '+Math.round(p.y)+' m';
  }
  return {root,select,phase,draw,volume(silent){button('volume').textContent=silent?'开启音效':'关闭音效'}};
}
