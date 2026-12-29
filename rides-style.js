const icon=path=>`<svg viewBox="0 0 42 30" aria-hidden="true">${path}</svg>`;
export const symbols={
 jet:icon('<path d="M21 2 25 9l14 11v5l-12-3-2 5-4-2-4 2-2-5-12 3v-5L17 9zM21 6v11m-4 3 4-3 4 3"/>'),
 motorcycle:icon('<circle cx="8" cy="20" r="6"/><circle cx="34" cy="20" r="6"/><path d="m8 20 9-9 7 9H8m9-9-7-1-3-3m16 12 6-10-8-1-4 3m17 9L27 4h-4m6 5h6"/>'),
 horse:icon('<path d="M31 26H9c5-5 8-10 7-16l7-7 2 5 4-5 1 6 6 10-4 4-8-5-4 3m10-8h-.4M8 20c4-7-1-8 11-16"/>'),
 dragon:icon('<path d="M12 6 4 4l5 6v3l-5 6 4 3 7-4c6 0-6 8 4 8s3-16 10-16 0 15 10 10M19 2l-4 6-5 2m5-2 6 1L17 12c10 12-1 12 3 14m7-16 2-5 3 4 5-2-3 6M11 14h.5M6 19l-4 5"/>'),
 tank:icon('<rect x="3" y="15" width="34" height="11" rx="5.5"/><path d="M3 15l5-5h22l7 5M10 10l3-5h10l4 5m-2-3h15M12 20h16"/><circle cx="9" cy="20.5" r="3"/><circle cx="31" cy="20.5" r="3"/>'),
 car:icon('<path d="m2 20 1-6 7-2 6-5h9l7 6 7 2 1 5h-5m-9 0H15m-9 0H2m9-8 21 1m-13-6 1 6"/><circle cx="10.5" cy="20" r="4.5"/><circle cx="30.5" cy="20" r="4.5"/>'),
};
export const style=`
body.riding main,body.riding #restore{display:none!important}
#rides{position:fixed;inset:0;z-index:48;pointer-events:none;--edge:max(22px,var(--gap));--cream:#fff7df;--accent:#f7d79f;color:var(--cream);font-size:14px;background:linear-gradient(180deg,#0819184d,transparent 21%,transparent 72%,#09161482);text-shadow:0 2px 8px #06141142}
#rides [hidden],#rides[hidden]{display:none!important}
#rides button{color:inherit;box-sizing:border-box;touch-action:none;user-select:none;-webkit-user-select:none;font:inherit;pointer-events:auto;gap:6px;line-height:1.25;white-space:nowrap}
#rides kbd{font:500 11px/1 system-ui;color:#f9e2b8;border:1px solid #f8ead85e;border-radius:4px;padding:4px 5px;letter-spacing:.025em}
#rides .r-tools{position:absolute;top:max(4.5vh,env(safe-area-inset-top));right:max(var(--edge),env(safe-area-inset-right));display:flex;gap:8px}
#rides .r-pill{font-size:13px;border-radius:99px;min-height:41px;padding:9px 15px}
#rides button.r-primary{background:var(--cream);color:#302712;font-size:16px;font-weight:600;letter-spacing:.08em;border-radius:99px;padding:0 24px;height:58px;gap:11px;border:1px solid #fff9e0}
#rides .r-primary:hover,#rides button.r-primary:focus-visible{background:var(--accent)}
#rides .r-primary svg{width:24px}
#rides button:disabled{opacity:.55;cursor:default}
#rides .r-title{position:absolute;left:max(var(--edge),env(safe-area-inset-left));top:max(4.5vh,env(safe-area-inset-top))}
#rides .r-title h2{font-size:clamp(30px,4.2vw,69px);text-shadow:0 2px 11px #0e212687}
#rides .r-title p{display:flex;align-items:center;gap:10px;margin:12px 0;color:#fffaee;font-weight:500;letter-spacing:.14em;text-shadow:0 1px 8px #102724}
#rides .r-title p:before{content:"";width:27px;height:1px;background:#fff7dfbf}
#rides .r-preview{position:absolute;left:50%;bottom:max(5.4vh,env(safe-area-inset-bottom));transform:translateX(-50%);display:grid;justify-items:center;gap:15px;max-width:calc(100vw - var(--edge)*2)}
#rides .r-preview>p{font-size:13px;margin:0;color:#fffaf2;letter-spacing:.08em;text-shadow:0 1px 6px #071412,0 2px 12px #071412}
#rides .r-board{display:flex;align-items:center;gap:18px;border-radius:44px;padding:9px 11px}
#rides .r-list{display:flex;align-items:center;gap:2px}
#rides [data-ride]{display:flex;flex-direction:column;width:clamp(84px,9vw,110px);height:65px;gap:3px;border-radius:34px;font-size:13px;transition:background-color .18s,color .18s}
#rides [data-ride] svg{width:34px;height:25px;stroke-width:1.78}
#rides [data-ride][aria-pressed=true]{box-shadow:inset 0 0 0 1px #e4c18ea8;color:#fff0c3;background:#f5d6a029}
#rides .r-meter{position:absolute;left:max(var(--edge),env(safe-area-inset-left));top:max(4.5vh,env(safe-area-inset-top));padding:13px 17px 15px;min-width:144px;box-sizing:border-box;border-radius:21px;display:grid;gap:3px;font:12px/1.45 system-ui;letter-spacing:.06em;font-variant-numeric:tabular-nums;overflow:hidden}
#rides .r-meter>div{display:flex;align-items:baseline;gap:7px}
#rides .r-meter output{font-size:34px;letter-spacing:-.02em;line-height:1.1;font-weight:550}
#rides .r-meter strong{font-weight:500;font-size:13px}
#rides .r-meter small{font-size:12px;margin-left:auto;color:var(--accent)}
#rides .r-meter span{font-size:12px;letter-spacing:0;opacity:.87}
#rides .r-meter i{position:absolute;left:0;bottom:0;width:100%;height:3px;background:#f4c067;transform:scaleX(var(--power));transform-origin:left}
#rides .r-stick{position:absolute;left:max(var(--edge),env(safe-area-inset-left));bottom:max(5.5vh,env(safe-area-inset-bottom));display:grid;place-items:center;width:120px;height:120px;border-radius:100%;cursor:grab;touch-action:none;background:#162b2c59;border:1px solid #fffcda96;box-shadow:inset 0 0 22px #0f1e211e;backdrop-filter:none}
#rides .r-stick:active{transform:none}
#rides .r-stick svg{position:absolute;width:85%;height:85%;opacity:.77}
#rides .r-stick span{box-sizing:border-box;border-radius:100%;width:47px;height:47px;background:#fff9e1df;border:1px solid #fefcf0;box-shadow:0 2px 7px #18252228}
#rides .r-touch{position:absolute;bottom:max(5.5vh,env(safe-area-inset-bottom));right:max(var(--edge),env(safe-area-inset-right));display:flex;align-items:flex-end;gap:9px}
#rides .r-touch>div{display:grid;grid-template-columns:auto auto;gap:9px}
#rides .r-touch button[data-action^=fast]{border:1px solid #f8d28e;color:#ffe7b5}
#rides .r-touch button[data-action^=fast][aria-pressed=true]{color:#382418}
#rides .r-touch button{width:57px;height:57px;flex-direction:column;gap:2px;border-radius:100%;font-size:12px}
#rides .r-touch button svg{width:19px;height:19px}
#rides .r-touch [aria-pressed=true]{background:#fff7e6eb;color:#352617;transform:scale(.94)}
#rides .r-touch button[data-action=boost]{width:73px;height:73px;border:1px solid #fde4ad;color:#fff0cc;font-size:14px}
#rides .r-touch button[data-action=boost][aria-pressed=true]{background:var(--accent);color:#402913}
#rides .r-hint,#rides .r-callout{position:absolute;left:50%;transform:translateX(-50%);text-align:center;line-height:1.7;letter-spacing:.055em;border-radius:32px;padding:9px 18px;max-width:60vw;box-sizing:border-box;pointer-events:none}
#rides .r-hint{bottom:max(5.5vh,env(safe-area-inset-bottom));font-size:13px;white-space:nowrap;color:#fffdf4;text-shadow:0 1px 4px #0d201d,0 2px 12px #0d201d}
#rides .r-callout{top:17%;font-size:13px;color:#fff7df}
#rides button.r-clouds{background:var(--cream);color:#402917}
#rides .r-clouds:hover{background:var(--accent)}
@media(max-width:1080px){#rides .r-hint{display:none}}
@media(max-width:760px),(max-height:510px){
 #rides{--edge:16px}
 #rides .r-title p{font-size:12px;gap:7px;letter-spacing:.035em;margin-top:6px}
 #rides .r-pill{font-size:12px;padding:7px 12px;min-height:38px}
 #rides .r-title,#rides .r-tools,#rides .r-meter{top:max(16px,env(safe-area-inset-top))}
 #rides .r-meter{padding:9px 12px 11px;gap:2px;min-width:122px}
 #rides .r-meter output{font-size:25px}
 #rides .r-tools{gap:5px}
 #rides kbd{display:none}
 #rides .r-stick{width:98px;height:98px}
 #rides .r-stick span{width:39px;height:39px}
 #rides .r-touch{gap:6px}
 #rides .r-touch>div{gap:6px}
 #rides .r-touch button{width:48px;height:48px}
 #rides .r-touch button[data-action=boost]{width:60px;height:60px}
 #rides .r-preview{gap:10px;width:100%}
 #rides .r-board{width:100%;gap:7px;padding:6px 7px;box-sizing:border-box;justify-content:space-between;border-radius:34px}
 #rides .r-list{flex:1}
 #rides [data-ride]{width:20%;height:52px;gap:3px;font-size:12px}
 #rides [data-ride] svg{width:29px;height:21px}
 #rides button.r-primary{font-size:14px;padding:0 15px;gap:5px;height:48px}
 #rides .r-preview>p{font-size:12px}
}
@media(max-width:570px){
 #rides .r-preview{bottom:max(14px,env(safe-area-inset-bottom))}
 #rides .r-board{flex-direction:column;gap:8px;padding:7px;border-radius:24px;max-width:405px}
 #rides .r-list,#rides button.r-primary{width:100%}
 #rides [data-ride]{border-radius:19px}
 #rides button.r-primary{height:43px}
 #rides .r-title h2{font-size:32px}
 #rides .r-title p{margin-top:8px}
 #rides .r-tools{display:grid;grid-template-columns:1fr 1fr}
 #rides .r-tools:has(.r-swap[hidden]){display:flex}
 #rides .r-clouds{grid-area:2/1/3/3}
 #rides .r-callout{top:max(123px,19%);max-width:85vw;width:max-content}
}
@media(max-height:510px){
 #rides .r-stick,#rides .r-touch,#rides .r-preview{bottom:max(12px,env(safe-area-inset-bottom))}
 #rides .r-preview>p{display:none}
 #rides .r-meter{gap:0}
 #rides .r-stick{width:89px;height:89px}
 #rides .r-callout{top:auto;bottom:10%;max-width:40vw;font-size:12px}
}
#rides .r-venues{position:absolute;right:max(var(--edge),env(safe-area-inset-right));top:calc(max(4.5vh,env(safe-area-inset-top)) + 51px);display:flex;gap:8px}
#rides .r-weapons{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(max(5.5vh,env(safe-area-inset-bottom)) + 43px);display:grid;justify-items:center;gap:9px;color:#fff9e7}
#rides .r-keys,#rides .r-telemetry{display:flex;align-items:center;gap:7px}
#rides .r-telemetry{border-radius:24px;background:#091b20aa;padding:6px 12px;line-height:1.4;font-size:12px;white-space:nowrap;letter-spacing:.04em;font-variant-numeric:tabular-nums;pointer-events:none}
#rides .r-telemetry i{height:11px;width:1px;background:#fffbdf55}
#rides .r-results{color:#ffde9d}
#rides button[data-goto=fire]{background:linear-gradient(to right,#ffe8b9 var(--reload),#fffbddf2 var(--reload));min-width:107px;color:#372610;border:1px solid #fff6d3;font-weight:600}
#rides button[data-goto=fire] kbd{color:inherit;border-color:#52381955}
#rides button[data-goto=fire].loading{background:linear-gradient(to right,#f8e2bc var(--reload),#b3a795 var(--reload));cursor:progress}
#rides .r-reticle{position:absolute;left:50%;top:43%;width:29px;height:29px;transform:translate(-50%,-50%);border-radius:50%;border:1.5px solid currentColor;color:#fffae5db;filter:drop-shadow(0 1px 3px #13110d);transition:color .13s;pointer-events:none}
#rides .r-reticle b,#rides .r-reticle::after,#rides .r-reticle::before{position:absolute;left:50%;top:50%;content:"";transform:translate(-50%,-50%);background:currentColor}
#rides .r-reticle b{height:3px;width:3px;border-radius:50%}
#rides .r-reticle::before{width:44px;height:1px;background:linear-gradient(to right,currentColor 24%,transparent 24% 76%,currentColor 76%)}
#rides .r-reticle::after{width:1px;height:44px;background:linear-gradient(to bottom,currentColor 24%,transparent 24% 76%,currentColor 76%)}
#rides .r-reticle.locked{color:#ffe069;outline:1px solid #ffda5275;outline-offset:4px}
#rides[data-id=dragon] .r-reticle.locked{color:#8ffff0;outline-color:#9affdfb0}
#rides .r-list [data-ride]{min-width:0}
@media(max-width:1080px){#rides .r-weapons{bottom:max(5.5vh,env(safe-area-inset-bottom))}}
@media(max-width:760px),(max-height:510px){
 #rides .r-venues{top:calc(max(16px,env(safe-area-inset-top)) + 44px);gap:6px}
 #rides .r-weapons{bottom:12px;gap:6px}
 #rides .r-meter strong{font-size:12px}
 #rides .r-meter span,#rides .r-meter small{font-size:11px}
 #rides .r-list{display:grid;grid-template-columns:repeat(6,minmax(0,1fr))}
 #rides .r-list [data-ride]{width:100%;font-size:12px;letter-spacing:0;padding:2px}
 #rides .r-telemetry{font-size:11px;padding:5px 9px}
 #rides button[data-goto=fire]{min-width:76px}
 #rides .r-hint{display:none}
}
@media(max-width:620px){
 #rides .r-weapons{bottom:calc(max(5.5vh,env(safe-area-inset-bottom)) + 119px)}
 #rides .r-venues{top:calc(max(16px,env(safe-area-inset-top)) + 87px)}
 #rides .r-title h2{font-size:clamp(22px,6.4vw,32px)}
 #rides .r-list [data-ride]{font-size:11px}
 #rides .r-callout{top:max(150px,21%)}
 #rides .r-meter{min-width:115px;padding:8px 10px}
 #rides .r-meter>div{gap:4px}
 #rides .r-meter output{font-size:22px}
}
@media(max-width:360px){
 #rides .r-title p{font-size:10px}
 #rides .r-venues .r-pill,#rides .r-tools .r-pill{padding:6px 8px}
 #rides .r-meter strong{max-width:65px}
}
@media(max-height:510px) and (min-width:621px){
 #rides .r-venues{top:61px}
 #rides .r-weapons{bottom:max(11px,env(safe-area-inset-bottom))}
 #rides .r-combat~.r-callout{top:10%;bottom:auto}
}
@media(max-width:620px) and (max-height:565px){
 #rides .r-weapons{bottom:5px}
 #rides .r-touch{bottom:5px;right:6px;gap:4px}
 #rides .r-touch button{width:41px;height:41px;padding:3px;font-size:10px}
 #rides .r-touch button[data-action=boost]{width:43px;height:43px;font-size:11px}
 #rides .r-stick{width:70px;height:70px;left:7px;bottom:5px}
 #rides .r-keys button.r-pill{padding:6px 8px}
 #rides .r-venues{top:99px}
 #rides .r-telemetry{position:absolute;bottom:150%}
}
@media(min-width:621px){
 #rides[data-id="jet"] .r-combat~.r-callout{top:max(4vh,env(safe-area-inset-top));bottom:auto;white-space:nowrap}
}
@media(max-width:620px){
 #rides[data-id="jet"] .r-combat~.r-callout{top:auto;bottom:calc(max(5.5vh,env(safe-area-inset-bottom)) + 204px);padding:5px 10px;font-size:11px}
}
`;
