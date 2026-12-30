import {Box3,BufferGeometry,Frustum,Matrix4} from 'three';
import {arenaTerrain} from '../../arena/rendering/arena-terrain.js';

// The village was merged by material for fast draws, so the bounds of a
// single leaf batch cover entire hillsides. Split only the draw ranges, not
// the source buffers, triangle order, wind shaders or physics geometry.
const stride=3*512;
function fixedBatch(mesh,padding){
  const source=mesh.geometry,p=source.attributes.position,ix=source.index;
  const data=p.array,indices=ix.array,view=new BufferGeometry();
  const pv=p.version,iv=ix.version,material=mesh.material;
  const matrix=mesh.matrixWorld.clone(),blocks=[],runs=[];
  for(const [id,a] of Object.entries(source.attributes))view.setAttribute(id,a);
  view.setIndex(ix);
  source.boundingSphere||source.computeBoundingSphere();
  view.boundingSphere=source.boundingSphere;
  let start=0;
  function prepare(){
    // Spread preprocessing across ride frames. Until ready, draw the
    // original mesh. Never delay the first frame to scan village geometry.
    const stop=Math.min(start+stride*48,indices.length);
    for(;start<stop;start+=stride){
      const end=Math.min(start+stride,indices.length);
      const bounds=new Box3(),{min,max}=bounds;
      for(let i=start;i<end;i++){
        const j=3*indices[i],x=data[j],y=data[j+1],z=data[j+2];
        if(x<min.x)min.x=x;if(y<min.y)min.y=y;if(z<min.z)min.z=z;
        if(x>max.x)max.x=x;if(y>max.y)max.y=y;if(z>max.z)max.z=z;
      }
      blocks.push({start,end,bounds:bounds.applyMatrix4(matrix).expandByScalar(padding)});
    }
    return start>=indices.length;
  }
  function select(frustum){
    if(!mesh.visible||mesh.material!==material||mesh.geometry!==source||
       source.attributes.position!==p||source.index!==ix||p.version!==pv||ix.version!==iv||
       !mesh.matrixWorld.equals(matrix)||source.groups.length||source.drawRange.start||
       source.drawRange.count<indices.length)return false;
    let last,total=0;
    const groups=view.groups;
    groups.length=0;
    for(const b of blocks){
      if(!frustum.intersectsBox(b.bounds))continue;
      if(!last||b.start-last.start-last.count>stride*3){
        last=runs[groups.length]??={materialIndex:0};
        last.start=b.start;last.count=0;groups.push(last);
      }
      total+=b.end-last.start-last.count;
      last.count=b.end-last.start;
    }
    // Prefer one draw when the cost of splitting exceeds the discarded work.
    return total+stride*3*groups.length<indices.length;
  }
  return {mesh,source,material,prepare,select,view,surfaces:[material]};
}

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
