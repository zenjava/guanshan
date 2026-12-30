import * as T from 'three';
import { formations } from '../domain/drone-formations.js';
import { droneBodies } from '../rendering/drone-body.js';

const { clamp,smoothstep } = T.MathUtils;
const vector = () => new T.Vector3();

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
export function droneShow(scene,camera) {
  const frames = formations();
  const count = frames[0].points.length;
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
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const beat = [-10,-10];
  const softness = calm ? .36 : 1;
  function pulse(side,time) { beat[side<0?0:1]=time; }
  function move(time) {
    clock.value = time;
    const near = camera.getEffectiveFOV()<31 || camera.position.distanceTo(centre)<depth*.55;
    if (near && !craft) {
      craft = droneBodies(instances,clock);
      scene.add(craft);
    }
    const clip = viewProjection.elements;
    if (near) {
      camera.updateMatrixWorld();
      viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    }
    const margin = .5*Math.max(camera.projectionMatrix.elements[0],camera.projectionMatrix.elements[5]);
    let visible = 0;
    let index=0;
    while (index<frames.length-1 && time>frames[index].leave) index++;
    const a = frames[Math.max(0,index-1)], b = frames[index];
    const phase = index ? clamp((time-a.leave)/(b.at-a.leave),0,1) : 1;
    const sweep = Math.sin(phase*Math.PI);
    const open = smoothstep(time,.1,1.69)*(1-smoothstep(time,44.35,48.96));
    for (let i=0; i<count; i++) {
      const from=a.points[i], to=b.points[i];
      const u = phase+.023*sweep*Math.sin(from.x*3+from.y*3.6);
      const t = u*u*(3-2*u), back = 1-t;
      const arc = 4*t*back;
      const x = from.x*back+to.x*t + arc*.028*Math.sin(from.y*3);
      const wing = from.flap*back+to.flap*t;
      const bob = Math.sin(time*1.86+i*31.52);
      const y = from.y*back+to.y*t + arc*(.069+.035*Math.cos(x*3.1))
        + softness*(.0017*bob + .097*wing*Math.sin(time*2.56-wing*1.85));
      const z = from.z*back+to.z*t + .053*arc*Math.sin(i*2.41)
        + softness*.067*wing*Math.cos(time*2.56-wing*1.85);
      const d = depth*(1+z*span), dx=x*span*d, dy=(.119+y*span)*d;
      const px = eye.x+forward.x*d+right.x*dx+up.x*dy;
      const py = eye.y+forward.y*d+right.y*dx+up.y*dy;
      const pz = eye.z+forward.z*d+right.z*dx+up.z*dy;
      if (near) {
        // A close-up may contain only a few of the 512 aircraft. Cull before
        // uploading transforms, retaining a margin for propellers and halos.
        const w = clip[3]*px+clip[7]*py+clip[11]*pz+clip[15];
        const edge = w*1.068+margin;
        if (w<-.5 || Math.abs(clip[0]*px+clip[4]*py+clip[8]*pz+clip[12])>edge
          || Math.abs(clip[1]*px+clip[5]*py+clip[9]*pz+clip[13])>edge) continue;
      }
      const off=visible++*8;
      values[off]=px; values[off+1]=py; values[off+2]=pz;
      values[off+3] = i*1.37+.18*bob+.32*arc;
      // Each rear break sends a pulse inwards through its half of the fleet.
      const band = (time-beat[x<0?0:1])*1.64+Math.abs(x)-.96;
      const flash = Math.max(0,1-11*band*band);
      const wash = Math.sin(time*2.81+x*5.46-y*2.59);
      values[off+4] = from.r*back+to.r*t;
      values[off+5] = from.g*back+to.g*t;
      values[off+6] = from.b*back+to.b*t;
      values[off+7] = open*(1-.52*arc)*(.88+softness*(.16*wash+.49*flash*flash+.055*bob));
    }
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
  return {count,move,pulse,dispose};
}
