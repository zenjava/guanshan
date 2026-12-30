import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4,
  ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { profile } from '../strokes.js';

const { PI, sin, cos, exp, max, min } = Math, tau = 2 * PI;
const V = () => new Vector3(), C = hex => new Color(hex);
const ice = C('#d6fcff'), dawn = C('#ffdfa6'), deep = C('#0e5eac');
const surf = [C('#43fbeb'), C('#60ceff'), C('#b4acff')];
const sat = x => max(0, min(1, x));
const ease = x => (x = sat(x), x*x*(3-2*x));

// The light field lives inside the glass. Trace a chord to two depths so the
// stars shift against the tide when a spectator moves around the formation.
// No scene capture, external cubemap, render target or camera-facing sphere.
const vertexShader = `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 pearl;
varying vec3 eye;
varying vec3 normalV;
varying vec4 optical;
void main() {
  vec4 v = modelViewMatrix * instanceMatrix * vec4(position,1.);
  eye = -v.xyz;
  // Each bead compresses vertically for an instant on impact.
  vec3 axes = vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
  normalV = normalMatrix * (normal / axes);
  optical = vec4(pearl.xyz, pearl.w * smoothstep(.23,1.03,-v.z));
  gl_Position = projectionMatrix * v;
  #include <logdepthbuf_vertex>
}`;
const fragmentShader = `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 eye;
varying vec3 normalV;
varying vec4 optical;
float grain(vec2 p){
  vec3 a=fract(p.xyx * vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float stars(vec2 uv, float phase){
  vec2 cell=floor(uv);
  float seed=grain(cell);
  vec2 v=fract(uv)-.28-.44*vec2(seed,grain(cell+13.));
  float density=max(length(dFdx(uv)),length(dFdy(uv)));
  float r=.041+min(.25,.56*density);
  float flicker=.77+.23*sin(5.*phase+seed*38.);
  return smoothstep(.76,.96,seed)*flicker*exp2(-dot(v,v)/(r*r))*
    (1.-smoothstep(.22,1.2,density));
}
void main(){
  if(optical.w<.018)discard;
  #include <logdepthbuf_fragment>
  float phase=optical.x, mixTone=optical.y, strike=optical.z;
  vec3 v=normalize(eye), n=normalize(normalV);
  float ndv=max(dot(v,n),0.);
  vec3 N=inverseTransformDirection(n,viewMatrix);
  vec3 T=inverseTransformDirection(refract(-v,n,.692),viewMatrix);
  float chord=max(0.,-2.*dot(N,T));
  vec3 nearLayer=N+.19*chord*T, farLayer=N+.86*chord*T;
  float c=cos(phase),s=sin(phase);
  mat2 roll=mat2(c,s,-s,c);
  nearLayer.xz=roll*nearLayer.xz;
  farLayer.xz=roll*farLayer.xz;

  // Azure swell, folded curtain of light and a moving meniscus on the
  // far side. Suppress small caustics when the sphere is only a few pixels.
  vec2 q=nearLayer.xy+.32*nearLayer.zy;
  float wave=q.y+.105*sin(q.x*5.+phase)+.062*sin(q.x*10.-phase*2.+q.y);
  float crest=exp2(-70.*abs(wave+.16));
  float foam=exp2(-34.*abs(wave+.29+.05*cos(q.x*13.+phase)));
  float aurora=sin(q.x*6.+q.y*4.+sin(phase+q.x*7.)+phase)*.19;
  float fold=exp2(-7.*abs(wave-.13+aurora));
  float bands=.72+.28*sin(q.x*33.+3.*sin(phase+q.x*7.)+q.y*8.);
  float fresnel=pow(1.-min(ndv,1.),3.);
  float glass=pow(max(0.,1.-abs(ndv-.45)),12.);
  vec3 spectral=.5+.5*cos(vec3(.15,2.25,4.46)+phase*.6+q.y*4.3+ndv*10.);
  vec3 lagoon=mix(vec3(.012,.71,.81),vec3(.24,.20,.97),mixTone);
  vec3 shade=mix(vec3(.004,.022,.091),vec3(.011,.12,.31),ndv);
  shade+=lagoon*(.65*exp2(-8.*abs(wave+.31))+.24*glass+.33*strike);
  shade+=mix(vec3(.15,1.,.87),vec3(.71,.46,.99),mixTone)*fold*bands;
  shade+=vec3(.53,.91,1.)*(crest+.41*foam);
  shade+=vec3(1.,.88,.61)*stars(farLayer.xy*8.+farLayer.zy*3.,phase);
  shade+=vec3(.44,.89,1.)*stars(q*5.+1.71,-phase);

  // Polished cap and an off-axis caustic opposite the softbox reflection.
  vec3 R=reflect(-v,n);
  float key=pow(max(0.,dot(R,normalize(vec3(-.76,.91,.4)))),46.);
  float fill=exp2(-34.*abs(R.y-.56))*smoothstep(-.6,.8,R.z);
  float focus=pow(max(0.,dot(n,normalize(vec3(.46,-.70,.47)))),21.);
  shade+=vec3(.86,.97,1.)*(key*2.3+fill*.71);
  shade+=vec3(.34,.94,1.)*focus*(.88+strike);
  shade+=(.18+.86*spectral)*(glass*.36+fresnel*1.42);
  gl_FragColor=vec4(shade, optical.w*(.91+.09*fresnel));
  #include <colorspace_fragment>
}`;

function makePearls(scene) {
  const geo = new SphereGeometry(1,32,20);
  const optical = new InstancedBufferAttribute(new Float32Array(24*4),4);
  geo.setAttribute('pearl',optical.setUsage(DynamicDrawUsage));
  const material = new ShaderMaterial({vertexShader,fragmentShader,
    transparent:true,depthWrite:true,toneMapped:false,fog:false});
  const mesh = new InstancedMesh(geo,material,24);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.name='定海珠阵 · 二十四星潮';
  mesh.frustumCulled=false;
  mesh.raycast=()=>{};
  mesh.renderOrder=10;
  mesh.visible=false;
  scene.add(mesh);
  return {mesh,optical,dispose(){
    mesh.removeFromParent();
    mesh.dispose();
    geo.dispose();
    material.dispose();
  }};
}

// One 12-bead crown spirals clockwise as the other turns against it. Hostile
// casts have just one beat, split into six central and six three-bead groups.
// No pearl or wake is placed between the seven warned circles at impact.
function formation(cue,to,zones,yaw) {
  const hostile = !!zones?.length;
  return Array.from({length:24},(_,i)=>{
    const lane=i&1, outer=hostile&&i>=6;
    const zone=hostile ? zones[outer?1+i%6:0]??zones[0] : null;
    const pulse=cue.pulses[lane]??cue.pulses[0];
    const site=zone?.origin??to, extent=zone?.radius??pulse.radius;
    const theta=yaw+(hostile?(outer?(i%6)*PI/3+((i-6)/6|0)*tau/3:i*PI/3):i*tau/24);
    const dir=hostile?(outer?1:-1):(lane?-1:1);
    const size=outer?.176:hostile?.218:.238+.036*cos(i*1.77)+.026*lane;
    const r=extent*(hostile?.51:.66+.109*cos(i*PI/2+lane));
    const spin=2.39996*i;
    return {site,extent,theta,dir,size,r,spin,
      startR:hostile?extent*.79:extent*(1.04+.09*lane+.08*sin(spin)),
      hit:pulse.delay,drop:min(.308,pulse.delay),h:2.66+.4*sin(theta*2)+.72*lane+.24*cos(spin),
      tone:surf[i%3],hue:.5+.49*sin(spin),roll:3.3+cos(spin)};
  });
}

export default function gongming({add,beam,polar,tint,glow,right,up,scene,models}) {
  const batches=[];
  let active=0;
  models.push({
    id:'gongming',
    reset(){for(let i=0;i<active;i++)batches[i].mesh.visible=false;active=0},
    dispose(){for(const batch of batches)batch.dispose();batches.length=active=0}
  });
  const transform=new Matrix4();
  const p=V(),a=V(),b=V(),c=V(),d=V(),foot=V(),last=V(),next=V();
  function halo(pos,w,h,color,strength,shape=profile.bloom){
    a.copy(pos).addScaledVector(right,-w).addScaledVector(up,-h);
    b.copy(pos).addScaledVector(right,w).addScaledVector(up,-h);
    c.copy(pos).addScaledVector(right,w).addScaledVector(up,h);
    d.copy(pos).addScaledVector(right,-w).addScaledVector(up,h);
    glow.quad(a,b,c,d,color,strength,strength,shape);
  }
  // Evaluate the exact same path at earlier times for the wake. After
  // impact spin decays exponentially while height follows a ballistic arc.
  function at(out,k,t){
    const dt=t-k.hit,post=max(dt,0);
    const f=sat(1+dt/max(.001,k.drop));
    const turn=2.37*min(0,dt)+.64*(f*f-1)+.53*(1-exp(-11*post));
    const r=k.startR+(k.r-k.startR)*ease(f)-k.r*.49*ease(post/.43);
    const h=k.size+.031+(1-f*f)*(k.h+.13*sin(k.spin+t*6.5))
      +post*(2.64+.33*sin(k.spin)-4.905*post);
    return polar(out,k.site,k.theta+k.dir*turn,r,h);
  }
  function impact(k,dt,alpha){
    const u=sat(dt/.38),strength=alpha*(1-u);
    if(strength<=.002)return;
    polar(foot,k.site,k.theta,k.r,.053);
    // A small curling crown sends out droplets which contract towards
    // the centre of their own danger zone, leaving dodge lanes clear.
    const span=min(k.extent-k.r,k.size*2.5);
    const radius=span*(.28+.72*(1-(1-u)**3));
    for(let j=0;j<=14;j++){
      const phi=j*tau/14;
      const peak=(.5+.5*cos(5*phi+k.spin))**2;
      polar(a,foot,phi,radius*.72,.016);
      polar(b,foot,phi,radius,.022+(.14+.43*peak)*sin(PI*u)*strength);
      if(j){
        tint.gouraud(c,d,b,a,deep,k.tone,ice,k.tone,.53*strength);
        beam(d,b,.023,k.tone,strength*.83,strength*.83,false);
      }
      c.copy(a);d.copy(b);
    }
    for(let j=0;j<4;j++){
      const phi=j*2.41+k.spin,life=dt-j*.014;
      if(life<=0)continue;
      const velocity=1.43+.86*sin(phi+.12),behind=max(0,life-.027);
      const h=life*(velocity-4.905*life);
      if(h<=0)continue;
      polar(a,foot,phi,span*behind*2.3,behind*(velocity-4.905*behind));
      polar(b,foot,phi,span*life*2.3,h);
      beam(a,b,.043,j===1?dawn:ice,.09*strength,strength);
    }
  }
  // Break the outward wave into curling crests. Peak height drops with
  // travel and their tips never extend beyond the damage footprint.
  function tide(site,radius,after,phase,count,fade){
    const u=after/.49;
    if(u<0||u>=1)return;
    const alpha=fade*(1-u)*ease(u*8);
    const reach=radius*(1-.76*(1-u)**3);
    for(let i=0;i<count;i++){
      const heading=phase+i*tau/count+.36*(i%2?-1:1)*u;
      const tintA=surf[i%3];
      for(let j=0;j<=8;j++){
        const f=j*.125,w=sin(PI*f),slope=w*(.87+.12*sin(f*13+phase+i));
        const h=.065+radius*alpha*.21*slope;
        const r=reach*(.81+.19*slope);
        const theta=heading+f*.91*tau/count;
        polar(a,site,theta,r*(1-.18*w),.053);
        polar(b,site,theta-.036*slope,r,h);
        if(j){
          const power=alpha*sin(PI*(f-.0625));
          tint.gouraud(c,d,b,a,deep,tintA,ice,deep,.59*power);
          beam(d,b,.015+.037*slope,tintA,power,power);
        }
        c.copy(a);d.copy(b);
      }
    }
  }
  return (skill,from,to,cue,zones)=>{
    const paths=formation(cue,to,zones,Math.atan2(to.x-from.x,to.z-from.z));
    add(cue.duration,()=>{
      const t=cue.age,fade=cue.fade*ease(t/.07);
      if(fade<.003||t>cue.last+.49)return;
      if(zones?.length){
        for(let k=0;k<zones.length;k++)
          tide(zones[k].origin,zones[k].radius,t-cue.delay,k,5,fade);
      }else{
        for(let k=0;k<cue.pulses.length;k++){
          const pulse=cue.pulses[k];
          tide(to,pulse.radius,t-pulse.delay,k*1.16,12,fade);
        }
      }
      if(t>cue.last+.47)return;
      const batch=batches[active]??=makePearls(scene);
      const {mesh,optical}=batch;
      active++;
      let count=0;
      for(let i=0;i<24;i++){
        const k=paths[i],dt=t-k.hit;
        const alpha=fade*(1-ease((dt-.19)/.28));
        if(alpha<.003)continue;
        const strike=1-ease(Math.abs(dt)/.132);
        const r=k.size*(.29+.71*ease(t/.106))*(1-.78*ease(max(0,dt)/.47));
        at(p,k,t);
        const squash=(1-ease(Math.abs(dt)/.071))*.118;
        const w=r*(1+.54*squash);
        transform.makeScale(w,r*(1-squash),w).setPosition(p);
        mesh.setMatrixAt(count,transform);
        optical.setXYZW(count++,k.spin+k.dir*k.roll*t,k.hue,strike,alpha);
        halo(p,r*2.1,r*2.1,k.tone,alpha*(.41+.37*strike));
        // A broken specular crescent, then a fading wake in the actual
        // direction of travel. No host clock or accumulated particle state.
        if(i%3===0){
          a.copy(p).addScaledVector(up,r*.65).addScaledVector(right,-r*.61);
          foot.copy(a);
          halo(foot,r*1.64,r*.18,ice,alpha*(.63+.32*sin(i+12*t)),profile.glint);
        }
        last.copy(p);
        const tail=alpha*(1-ease(dt/.18));
        for(let j=1;j<=7&&tail>.012;j++){
          const u=j/7,behind=max(0,t-.112*u);
          at(next,k,behind);
          beam(last,next,r*(.33-.25*u),k.tone,tail*(1.12-u)*.7,tail*(1-u)*.7);
          last.copy(next);
          if(behind===0)break;
        }
        if(dt>=0)impact(k,dt,alpha);
      }
      mesh.count=count;
      mesh.visible=count>0;
      optical.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
    });
  };
}
