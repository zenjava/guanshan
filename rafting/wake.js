import * as T from 'three';
import {springStart,springLip,spring,waterway,mouth,lake} from '../watershed.js';
import {highWater} from '../hydro/highland.js';
import {waveAt} from '../hydro/basin.js';
import {steerAngle} from './clearance.js';

// Retain a second of past hull contacts. The foam is advected with the
// local current instead of rotating in place as the paddler steers.
export function wake(root){
  const sections=24,span=1.12;
  const ribbon=new T.BufferGeometry(),indices=[];
  const pos=new Float32Array(sections*12),uv=new Float32Array(sections*8);
  const field=new Float32Array(sections*4);
  for(let k=0;k<sections;k++){
    for(let side=0;side<2;side++){
      const i=k*4+side*2;
      uv[i*2]=-1;uv[i*2+2]=1;
      if(k)indices.push(i-4,i,i-3,i-3,i,i+1);
    }
  }
  ribbon.setIndex(indices);
  for(const [key,array,n] of [['position',pos,3],['uv',uv,2],['strength',field,1]])
    ribbon.setAttribute(key,new T.BufferAttribute(array,n).setUsage(T.DynamicDrawUsage));
  const material=new T.ShaderMaterial({
    uniforms:{light:{value:1},time:{value:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute float strength;
      varying vec2 vUv;
      varying vec2 vWorld;
      varying float vStrength;
      void main(){
        vUv=uv;vWorld=position.xz;vStrength=strength;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying vec2 vWorld;
      varying float vStrength;
      uniform float time,light;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),s=fract(p);s=s*s*(3.-2.*s);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),s.x),
          mix(hash(i+vec2(0.,1.)),hash(i+1.),s.x),s.y);
      }
      void main(){
        float age=vUv.y;
        vec2 p=vWorld*vec2(4.3,8.1)-vec2(.58,.27)*time;
        float n=noise(p)*.69+noise(3.31*p+2.5*age)*.31;
        float crest=vUv.x-.47*(n-.5);
        float lobe=1.-smoothstep(.02,.89,abs(crest));
        float froth=smoothstep(.18+.3*age,.78,n);
        float alpha=lobe*(.24+.71*froth)*vStrength*(1.-smoothstep(.13,1.,age));
        gl_FragColor=vec4(mix(vec3(.31,.61,.55),vec3(.86,.97,.98),froth)*light,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(ribbon,material);
  mesh.name='分水线 · 双舷泡沫';mesh.renderOrder=4;mesh.frustumCulled=false;root.add(mesh);
  const knots=Array.from({length:sections},()=>({})),wave={};
  let last=-1,count=0;
  function reset(){last=-1;count=0;mesh.visible=false}
  function step(r,night){
    if(r.air||r.done||r.time===0){reset();return}
    const {q}=r;
    if(last<0||r.time-last>=span/sections){
      const oldest=knots.pop();
      knots.unshift(oldest);
      count=Math.min(sections,count+1);
      last=r.time;
    }
    const angle=steerAngle(r),c=Math.cos(angle),s=Math.sin(angle);
    const u=knots[0],speed=Math.min(r.speed*.78,r.flow);
    u.x=r.x;u.z=r.z;u.y=r.waterY;u.t=r.time;
    u.tx=q.tx*c-q.tz*s;u.tz=q.tz*c+q.tx*s;
    u.dx=speed*q.tx;u.dz=speed*q.tz;
    u.slope=q.x<springStart?q.slope:q.slope/q.tx;
    u.force=Math.min(1,.1+.21*Math.abs(r.speed-r.flow)+r.churn*.4+r.impact);
    u.gust=.38+.063*r.speed;
    material.uniforms.light.value=1-.79*night;material.uniforms.time.value=r.time;
    let drawn=0;
    for(let k=0;k<count;k++){
      const p=knots[k],t=r.time-p.t;
      if(t>span+.15)break;
      const a=t/span;
      const x=p.x+t*p.dx,z=p.z+t*p.dz;
      const bed=x<springStart?highWater(x):x<=springLip?spring(x):x<mouth.x?waterway(x):null;
      if(bed&&Math.abs(bed.y-p.y)>2.8)break;
      const half=.092+.204*Math.sqrt(a);
      for(let j=0;j<4;j++){
        const sign=j<2?-1:1;
        const n=sign*(.546+t*p.gust+((j&1)?half:-half));
        const i=k*4+j,u=x-p.tz*n,v=z+p.tx*n;
        const y=bed?bed.y+(x-u)*p.slope:lake.y+waveAt(u,v,wave).y;
        const edge=bed?Math.min(1,Math.max(0,(bed.w-Math.abs(v-bed.z))/.34)):1;
        pos[i*3]=u;pos[i*3+1]=k===0?r.waterY+.036:y+.044;pos[i*3+2]=v;
        uv[i*2+1]=a;field[i]=edge*p.force;
      }
      drawn++;
    }
    mesh.visible=drawn>1;
    if(!mesh.visible)return;
    ribbon.setDrawRange(0,(drawn-1)*12);
    ribbon.attributes.position.needsUpdate=ribbon.attributes.uv.needsUpdate=ribbon.attributes.strength.needsUpdate=true;
  }
  return {step,reset};
}
