import { humanAssets, humanManifest, loadHumanAssets } from '../../features/characters/rendering/human/resources.js';

// Start alongside world construction. Observe rejection immediately, even on a
// fast 404 while the landscape builder is still yielding to the browser.
export function prepareCharacters() {
  const body = humanManifest()?.body;
  if (!body) throw Error('缺少角色资源清单');
  const attempt = () => loadHumanAssets(body).then(ok => ({ ok }), error => ({ error }));
  const first = attempt();
  return async function beforeActors(screen, renderer, guard) {
    screen.dataset.awaiting = 'human';
    screen.stage(.922, '正在准备人物外观');
    let result = await first;
    while (!result.ok) {
      guard();
      // The pack reader has already exhausted its transport retries. Keep
      // the world and other completed packets while the player chooses.
      console.warn('人物外观准备失败', result.error);
      await screen.retryAppearance();
      guard();
      screen.dataset.awaiting = 'human';
      screen.stage(.922, '正在重新准备人物外观');
      result = await attempt();
    }
    guard();
    renderer.initTexture(humanAssets.face);
    renderer.initTexture(humanAssets.hand);
    delete screen.dataset.awaiting;
    performance.mark('guanshan:human-materials');
  };
}

// No extra draw to the screen. The synchronous first game frame below the
// intro is still the one that poses the selected character and draws hair.
export async function primeVisitor(renderer, model, camera, scene) {
  if (!model?.visible) return;
  if (renderer.compileAsync) await renderer.compileAsync(model, camera, scene);
  else renderer.compile(model, camera, scene);
  performance.mark('guanshan:human-ready');
}
