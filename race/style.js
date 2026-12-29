export const style=`
body.gs-racing main{display:none!important}
body.gs-racing canvas{cursor:default}
body.gs-racing #spell-dock[data-where=race]{visibility:visible}
body.gs-racing:has(#gs-race [role=dialog]) #spell-dock[data-where=race]{visibility:hidden}
#gs-race{--g:clamp(13px,2.3vw,40px);--paper:#fffaec;--jade:#103e33;--gold:#f7d88a;--line:#264e3625;--dark:#0b322df2;
  position:fixed;inset:0;z-index:24;color:var(--paper);font:14px/1.45 "PingFang SC","Microsoft YaHei",sans-serif;
  font-variant-numeric:tabular-nums;pointer-events:auto;background:linear-gradient(#10252466,transparent 22%,transparent 69%,#0c231b75);
  touch-action:manipulation;overflow:hidden;overscroll-behavior:contain}
#gs-race *{box-sizing:border-box}
#gs-race button{font:inherit;font-weight:650;min-height:40px;gap:7px;padding:6px 13px;border:1px solid var(--line);
  color:inherit;border-radius:9px;white-space:nowrap;background:transparent;touch-action:manipulation}
#gs-race button:focus-visible{outline:3px solid #ee9030;outline-offset:0}
#gs-race button:disabled{opacity:.49;cursor:default}
#gs-race button:hover:not(:disabled){background-color:#92673521}
#gs-race button.hot{background:var(--jade);color:var(--paper)}
#gs-race button.hot:hover{background:#23594a}
#gs-race .bar,#gs-race .pod,#gs-race .unit,#gs-race .pair{display:flex;align-items:center;gap:10px}
#gs-race .bar{position:absolute;top:max(env(safe-area-inset-top),var(--g));right:var(--g);gap:7px;z-index:2}
#gs-race .bar button,#gs-race .pod,#gs-race .r-controls button{background:var(--dark);border:1px solid #fff4cd40;
  box-shadow:0 5px 22px #071c1421;border-radius:12px;color:var(--paper)}
#gs-race .bar button:not(:disabled):hover,#gs-race .r-controls button:hover{background:#31544b}
#gs-race .coin{color:var(--gold);font-weight:750}
#gs-race .coin::before{content:"";display:inline-block;width:11px;height:11px;background:#d9a14c;
  border:2px solid var(--gold);vertical-align:-1px;margin-right:6px;border-radius:50%;box-shadow:inset 0 0 0 1px #af7336}
#gs-race .bar .coin{padding:9px 14px;background:var(--dark);border-radius:12px}
#gs-race .pair{justify-content:space-between}
#gs-race .r-paper{background:var(--paper);color:#183c32;border-radius:19px;box-shadow:0 22px 66px #091f2560;
  display:flex;flex-direction:column;max-height:calc(100% - 2*var(--g));overflow:hidden;pointer-events:auto}
#gs-race .racecard{position:absolute;left:var(--g);width:clamp(366px,33vw,452px);top:50%;transform:translateY(-50%)}
#gs-race .r-cap{background:var(--jade);color:var(--paper);padding:20px 21px 13px}
#gs-race .eyebrow{font:700 11px/1.25 Georgia,serif;letter-spacing:.21em;color:var(--gold)}
#gs-race .heading{font:700 27px/1.23 "Songti SC","STSong",serif;letter-spacing:.04em}
#gs-race .r-cap .heading{font:37px/1.16 brush,"Songti SC",serif;letter-spacing:.06em;margin:6px 0}
#gs-race .seg{display:flex;gap:4px;background:#1236250a;padding:4px;border-radius:12px}
#gs-race .seg button{min-height:34px;flex:1;border:0;padding:4px}
#gs-race .seg button[aria-pressed=true]{background:var(--jade);color:#fffdf8}
#gs-race .r-cap .seg{background:#fff2d010;margin-top:8px}
#gs-race .r-cap button[aria-pressed=true]{background:var(--gold);color:var(--jade)}
#gs-race .r-cap button:not(:disabled):hover{background-color:#fff2d042}
#gs-race .small{font-size:12px;line-height:1.6;color:#546859}
#gs-race .num{display:inline-grid;place-items:center;border-radius:5px;width:27px;height:27px;color:white;
  font:italic bold 17px/1 Georgia,serif;background:var(--silk);text-shadow:0 1px 3px #15221c44}
#gs-race .scroll{overflow-y:auto;overscroll-behavior:contain;min-height:0;scrollbar-width:thin;touch-action:pan-y}
#gs-race .list{padding:0 13px}
#gs-race .rowline,#gs-race button.rowline{display:grid;align-items:center;grid-template-columns:32px minmax(62px,1.3fr) .65fr 1fr 1fr;
  gap:4px;padding:7px 9px;text-align:center;width:100%;border:0;border-bottom:1px solid var(--line);border-radius:0}
#gs-race .rowline b{text-align:left;font-size:15px}
#gs-race .rowline em{font-style:normal;font-size:12px;color:#617767}
#gs-race .r-head{color:#5d7468;font-size:12px;position:sticky;top:0;background:var(--paper);z-index:1}
#gs-race button.rowline[aria-pressed=true]{background:#e1ecd9;box-shadow:inset 3px 0 #1f755a;border-radius:7px}
#gs-race button.rowline[aria-pressed=true] b::after{content:" ✓";font-size:11px;color:#1f755a}
#gs-race .r-foot{padding:11px 17px 15px;border-top:1px solid var(--line)}
#gs-race .r-foot .unit>*{flex:1}
#gs-race .r-foot button{min-height:44px}
#gs-race .r-foot .small{margin-top:7px;text-align:center}
#gs-race .hero{position:absolute;right:var(--g);bottom:var(--g);padding:17px 22px;border-left:3px solid var(--gold);
  background:linear-gradient(90deg,#0c281ff5,#0c281fbb);border-radius:0 13px 13px 0}
#gs-race .hero .heading{font-size:29px}
#gs-race .hero .num{width:32px;height:32px;font-size:21px}
#gs-race .stats{display:flex;gap:16px;align-items:center;margin-top:10px;font-size:12px}
#gs-race .stat{display:inline-flex;gap:2px;margin-left:5px}
#gs-race .stat i{height:10px;width:5px;transform:skew(-13deg);background:var(--gold)}
#gs-race .veil{position:absolute;inset:0;display:grid;grid-template: minmax(0,1fr) / minmax(0,1fr);place-items:center;background:#07272094;z-index:5}
#gs-race .slip{width:min(444px,calc(100% - 2*var(--g)));padding:22px;gap:15px;overflow-y:auto}
#gs-race .slip:focus{outline:none}
#gs-race .dashes{border-top:1px dashed #294d3a6b;padding-top:12px}
#gs-race .slip .heading{font-size:23px}
#gs-race .slip .sub{font-size:14px;color:#547464}
#gs-race .slip .r-pick{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}
#gs-race .slip .r-pick button{padding:6px 1px;gap:5px;font-size:13px}
#gs-race .slip .r-pick button[aria-pressed=true]{background:#cde7cf;border:1px solid var(--jade)}
#gs-race .r-pick .num{width:20px;height:23px;font-size:14px}
#gs-race .receipt{background:#ede9d7;padding:12px 14px;border-radius:10px;line-height:1.9}
#gs-race .receipt strong{color:#965522}
#gs-race .slip p{margin:0 0 4px}
#gs-race details{padding:8px 0;border-top:1px solid var(--line)}
#gs-race summary{cursor:pointer;font-weight:700}
#gs-race .slip .unit>button{flex:1;min-height:44px}
#gs-race .hud{position:absolute;left:var(--g);top:max(env(safe-area-inset-top),var(--g));width:min(316px,41vw)}
#gs-race .pod{padding:10px 16px}
#gs-race .hud .pod{display:block}
#gs-race .tele{display:flex;align-items:baseline;justify-content:space-between;font-size:13px}
#gs-race .tele strong{font:italic bold 28px/1.05 Georgia,serif;color:var(--gold)}
#gs-race .progress{position:relative;background:#ffffff35;height:6px;border-radius:6px;margin:9px 0;overflow:hidden}
#gs-race .progress i{display:block;height:100%;width:100%;transform-origin:0 0;background:#e8c168}
#gs-race .standings{margin-top:10px;display:grid;gap:4px;max-width:151px;font-size:12px}
#gs-race .standings .pair{gap:7px;background:#082621cc;padding:5px 8px;border-radius:9px}
#gs-race .standings .num{width:20px;height:19px;font-size:13px}
#gs-race .standings .me{background:#fdeabd;color:#0d3326}
#gs-race .count{position:absolute;top:25%;left:50%;transform:translateX(-50%);font:italic 800 clamp(44px,8vw,104px)/1 Georgia,serif;
  color:#fff7de;text-shadow:0 4px 22px #23310b88;white-space:nowrap}
#gs-race .r-controls{position:absolute;display:flex;gap:9px;bottom:max(env(safe-area-inset-bottom),var(--g));left:var(--g);right:var(--g)}
#gs-race .r-controls button{min-height:58px;min-width:71px;touch-action:none;flex-direction:column;gap:0;line-height:1.2}
#gs-race .r-controls button[data-hold=rest]{margin-left:auto}
#gs-race .r-controls button[data-hold=sprint]{color:#1c3424;background:var(--gold)}
#gs-race .r-controls button[aria-pressed=true]{background:#e48a48;color:#fff}
#gs-race .r-controls button span{font-size:11px;opacity:.8;margin-top:4px}
#gs-race .hint{position:absolute;bottom:calc(var(--g) + 77px);left:50%;transform:translateX(-50%);font-size:13px;white-space:nowrap;
  background:#092b22d6;padding:8px 13px;border-radius:20px}
#gs-race .hint:empty,#gs-race .count:empty{display:none}
#gs-race .alert{position:absolute;left:50%;top:14px;transform:translateX(-50%);background:#96372a;color:white;z-index:9;
  padding:9px 14px;border-radius:8px;text-align:center}
#gs-race .alert:empty{display:none}
@media(max-height:670px) {
 #gs-race .r-cap{padding:12px 17px 8px}#gs-race .r-cap .heading{font-size:29px;margin:2px 0}
 #gs-race .r-foot{padding:8px 13px}#gs-race button.rowline{min-height:35px;padding:4px 7px}
 #gs-race .hero{padding:11px 14px}
}
@media(max-width:760px) {
 #gs-race{--g:10px;font-size:13px}
 #gs-race .bar{gap:4px}#gs-race .bar .coin,#gs-race .bar button{font-size:12px;padding:7px 9px;min-height:35px}
 #gs-race .hud{width:44vw}#gs-race .hud .pod{padding:8px}
 #gs-race .tele{font-size:11px}#gs-race .tele strong{font-size:18px}
 #gs-race .r-controls{gap:5px}#gs-race .r-controls button{padding:6px;min-width:clamp(47px,15.3vw,69px);min-height:53px;font-size:13px}
 #gs-race .r-controls span{font-size:10px}
 #gs-race .r-controls button[data-hold=sprint]{min-width:60px}
 #gs-race .hint{font-size:12px}
 #gs-race .slip{padding:16px;gap:11px}
 #gs-race .racecard{width:min(52vw,355px)}
 #gs-race .hero .heading{font-size:20px}
 #gs-race .stats{gap:9px;font-size:11px}
}
@media(max-width:690px) and (orientation:portrait),(max-width:560px) {
 #gs-race .racecard{width:calc(100% - 2*var(--g));bottom:max(var(--g),env(safe-area-inset-bottom));transform:none;top:auto;max-height:55%}
 #gs-race .r-cap{padding:9px 12px 6px}
 #gs-race .r-cap .heading{font-size:25px;margin:0}
 #gs-race .r-cap .eyebrow{display:none}
 #gs-race .r-cap .seg{margin-top:5px;padding:1px}
 #gs-race .r-cap .seg button{min-height:29px}
 #gs-race .r-foot{padding:7px 10px}
 #gs-race .r-foot button{min-height:38px;padding:6px}
 #gs-race .r-foot .small{margin-top:4px;font-size:11px}
 #gs-race .hero{bottom:calc(55% + 2*var(--g));right:var(--g);padding:7px 10px;display:flex;align-items:center;gap:9px}
 #gs-race .hero .num{height:23px;width:23px;font-size:15px}
 #gs-race .hero .heading{font-size:16px}
 #gs-race .hero .stats{margin-top:0;font-size:10px}
 #gs-race .hero .stat i{width:3px;height:8px}
 #gs-race .standings{max-width:128px}
 #gs-race .bar.r-live{width:44vw;flex-wrap:wrap;justify-content:flex-end}
 #gs-race .bar.r-live button{font-size:11px;padding:5px 6px}
 #gs-race .r-pick .num{height:20px;width:15px;font-size:12px}
 #gs-race .slip .r-pick button{padding:5px 0;gap:3px;font-size:12px}
}
@media(max-height:465px){
 #gs-race .r-cap .eyebrow,#gs-race .standings .pair:nth-child(n+4){display:none}
 #gs-race .r-cap{padding:6px 10px}#gs-race .r-cap .seg{margin-top:3px;padding:1px}
 #gs-race .r-cap .heading{font-size:22px}#gs-race .r-cap .seg button{min-height:27px}
 #gs-race .r-foot{padding:5px 8px}#gs-race .r-foot .small{font-size:11px;margin:2px 0 0}
 #gs-race .r-foot button{min-height:35px;padding:5px}
 #gs-race .hero{padding:7px 11px}
 #gs-race .hint{font-size:11px;bottom:72px}
 #gs-race .r-controls button{min-height:44px}
}
`;
