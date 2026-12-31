import {vegetationDamage} from '../../flora/application/vegetation-damage.js';
import {recordPlant} from '../../../features/gallery/domain/catalogue.js';
import * as T from 'three';
import {scene, V,rod} from '../../graphics/model.js';
import {tiles} from '../../graphics/surfaces.js';
import {air,gustGLSL,wetnessGLSL} from '../../weather/application/weather.js';
// Microhabitats, not a solid green wall. Keep exposed stone between rooted
// runners, and leave the edge of the steps and the path clear.
const clips=[
 [37,24,288,302,161],[20,309,325,665,186],[472,600,786,967,619],
 [305,105,540,355,435],[30,685,264,930,170]
];
let seed=124375;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const vary=(a,b)=>a+rand()*(b-a);
const draw=a=>a[(rand()*a.length)|0];
const axis=V(0,0,1);
const {sin,cos}=Math;
export function wallGarden(){
 if(!tiles.shrub_03)return;
 const p=[],uv=[],c=[],ix=[],w=[];
 function blade(stalk,aim,scale,shade){
  const [l,t,r,b,mid]=draw(clips);
  const width=aim.clone().cross(axis).normalize(),normal=width.clone().cross(aim).normalize();
  const twist=vary(-.32,.24),sag=vary(.051,.18);
  const pigment=new T.Color(1+vary(-.1,.08),1+vary(-.04,.07),1+vary(-.1,.25));
  pigment.multiply(draw([new T.Color(.55,1.07,.72),new T.Color(.42,.89,.58),new T.Color(.48,.82,.61),new T.Color(.39,.79,.68)]));
  if(rand()<.055)pigment.setRGB(1.13,.72,.52);
  const length=scale*vary(.82,1.15);
  const start=p.length/3;
  for(let j=0;j<=4;j++)for(let k=0;k<3;k++){
   const f=j/4,s=k-1;
   const widthU=.5*(r-l)/(b-t)*scale*s;
   const d=stalk.clone().addScaledVector(width,widthU).addScaledVector(aim,length*f);
   d.addScaledVector(normal,scale*(.116*sin(Math.PI*f)+.073*s*s+twist*s*f*.5-sag*f*f));
   d.y-=.047*scale*(f*f*s*s);
   p.push(d.x,d.y,d.z);
   uv.push((l+(r-l)*k*.5)/1024,1-(b-(b-t)*f)/1024);
   const ratio=(.76+.34*f)*shade*(s===0?1.03:.93);
   c.push(pigment.r*ratio,pigment.g*ratio,pigment.b*ratio);
   w.push(f,scale);
   const i=start+j*3+k;
   if(j&&k)ix.push(i-4,i-3,i,i-4,i,i-1);
  }
 }
 function runner(x,y,z,length,slope,color,deep){
  recordPlant('ivy');
  const damage=vegetationDamage(scene);
  const phase=vary(0,6.28),dx=vary(-.57,.59);
  const steps=Math.max(5,Math.floor(length/vary(.067,.115)));
  let prev=V(x,y,z);
  const W=vary(.13,.225);
  for(let i=1;i<=steps;i++){
    const t=i/steps,shift=.13*(sin(phase+t*8.3)-sin(phase))+dx*t;
    const a=V(x+shift,y-length*t,z+shift*slope+.043+.036*sin(t*13.1+phase));
    damage.addLow('vine',a.x,a.y-.14,a.z,.28,.25);
    const thick=.0038*(1.32-.76*t);
    rod(prev.toArray(),a.toArray(),thick,color,thick*.91,4,false);
    const s=i%2?-1:1;
    const theta=vary(-.79,.24)-.33*t;
    const dir=V(s*cos(theta),sin(theta),vary(.17,.66)+slope*s).normalize();
    const b=a.clone().addScaledVector(dir,.031);
    const mag=W*(1-.27*t);
    rod(a.toArray(),b.toArray(),.0021,0x747441,.0018,3,false);
    blade(b,dir,mag,vary(.72,1.28)*deep);
    if(rand()<.51)blade(a,V(-s*vary(.19,.91),vary(-1,.15),.48).normalize(),mag*.88,vary(.63,1.13)*deep);
    prev=a;
  }
 }
 for(let i=0;i<283;i++){
  const x=vary(-17,10.29);
  const mass=.58+.23*sin(1.84*x)+.16*cos(.684*x)+.19*sin(3.6*x+.2);
  const length=vary(.53,1.18)*(.4+3.1*mass);
  if(length<.33)continue;
  runner(x,vary(-.094,.027),12.957+vary(0,.046),length,0,draw([0x354421,0x6f6734,0x654f22]),.82+mass*.21);
 }
 for(let i=0;i<191;i++){
  const x=vary(14.8,44.08);
  const wall=-14.42+.085*(x-14.3),mass=.53+.27*sin(.668*x)+.15*sin(1.89*x)+.13*cos(2.41*x);
  const len=vary(.47,1.29)*(.36+4.1*mass);
  if(len<.48)continue;
  runner(x,7.92,wall+.237+vary(0,.117),len,.085,0x786339,.87);
 }
 const geometry=new T.BufferGeometry();
 for(const [name,src,n] of [['position',p,3],['uv',uv,2],['color',c,3],['stemFlex',w,2]]){
   geometry.setAttribute(name,new T.Float32BufferAttribute(src,n));
 }
 geometry.setIndex(ix);geometry.computeVertexNormals();
 const shape={alphaMap:tiles['shrub_03-alpha'],alphaTest:.48,side:T.DoubleSide};
 const mat=new T.MeshStandardMaterial({...shape,vertexColors:true,map:tiles.shrub_03,normalMap:tiles['shrub_03-n'],
   normalScale:new T.Vector2(.63,.63),roughness:.529,alphaToCoverage:true});
 const depth=new T.MeshDepthMaterial({...shape,depthPacking:T.RGBADepthPacking});
 for(const m of [mat,depth]){
   m.customProgramCacheKey=()=>m===mat?'shorevine':'shorevine-depth';
   m.onBeforeCompile=shader=>{
     Object.assign(shader.uniforms,air);
     shader.vertexShader=gustGLSL+'\nattribute vec2 stemFlex;varying vec3 runnerSite;\n'+shader.vertexShader
       .replace('#include <begin_vertex>',`#include <begin_vertex>
         runnerSite=position;
         transformed+=flutter(position,.011*stemFlex.y*stemFlex.x,.069*stemFlex.y*stemFlex.x*stemFlex.x);`);
     if(m===depth)return;
     shader.fragmentShader=wetnessGLSL+'\nvarying vec3 runnerSite;uniform float uWet;uniform vec3 uLight;uniform float uSunPower;\n'+shader.fragmentShader
       .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
         float dew=surfaceWater(runnerSite,uWet);
         roughnessFactor-=.28*dew;
         diffuseColor.rgb*=1.-.21*dew;`)
       .replace('#include <aomap_fragment>',`#include <aomap_fragment>
          vec3 lightDir=(viewMatrix*vec4(uLight,0.)).xyz;
          reflectedLight.directDiffuse+=diffuseColor.rgb*max(.0,dot(-normal,lightDir))*.37*uSunPower;
          reflectedLight.directDiffuse*=cloudTransmission(runnerSite);`);
   };
 }
 const mesh=new T.Mesh(geometry,mat);
 mesh.name='毛石墙 · 攀缘草本';mesh.castShadow=mesh.receiveShadow=true;
 mesh.customDepthMaterial=depth;scene.add(mesh);
}
