import * as T from 'three';
import { snowCarpet } from './snow-terrain-ground.js';
import { glacialNoise, snowPeaks } from './snow-terrain-peaks.js';
import { courseFurniture } from './snow-terrain-course.js';
import { createMassif } from './snow-massif.js';

export function createSnowTerrain(context) {
  const {scene,camera,route,env,surface}=context;
  const group = new T.Group();
  group.name = '霁雪岭 · 雪道与山岳';
  scene.add(group);
  const noise = glacialNoise();
  const focus = snowCarpet(group, route, surface, noise, env);
  const massif=createMassif(group,context,noise);
  snowPeaks(group, route, noise, env);
  const furnishings = courseFurniture(group,route,env);
  focus(0, 0);
  function update(dt, state) {
    const p = state.pose === 'lift' ? camera.position : state;
    focus(p.x, p.z);
    furnishings(camera);
  }
  function dispose() {
    delete env.forestGround;
    group.removeFromParent();
    const materials = new Set(), geometries = new Set(), textures = new Set([noise]);
    group.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry) geometries.add(o.geometry);
      if (o.material) materials.add(o.material);
    });
    for (const g of geometries) g.dispose();
    for (const m of materials) {
      if (m.map) textures.add(m.map);
      m.dispose();
    }
    for (const t of textures) t.dispose();
  }
  return {update, dispose, massif};
}
