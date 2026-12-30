// The village and the portrait viewer share one immutable offline document.
// Resolve exactly one entry before the scene/camera/event loop is created.
if (typeof STUDIO_ONLY !== 'undefined' ? STUDIO_ONLY : new URLSearchParams(location.search).get('portraits') === '1') {
  const layout = require('../portraits/page.html');
  const css = require('../portraits/style.css');
  const body = layout.slice(layout.indexOf('<body>') + 6, layout.indexOf('<script>__VIEWER__'));
  const font = document.getElementById('village-brush');
  document.head.querySelectorAll('style').forEach(sheet => sheet.remove());
  if (font) document.head.append(font);
  const style = document.createElement('style');
  style.textContent = css.replaceAll('kaishu', 'brush');
  document.head.append(style);
  document.body.className = '';
  document.body.setAttribute('data-studio','');
  document.body.innerHTML = body;
  require('../portraits/viewer.js');
} else {
  require('./main.js');
}
