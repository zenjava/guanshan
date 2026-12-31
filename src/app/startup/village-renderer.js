import {createDevice} from '../../engine/rendering/device.js';
import * as T from 'three';
import {atmosphere} from '../../world/graphics/atmosphere.js';
import {arenaPacing} from '../../features/arena/application/arena-pacing.js';

export function createVillageRenderer({canvas, camera, scene, boot, lamp, focusDistance, stormFrame}) {
  const {renderer, resize} = createDevice(canvas);
  boot.connect(renderer);
  const pacing = arenaPacing(renderer.getContext());
  scene.background = new T.Color(0x55baff);
  scene.fog = new T.FogExp2(0xb3d6e4, 0.0034);
  const sun = new T.DirectionalLight(0xffebcf, 4.4);
  sun.position.set(29, 41, 23);
  const hemi=new T.HemisphereLight(0xd0e4ff,0xffcd94,.88);scene.add(sun,hemi,sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(innerWidth < 750 ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -25, right: 25, bottom: -25, top: 25, near: 1, far: 94 });
  sun.shadow.normalBias = 0.011;
  sun.shadow.bias = -0.000092;
  const render = atmosphere(renderer, camera, scene, lamp, focusDistance, stormFrame);
  return {renderer, render, pacing, sun, hemi, resize};
}
