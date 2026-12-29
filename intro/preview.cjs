// Build a small, replayable proof of the same animation. It does not initialize
// Three.js or read the player's save. The host root follows the current village.
const fs = require('node:fs');
const opening = require('./build.cjs');
const controls = `
  <div class="reel">
    <button type="button" id="again"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3.5 11a8.4 8.4 0 1 1 2.1 7.4M3.5 5.5V11H9"/></svg>重播动画</button>
    <a id="visit" href="./index.html#orbit">进入村庄<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3.5 12h17M14 5l7 7-7 7"/></svg></a>
  </div>`;
const script = `
  (() => {
    if(/^\\/v\\/[a-f0-9]{12}\\/?$/.test(location.pathname))
      document.getElementById('visit').href = '/#orbit';
    const reel = document.getElementById('loading');
    document.getElementById('again').onclick=()=>{
      reel.classList.add('rewind');
      void reel.offsetHeight;
      reel.classList.remove('rewind');
    };
  })();`;
const style = `
  body{margin:0;background:#f8edd7}
  #loading{cursor:default;touch-action:auto}
  #loading.rewind *,#loading.rewind *:before,#loading.rewind *:after{animation:none!important}
  #loading .gs-progress{width:auto}
  .reel{display:flex;align-items:center;justify-content:center;gap:clamp(10px,2vw,24px)}
  .reel button,.reel a{appearance:none;cursor:pointer;display:flex;align-items:center;justify-content:center;
    padding:0 1.21em;height:3.15em;gap:.58em;border-radius:100px;letter-spacing:.08em;white-space:nowrap;
    text-decoration:none;font:inherit;font-weight:550;transition:background .15s}
  #loading .reel svg{width:1.19em;height:1.19em;stroke:currentColor;stroke-width:1.8;flex:none}
  #again{border:1px solid #ffdda07a;background:#072d2d9c;color:#ffebc6}
  #again:hover{background:#34544b}
  #visit{background:#ffdfa4;color:#103b34;text-shadow:none}
  #visit:hover{background:#fff1cc}
  .reel :focus-visible{outline:2px solid white;outline-offset:5px}
  @media(prefers-reduced-motion:reduce){#again{display:none}}
  @media(max-height:420px){.reel button,.reel a{height:2.9em}}
`;
const html = `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>观山村番仔楼 · 开场动画</title>
<style>${style}</style></head>
<body>${opening({controls,script})}</body></html>
<!--
${fs.readFileSync('LICENSE','utf8')}
${fs.readFileSync('node_modules/@fontsource/ma-shan-zheng/LICENSE','utf8')}
-->`;
fs.writeFileSync(process.argv[3] || 'intro.html',html);

