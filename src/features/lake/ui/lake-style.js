export const lakeStyle=`
body.at-lake main,body.at-lake #restore,body.at-lake #jump-note{display:none!important}
#lake-ui{position:fixed;inset:0;pointer-events:none;z-index:38;color:#fffbef;--water:#072631d9;--glint:#93f2db;--line:#e3fff645;
 --edge:max(18px,3vw,env(safe-area-inset-left));--base:max(20px,4vh,env(safe-area-inset-bottom));
 font:14px/1.4 "PingFang SC",system-ui,sans-serif;letter-spacing:.035em;font-variant-numeric:tabular-nums;
 background:linear-gradient(#01141a44,transparent 21%,transparent 78%,#00141957)}
#lake-ui *{box-sizing:border-box}
#lake-ui[hidden],#lake-ui [hidden],#lake-ui dialog:not([open]){display:none!important}
#lake-ui button,#lake-ui select{display:flex;align-items:center;justify-content:center;gap:7px;padding:10px 16px;
 color:inherit;font:inherit;letter-spacing:inherit;pointer-events:auto;background:var(--water);border-radius:35px;
 border:1px solid var(--line);cursor:pointer;touch-action:none;white-space:nowrap;min-height:42px}
#lake-ui svg{stroke:currentColor;stroke-width:1.67;fill:none;stroke-linecap:round;stroke-linejoin:round}
#lake-ui button:hover{border-color:#b0f6eb;background:#1d5360}
#lake-ui button:focus-visible{outline:2px solid var(--glint);outline-offset:2px}
#lake-ui button:is([aria-pressed=true],[data-held]){background:#a6f7de;color:#073531;border-color:transparent}
#lake-ui kbd{padding:2px 4px;border:1px solid var(--line);font:12px system-ui;border-radius:4px}
#lake-ui .lc-top{position:absolute;display:flex;justify-content:space-between;align-items:center;top:max(22px,4vh,env(safe-area-inset-top));left:var(--edge);right:var(--edge)}
#lake-ui .lc-name,#lake-ui .lc-controls,#lake-ui .lc-mode,#lake-ui .lc-gear,#lake-ui .lc-head,#lake-ui .lc-detail{display:flex;gap:10px;align-items:center}
#lake-ui .lc-name{text-shadow:0 2px 7px #001e21}
#lake-ui button[data-command=sound]{padding:0;aspect-ratio:1}
#lake-ui .lc-name strong{font:clamp(41px,4.4vw,70px)/1 brush,serif;letter-spacing:.1em}
#lake-ui .lc-name small{border-left:1px solid #fff7;padding-left:16px;font-size:15px}
#lake-ui .lc-mode{position:absolute;left:50%;transform:translateX(-50%);bottom:var(--base);gap:2px;border-radius:44px;padding:6px;
 background:var(--water);border:1px solid var(--line)}
#lake-ui .lc-mode button{background:transparent;border:0;padding:11px 18px}
#lake-ui .lc-mode [data-command=dragon-palace]{color:#ffe5a2;background:#ffd06a14;box-shadow:inset 0 0 0 1px #ffd79755}
@media(min-width:991px) and (max-width:1190px){
 #lake-ui .lc-mode button{padding:11px 10px}
}
#lake-ui .lc-mode button[aria-pressed=true]{background:#c1f6e5}
#lake-ui .lc-mode button:hover:not([aria-pressed=true]){background:#ffffff1f}
#lake-ui .lc-court{position:absolute;top:max(117px,15vh);right:var(--edge);display:grid;gap:8px;justify-items:end}
#lake-ui .lc-court button:first-child,#lake-ui .lc-talk-actions button:nth-child(2){background:linear-gradient(135deg,#ffeed1,#f2c070);color:#452805;border-color:#fff3ce}
#lake-ui .lc-court button:last-child{color:var(--glint)}
#lake-ui.lc-audience :is(.lc-gauge,.lc-mode,.lc-note,.lc-near,.lc-stick,.lc-motion){display:none!important}
#lake-ui .lc-dialog{position:absolute;left:50%;transform:translateX(-50%);bottom:var(--base);width:min(825px,94vw);display:flex;align-items:center;justify-content:space-between;
  border:1px solid #e5ca827a;background:linear-gradient(105deg,#06232af5,#072b33d9);padding:13px 19px;gap:16px;border-radius:18px;box-shadow:0 7px 35px #00121d55}
#lake-ui .lc-dialog b{font:29px/1 brush,serif;color:#ffde9d;letter-spacing:.13em}
#lake-ui .lc-dialog span{color:#b1eee3;letter-spacing:.13em;font-size:13px}
#lake-ui .lc-dialog p{margin:6px 0 0;line-height:1.58}
#lake-ui .lc-browse{display:flex;align-items:center;gap:9px;white-space:nowrap}
#lake-ui .lc-browse small{font:12px system-ui;color:#cce8e3ba}
#lake-ui .lc-browse button{padding:0;width:34px;height:34px;min-height:34px;line-height:1;color:#ffde9d;font-size:24px}
#lake-ui .lc-talk-actions{display:flex;gap:6px;flex-shrink:0}
#lake-ui .lc-talk-actions button{padding:8px 13px}
@media(max-width:990px),(max-height:541px){
 #lake-ui .lc-court{top:max(60px,env(safe-area-inset-top));gap:5px}
 #lake-ui .lc-dialog{gap:8px;padding:9px 12px}
 #lake-ui .lc-dialog b{font-size:23px}
 #lake-ui .lc-talk-actions button{min-height:34px;padding:5px 9px}
}
@media(max-width:620px){
 #lake-ui .lc-dialog{flex-direction:column;align-items:stretch}
 #lake-ui .lc-talk-actions button{flex:1}
 #lake-ui .lc-browse button:last-child{margin-left:auto}
}
#lake-ui .lc-note,#lake-ui .lc-near{position:absolute;left:50%;transform:translateX(-50%);border-radius:34px;background:var(--water);
 bottom:calc(var(--base) + 73px);padding:9px 18px;text-align:center;white-space:nowrap;letter-spacing:.02em}
#lake-ui .lc-near{top:25%;bottom:auto;color:#bcffe5;background:#04222ead}
#lake-ui .lc-near:before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#96ffb7;margin-right:10px}
#lake-ui .lc-gauge,#lake-ui .lc-gear{position:absolute;left:var(--edge);top:max(117px,15vh);padding:15px 18px;
 background:var(--water);border:1px solid var(--line);border-radius:18px;width:230px}
#lake-ui .lc-gauge>div:first-child,#lake-ui .lc-pressure{display:flex;justify-content:space-between;font-size:12px}
#lake-ui .lc-gauge strong{font:550 35px/1.55 system-ui}
#lake-ui .lc-gauge em{color:var(--glint);font-style:normal}
#lake-ui .lc-gauge p{margin:9px 0 13px;font-size:12px;color:#bee5e6}
#lake-ui .lc-gauge button{width:100%;color:var(--glint);padding:7px;min-height:33px}
#lake-ui .lc-gauge button+button{margin-top:6px}
#lake-ui .lc-gauge button:disabled{color:#bfdbd4;border:0;cursor:default}
#lake-ui [data-command=ashore]{position:absolute;right:var(--edge);top:36%;color:#132b31;background:var(--glint)}
#lake-ui .lc-inspect{display:flex;position:absolute;gap:10px;align-items:center;top:15%;left:50%;transform:translateX(-50%);background:var(--water);border:1px solid var(--line);border-radius:36px;padding:5px}
#lake-ui .lc-inspect b{white-space:nowrap;font-weight:500;font-size:16px}
#lake-ui .lc-inspect button{font-size:26px;width:40px;line-height:1;padding:4px}
#lake-ui .lc-inspect button:last-child{font-size:13px;width:auto;padding:10px 14px;color:var(--glint)}
#lake-ui .lc-track,#lake-ui .lc-pressure div{height:5px;background:#ffffff21;overflow:hidden;border-radius:3px}
#lake-ui .lc-track i,#lake-ui .lc-pressure i{display:block;background:var(--glint);height:100%;transition:width .11s linear}
#lake-ui .lc-stick{position:absolute;bottom:calc(var(--base) + 22px);left:var(--edge);width:113px;height:113px;display:grid;place-items:center;border-radius:50%;
 border:1px solid #fffc;background:#041b2945;pointer-events:auto;touch-action:none}
#lake-ui .lc-stick i{width:42%;height:42%;border-radius:50%;background:#dffff3bb;box-shadow:0 2px 9px #05191b60}
#lake-ui .lc-motion,#lake-ui .lc-reel{position:absolute;right:var(--edge);bottom:calc(var(--base) + 22px);display:grid;gap:9px;grid-template-columns:auto auto;align-items:center}
#lake-ui .lc-motion button{height:54px;padding:11px}
#lake-ui .lc-motion button:nth-child(odd){color:#f4dba8}
#lake-ui .lc-gear{display:grid;width:auto}
#lake-ui .lc-gear label{display:grid;gap:4px;color:#cceddf;font-size:12px}
#lake-ui .lc-gear select{width:100%;font-size:14px;padding:6px 10px}
#lake-ui .lc-reel{justify-items:center;grid-template-columns:auto;bottom:calc(var(--base) + 62px)}
#lake-ui .lc-reel button:first-child{width:97px;height:97px;border-radius:50%;font-size:17px;font-weight:650;color:#052c32;background:#aef4df;border:3px solid #edfff873;box-shadow:0 0 0 7px #063f4780}
#lake-ui[data-phase=bite] .lc-reel button:first-child,#lake-ui[data-phase=bite] .lc-note{background:#ffdd8b;color:#482407}
#lake-ui .lc-pressure{position:absolute;bottom:calc(var(--base) + 123px);left:50%;transform:translateX(-50%);width:min(310px,58vw);
 background:var(--water);padding:10px 15px;border-radius:14px;flex-wrap:wrap}
#lake-ui .lc-pressure div{height:8px;margin-top:6px;width:100%;overflow:visible;background:linear-gradient(90deg,#537978 68%,#ff8449 75%,#a72f25)}
#lake-ui .lc-pressure i{box-shadow:2px 0 0 #ffffff}
#lake-book{color:#eafeff;pointer-events:auto;width:808px;max-width:calc(100vw - 21px);max-height:calc(100dvh - 24px);
 border-radius:23px;margin:auto;overflow:auto;overscroll-behavior:contain;background:radial-gradient(ellipse at 80% -20%,#234f57,transparent 63%),#09212a;
 border:1px solid #acdcdb59;font:14px/1.42 system-ui,sans-serif;padding:22px;touch-action:pan-y}
#lake-book::backdrop{background:#031b26a3;backdrop-filter:blur(6px)}
#lake-book .lc-head button{margin-left:auto;padding:9px}
#lake-book h2{margin:0;font:39px/1 brush,serif;color:#eaffee}
#lake-book small{color:#b8d7da;font-size:12px}
#lake-book .lc-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:17px 0 13px}
#lake-book .lc-tabs button{font-size:13px;padding:6px 11px;flex:1;min-height:32px}
#lake-book .lc-species{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));grid-auto-rows:max-content;align-content:start;gap:7px;max-height:53vh;overflow:auto;padding:3px;scrollbar-width:thin;scrollbar-color:#82b9ae66 transparent;overscroll-behavior:contain}
#lake-book .lc-species button{display:grid;grid-template-columns:minmax(0,1fr);justify-items:center;gap:1px;padding:6px 1px;border-radius:13px;touch-action:pan-y;background:#effdf909;min-height:94px}
#lake-book .lc-species b{max-width:100%;white-space:normal}
#lake-book .lc-species button[aria-pressed=true]{background:#a6f7de19;border-color:#a6f7de;color:var(--glint)}
#lake-book .lc-species img{display:block;width:94px;height:46px;max-width:100%;object-fit:contain;pointer-events:none}
#lake-book .lc-species button[data-seen=false] img{opacity:.88}
#lake-book .lc-detail{border-top:1px solid #fff3;margin:13px 0 8px;padding-top:12px;justify-content:space-between}
#lake-book .lc-detail p{margin:3px 0 0;color:#b5d7d3;font-size:12px}
#lake-book .lc-actions{display:flex;gap:8px}
#lake-book .lc-actions button:first-child{color:var(--glint);background:#144347}
#lake-book .lc-detail button{background:#ffedbe;color:#16393a;font-weight:600}
@media(max-width:620px){
 #lake-book .lc-detail{align-items:flex-start;flex-direction:column;gap:6px}
 #lake-book .lc-actions{width:100%}
 #lake-book .lc-actions button{flex:1}
 #lake-ui .lc-inspect{gap:6px;max-width:96vw}
 #lake-ui .lc-inspect button{min-width:34px;width:34px}
 #lake-ui .lc-inspect b{font-size:13px}
}
@media(max-width:990px),(max-height:541px){
 #lake-ui{--edge:14px;--base:max(13px,env(safe-area-inset-bottom));font-size:12px}
 #lake-ui .lc-name strong{font-size:34px}
 #lake-ui .lc-name small,#lake-ui kbd,#lake-ui .lc-controls span{display:none}
 #lake-ui .lc-top{top:max(13px,env(safe-area-inset-top))}
 #lake-ui .lc-controls{gap:5px}
 #lake-ui button{padding:7px 10px;min-height:35px;gap:4px}
 #lake-ui button svg{width:17px;height:17px}
 #lake-ui .lc-mode{width:min(488px,96vw);display:grid;grid-template-columns:repeat(7,minmax(0,1fr));padding:4px;gap:0}
 #lake-ui .lc-mode button{border-radius:23px;display:grid;justify-items:center;gap:1px;padding:4px 1px}
 #lake-ui .lc-gauge,#lake-ui .lc-gear{top:65px;width:175px;padding:10px 11px;border-radius:14px}
 #lake-ui .lc-gauge strong{font-size:23px}
 #lake-ui .lc-gauge p{margin:5px 0;font-size:10px}
 #lake-ui .lc-gauge button{padding:4px;min-height:30px}
 #lake-ui .lc-gear select{font-size:12px;padding:3px 7px;min-height:31px}
 #lake-ui .lc-note{bottom:calc(var(--base) + 61px);font-size:11px;padding:7px 11px;max-width:94vw;white-space:normal;width:max-content}
 #lake-ui .lc-near{top:35%;font-size:12px}
 #lake-ui .lc-stick{bottom:calc(var(--base) + 115px);width:93px;height:93px}
 #lake-ui .lc-motion{bottom:calc(var(--base) + 115px);gap:5px}
 #lake-ui .lc-motion button{padding:7px;height:42px}
 #lake-ui .lc-reel{bottom:calc(var(--base) + 120px)}
 #lake-ui .lc-reel button:first-child{width:73px;height:73px;font-size:14px}
 #lake-ui .lc-pressure{left:var(--edge);transform:none;bottom:calc(var(--base) + 115px)}
 #lake-book{padding:14px}
 #lake-book h2{font-size:31px}
 #lake-book .lc-species{grid-template-columns:repeat(4,minmax(0,1fr));font-size:12px;gap:5px}
 #lake-book .lc-species button{min-height:80px;padding:4px 1px}
 #lake-book .lc-species img{width:75px;height:37px}
 #lake-book .lc-detail{font-size:12px}
 #lake-book .lc-detail button{padding:8px 10px}
 #lake-book .lc-tabs{margin:10px 0;display:grid;grid-template-columns:repeat(3,1fr)}
}
@media(max-width:590px){
 #lake-book .lc-species{grid-template-columns:repeat(3,minmax(0,1fr))}
}
@media(max-height:541px) and (min-width:651px){
 #lake-ui .lc-stick,#lake-ui .lc-motion{bottom:var(--base)}
 #lake-ui .lc-mode{width:min(455px,calc(100vw - 294px))}
 #lake-ui .lc-reel{bottom:calc(var(--base) + 38px)}
 #lake-ui .lc-near{top:20%}
 #lake-ui .lc-pressure{left:50%;transform:translateX(-50%);bottom:calc(var(--base) + 102px)}
}
@media(max-height:541px){
 #lake-book{overflow:hidden;display:flex;flex-direction:column;padding:10px 16px}
 #lake-book .lc-head h2{font-size:24px}
 #lake-book .lc-tabs{grid-template-columns:repeat(6,minmax(0,1fr));margin:6px 0}
 #lake-book .lc-tabs button{font-size:12px;padding:4px}
 #lake-book .lc-species{min-height:0;grid-template-columns:repeat(5,minmax(0,1fr))}
 #lake-book .lc-detail{margin:6px 0;padding-top:6px}
 #lake-book .lc-head,#lake-book .lc-detail,#lake-book .lc-tabs{flex-shrink:0}
}
@media(max-height:541px) and (max-width:650px){
 #lake-ui .lc-stick,#lake-ui .lc-motion{bottom:calc(var(--base) + 58px)}
 #lake-ui .lc-stick{width:67px;height:67px}
 #lake-ui .lc-motion button{height:32px;min-height:31px;padding:4px 6px}
 #lake-ui .lc-note{max-width:48vw}
 #lake-ui .lc-near{display:none}
 #lake-ui .lc-gauge{top:55px}
 #lake-ui .lc-gauge strong{font-size:18px}
 #lake-ui .lc-gauge p{margin:3px 0}
 #lake-ui .lc-gauge button{min-height:26px}
 #lake-book .lc-tabs{grid-template-columns:repeat(3,minmax(0,1fr))}
 #lake-book .lc-species{grid-template-columns:repeat(3,minmax(0,1fr))}
 #lake-book .lc-detail{flex-direction:row}
 #lake-book .lc-actions{width:auto}
}
`;
