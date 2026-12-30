import * as T from 'three';
import {inlet,mouth,lake,outlet} from '../domain/watershed.js';
import {jetAt} from '../domain/jet.js';
import {G} from '../domain/mechanics.js';

// Surface bubbles are passive parcels. At the hydraulic jump some are
// ejected above the sheet before returning to it. RK2 follows the two
// depth-integrated velocity components (including the transverse vortices).
export function inletFoam(parent,uniforms,sample){
  const count=1220,s=new Float32Array(count),n=s.slice(),age=s.slice(),life=s.slice(),kick=s.slice();
  const geom=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array(3*count),3).setUsage(T.DynamicDrawUsage);
  const sizes=new T.BufferAttribute(new Float32Array(2*count),2).setUsage(T.DynamicDrawUsage);
  geom.setAttribute('position',positions);geom.setAttribute('bubble',sizes);
  const screen={value:600},size=new T.Vector2();
  const mesh=new T.Points(geom,new T.ShaderMaterial({
    uniforms:{...uniforms,outputHeight:screen},depthWrite:false,transparent:true,
    vertexShader:`
      ${sample}
      uniform float outputHeight;
      attribute vec2 bubble;
      varying float opacity;
      void main(){
        vec3 p=position;
        float s=distance(p.xz,vec2(${mouth.x},${mouth.z}));
        p.y+=waveField(p.xz,s).x;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float pixel=outputHeight*projectionMatrix[1].y*bubble.x/max(.12,-eye.z);
        gl_PointSize=clamp(pixel,1.,32.);
        opacity=bubble.y*smoothstep(.36,1.46,pixel);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float opacity;
      uniform float uNight,uTwilight,uCloud;
      void main(){
        float r=length(gl_PointCoord-.5);
        vec3 rgb=vec3(.81,.96,.96)*(1.-.88*uNight)*(1.-.71*uTwilight)*(1.-.24*uCloud);
        gl_FragColor=vec4(rgb,opacity*(1.-smoothstep(.02,.51,r)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name='青潭 · 水跃卷气';
  mesh.visible=mesh.frustumCulled=false;
  mesh.renderOrder=4;parent.add(mesh);
  mesh.onBeforeRender=r=>{screen.value=r.getDrawingBufferSize(size).y};
  let seed=2706;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const flow={},near={};
  const {x:tx,z:tz,half,flare}=outlet;
  function spawn(i,initial){
    life[i]=2.2+16.6*rng()**2;
    age[i]=initial?life[i]*rng():0;
    s[i]=initial?age[i]*1.19/(1+.026*age[i]):.26*rng();
    n[i]=(half+flare*s[i])*.934*(rng()*2-1);
    kick[i]=.53+2.08*rng();
  }
  function move(dt,cam,clock,speed,wind){
    const pos=cam?.position;
    const active=pos&&Math.hypot(pos.x-inlet.x,pos.y-lake.y,pos.z-inlet.z)<121&&pos.y>lake.y-.36;
    const initial=!mesh.visible;
    mesh.visible=!!active;
    if(!active)return;
    for(let i=0;i<count;i++){
      if(initial||(age[i]+=dt)>=life[i])spawn(i,initial);
      jetAt(s[i],n[i],clock-dt*speed,speed,flow);
      jetAt(s[i]+.5*flow.u*dt,n[i]+.5*flow.v*dt,clock-.5*dt*speed,speed,near);
      s[i]+=dt*(near.u+.015*(tx*wind.x+tz*wind.y));
      n[i]+=dt*(near.v+.015*(tx*wind.y-tz*wind.x));
      const a=age[i],b=a/life[i],h=Math.max(0,(kick[i]-.5*G*a)*a);
      positions.setXYZ(i,mouth.x+tx*s[i]-tz*n[i],lake.y+.018+h,mouth.z+tz*s[i]+tx*n[i]);
      sizes.setXY(i,.034+.014*kick[i]+.028*Math.min(1,a),.84*(1-b)**2);
    }
    positions.needsUpdate=sizes.needsUpdate=true;
  }
  return move;
}
