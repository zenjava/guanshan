import * as T from 'three';
import {springStart,springLip,spring,waterway,mouth,lake} from '../../../world/water/domain/watershed.js';
import {highWater} from '../../../world/water/domain/highland.js';
import {waveAt} from '../../../world/water/application/basin.js';
import {steerAngle} from '../domain/clearance.js';
import {crestSpeed} from '../domain/hull-water.js';

// Retain a second of past hull contacts. The foam is advected with the
// local current instead of rotating in place as the paddler steers.
export function wake(root){
  const sections=24,span=1.12,patches=4,vertices=4*(sections+patches);
  const ribbon=new T.BufferGeometry(),indices=[];
  const pos=new Float32Array(vertices*3),uv=new Float32Array(vertices*2);
  const field=new Float32Array(vertices),kick=new Float32Array(vertices*4);
  // Four small patches share the existing waterline draw. Reserve one for
  // splashdown so the first three strokes never erase the landing foam.
  for(let slot=0;slot<patches;slot++){
    const j=4*(sections+slot);
    indices.push(j,j+1,j+2,j+2,j+1,j+3);
    for(let k=0;k<4;k++){
      uv[(j+k)*2]=k&1?1:-1;
    }
  }
  for(let k=0;k<sections;k++){
    for(let side=0;side<2;side++){
      const i=k*4+side*2;
      uv[i*2]=-1;uv[i*2+2]=1;
      if(k)indices.push(i-4,i,i-3,i-3,i,i+1);
    }
  }
  ribbon.setIndex(indices);
  for(const [key,array,n] of [['position',pos,3],['uv',uv,2],['strength',field,1],['kick',kick,4]])
    ribbon.setAttribute(key,new T.BufferAttribute(array,n).setUsage(T.DynamicDrawUsage));
  const material=new T.ShaderMaterial({
    uniforms:{light:{value:1},time:{value:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute float strength;
      attribute vec4 kick;
      uniform float time;
      varying vec2 vUv;
      varying vec2 vWorld;
      varying float vStrength;
      varying float vAge;
      void main(){
        vUv=uv;vStrength=strength;vAge=uv.y;vWorld=position.xz;
        vec3 p=position;
        if(strength<0.){
          float fall=step(.5,-strength);
          float t=time-kick.x;
          vAge=t/mix(.79/(1.+kick.w),2.04,fall);
          if(vAge>=1.||t<0.){gl_Position=vec4(2.,2.,2.,1.);return;}
          float radius=mix(.18,.95,fall)+(-strength)*(.41+2.8*vAge);
          // UV.y stores signed bank clearance in metres. Clip only the
          // dry end of this quad without compressing the visible rings.
          vec2 down=kick.yz/max(.00001,length(kick.yz));
          vUv.y=clamp(uv.y/radius,-1.,1.);
          p.xz+=kick.yz*t*(1.-.31*vAge)+radius*
            (down*vUv.x+vec2(-down.y,down.x)*vUv.y);
          p.y+=.041-(p.x-position.x)*kick.w;
        }
        vWorld=p.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying vec2 vWorld;
      varying float vStrength;
      varying float vAge;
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
        float age=vAge;
        vec2 p=vWorld*vec2(4.3,8.1)-vec2(.58,.27)*time;
        float n=noise(p)*.69+noise(3.31*p+2.5*age)*.31;
        float froth=smoothstep(.18+.3*age,.78,n),alpha;
        if(vStrength<0.){
          // An irregular pressure front rolls out first. Broken inner
          // foam lingers and fades while the current carries it away.
          float fall=step(.5,-vStrength);
          float d=length(vUv)+(n-.5)*mix(.095,.26,fall);
          float front=.61+.22*age;
          float rim=1.-smoothstep(.016,mix(.088,.16,fall),abs(d-front));
          float roller=1.-smoothstep(.014,.084,abs(d-front*.65));
          float boil=(1.-smoothstep(.07,front,d))*froth*(1.-age);
          alpha=(rim*(.46+.4*froth)+roller*.32+boil*mix(.27,.88,fall))*
            (1.-smoothstep(.02,1.,age))*(1.-smoothstep(.89,1.,d));
          froth=max(froth,.71*rim);
        }else{
          float crest=vUv.x-.47*(n-.5);
          float lobe=1.-smoothstep(.02,.89,abs(crest));
          alpha=lobe*(.24+.71*froth)*vStrength*(1.-smoothstep(.13,1.,age));
        }
        gl_FragColor=vec4(mix(vec3(.31,.61,.55),vec3(.86,.97,.98),froth)*light,min(.97,alpha));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(ribbon,material);
  mesh.name='分水线 · 双舷泡沫';mesh.renderOrder=4;mesh.frustumCulled=false;root.add(mesh);
  const knots=Array.from({length:sections},()=>({})),wave={};
  let last=-1,count=0,blade=0,until=-1;
  function reset(){
    if(until>0)field.fill(0,sections*4);
    last=until=-1;count=blade=0;mesh.visible=false;
  }
  function pulse(r,x,y,z,amount,stamp=r.time){
    const fall=amount>=.5,slot=fall?0:1+(blade++%(patches-1));
    const q=r.q,flow=Math.max(.0001,fall?Math.min(1.16,r.flow):r.flow);
    const grade=q.x<springStart?q.slope:q.slope/q.tx;
    const cross=r.n+(z-r.z)*q.tx-(x-r.x)*q.tz;
    const drift=fall?0:r.water.cross,thrust=fall?0:(r.brake>.5?1:-1)*r.water.load*.38;
    for(let k=0;k<4;k++){
      const i=4*(sections+slot)+k;
      const side=k&2?1:-1;
      uv[i*2+1]=side*Math.max(0,q.width*.5-side*cross-.055);
      pos[3*i]=x;pos[3*i+1]=y;pos[3*i+2]=z;
      field[i]=-amount;
      kick[i*4]=stamp;kick[i*4+1]=q.tx*(flow+thrust)-q.tz*drift;kick[i*4+2]=q.tz*(flow+thrust)+q.tx*drift;kick[i*4+3]=grade;
    }
    until=Math.max(until,stamp+(fall?2.04:.79));
    ribbon.attributes.kick.needsUpdate=true;
  }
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
    const u=knots[0],w=r.water;
    u.x=r.x;u.z=r.z;u.y=r.waterY;u.t=r.time;
    u.tx=q.tx*c-q.tz*s;u.tz=q.tz*c+q.tx*s;
    u.dx=r.flow*q.tx-w.cross*q.tz;u.dz=r.flow*q.tz+w.cross*q.tx;
    u.slope=q.x<springStart?q.slope:q.slope/q.tx;
    u.force=Math.min(.92,.67*w.displaced+.16*w.froude+r.churn*.31+.56*r.impact);
    u.gust=crestSpeed(w.depth)*.77;
    u.loading=Math.max(-.68,Math.min(.68,w.sway*.33));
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
        const y=k===0?r.waterY+(x-u)*p.slope+.036:bed?bed.y+(x-u)*p.slope+.044:lake.y+waveAt(u,v,wave).y+.044;
        const edge=bed?Math.min(1,Math.max(0,(bed.w-Math.abs(v-bed.z))/.34)):1;
        pos[i*3]=u;pos[i*3+1]=y;pos[i*3+2]=v;
        uv[i*2+1]=a;field[i]=edge*p.force*(1+p.loading*sign);
      }
      drawn++;
    }
    mesh.visible=drawn>1||r.time<until;
    if(!mesh.visible)return;
    ribbon.setDrawRange(0,patches*6+Math.max(0,drawn-1)*12);
    ribbon.attributes.position.needsUpdate=ribbon.attributes.uv.needsUpdate=ribbon.attributes.strength.needsUpdate=true;
  }
  return {step,reset,pulse};
}
