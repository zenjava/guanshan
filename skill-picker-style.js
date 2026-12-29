export const skillPickerStyle=`
#spell-picker{
 --gilt:#e8c991;--silk:#faf4df;--jade:#97e6cf;--muted:#b7cac5;
 color:var(--silk);position:fixed;max-width:calc(100vw - 20px);width:846px;
 max-height:calc(100dvh - 26px);overflow:auto;overscroll-behavior:contain;touch-action:pan-y;
 margin:auto;border:1px solid #f5e2bc63;background:radial-gradient(ellipse at 100% 0,#2b5052,transparent 64%),#0e232a;
 border-radius:21px;padding:0;box-shadow:0 25px 100px #04191988,inset 0 0 0 4px #0e21246b;pointer-events:auto;
 font:14px/1.45 "PingFang SC","Noto Sans SC",system-ui,sans-serif;text-align:left;
 font-variant-numeric:tabular-nums;letter-spacing:.025em;
}
#spell-picker::backdrop{background:linear-gradient(180deg,#04171c63,#04121acc);backdrop-filter:blur(6px)}
#spell-picker:not([open]),#spell-picker [hidden],#spell-dock[hidden],#spell-dock button[hidden]{display:none!important}
#spell-picker *{box-sizing:border-box}
#spell-picker button,#spell-dock button{font:inherit;cursor:pointer;pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#spell-picker kbd,#spell-dock kbd{padding:1px 5px;border:1px solid #fff5;border-radius:5px;font:12px system-ui;letter-spacing:0}
#spell-picker button:focus-visible,#spell-dock button:focus-visible{outline:2px solid #f7d898;outline-offset:2px}
#spell-picker header,#spell-picker footer{display:flex;align-items:center;gap:13px;padding:18px 24px}
#spell-picker header{position:static;justify-content:flex-start;border-bottom:1px solid #d4eed422}
#spell-picker header h2{font:clamp(29px,4vw,41px)/1.18 brush,serif;letter-spacing:.09em;color:#ffe7b3;margin:0}
#spell-picker header span,#spell-picker footer{color:var(--muted);font-size:13px}
#spell-picker header button{margin-left:auto;border-radius:50%;width:36px;height:36px;background:#ffffff12;border:1px solid #d4eed43d;color:#ffefc9}
#spell-picker header button:hover{background:#ffffff24}
#spell-picker .sp-body{display:grid;grid-template-columns:1.56fr 1fr;gap:22px;padding:21px 23px}
#spell-picker .sp-options{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
#spell-picker .sp-blades{display:flex;align-items:center;gap:8px;padding:12px 23px 0;font-size:13px;color:var(--gilt)}
#spell-picker .sp-blades button{background:#ffe9b509;border:1px solid #efd2a854;border-radius:9px;
 display:flex;align-items:center;justify-content:center;gap:6px;color:#fff2d6;min-height:37px;flex:1;white-space:nowrap}
#spell-picker .sp-blades button::before{content:'';width:3px;height:15px;transform:rotate(36deg);
 background:linear-gradient(#fcfadd,#76dabf 60%,#ffe29f 60%,#ffe29f 80%,#6c8f87 80%);border-radius:2px}
#spell-picker .sp-blades button:disabled{cursor:wait;opacity:.61}
#spell-picker .sp-blades button:enabled:hover{background:#edc58430}
#spell-picker .sp-option{min-width:0;position:relative;display:flex;justify-content:flex-start;gap:8px;align-items:center;
 text-align:left;height:65px;color:#f7efd8;background:#d7ffff0c;padding:5px 7px;border:1px solid #b8f6ea26;border-radius:11px;letter-spacing:.02em}
#spell-picker .sp-option:hover{background:#ffffff17}
#spell-picker .sp-option[aria-pressed=true]{background:#f4d79513;border-color:var(--gilt);box-shadow:inset 0 0 10px #ffeab719}
#spell-picker .sp-option b{min-width:0;font-size:14px;font-weight:550;white-space:nowrap}
#spell-picker .sp-option small{display:block;font-size:11px;color:#aebfbd;font-weight:400;margin-top:3px;line-height:1.2}
#spell-picker .sp-option[data-state=book] small{color:#f7cb78}
#spell-picker .sp-option[data-state=using] small{color:var(--jade)}
#spell-picker .sp-option[data-state=using]:after{content:"";width:6px;height:6px;border-radius:6px;background:#a9ffde;position:absolute;right:7px;top:7px}
#spell-picker .sp-option[data-state=locked]{color:#b2c1c0}
#spell-picker .sp-option[data-state=locked] svg{color:#97b3b2;opacity:.64}
#spell-picker .sp-art,#spell-dock .sp-art{color:var(--gem);width:36px;height:36px;stroke:currentColor;fill:none;stroke-width:1.65;
 stroke-linecap:round;stroke-linejoin:round;flex:none}
#spell-picker .sp-option:not([data-state=locked]) .sp-art{filter:drop-shadow(0 0 6px color-mix(in srgb,currentColor 30%,transparent))}
#spell-picker .sp-focus{position:relative;isolation:isolate;display:flex;flex-direction:column;align-items:center;
 border-radius:16px;overflow:hidden;border:1px solid #d4eed427;padding:18px 19px 17px;text-align:center;
 background:radial-gradient(ellipse at 50% 24%,color-mix(in srgb,var(--gem) 14%,transparent),transparent 56%),linear-gradient(#0c1e29aa,#183337a8)}
#spell-picker .sp-sigil{position:relative;display:grid;place-items:center;color:var(--gem);width:110px;aspect-ratio:1/1}
#spell-picker .sp-sigil:before,#spell-picker .sp-sigil:after{content:'';position:absolute;inset:0;border-radius:50%;border:1px solid;opacity:.42}
#spell-picker .sp-sigil:after{inset:12px;border-radius:8px;transform:rotate(45deg);opacity:.31}
#spell-picker .sp-sigil .sp-art{width:79px;height:79px;filter:drop-shadow(0 1px 9px color-mix(in srgb,currentColor 54%,transparent))}
#spell-picker .sp-focus h3{font:32px/1.15 brush,serif;letter-spacing:.065em;margin:12px 0 4px}
#spell-picker .sp-attribution{color:var(--gilt);font-size:13px}
#spell-picker .sp-focus p{font-size:14px;line-height:1.65;color:#f3eddc;margin:13px 0 12px;max-width:21em}
#spell-picker .sp-state{font-size:12px;color:#c4d6d1;margin:auto 0 9px}
#spell-picker .sp-focus button{width:100%;background:linear-gradient(110deg,#f9e5bf,#e6c18a);border:0;color:#241f17;
 font-weight:650;letter-spacing:.04em;border-radius:22px;min-height:42px;padding:8px 15px}
#spell-picker .sp-focus button:hover{filter:brightness(1.09)}
#spell-picker .sp-focus button:disabled{color:#bdd0cb;background:#d9ede615;cursor:default;filter:none}
#spell-picker footer{border-top:1px solid #d4eed422;padding-block:14px;justify-content:space-between}
#spell-picker footer b{color:#ffdfab;font-weight:500}
#spell-dock{pointer-events:none;display:flex;align-items:center;gap:7px;z-index:12;text-shadow:0 1px 5px #152321}
#gear-dock #spell-dock[data-where=hunt]{grid-area:1/2;align-self:center}
#gear-dock:has(#spell-dock:not([hidden])){grid-template-columns:max-content max-content;align-items:center}
#gear-dock:has(#spell-dock:not([hidden])) #gear-toggle{grid-area:1/1}
#gear-dock:has(#spell-dock:not([hidden])) #gear-help{grid-area:2/1/3/3}
#gear-dock .sp-feedback{position:absolute;left:0;bottom:calc(100% + 7px);border-radius:18px;
 background:#112724ed;color:#fff6de;white-space:nowrap;text-align:center;padding:7px 14px;
 font:12px/1.35 system-ui;letter-spacing:.04em;box-shadow:0 1px 6px #162a211a}
#spell-dock .sp-feedback[hidden]{display:none}
#spell-dock:not([data-where=hunt]) .sp-feedback{display:none}
#spell-dock button{font-size:13px;display:inline-flex;gap:7px;align-items:center;justify-content:center;min-height:40px;
 background:#122a30db;border:1px solid #ffffff60;color:#fff4d7;border-radius:22px;padding:6px 12px;white-space:nowrap}
#spell-dock .sp-art{width:25px;height:25px}
#spell-dock button:hover{background:#254344}
#spell-dock [data-skill-cast]{background:#11212eeb;border-color:var(--gem);color:var(--gem)}
#spell-dock [data-skill-cast][aria-disabled=true]{color:#e3eedf;opacity:.85}
#spell-dock[data-where=ride],#spell-dock[data-where=fly]{position:fixed;z-index:146;left:max(3.5vw,env(safe-area-inset-left));top:calc(max(4.5vh,env(safe-area-inset-top)) + 124px)}
#spell-dock[data-where=fly]{top:36vh;left:var(--gap,22px)}
#spell-dock:not([data-where=hunt]):not([data-where=ride]):not([data-where=fly]){
 position:fixed;right:max(2vw,16px,env(safe-area-inset-right));top:42vh;transform:translateY(-50%);
 z-index:146;align-items:flex-end;flex-direction:column;font:500 14px system-ui}
#spell-dock[data-where=scenic]{left:var(--gap,20px);right:auto!important;align-items:flex-start!important}
body:not(.touring-hills):has(#tour-here:not([hidden])) #spell-dock[data-where=scenic]{
 left:auto;right:max(2vw,16px,env(safe-area-inset-right))!important;align-items:flex-end!important;top:35vh}
#spell-dock i{display:flex}
#spell-dock button:disabled{cursor:wait}
body.clean #spell-dock{visibility:hidden}
@media(pointer:coarse),(max-width:790px){
 #spell-dock kbd{display:none}
 #gear-dock #spell-dock[data-where=hunt]{gap:5px}
 #gear-dock #spell-dock[data-where=hunt] button{height:39px;padding-inline:10px}
}
@media(max-height:620px) and (min-width:761px){
 #gear-dock .sp-feedback{left:calc(100% + 14px);bottom:auto;top:4px}
}
@media(max-height:515px){
 #gear-dock .sp-feedback{left:0;top:calc(100% + 6px);bottom:auto}
 #gear-dock #spell-dock[data-where=hunt] button{height:35px}
}
@media(max-width:439px){
 #gear-dock #spell-dock[data-where=hunt] button{padding-inline:8px}
 #gear-dock #gear-toggle[data-kind]:not([data-kind=none]) .pack{display:none}
}
@media(max-width:379px){
 #gear-dock #spell-dock[data-where=hunt] i{display:none}
 #gear-dock #spell-dock[data-where=hunt] button{padding-inline:7px;letter-spacing:0}
 #gear-dock #gear-toggle{gap:4px;padding-inline:7px}
}
@media(max-height:675px) and (max-width:759px) and (orientation:portrait){
 #gear-dock:has(#spell-dock:not([hidden])){top:max(180px,31vh)}
 #gear-dock .sp-feedback{bottom:auto;left:auto;right:0;top:calc(100% + 6px);font-size:11px}
}
body.gear-in-sight #gear-dock .sp-feedback{left:0;top:calc(100% + 7px);bottom:auto}
@media(max-width:460px){
 body.gear-in-sight #gear-dock:has(#spell-dock:not([hidden])){top:max(67px,calc(env(safe-area-inset-top) + 46px))}
}
@media(max-width:790px),(max-height:680px){
 #spell-picker .sp-body{padding:12px 15px;gap:13px;grid-template-columns:1.5fr 1fr}
 #spell-picker header{padding:10px 16px}
 #spell-picker .sp-option{height:53px;gap:4px;padding:4px}
 #spell-picker .sp-option b{font-size:12px}
 #spell-picker .sp-option .sp-art{width:28px;height:28px}
 #spell-picker .sp-options{gap:4px}
 #spell-picker .sp-sigil{width:69px}
 #spell-picker .sp-sigil .sp-art{width:52px;height:52px}
 #spell-picker .sp-focus{padding:10px}
 #spell-picker .sp-focus h3{font-size:27px;margin:6px 0 4px}
 #spell-picker .sp-focus p{font-size:13px;line-height:1.48;margin:9px 0}
 #spell-picker footer{padding:10px 16px;font-size:12px}
}
@media(min-width:661px) and (max-height:620px){
 #spell-picker .sp-option{height:49px}
 #spell-picker header{padding-block:6px}
 #spell-picker header h2{font-size:30px}
 #spell-picker .sp-blades{padding:7px 15px 0}
 #spell-picker .sp-focus p{margin:6px 0}
}
@media(max-width:790px),(max-height:550px){
 #spell-dock kbd{display:none}
 #spell-dock button{min-height:35px;padding:4px 10px;font-size:12px;gap:4px}
 #spell-dock[data-where=ride]{top:110px;left:max(16px,env(safe-area-inset-left))}
}
@media(max-width:660px){
 #spell-picker .sp-blades{font-size:12px;padding:9px 10px 0;gap:5px}
 #spell-picker .sp-blades button{min-width:0;padding:4px 1px}
 #spell-picker .sp-blades button::before{display:none}
 #spell-picker .sp-body{grid-template-columns:1fr;gap:12px;padding:10px}
 #spell-picker .sp-focus{display:grid;grid-template-columns:70px 1fr;column-gap:11px;text-align:left;border-radius:12px;padding:12px 13px}
 #spell-picker .sp-focus .sp-sigil{grid-row:1/3;width:60px;margin-left:3px}
 #spell-picker .sp-focus h3{margin:0}
 #spell-picker .sp-focus p,#spell-picker .sp-state,#spell-picker .sp-focus button{grid-column:1/-1}
 #spell-picker .sp-focus p{margin:12px 0 7px}
 #spell-picker .sp-state{text-align:center;margin-bottom:6px}
 #spell-picker .sp-option{height:48px}
 #spell-picker .sp-option small{font-size:10px}
 #spell-picker header{gap:6px;padding:10px 12px}
 #spell-picker header span{font-size:11px}
 #spell-picker footer{justify-content:center}
 #spell-picker footer span:first-child{display:none}
 #spell-dock button{padding-inline:8px}
}
@media(max-width:380px){
 #spell-picker .sp-option .sp-art{width:23px;height:23px}
 #spell-picker .sp-option b{font-size:11px}
 #spell-picker .sp-body{padding:8px}
}
@media(max-width:340px){
 #spell-picker .sp-blades{font-size:11px;padding-inline:7px;gap:3px}
 #spell-picker .sp-option{padding:4px;gap:3px}
 #spell-picker .sp-option .sp-art{width:19px;height:19px}
}
@media(max-height:470px){
 #spell-dock:not([data-where=hunt]):not([data-where=ride]):not([data-where=fly]){gap:3px}
 #spell-dock button{min-height:32px;padding:3px 8px}
}
@media(max-height:460px) and (min-width:661px){
 #spell-picker header{padding:6px 15px}
 #spell-picker .sp-option{height:clamp(39px,calc((100dvh - 165px) / 6),44px)}
 #spell-picker .sp-body{padding-block:7px}
 #spell-picker .sp-focus .sp-sigil{width:52px}
 #spell-picker .sp-focus .sp-art{width:43px;height:43px}
 #spell-picker footer{display:none}
}
@media(max-height:434px) and (min-width:661px){
 #spell-picker .sp-focus .sp-sigil{display:none}
 #spell-picker .sp-focus button{min-height:35px;padding-block:6px}
 #spell-picker .sp-focus{padding:6px 10px}
 #spell-picker .sp-focus h3{font-size:24px}
 #spell-picker .sp-option small{margin-top:0}
 #spell-picker .sp-blades button{min-height:32px}
 #spell-picker .sp-options{max-height:calc(100dvh - 136px);overflow:auto}
}
`;

