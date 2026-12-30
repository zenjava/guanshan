// Keep the middle of the screen free for the specimen and leave camera input
// with the existing village canvas. Only the buttons and an open sheet catch it.
export const galleryStyle = `
body.botanical main, body.botanical #restore {visibility:hidden!important;pointer-events:none}
body.botanical #spell-dock {display:none!important}
#plant-gallery {
  --paper:#fff9e9;--ink:#1b342b;--soft:#e1eacf;--line:#f6f2d436;
  --edge:clamp(24px,3.65vw,76px);
  --top:max(clamp(20px,4.3vh,48px),env(safe-area-inset-top));
  --bottom:max(clamp(22px,5vh,64px),env(safe-area-inset-bottom));
  position:fixed;inset:0;z-index:25;isolation:isolate;pointer-events:none;
  color:var(--paper);text-shadow:0 2px 10px #051c1399;
  font-variant-numeric:tabular-nums;line-height:1.45;
}
#plant-gallery::before {
  content:"";position:absolute;inset:0;z-index:-1;
  background:linear-gradient(180deg,#0a1d20a6,transparent 22%,transparent 67%,#0d211f94),
    radial-gradient(ellipse 62% 44% at 4% 100%,#081d16ba,transparent);
}
#plant-gallery .pg-veil {
  position:absolute;inset:0;z-index:-1;
  background:radial-gradient(ellipse at 50% 45%,#465741,#172f24 78%);
}
#plant-gallery button {
  min-height:40px;letter-spacing:.055em;gap:7px;border-radius:24px;
  text-shadow:none;white-space:nowrap;line-height:1.25;touch-action:manipulation;
}
#plant-gallery button:focus-visible {outline-offset:1px;outline-color:#f7d08a}
#plant-gallery svg {width:18px;height:18px;flex:none;stroke-width:1.75}
#plant-gallery :is(.pg-bar, .pg-base) {
  position:absolute;left:max(var(--edge),env(safe-area-inset-left));
  right:max(var(--edge),env(safe-area-inset-right));
  display:flex;align-items:center;justify-content:space-between;gap:12px;
}
#plant-gallery .pg-bar {top:var(--top)}
#plant-gallery .pg-brand {display:flex;align-items:center;gap:12px;font:clamp(27px,2.4vw,40px)/1.18 brush,serif;letter-spacing:.055em}
#plant-gallery .pg-brand svg {
  width:31px;height:36px;color:#fff2d6;background:#ae412c;
  transform:rotate(-4deg);padding:3px;stroke-width:1.25;
  border:1px solid;border-radius:4px;box-shadow:0 0 0 2px #a63825;
}
#plant-gallery :is(.pg-nav,.pg-focus,.pg-cameras) {display:flex;align-items:center;gap:9px}
#plant-gallery :is(.pg-bar button,.pg-focus>button,.pg-cameras,.pg-show) {
  border:1px solid #fff9e951;background:#11261fe0;box-shadow:0 2px 12px #0e28151c;
}
#plant-gallery .pg-bar button {padding:0 16px;font-size:13px}
#plant-gallery :is(.pg-bar .pg-mask,.pg-focus>button,.pg-show,.pg-dismiss) {
  width:41px;height:41px;padding:0;
}
#plant-gallery button:hover {background:#38584a;color:#fff}
#plant-gallery .pg-bar .pg-exit {background:var(--paper);color:var(--ink)}
#plant-gallery .pg-exit:hover {background:#f4ebcd}
#plant-gallery .pg-show {
  position:absolute;right:max(var(--edge),env(safe-area-inset-right));
  top:var(--top);opacity:.72;
}
#plant-gallery .pg-show:hover {opacity:1}
#plant-gallery.pg-quiet::before,#plant-gallery.pg-quiet :is(.pg-bar,.pg-base) {display:none}
#plant-gallery .pg-base {bottom:var(--bottom);align-items:flex-end}
#plant-gallery .pg-note {min-width:0;max-width:min(47vw,555px);text-wrap:pretty}
#plant-gallery .pg-mark {display:flex;align-items:center;gap:12px;font-size:13px;letter-spacing:.125em}
#plant-gallery .pg-mark b {font:italic 22px/1 Georgia,serif;letter-spacing:.02em}
#plant-gallery .pg-mark small {font:14px/1 Georgia,serif;color:var(--soft);margin-left:-7px}
#plant-gallery .pg-mark i {width:42px;height:1px;background:#fff8d28a}
#plant-gallery .pg-name {display:flex;align-items:center;gap:17px;margin:12px 0 10px}
#plant-title {font:400 clamp(44px,4.15vw,76px)/1.1 brush,serif;letter-spacing:.045em;margin:0 0 0 -2px}
#plant-gallery .pg-count {font-size:14px;letter-spacing:.07em;border-left:1px solid #fff9;padding:0 0 0 15px}
#plant-gallery .pg-note p {margin:0;letter-spacing:.07em;line-height:1.75;text-shadow:0 1px 5px #021c14}
#plant-gallery .pg-navhelp {display:block;margin-bottom:13px;text-align:center;font-size:12px;letter-spacing:.09em}
#plant-gallery .pg-cameras {gap:0;padding:4px;border-radius:30px}
#plant-gallery .pg-cameras button {font-size:14px;min-height:36px;padding:0 17px}
#plant-gallery .pg-cameras button[aria-pressed=true] {color:var(--ink);background:var(--paper);font-weight:500}
#plant-gallery .pg-focus>button svg {width:21px;height:21px}
#plant-gallery .pg-sheets {position:absolute;inset:0;pointer-events:auto;background:#0619103d}
#plant-gallery .pg-sheet {
  position:absolute;top:var(--top);right:var(--edge);bottom:var(--bottom);
  display:flex;flex-direction:column;width:min(394px,calc(100% - 2 * var(--edge)));
  border-radius:20px;border:1px solid #fff7d347;box-shadow:0 6px 40px #09251142;
  background:#132b24f7;padding:20px 17px 14px 23px;
  text-shadow:none;overscroll-behavior:contain;
}
#plant-gallery .pg-head {display:flex;gap:12px;align-items:center;justify-content:space-between;margin-right:3px}
#plant-gallery .pg-head strong {font:28px/1.2 brush,serif;letter-spacing:.08em}
#plant-gallery .pg-total {
  display:flex;align-items:center;justify-content:space-between;
  border-block:1px solid var(--line);margin:13px 6px 0 0;padding:9px 4px;
  font-size:14px;letter-spacing:.1em;
}
#plant-gallery .pg-total strong {letter-spacing:.02em;font-size:21px;font-weight:500;color:#ffefc8}
#plant-gallery .pg-dismiss {background:#fffff214;width:36px;min-height:36px;height:36px}
#plant-gallery .pg-list {
  min-height:0;overflow:auto;overscroll-behavior:contain;
  scrollbar-color:#d0dfbd70 transparent;scrollbar-width:thin;padding:2px 6px 2px 0;
  margin:12px -2px 0 0;
}
#plant-gallery .pg-list:focus-visible {outline:1px solid #f7d08a;outline-offset:4px}
#plant-gallery .pg-index button,#plant-inventory .pg-entry {
  display:flex;width:100%;align-items:center;justify-content:flex-start;border-radius:6px;
  gap:14px;font-size:15px;letter-spacing:.05em;min-height:44px;padding:3px 12px;
}
#plant-gallery .pg-index button[aria-current=true] {background:#fbf4db;color:var(--ink)}
#plant-gallery .pg-index em {font:italic 16px Georgia,serif;opacity:.78}
#plant-gallery .pg-index small {margin-left:auto;font-size:12px;opacity:.86}
#plant-gallery .pg-fine {
  font-size:12px;letter-spacing:.043em;line-height:1.65;color:#dae4cc;
  border-top:1px solid var(--line);padding:11px 4px 0 0;margin:9px 4px 0 0;
}
#plant-inventory .pg-unit {
  border-bottom:1px solid var(--line);padding:18px 4px 8px;
  margin-bottom:4px;font-size:14px;font-weight:600;display:flex;justify-content:space-between;
  align-items:baseline;color:#ecd6a3;letter-spacing:.07em;gap:6px;
}
#plant-inventory .pg-unit:first-child {padding-top:4px}
#plant-inventory .pg-unit span:last-child {white-space:nowrap;letter-spacing:.01em}
#plant-inventory .pg-entry {justify-content:space-between;min-height:36px;font-size:13px;padding-inline:6px}
#plant-inventory .pg-entry span {display:flex;align-items:center;gap:8px}
#plant-inventory .pg-entry svg {width:14px;height:14px;color:#c9dcb3}
#plant-inventory .pg-entry span:last-child {color:#eaf0de;letter-spacing:.035em}
#plant-gallery .pg-switch {font-size:13px;letter-spacing:.08em;color:#fff7d8;background:#fff1;border:1px solid var(--line);margin-top:12px;margin-right:6px}
@media(max-width:820px) {
  #plant-gallery {--edge:20px}
  #plant-gallery .pg-nav {gap:6px}
  #plant-gallery .pg-bar button:not(.pg-mask) {padding-inline:11px}
  #plant-gallery .pg-cameras button {padding-inline:12px}
  #plant-gallery .pg-note p {font-size:13px}
}
@media(max-width:660px) and (min-height:485px) {
  #plant-gallery {--edge:17px;--top:max(18px,env(safe-area-inset-top));--bottom:max(20px,env(safe-area-inset-bottom))}
  #plant-gallery .pg-sheet {padding:16px 12px 12px 17px}
  #plant-gallery .pg-base {flex-direction:column;align-items:stretch;gap:19px}
  #plant-gallery .pg-focus {justify-content:space-between;gap:5px}
  #plant-gallery .pg-note {max-width:100%}
  #plant-gallery .pg-mark {font-size:12px}
  #plant-gallery .pg-name {margin:10px 0 6px}
  #plant-gallery .pg-count {font-size:13px}
  #plant-gallery .pg-navhelp {display:none}
  #plant-gallery::before {background:linear-gradient(180deg,#092319a3,transparent 21%,transparent 62%,#0a1c16d9)}
}
@media(max-width:660px), (max-height:484px) {
  #plant-gallery .pg-brand {font-size:23px;gap:8px;white-space:nowrap}
  #plant-gallery .pg-brand svg {width:24px;height:29px}
  #plant-gallery .pg-nav button {padding:0!important;width:39px;min-height:39px;height:39px}
  #plant-gallery .pg-nav span {display:none}
  #plant-gallery .pg-nav button svg {width:19px;height:19px}
  #plant-gallery .pg-cameras button {font-size:13px}
}
@media(max-height:484px) {
  #plant-gallery {--edge:16px;--top:max(10px,env(safe-area-inset-top));--bottom:max(12px,env(safe-area-inset-bottom))}
  #plant-gallery .pg-sheet {padding-block:8px}
  #plant-gallery .pg-total {margin-top:4px;padding-block:4px}
  #plant-gallery .pg-total strong {font-size:16px}
  #plant-gallery .pg-navhelp,#plant-gallery .pg-note p {display:none}
  #plant-gallery .pg-name {margin:5px 0 0;gap:10px}
  #plant-title {font-size:35px}
  #plant-gallery .pg-focus {gap:5px}
  #plant-gallery .pg-note {max-width:none}
  #plant-gallery .pg-mark {font-size:11px}
  #plant-gallery .pg-mark b {font-size:17px}
  #plant-gallery .pg-cameras button {padding-inline:11px}
}
@media(max-width:380px), (max-height:484px) and (max-width:525px) {
  #plant-gallery {--edge:12px}
  #plant-gallery .pg-brand {font-size:20px}
  #plant-gallery .pg-brand svg {display:none}
  #plant-gallery .pg-cameras button {padding-inline:10px}
  #plant-gallery .pg-bar {gap:5px}
  #plant-gallery .pg-nav {gap:3px}
  #plant-gallery .pg-nav button {width:36px;height:36px;min-height:36px}
}
@media(max-height:484px) and (max-width:525px) {
  #plant-gallery .pg-count,#plant-gallery .pg-mark {display:none}
  #plant-gallery .pg-base {flex-wrap:wrap;gap:4px}
}
@media(prefers-reduced-motion:no-preference) {
  #plant-gallery .pg-sheet {animation:plant-slide .21s ease-out}
  #plant-gallery .pg-note {animation:plant-ink .32s ease-out}
  @keyframes plant-slide {from {opacity:0;transform:translateX(10px)}}
  @keyframes plant-ink {from {opacity:0;transform:translateY(5px)}}
}
`;
