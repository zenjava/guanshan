import * as T from 'three';
import {tiles} from '../../../world/graphics/surfaces.js';

export function leafInstances(scene,count){
 const geo=new T.SphereGeometry(1,7,4),uv=geo.getAttribute('uv');
 for(let i=0;i<uv.count;i++)uv.setXY(i,.22+uv.getX(i)*.08,.58+.342*uv.getY(i));
 const material=new T.MeshStandardMaterial({color:new T.Color(2.62,1.47,1.19),map:tiles['sapling-leaves'],roughness:.78});
 const group=new T.InstancedMesh(geo,material,count);group.frustumCulled=false;group.castShadow=group.receiveShadow=true;
 group.name='风中的落叶';scene.add(group);
 const temp=new T.Matrix4(),axis=new T.Vector3(),quat=new T.Quaternion(),pos=new T.Vector3();
 const palette=[0x969236,0xe9a437,0xd0b341,0xc87333,0xefbb54,0xaebb54].map(value=>new T.Color(value));
 for(let i=0;i<count;i++){
   group.setColorAt(i,palette[i%palette.length]);
   group.setMatrixAt(i,temp.makeScale(0,0,0));
 }
 const visible=new Uint8Array(count);
 return entries=>{
    let dirty=false;
    for(let i=0;i<count;i++){
      const l=entries[i],b=l.b;
      if(!l.active&&!visible[i])continue;
      dirty=true;visible[i]=+l.active;
      pos.copy(b.position);quat.copy(b.quaternion);
      const f=l.active?Math.min(1,(l.life-l.age)*1.2,l.age*5):0;
      axis.set(l.dim.x*f,l.dim.y*f,l.dim.z*f);temp.compose(pos,quat,axis);
      group.setMatrixAt(i,temp);
    }
    if(dirty)group.instanceMatrix.needsUpdate=true;
 };
}
