import {buildingDamage} from '../village/application/building-damage.js';
import {Mesh} from 'three';
import {scene,mats,drainGeometry} from './mesh-core.js';
import {loadMaps,surface,attachShadow} from './surfaces.js';
export * from './mesh-core.js';

export const textures=onRelief=>loadMaps(scene,mats,onRelief);
export function attachGeometry(mat,geom,roofs,structures){
  const mesh=new Mesh(geom,surface(mat,mats));
  mesh.castShadow=mesh.receiveShadow=true;
  if(roofs)mesh.userData.roofs=roofs;
  attachShadow(mesh,mat);
  scene.add(mesh);
  if(structures)buildingDamage(scene).register(mesh,structures);
}
export function flush(){drainGeometry(attachGeometry)}
