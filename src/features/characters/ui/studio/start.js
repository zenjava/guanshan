import layout from './studio.html';
import css from './studio.css';
import { humanManifest, loadHumanAssets } from '../../rendering/human/resources.js';
import { studioAssets, floorMaps } from './assets.js';

export async function startStudio() {
  const manifest = humanManifest();
  Object.assign(studioAssets, manifest.portraits);
  await Promise.all([floorMaps(), loadHumanAssets(manifest.body)]);
  document.head.querySelectorAll('style').forEach(node => node.remove());
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  document.title = '人物试演 · 观山村番仔楼';
  document.body.className = '';
  document.body.innerHTML = layout;
  require('./lab.js');
}
