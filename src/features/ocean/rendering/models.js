import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const cache=new Map();
const primitive={ball:new T.SphereGeometry(.5,12,9),box:new T.BoxGeometry(),cone:new T.ConeGeometry(.5,1,10),tube:new T.CylinderGeometry(.5,.5,1,12)};
export const group=parent=>{const node=new T.Group();parent?.add(node);return node};
export function part(g,kind,color,x,y,z,w,h,l,rx=0,ry=0,rz=0){
  if(!cache.has(color))cache.set(color,new T.MeshStandardMaterial({color,roughness:.75}));
  const obj=new T.Mesh(primitive[kind],cache.get(color));
  obj.position.set(x,y,z);obj.scale.set(w,h,l);obj.rotation.set(rx,ry,rz);g.add(obj);return obj;
}
export const ball=(g,...a)=>part(g,'ball',...a);
export const box=(g,...a)=>part(g,'box',...a);
export function rod(g,color,a,b,r){
  const p=new T.Vector3(...a),q=new T.Vector3(...b),m=p.clone().lerp(q,.5);
  const obj=part(g,'tube',color,m.x,m.y,m.z,r,p.distanceTo(q),r);
  obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize());return obj;
}
// Merge static parts once. Articulated nodes stay independent.
const palette=new T.MeshStandardMaterial({vertexColors:true,roughness:.78});
export function bake(g){
  const parts=[];
  for(const obj of g.children){
    if(!obj.isMesh)continue;
    obj.updateMatrix();
    const geo=obj.geometry.clone().applyMatrix4(obj.matrix);
    const colors=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)obj.material.color.toArray(colors,i);
    geo.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(geo);
  }
  if(parts.length){
    for(const child of [...g.children])if(child.isMesh)g.remove(child);
    const m=new T.Mesh(mergeGeometries(parts),palette);
    g.add(m);parts.forEach(p=>p.dispose());
  }
  return g;
}
