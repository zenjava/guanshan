import * as T from 'three';
import {hydroUniforms,sampleGLSL} from '../../../world/water/application/basin.js';
import {air,gustGLSL} from '../../../world/weather/application/weather.js';
import {lakeRadius,TAU} from '../../../world/water/domain/watershed.js';
import {leafRelief} from '../../../world/flora/rendering/plant-optics.js';

const {sin,cos}=Math;
function plant(kind){
  const p=[],rgb=[],ix=[],uv=[];
  function v(x,y,z,r,g,b,u=x,t=z){
    p.push(x,y,z);rgb.push(r,g,b);uv.push(u,t);return p.length/3-1;
  }
  function mesh(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.userData.botanical=kind;
    geo.setIndex(ix);geo.computeVertexNormals();return geo;
  }
  return {v,ix,mesh};
}
export function reeds(){
  const {v,ix,mesh}=plant('reed');
  for(let i=0;i<2;i++){
    // A flexible blade curves away from the rolled younger leaf.
    const a=i*2.58,h=i?.81:1,arch=i?5.38:1.76;
    for(let j=0;j<=3;j++){
      const u=j/3,w=.53+.164*sin(3.14*u)-.31*u,light=.35+.64*u;
      for(const s of [-1,1]){
        const x=arch*u*u,z=w*s;
        const k=v(x*cos(a)-z*sin(a),-.55+h*u+.037*s*u,x*sin(a)+z*cos(a),light,light+.066,light*.86,s,u*.88);
        if(j&&s>0)ix.push(k-3,k-2,k,k-3,k,k-1);
      }
    }
    const k=v(arch*1.92*cos(a),-.55+h*1.15,arch*1.92*sin(a),1.21,1.08,.87,0,1);
    ix.push(k-2,k-1,k);
  }
  return mesh();
}
export function pads(){
  const {v,ix,mesh}=plant('pad');
  const c=v(0,-.21,0,.54,.7,.56);
  for(let j=0;j<=62;j++){
    const a=.103+j*(TAU-.206)/62,r=1+.03*cos(5*a)+.026*sin(8*a)-.062*cos(a)+.016*sin(17*a);
    const s=.795+.082*cos(4*a)+.047*sin(9*a);
    const k=v(r*cos(a),.22+.31*cos(3*a)+.13*sin(8*a),-r*sin(a),s,1.06*s,.83*s);
    if(j)ix.push(c,k-1,k);
  }
  return mesh();
}
export function blossoms(){
  const {v,ix,mesh}=plant('lily');
  for(let layer=0;layer<3;layer++){
    const count=[10,8,7][layer];
    for(let i=0;i<count;i++){
      const a=TAU*i/count+1.35*layer+.05*sin(4.4*i),dx=cos(a),dz=-sin(a);
      const h=.049*sin(3.5*i);
      const r=[1,.74,.407][layer]*(1+.048*sin(i*2.71)),y=[.29,.486,.375][layer]+h,w=[.228,.17,.087][layer];
      const petal=(rad,t,s,R,G,B)=>v(dx*rad-dz*s,t,dz*rad+dx*s,R,G,B,s/w,rad/r);
      const yellow=layer===2;
      const k=petal(.022,.05,0,1,.55,.032);
      for(let j=1;j<=5;j++){
        const f=j/6,span=w*Math.pow(sin(Math.PI*f),.69);
        for(let s=-1;s<=1;s++){
          const rise=.046+y*Math.pow(f,1.64)+.04*Math.abs(s)*sin(Math.PI*f)+h*s*f+.023*layer;
          const q=petal(f*r,rise,s*span,1,yellow?.37+.32*f:.51+.47*f,
            yellow?.009+.13*f:.308+.62*f-.12*s*s);
          if(s>-1){
            if(j===1)ix.push(k,q,q-1);
            else ix.push(q-4,q-3,q,q-4,q,q-1);
          }
        }
      }
      const t=petal(r,y+.067,0,1,yellow?.65:.91,yellow?.06:.94);
      ix.push(t-3,t-2,t,t-2,t-1,t);
    }
  }
  // The inner ring is short and nearly vertical. The outer filaments bow
  // outwards and carry two raised pollen sacs at their tips.
  for(let i=0;i<46;i++){
    const a=i*2.39996,dx=cos(a),dz=sin(a),layer=Math.sqrt((i+.5)/46);
    const reach=.032+.194*layer,high=.201+.157*layer+.032*sin(2.37*i);
    const put=(rad,t,s,r,g,b)=>v(dx*rad-dz*s,t,dz*rad+dx*s,r,g,b,0,0);
    const root=put(.053*layer,.086,0,.53,.19,.016);
    for(let j=0;j<3;j++){
      const u=[.54,.78,.948][j],w=[.015,.023,.017][j];
      for(let k=-1;k<=1;k++){
        const rad=reach*u*u+.032*(1-u)+.007*Math.abs(k);
        const q=put(rad,.086+u*(high-.086),w*k,1.37,j===0?.53:k?.85:.416,j===2?.055:.012);
        if(k!==-1){
          if(!j)ix.push(root,q,q-1);
          else ix.push(q-4,q-3,q,q-4,q,q-1);
        }
      }
    }
    const q=put(reach,high,0,1.59,1.23,.218);
    ix.push(q-3,q-2,q,q-2,q-1,q);
  }
  return mesh();
}
export function animateMargin(material,geometry,data,rooted){
  material.vertexColors=true;material.side=T.DoubleSide;
  if(!rooted){
    const depth=data.map(([m])=>(1-lakeRadius(m.elements[12],m.elements[14]))*139);
    geometry.setAttribute('shoreBand',new T.InstancedBufferAttribute(new Float32Array(depth),1));
  }
  const kind=geometry.userData.botanical;
  material.roughness=kind==='pad'?.43:.73;
  material.customProgramCacheKey=()=>'lake-margin-'+kind;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,air);
    if(!rooted)Object.assign(shader.uniforms,hydroUniforms);
    const header=rooted?gustGLSL:'attribute float shoreBand;\n'+sampleGLSL;
    const move=rooted?`
      float flex=smoothstep(-.27,.58,position.y);
      vec3 delta=flutter(root+stem*position,.068*flex*length(stem[1]),.012*flex);`:
      `vec3 delta=vec3(0.,waveField((root+stem*position).xz,shoreBand).x,0.);`;
    shader.vertexShader='varying vec3 bladeSite;\n'+header+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz;
      mat3 stem=mat3(instanceMatrix);
      bladeSite=vec3(uv,fract(dot(root.xz,vec2(.7183,.2743))));
      ${kind==='pad'?'transformed.y+=.137*length(uv)*sin(uv.x*7.+uv.y*3.+8.*bladeSite.z);':''}
      ${move}
      transformed+=transpose(stem)*delta/vec3(dot(stem[0],stem[0]),dot(stem[1],stem[1]),dot(stem[2],stem[2]));
    `);
    shader.fragmentShader='varying vec3 bladeSite;uniform float uWet;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 tissue=bladeSite.xy;
        float rim=abs(tissue.x);
        float radius=length(tissue);
        float phase=${kind==='pad'?'atan(tissue.y,tissue.x+.00001)*2.387324+.15*sin(13.*radius+bladeSite.z)':
          kind==='reed'?'tissue.x*4.5+.127*sin(tissue.y*7.+bladeSite.z)':'tissue.x*5./(.59+tissue.y)+.18*sin(tissue.y*8.)'};
        float fw=clamp(fwidth(phase),.004,.36);
        float vein=(1.-smoothstep(.017,.041+fw,abs(fract(phase+.5)-.5)))*(1.-smoothstep(.12,.33,fw));
        ${kind==='pad'?`
          float wear=smoothstep(.72,1.02,radius+.085*sin(31.*tissue.x+bladeSite.z));
          diffuseColor.rgb*=vec3(1.+.38*wear,1.-.17*wear,1.-.44*wear);
          float side=fract(phase+.5)-.5;
          float offshoot=radius*12.2-abs(side)*1.6+.14*sin(14.*phase);
          float minor=(1.-smoothstep(.012,.094+fw,abs(fract(offshoot)-.5)))*(1.-smoothstep(.18,.44,fwidth(offshoot)));
          float pigment=sin(43.*tissue.y+phase)*sin(26.*tissue.x-tissue.y*17.);
          diffuseColor.rgb*=vec3(.79,.966,.94)*(.72+.231*radius+vein*.187+minor*.085+.046*pigment);`:kind==='reed'?`
          diffuseColor.rgb*=.84+.22*tissue.y+.18*vein+.09*(1.-rim);`:`
          diffuseColor.rgb*=1.-vec3(.045,.149,.082)*vein;`}
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.081*vein-.22*uWet,.22,.96);`);
    leafRelief(shader,kind==='pad'?'.00073*vein':'.00017*vein');
  };
}
