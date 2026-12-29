import {Frustum,Group,Matrix4,PerspectiveCamera,WebGLRenderTarget} from 'three';

// Break up CPU-bound construction without waiting for an animation frame or
// changing seeded placement order. Background tabs may not receive RAF at all.
export function startup(screen) {
  let slice = performance.now(), gl, prime;
  const mark = id => performance.mark('guanshan:' + id);
  function guard() {
    if (gl?.isContextLost()) throw new Error('WebGL context lost');
    if (screen.classList.contains('gs-error')) throw new Error('Initialization interrupted');
  }
  async function step(id, fraction, label) {
    guard();
    if (id) mark(id);
    if (fraction) screen.stage(fraction, label);
    if(prime&&id){
      if(id==='events'){prime.dispose();prime=null}
      // Terrain sheets receive their field material when the valley is
      // joined. Compiling before that would build a temporary variant.
      else if(id!=='hillside'&&!id.startsWith('court-')){
        prime.submit(id);
        mark('warm-'+id);
      }
    }
    if (document.hidden || performance.now() - slice < 13) return;
    if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
    else await new Promise(resolve => setTimeout(resolve, 0));
    slice = performance.now();
    guard();
  }
  return {
    step, guard,
    connect(renderer) { gl = renderer.getContext(); },
    prepare(renderer,scene) { prime=prepareFront(renderer,scene); },
  };
}

// The two landing views face the south façade. Precompile only materials in
// that corridor as each section arrives, in parallel with the next section's
// CPU work. Visibility here is a hint, never a live rendering/LOD decision.
function prepareFront(renderer,scene){
  if(!['','#orbit','#person','#guide'].includes(location.hash))return;
  const walking=location.hash==='#person',aspect=innerWidth/Math.max(1,innerHeight);
  const camera=new PerspectiveCamera(walking?62:Math.min(108,42*Math.max(1,1.37/aspect)),aspect,.055,7200);
  if(walking){
    camera.position.set(0,1.84,15.07);
    camera.lookAt(0,1.41,10.77);
  }else{
    camera.position.set(-16.46,9.91,33.86);
    camera.lookAt(-1.97,4.35,1.15);
  }
  camera.updateMatrixWorld();
  const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const target=new WebGLRenderTarget(1,1,{depthBuffer:false});
  const materials=new Set(),textures=new Set(),batch=new Group(),pending=[];
  let cursor=0,uploaded=0;
  function queue(tex){
    if(!tex?.isTexture||textures.has(tex)||tex.isRenderTargetTexture||!tex.image?.width)return;
    textures.add(tex);
    pending.push(tex);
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
  function submit(id){
    for(;cursor<scene.children.length;cursor++){
      const o=scene.children[cursor];
      o.updateMatrixWorld();
      o.traverseVisible(collect);
    }
    if(batch.children.length||id==='house'){
      renderer.setRenderTarget(target);
      try{
        if(id==='house')renderer.compile(scene,camera);
        else renderer.compile(batch,camera,scene);
      }finally{
        renderer.setRenderTarget(null);
        batch.children.length=0;
      }
    }
    const until=performance.now()+8;
    while(uploaded<pending.length&&performance.now()<until)renderer.initTexture(pending[uploaded++]);
  }
  return {submit,dispose:()=>target.dispose()};
}
