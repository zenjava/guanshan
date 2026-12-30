import * as T from 'three';
import {currentAt} from '../../../world/water/application/basin.js';
import {G} from '../../../world/water/domain/mechanics.js';
import {lake} from '../../../world/water/domain/watershed.js';

// Particle origins are attached to the moving model only at emission.
// The wake then drifts independently, so it follows turns and braking.
export function waterTrails(scene){
  const total=220,cloud=new T.BufferGeometry();
  const xyz=new T.BufferAttribute(new Float32Array(total*3),3).setUsage(T.DynamicDrawUsage);
  const fade=new T.BufferAttribute(new Float32Array(total*2),2).setUsage(T.DynamicDrawUsage);
  cloud.setAttribute('position',xyz);cloud.setAttribute('bubble',fade);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec2 bubble;varying float opacity;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      float d=-p.z;
      opacity=bubble.y*smoothstep(.3,1.,d)*(1.-smoothstep(9.,26.,d));
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(bubble.x*1060./max(.1,d),1.2,24.);
    }`,
    fragmentShader:`varying float opacity;void main(){
      vec2 q=gl_PointCoord-.5;
      float r=length(q);
      float edge=smoothstep(.22,.396,r)*(1.-smoothstep(.39,.5,r));
      float inner=1.-smoothstep(.21,.45,r);
      float glint=1.-smoothstep(.03,.145,length(q+vec2(.128,.212)));
      gl_FragColor=vec4(.65,.92,1.,opacity*(.42*edge+.14*inner+.83*glint));
    }`,
  });
  const trace=new T.Points(cloud,mat);
  trace.name='青潭 · 潜水呼吸与螺旋桨尾流';
  trace.frustumCulled=false;trace.renderOrder=6;scene.add(trace);
  const drops=Array.from({length:total},()=>({p:new T.Vector3(),v:new T.Vector3(),age:0,life:0}));
  let seed=13684,turn=0,emit=0,prevMode='',last=-1;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const axis=new T.Vector3(),prev=new T.Vector3(),flow={};
  return (actor,t,mode,speed)=>{
    const dt=t-last;
    const p=actor.position;
    if(mode!==prevMode||dt>.2||t<last||prev.distanceToSquared(p)>80**2){
      for(const b of drops)b.life=0;
      emit=0;
    }
    prevMode=mode;prev.copy(p);last=t;
    const elapsed=Math.max(0,Math.min(.12,dt));
    const dive=mode==='dive',sub=mode==='submarine',coast=Math.min(1,speed/13);
    const rate=dive?Math.max(0,Math.sin(t*2.45)-.35)*60:sub?9+124*coast:83*coast;
    emit+=elapsed*rate;
    while(emit>=1){
      const b=drops[turn];turn=(turn+1)%total;
      const sign=turn%2===0?1:-1;
      const roll=rand()*Math.PI*2;
      const swirl=Math.cos(roll),lift=Math.sin(roll);
      const r=dive?.043:sub?.21:.31;
      axis.set(sign*(dive?.113:sub?1.43:.89)+r*swirl,(dive?.18:sub?0:.03)+r*lift,dive?.57:sub?-2.7:.95);
      b.p.copy(axis).applyQuaternion(actor.quaternion).add(p);
      b.v.set((rand()-.5)*.16-lift*r*1.6,swirl*r*1.6,-(dive?.14:1.05+coast*3.94)*(.75+.64*rand())).applyQuaternion(actor.quaternion);
      b.v.y+=dive?.67+rand()*.41:.21+rand()*.27;
      b.age=0;b.life=dive?1.26+rand()*1.14:.58+rand()*.82;
      b.r=(dive?.012:.019)*(.61+rand()**2*1.12);
      b.bright=(dive?.94:.57)*(.42+.58*rand());
      emit--;
    }
    let n=0;
    for(const b of drops){
      if(b.age>=b.life)continue;
      b.age+=elapsed;
      // Buoyancy balanced by form drag. Cross-current from the surface
      // stress decays with submergence; propeller swirl loses momentum.
      currentAt(b.p.x,b.p.z,lake.y-b.p.y,flow);
      const terminal=Math.min(.38,Math.sqrt(8*G*b.r/(3*2.1)));
      const drag=1-Math.exp(-elapsed*(dive?3.9:2.38));
      b.v.x+=(flow.x-b.v.x)*drag;
      b.v.z+=(flow.z-b.v.z)*drag;
      b.v.y+=(terminal-b.v.y)*drag;
      b.p.addScaledVector(b.v,elapsed);
      if(b.p.y>lake.y-.066){b.life=0;continue}
      if(b.p.distanceToSquared(p)>25**2){b.life=0;continue}
      const k=Math.min(1,b.age/b.life);
      xyz.setXYZ(n,b.p.x,b.p.y,b.p.z);
      fade.setXY(n++,b.r*(1+k*.49),b.bright*(1-k*k));
    }
    cloud.setDrawRange(0,n);trace.visible=!!n;
    if(n)xyz.needsUpdate=fade.needsUpdate=true;
  };
}

// Short projected streaks use the same world-anchored reference as the
// plankton. The camera can orbit freely without smearing the entire image.
export function driftLines(scene,time){
  const count=970,geometry=new T.BufferGeometry(),data=[],ends=[];
  let seed=18901;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<count;i++){
    const x=rand()*33,y=rand()*43,z=rand()*33;
    data.push(x,y,z,x,y,z);ends.push(0,1);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(data,3));
  geometry.setAttribute('end',new T.Float32BufferAttribute(ends,1));
  const flow={value:new T.Vector3()},amount={value:0};
  const lines=new T.LineSegments(geometry,new T.ShaderMaterial({
    uniforms:{time,flow,amount},depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`uniform float time,amount;uniform vec3 flow;attribute float end;varying float light;
      void main(){
        vec3 span=vec3(33.,43.,33.);
        vec3 v=mod(position+vec3(0.,time*.173,0.)-cameraPosition+span*.5,span)-span*.5;
        float d=length(v);
        light=amount*(1.-smoothstep(6.,16.,d))*smoothstep(1.,4.,d)*(.234-.195*end);
        vec3 w=v+cameraPosition+flow*end*(.47+.53*fract(position.y*3.181));
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:`varying float light;void main(){gl_FragColor=vec4(.5,.81,.87,light);}`,
  }));
  lines.name='青潭 · 水流掠过';lines.frustumCulled=false;scene.add(lines);
  return velocity=>{
    lines.visible=!!velocity&&velocity.lengthSq()>49;
    if(!lines.visible)return;
    const speed=velocity.length();
    amount.value=T.MathUtils.smoothstep(speed,7,90);
    flow.value.copy(velocity);flow.value.y*=-1;
    flow.value.multiplyScalar(Math.min(.019,1.95/speed));
  };
}
