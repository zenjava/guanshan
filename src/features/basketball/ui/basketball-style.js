// Scoped to the court; appended on first visit so the village has no
// basketball selectors to match in its normal render loop.
export const courtStyle=`
#basketball {
  position:fixed;inset:0;z-index:90;outline:0;isolation:isolate;overflow:hidden;
  --cream:#fff5dc;--ink:#102522;--red:#df572d;--blue:#96e0fa;--orange:#ffae64;
  --edge:clamp(18px,3.6vw,70px);--top:max(26px,env(safe-area-inset-top));
  --bottom:max(32px,env(safe-area-inset-bottom));--glaze:rgba(10,29,26,.89);
  color:#fffcf1;font-weight:500;font-size:15px;overscroll-behavior:contain;
  touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;
  -webkit-tap-highlight-color:transparent;font-variant-numeric:tabular-nums;
}
#basketball [hidden]{display:none!important}
#basketball button{font-weight:600;gap:9px;border-radius:99px;min-height:44px;min-width:44px;padding:0 18px;line-height:1.25;letter-spacing:.02em;white-space:nowrap}
#basketball button:disabled{cursor:default;opacity:.57}
#basketball button:focus-visible,#basketball input:focus-visible{outline:3px solid #ffce68;outline-offset:3px}
#basketball button:not(:disabled):active{transform:scale(.97)}
#basketball button.bb-solid{background:var(--cream);color:#392111}
#basketball button.bb-solid:hover{background:#fffdf7}
#basketball button.bb-hot{background:var(--red);color:white}
#basketball button.bb-hot:hover{background:#ef7044}
#basketball button.bb-dim{background:#ffffff10;border:1px solid #ffffff40}
#basketball button.bb-dim:hover{background:#ffffff24}
#basketball button.bb-glass{background:var(--glaze);border:1px solid #fff5dc75}
#basketball button.bb-glass:hover{background:#274a41}
#basketball .bb-icon{padding:0;width:44px}
#basketball svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linejoin:round;stroke-linecap:round;flex:none}
#basketball .bb-flex{display:flex;gap:10px;align-items:center}
#basketball .bb-flex>*{min-width:0}
#basketball .bb-spread{justify-content:space-between}
#basketball .bb-stack{display:grid;gap:11px}
#basketball .bb-muted{font-size:13px;color:#c6d2c9;font-weight:400;line-height:1.6}
#basketball .bb-eyebrow{display:flex;align-items:center;gap:12px;font-size:13px;font-weight:600;letter-spacing:.18em;color:#f0d8af}
#basketball .bb-eyebrow:before{content:'';height:1px;width:33px;background:currentColor}
#basketball .bb-brush{font:clamp(38px,4.1vw,63px)/1.16 brush,serif;margin:0}
#basketball .bb-wrap{position:absolute;inset:0;background:linear-gradient(90deg,#071c19f5,#09211dbd 29%,#0a1b1533 55%,transparent 85%),linear-gradient(0deg,#071b1899,transparent 30%)}
#basketball .bb-top{position:absolute;left:max(var(--edge),env(safe-area-inset-left));right:max(var(--edge),env(safe-area-inset-right));top:var(--top);display:flex;align-items:flex-start;justify-content:space-between;pointer-events:none;z-index:2}
#basketball .bb-intro{position:absolute;left:max(7vw,env(safe-area-inset-left));top:50%;transform:translateY(-49%);width:clamp(310px,27vw,400px)}
#basketball .bb-title{display:flex;align-items:center;gap:15px;margin:12px 0 34px}
#basketball .bb-title strong{font:clamp(56px,5.4vw,84px)/1.1 brush,serif;white-space:nowrap;margin-left:-3px}
#basketball .bb-seal{padding:6px 3px;writing-mode:vertical-rl;color:var(--cream);background:#a6341be6;box-shadow:inset 0 0 0 2px #a6341b,inset 0 0 0 3px var(--cream);border-radius:5px;font:19px/1.05 brush,serif;transform:rotate(4deg)}
#basketball button.bb-mode{width:100%;display:flex;justify-content:flex-start;border-radius:16px;gap:17px;padding:17px 20px;min-height:79px;text-align:left;letter-spacing:.04em}
#basketball button.bb-mode svg:first-child{width:38px;height:38px;stroke-width:1.3;color:var(--orange)}
#basketball button.bb-mode.bb-solid svg:first-child{color:#b33c13}
#basketball button.bb-mode span{display:grid;gap:4px;font-size:20px;flex:1}
#basketball button.bb-mode small{font-size:13px;font-weight:500;opacity:.78}
#basketball button.bb-index{margin-top:6px;justify-content:flex-start;padding:0 12px;color:var(--cream)}
#basketball .bb-legend{position:absolute;bottom:var(--bottom);right:var(--edge);display:flex;gap:8px;align-items:center;font-size:13px;letter-spacing:.05em;text-shadow:0 1px 6px #000}
#basketball .bb-modal{position:absolute;inset:0;background:#04181085;display:grid;place-items:center;padding:calc(var(--top) * .7) 16px calc(var(--bottom) * .7);touch-action:pan-y}
#basketball .bb-card{position:relative;background:#102721f5;border:1px solid #fff3cf47;box-shadow:0 20px 80px #03170f66;border-radius:26px;width:min(428px,100%);max-height:100%;padding:clamp(22px,3.4vh,38px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#d7e6d46b transparent}
#basketball .bb-card.bb-wide{width:min(560px,100%)}
#basketball .bb-card .bb-brush{font-size:40px;margin:5px 0 16px}
#basketball .bb-card .bb-line{padding:12px 0;border-top:1px solid #fff2d822}
#basketball .bb-card .bb-sub{margin-bottom:20px}
#basketball .bb-card .bb-close{position:absolute;right:16px;top:16px}
#basketball .bb-rowbuttons{display:flex;gap:8px;flex-wrap:wrap}
#basketball .bb-rowbuttons button{flex:1}
#basketball .bb-card .bb-rowbuttons button{padding:0 12px;font-size:14px}
#basketball .bb-result{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;text-align:center;margin:16px 0 20px;gap:12px;background:#050e0c51;border-radius:16px;padding:14px 5px}
#basketball .bb-result b{font-size:48px;font-weight:650;line-height:1.25}
#basketball .bb-result .bb-solo{grid-column:1/-1}
#basketball .bb-player{color:var(--blue)}
#basketball .bb-ai{color:var(--orange)}
#basketball .bb-chip{padding:0 10px;min-height:29px;border-radius:30px;background:#ffffff12;display:inline-flex;align-items:center;font-size:12px}
#basketball .bb-entry{display:flex;width:100%;justify-content:space-between;text-align:left;padding:13px 3px;border-radius:6px;white-space:normal;line-height:1.55;border-top:1px solid #fff2d825}
#basketball .bb-entry .bb-data{flex:1;display:grid;gap:2px}
#basketball .bb-entry .bb-data small{font-size:12px;font-weight:400;color:#c3d3c9}
#basketball .bb-entry b{font-size:18px;letter-spacing:.07em}
#basketball .bb-entries{margin:16px 0 0}
#basketball .bb-filters{display:flex;gap:5px;margin:12px 0;flex-wrap:wrap}
#basketball .bb-filters button{min-height:37px;padding:0 15px;font-size:13px;background:#ffffff0d}
#basketball .bb-filters button[aria-pressed=true]{background:var(--cream);color:var(--ink)}
#basketball .bb-toggle{border-radius:10px;width:100%;justify-content:space-between;padding:4px;font-size:14px}
#basketball .bb-toggle i{width:40px;height:23px;border-radius:20px;display:flex;padding:3px;background:#fff3}
#basketball .bb-toggle i:before{content:'';width:17px;height:17px;border-radius:50%;background:white}
#basketball .bb-toggle[aria-pressed=true] i{background:#36886b;justify-content:flex-end}
#basketball .bb-help{display:grid;gap:8px;line-height:1.64;font-size:14px}
#basketball .bb-help b{color:var(--cream);margin-right:10px}
#basketball .bb-help p{margin:0}
#basketball .bb-help .bb-sample{height:8px;border-radius:6px;background:linear-gradient(90deg,#ce956c,#fff0ce 45%,#88e6a3 45%,#88e6a3 55%,#fff0ce 55%,#ce956c)}
#basketball .bb-empty{padding:18px 0;color:#e4d7bd;text-align:center}
#basketball .bb-note{position:absolute;bottom:13%;left:50%;transform:translateX(-50%);max-width:90%;background:#081a17ed;border-radius:22px;padding:12px 19px;z-index:9;pointer-events:none;font-size:14px;text-align:center}


#basketball .bb-live{position:absolute;inset:0;background:linear-gradient(#071a1a58,transparent 21%,transparent 75%,#071a1a7d)}
#basketball .bb-scoreboard{position:absolute;left:50%;top:var(--top);transform:translateX(-50%);display:flex;align-items:stretch;background:#0c201ef0;border:1px solid #fff3cc54;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px #05141236}
#basketball .bb-side{width:115px;display:flex;align-items:center;justify-content:center;gap:15px;position:relative}
#basketball .bb-side span{display:grid;font-size:15px;line-height:1.33;justify-items:center}
#basketball .bb-side small{font-size:11px}
#basketball .bb-side b{color:white;font-size:30px}
#basketball .bb-side[data-ball=true]:after{content:'';position:absolute;bottom:0;left:16%;width:68%;border-bottom:3px solid}
#basketball .bb-mid{padding:6px 8px;display:grid;justify-items:center;align-content:center;background:#0003;min-width:84px;line-height:1.32}
#basketball .bb-mid strong{color:var(--cream);font-size:23px;font-weight:600}
#basketball .bb-mid small{font-size:12px;color:#dbdccf}
#basketball .bb-mid[data-short=true] strong{color:#ff9463}
#basketball .bb-info{position:absolute;left:50%;transform:translateX(-50%);bottom:var(--bottom);display:grid;gap:8px;justify-items:center;text-align:center;pointer-events:none;max-width:56vw}
#basketball .bb-caption{padding:9px 17px;white-space:nowrap;border-radius:35px;background:#11251dd6;color:#fff5df;font-size:14px;letter-spacing:.04em;text-shadow:0 1px 2px #0004}
#basketball .bb-signal{font:clamp(32px,3.1vw,54px)/1.14 brush,serif;text-shadow:0 2px 10px #031b18,0 1px 4px #031b18}
#basketball .bb-meter{background:var(--glaze);border:1px solid #fff3d950;border-radius:17px;width:245px;padding:10px 19px 15px;display:grid;gap:10px;font-size:14px}
#basketball .bb-bar{background:linear-gradient(90deg,#bf8162,#ffe4be 45%,#64df96 45%,#64df96 55%,#ffe4be 55%,#bf8162);height:11px;border-radius:8px;position:relative}
#basketball .bb-needle{position:absolute;top:-4px;bottom:-4px;left:-2px;width:4px;background:white;border:1px solid #102f25;border-radius:2px;box-shadow:0 1px 3px #07150a99}
#basketball .bb-pad{position:absolute;bottom:var(--bottom);left:max(var(--edge),env(safe-area-inset-left));width:122px;height:122px;display:grid;place-items:center;border-radius:50%;background:#18312b61;border:1px solid #fff9e398;cursor:move}
#basketball .bb-knob{pointer-events:none;width:47%;height:47%;border-radius:50%;background:#fff6dcbd;border:1px solid #fff9e4;box-shadow:0 2px 12px #00181438}
#basketball .bb-pad i{position:absolute;font-size:12px;font-style:normal;font-weight:600;color:#fffdf6;text-shadow:0 1px 2px #132c25;pointer-events:none}
#basketball .bb-pad i:nth-child(1){top:6%}
#basketball .bb-pad i:nth-child(2){left:8%}
#basketball .bb-pad i:nth-child(3){bottom:6%}
#basketball .bb-pad i:nth-child(4){right:8%}
#basketball .bb-posture{position:absolute;right:max(var(--edge),env(safe-area-inset-right));bottom:calc(var(--bottom) + 118px);display:flex;gap:6px}
#basketball .bb-posture button{min-width:42px;padding-inline:9px}
#basketball .bb-posture button[aria-pressed=true]{background:var(--cream);color:#472a15}
#basketball .bb-play{position:absolute;bottom:var(--bottom);right:max(var(--edge),env(safe-area-inset-right));display:flex;gap:14px;align-items:flex-end}
#basketball .bb-play button{height:86px;width:86px;display:grid;align-content:center;justify-items:center;gap:4px;font-size:18px;text-shadow:0 1px 2px #23120750;box-shadow:0 3px 18px #17272035;border:1px solid #fff8e3aa}
#basketball .bb-play button small{font-size:12px;font-weight:500;letter-spacing:.03em}
#basketball .bb-play button[data-play=shoot]{background:#ca4a20e8;width:104px;height:104px;font-size:21px}
#basketball .bb-play button.pressed{transform:scale(.93);background:var(--cream);color:#472a15}
#basketball .bb-play button[aria-disabled=true]{background:#15292590;color:#dfdfdeba;box-shadow:none}
#basketball .bb-replay{position:absolute;inset:0;background:linear-gradient(#11171255,transparent 26%,transparent 75%,#111712aa)}
#basketball .bb-moment{display:flex;align-items:center;gap:16px;padding:12px 18px;background:var(--glaze);border:1px solid #fff5dc62;border-radius:16px;line-height:1.4}
#basketball .bb-moment b{display:flex;gap:8px;align-items:center;color:#ffc89a;font-size:16px}
#basketball .bb-moment b:before{content:'';background:#fa8843;width:8px;height:8px;border-radius:50%}
#basketball .bb-playerbar{position:absolute;bottom:var(--bottom);left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:7px;background:var(--glaze);padding:6px 12px;border:1px solid #fff5dc4f;border-radius:32px;width:min(660px,94vw);white-space:nowrap;font-size:13px}
#basketball .bb-playerbar button{padding:0 9px}
#basketball .bb-playerbar input{width:60px;min-width:30px;flex:1;cursor:pointer;accent-color:#ffad67}
#basketball .bb-playerbar span{min-width:63px;text-align:center}
#basketball .bb-playerbar input[type=range]{height:30px;padding:0;background:none}
#basketball .bb-muted strong{color:#ffdcac}
@media(max-width:930px){
  #basketball{--edge:19px}
  #basketball .bb-pad{width:108px;height:108px}
  #basketball .bb-play{gap:9px}
  #basketball .bb-posture{bottom:calc(var(--bottom) + 96px)}
  #basketball .bb-play button{width:72px;height:72px;font-size:16px}
  #basketball .bb-play button[data-play=shoot]{width:84px;height:84px;font-size:18px}
  #basketball .bb-caption{font-size:13px}
  #basketball .bb-info{max-width:47vw}
}
@media(max-width:680px){
  #basketball{--top:max(15px,env(safe-area-inset-top));--bottom:max(22px,env(safe-area-inset-bottom));--edge:14px}
  #basketball .bb-wrap{background:linear-gradient(0deg,#071a17fc,#081e19d6 40%,transparent 75%)}
  #basketball .bb-intro{width:min(calc(100vw - 48px),390px);left:50%;top:auto;bottom:var(--bottom);transform:translateX(-50%)}
  #basketball .bb-title{margin:7px 0 20px}
  #basketball .bb-title strong{font-size:54px}
  #basketball .bb-seal{font-size:15px}
  #basketball button.bb-mode{min-height:66px;padding:12px 15px}
  #basketball button.bb-mode span{font-size:18px}
  #basketball .bb-legend,#basketball .bb-extra{display:none}
  #basketball .bb-top button{font-size:13px;padding:0 13px;min-height:40px}
  #basketball .bb-top button.bb-icon{padding:0;min-width:40px;width:40px}
  #basketball .bb-mid{min-width:70px;padding:4px 6px}
  #basketball .bb-mid strong{font-size:18px}
  #basketball .bb-mid small{font-size:11px}
  #basketball .bb-side{width:69px;gap:7px}
  #basketball .bb-side b{font-size:22px}
  #basketball .bb-side span{font-size:12px}
  #basketball .bb-side small{font-size:10px}
  #basketball .bb-info{bottom:calc(var(--bottom) + 122px);max-width:92vw;gap:5px}
  #basketball .bb-card{padding:22px}
  #basketball .bb-card .bb-brush{font-size:33px}
  #basketball .bb-card .bb-rowbuttons button{padding:0 10px;font-size:13px}
  #basketball .bb-moment{padding:9px 12px;line-height:1.5;display:grid;gap:1px;font-size:12px}
  #basketball .bb-moment b{font-size:14px}
  #basketball .bb-playerbar{padding:5px 6px;gap:2px}
  #basketball .bb-playerbar button{min-width:34px;height:40px;width:38px;padding:0 6px}
  #basketball .bb-playerbar span{font-size:11px;min-width:54px}
  #basketball .bb-playerbar input[type=range]{margin:0 4px}
  #basketball .bb-caption{max-width:94vw;font-size:12px}
}


@media(max-height:560px) and (min-aspect-ratio:6/5){
  #basketball{--top:max(10px,env(safe-area-inset-top));--bottom:max(14px,env(safe-area-inset-bottom));--edge:16px}
  #basketball .bb-wrap{background:linear-gradient(90deg,#081d19f7,#08211dbe 38%,transparent 77%)}
  #basketball .bb-intro{left:max(5vw,env(safe-area-inset-left));width:min(41vw,304px);top:52%;transform:translateY(-43%);bottom:auto}
  #basketball .bb-intro .bb-eyebrow,#basketball .bb-legend,#basketball .bb-extra{display:none}
  #basketball .bb-title{margin:0 0 12px;gap:8px}
  #basketball .bb-title strong{font-size:clamp(31px,9.4vh,46px)}
  #basketball .bb-seal{font-size:12px;padding:4px 3px}
  #basketball button.bb-mode{min-height:52px;padding:8px 14px;gap:10px;border-radius:12px}
  #basketball button.bb-mode span{font-size:16px;gap:2px}
  #basketball button.bb-mode small{font-size:11px}
  #basketball button.bb-mode svg:first-child{width:28px;height:28px}
  #basketball button.bb-index{margin:0;min-height:33px;font-size:13px}
  #basketball .bb-stack{gap:7px}
  #basketball .bb-top button{font-size:13px;min-height:36px;padding:0 12px}
  #basketball .bb-top button.bb-icon{width:36px;min-width:36px;padding:0}
  #basketball .bb-side{width:76px;gap:10px}
  #basketball .bb-side b{font-size:23px}
  #basketball .bb-side span{font-size:12px}
  #basketball .bb-mid{padding:3px 5px;min-width:64px}
  #basketball .bb-mid strong{font-size:17px}
  #basketball .bb-mid small{font-size:10px}
  #basketball .bb-pad{height:92px;width:92px}
  #basketball .bb-info{bottom:var(--bottom);max-width:43vw;gap:4px}
  #basketball .bb-caption{font-size:12px;padding:6px 10px}
  #basketball .bb-signal{font-size:25px}
  #basketball .bb-meter{width:200px;gap:4px;padding:5px 18px 10px;font-size:12px}
  #basketball .bb-meter .bb-bar{height:8px}
  #basketball .bb-play button{width:60px;height:60px;font-size:15px}
  #basketball .bb-play button[data-play=shoot]{width:70px;height:70px;font-size:16px}
  #basketball .bb-moment{display:flex;gap:10px;padding:7px 13px;font-size:12px}
  #basketball .bb-moment b{font-size:13px}
  #basketball .bb-playerbar{padding:2px 8px;width:min(515px,90vw);gap:6px}
  #basketball .bb-playerbar button{min-height:36px}
  #basketball .bb-card{padding:18px 25px}
  #basketball .bb-card .bb-brush{font-size:30px;margin:4px 0 10px}
  #basketball .bb-card .bb-line{padding:7px 0}
  #basketball .bb-card .bb-sub,#basketball .bb-result{margin:8px 0}
  #basketball .bb-result{padding:5px}
  #basketball .bb-result b{font-size:27px}
  #basketball .bb-card button{min-height:36px}
}
#basketball .bb-play [data-play=steal][aria-disabled=false]{color:#bff4dc;border-color:#b9f2d1ad;background:#133d35dd}
#basketball .bb-play [data-play=dunk][data-ready=true]{background:#fdcf74;color:#472a15;border-color:#fff4bc;box-shadow:0 0 0 4px #ffca674d,0 4px 22px #5e381c80;text-shadow:none}
@media(max-width:980px){
  #basketball .bb-play{gap:7px}
  #basketball .bb-posture{bottom:calc(var(--bottom) + 78px)}
  #basketball .bb-play button[data-play]{width:min(68px,16vw);height:min(68px,16vw);min-height:48px;font-size:15px;padding:0;gap:2px}
}
@media(max-width:380px){
  #basketball .bb-pad{width:26vw;height:26vw}
}
@media(max-height:495px) and (max-width:740px){
  #basketball .bb-play button[data-play]{width:54px;height:54px}
  #basketball .bb-info{left:44%}
}
@media(prefers-reduced-motion:reduce){#basketball button{transition:none}}
`;
