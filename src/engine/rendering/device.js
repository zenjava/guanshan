import {WebGLRenderer, PCFSoftShadowMap} from 'three';

export function createDevice(canvas) {
  // The HDR pass already uses 4x MSAA. The default framebuffer only
  // receives a fullscreen resolve with no additional geometric edges.
  const renderer = new WebGLRenderer({canvas, antialias:false, powerPreference:'high-performance'});
  Object.assign(renderer.shadowMap, {
    enabled:true, type:PCFSoftShadowMap, autoUpdate:false, needsUpdate:true,
  });
  function resize(width, height, pixelRatio) {
    const pixelBudget = width < 750 ? 1300000 : 3150000;
    renderer.setPixelRatio(Math.min(pixelRatio, 2, Math.sqrt(pixelBudget / (width * height))));
    renderer.setSize(width, height, false);
  }
  return {renderer, resize};
}
