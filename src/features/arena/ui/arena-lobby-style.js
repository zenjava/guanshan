export const lobbyStyle=`
#match-lobby{
 --cream:#ffedc9;--muted:#b4c9c4;--line:#d3f4ef25;
 padding:clamp(15px,3.1vw,30px);margin:auto;position:fixed;inset:0;width:825px;
 max-width:calc(100vw - 24px);max-height:calc(100dvh - 23px);overflow:auto;overscroll-behavior:contain;
 background:radial-gradient(ellipse at 24% -10%,#284645,transparent 70%),#101f23;
 color:#fcf5e8;border:1px solid #d6e8d644;border-radius:24px;box-shadow:0 28px 100px #00101785;
 font:15px/1.45 "PingFang SC",system-ui,sans-serif;letter-spacing:.025em;text-align:left;
 touch-action:pan-y;pointer-events:auto;box-sizing:border-box;
}
#match-lobby:not([open]){display:none}
#match-lobby::backdrop{background:#03151996;backdrop-filter:blur(6px)}
#match-lobby *{box-sizing:border-box}
#match-lobby button{font:inherit;color:inherit;display:flex;align-items:center;justify-content:center;gap:8px;
 border:1px solid var(--line);background:#dff6ec08;padding:0;pointer-events:auto;cursor:pointer;touch-action:manipulation}
#match-lobby button:hover{background:#dff6ec18}
#match-lobby button:focus-visible{outline:2px solid #ffdb96;outline-offset:3px}
#match-lobby button[aria-pressed=true]{color:var(--cream);background:#ecc17820;border-color:#e8bc72}
#match-lobby .match-top,#match-lobby .match-top>div,#match-lobby .match-bottom,#match-lobby .match-line{display:flex;align-items:center;gap:16px}
#match-lobby .match-top,#match-lobby .match-bottom{justify-content:space-between}
#match-lobby .match-top{margin-bottom:20px;color:var(--muted)}
#match-lobby h2{font:clamp(31px,4vw,45px)/1.08 brush,serif;color:var(--cream);letter-spacing:.04em;margin:0}
#match-lobby .match-close{width:37px;height:37px;border-radius:50%;flex-shrink:0}
#match-lobby .match-places{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
#match-lobby .match-places button{display:block;position:relative;overflow:hidden;min-width:0;border-radius:14px}
#match-lobby .match-places button[aria-pressed=true]{box-shadow:0 0 0 1px #eab968}
#match-lobby .match-places .match-diagram{display:block;width:100%;height:auto;aspect-ratio:1.78;color:var(--ink)}
#match-lobby .map-size{position:absolute;left:7px;top:7px;background:#071419ad;font-size:11px;padding:3px 7px;border-radius:5px;color:#f2f8f3}
#match-lobby .map-title{display:flex;align-items:center;justify-content:space-between;gap:3px;padding:11px 8px;font-size:clamp(12px,2vw,16px);font-weight:600}
#match-lobby .map-title small{background:#03070636;color:var(--ink);border-radius:5px;padding:2px 6px;font-size:12px;font-weight:500}
#match-lobby .match-info{min-height:1.6em;margin:14px 0 13px;font-size:14px;color:#d3e0de}
#match-lobby .match-line{border-top:1px solid var(--line);padding:15px 0}
#match-lobby h3{font:inherit;color:var(--muted);width:85px;margin:0;flex-shrink:0}
#match-lobby .match-line [role=group]{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;flex:1;gap:8px}
#match-lobby .match-line button{height:43px;border-radius:10px;font-weight:550;white-space:nowrap}
#match-lobby .match-characters button{height:auto;min-height:48px;flex-direction:column;gap:1px;padding:4px 5px}
#match-lobby .match-characters strong{font-weight:650}
#match-lobby .match-characters small{font-size:11px;font-weight:450;color:var(--muted)}
#match-lobby .match-line [aria-label=同场人数]{grid-template-columns:repeat(6,minmax(0,1fr)) minmax(87px,1.4fr) minmax(77px,1.15fr)}
#match-lobby .match-bottom{margin-top:6px;padding-top:19px;border-top:1px solid var(--line)}
#match-lobby .match-bottom small{display:block;font-size:12px;color:var(--muted);margin-top:6px}
#match-lobby .match-start{font-size:17px;letter-spacing:.06em;background:var(--cream);color:#292419;
 min-height:51px;border-radius:26px;font-weight:650;width:clamp(166px,28%,220px)}
#match-lobby .match-start:hover{background:#ffd599}
@media(max-width:740px){
 #match-lobby{font-size:14px;padding:17px 12px}
 #match-lobby .match-top{margin-bottom:12px}
 #match-lobby .match-places{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
 #match-lobby .match-places button{border-radius:9px}
 #match-lobby .match-places .match-diagram{height:clamp(49px,11vh,80px)}
 #match-lobby .map-title{justify-content:center;font-size:clamp(12px,3.4vw,15px);padding:8px 0}
 #match-lobby .map-title small,#match-lobby .map-size{display:none}
 #match-lobby .match-info{font-size:12px;min-height:2.65em;margin:9px 0}
 #match-lobby .match-line,#match-lobby .match-bottom{display:grid;gap:9px;grid-template-columns:1fr;padding:11px 0}
 #match-lobby .match-bottom{padding-bottom:0}
 #match-lobby .match-start{width:100%;min-height:45px}
 #match-lobby .match-line [aria-label=同场人数]{grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-flow:row;gap:6px}
 #match-lobby .match-line [aria-label=同场人数] button{font-size:clamp(11px,3.25vw,14px)}
 #match-lobby .match-line button{height:37px}
 #match-lobby .match-characters [role=group]{grid-template-columns:repeat(2,1fr);grid-auto-flow:row}
 #match-lobby .match-rules button{height:auto;min-height:37px;padding:4px 5px;white-space:normal}
 #match-lobby .match-bottom small{font-size:11px}
}
@media(max-height:540px) and (min-width:651px){
 #match-lobby{padding:9px 16px;font-size:13px;border-radius:16px}
 #match-lobby .match-top{margin:0 0 6px}
 #match-lobby .match-top h2{font-size:28px}
 #match-lobby .match-places .match-diagram{height:clamp(46px,19vh,95px)}
 #match-lobby .map-title{padding:4px 11px;font-size:14px}
 #match-lobby .match-info{margin:5px 0;font-size:12px}
 #match-lobby .match-close{height:29px;width:29px}
 #match-lobby .match-line{padding:6px 0}
 #match-lobby .match-line button{height:33px}
 #match-lobby .match-bottom{padding-top:6px;margin:0}
 #match-lobby .match-bottom small{margin-top:1px;font-size:11px}
 #match-lobby .match-start{min-height:39px}
}
`;
