import {Frustum,Matrix4,DynamicDrawUsage,InstancedBufferAttribute,Sphere} from 'three';

// Instanced grass has one bounding sphere for the entire field. A 180° turn
// used to send every grass blade to the GPU, even those behind the camera.
// These batches neither cast shadows nor use gl_InstanceID. Keep the original
// order, material, matrices and colours for every possibly visible instance.
function cameraBatch(mesh){
  const matrix=mesh.instanceMatrix,color=mesh.instanceColor,n=mesh.count;
  const transforms=new InstancedBufferAttribute(new Float32Array(16*n),16).setUsage(DynamicDrawUsage);
  const colors=new InstancedBufferAttribute(new Float32Array(3*n),3).setUsage(DynamicDrawUsage);
  const prior=new Int32Array(n).fill(-1),bounds=[],m=new Matrix4();
  const g=mesh.geometry;
  if(!g.boundingSphere)g.computeBoundingSphere();
  for(let i=0;i<n;i++){
    mesh.getMatrixAt(i,m);
    const sphere=new Sphere().copy(g.boundingSphere).applyMatrix4(m);
    // Gust displacement is proportional to tuft height. Even the tallest
    // grass has a 0.54 m scale and a maximum combined displacement <0.8 m.
    sphere.radius+=1.04;
    bounds.push(sphere);
  }
  let used=false;
  function select(frustum){
    if(!mesh.visible||mesh.castShadow)return;
    let j=0,dirty=false;
    const to=transforms.array,tint=colors.array;
    const src=matrix.array,shade=color.array;
    for(let i=0;i<n;i++){
      if(!frustum.intersectsSphere(bounds[i]))continue;
      if(prior[j]!==i){
        const a=j*16,b=i*16;
        for(let k=0;k<16;k++)to[a+k]=src[b+k];
        tint[j*3]=shade[i*3];tint[j*3+1]=shade[i*3+1];tint[j*3+2]=shade[i*3+2];
        prior[j]=i;
        dirty=true;
      }
      j++;
    }
    if(dirty){
      // The entire candidate ordering stays valid when the active prefix
      // shrinks and grows again, even across a clipped or cancelled draw.
      transforms.needsUpdate=colors.needsUpdate=true;
    }
    if(j===n)return;
    mesh.instanceMatrix=transforms;
    mesh.instanceColor=colors;
    mesh.count=j;
    used=true;
  }
  function restore(){
    if(!used)return;
    mesh.instanceMatrix=matrix;
    mesh.instanceColor=color;
    mesh.count=n;
    used=false;
  }
  return {select,restore};
}

export function arenaCover(scene){
  const frustum=new Frustum(),vp=new Matrix4();
  let field,batches;
  return (camera,render)=>{
    field??=scene.getObjectByName('观山 · 山田草地');
    if(!field?.visible)return render();
    batches??=field.children.filter(m=>m.isInstancedMesh&&!m.castShadow&&m.instanceColor&&
      ['山田 · 碎草','山田 · 高草','山田 · 细砾'].includes(m.name)).map(cameraBatch);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    try{
      for(const batch of batches)batch.select(frustum);
      return render();
    }finally{
      for(const batch of batches)batch.restore();
    }
  };
}
