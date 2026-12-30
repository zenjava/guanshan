import * as T from 'three';

export function createBodyView(){
  let bodyGeometry,armGeometry;
  return function switchBody(mesh,first){
    if(!first&&!armGeometry)return;
    if(first&&!armGeometry){
      // Keep the real hands, sleeves and IK-driven weapon. Reuse the
      // skinned attributes, filtering the index so the head cannot cover
      // the camera when crouching, sprinting or looking straight down.
      bodyGeometry=mesh.geometry;
      armGeometry=new T.BufferGeometry();
      for(const [name,attr] of Object.entries(bodyGeometry.attributes))armGeometry.setAttribute(name,attr);
      const isArm=mesh.skeleton.bones.map(b=>/^(Upper arm|Elbow|Wrist|Knuckles|Fingertips) /.test(b.name));
      const {skinIndex}=bodyGeometry.attributes,src=bodyGeometry.index.array,indices=[];
      for(const g of bodyGeometry.groups){
        const start=indices.length;
        for(let j=g.start;j<g.start+g.count;j+=3){
          if(isArm[skinIndex.getX(src[j])])indices.push(src[j],src[j+1],src[j+2]);
        }
        if(start<indices.length)armGeometry.addGroup(start,indices.length-start,g.materialIndex);
      }
      armGeometry.setIndex(indices);
    }
    mesh.geometry=first?armGeometry:bodyGeometry;
  };
}
