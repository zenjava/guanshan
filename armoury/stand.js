import * as T from 'three';

// A still on the same WebGL renderer. The stand renders only on selection,
// rotation or resize. It never creates another context, ticker or shadow map.
export function inspectionStand(renderer, canvas) {
  const stage = new T.Scene(), mount = new T.Group(), lens = new T.OrthographicCamera(-1,1,1,-1,.01,20);
  lens.position.z = 5;
  stage.add(mount,new T.HemisphereLight(0xfff7e7,0xdbcdc3,1.72));
  function softbox(color, strength, x,y,z) {
    const l = new T.DirectionalLight(color,strength);
    l.position.set(x,y,z);
    stage.add(l);
  }
  softbox(0xffebce,2.7,-3,3,4);
  softbox(0xcde9ff,3.4,1,3,-1.4);
  softbox(0xffce80,1.95,1,-3,2.5);
  softbox(0xffffff,.68,.18,.28,2);
  const box=new T.Box3(), size=new T.Vector3(), centre=new T.Vector3();
  const rgba=new T.Color(), ctx=canvas.getContext('2d');
  let target, pixels, frame, model, id, span, zoom, panX, panY, yaw, roll, pitch;
  function draw() {
    frame=0;
    if (!model || !canvas.clientWidth || !canvas.clientHeight) return;
    const width=Math.min(980,Math.round(canvas.clientWidth*2));
    const height=Math.round(width*canvas.clientHeight/canvas.clientWidth);
    if (!target || width!==target.width || height!==target.height) {
      target?.dispose();
      target=new T.WebGLRenderTarget(width,height,{samples:Math.min(4,renderer.capabilities.maxSamples)});
      target.texture.colorSpace=T.SRGBColorSpace;
      canvas.width=width;canvas.height=height;
      pixels=ctx.createImageData(width,height);
    }
    const half=span*.5/zoom, h=half*height/width;
    Object.assign(lens,{left:panX-half,right:panX+half,top:panY+h,bottom:panY-h});
    lens.updateProjectionMatrix();
    mount.rotation.set(pitch,Math.PI/2+yaw,roll,'ZXY');
    const previous=renderer.getRenderTarget(), alpha=renderer.getClearAlpha();
    renderer.getClearColor(rgba);
    const shadows=renderer.shadowMap.enabled, dirty=renderer.shadowMap.needsUpdate;
    try {
      renderer.shadowMap.enabled=false;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000,0);
      renderer.clear();
      renderer.render(stage,lens);
      renderer.readRenderTargetPixels(target,0,0,width,height,new Uint8Array(pixels.data.buffer));
      ctx.putImageData(pixels,0,0);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.setClearColor(rgba,alpha);
      renderer.shadowMap.enabled=shadows;
      renderer.shadowMap.needsUpdate=dirty;
    }
  }
  function invalidate() { if (!frame && model) frame=requestAnimationFrame(draw); }
  const observer=new ResizeObserver(invalidate);
  function reset() {
    zoom=1;panX=panY=0;
    yaw=.035;pitch=-.13;roll=id==='liuxing'?.26:id==='bow'?.95:.19;
    invalidate();
  }
  function unmount() {
    observer.disconnect();
    if (frame) cancelAnimationFrame(frame);
    frame=0;
    if (model) {
      model.traverse(o=>{if(o.isInstancedMesh)o.dispose()});
      mount.clear();
      model=null;
    }
  }
  function display(original, key) {
    unmount();
    id=key;
    model=original.clone();
    model.visible=true;
    mount.add(model);
    mount.rotation.set(0,0,0);
    mount.updateMatrixWorld(true);
    box.setFromObject(model);
    box.getSize(size);
    model.position.sub(box.getCenter(centre));
    const ratio=Math.max(1,canvas.clientWidth/Math.max(1,canvas.clientHeight));
    span=Math.max(size.z*1.13, size.y*ratio*1.15, size.x*ratio*1.15,.35);
    if(id==='bow')span=size.y*1.58;
    if(id==='liuxing')span*=.92;
    reset();
    observer.observe(canvas);
  }
  function magnify(change, x=0, y=0) {
    const next=T.MathUtils.clamp(zoom*change,1,5.2);
    panX=T.MathUtils.clamp(panX+x*span*(1/zoom-1/next),-span*.47,span*.47);
    panY=T.MathUtils.clamp(panY+y*span*(1/zoom-1/next),-span*.38,span*.38);
    zoom=next;
    if (zoom===1) panX=panY=0;
    invalidate();
  }
  let drag;
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if (zoom>1.2&&!e.shiftKey) {
      panX=T.MathUtils.clamp(panX-dx*span/(canvas.clientWidth*zoom),-span*.47,span*.47);
      panY=T.MathUtils.clamp(panY+dy*span/(canvas.clientWidth*zoom),-span*.38,span*.38);
    } else {
      yaw+=dx*.013; pitch+=dy*.015;
    }
    drag.x=e.clientX;drag.y=e.clientY;
    invalidate();
  };
  canvas.onlostpointercapture=()=>{drag=null};
  canvas.onwheel=e=>{
    e.preventDefault();
    const r=canvas.getBoundingClientRect();
    magnify(Math.exp(T.MathUtils.clamp(-e.deltaY*.003,-.6,.6)),
      (e.clientX-r.left)/r.width-.5,(r.top+r.height*.5-e.clientY)/r.width);
  };
  canvas.ondblclick=reset;
  function close(){
    unmount();
    target?.dispose();target=pixels=null;
    canvas.width=canvas.height=1;
  }
  return {display,reset,magnify,close};
}
