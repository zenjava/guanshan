import * as T from 'three';
import {hydroUniforms} from '../../../world/water/application/basin.js';
import {lateralSpeed} from '../../../world/water/domain/channel.js';
import {mouth,springLip} from '../../../world/water/domain/watershed.js';
import {flights} from '../../../world/water/domain/highland.js';
import {sectionAt,limit,ease} from '../application/course.js';
import {steerAngle} from '../domain/clearance.js';
import {rippleField,SIDE as N,DX} from '../domain/ripple-field.js';

const {min,max,abs,sin,cos}=Math;
const centre=(N-1)*.5,D=centre*DX,lips=[...flights.map(f=>f.x),springLip];

// Only a narrow patch of moving water needs resolving. Keep the village
// shader intact. Add a displaced, slope-lit film over the same waterline,
// fading the perturbation out completely at the dry and downstream edges.
export function wetContact(root,profile){
  const field=rippleField(),{eta,foam}=field;
  const g=new T.BufferGeometry(),points=new Float32Array(N*N*3),
    lift=new Float32Array(N*N*4),marker=new Float32Array(N*N*2),indices=[];
  for(let j=1;j<N;j++)for(let i=1;i<N;i++){
    const k=j*N+i;indices.push(k-1,k-N-1,k,k,k-N-1,k-N);
  }
  g.setIndex(indices);
  for(const [name,data,n] of [['position',points,3],['wave',lift,4],['marker',marker,2]])
    g.setAttribute(name,new T.BufferAttribute(data,n).setUsage(T.DynamicDrawUsage));
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{light:{value:1},sun:{value:new T.Vector3(0,1,0)}},
    vertexShader:`
      attribute vec4 wave;
      attribute vec2 marker;
      varying vec4 pulse;
      varying vec2 parcel;
      varying vec3 eye;
      void main(){
        pulse=wave;
        parcel=marker;
        eye=cameraPosition-position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float light;
      uniform vec3 sun;
      varying vec4 pulse;
      varying vec2 parcel;
      varying vec3 eye;
      float hash(vec2 v){
        vec3 p=fract(v.xyx*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float grain(vec2 v){
        vec2 p=floor(v),f=fract(v);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),
                   mix(hash(p+vec2(0,1)),hash(p+1.),f.x),f.y);
      }
      void main(){
        float slope=length(pulse.xy);
        float activeWave=(slope*6.+pulse.z)*pulse.w;
        if(activeWave<.008)discard;
        vec3 dir=normalize(eye);
        float a=grain(parcel*vec2(11.,6.)+pulse.xy*1.3);
        float b=grain(parcel*vec2(31.,22.)+a*1.7);
        vec3 normal=normalize(vec3(-pulse.x*1.52,1.,-pulse.y*1.52)+vec3(a-.5,0.,b-.5)*.085);
        vec3 ray=reflect(-dir,normal);
        float fresnel=.02+.98*pow(1.-max(0.,dot(dir,normal)),5.);
        vec3 sky=mix(vec3(.018,.09,.074),vec3(.53,.75,.81),smoothstep(.02,.68,ray.y));
        float glint=pow(max(dot(ray,sun),0.),142.);
        float lace=smoothstep(.21,.79,.55*a+.45*b);
        float white=min(1.,pulse.z*(.47+lace)+.53*smoothstep(.11,.4,slope));
        vec3 tint=mix(vec3(.016,.101,.096),sky,.35+.65*fresnel);
        tint+=vec3(1.,.94,.78)*2.1*glint;
        vec3 color=mix(tint,vec3(.77,.91,.88)*(.82+.18*lace),white);
        float alpha=pulse.w*min(.92,.58*smoothstep(.006,.17,slope)+white*.91);
        gl_FragColor=vec4(color*light,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(g,mat);
  mesh.name='皮筏 · 舷侧排水与桨涡';mesh.renderOrder=3;mesh.frustumCulled=false;
  root.add(mesh);
  const sample=new Float32Array(3);
  let ox=0,oz=0,valid=false,hit=null,peak=0;
  function reset(){
    if(valid)field.reset();
    valid=false;mesh.visible=false;peak=0;hit=null;
  }
  // Use the same discharge, bed profile, obstacle deflections and advected
  // phase as the stream and hull. Cut off the far side of a waterfall lip.
  function sampleBed(r){
    const clock=hydroUniforms.riverClock.value,scale=hydroUniforms.riverSpeed.value;
    const depthScale=scale**1.5;
    const forward=lips[r.upcoming]??Infinity;
    const prior=r.upcoming===-1?springLip:lips[r.upcoming-1]??-Infinity;
    for(let i=0;i<N;i++){
      const x=r.x-D+i*DX;
      const cut=x>forward||x<=prior||x>mouth.x+1.5;
      const q=sectionAt(limit(x,prior+.055,forward));
      const phase=q.travel-clock,base=q.speed*scale;
      const boundary=ease((mouth.x+1.5-x)/2.15)*ease((forward-x)/.45)*ease((x-prior)/.45);
      for(let j=0,k=i;j<N;j++,k+=N){
        const z=r.z-D+j*DX,f=(z-q.z)/q.w;
        const bank=1-abs(f);
        const h=cut?0:q.depth*depthScale*limit(bank/.44,0,1);
        const sampled=h>0&&profile?.(q,f,sample);
        const turn=sampled?sample[1]:0;
        const axial=sampled?sample[0]:lateralSpeed(f,2.5*q.bend);
        field.cell(k,h,base*(q.tx*axial-q.tz*turn),base*(q.tz*axial+q.tx*turn));
        const a=min(.043,.0125*q.froude*scale**.25+.018*(sampled?sample[2]:q.impactFoam||0));
        const ripple=a*(sin(2.7*phase+f*2.65)+.49*sin(5.64*phase-3.1*f));
        points[3*k]=x;points[3*k+2]=z;
        points[3*k+1]=q.y+.011+ease(bank/.44)*(ripple+min(.069,q.depth*(depthScale-1)));
        lift[4*k+3]=h>.012?boundary*ease(min(i,j,N-1-i,N-1-j)/6)*ease(bank*q.width/1.05):0;
        marker[2*k]=phase;marker[2*k+1]=f*q.width*.5;
      }
    }
  }
  function step(r,tip,immersed,dt,night,light){
    if(r.air||r.done||r.time===0||r.x>=mouth.x+1.5){reset();return}
    if(!dt)return;
    if(!valid){ox=r.x;oz=r.z;valid=true}
    const dx=r.x-ox,dz=r.z-oz;
    ox=r.x;oz=r.z;
    sampleBed(r);
    const angle=steerAngle(r),c=cos(angle),s=sin(angle);
    const tx=r.q.tx*c-r.q.tz*s,tz=r.q.tz*c+r.q.tx*s;
    const w=r.water,sign=w.slip<0?-1:1;
    const spray=limit((w.froude-.38)*.75,0,1);
    const px=tip.x-r.x,pz=tip.z-r.z,side=pz*tx-px*tz<0?-1:1;
    const entering=hit!==r.lastHit&&r.lastHit&&r.time-r.lastHit.time<.24;
    hit=r.lastHit;
    field.advance(dt,dx,dz,(t,h,push,vortex)=>{
      // The body stays centred in the translating window. A following
      // current overtaking a braking craft strikes the stern instead.
      const load=min(1.45,w.displaced*2.4);
      for(let side=-1;side<=1;side+=2){
        const impact=max(0,side*w.sway);
        const a=sign*.7,b=side*.435;
        const thrust=h*min(1.04,.64*load+.26*impact);
        push(D+tx*a-tz*b,D+tz*a+tx*b,.6,thrust,h*spray*(1.56+impact));
        push(D-tx*a-tz*b,D-tz*a+tx*b,.7,-.74*thrust,h*(.76*load+.72*impact));
      }
      if(immersed){
        const force=w.load+.24,reverse=r.brake>.5?-1:1;
        push(D+px,D+pz,.46,-h*.87*force,h*6.5*force);
        vortex(D+px,D+pz,reverse*side*h*6.7*force);
      }
      if(entering&&t===1){
        push(D+hit.x-r.x,D+hit.z-r.z,1.72,-min(.126,hit.speed*.0025),1);
      }
    });
    peak=0;
    for(let j=0,k=0;j<N;j++)for(let i=0;i<N;i++,k++){
      const h=eta[k];
      peak=max(peak,abs(h));
      points[3*k+1]+=h;
      lift[4*k]=i>0&&i<N-1?(eta[k+1]-eta[k-1])/(2*DX):0;
      lift[4*k+1]=j>0&&j<N-1?(eta[k+N]-eta[k-N])/(2*DX):0;
      lift[4*k+2]=foam[k];
    }
    g.attributes.position.needsUpdate=g.attributes.wave.needsUpdate=g.attributes.marker.needsUpdate=true;
    mat.uniforms.light.value=1-.82*night;
    if(light)mat.uniforms.sun.value.copy(light);
    mesh.visible=true;
  }
  return {step,reset,get peak(){return peak}};
}
