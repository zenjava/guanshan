import * as T from 'three';
import {black,bronze,finish,graphite,steel} from './ride-auto-kit.js';

const {sin,cos,PI,abs,sign}=Math;
const ceramic=finish(0x414345,.46,.49),burnish=finish(0x897562,.47,.51);
const lining=finish(0x301e1b,.51,.24,.3),hot=finish(0xff8249,.64,.21,.73);
const edge=angle=>sign(angle)*abs(angle)**.53;
const vents=[[-1.213,1.79,-6.302],[0,1.844,-6.58],[1.213,1.79,-6.302]];

// One opaque batch for the overlapping heat shields and an independent
// transparent batch for all three plumes. Glow has no effect on shadows.
export function jetExhaust(group,b){
  const pos=[],uv=[],indices=[],phase=[];
  const sides=22,rows=14;
  function plume(id,sample){
    const start=pos.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<=sides;i++){
      const t=j/rows,a=2*PI*i/sides;
      pos.push(...sample(a,t));
      uv.push(i/sides,t);phase.push(id);
      if(!j||!i)continue;
      const d=start+j*(sides+1)+i;
      indices.push(d-sides-2,d-1,d,d-sides-2,d,d-sides-1);
    }
  }
  for(const [x,y,z] of vents){
    const ring=(a,dx,dy,d)=>[x+dx*edge(cos(a)),y+dy*edge(sin(a)),z+d];
    for(let i=0;i<sides;i++){
      const angle=u=>(i+u)*2*PI/sides;
      const a=angle(0),c=angle(1);
      b.skin(1,1,(u,v)=>v?ring(angle(u),.622,.416,-5.18-z):ring(angle(u),.573,.279,.214),ceramic);
      b.skin(2,1,(u,v)=>v?ring(angle(u*.974+.013),.577,.283,.235):
        ring(angle(.022+u*.956),.538,.22,.047*abs(u*2-1)),i%2?steel:burnish);
      b.skin(2,1,(u,v)=>ring(angle(u),.538-.05*v,.22-.037*v,.047*abs(u*2-1)),graphite);
      b.skin(1,1,(u,v)=>ring(angle(u),.488-.065*v,.183-.048*v,.315*v),i%2?black:lining);
      b.skin(1,1,(u,v)=>ring(angle(u),.423*(1-v),.135*(1-v),.314),hot);
      if(i%2===0)b.rod(ring(a,.543,.224,.076),ring(c,.543,.224,.076),.007,bronze,.007,5);
    }
    plume(x,(a,t)=>{
      const r=1-.78*t*t-.19*t;
      return ring(a,r*.446,r*.166,0);
    });
  }
  // The arcade controller also allows the pilot to hang above the valley.
  // Put the low-speed wash underneath the hull rather than behind the tail.
  for(const sign of [-1,1]){
    const x=sign*1.14,z=.198;
    b.rod([x,1.09,z],[x,1.35,z],.334,ceramic,.428,18);
    b.rod([x,1.082,z],[x,1.10,z],.311,steel,.311,18);
    b.rod([x,1.076,z],[x,1.097,z],.276,black,.284,18);
    for(let k=-3;k<=3;k++){
      const w=Math.sqrt(.273**2-(k*.078)**2);
      b.box([x,1.072,z+.078*k],[2*w,.026,.052],graphite,0,[.58,0,0]);
    }
    plume(sign*10,(a,t)=>[x+cos(a)*(.265+.176*t),1.06,z+sin(a)*(.265+.176*t)]);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('vent',new T.Float32BufferAttribute(phase,1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();geometry.boundingSphere.radius+=4;
  const uniforms={time:{value:0},power:{value:0},flare:{value:0},lift:{value:0}};
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform float time,power,flare,lift;
      attribute float vent;
      varying vec2 st;
      varying float seed;
      void main(){
        st=uv;seed=vent;
        vec3 p=position;
        float t=uv.y,phi=uv.x*6.2831853;
        float flicker=.053*sin(7.*phi-13.*t+vent*.73+time*21.)+.046*sin(3.*phi+time*32.+t*8.);
        if(abs(vent)>5.){
          if(lift<.01){gl_Position=vec4(3.,3.,3.,1.);return;}
          p.xz+=vec2(cos(phi),sin(phi))*t*flicker;
          p.y-=t*(.39+1.42*lift)*(1.+flicker);
          p.z-=t*power*.72;
        }else{
          p.xy+=vec2(cos(phi),sin(phi))*t*flicker;
          p.z-=t*(.185+power*.86+flare*2.23)*(1.+flicker);
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:`
      uniform float time,power,flare,lift;
      varying vec2 st;
      varying float seed;
      void main(){
        float t=st.y,a=st.x*6.2831853;
        float ripples=.75+.16*sin(t*22.+seed-time*12.)+.09*cos(13.*a+19.*t-time*33.);
        float shoals=.5+.5*cos(t*20.+seed*.51-time*2.);
        vec3 base=mix(vec3(.69,.23,.063),vec3(.31,.47,1.17),flare*.69+power*.21);
        vec3 c=mix(base,vec3(1.6,.83,.43),pow(1.-t,3.));
        c+=vec3(.32,.26,.47)*shoals*flare;
        float strength=(.11+.27*power+.38*flare)*(1.-smoothstep(.02,1.,t));
        if(abs(seed)>5.){
          c=vec3(.52,.68,1.);
          strength=lift*.33*pow(1.-t,1.7);
        }
        gl_FragColor=vec4(c,strength*ripples);
      }
    `
  });
  const mesh=new T.Mesh(geometry,mat);mesh.name='六代机 · 尾焰';
  group.add(mesh);
  return (dt,state)=>{
    const goal=Math.min(1,Math.max(state.throttle||0,(state.speed||0)*.009,state.flying?.19:0));
    const a=1-Math.exp(-8*dt);
    uniforms.time.value=state.time||0;
    uniforms.power.value+=(goal-uniforms.power.value)*a;
    uniforms.flare.value+=((state.boost?1:0)-uniforms.flare.value)*a;
    const lift=state.flying?(1-T.MathUtils.smoothstep(state.speed||0,8,59))*
      (.61+.39*T.MathUtils.smoothstep(state.climb||0,0,24)):0;
    uniforms.lift.value+=(lift-uniforms.lift.value)*a;
  };
}
