import { scene as village } from '../../../world/graphics/model.js';
import { plant, finishPlanting } from '../../../world/flora/rendering/understory.js';
import { tiles } from '../../../world/graphics/surfaces.js';
import { makeAnimal } from './wildlife-mesh.js';
import * as T from 'three';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
const {max,PI}=Math;
// 远处相机的平行光阴影可能只覆盖草地边缘。
// 脚底的接触阴影随动物移动和跳跃变化。
function contactMesh() {
  const n = 48,
    a = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const x = (2 * ((i % n) + 0.5)) / n - 1,
      z = (2 * (Math.floor(i / n) + 0.5)) / n - 1;
    a[4 * i] = a[4 * i + 1] = a[4 * i + 2] = 255;
    a[4 * i + 3] = max(0, 1 - x * x - z * z) ** 2 * 186;
  }
  const map = new T.DataTexture(a, n, n);
  map.needsUpdate = true;
  map.magFilter = T.LinearFilter;
  const mat = new T.MeshBasicMaterial({
    map,
    transparent: true,
    color: 0x2b241d,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -1,
  });
  return new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-PI / 2), mat);
}

export {plant, finishPlanting};
export const canPlant = scene => scene === village && !!tiles.understory;

export function animalStage(scene){
  const renderGroup = new T.Group();
  renderGroup.name = '观山 · 村落与林间动物';
  const base = contactMesh(), caster = new T.Raycaster(), hits = [];
  function spawn(kind, id, traits) {
    const creature = makeAnimal(kind);
    const {root, rig} = creature;
    root.name = traits.name + ' · ' + id;
    root.visible = false;
    renderGroup.add(root);
    const shadow = base.clone();
    shadow.material = base.material.clone();
    shadow.position.y = 0.006;
    shadow.scale.set(traits.depth * 1.76, 1, traits.width * 1.82);
    shadow.name = '动物接地阴影';
    shadow.raycast = () => {};
    root.add(shadow);
    return {...creature, shadow, normal:rig.material, position:root.position};
  }
  return {
    caster, spawn,
    attach(){ scene.add(renderGroup) },
    reset(a){
      a.rig.visible = a.shadow.visible = true;
      a.rig.material = a.normal;
    },
    groundShadow(a, opacity){ a.shadow.material.opacity = opacity },
    fadeIn(a, alpha){
      // Both predation and player hits can lead to the first respawn.
      if (!a.fade) {
        a.fade = a.normal.clone();
        a.fade.transparent = true;
        a.fade.depthWrite = false;
      }
      a.rig.material = a.fade;
      a.fade.opacity = alpha;
      a.shadow.material.opacity = 0.74 * alpha;
      a.rig.castShadow = alpha > 0.54;
    },
    display(a, cast, distanceSquared, fov){
      a.detail?.(distanceSquared,fov);
      a.rig.material = a.normal;
      a.rig.castShadow = cast;
    },
    impact(a){
      a.root.updateMatrixWorld(true);
      hits.length = 0;
      const rendered=a.rig.geometry;
      try{
        if(a.detail)a.rig.geometry=a.collisionSkin;
        return caster.intersectObject(a.rig, false, hits)[0];
      }finally{a.rig.geometry=rendered}
    },
    clone(a){
      const object = cloneRig(a.rig);
      object.position.copy(a.position);
      object.scale.copy(a.root.scale);
      object.quaternion.copy(a.root.quaternion);
      object.material = a.normal;
      object.castShadow = true;
      return object;
    },
    triangles(a){ return a.rig.geometry.index.count / 3 },
  };
}
