import {Box3,BufferGeometry,BufferAttribute,Sphere,Vector3} from 'three';

// Only CPU-side mesh data crosses this boundary. The original typed arrays
// (including winding, UVs, material splits and roof spans) change owners,
// with no float conversion or intermediate copy.
export function packGeometry(g,transfer){
  const attributes=[];
  for(const [key,a] of Object.entries(g.attributes)){
    attributes.push([key,a.array,a.itemSize]);
    transfer.push(a.array.buffer);
  }
  const index=g.index.array;
  transfer.push(index.buffer);
  const box=g.boundingBox,sphere=g.boundingSphere;
  return {attributes,index,box:box&&[box.min.toArray(),box.max.toArray()],
    sphere:[sphere.center.toArray(),sphere.radius]};
}

export function unpackGeometry({attributes,index,box,sphere}){
  const g=new BufferGeometry();
  for(const [key,array,stride] of attributes)g.setAttribute(key,new BufferAttribute(array,stride));
  g.setIndex(new BufferAttribute(index,1));
  if(box)g.boundingBox=new Box3(new Vector3(...box[0]),new Vector3(...box[1]));
  g.boundingSphere=new Sphere(new Vector3(...sphere[0]),sphere[1]);
  return g;
}
