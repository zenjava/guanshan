import * as T from 'three';

// A mirror is a view into the same mountain road. Its pose is attached to
// the chassis, independent of the driver's look-ahead during a power slide.
// Layer 8 has the existing road buffers, sky, exterior paint and lighting.
// No extra shadows, post processing, village scene or secondary canvas.
export function rearViews(renderer,scene,route){
  const camera=new T.PerspectiveCamera(30,2,.09,780);
  camera.layers.set(8);
  const frustum=new T.Frustum(),vp=new T.Matrix4();
  const position=new T.Vector3();
  const rearFog=new T.FogExp2(scene.fog.color,.018);
  const records=[-1,1].map(side=>({
    side,stamp:-1,visible:false,frames:0,buffer:null,
    position:new T.Vector3(),rotation:new T.Quaternion(),direction:new T.Vector3()
  }));
  let lastRoad=-1;
  scene.traverse(o=>{if(o.isLight)o.layers.enable(8)});
  function reset(){
    lastRoad=-1;
    for(const record of records){record.visible=false;record.stamp=-1}
  }
  function draw(view,car,run,active,traffic){
    if(!active){
      if(records[0].visible||records[1].visible)reset();
      return;
    }
    const root=car.root;
    view.updateMatrixWorld();
    root.updateMatrixWorld(true);
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
    const nextRoad=Math.floor(run.pose.s/80);
    if(nextRoad!==lastRoad){route.mirrors();lastRoad=nextRoad}
    // The two mirrors have a different parallax. In normal aspect ratios
    // only one is in view. Invisible lenses never allocate a render target.
    for(const {lens,optics,side} of car.mirrors){
      const record=records[side>0?1:0];
      const seen=frustum.intersectsObject(lens);
      lens.visible=seen;
      const entering=seen&&!record.visible;
      record.visible=seen;
      if(!seen)continue;
      position.copy(optics.center).applyQuaternion(root.quaternion).add(root.position);
      const translation=record.position.distanceToSquared(position);
      const alignment=Math.abs(record.rotation.dot(root.quaternion));
      const stationary=translation<.000001&&alignment>.99999995;
      // Skip a stationary car and cap the cadence on a fast display.
      // A sudden turn or a camera switch is reflected immediately.
      if(!entering&&record.stamp>=0&&
        ((stationary&&!traffic)||(run.elapsed-record.stamp<.032&&translation<2.56&&alignment>.9999)))continue;
      if(!record.buffer){
        const width=renderer.domElement.width>=1600?448:320;
        const target=record.buffer=new T.WebGLRenderTarget(width,width/2,{
          depthBuffer:true,stencilBuffer:false,type:T.HalfFloatType,
          minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false
        });
        target.texture.colorSpace=T.LinearSRGBColorSpace;
        target.texture.name=side>0?'右侧后景':'左侧后景';
      }
      lens.material.uniforms.uRear.value=record.buffer.texture;
      camera.fov=2*Math.atan(optics.halfView.y)*180/Math.PI;
      camera.aspect=optics.halfView.x/optics.halfView.y;
      camera.updateProjectionMatrix();
      camera.position.copy(position);
      camera.quaternion.copy(root.quaternion).multiply(optics.cameraRotation);
      const previous=renderer.getRenderTarget(),fog=scene.fog;
      const shadows=renderer.shadowMap,auto=shadows.autoUpdate,pending=shadows.needsUpdate;
      const oldHull=car.hull.visible,oldCabin=car.cockpit.visible;
      try{
        shadows.autoUpdate=false;shadows.needsUpdate=false;
        scene.fog=rearFog;car.cockpit.visible=false;car.hull.visible=true;
        renderer.setRenderTarget(record.buffer);
        renderer.render(scene,camera);
        record.stamp=run.elapsed;
        record.position.copy(position);
        record.rotation.copy(root.quaternion);
        record.direction.copy(optics.direction).applyQuaternion(root.quaternion);
        record.frames++;
      }finally{
        renderer.setRenderTarget(previous);
        car.hull.visible=oldHull;car.cockpit.visible=oldCabin;
        shadows.autoUpdate=auto;shadows.needsUpdate=pending;
        scene.fog=fog;
      }
    }
  }
  function status(){
    return records.map(r=>({
      side:r.side,visible:r.visible,frames:r.frames,width:r.buffer?.width||0,
      time:r.stamp,eye:r.position.toArray(),heading:r.direction.toArray()
    }));
  }
  function dispose(){for(const r of records)r.buffer?.dispose()}
  return {draw,reset,status,dispose};
}
