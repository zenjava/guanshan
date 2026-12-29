const fs = require('node:fs');
const path = require('node:path');
const {transformSync} = require('esbuild');
const house = require('./house.cjs');
const land = require('./landscape.cjs');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const svg = (body, box='0 0 1600 900') =>
  `<svg viewBox="${box}" preserveAspectRatio="none">${body}</svg>`;
const still = art => `<div class="gs-layer gs-slope">${svg(art)}</div>`;
const mist = name => `<div class="gs-vapour gs-${name}">${svg('<use href="#gs-mist"/>','0 0 650 52')}</div>`;
const component = (name, art, type='gs-component') =>
  `<div class="gs-layer gs-${name} ${type}">${svg(art,'0 0 1100 556')}</div>`;
function opening({controls, script} = {}) {
  const title = fs.readFileSync(path.join(__dirname,'title.woff2')).toString('base64');
  const source = read('style.css').replace('__TITLE_FONT__',title)
    .replace('__LIGHT_MASK__',Buffer.from(house.light).toString('base64'));
  const css = transformSync(source,
    {loader:'css',minify:true,target:'es2020'}).code;
  const js = transformSync(script ?? read('start.js'),{minify:true,target:'es2020'}).code;
  const status = controls ?? `<span class="gs-rule" aria-hidden="true"><span class="gs-fill"></span><i></i><span class="gs-tip"></span></span>
    <div role="status" aria-live="polite" aria-atomic="true">正在载入观山村</div>
    <button type="button" class="gs-retry" hidden>重新载入</button>
    <noscript>请启用 JavaScript 后重新打开村庄。</noscript>`;
  return `<div id="loading">
    <style>${css}</style>
    <div class="gs-scene" aria-hidden="true">
      <svg class="gs-hidden"><defs>${house.definitions}${land.definitions}</defs></svg>
      <div class="gs-day"></div>
      ${still(land.horizon)}
      ${mist('east')}
      ${still(land.ridges)}
      ${mist('west')}
      ${mist('stream')}
      ${still(land.valley+land.forest)}
      <div class="gs-swifts">${svg('<use href="#gs-bird"/>','0 -14 95 54').repeat(3)}</div>
      <div class="gs-estate">
        ${component('shell',house.sketch,'')}
        ${component('plinth',house.plinth,'gs-component gs-base')}
        ${component('lower',house.lower)}
        ${component('upper',house.upper)}
        ${component('wing',house.wing)}
        ${component('roof',house.roof)}
        <div class="gs-layer gs-sunbeam"></div>
        ${component('flank',land.flank)}
        ${component('foot',land.foot,'gs-component gs-base')}
      </div>
      <div class="gs-bank">${svg(land.foreground,'0 520 1600 380')}</div>
      <div class="gs-paper"></div>
    </div>
    <div class="gs-title">
      <div class="gs-name">观山村番仔楼<span class="gs-seal">闽南</span></div>
      <div class="gs-place">福建 · 南安 · 眉山乡</div>
    </div>
    <div class="gs-progress">${status}</div>
    <script>${js}</script>
  </div>`;
}
module.exports = opening;
