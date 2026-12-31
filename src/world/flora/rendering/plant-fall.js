import {Matrix4,Vector3} from 'three';

const axis=new Vector3(),rotation=new Matrix4(),root=new Vector3(),shift=new Vector3();

export function tiltPlant(matrix,original,angle,fall){
  root.setFromMatrixPosition(original);
  rotation.makeRotationAxis(axis.set(fall.dz,0,-fall.dx),angle);
  return matrix.multiplyMatrices(rotation,original).setPosition(root);
}

export function tiltPlantPoint(point,original,pivot,angle,fall){
  axis.set(fall.dz,0,-fall.dx);
  point.copy(original).sub(pivot).applyAxisAngle(axis,angle).add(pivot);
}

export function fallInstances(original,instances,padding){
  const tilted=new Matrix4();
  return (angle,fall)=>{
    tiltPlant(tilted,original,angle,fall);
    for(const {mesh,index} of instances){
      mesh.setMatrixAt(index,tilted);
      mesh.instanceMatrix.addUpdateRange(index*16,16);
      mesh.instanceMatrix.needsUpdate=true;
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius+=padding;
    }
  };
}

export function fallMeshes(meshes,pivot){
  const originals=meshes.map(mesh=>mesh.matrix.clone());
  return (angle,fall)=>{
    for(let i=0;i<meshes.length;i++){
      const mesh=meshes[i];
      tiltPlant(mesh.matrix,originals[i],angle,fall);
      if(pivot){
        shift.setFromMatrixPosition(originals[i]).sub(pivot).applyMatrix4(rotation).add(pivot);
        mesh.matrix.setPosition(shift);
      }
      mesh.matrixWorldNeedsUpdate=true;
    }
  };
}

export function fallVertices(sections,pivot){
  let originals;
  const value=new Vector3();
  return (angle,fall)=>{
    originals??=sections.filter(s=>s.count).map(({start,count,position,normal})=>{
      const offset=start*3,length=count*3;
      return {offset,length,position,normal,points:position.array.slice(offset,offset+length),
        normals:normal.array.slice(offset,offset+length)};
    });
    rotation.makeRotationAxis(axis.set(fall.dz,0,-fall.dx),angle);
    for(const {offset,length,position,normal,points,normals} of originals){
      for(let i=0;i<length;i+=3){
        value.fromArray(points,i).sub(pivot).applyMatrix4(rotation).add(pivot).toArray(position.array,offset+i);
        value.fromArray(normals,i).applyMatrix4(rotation).toArray(normal.array,offset+i);
      }
      for(const a of [position,normal]){
        a.addUpdateRange(offset,length);a.needsUpdate=true;
      }
    }
  };
}

// The card, close mesh and depth pass rotate around the same ground pivot.
// fallPose stores the direction, final angle and simulation start time.
export const plantFallGLSL=`
attribute vec4 fallPose;
uniform float plantTime;
vec3 tiltPlant(vec3 p){
  if(fallPose.z<=0.)return p;
  float t=clamp((plantTime-fallPose.w)/1.08,0.,1.);
  float a=fallPose.z*t*t,s=sin(a),c=cos(a);
  vec3 axis=vec3(fallPose.y,0.,-fallPose.x);
  return p*c+cross(axis,p)*s+axis*dot(axis,p)*(1.-c);
}
`;
