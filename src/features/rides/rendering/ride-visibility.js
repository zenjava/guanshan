import {fixedBatch,stride} from '../../../engine/rendering/indexed-visibility.js';
import {Frustum,Matrix4} from 'three';
import {arenaTerrain} from '../../arena/rendering/arena-terrain.js';

export function rideVisibility(scene){
  const hills=scene.getObjectByName('真实高程 · 观山村山脊与林地');
  const grid=hills?.geometry,soil=hills?.material;
  const frustum=new Frustum(),vp=new Matrix4(),eligible=[],applied=[];
  let tiles,batches,prepared=0;
  for(const m of scene.children){
    if(!m.isMesh||m.isSkinnedMesh||m.isInstancedMesh||!m.frustumCulled||m.material.transparent||
       !(m.geometry.index?.count>stride*25)||!m.geometry.attributes.position?.isBufferAttribute)continue;
    // These batches use world coordinates. Their largest possible vertex
    // displacement in the capped weather field is well under two metres.
    const name=m.material.name;
    if(m.name==='毛石墙 · 攀缘草本'||['leaf','ivy','weed','trim'].includes(name))
      eligible.push([m,name==='trim'?.3:2.5]);
  }
  function select(camera){
    camera.updateMatrixWorld();
    if(!batches){
      batches=eligible.map(([m,padding])=>fixedBatch(m,padding));
      return;
    }
    if(prepared<batches.length){
      if(batches[prepared].prepare())prepared++;
    }else if(tiles===undefined&&grid)tiles=arenaTerrain(grid,soil);
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(let i=0;i<prepared;i++){
      const b=batches[i];
      if(!b.select(frustum))continue;
      applied.push(b);
      b.mesh.material=b.surfaces;b.mesh.geometry=b.view;
    }
    if(tiles&&hills.visible&&!hills.castShadow&&hills.geometry===grid&&hills.material===soil){
      tiles.select(camera);
      hills.material=tiles.material;hills.geometry=tiles.geometry;
    }
  }
  function restore(){
    if(tiles&&hills.geometry===tiles.geometry){
      hills.material=soil;hills.geometry=grid;
    }
    for(const b of applied){
      b.mesh.material=b.material;b.mesh.geometry=b.source;
    }
    applied.length=0;
  }
  return {select,restore};
}
