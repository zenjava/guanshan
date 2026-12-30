import {Frustum, Group, Matrix4, WebGLRenderTarget} from 'three';

// The caller owns the camera and decides when scene materials are final.
// Collect only appended objects and never reparent live scene children.
export function createWarmup(renderer, scene, camera, now) {
  const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const target=new WebGLRenderTarget(1,1,{depthBuffer:false});
  const materials=new Set(),textures=new Set(),batch=new Group(),pending=new Set();
  let cursor=0;
  function queue(tex){
    if(!tex?.isTexture||textures.has(tex)||tex.isRenderTargetTexture)return;
    textures.add(tex);
    pending.add(tex);
  }
  function collect(o){
    if(!o.isMesh||o.isSkinnedMesh||o.children.length||!o.material||Array.isArray(o.material))return;
    const m=o.material;
    if(!m.visible||materials.has(m)||o.isInstancedMesh&&(!o.count||!o.boundingSphere))return;
    if(o.frustumCulled&&!frustum.intersectsObject(o))return;
    materials.add(m);
    batch.children.push(o);
    for(const key of ['map','normalMap','roughnessMap','alphaMap','bumpMap','aoMap'])queue(m[key]);
  }
  function submit(full){
    // Three may bake a PMREM on compile. Never cache a blank probe.
    // Leave cursor untouched so the next step includes all previous batches.
    if(!scene.environment?.image?.width)return;
    for(;cursor<scene.children.length;cursor++){
      const o=scene.children[cursor];
      o.updateMatrixWorld();
      o.traverseVisible(collect);
    }
    if(batch.children.length||full){
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      try{
        if(full)renderer.compile(scene,camera);
        else renderer.compile(batch,camera,scene);
      }finally{
        renderer.setRenderTarget(previous);
        batch.children.length=0;
      }
    }
    upload();
  }
  function upload(){
    const until=now()+8;
    // Streamed albedos can be present as references before decoding.
    // Skip unfinished images and reconsider them at the next checkpoint.
    for(const tex of pending){
      if(!tex.image?.width||!tex.version)continue;
      renderer.initTexture(tex);
      pending.delete(tex);
      if(now()>=until)break;
    }
  }
  return {submit,upload,dispose:()=>target.dispose()};
}
