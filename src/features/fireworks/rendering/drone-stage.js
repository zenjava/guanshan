import * as T from 'three';
import { droneBodies } from './drone-body.js';
const {clamp}=T.MathUtils;
const vector=()=>new T.Vector3();

function lanterns(instances) {
  const geo = new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3));
  geo.setIndex([0,1,2,2,3,0]);
  instances(geo);
  const view = new T.Vector4();
  const mat = new T.ShaderMaterial({
    transparent:true, depthTest:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{screen:{value:view}},
    vertexShader:`
      attribute vec4 craft,led;
      uniform vec4 screen;
      varying vec4 light;
      varying vec2 q;
      void main(){
        vec4 p=projectionMatrix*viewMatrix*vec4(craft.xyz-vec3(0.,.021,0.),1.);
        float s=clamp(screen.w/902.,.84,1.76);
        float optical=.5*screen.w*projectionMatrix[1][1]/max(.1,p.w);
        float radius=clamp(.063*optical,1.49*s,7.*s);
        p.xy+=position.xy*radius*11.7*p.w/max(vec2(1.),screen.zw);
        gl_Position=p;
        light=led;
        q=position.xy;
      }`,
    fragmentShader:`
      varying vec4 light;
      varying vec2 q;
      void main(){
        float d=dot(q,q);
        if(d>1.)discard;
        float core=exp(-36.*d);
        float halo=.176*exp(-7.2*d)+.022*(1.-d)*(1.-d);
        vec3 rgb=light.rgb*(1.6*core+halo)+.116*core*core;
        gl_FragColor=vec4(rgb*light.w,1.);
      }`,
  });
  const mesh = new T.Mesh(geo,mat);
  mesh.name = '观山灯阵 · 五百一十二盏星灯';
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.renderOrder = 6;
  mesh.onBeforeRender = renderer=>renderer.getCurrentViewport(view);
  return mesh;
}

// The stage is fixed at ignition. Depth layers are perspective-corrected for
// the initial audience, but the viewer remains free to orbit and zoom in.
export function droneStage(scene,camera,count){
  const values = new Float32Array(count*8);
  const packed = new T.InstancedInterleavedBuffer(values,8).setUsage(T.DynamicDrawUsage);
  const clock = {value:0};
  function instances(geo) {
    geo.setAttribute('craft',new T.InterleavedBufferAttribute(packed,4,0));
    geo.setAttribute('led',new T.InterleavedBufferAttribute(packed,4,4));
    geo.instanceCount = count;
  }
  const lamps = lanterns(instances);
  scene.add(lamps);
  let craft;
  const eye = camera.getWorldPosition(vector());
  const forward = camera.getWorldDirection(vector());
  const right = vector().crossVectors(forward,camera.up).normalize();
  const up = vector().crossVectors(right,forward);
  const depth = 143;
  const halfHeight = Math.tan(camera.getEffectiveFOV()*Math.PI/360);
  const span = clamp(Math.min(.505,.79*halfHeight*camera.aspect,.82*halfHeight),.125,.505);
  const centre = eye.clone().addScaledVector(forward,depth).addScaledVector(up,.119*depth);
  const viewProjection = new T.Matrix4();
  const clip=viewProjection.elements;
  let near=false,margin=0;
  function begin(time){
    clock.value = time;
    near = camera.getEffectiveFOV()<31 || camera.position.distanceTo(centre)<depth*.55;
    if (near && !craft) {
      craft = droneBodies(instances,clock);
      scene.add(craft);
    }
    if (near) {
      camera.updateMatrixWorld();
      viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    }
    margin = .5*Math.max(camera.projectionMatrix.elements[0],camera.projectionMatrix.elements[5]);
  }
  function upload(visible){
    lamps.visible = visible>0;
    lamps.geometry.instanceCount = visible;
    if (craft) {
      craft.visible = near && visible>0;
      craft.geometry.instanceCount = visible;
    }
    if (visible) {
      packed.clearUpdateRanges();
      packed.addUpdateRange(0,visible*8);
      packed.needsUpdate = true;
    }
  }
  function dispose() {
    for (const mesh of [craft,lamps]) {
      if (!mesh) continue;
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  return {eye,forward,up,right,depth,span,values,clip,begin,upload,dispose,
    get near(){return near},get margin(){return margin}};
}
