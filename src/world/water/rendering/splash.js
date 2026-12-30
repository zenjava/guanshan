import * as T from 'three';
import {G,TAU} from '../domain/mechanics.js';

// Exact integration of gravity plus linear relaxation toward the local air
// velocity (terminal speed g/k). No Euler overshoot on long display frames.
export function moveDrop(p,dt,wind){
  const k=p.k,blend=-Math.expm1(-k*dt),span=blend/k;
  p.x+=span*p.vx+(dt-span)*wind.x;
  p.z+=span*p.vz+(dt-span)*wind.y;
  p.y+=span*p.vy-(dt-span)*G/k;
  p.vx+=(wind.x-p.vx)*blend;
  p.vz+=(wind.y-p.vz)*blend;
  p.vy-=(G/k+p.vy)*blend;
}

// Entry, each individual stroke, breaching and fishing events emit finite
// sprays. One shared buffer, no draw or integration when no drops are aloft.
export function sprayPool(parent,air,heightAt,hit){
  const limit=184;
  const particles=Array.from({length:limit},()=>({live:false}));
  const xyz=new T.BufferAttribute(new Float32Array(limit*3),3).setUsage(T.DynamicDrawUsage);
  const radii=new T.BufferAttribute(new Float32Array(limit),1).setUsage(T.DynamicDrawUsage);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',xyz);geometry.setAttribute('diameter',radii);
  const scale={value:600},size=new T.Vector2();
  const material=new T.ShaderMaterial({
    uniforms:{...air,screenHeight:scale},depthWrite:false,transparent:true,
    vertexShader:`
      attribute float diameter;
      uniform float screenHeight;
      varying float coverage;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*view;
        float px=screenHeight*projectionMatrix[1].y*diameter*.5/max(.04,-view.z);
        gl_PointSize=clamp(px,1.2,13.);
        coverage=smoothstep(.14,1.47,px);
      }`,
    fragmentShader:`
      varying float coverage;
      uniform float uNight,uCloud,uFlash;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=length(p);
        float rim=smoothstep(.26,.43,r);
        float glint=1.-smoothstep(.01,.24,length(p+vec2(.144,.19)));
        float opacity=coverage*(.31+.38*rim+.48*glint)*(1.-smoothstep(.34,.5,r));
        vec3 c=mix(vec3(.36,.76,.81),vec3(.94,.98,1.),.43*rim+.67*glint);
        gl_FragColor=vec4(c*(1.-.89*uNight)*(1.-.32*uCloud)+uFlash*.63,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new T.Points(geometry,material);
  mesh.name='青潭 · 破水飞沫';mesh.frustumCulled=mesh.visible=false;mesh.renderOrder=3;
  mesh.onBeforeRender=renderer=>{scale.value=renderer.getDrawingBufferSize(size).y};
  parent.add(mesh);
  let next=0,active=false,seed=151;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function launch(x,z,r,amplitude,vx=0,vz=0){
    if(amplitude<.009)return;
    const y=heightAt(x,z);
    const count=Math.min(56,Math.floor(340*amplitude*(.74+r)));
    const speed=Math.sqrt(2*G*amplitude*5.2);
    for(let i=0;i<count;i++){
      const d=particles[next],angle=TAU*random();
      next=(next+1)%limit;
      const a=Math.cos(angle),b=Math.sin(angle);
      const spread=(.06+.48*random())*r;
      const kick=speed*(.103+.62*random());
      d.x=x+spread*a;d.z=z+spread*b;d.y=y+.029;
      d.vx=a*kick+vx*.19;d.vz=b*kick+vz*.19;
      d.vy=speed*(.44+random()*.71);
      d.diameter=.009+.023*random()**1.6;
      d.k=.47+.62*.009/d.diameter;
      d.live=active=true;
    }
  }
  function step(dt,wind){
    if(!active)return;
    let n=0;
    for(const d of particles){
      if(!d.live)continue;
      moveDrop(d,dt,wind);
      if(d.vy<0&&d.y<=heightAt(d.x,d.z)){
        hit(d.x,d.z,d.diameter*20);
        d.live=false;continue;
      }
      xyz.setXYZ(n,d.x,d.y,d.z);
      radii.setX(n++,d.diameter);
    }
    active=mesh.visible=n>0;geometry.setDrawRange(0,n);
    if(n)xyz.needsUpdate=radii.needsUpdate=true;
  }
  return {launch,step};
}
