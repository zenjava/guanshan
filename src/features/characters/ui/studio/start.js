import layout from './studio.html';
import css from './studio.css';
import { humanManifest, loadHumanAssets } from '../../rendering/human/resources.js';
import { studioAssets, floorMaps } from './assets.js';

export async function startStudio() {
  const manifest = humanManifest();
  Object.assign(studioAssets, manifest.portraits);
  const screen = document.getElementById('loading');
  const maps = floorMaps();
  async function appearance() {
    for (;;) {
      try {
        if (!await loadHumanAssets(manifest.body)) throw Error('缺少人物外观');
        return;
      } catch (error) {
        console.warn('人物试演外观加载失败', error);
        await screen.retryAppearance();
        screen.stage(0.7, '正在重新准备人物外观');
      }
    }
  }
  await Promise.all([maps, appearance()]);
  document.head.querySelectorAll('style').forEach(node => node.remove());
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  document.title = '人物试演 · 观山村番仔楼';
  document.body.className = '';
  document.body.innerHTML = layout;
  require('./lab.js');
}
