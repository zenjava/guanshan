export const compassStyle=`
#shanhe-map {
  --gilt:#ead6a5;
  --paper:#fcf5d9;
  --r:clamp(14px,3vw,56px);
  position:fixed;inset:0;z-index:133;
  display:grid;grid-template-rows:auto minmax(0,1fr) auto;
  padding:max(14px,env(safe-area-inset-top)) max(var(--r),env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(var(--r),env(safe-area-inset-left));
  isolation:isolate;
  color:var(--paper);background:radial-gradient(ellipse at 51% 41%,#224d45 0%,#142f2c 67%,#0e2625 100%);
  user-select:none;touch-action:manipulation;
}
#shanhe-map[hidden],#shanhe-beacons[hidden],#shanhe-beacons i[hidden]{display:none!important}
#shanhe-map button{white-space:nowrap;touch-action:manipulation}
#shanhe-map .aw-top,#shanhe-map .aw-foot,#shanhe-map .aw-title,#shanhe-map .aw-mode,#shanhe-map .aw-rides{
  display:flex;align-items:center;gap:13px
}
#shanhe-map .aw-top,#shanhe-map .aw-foot{position:relative;justify-content:space-between;min-height:clamp(56px,9vh,88px);z-index:1}
#shanhe-map .aw-title strong{font:clamp(33px,3.5vw,54px)/1 brush,serif;letter-spacing:.06em;color:#fff7e5}
#shanhe-map .aw-title b{writing-mode:vertical-rl;border-radius:4px;transform:rotate(5deg);padding:4px 2px 4px 3px;background:#ae4934;font:14px/1 brush,serif;letter-spacing:.1em;color:#fff0d4;box-shadow:inset 0 0 0 2px #a83c29,inset 0 0 0 3px #fdd4a3;}
#shanhe-map .aw-mode{position:absolute;left:50%;transform:translateX(-50%);gap:4px;border:1px solid #a4c8a957;border-radius:36px;padding:4px;background:#09231f80}
#shanhe-map .aw-mode button,#shanhe-map .aw-rides button,#shanhe-map .aw-entry,#shanhe-map .aw-close{
  min-height:39px;padding:0 19px;letter-spacing:.1em;gap:8px;font-size:14px;border-radius:32px
}
#shanhe-map .aw-mode button[aria-pressed="true"]{background:#f2e4bc;color:#19352d}
#shanhe-map button:hover{background-color:#d7dda11f}
#shanhe-map button svg{flex-shrink:0;width:21px;height:21px;stroke-width:1.52}
#shanhe-map .aw-close{width:42px;height:42px;border:1px solid #ead7a784;padding:0}
#shanhe-map .aw-body{position:relative;min-height:0;width:100%;margin:5px 0;isolation:isolate;
  box-shadow:0 0 1px 1px #f8dda832,inset 0 0 0 1px #c0cba41a;background:#12312c3d
}
#shanhe-map .aw-body:before{content:"";position:absolute;inset:-1px;pointer-events:none;z-index:1;
  --edge:linear-gradient(#e0c491,#e0c491);
  background:var(--edge) 0 0/16px 2px,var(--edge) 0 0/2px 16px,var(--edge) 0 100%/16px 2px,var(--edge) 0 100%/2px 16px,var(--edge) 100% 100%/16px 2px,var(--edge) 100% 100%/2px 16px,var(--edge) 100% 0/16px 2px,var(--edge) 100% 0/2px 16px;
  background-repeat:no-repeat;opacity:.72
}
#shanhe-map .aw-ink,#shanhe-map .aw-pins{position:absolute;inset:0;width:100%;height:100%}
#shanhe-map .aw-ink{stroke:none;fill:none;pointer-events:none;overflow:hidden}
#shanhe-map .aw-lead{pointer-events:visiblePainted;cursor:pointer}
#shanhe-map .aw-lead:is(:hover,.aw-lit) path+path{stroke-width:1.85;opacity:1}
#shanhe-map .aw-lead:is(:hover,.aw-lit) circle:first-of-type{stroke-width:2.88;fill:#fff7d2}
#shanhe-map .aw-pins{pointer-events:none}
#shanhe-map .aw-pins button{
  --dye:var(--gilt);position:absolute;display:flex;justify-content:center;
  transform:translate(-50%,-50%);padding:7px 15px;min-height:44px;line-height:1.1;gap:7px;
  border:1px solid transparent;border-radius:5px;
  background:linear-gradient(90deg,#102c2900,#102c29f7 14%,#102c29f7 87%,#102c2900);
  color:var(--paper);text-shadow:0 2px 3px #0d2722,0 0 5px #0d2722;
  transition:color .18s,background .18s,border-color .18s;
}
#shanhe-map .aw-pins .aw-home{--dye:#fba97c}
#shanhe-map .aw-pins .aw-aqua{--dye:#a6edda}
#shanhe-map .aw-pins .aw-snow{--dye:#d1ecfa}
#shanhe-map .aw-pins .aw-jasper{--dye:#b6deab}
#shanhe-map .aw-pins button:hover,#shanhe-map .aw-pins button:focus-visible{
  color:white;border-color:var(--dye);background:#193c36
}
#shanhe-map .aw-pins button:active{background:#306151}
#shanhe-map .aw-pins span{display:grid;text-align:center;gap:4px}
#shanhe-map .aw-pins b{font:clamp(22px,1.88vw,34px)/1.05 brush,serif;letter-spacing:.06em}
#shanhe-map .aw-pins small{color:var(--dye);font:clamp(11px,.94vw,16px)/1.25 "PingFang SC","Microsoft Yahei",sans-serif;letter-spacing:.06em}
#shanhe-map .aw-needle{position:absolute;right:0;top:50%;height:6px;width:6px;margin-top:-3px;transform:rotate(45deg);background:var(--dye);box-shadow:0 0 0 2px #19362f,0 0 0 3px var(--dye)}
#shanhe-map .aw-pins button[data-side="l"] .aw-needle{left:0;right:auto}
#shanhe-map .aw-wind{position:absolute;top:4%;left:3%;width:clamp(33px,4.3vw,68px);color:#dfc894;pointer-events:none}
#shanhe-map .aw-wind svg{display:block;width:100%;height:auto;font:17px brush,serif;stroke-width:1.2}
#shanhe-map .aw-scale{position:absolute;bottom:4.7%;left:4%;color:#c9d2b5;border:1px solid currentColor;border-top:none;line-height:8px;font:12px/1.1 sans-serif;padding-bottom:5px;white-space:nowrap;text-align:center;pointer-events:none;}
#shanhe-map .aw-foot{padding-top:9px;font-size:13px;letter-spacing:.09em;color:#d0dcbf}
#shanhe-map .aw-use,#shanhe-map .aw-intent{display:flex;align-items:center;gap:14px}
#shanhe-map .aw-intent{flex-shrink:0;gap:2px;padding:3px;border:1px solid #b9dfc264;border-radius:34px;background:#09231f91}
#shanhe-map .aw-intent button{min-height:36px;gap:6px;letter-spacing:.05em;font-size:14px;border-radius:30px;padding:0 14px;color:var(--paper)}
#shanhe-map .aw-intent button svg{width:18px;height:18px}
#shanhe-map .aw-intent button[aria-pressed=true]{background:#f2e4bc;color:#19352d}
#shanhe-map .aw-intent [data-intent=drop][aria-pressed=true]{background:#b4ebd3;color:#10352e}
#shanhe-map .aw-tip{max-width:13em;color:#cedfcd;line-height:1.4}
#shanhe-map.aw-dropping .aw-tip{color:#bcf6d9}
#shanhe-map .aw-reach{display:none;stroke:#b6edd6;fill:#8ae9c30a;stroke-width:1.3;stroke-opacity:.7;stroke-dasharray:4 5;pointer-events:none}
#shanhe-map.aw-dropping .aw-reach{display:block}
#shanhe-map.aw-dropping .aw-body,#shanhe-map.aw-dropping .aw-pins button,#shanhe-map.aw-dropping .aw-lead{cursor:crosshair}
#shanhe-map.aw-dropping .aw-pins button:is(:hover,:focus-visible){border-color:#a8e1c4;box-shadow:0 0 12px #7ddcb43a;background:#1e5245}
#shanhe-map.aw-dropping .aw-needle{background:#bcf6d9;transform:rotate(45deg) scale(1.25)}
#shanhe-map .aw-entry.aw-raft{border-color:#bcefd98f;color:#bcf6d9}
#shanhe-map .aw-entry.aw-raft svg{color:inherit}
#shanhe-map .aw-rides{gap:8px;color:var(--paper)}
#shanhe-map .aw-rides>span{display:flex;align-items:center;gap:9px;color:var(--gilt);margin-right:6px}
#shanhe-map .aw-rides button,#shanhe-map .aw-entry{color:var(--paper);border:1px solid #d0dda85c;font-size:13px;min-height:37px;padding:0 16px}
#shanhe-map .aw-rides button svg{width:11px;height:11px}
#shanhe-map .aw-entry svg{width:19px;height:19px;color:var(--gilt)}
#shanhe-map .aw-pins.aw-tight b{font-size:19px}
#shanhe-map .aw-pins.aw-tight button{padding:5px 10px}
#shanhe-map .aw-pins.aw-tight small{font-size:10px;letter-spacing:0}
#shanhe-map .aw-pins.aw-tight .aw-needle{width:4px;height:4px}
#shanhe-map .aw-pins.aw-tiny b{font-size:17px}
#shanhe-map .aw-pins.aw-tiny small{display:none}
#shanhe-beacons{position:fixed;inset:0;z-index:4;pointer-events:none;overflow:hidden}
body.clean #shanhe-beacons,body:not(.flying) #shanhe-beacons,body.jumping #shanhe-beacons,body.struck #shanhe-beacons{display:none}
#shanhe-beacons i{display:flex;align-items:center;gap:7px;position:absolute;top:0;left:0;padding:5px 11px;border-radius:16px;background:linear-gradient(90deg,#122c2bae,#122c2b82);white-space:nowrap;color:#fffae9;font:13px/1.3 "PingFang SC",sans-serif;text-shadow:0 1px 3px #17302d;transition:transform .105s linear;will-change:transform}
#shanhe-beacons i:before{content:"";width:5px;height:5px;transform:rotate(45deg);border:1px solid #ffe6a7;box-shadow:0 0 0 1px #0003;background:#ffd87578}
#shanhe-beacons small{font-size:11px;letter-spacing:.02em;color:#f3dfb4;font-variant-numeric:tabular-nums}
@media(max-width:1190px){
  #shanhe-map .aw-use{flex-direction:column;gap:4px}
  #shanhe-map .aw-tip{letter-spacing:.04em;font-size:12px;max-width:16em}
  #shanhe-map .aw-intent button{padding:0 11px;min-height:33px;font-size:13px}
}
@media(max-width:810px){
  #shanhe-map .aw-foot{display:grid;grid-template-columns:1fr auto;gap:8px}
  #shanhe-map .aw-use{flex-direction:row;grid-column:1/-1;justify-content:space-between;gap:8px}
  #shanhe-map .aw-tip{text-align:right}
  #shanhe-map .aw-intent button{min-height:36px}
  #shanhe-map .aw-mode button{padding:0 13px;min-height:35px;font-size:13px;letter-spacing:.02em}
}
@media(max-width:580px){
  #shanhe-map .aw-intent button{padding:0 9px;gap:4px}
  #shanhe-map .aw-intent button svg{display:none}
  #shanhe-map .aw-tip{max-width:8em;letter-spacing:0}
  #shanhe-map{--r:12px;padding-top:max(10px,env(safe-area-inset-top));padding-bottom:max(12px,env(safe-area-inset-bottom))}
  #shanhe-map .aw-title{gap:5px}
  #shanhe-map .aw-title strong{font-size:26px}
  #shanhe-map .aw-title b{font-size:11px}
  #shanhe-map .aw-mode{position:static;transform:none;gap:0;padding:3px}
  #shanhe-map .aw-mode button{min-height:33px;font-size:13px;padding:0 12px}
  #shanhe-map .aw-mode button svg{display:none}
  #shanhe-map .aw-close{width:35px;height:35px;min-height:35px}
  #shanhe-map .aw-top,#shanhe-map .aw-foot{gap:5px}
  #shanhe-map .aw-rides{gap:5px}
  #shanhe-map .aw-rides button,#shanhe-map .aw-entry{font-size:12px;gap:3px;padding:0 10px;min-height:35px;letter-spacing:.01em}
  #shanhe-map .aw-rides>span{gap:4px;letter-spacing:.01em;font-size:12px;margin-right:3px}
  #shanhe-map .aw-rides button svg,#shanhe-map .aw-rides>span svg,#shanhe-map .aw-entry svg{display:none}
  #shanhe-map .aw-scale{font-size:10px}
  #shanhe-beacons i{font-size:11px}
}
@media(max-width:382px){
  #shanhe-map .aw-intent button{padding:0 8px;font-size:12px;gap:4px}
  #shanhe-map .aw-tip{font-size:11px;letter-spacing:0}
  #shanhe-map .aw-title b{display:none}
  #shanhe-map .aw-mode button{padding:0 8px}
  #shanhe-map .aw-rides button,#shanhe-map .aw-entry{padding:0 7px}
  #shanhe-map .aw-rides{gap:3px}
}
@media(max-height:502px){
  #shanhe-map{padding-top:max(4px,env(safe-area-inset-top));padding-bottom:max(5px,env(safe-area-inset-bottom))}
  #shanhe-map .aw-top,#shanhe-map .aw-foot{min-height:41px;gap:8px}
  #shanhe-map .aw-title strong{font-size:26px}
  #shanhe-map .aw-title b{font-size:11px}
  #shanhe-map .aw-mode{padding:2px}
  #shanhe-map .aw-mode button{min-height:31px}
  #shanhe-map .aw-close{min-height:32px;width:32px;height:32px}
  #shanhe-map .aw-rides button,#shanhe-map .aw-entry{min-height:31px}
  #shanhe-map .aw-foot{padding-top:5px}
  #shanhe-map .aw-pins small{display:none}
  #shanhe-map .aw-pins button{padding-top:2px;padding-bottom:2px;min-height:32px}
  #shanhe-map .aw-wind{width:32px}
  #shanhe-map .aw-scale{font-size:10px}
  #shanhe-map .aw-intent button{min-height:30px;padding:0 10px}
}
@media(min-width:620px) and (max-width:890px) and (max-height:502px){
  #shanhe-map .aw-foot{display:flex;gap:4px}
  #shanhe-map .aw-use{flex-direction:column;gap:3px}
  #shanhe-map .aw-tip{font-size:11px}
  #shanhe-map .aw-rides{gap:4px}
  #shanhe-map .aw-rides button,#shanhe-map .aw-entry{font-size:12px;gap:4px;padding:0 9px}
  #shanhe-map .aw-rides>span{margin:0;letter-spacing:.03em;font-size:12px}
  #shanhe-map .aw-rides button svg,#shanhe-map .aw-rides>span svg{display:none}
}
`;
