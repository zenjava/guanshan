import {indexedVisibility, stride} from '../../engine/rendering/indexed-visibility.js';

// Only opt in known opaque, indexed surfaces. The two mountain shaders
// keep positions fixed. The leaf/grass displacement has a capped wind load.
export function villageVisibility(scene, mountains) {
  const candidates = [];
  function include(mesh, padding) {
    const g = mesh.geometry, p = g?.attributes.position;
    if (mesh.isMesh && !mesh.isSkinnedMesh && !mesh.isInstancedMesh &&
        mesh.frustumCulled && !Array.isArray(mesh.material) && !mesh.material.transparent &&
        g.index?.count > 25 * stride && p?.isBufferAttribute && p.itemSize === 3 &&
        !p.normalized && p.array instanceof Float32Array && !g.morphAttributes.position)
      candidates.push([mesh, padding]);
  }
  for (const mesh of mountains) include(mesh, .5);
  for (const mesh of scene.children)
    if (['leaf', 'weed', 'ivy'].includes(mesh.material?.name)) include(mesh, 2.5);
  return indexedVisibility(candidates);
}
