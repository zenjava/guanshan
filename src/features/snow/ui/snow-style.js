export const snowStyle=`
body.skiing main,body.skiing #restore,body.skiing #jump-note{display:none!important}
#snow{
 --ink:#102c3d;--orange:#ed4c25;--ice:#eff8fa;--gold:#ffda86;--edge:clamp(24px,3.65vw,68px);
 --top:max(clamp(24px,4.2vh,50px),env(safe-area-inset-top));
 --bottom:max(clamp(19px,4.7vh,55px),env(safe-area-inset-bottom));
 position:fixed;inset:0;isolation:isolate;z-index:90;color:#fff;
 font:500 14px/1.4 "PingFang SC","Noto Sans SC",system-ui,sans-serif;
 font-variant-numeric:tabular-nums;outline:none;pointer-events:none;
 overscroll-behavior:none;touch-action:none;user-select:none;letter-spacing:.015em;
}
#snow [hidden]{display:none!important}
#snow button{gap:8px;white-space:nowrap;font:inherit;font-weight:600;letter-spacing:.025em;line-height:1.2;
 pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#snow button:focus-visible{outline:3px solid #f8ba50;outline-offset:2px}
#snow button:disabled{cursor:default;opacity:.51}
#snow .sn-field,#snow .sn-shade{position:absolute;inset:0}
#snow .sn-field{pointer-events:auto;cursor:grab}
#snow .sn-field:active{cursor:grabbing}
#snow .sn-shade{background:linear-gradient(180deg,#0526426b,transparent 26%,transparent 69%,#142d448c)}
#snow .sn-brand,#snow .sn-clock,#snow .sn-stats,#snow .sn-navigation{
 position:absolute;text-shadow:0 1px 6px #051c3470,0 2px 20px #0a243979;
}
#snow .sn-brand{left:var(--edge);top:var(--top)}
#snow .sn-title{font:400 clamp(39px,4vw,63px)/1 brush,serif;letter-spacing:.04em;transform:rotate(-3deg);width:max-content;margin:0 0 12px -2px}
#snow .sn-meta,#snow .sn-slope{display:flex;align-items:center;gap:10px;font-size:14px;letter-spacing:.048em}
#snow .sn-meta svg{height:18px;width:18px}
#snow .sn-meta b{font:600 15px/1.1 system-ui}
#snow .sn-meta i,#snow .sn-slope i{height:12px;width:1px;background:#ffffffa3}
#snow .sn-tools{position:absolute;display:flex;align-items:center;gap:9px;top:var(--top);right:var(--edge)}
#snow .sn-icon,#snow .sn-lighter,#snow .sn-gear,#snow .sn-fork,#snow .sn-float{
 background:#0d2d43a8;border:1px solid #ffffff63;box-shadow:0 3px 13px #0b2d4514;
 backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
#snow .sn-icon,#snow .sn-lighter{height:44px;min-width:44px;border-radius:26px;padding:0 16px}
#snow .sn-icon:has(>svg:only-child){padding:0}
#snow .sn-tools [data-sn=escape] svg{stroke-width:3;width:19px;height:19px}
#snow button.sn-icon:hover,#snow button.sn-lighter:hover{background:#0d2d43e6}
#snow .sn-bottom{position:absolute;left:50%;bottom:var(--bottom);transform:translateX(-50%);width:max-content;max-width:96%;text-align:center}
#snow .sn-intro,#snow .sn-prep-extra,#snow .sn-end-data{display:flex;justify-content:center;align-items:center;gap:17px;text-shadow:0 1px 5px #061f3bc2,0 1px 22px #061f3bd9}
#snow .sn-intro{font-size:15px;letter-spacing:.048em;font-weight:600;margin-bottom:15px}
#snow #sn-best:empty{display:none}
#snow .sn-actions,#snow .sn-gear,#snow .sn-prefs{display:flex;justify-content:center;align-items:center;gap:12px}
#snow .sn-gear{gap:2px;border-radius:36px;padding:5px}
#snow #sn-vehicle{max-width:9em;min-height:40px;margin-inline:4px;padding:0 8px;border:0;border-radius:24px;
 color:var(--ink);background:#f4f9fb;font:inherit;cursor:pointer}
#snow .sn-opt{border-radius:30px;height:46px;padding:0 23px;font-size:16px}
#snow .sn-opt svg{width:23px;height:23px}
#snow .sn-opt[aria-pressed=true],#snow .sn-fork [aria-pressed=true]{background:#f4f9fb;color:var(--ink)}
#snow .sn-primary{background:var(--orange);color:white;height:58px;min-width:172px;
 padding:0 27px;font-size:17px;font-weight:650;gap:12px;border-radius:34px;
 box-shadow:0 3px 13px #882a1847,inset 0 1px 0 #ffffff54,inset 0 -2px 0 #8d260b33}
#snow .sn-primary:hover{background:#d93b13}
#snow .sn-primary svg{stroke-width:2}
#snow .sn-enter-fast{height:56px;border-radius:30px;padding:0 23px;font-size:16px;
 color:var(--gold);background:linear-gradient(120deg,#102c3deb,#15394bf5);
 border:1px solid #ffe2a2bf;box-shadow:0 4px 14px #091d3840,inset 0 1px #ffffff18}
#snow .sn-enter-fast:hover{color:var(--ink);background:var(--gold)}
#snow #sn-fast-title{display:inline-flex;gap:8px;align-items:center;font:italic 740 20px/1.25 system-ui;
 color:var(--gold);letter-spacing:.005em}
#snow #sn-fast-tip{white-space:nowrap}
#snow[data-sprint=on] .sn-shade{background:linear-gradient(180deg,#09263e77,transparent 24%,transparent 58%,#09223cb5)}
#snow[data-sprint=on] #sn-progress em{display:none}
#snow[data-sprint=on] #sn-progress i{background:var(--gold)}
#snow[data-sprint=on] .sn-brand .sn-course{min-width:160px}
#snow .sn-lighter{height:56px;border-radius:32px;padding:0 23px;font-size:16px}
#snow .sn-prep-extra{margin:11px 0 -6px;font-size:13px}
#snow .sn-link{border-radius:18px;padding:6px 10px;text-shadow:inherit}
#snow .sn-link:before{content:'';width:8px;height:8px;border-radius:100%;background:#bcc8cd}
#snow .sn-link[aria-pressed=true]:before{background:#91ffd2;box-shadow:0 0 9px #55fdc999}
#snow [data-sn=foot]:before{display:none}
#snow kbd{font:600 12px/1.3 system-ui,sans-serif;display:inline-block;
 padding:2px 6px;min-width:21px;border-radius:5px;border:1px solid #ffffff9c;
 background:#112f444a;text-align:center}
#snow .sn-clock,#snow .sn-stats,#snow .sn-navigation,#snow .sn-key-help,#snow .sn-touch{display:none}
#snow[data-run=on] .sn-brand .sn-title{font-size:37px;margin-bottom:10px}
#snow[data-run=on] .sn-clock,#snow[data-run=on] .sn-stats{display:block}
#snow[data-run=on] .sn-shade{background:linear-gradient(180deg,#112d478c,transparent 26%,transparent 70%,#112b456e)}
#snow .sn-course{font-size:12px;margin-top:12px}
#snow #sn-progress,#snow .sn-rail,#snow .sn-charge{background:#092b4559;border-radius:6px;width:100%;height:4px;margin-bottom:6px;position:relative}
#snow #sn-progress i,#snow .sn-rail i,#snow .sn-charge i{background:#fff;display:block;height:100%;transform-origin:left;border-radius:6px}
#snow #sn-progress em{position:absolute;width:2px;height:7px;top:-1.5px;background:#fff}
#snow .sn-clock{left:50%;top:var(--top);transform:translateX(-50%);text-align:center}
#snow #sn-time{font:650 35px/1.13 system-ui;letter-spacing:.03em;font-variant-numeric:tabular-nums}
#snow #sn-run-name{font-size:12px;margin-top:5px;letter-spacing:.1em}
#snow .sn-stats{left:var(--edge);bottom:var(--bottom)}
#snow .sn-fast-mark{display:flex;align-items:center;gap:7px;width:max-content;padding:5px 12px;
 margin-bottom:7px;border-radius:20px;background:#0c293fd9;color:#fff;font-size:12px;line-height:1.4;
 text-shadow:none;font-weight:600;letter-spacing:.02em}
#snow .sn-fast-mark i{height:12px;width:1px;background:currentColor;opacity:.48}
#snow .sn-fast-mark svg{width:17px;height:17px}
#snow .sn-fast-mark b{font:inherit;font-weight:700;min-width:6.1em}
#snow .sn-fast-mark.sn-met{color:#132c3b;background:var(--gold);box-shadow:0 2px 12px #0c233942}
#snow .sn-fast-mark.sn-met:not([hidden])+.sn-speed{color:#ffe095;text-shadow:0 1px 5px #112335bf,0 2px 20px #082536ad}
#snow .sn-speed b{font:italic 750 clamp(54px,5.4vw,85px)/1 system-ui;letter-spacing:-.055em}
#snow .sn-speed small{font:600 17px/1 system-ui;margin-left:11px}
#snow .sn-slope{margin-top:9px;font-weight:600}
#snow[data-phase=slide] .sn-navigation{display:flex;align-items:center;right:var(--edge);bottom:var(--bottom);gap:10px}
#snow .sn-navigation svg{width:68px;height:83px;stroke:none;filter:drop-shadow(0 1px 5px #061d3866)}
#snow #sn-road-casing{stroke:#1c4a66;stroke-width:10}
#snow #sn-road{stroke:#f7fafb;stroke-width:5}
#snow #sn-turn{display:block;font-size:21px}
#snow #sn-ahead{font-size:15px}
#snow[data-phase=slide] .sn-key-help{display:flex;gap:16px;align-items:center;position:absolute;bottom:var(--bottom);left:50%;
 transform:translateX(-50%);font-size:12px;white-space:nowrap;text-shadow:0 1px 5px #102439}
#snow .sn-key-help span{display:inline-flex;gap:6px;align-items:center}
#snow .sn-float,#snow .sn-fork{position:absolute;top:calc(var(--top) + 88px);left:50%;
 transform:translateX(-50%);display:flex;align-items:center;gap:7px;padding:5px;border-radius:30px;white-space:nowrap}
#snow .sn-float{top:33%;font-size:15px;font-weight:600;padding:9px 17px}
#snow .sn-fork button{padding:10px 16px;border-radius:26px}
#snow .sn-fork kbd{background:#7199aa3b}
#snow .sn-charge{position:absolute;bottom:16%;width:135px;left:calc(50% - 67px);height:7px}
#snow .sn-charge i{background:#ff692b}
#snow .sn-end-data{font-size:16px;margin-bottom:13px}
#snow .sn-end-data b{font:650 30px/1.4 system-ui}
#snow #sn-training{margin:0 auto 14px;font-size:13px;font-weight:600;text-shadow:0 1px 4px #082e46,0 1px 14px #082e46}
#snow .sn-fast-result{display:grid;grid-template-columns:auto auto auto;align-items:center;background:#08283bd9;
 border:1px solid #ffffff4f;border-radius:20px;padding:15px 0;margin:0 auto 15px;
 box-shadow:0 3px 20px #09243524;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
#snow .sn-fast-result>div{display:grid;justify-items:center;gap:3px;padding:0 24px}
#snow .sn-fast-result>div+div{border-left:1px solid #ffffff4f}
#snow .sn-fast-result>div>span{font-size:13px;letter-spacing:.045em;color:#d6e7ef}
#snow .sn-fast-result b{font:italic 730 30px/1.1 system-ui;font-variant-numeric:tabular-nums}
#snow .sn-fast-result small{font:600 14px/1 system-ui}
#snow .sn-verdict strong{font:700 19px/1.45 system-ui;letter-spacing:.038em}
#snow .sn-fast-result.sn-met strong,#snow .sn-fast-result.sn-met b{color:var(--gold)}
#snow .sn-ride{min-width:305px;text-shadow:0 1px 6px #0b243f}
#snow .sn-ride>div:first-child{display:flex;justify-content:space-between;gap:20px;align-items:center;margin-bottom:11px}
#snow #sn-ride-name{font-size:18px}
#snow .sn-ride button{margin:16px auto 0;height:49px}
#snow .sn-overlay{position:fixed;inset:0;pointer-events:auto;background:#08233877;backdrop-filter:blur(5px);
 display:grid;place-items:center;touch-action:pan-y}
#snow .sn-sheet{border-radius:25px;background:#f8fbfc;color:var(--ink);padding:22px 27px 23px;
 max-height:calc(100dvh - 32px);overflow:auto;max-width:calc(100vw - 32px);box-shadow:0 16px 70px #12233545;touch-action:pan-y;overscroll-behavior:contain}
#snow .sn-head,#snow .sn-foot{display:flex;align-items:center;justify-content:space-between;gap:12px}
#snow .sn-head h2{font:700 22px/1.3 "PingFang SC",system-ui;margin:0}
#snow .sn-dismiss{width:34px;height:34px;border-radius:50%;background:#e8eff2}
#snow .sn-dismiss:hover{background:#cde0e8}
#snow .sn-pause-panel,#snow .sn-map-panel{margin:17px 0}
#snow .sn-map-panel{display:grid;grid-template-columns:auto 310px;gap:24px;align-items:center}
#snow .sn-trail{width:auto;height:min(420px,60vh);stroke:none;fill:none}
#snow .sn-sub{font-size:12px;color:#567080;letter-spacing:.115em;font-weight:650;margin:12px 0 6px}
#snow .sn-dest{width:100%;font-size:14px;height:42px;padding:0 10px;border-radius:11px}
#snow .sn-dest b{margin-right:auto}
#snow .sn-dest span{font-size:12px;font-weight:500;color:#527287}
#snow .sn-dest:not(:disabled):hover,#snow .sn-cancel:hover{background:#e6eff2}
#snow .sn-dest.sn-map-fast{background:#103147;color:var(--gold);gap:7px}
#snow .sn-dest.sn-map-fast span{color:#f2f8fb}
#snow .sn-dest.sn-map-fast:hover{background:#1b475f}
#snow .sn-option i{width:10px;height:10px;background:#162c3f;transform:rotate(45deg);margin:4px}
#snow .sn-option[data-sn=blue] i{transform:none;background:#0a7bc5}
#snow .sn-option em{width:30px;height:18px;padding:3px;background:#c7d6db;border-radius:20px}
#snow .sn-option em:before{content:'';display:block;width:12px;height:12px;border-radius:50%;background:white;box-shadow:0 1px 3px #10304233}
#snow .sn-option[aria-pressed=true] em{background:#187779}
#snow .sn-option[aria-pressed=true] em:before{margin-left:auto}
#snow #sn-route-desc{font-size:12px;color:#526a79;margin-top:12px}
#snow #sn-splits{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:12px;font-size:12px}
#snow .sn-foot{border-top:1px solid #cbdce4;padding-top:15px}
#snow .sn-foot button{height:44px;font-size:14px;min-width:auto;padding:0 18px}
#snow .sn-foot .sn-cancel{border-radius:24px;color:#3f5b6b}
#snow .sn-foot .sn-primary{margin-left:auto;flex-direction:row-reverse}
#snow .sn-pause-panel{max-width:500px}
#snow .sn-prefs{flex-wrap:wrap;gap:6px;justify-content:flex-start}
#snow .sn-prefs button{background:#e3eef2;border-radius:20px;font-size:14px;height:39px;padding:0 12px}
#snow .sn-prefs button:hover{background:#d1e2e9}
#snow .sn-how{display:grid;grid-template-columns:1fr 1fr;gap:11px 18px;font-size:13px;margin:21px 0}
#snow .sn-how kbd{min-width:49px;color:#284358;padding:4px;background:#ecf2f4;border:1px solid #cadce4;margin-right:10px}
#snow .sn-pause-panel p{color:#587281;font-size:13px;line-height:1.7;margin:0}
#snow .sn-views .sn-opt{padding-inline:clamp(6px,1.28vw,16px)}
#snow .sn-views .sn-intro span{border-radius:22px;padding:6px 12px;background:#0b263a75}
#snow .sn-views button.sn-icon[data-sn="crystal-next"]{width:auto;min-height:38px;font-size:14px;gap:6px;padding-inline:15px}
#snow .sn-views .sn-primary{min-width:140px;font-size:16px}
@media(max-width:820px){
 #snow .sn-views .sn-opt{font-size:13px;padding-inline:7px}
}
@media(max-width:650px){
 #snow .sn-views .sn-opt{padding-inline:clamp(3px,1.45vw,10px);font-size:clamp(11px,3.15vw,14px)}
 #snow .sn-views .sn-intro{font-size:12px}
 #snow .sn-views .sn-intro span{padding:5px 8px}
 #snow .sn-views .sn-gear{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-radius:24px}
 #snow .sn-views .sn-actions{gap:7px}
 #snow .sn-views .sn-primary{min-width:108px;height:42px;font-size:14px}
}
@media(max-width:1090px){
 #snow[data-run=on] .sn-tools span,#snow[data-run=on] .sn-key-help{display:none}
 #snow[data-run=on] .sn-tools button{padding:0}
}
@media(max-width:780px),(pointer:coarse),(max-height:490px){
 #snow{--top:max(16px,env(safe-area-inset-top));--edge:max(16px,env(safe-area-inset-left));--bottom:max(22px,env(safe-area-inset-bottom))}
 #snow .sn-title{font-size:36px;margin-bottom:7px}
 #snow .sn-meta{font-size:12px;gap:6px}
 #snow .sn-meta b{font-size:13px}
 #snow .sn-tools{gap:6px}
 #snow .sn-tools button{padding:0;width:39px;height:39px;min-width:39px}
 #snow .sn-tools button span,#snow .sn-wide{display:none}
 #snow .sn-tools svg{width:19px;height:19px}
 #snow .sn-clock{top:calc(var(--top) + 47px)}
 #snow #sn-time{font-size:24px}
 #snow #sn-run-name{font-size:11px}
 #snow .sn-prep-extra{margin-top:8px}
 #snow .sn-intro{font-size:13px;gap:4px;flex-wrap:wrap;margin-bottom:10px}
 #snow #sn-fast-title{font-size:17px;gap:6px}
 #snow #sn-fast-title svg{width:19px}
 #snow[data-sprint=on] .sn-intro{column-gap:12px}
 #snow .sn-actions{gap:8px;flex-wrap:wrap}
 #snow .sn-gear{padding:4px}
 #snow #sn-vehicle{font-size:14px;min-height:39px}
 #snow .sn-opt{height:39px;font-size:14px;padding:0 14px}
 #snow .sn-primary,#snow .sn-lighter,#snow .sn-enter-fast{height:49px;font-size:15px;min-width:auto;padding:0 18px;gap:7px}
 #snow .sn-end-data{font-size:13px;gap:10px}
 #snow .sn-end-data b{font-size:23px}
 #snow[data-phase=slide] .sn-key-help{display:none}
 #snow[data-phase=slide] .sn-touch{display:block}
 #snow[data-phase=slide] .sn-stats{bottom:calc(var(--bottom) + 132px)}
 #snow .sn-speed b{font-size:46px}
 #snow .sn-fast-mark{font-size:11px;gap:5px;padding:4px 9px;margin-bottom:5px}
 #snow .sn-fast-mark b{min-width:0}
 #snow .sn-fast-result>div{padding-inline:16px}
 #snow .sn-slope{font-size:11px;gap:6px;margin-top:4px}
 #snow .sn-fork{top:calc(var(--top) + 108px)}
 #snow[data-phase=slide] .sn-navigation{bottom:calc(var(--bottom) + 135px);gap:0}
 #snow .sn-navigation svg{width:47px;height:57px}
 #snow #sn-turn{font-size:16px}
 #snow .sn-touch [data-control]{
   position:absolute;right:var(--edge);bottom:var(--bottom);display:grid;place-items:center;pointer-events:auto;
   touch-action:none;width:57px;height:57px;border-radius:50%;background:#0c2c448c;border:1px solid #ffffffbf;backdrop-filter:blur(7px)}
 #snow .sn-touch [data-control=stick]{width:113px;height:113px;left:var(--edge);background:#0c2c4461}
 #snow .sn-touch [data-control=stick] i{width:45px;height:45px;border-radius:100%;background:#ffffffe8;box-shadow:0 2px 8px #19344455}
 #snow .sn-touch [data-control=tuck]{bottom:calc(var(--bottom) + 65px)}
 #snow .sn-touch [data-control=brake]{right:calc(var(--edge) + 68px);bottom:calc(var(--bottom) + 11px)}
 #snow .sn-touch [data-control=jump]{background:#db4525db}
 #snow .sn-touch button.sn-down{background:#fff;color:var(--ink)}
}
@media(max-width:650px){
 #snow .sn-sheet{padding:15px;width:calc(100vw - 22px);max-width:none;max-height:calc(100dvh - 22px);border-radius:20px}
 #snow .sn-head h2{font-size:19px}
 #snow .sn-map-panel{grid-template-columns:1fr;gap:0;margin:8px 0}
 #snow .sn-trail{margin:auto;height:clamp(180px,33vh,321px)}
 #snow .sn-dest{height:37px}
 #snow .sn-foot{gap:3px;padding-top:10px}
 #snow .sn-foot button{font-size:13px;padding:0 12px}
 #snow .sn-how{gap:10px 6px;font-size:12px}
 #snow .sn-how kbd{min-width:35px;font-size:11px;margin-right:5px}
 #snow .sn-tools .sn-view{display:none}
 #snow[data-run=on] .sn-brand .sn-title{font-size:30px}
 #snow .sn-clock{left:auto;right:var(--edge);text-align:right;transform:none}
 #snow .sn-course{margin-top:9px}
 #snow .sn-float{font-size:13px}
 #snow .sn-intro{flex-direction:column}
 #snow[data-sprint=on] .sn-prep-extra{gap:6px 10px;flex-wrap:wrap;font-size:12px}
 #snow[data-sprint=on] .sn-prep-extra button{padding-inline:5px}
 #snow[data-sprint=on] #sn-run-name{letter-spacing:.02em}
 #snow .sn-fast-result{grid-template-columns:1fr 1fr;min-width:min(322px,92vw);padding:11px 0 13px;gap:10px 0}
 #snow .sn-fast-result .sn-verdict{grid-column:1 / -1;display:flex;align-items:center;justify-content:space-between;
  gap:8px;border-bottom:1px solid #ffffff40;padding-bottom:8px}
 #snow .sn-fast-result .sn-verdict+div{border:0}
 #snow .sn-fast-result>div>span{font-size:12px;letter-spacing:.02em}
 #snow .sn-fast-result b{font-size:26px}
 #snow .sn-verdict strong{font-size:16px}
 #snow .sn-prep:has([data-sn=board]:not([hidden])) .sn-gear{margin-inline:8vw}
 #snow .sn-summary .sn-actions button{font-size:13px;padding:0 12px;gap:4px}
 #snow .sn-summary svg{width:17px}
}
@media(max-width:535px){
 #snow[data-station="0"] .sn-prep .sn-actions{display:grid;grid-template-columns:auto auto;justify-content:center}
 #snow[data-station="0"] .sn-prep .sn-gear{grid-column:1 / -1;justify-self:center}
 #snow .sn-prep .sn-enter-fast{padding-inline:14px}
 #snow .sn-prep .sn-enter-fast svg{width:20px}
}
@media(max-width:370px){
 #snow .sn-primary,#snow .sn-lighter,#snow .sn-prep .sn-enter-fast{padding:0 12px;font-size:14px}
 #snow .sn-opt{padding:0 10px}
 #snow #sn-start-line{font-size:12px;letter-spacing:.02em}
 #snow .sn-fast-result>div{padding-inline:9px}
 #snow .sn-fast-mark{font-size:10px}
 #snow .sn-fast-mark svg{display:none}
 #snow .sn-speed b{font-size:39px}
 #snow .sn-speed small{font-size:14px;margin-left:7px}
 #snow[data-sprint=on] .sn-brand .sn-course{min-width:132px}
 #snow[data-sprint=on] #sn-run-name{max-width:124px;margin-left:auto}
 #snow .sn-summary .sn-actions button{padding-inline:9px}
 #snow .sn-summary .sn-actions svg{display:none}
}
@media(max-height:490px){
 #snow{--bottom:max(12px,env(safe-area-inset-bottom));--top:max(12px,env(safe-area-inset-top))}
 #snow .sn-title{font-size:29px;margin-bottom:5px}
 #snow .sn-clock{top:var(--top);left:50%;right:auto;transform:translateX(-50%);text-align:center}
 #snow .sn-prep-extra{display:none}
 #snow .sn-prep:has([data-sn=foot]:not([hidden])) .sn-prep-extra{display:flex;margin-top:0}
 #snow .sn-intro{margin-bottom:5px}
 #snow .sn-sheet{padding:12px 22px;max-height:calc(100dvh - 16px)}
 #snow .sn-map-panel{margin:6px 0;gap:15px}
 #snow .sn-dest{height:30px}
 #snow .sn-sub{margin:3px 0}
 #snow .sn-foot{padding-top:8px}
 #snow .sn-foot button{height:37px}
 #snow .sn-fork{top:calc(var(--top) + 48px)}
 #snow .sn-float{top:31%;font-size:12px}
 #snow .sn-fork button{padding:5px 10px}
 #snow[data-phase=slide] .sn-stats,#snow[data-phase=slide] .sn-navigation{bottom:calc(var(--bottom) + 128px)}
 #snow .sn-speed b{font-size:38px}
 #snow .sn-ride button{margin-top:7px}
 #snow .sn-fast-mark{margin-bottom:3px;padding-block:3px}
 #snow .sn-fast-result{margin-bottom:8px;padding-block:9px}
 #snow .sn-fast-result>div{padding-inline:14px}
 #snow[data-sprint=on] .sn-intro{flex-direction:row}
 #snow[data-sprint=on] .sn-prep-extra{display:flex;margin-top:1px}
}
@media(max-width:535px) and (max-height:490px){
 #snow .sn-clock{top:calc(var(--top) + 44px);left:auto;right:var(--edge);transform:none;text-align:right}
}
@media(max-height:350px){
 #snow[data-run=on] .sn-brand .sn-title{display:none}
 #snow[data-run=on] .sn-brand .sn-course{margin-top:6px}
 #snow[data-phase=slide] .sn-stats{bottom:calc(var(--bottom) + 117px)}
 #snow .sn-speed b{font-size:32px}
 #snow .sn-slope{margin-top:2px}
}
`;
