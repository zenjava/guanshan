import {vegetationDamage} from '../../flora/application/vegetation-damage.js';
import {recordPlant} from '../../../features/gallery/domain/catalogue.js';
import * as T from 'three';
import {isLake,inCreek} from '../../water/domain/watershed.js';
import {upperJoin,lowerJoin,channel,grade,brook,width} from '../../water/domain/creek-course.js';
import {scene, mats, V, origin, quad, tri, box, rod, cut, patch, flush, tint, pi, tau, sides} from '../../graphics/model.js';
import {tiles,shared,surface} from '../../graphics/surfaces.js';
import {air,gustGLSL} from '../../weather/application/weather.js';
import {streamSurface} from '../../water/rendering/stream.js';
import {plant as undergrowth} from '../../flora/rendering/understory.js';
import {spray,tree,turf} from '../../flora/rendering/plants.js';
import {beginCanola, reserveTrack, sowBed} from '../../flora/rendering/canola.js';
import {leafCoverage,leafRelief} from '../../flora/rendering/plant-optics.js';

// Scene coordinates are in nominal metres. The lane centre and deck follow the aerial
// MNW 8-0 photograph, the settlement silhouette follows the magazine's 3-7 photograph.
// Distant features outside the photographed footprint are interpolated.
const {sin,cos,abs,min,max,hypot,sqrt}=Math;
const {lerp,smoothstep,clamp}=T.MathUtils;
const white=0xffffff;
let state=0;
function rand(){ state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296; }
function between(a,b){return a+(b-a)*rand()}
function choose(items){return items[Math.floor(items.length*rand())]}

const apron=-8.65;

// 8-0 is a near-nadir view. Place the roof centroids, not the footprints, on
// the camera rays: relief displaces the eaves several pixels by the lower edge.
// Each row gives [u,v], roof size in image px, ridge heading in the image,
// height over the lane, and kind. Only partly visible wings are extrapolated.
const laneSurvey=[
 [132,936,127,86,pi-.076,9.98,'deck'],
 [158,849,112,36,pi-.127,4.72,'forecourt'],
 [156,788,93,21,pi-.165,3.39,'lean-to'],
 [ 39,719,94,32,-1.755,4.79,'east'],
 [-14,730,95,37,-1.754,4.93,'west'],
 [ 17,659,57,21,pi-.265,3.44,'washhouse'],
 [  8,937,84,46,pi-.173,4.66,'west-gate'],
 [288,1018,75,55,pi+.363,4.18,'kiln'],
];
const nearLots=laneSurvey.map(([u,v,W,D,bearing,h,kind])=>{
 const scale=(109-apron-h-.208)*2*Math.tan(71*pi/360)/1065;
 const x=13+(-.5*(u-400)+.866*(v-532.5))*scale;
 const z=27.3+(-.866*(u-400)-.5*(v-532.5))*scale;
 const turn=2*pi/3-bearing;
 return {x,z,w:scale*W,d:scale*D,h,turn,cos:cos(turn),sin:sin(turn),kind};
});
export function laneHomestead(x,z,margin=0,down){
 return nearLots.some((b,i)=>{
   if(down?.('lane '+i))return false;
   const X=x-b.x,Z=z-b.z;
   return abs(b.cos*X-b.sin*Z)<b.w*.5+margin&&abs(b.sin*X+b.cos*Z)<b.d*.5+margin;
 });
}

const hillStart=x=>max(channel(x)+width(x)+3.45,48+17*(1-smoothstep(x,-30,-19)))+.57*sin(.345*x)+.43*sin(.71*x);
function height(x,z){
 const toe=hillStart(x),u=clamp((z-toe)/max(8,145-toe),0,1);
 const v=(33.1-4.1*sin(x*.045+1.1)+1.5*sin(.12*x))*u**1.139;
 const warp=.54*sin(.28*x+.067*z)+.41*sin(.59*x-.186*z)+.26*sin(x*.19-z*.35);
 return apron+v+7.5*smoothstep(z,119,145)+warp*smoothstep(u,0,.54);
}
export function valleyGround(x,z,base){
 if(x>48&&x<109&&z> -7&&z<80){
   // Ease the regional elevation grid into the level lanes and house aprons.
   // Keep the existing road and the opposite hillside outside the footprint.
   let edge=10;
   for(const b of nearLots){
     const X=x-b.x,Z=z-b.z;
     edge=min(edge,max(abs(b.cos*X-b.sin*Z)-b.w*.5,abs(b.sin*X+b.cos*Z)-b.d*.5));
   }
   base=lerp(apron,base,smoothstep(edge,1.213,5.038));
 }
 if(z<27 || abs(x)>100)return base;
 const weight=smoothstep(z,27,32)*(1-smoothstep(abs(x),83,112))*(1-smoothstep(z,143,165));
 let h=height(x,z); if(z>92)h=benchHeight(x,z,h);
 const dist=abs(z-channel(x))-width(x);
 // The underlying 2 m terrain grid is recessed. A finer strip supplies the exposed
 // cobble bed and banks, including oblique shoreline sections at the bend.
 // The original channel used to peter out on the last few metres before
 // each end. Hold the full cut to the join, then blend with the next bed.
 h-=2.58*(1-smoothstep(dist,.78,2.27))*(1-smoothstep(max(upperJoin-x,x-lowerJoin),0,6));
 return lerp(base,h,weight);
}


// A terrain decal atlas is baked once, never read back and never written per
// frame. R stores the local contact shade, G the cut earth and B the dense
// understorey. Every entry below uses the same coordinates as its 3D geometry.
let brush=null;
const atlasW=1280,atlasH=1024;
function beginMask(){
  if(typeof document==='undefined')return;
  const map=document.createElement('canvas');
  map.width=atlasW;map.height=atlasH;
  brush=map.getContext('2d');
  brush.fillStyle='#000';brush.fillRect(0,0,map.width,map.height);
  brush.setTransform(atlasW/192,0,0,atlasH/144,atlasW*.5,-atlasH/6);
  brush.globalCompositeOperation='lighter';
}
function dab(x,z,w,h,color,angle=0){
  if(!brush)return;
  brush.save();brush.translate(x,z);brush.rotate(angle);brush.scale(w,h);
  const g=brush.createRadialGradient(0,0,.095,0,0,1.);
  g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
  brush.fillStyle=g;brush.fillRect(-1,-1,2,2);brush.restore();
}
function trace(points,width,tone){
  if(!brush)return;
  brush.beginPath();brush.moveTo(points[0][0],points[0][1]);
  for(let j=1;j<points.length;j++)brush.lineTo(points[j][0],points[j][1]);
  brush.lineWidth=width;brush.strokeStyle=tone;brush.lineCap='round';brush.lineJoin='round';brush.stroke();
}
function applyMask(){
 if(!brush)return;
 const mask=new T.CanvasTexture(brush.canvas);
 mask.flipY=false;
 mask.minFilter=T.LinearMipmapLinearFilter;
 mask.anisotropy=4;mask.needsUpdate=true;
 for(const name of ['field','grass','stone','road']){
  const m=shared.get(name);
  if(!m)continue;
  const compile=m.onBeforeCompile;
  const key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-valley-mask-'+name;
  m.onBeforeCompile=function(shader,renderer){
   compile.call(this,shader,renderer);
   shader.uniforms.valleyCover={value:mask};
   shader.uniforms.valleySoil={value:tiles['valley-earth']};
   shader.fragmentShader='uniform sampler2D valleyCover,valleySoil;\n'+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      if(vSite.z>24.){
        vec2 pos=vSite.xz;
        vec2 uv0=(pos+vec2(96.,-24.))/vec2(192.,144.);
        vec3 c=texture2D(valleyCover,uv0).rgb;
        vec3 grit=texture2D(valleySoil,pos*.115+vSite.y*.137).rgb;
        float blend=smoothstep(24.,30.,pos.y);
        float g=blend*c.g;
        float b=blend*c.b;
        ${name==='field'||name==='grass'?`
         vec3 bare=grit*vec3(1.97,2.17,2.21)*(.77+.38*vn(pos*.28));
         float organic=clamp(.275*vn(pos*.35)+.43*vn(pos*.81)+.379*vn(pos*1.41),0.,1.);
         vec3 herbs=mix(vec3(.037,.082,.021),vec3(.136,.202,.049),organic);
         diffuseColor.rgb*=mix(vec3(1.),vec3(1.28,.934,.611),blend);
         diffuseColor.rgb=mix(diffuseColor.rgb,herbs,b*clamp(.74+.41*organic,0.,1.));
         diffuseColor.rgb=mix(diffuseColor.rgb,bare,clamp(g*(.84+.46*organic),0.,1.));
        `:''}
        diffuseColor.rgb*=1.-blend*c.r*.78;
      }`);
  };
  m.needsUpdate=true;
 }
 brush=null;
}


// The rail is beyond the finite sun-shadow map. Intersect the variable solar
// direction with the baluster planes, including the gaps between the uprights.
const crossingShade=`
 if(w.y< -7.62 && w.z>29.47 && w.z<56.44){
   vec2 c=vec2(.993395,.114747);
   vec2 a=vec2(-c.y,c.x);
   vec2 p=w.xz-vec2(-30.5,43.);
   float X=dot(c,p),Z=dot(a,p);
   float vx=dot(c,uLight.xz),vz=dot(a,uLight.xz);
   float t=(sign(vx)*1.525-X)/(vx+.00001);
   float y=t*uLight.y;
   float z=Z+t*vz;
   if(t>0.&&abs(X)<1.61&&abs(z)<11.69&&y>0.&&y<1.123){
     float bay=1.9235;
     float upright=abs(mod(z+.5*bay,bay)-.5*bay);
     float thin=abs(mod(z+bay/16.,bay/8.)-bay/16.);
     float penumbra=.016+.024*t+.49*fwidth(z);
     float sd=min(max(abs(y-.89)-.081,.138-y),abs(y-.221)-.039);
     sd=min(sd,max(thin-.036,abs(y-.538)-.307));
     sd=min(sd,max(upright-.104,y-1.037));
     sd=min(sd,y-.115);
     float occ=1.-smoothstep(-penumbra,penumbra,sd);
     diffuseColor.rgb*=mix(vec3(1.),vec3(.362,.412,.538),occ*clamp(uSunPower*(1.-uCloud*.84),0.,1.));
   }
   float wear=smoothstep(1.08,1.56,abs(X));
   diffuseColor.rgb*=1.-wear*(.32+.26*irregular);
   float grit=texture2D(vStrata,p*.773).g;
   if(grit>.293)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.193,.133,.091),clamp((grit-.293)*3.9,0.,.43));
 }
`;


// Recessed panes retain the real environment reflection. Normalised pane
// coordinates allow small, view-dependent reveals behind selected windows.
function houseGlass(){
 const glass=new T.MeshStandardMaterial({
   vertexColors:true,side:T.DoubleSide,roughness:.236,metalness:.154,envMapIntensity:.67
 });
 glass.name='valley-glass';
 glass.customProgramCacheKey=()=>glass.name;
 glass.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,air);
   shader.uniforms.paneDirt={value:tiles.stain};
   const fields='varying vec2 paneUv;varying vec3 paneWorld,paneNormal;\n';
   shader.vertexShader=fields+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      paneUv=uv;
      paneWorld=position;
      paneNormal=normal;`);
   shader.fragmentShader=fields+'uniform float uWet,uSunPower;uniform sampler2D paneDirt;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 sight=normalize(cameraPosition-paneWorld);
      vec3 wallAxis=vec3(paneNormal.z,0.,-paneNormal.x);
      float align=max(.233,abs(dot(sight,paneNormal)));
      float marked=step(255.,paneUv.x);
      float pane=floor(paneUv.x*.5);
      vec2 faceUv=vec2(paneUv.x-2.*pane,paneUv.y);
      float variant=fract(.183791*pane);
      float reveal=0.;
      float curtain=0.;
      if(marked>.5){
         vec2 q=faceUv-.102*vec2(dot(sight,wallAxis),sight.y)/align;
         float foldAmount=.132+.298*fract(variant*5.11);
         float hem=q.x+.014*sin(q.y*5.32+.783*pane);
         float sideA=1.-smoothstep(foldAmount-.015,foldAmount+.005,hem);
         float sideB=smoothstep(.967-foldAmount*.803,.988-foldAmount*.803,hem);
         float cloth=max(sideA,sideB*step(.549,variant));
         float wavy=sin(hem*59.+.42*sin(hem*33.14+1.44)+.74*pane);
         float folds=.761+.285*wavy+.074*sin(hem*122.);
         float border=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
         reveal=.84-.84*smoothstep(-.025,.035,border);
         float sideLight=1.-smoothstep(.638,1.,q.y);
         float back=.27+.244*sideLight+.151*variant;
         vec3 inside=diffuseColor.rgb*back*mix(1.,.32,reveal);
         curtain=cloth*step(.42,variant)*sideLight*(1.-reveal);
         vec3 fabric=mix(vec3(.138,.134,.121),vec3(.099,.143,.161),fract(pane*.723));
         inside=mix(inside,fabric*folds*(.624+.198*uSunPower),curtain*.842);
         float edge=min(min(faceUv.x,1.-faceUv.x),min(faceUv.y,1.-faceUv.y));
         diffuseColor.rgb=inside*mix(.43,1.,smoothstep(.0,.043,edge));
      }else diffuseColor.rgb*=.564;
      vec2 dustUv=vec2(dot(paneWorld,wallAxis),paneWorld.y);
      float rainVeil=texture2D(paneDirt,dustUv*vec2(2.359,.343)).g;
      diffuseColor.rgb*=.934+.272*rainVeil;`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+rainVeil*.227-.083*uWet,.13,.43);`)
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
      vec3 direction=reflect(-sight,paneNormal);
      float fresnel=pow(1.-min(1.,align),4.12);
      float sky=smoothstep(-.115,.28,direction.y);
      float glint=(.0051+.023*fresnel)*(.153+.847*sky)*(.37+.63*uSunPower);
      reflectedLight.directDiffuse*=.426;
      reflectedLight.indirectDiffuse*=.891;
      reflectedLight.indirectSpecular+=vec3(.748,.923,1.)*glint;`);
 };
 shared.set(glass.name,glass);
}

const renderMaterials=()=>{
 const setup=(id,texture,color,roughness,normal,detail='')=>{
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,map:tiles[texture]||null,
    color:new T.Color(...color),roughness,normalMap:tiles[texture+'-n']||null,normalScale:new T.Vector2(normal,normal)});
  const arm=tiles[texture+'-arm'];
  if(arm){
    mat.roughnessMap=arm;
    mat.aoMap=arm;
    mat.aoMapIntensity=.717;
    if(id==='white')for(const map of [mat.map,mat.normalMap,arm]){
      if(map){map.center.set(.5,.5);map.rotation=.5*pi;map.updateMatrix();}
    }
  }
  mat.name='valley-'+id;
  // White, mosaic, shutter, patch and damp vary by uniforms only. Three
  // still distinguishes texture slots and all other shader defines.
  mat.customProgramCacheKey=()=>detail?mat.name:'valley-basic-finish';
  mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,air);
   shader.uniforms.vStrata={value:tiles.stain};
   shader.vertexShader='varying vec3 vWorldValley;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWorldValley=position;');
   shader.fragmentShader='uniform float uWet,uSunPower,uCloud;uniform vec3 uLight;uniform sampler2D vStrata;varying vec3 vWorldValley;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
       vec3 w=vWorldValley;
       vec3 stains=texture2D(vStrata,w.xz*.137+w.y*vec2(.226,.271)).rgb;
       float irregular=stains.g-.204;
       diffuseColor.rgb*=max(.62,.967+irregular*.79)*(1.-uWet*.32);
       ${detail}`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.36,uWet*.79);');
  };
  shared.set(mat.name,mat);
 };
 setup('white','valley-white',[1.331,1.412,1.657],.831,.367);
 setup('mosaic','valley-mosaic',[5.19,6.113,6.765],.853,.443);
 setup('shutter','valley-shutter',[2.157,2.03,1.965],.846,.648);
 setup('patch','valley-patch',[2.832,3.69,4.186],.97,.774);
 setup('damp','valley-damp',[2.53,2.644,2.905],.958,.794);
 setup('gravel','valley-river',[1.245,1.255,1.13],.843,.82,
  'diffuseColor.rgb*=mix(.51,1.,smoothstep(-9.73,-8.64,w.y));');
 setup('mud','valley-earth',[1.38,1.41,1.18],.91,.74,`
    #ifdef USE_MAP
       vec3 clod=texture2D(map,vec2(w.z,w.x)*2.761+w.y*.84).rgb;
       vec3 flecks=texture2D(map,w.xz*6.83).rgb;
       diffuseColor.rgb*=clamp(.615+1.19*clod+.72*flecks,vec3(.58),vec3(1.41));
    #endif
 `);
 setup('slab','valley-concrete',[2.07,2.26,2.66],.852,.49,
  'diffuseColor.rgb*=.91+.86*irregular;'+crossingShade);
 setup('tile','valley-concrete',[3.031,3.364,3.692],.736,.22,`
  vec2 corner=vec2(w.x+w.z,w.y)*vec2(5.1,9.8);
  vec2 dist=abs(fract(corner)-.5);
  vec2 px=max(fwidth(corner),vec2(.002));
  vec2 border=1.-smoothstep(vec2(.0),px*.37,.5-dist-.016);
  float grout=max(border.x,border.y)*(1.-smoothstep(.11,.72,max(px.x,px.y)));
  float line=fract(w.y*.426);
  float drip=exp(-abs(line-.177)*16.)*(.47+.53*sin(w.x*16.+w.z*17.));
  diffuseColor.rgb*=1.-grout*.24-.182*drip;
 `);
 houseGlass();
 setup('flat','valley-concrete',[2.15,2.2,2.52],.923,.758,`
   float weather=texture2D(vStrata,w.xz*.147).r;
   float grain=texture2D(vStrata,w.xz*.586).g;
   float stain=clamp(.84*(weather-.16)+.719*(grain-.176),-.244,.414);
   float grit=texture2D(vStrata,w.xz*2.714).r;
   diffuseColor.rgb*=.844+.43*grain+.552*grit+stain;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.134,.136,.148),smoothstep(.18,.372,weather-grain)*.564);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.574,.581,.622),smoothstep(.309,.481,grain+.25*grit)*.448);
 `);
 setup('rail','granite',[3.54,4.47,5.63],.84,.454,`
   float base=1.-smoothstep(-8.016,-7.54,w.y);
   float textureWear=texture2D(vStrata,w.xy*.686+w.z*.421).g;
   float edgePatina=texture2D(vStrata,w.xz*.382-w.y*.413).g;
   float joint=(.46+.24*sin(w.z*4.76+w.x*.58))*(.57+textureWear);
   diffuseColor.rgb*=.864+.16*joint+.244*edgePatina-.199*base;
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.324,.548,.31),smoothstep(.38,.667,textureWear+.31*base)*.843);
 `);
};
const slab='valley-slab',earth='valley-mud',glazed='valley-tile',gravel='valley-gravel';
function rock(x,y,z,scale,shade){
 // Angular stones with a low, unequally tilted top and partly buried feet.
 const n=5+Math.floor(rand()*3),aspect=between(.53,1.32),H=between(.42,.86)*scale;
 const t=between(0,tau),a=[],b=[],c=[];
 for(let i=0;i<n;i++){
    const phi=t+tau*i/n+between(-.14,.14),r=between(.73,1.12);
    const dx=r*cos(phi)*scale,dz=r*sin(phi)*scale*aspect;
    a.push([x+dx*.81,y-H*.59,z+dz*.9]);
    b.push([x+dx,y+between(-.085,.31)*H,z+dz]);
    c.push([x+dx*.64+scale*.141,y+H*between(.542,.836),z+dz*.66]);
 }
 for(let i=0;i<n;i++){
   const j=(i+1)%n;
   quad(a[i],a[j],b[j],b[i],tint(shade,.36),'step',.147,.18,.117*i,.12,shade);
   quad(b[i],b[j],c[j],c[i],shade,'step',.137,.16,.12*i,.31,tint(shade,1.24));
   tri(c[i],c[j],[x+.092*scale,y+H*.872,z+.081*scale],tint(shade,1.2),'step');
 }
}

const yaw=-.115;
const bridgeX=(x,z)=>(x+30.5)*cos(yaw)-(z-43)*sin(yaw);
const bridgeZ=(x,z)=>(z-43)*cos(yaw)+(x+30.5)*sin(yaw);
const onSpan=(x,z,pad=0)=>abs(bridgeX(x,z))<1.59+pad&&abs(bridgeZ(x,z))<12.20+pad;
export function isBrook(x,z){
 return x>=upperJoin&&x<=lowerJoin&&abs(z-channel(x))<width(x)+.12&&!onSpan(x,z)
    ||inCreek(x,z,.12)||isLake(x,z);
}

function ribbon(ground){
 const positions=[],coords=[],indices=[];
 const beds=[],wetStones=[],steps=312,sections=24;
 let along=0;
 for(let i=0;i<=steps;i++){
  const x=lerp(upperJoin,lowerJoin,i/steps);
  const z=channel(x),w=width(x),y=brook(x);
  if(i)along+=grade(x)*137/steps;
  for(let j=0;j<=sections;j++){
    const f=j/sections*2-1,k=positions.length/3;
    positions.push(x,y,z+f*w*1.04);
    coords.push(along,f);
    if(i&&j)indices.push(k-sections-2,k-1,k,k-sections-2,k,k-sections-1);
  }
  for(const s of sides){
   const color=choose([0x958c79,0x978e7a,0xa69d8a,0x898575]);
   const bank=height(x,z+s*(w+3.6))+.035;
   const p=(offset,h)=>[x,h,z+s*(w+offset)];
   const raised=between(-.084,.084);
   const row=[
    [x,y-.504,z],p(-w*.42,y-.282),p(-w*.129,y-.144+raised*.35),
    p(0,y-.006+raised*.19),p(.365,y+.124+raised),
    p(.793,y+.241+raised*1.42),p(1.259,lerp(y,bank,.637)+raised),
    p(1.86,bank-.096+raised*.84),p(2.656,bank+.025+raised*.53),
    p(3.66,bank+.006),p(4.8,ground(x,z+s*(w+4.8))-.013)
   ];
   const prev=beds[s];
   if(i){
     for(let k=0;k<row.length-1;k++){
       const mat=k<5?gravel:k<7?earth:'field';
       const c=k<5?(k<3?0x989478:0xc7c2ad):k<7?0xacaa86:0xbacd86;
       const q=[prev[k],row[k],row[k+1],prev[k+1]];
       const u=k<6?.426:.28;
       patch(q,q.map(([x,y,z])=>[x*u,(z+s*y*.67)*u]),tint(c,.931+.08*sin(x*1.37+k*.69)),mat);
     }
   }
   beds[s]=row;
   for(let k=0;k<2;k++){
     let edge=between(1.12,6.46);
     const j=Math.floor(edge),r=edge-j;
     const X=x+between(-.177,.177);
     const Y=lerp(row[j][1],row[j+1][1],r);
     const Z=lerp(row[j][2],row[j+1][2],r);
     if(onSpan(X,Z,.02)&&abs(bridgeZ(X,Z))>6.6)continue;
     if((x<-9&&x>-44||rand()<.31) && rand()>.14){
      const r=between(.043,.441)*(rand()<.139?1.95:1);
      rock(X,Y-.027,Z,r,color);
      if(Y+r*.47>y&&Math.abs(Z-z)<w+r*.35)wetStones.push({x:X,z:Z,r});
     }
   }
   const G=row[6+Math.floor(rand()*3)];
   // Narrow-leaved stands root in the gravel shoulder; low tufts reach over the water.
   if(x>-49&&x<38&&abs(bridgeX(x,G[2]))>1.93){
      const phase=.5+.5*sin(x*1.029+s+.91*sin(x*.886));
      const sunward=phase>.431||i%7===0;
      const edge=row[sunward?6:7];
      if(sunward){
        const leafH=.313+.275*phase+.15*sin(i*1.136);
        plant(x,edge[1]-.064,edge[2],.647*i,leafH,3);
        if(phase>.662){
           const wet=row[5];
           plant(x,wet[1]-.048,wet[2],.946*i,.332+.157*phase,3);
           plant(x+.163,edge[1]-.098,edge[2]+s*.216,1.913*i,leafH*.78,3);
        }
      }
      if(abs(x+26.)<18.27 && i%4===0 && phase>.317){
         const dry=row[7];
         const species=i%12===0?'shrub_03':i%8===0?'grass_medium_02':'fern_02';
         undergrowth(species,x,dry[1]-.035,dry[2],.388+.458*phase);
      }
   }
   if(i%3===1&&x>-48&&x<34&&abs(bridgeX(x,G[2]))>1.88){
      const station=row[5+i%2];
      const drift=.517+.235*sin(2.71*x+s);
      if(drift>.34){
        plant(x,station[1]-.025,station[2],1.79*x,drift,3);
        if(drift>.601){
          plant(x+.117,station[1]-.066,station[2]-.053,1.06*x,drift*.74,3);
          turf(x-.169,station[1]-.019,station[2],drift*.54,6,false);
        }
      }
   }
   if(!onSpan(x,G[2],.52)&&x>-55){
    const h=between(.176,.694);
    turf(x,G[1]-.035,G[2],h,6,rand()<.18);
    if(rand()<.404) spray(x,G[1]+h*.43,G[2],h*between(1,2.37),choose([0x61852a,0x729134,0x476832,0x4b7528]),false,12);
    if(rand()<.113) turf(x,row[5][1]-.035,row[5][2],h*1.4,14,true);
   }
  }
 }
 streamSurface(positions,coords,indices,null,false,wetStones);
}

const deckY=z=>.19-.52*smoothstep(abs(z),8.6,12.2);
function bridge(){
 origin(-30.5,-8.19,43,yaw);
 const rail=0xae7b52,cap=0xc29669;
 const point=(x,z,h=0)=>[x,deckY(z)+h,z];
 // The original walk-lane tangent runs through the centre of both ramps.
 // Deck and chamfered fascia are one continuous strip with no coplanar plates.
 const crossSection=[
  [-1.60,-.38,0x978877],[-1.66,-.292,0xaca598],[-1.66,-.055,0xbba991],
  [-1.604,0,0x8a7967],[-1.275,0,0xbfae9a],[-1.115,0,0xd0bdad],
  [-.79,0,0xe1cfbd],[-.53,0,0xdac7b0],[0,0,0xccbba5],
  [.58,0,0xdcc9b1],[.86,0,0xe6d1bc],[1.19,0,0xc4b49a],
  [1.41,0,0xb29c82],[1.604,0,0x94897a],[1.66,-.055,0xc9bdab],
  [1.66,-.292,0xb4a690],[1.6,-.38,0x827760]
 ];
 const count=72;
 for(let i=0;i<count;i++){
   const a=-12.2+i*24.4/count,b=-12.2+(i+1)*24.4/count;
   for(let k=0;k<crossSection.length;k++){
    const [x,h,c]=crossSection[k], [X,H,C]=crossSection[(k+1)%crossSection.length];
    const mat=h===0&&H===0?slab:'step';
    quad(point(x,a,h),point(x,b,h),point(X,b,H),point(X,a,H),
      c,mat,(b-a)/2.714,hypot(X-x,H-h)/2.714,a/2.714,x/2.714,C);
   }
 }
 for(const z of [-11.85,-8.371,-4.145,.153,4.35,8.58,11.89]){
   quad(point(-1.415,z,.003),point(1.415,z,.003),point(1.415,z+.015,.003),point(-1.415,z+.015,.003),0x504a3f,'valley-rail');
 }
 for(const s of sides){
  let x=s*1.525;
  const bays=12;
  for(let i=0;i<=bays;i++){
    const a=lerp(-11.541,11.541,i/bays),y=deckY(a),end=!i||i===bays;
    const r=end?.306:.21;
    cut(x,y+.517,a,r,.934,r,tint(rail,between(.87,1.091)),'valley-rail',.018);
    cut(x,y+.116,a,r+.064,.23,r+.055,0x896346,'valley-rail',.014);
    cut(x,y+.967,a,r+.053,.085,r+.053,0xa47e58,'valley-rail',.014);
    cut(x,y+1.039,a,r+.022,.077,r+.022,cap,'valley-rail',.021);
    if(i===bays)continue;
    const b=lerp(-11.541,11.541,(i+1)/bays);
    const deckRail=(lo,hi,w,c)=>{
     const p=(z,d,h)=>point(x+d*w,z,h);
     quad(p(a,-1,lo),p(b,-1,lo),p(b,-1,hi),p(a,-1,hi),tint(c,.651),'valley-rail',1.04,hi-lo,a,.38,c);
     quad(p(b,1,lo),p(a,1,lo),p(a,1,hi),p(b,1,hi),tint(c,.656),'valley-rail',1.04,hi-lo,a,.39,c);
     quad(p(a,-1,hi),p(b,-1,hi),p(b,1,hi),p(a,1,hi),tint(c,1.13),'valley-rail',1.04,w*1.6,a,.37);
     quad(p(b,-1,lo),p(a,-1,lo),p(a,1,lo),p(b,1,lo),tint(c,.43),'valley-rail',1.04,w*1.6,a,.37);
    };
    deckRail(-.067,.119,.113,0x958574);
    deckRail(.184,.26,.059,rail);
    deckRail(.814,.93,.066,rail);
    rod(point(x,a,.933),point(x,b,.933),.065,cap,.065,9,false);
    for(let j=1;j<=7;j++){
     const z=lerp(a,b,j/8);
     const y=deckY(z);
     const c=tint(rail,between(.73,1.17));
     box(x,y+.528,z,.072,.598,.072,c,'valley-rail');
     box(x,y+.282,z,.087,.077,.087,tint(c,.79),'valley-rail');
     box(x,y+.733,z,.089,.057,.089,tint(c,1.1),'valley-rail');
    }
    if(i%3===1){
      // Scuppers through the verge, a dark inner lip with a few cast bars.
      const X=s*1.338,Z=a+.51;
      quad(point(X-.065,Z-.113,.004),point(X-.065,Z+.113,.004),
        point(X+.065,Z+.113,.004),point(X+.065,Z-.113,.004),0x3b3b35);
      for(let j=-2;j<=2;j++)box(X,deckY(Z)+.007,Z+j*.04,.14,.009,.012,0x766e5d);
    }
  }
  box(s*1.372,-.493,0,.219,.49,17.96,0x9f9280,'step');
  for(const z of [-4.674,4.437]){
    const x=s*.992;
    box(x,-.47,z,.87,.394,.74,0xa59a82,'step');
    box(x,-1.443,z,.615,1.968,.63,0x807e6b,'stone');
    box(x,-1.855,z,.867,.504,.892,0x696458,'stone');
    box(x,-.957,z,.641,.049,.656,0x9b947b,'step');
  }
  for(const z of [-8.29,8.29]){
    box(s*.854,-.845,z,1.707,1.128,.716,0x787568,'stone');
    box(s*1.543,-.868,z+Math.sign(z)*1.316,.462,1.339,2.654,0x9c927b,'stone');
  }
 }
 origin();
}


// The following coordinates are pixels in the 800×1065 aerial. Each parcel
// stores the row count, the cultivated width in pixels and a traced centreline.
// A crescent-shaped stand of taller crops is left between the two raised beds.
const parcels=[
 [5,26,0,[315,383],[341,374],[366,361]],
 [4,19,2,[353,398],[375,391],[394,371]],
 [3,16,1,[308,399],[329,393],[349,393]],
 [3,17,0,[284,423],[319,414],[347,412]],
 [4,17,1,[239,443],[276,426],[301,418]],
 [4,21,0,[230,472],[253,462],[277,457],[298,441]],
 [3,14,1,[313,454],[337,442],[371,441]],
 [3,16,1,[346,471],[363,478],[381,472]],
 [5,31,0,[182,502],[223,506],[267,499],[289,493]],
 [5,25,0,[144,522],[169,519],[198,521]],
 [6,31,3,[148,547],[222,542],[271,537],[318,528],[340,513],[344,483]],
 [6,33,0,[146,579],[178,573],[211,570]],
 [5,31,2,[214,575],[231,573],[255,565]],
 [3,15,0,[263,566],[286,556]],
 [4,19,0,[150,611],[195,607],[230,601]],
 [5,23,1,[98,574],[117,615],[137,624],[172,632]],
 [4,28,2,[110,548],[118,570],[130,594]],
 [4,25,1,[45,528],[74,510],[97,503],[138,512]],
 [5,27,0,[45,477],[77,467],[108,459]],
 [4,21,0,[111,452],[135,443],[168,435]],
 [3,14,1,[133,481],[158,471],[189,479]],
 [5,38,0,[-8,621],[27,607],[67,599]],
 [4,19,0,[373,576],[392,543],[406,526]],
 [3,16,2,[416,486],[432,460],[450,442]],
 [3,19,0,[462,147],[476,123],[494,81],[507,57]],
];
const crops=[0x527336,0x758342,0x87683b,0x66822d];


// The aerial shows darker, low mounds, upright narrow-leaved rows and exposed
// soil. These are growth forms, not an identification of individual cultivars.
// Each broad blade samples one intact vein axis in the photographed CC0 atlas.
// Coordinates run from petiole to tip with the last value the half-width in px.
const veinAtlas=[
 [496,852,489,637,109],[177,154,19,147,95],[221,381,36,401,88],
 [535,226,357,288,98],[826,862,989,884,89],[191,641,23,646,86]
];
const narrowAtlas=[[.557,.841,.555,.314,.044],[.251,.857,.212,.321,.044],[.771,.849,.702,.317,.039]];
const batches=new Map(),archetypes=new Map();
let rootMap;
const fieldGrid={x:-64,z:24,width:128,depth:88,pitch:12};
function startCrops(){
 batches.clear();archetypes.clear();
 const {width,depth,pitch}=fieldGrid;
 rootMap=new Uint8Array(width*depth*pitch*pitch);
}
function shadeRoot(x,z,r,intensity=1){
 const {width,depth,pitch}=fieldGrid;
 const u=(x-fieldGrid.x)*pitch,v=(z-fieldGrid.z)*pitch;
 const n=width*pitch,m=depth*pitch,rad=max(1.53,r*pitch);
 for(let j=max(0,Math.floor(v-rad));j<=min(m-1,v+rad);j++){
   for(let i=max(0,Math.floor(u-rad));i<=min(n-1,u+rad);i++){
      const d=((u-i-.5)**2+(v-j-.5)**2)/(rad*rad);
      if(d>=1)continue;
      const k=i+j*n,occ=(1-d)**2*intensity;
      rootMap[k]=min(255,Math.round(rootMap[k]+(255-rootMap[k])*occ));
   }
 }
}
function rootShading(){
 const {width,depth,pitch}=fieldGrid;
 const t=new T.DataTexture(rootMap,width*pitch,depth*pitch,T.RedFormat);
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 // The main directional shadow map only covers the heritage house. Bake soft
 // contact at the actual plant roots, keeping wet roughness on the soil.
 for(const id of ['valley-mud','valley-gravel','grass','field']){
    const m=shared.get(id);if(!m)continue;
    const old=m.onBeforeCompile,key=m.customProgramCacheKey();
    const site=id.startsWith('valley-')?'vWorldValley':'vSite';
    m.customProgramCacheKey=()=>key+'-row-shade';
    m.onBeforeCompile=function(shader,r){
       old.call(this,shader,r);
       shader.uniforms.rowShade={value:t};
       shader.fragmentShader='uniform sampler2D rowShade;\n'+shader.fragmentShader
        .replace('#include <aomap_fragment>',`#include <aomap_fragment>
           vec2 loc=(${site}.xz-vec2(-64.,24.))/vec2(128.,88.);
           if(all(greaterThan(loc,vec2(.0)))&&all(lessThan(loc,vec2(1.)))){
             float rootOcclusion=texture2D(rowShade,loc).r;
             reflectedLight.indirectDiffuse*=1.-rootOcclusion*.71;
             reflectedLight.directDiffuse*=1.-rootOcclusion*.868;
             reflectedLight.directSpecular*=1.-rootOcclusion*.537;
           }`);
    };
    m.needsUpdate=true;
 }
}
function cropMaterial(reed){
 const id=reed?'shrub_02':'valley-blade';
 const name=reed?'valley-reeds':'valley-crop';
 const material=new T.MeshStandardMaterial({
   vertexColors:true,side:T.DoubleSide,map:tiles[id]||null,normalMap:tiles[id+'-n']||null,
   normalScale:new T.Vector2(.635,.635),roughness:reed?.718:.667,
   color:reed?new T.Color(1.107,1.77,.931):new T.Color(1.613,2.139,1.265),
   alphaMap:reed?null:tiles[id+'-alpha']||null,alphaTest:reed?0:.394,alphaToCoverage:!reed
 });
 material.name=name;material.customProgramCacheKey=()=>name;
 material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,air);
    shader.vertexShader=gustGLSL+`
     attribute vec4 blade;
     varying vec4 organ;
     varying vec3 leafSite;
    `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     organ=blade;
     mat4 trunkMatrix=modelMatrix*instanceMatrix;
     vec3 plantRoot=trunkMatrix[3].xyz;
     mat3 basis=mat3(trunkMatrix);
     leafSite=plantRoot+basis*position;
     float size=length(basis[1]);
     float stem=blade.w*blade.w;
     float tip=blade.y*blade.y;
     // Each leaf has its own inclination. Younger blades stay upright while
     // old blades flex closer to soil, with one angular phase per root.
     float rosette=dot(plantRoot.xz,vec2(1.6,3.1));
     float lean=sin(rosette+blade.z*38.5);
     float skew=sin(rosette*.674+blade.z*66.7);
     float fold=(.12*lean+skew*.074)*blade.y;
     transformed.xz*=1.+fold;
     transformed.y*=1.-fold*(.22+.78*blade.z);
     transformed.y+=.036*tip*lean;
     transformed.xz+=vec2(-position.z,position.x)*(.177*skew*blade.y);
     vec3 drive=plantRoot+(leafSite-plantRoot)*.83;
     vec3 bend=flutter(drive,size*stem*${reed?'.104':'.047'},size*tip*${reed?'.047':'.024'});
     bend.y-=size*tip*.016*length(bend);
     vec3 scales=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
     transformed+=transpose(basis)*bend/max(scales,vec3(.00002));`);
    shader.fragmentShader=`uniform vec3 uLight;
     uniform float uWet,uSunPower,uRain;
     varying vec4 organ;
     varying vec3 leafSite;
    `+shader.fragmentShader
     .replace('#include <color_fragment>',`#include <color_fragment>
       float side=abs(organ.x);
       float tBlade=organ.y;
       float petiole=1.-smoothstep(.105,.251,tBlade);
       float ribWidth=max(.017,.117*(1.-tBlade));
       float aa=clamp(fwidth(organ.x),.003,.27);
       float vein=1.-smoothstep(ribWidth*.35,ribWidth+aa,side);
       float arc=tBlade-side*(.067+.079*tBlade)-side*side*.054;
       float minor=1.-smoothstep(.019,.033+min(.088,fwidth(arc)*3.),
         abs(fract(arc*8.31+organ.z+.11*sign(organ.x))-.5));
       float age=organ.z;
       vec3 tissue=diffuseColor.rgb;
       float luma=dot(tissue,vec3(.214,.704,.082));
       tissue=mix(tissue,luma*vec3(.669,1.076,.52),.286);
       float edgeWear=smoothstep(.72,1.,side)*smoothstep(.68,1.,age)*.45;
       tissue=mix(tissue,luma*vec3(1.33,.913,.331),edgeWear);
       vec3 stalk=vec3(.231,.362,.128);
       diffuseColor.rgb=mix(tissue,stalk*(.53+.64*tBlade),petiole*.89);
       diffuseColor.rgb+=vec3(.158,.168,.077)*(vein*.875+minor*.334*(1.-side*.81))*(.92-.51*tBlade);
       float beneath=gl_FrontFacing?0.:1.;
       diffuseColor.rgb*=mix(vec3(1.),vec3(1.12,1.086,1.232),beneath);
       diffuseColor.rgb*=1.-uWet*.213;`)
     .replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
       diffuseColor.a=max(diffuseColor.a,petiole);`)
     .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
       roughnessFactor=clamp(roughnessFactor+.084*beneath+.079*vein-.217*uWet,.22,.962);`)
     .replace('#include <aomap_fragment>',`#include <aomap_fragment>
       vec3 incident=(viewMatrix*vec4(uLight,0.)).xyz;
       float back=max(.0,dot(-normal,incident));
       float forwardScatter=pow(max(.0,dot(-incident,normalize(vViewPosition))),5.);
       float thin=(.12+.391*back+.573*forwardScatter)*(.864-.313*vein);
       float cover=.39+.61*organ.w;
       reflectedLight.indirectDiffuse*=cover;
       reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.13,1.,.769)*thin*uSunPower;
       reflectedLight.directDiffuse*=.54+.46*cover;
       reflectedLight.directSpecular*=.43+.396*uWet;`);
    if(!reed)leafCoverage(shader,true);
    leafRelief(shader,'(.00043*vein+.000173*minor)*(1.-.87*petiole)');
 };
 shared.set(name,material);
 return material;
}
// The centre vein and the two margins have different tangents. Successive
// leaves use a golden angle with shorter curled blades at the heart and the
// oldest leaves sprawling close to the soil. No camera-facing polygons.
function cropShape(group,lod){
 const key=group+':'+lod;if(archetypes.has(key))return archetypes.get(key);
 const reed=group===3;
 const points=[],uv=[],col=[],info=[],idx=[];
 const rings=reed?[8,4,3][lod]:[12,6,3][lod],across=lod===2?1:lod===1?2:reed?4:6;
 const count=reed?[15,9,6][lod]:[12,8,6][lod];
 const salt=group===0?.273:group===1?.547:.694;
 const noise=i=>{const n=sin(i*32.726+salt)*992.328;return n-Math.floor(n)};
 for(let k=0;k<count;k++){
   const age=(k+.416)/count;
   const a=k*2.39996+.51*noise(k+2)+.37*age;
   const ax=cos(a),az=sin(a);
   const length=(.407+.57*sin(age*pi*.76))*(.835+.333*noise(k+12));
   const lean=reed?.143+.697*age:group===1?.109+.654*age:.186+.784*age;
   const yMax=reed?1.322-.267*age:group===1?1.171-.49*age:.946-.483*age;
   const radius=reed?.03+.022*noise(k+33):(.177+.102*noise(k+44))*(group===1?.783:1.017);
   const twist=noise(k+15)-.5;
   const start=points.length/3;
   const [u0,v0,u1,v1,du]=(reed?narrowAtlas:veinAtlas)[(k+group)%(reed?narrowAtlas:veinAtlas).length];
   const dd=hypot(u1-u0,v1-v0);
   for(let j=0;j<=rings;j++){
      const t=j/rings;
      const blade=clamp((t-.139)/.861,0,1);
      const reach=lean*(t*.364+.636*t**1.561);
      const pitch=sin(t*pi)*(.125+.157*age);
      const drop=(reed?.429:.276)*age*t**3.45;
      const offset=twist*length*.176*t*t;
      const outline=reed?.137+sin((.088+.912*t)*pi)**.821:
        .084+sin(pi*blade)**.581*(.673+.669*blade);
      const radiusAt=radius*length*outline;
      const height=length*(t*yMax+pitch-drop);
      for(let m=0;m<=across;m++){
         const side=2*m/across-1;
         const edge=abs(side);
         const ripple=(.056*sin(t*23.+k*3.19+side*2.41)+.028*sin(t*42.+k*1.77-side*6.1))*edge;
         const dx=offset+side*radiusAt*(1.+ripple);
         const crest=radiusAt*(.315*side*side+.046*edge+.231*twist*side+1.36*ripple+.039*sin(side*5.63+t*16.44+k));
         const dy=height+crest+side*twist*radiusAt*(t-.43);
         points.push(ax*length*reach-az*dx,dy,az*length*reach+ax*dx);
         const s=reed?t*.934+.021:.067+blade*.597;
         const deviation=(reed?.633:.547)*du*outline*side;
         const u=lerp(u0,u1,s)-(v1-v0)*deviation/dd;
         const v=lerp(v0,v1,s)+(u1-u0)*deviation/dd;
         uv.push(reed?u:u/1024,1-(reed?v:v/1024));
         const light=(.39+.649*sqrt(t))*(1-.193*age)*(1-.096*edge);
         col.push(light*(.911+.284*age),light*(1.121-.122*age),light*(1.329-.35*age));
         info.push(side,t,age,clamp(height*.851+t*.174,0,1));
         if(j&&m){
           const k0=start+j*(across+1)+m;
           idx.push(k0-across-2,k0-1,k0,k0-across-2,k0,k0-across-1);
         }
      }
   }
 }
 const geo=new T.BufferGeometry();
 for(const [name,array,size] of [['position',points,3],['uv',uv,2],['blade',info,4],['color',col,3]])
   geo.setAttribute(name,new T.Float32BufferAttribute(array,size));
 geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
 archetypes.set(key,geo);
 return geo;
}
function plant(x,y,z,angle,size,type){
 const id=type+':'+Math.floor(x/3.1)+':'+Math.floor(z/3.1);
 if(!batches.has(id))batches.set(id,{type,rows:[]});
 const s=sin(x*2.432+z*3.17),q=sin(x*12.35-z*6.59);
 const h=size*(type===3?1.106:type===1?.932:.937);
 const scale=h*(1.01+.126*s);
 const M=new T.Matrix4().makeRotationFromEuler(new T.Euler(.141*s,angle+q*1.517,.104*q,'YXZ'));
 M.scale(V(scale,h,h*(1-.113*q))).setPosition(x,y-.015,z);
 const tone=type===3?[.932,1.033,.846]:type===1?[1.059,1.057,.904]:[.986,1.065,1.255];
 const c=new T.Color(...tone).multiplyScalar(.947+.182*q+.136*s);
 batches.get(id).rows.push([M,c]);
 shadeRoot(x,z,scale*(type===3?.723:1.223),.947);
}
// A camera can see the entire slope and hundreds of separately planted rows.
// Cull small groups of roots against the current frustum, then assemble at most
// three instance buffers per growth form. A still camera does not upload them.
class CropBeds extends T.LOD{
 constructor(type,beds,material){
   super();
   this.name='valley-crop-bed';
   this.projection=new T.Matrix4();
   this.view=new T.Frustum();
   this.eye=V();
   this.cells=[];
   const pos=V(),extent=new T.Box3();
   let capacity=0;
   for(const {rows} of beds){
      const cells=new Float32Array(rows.length*16),colors=new Float32Array(rows.length*3);
      const region=new T.Box3();
      let maxSize=0;
      for(let i=0;i<rows.length;i++){
         const [m,c]=rows[i];
         region.expandByPoint(pos.setFromMatrixPosition(m));
         maxSize=max(maxSize,m.getMaxScaleOnAxis());
         m.toArray(cells,i*16);
         c.toArray(colors,i*3);
      }
      region.expandByScalar(maxSize*.945+.115);
      extent.union(region);
      capacity+=rows.length;
      this.cells.push({region,sphere:region.getBoundingSphere(new T.Sphere()),
        matrices:cells,colors,count:rows.length,level:-1});
   }
   for(let j=0;j<3;j++){
      const mesh=new T.InstancedMesh(cropShape(type,j),material,capacity);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
      mesh.instanceColor.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled=false;
      mesh.boundingSphere=extent.getBoundingSphere(new T.Sphere());
      mesh.matrixAutoUpdate=false;
      mesh.name='valley-crop-'+type+'-'+j;
      mesh.castShadow=false;mesh.receiveShadow=true;
      mesh.visible=false;mesh.count=0;
      this.addLevel(mesh,[0,6.72,21.5][j],.086);
   }
 }
 update(camera){
   this.view.setFromProjectionMatrix(this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   this.eye.setFromMatrixPosition(camera.matrixWorld);
   let dirty=0;
   for(const cell of this.cells){
      const old=cell.level;
      const d=this.eye.distanceTo(cell.sphere.center)/(camera.zoom||1);
      let level=-1;
      if(d<136&&this.view.intersectsBox(cell.region)){
        level=d<(old===0?7.314:6.72)?0:d<(old===1?23.35:21.5)?1:2;
      }
      if(old!==level){
         if(old>=0)dirty|=1<<old;
         if(level>=0)dirty|=1<<level;
         cell.level=level;
      }
   }
   for(let j=0;j<3;j++){
      if(!(dirty&(1<<j)))continue;
      const mesh=this.levels[j].object;
      let n=0;
      for(const cell of this.cells)if(cell.level===j){
          mesh.instanceMatrix.array.set(cell.matrices,n*16);
          mesh.instanceColor.array.set(cell.colors,n*3);
          n+=cell.count;
      }
      mesh.count=n;
      mesh.visible=n>0;
      if(n)for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
         attr.clearUpdateRanges();
         attr.addUpdateRange(0,n*attr.itemSize);
         attr.needsUpdate=true;
      }
   }
 }
}
function finishCrops(){
 const green=cropMaterial(false),rush=cropMaterial(true),damage=vegetationDamage(scene);
 const lots=Array.from(batches.values());
 for(const type of [0,1,3]){
    const beds=lots.filter(g=>g.type===type);
    recordPlant('bed-'+type,beds.reduce((n,g)=>n+g.rows.length,0));
    if(beds.length)scene.add(new CropBeds(type,beds,type===3?rush:green));
    for(const {rows} of beds)for(const [m] of rows){
      const p=m.elements,h=m.getMaxScaleOnAxis();
      damage.addLow('crop',p[12],p[13],p[14],h,h*.78);
    }
 }
 batches.clear();rootShading();
}
// The kitchen plots and the far terraces share planting coordinates with
// their actual top faces. Keep the stone bridge, tea shoots and house decks
// clear right out to the spread of a flowering branch.
function arable(x,z){
 if(onSpan(x,z,.46)||abs(z-channel(x))<width(x)+1.57)return false;
 if(x> -18.78&&x< -10.19&&z>33.51&&z<35.59)return false;
 if(x>44&&laneHomestead(x,z,.83))return false;
 if(z>82)for(const house of homes){
    const dx=x-house.x,dz=z-house.z;
    if(abs(dz)>9||abs(dx)>14)continue;
    const X=house.cos*dx-house.sin*dz,Z=house.sin*dx+house.cos*dz;
    if(abs(X)<house.w*.5+.85&&Z> -house.d*.5-2.76&&Z<house.d*.5+1.62)return false;
 }
 shadeRoot(x,z,.264,.55);
 return true;
}
function cropRow(points,count,breadth,type,tea=false){
 const curve=new T.CatmullRomCurve3(points.map(([x,z])=>V(x,0,z)));
 const spacing=type===3?.316:.366;
 const n=Math.ceil(curve.getLength()/spacing),grain=breadth/count;
 const trail=curve.getSpacedPoints(n).map(p=>[p.x,p.z]);
 trace(trail,breadth+2.4,'rgb(19,37,72)');
 trace(trail,breadth+1.19,'rgb(37,63,33)');
 trace(trail,breadth+.38,'rgb(66,89,0)');
 const phases=Array.from({length:count},()=>between(0,tau));
 
 let prev=[];
 for(let i=0;i<=n;i++){
   const t=i/n,p=curve.getPointAt(t),v=curve.getTangentAt(t);
   const scale=tea?1:(.882+.123*sin(t*pi)+.044*sin(i*.38+.1))*min(.72+(n-i)*.173,.72+i*.173,1);
   const soil=tea?.175:.066+.019*sin(i*.23+t*2);
   const at=(k,y)=>[p.x+v.z*k*scale,apron+y*taper-.004,p.z-v.x*k*scale];
   const out=breadth*.5;
   const taper=tea?1:smoothstep(min(i,n-i),0,1.65);
   const drift=tea?1:.918+sin(t*4.82+phases[0])*.088;
   const dir=i%2===0?-1:1;
   const [X,Y,Z]=at(dir*(out+.218+rand()*.35),.009);
   // Break up the geometric rim of the furrow with low verge plants. Avoid
   // larger specimens on the walking lane and the row reserved for tea.
   if(!tea&&taper>.39&&i%3!==1&&!onSpan(X,Z,1.6)){
      const phase=sin(.983*X+.542*Z+sin(X*1.742));
      if(phase>-.628){
         const [x,y,z]=at(dir*(out+.147+.157*phase),.034);
         plant(x,y-.055,z,phase*6.16,.218+.184*(.5+.5*phase),3);
         dab(x,z,.74,.619,'rgb(49,0,149)');
      }
   }
   if(!tea&&rand()<.457)turf(X,Y,Z,between(.079,.28),5,rand()<.21);
   if(!tea&&rand()<.273)dab(X,Z,.823,.736,'rgb(35,0,68)');
   let row=[at(-out-.221,-.027),at(-out-.076,.075)];
   for(let j=0;j<count;j++){
    const start=-out+j*grain;
    const h=soil+.057+.046*sin(i*.52+phases[j]);
    const raised=tea?.175:h;
    // Rounded soil shoulders deliberately vary along the furrow. Keep the
    // crown beneath the root instead of levitating plants over the channel.
    const skew=tea?0:.041*sin(j*.887+i*1.78+phases[j]);
    const crest=at(start+grain*(.496+skew),raised+.008);
    row.push(at(start,.023),
        at(start+grain*(.226+skew),raised*.83-.008),
        at(start+grain*(.327+skew),raised-.006),crest,
        at(start+grain*(.714+skew),raised-.011),
        at(start+grain*(.856+skew),raised*.655));
    if(type!==2&&!tea&&taper>.1&&rand()<.951){
      const k=start+grain*between(.396,.642);
      const [x,y,z]=at(k,h-.03);
      if(abs(z-channel(x))>width(x)+1.2&&!onSpan(x,z,1.15)){
        const size=between(.351,.511)*(type===3?1.327:type===1?1.13:1.015)*drift;
        plant(x,y,z,phases[j]+rand(),size,type);
        if(type===3&&rand()<.19)turf(x,y,z,.423,4,true);
      }
    }
   }
   row.push(at(out,.032),at(out+.076,.079),at(out+.221,-.027));
   if(i){
    for(let k=0;k<row.length-1;k++){
      const isEdge=!k||k===row.length-2;
      const q=[prev[k],row[k],row[k+1],prev[k+1]];
      if(!tea&&k>=2&&k<row.length-3)sowBed(...q,sin(phases[0]),arable);
      const damp=type!==2&&type!==3&&!isEdge&&(k%6===1||k%6===2);
      const mat=isEdge?'field':type===3&&!tea?'grass':earth;
      const color=isEdge?0xacb974:damp?0x887f69:tea?0xbeb19c:type===3?0xb5ad73:type===2?0xb3ae95:0x978d78;
      patch(q,q.map(([x,y,z])=>[x*.712,z*.712]),tint(color,.953+.094*sin(i*.47+k)),mat);
    }
   }
   prev=row;
 }
}

function medialGrowth(j,s){
 return .575+.419*(.5+.5*sin(j*1.86+s));
}
function banks(ground){
  const leaves=[0x577937,0x648339,0x486736,0x688135,0x496d30,0x396239];
  for(const s of sides){
    const border=[];
    for(let j=0;j<169;j++){
      const x=-59+.655*j;
      const z=channel(x)+s*(width(x)+3.241);
      border.push([x,z]);
      const room=abs(bridgeX(x,z));
      if(room<1.86 || (x> -17.7&&x< -10.65&&z<35.68)||z<33.92)continue;
      const y=ground(x,z)+.071;
      const close=abs(x+30.5)<16;
      const r=between(.55,1.751);
      shadeRoot(x,z,r*1.19,.936);
      dab(x,z,r*1.58,r*1.283,'rgb(134,14,167)',between(.06,.84));
      if(rand()<.871){
        const c=choose(leaves);
        spray(x,y+r*.45,z,r,c,false,close?28:15);
        if(rand()<.41)spray(x+.41,y+.25,z-.417,r*.74,tint(c,1.39),false,11);
      }
      turf(x+.247,y-.065,z-.37,between(.26,.94),8,rand()<.13);
      if(close&&room<10.35&&j%2===0){
        const pl=room<4.71?'fern_02':choose(['shrub_03','shrub_02','grass_medium_02']);
        undergrowth(pl,x,y-.092,z,between(.395,pl.startsWith('shrub')?1.571:.789));
      }
      if(j%5===1&&x> -30&&x<14&&room>3){
        const species=j%3===0?'grass_medium_02':j%3===1?'fern_02':'shrub_03';
        undergrowth(species,x-.137,y-.082,z,medialGrowth(j,s));
      }
      if((x< -36||x>30)&&rand()<.09){
         const h=between(3.91,7.16);
         tree(x,y-.221,z,h);
         dab(x-.37,z-.463,h*.62,h*.54,'rgb(134,0,101)');
      }
    }
    trace(border,4.618,'rgb(61,0,124)');
  }
  // The Y junction beyond the bridge is surrounded by a heavier stand on the
  // left. Close bracken and narrow-leaved shrubs use complete glTF meshes.
  for(const [x,z,h] of [[-33.71,52.29,1.262],[-28.88,52.64,1.356],[-32.89,32.8,1.21],
    [-25.64,34.22,.754],[-26.11,34.692,.882],[-27.129,35.106,1.282],[-33.392,36.081,.924],
    [-34.921,39.37,.796],[-34.631,44.718,.764],[-27.446,48.593,.921]]){
    const surf=abs(z-channel(x))-width(x);
    const y=surf<2.07?brook(x)+max(0,surf*.47):ground(x,z);
    const type=h>1.17?'shrub_02':h>.85?'fern_02':'grass_medium_02';
    undergrowth(type,x,y,z,h);
    dab(x,z,h*1.06,h*.924,'rgb(187,0,126)');
  }
  for(const [x,z,r,n] of [[-41,47,5.58,35],[-46,54,4.11,24],[-53,52,6.2,32],
    [-34.9,60.73,3.23,17],[-24.8,54.63,3.79,18],[-24.8,50.3,2.81,15],
    [38.7,61.5,2.57,7],[9.51,56,2.9,10],[31.1,64.9,3.03,10]]){
     dab(x,z,r*1.51,r*1.32,'rgb(179,0,231)');
     for(let k=0;k<n;k++){
       const a=k*2.4,b=r*sqrt(rand()),X=x+b*sin(a),Z=z+b*cos(a);
       if(onSpan(X,Z,1.61)||abs(Z-channel(X))<width(X)+1.37)continue;
       if(X< -32&&abs(Z-(55.213-(X+32)*.152))<2.05)continue;
       const y=ground(X,Z),h=between(.62,2.27);
       spray(X,y+.54*h,Z,h,choose(leaves),false,18);
       if(r>3.4&&k%9===3)tree(X,y-.074,Z,between(4.35,8.682));
     }
  }
}

function lowFields(plan){
 for(const [count,w,type,...row] of parcels){
   cropRow(row.map(p=>plan(...p)),count,w/7,type);
 }
 cropRow([[-17.362,34.48],[-14,34.5],[-10.627,34.49]],1,1.034,2,true);
 const garden=[
  [4,2.71,2,[-25,35.47],[-22.534,36.012],[-19.15,36.21]],
  [3,1.993,0,[-23.77,38.1],[-20.552,38.47],[-18.677,38.58]],
  [4,2.89,0,[-17.984,37.54],[-14.37,37.66],[-11.413,38.02]],
  [5,3.31,1,[-15.3,41.15],[-14.149,41.326],[-10.43,42.45]],
  [5,3.39,1,[-9.327,36.53],[-7.6,36.46],[-5.87,36.54]],
 ];
 for(const [count,w,type,...points] of garden)cropRow(points,count,w,type);
 // The bridge landing on the far bank has two branches in the aerial.
 const farBank=[
 [7,29,3,[101,343],[144,317],[174,282],[195,246]],
 [6,29,0,[137,358],[168,331],[187,303],[215,250]],
 [6,26,3,[203,333],[222,318],[241,268],[252,241]],
 [4,20,0,[242,333],[258,308],[270,275]],
 [4,22,1,[293,301],[303,282],[309,249]],
 [4,21,1,[504,228],[518,191],[548,158]]
 ];
 for(const [count,w,type,...pts] of farBank){
   const points=pts.map(p=>plan(...p));
   if(points.every(([x,z])=>height(x,z)<apron+.175))cropRow(points,count,w/7,type);
 }
}


// The descending lip of each terrace is built independently of the 2 metre
// background grid, so the darker face and its bright crest survive grazing views.

function contours(){
 const levels=[-8.139,-7.225,-6.51,-5.351,-4.473,-3.24,-2.205,-1.467,-.477,.383,1.503,2.61,3.68,4.59,5.97];
 const shape=(x,y,i)=>{
  const drift=.216*sin(x*.172+i*.37)+.265*sin(x*.292-i*.264)+.146*sin(x*.471+i*.38)+.04*sin(x*1.22-i*.342);
  let a=hillStart(x),b=121;
  const level=y+drift;
  for(let n=0;n<12;n++){
    const z=(b+a)*.5;
    if(height(x,z)<level)a=z; else b=z;
  }
  return [x,level,(a+b)*.5];
 };
 const palette=[0xc2cf88,0xd6ca85,0xc7c861,0xd5ce90,0x839f64,0xacc562,0xaca874,0xb2bd61,0x8fba7e];
 for(let i=0;i<levels.length-1;i++){
   const low=levels[i],high=levels[i+1];
   let crop,bush,mode,stop=0,run=[],last;
   const N=137;
   for(let j=0;j<=N;j++){
     const x=-60+j*.848;
     const a=shape(x,low,i),b=shape(x,high,i+1);
     const rise=b[1]+.128;
     const lip=rise+between(.026,.165);
     if(j>=stop){
        stop=j+Math.floor(between(9,30));
        crop=choose(palette);bush=choose(crops);
        mode=rand();
        const rng=between(.534,1.113);
        if(last&&rand()<.911){
         const [X,,Z]=a;
         const w=between(.13,.25);
         const end=b[2]-.047;
         const r=[[X-w,rise+.126,Z+.42],[X+w,rise+.126,Z+.435],[X+w,rise+.11,end],[X-w,rise+.124,end-.19]];
         reserveTrack([[X,Z+.42],[X,end]],w*2);
         quad(...r,0xb9b466,'grass',.38,1.24);
         dab(X,Z+.2,1.871,1.874,'rgb(124,0,203)');
         spray(X,rise+.29,Z+.3,rng,bush,false,12);
        }
     }
     const ma=abs(x+37.571+.52*sin(i*.615));
     const gap=abs(x-8.55+2.41*sin(i*.55));
     const end=i<3||x< -38&&i<5?7:3;
     const edge=min(smoothstep(x,-57.5+2.54*sin(i*.7),-50+.42*i),
       1-smoothstep(x,44+.71*sin(i),54-1.123*sin(i)),
       i<2?smoothstep(ma,end,end+4):1,
       i>9?1-smoothstep(x,7,14)*.76:1,
       i>6?smoothstep(gap,.6,2.78):1);
     const skip=edge<.087||b[2]-a[2]<.84||i>=11&&x>9&&x<35;
     const zFront=a[2]-.047;
     const bench=(q,f)=>lerp(height(x,q)+.04,f,edge);
     const da=between(-.133,.132);
     const bank=zFront+min(.924,(b[2]-zFront)*.333)+da;
     const row=[
       [x,a[1]-.143,zFront-.114],[x,bench(bank-.29,lip-.247+da),bank-.29],
       [x,bench(bank,lip),bank],[x,bench(bank+.181,lip-.03),bank+.181],
       [x,bench((bank+b[2])*.5,rise),(bank+b[2])*.5],[x,rise+.021,b[2]+.061]
     ];
     if(j&&last&&!skip){
       for(let k=0;k<row.length-1;k++){
         if(k>=3)sowBed(last[k],row[k],row[k+1],last[k+1],.77*sin(i*1.69+mode*3.4),arable);
         const mat=k===0?(mode>.731?'stone':earth):k===1?'field':k===2?'grass':mode<.264?earth:mode<.61?'grass':'field';
         const c=k===0?(mat==='stone'?0x817f62:0x7d8356):k===1?0xa3ab5c:k===2?0xcdc975:mode<.264?0xbfb393:crop;
         const top=k===0?(mat==='stone'?0xa2a57b:0x9c9f61):k===1?0xd3d980:c;
         const size=k<2?2.312:3.84;
         quad(last[k],row[k],row[k+1],last[k+1],tint(c,between(.874,1.138)),mat,.848/size,
            max(.024,(row[k+1][2]-row[k][2]+row[k+1][1]-row[k][1])/size),x/size+i*.318,
            (a[2]+k)*.236,top);
       }
       if(rand()<.545)turf(x,row[2][1]-.061,bank,between(.158,.43),5,rand()<.217);
       const edgePhase=sin(x*.841+i*2.27+sin(x*.351-i));
       if(edge>.53&&i<10&&x>-43&&x<39&&edgePhase>-.44){
          const [xB,yB,zB]=row[2];
          const h=.181+.168*(.5+.5*edgePhase);
          plant(xB,yB-.044,zB,edgePhase*2.939,h,3);
          if(edgePhase>.617&&i<6){
             const p=last[2];
             plant((xB+p[0])*.5,(yB+p[1])*.5-.035,(zB+p[2])*.5+.067,.919*xB,h*.852,3);
          }
       }
       if(mode>.237&&mode<.692&&edge>.819&&i<8&&x>-38&&x<39){
          const phase=i+sin(x*2.377);
          const kind=mode>.554?3:mode>.42?1:0;
          const [X,Y,Z]=row[4];
          const scale=kind===3?.564:.507;
          plant(X,Y-.021,Z,phase,scale+.076*sin(phase),kind);
          if(i<5&&b[2]-bank>1.54){
             const [xC,yC,zC]=row[3];
             plant(X,lerp(Y,yC,.546)-.036,lerp(Z,zC,.546),phase*1.917,scale*.93,kind);
          }
          if(i<4){
            const C=last[4];
            plant((X+C[0])*.5,(Y+C[1])*.5-.045,(Z+C[2])*.5,phase+.72,scale*.981,kind);
          }
       }
       if(mode>.68&&edge>.73){
          const [X,Y,Z]=row[4];
          spray(X,Y+.123,Z,between(.232,.635),bush,false,9);
          if(rand()<.38)spray(X+.17,Y+.172,Z+.58,between(.226,.432),tint(bush,1.271),false,7);
       }
       if(edge<.689||rand()<.222){
          const r=between(.371,1.061);
          spray(x,row[1][1]-.122,bank-.41,r,choose([0x73883c,0x839139,0x466821]),false,9);
          dab(x,bank-.3,r*1.62,r*1.34,'rgb(116,0,69)');
       }
       run.push([x,zFront]);
     }else if(run.length){
       trace(run,1.014,'rgb(104,0,68)');run=[];
     }
     last=skip?null:row;
   }
 }
}

// Bottom midpoints, silhouette widths and heights in the 1333×960 photograph.
// Projecting these rays onto the modelled hillside preserves the village profile
// seen above the heritage roof, while all surfaces are free-standing 3D geometry.
const survey=[
 [847,240,105,41,4,'arches',-.068],
 [269,335,84,19.8,1,'store',.04],
 [373,358,84,23,2,'veranda',-.01],
 [468,379,103,14,1,'store',.028],
 [429,334,107,21.6,2,'court',.085],
 [542,335,74,31.6,3,'flats',-.088],
 [703,339,82,24,2,'veranda',-.101],
 [687,298,81,29.5,3,'red',.153],
 [816,303,79,31.5,3,'flats',-.102],
 [931,286,78,33.4,3,'villa',.145],
 [1060,313,129,25.1,2,'court',-.063],
 [1252,279,92,44.1,3,'arcade',.211],
 [481,253,93,22.5,2,'flats',-.082],
 [603,220,57,23.4,2,'store',.168],
 [645,178,66,17.4,2,'veranda',-.067],
 [650,236,42,21.1,2,'court',-.089],
 [721,238,56,13.6,1,'store',.117],
 [759,194,87,10.5,1,'court',-.057],
 [999,220,97,25.3,2,'villa',-.186],
 [1073,238,48,20.5,1,'store',.156],
 [1116,165,83,23.1,3,'red',.159],
 [1224,165,72,41.6,3,'flats',-.115],
 [1301,179,60,30.6,2,'veranda',-.187],
 [862,347,47,16.8,1,'court',-.347],
 [1314,294,58,29.5,3,'red',.312],
 [334,236,62,10.5,1,'court',-.216],
 [494,295,72,14.3,1,'veranda',.014],
 [747,353,55,12.9,1,'store',.091],
 [1016,286,90,15.4,1,'court',.126],
 [998,151,46,10.5,1,'store',.11]
];
const villageEye=V(.4,14.8,-27.94);
const villageView=new T.PerspectiveCamera(39,1333/960,.055,440);
villageView.position.copy(villageEye);
villageView.lookAt(0,10.07,3);
villageView.updateMatrixWorld();
const focalPixels=480/Math.tan(39*pi/360);
const villageAxis=villageView.getWorldDirection(V());
function plot([u,v,l,h,n,style,turn],index){
 const ray=V(u/666.5-1,1-v/480,.5).unproject(villageView).sub(villageEye);
 ray.divideScalar(ray.z);
 const scale=villageAxis.dot(ray)/focalPixels;
 const c=cos(turn),s=sin(turn);
 // Pin the visible front edge to the source image. A centred rectangular
 // footprint would shift oblique façades by half the house or balcony depth.
 function at(z){
   let front=0,w,d,H,y,x;
   for(let pass=0;pass<5;pass++){
     const depth=z-villageEye.z-c*front;
     x=villageEye.x+depth*ray.x+s*front;
     y=villageEye.y+depth*ray.y;
     w=l*scale*depth;
     H=h*scale*depth;
     d=clamp(w*(style==='court'?.352:.474),2.571,4.78);
     const extension=(style==='court'||style==='store')?0:min(.993,.495*H*(style==='veranda'?.827:1)/n);
     front=d*.5+extension;
   }
   return {x,y,z,w,d,h:H,n,style,turn,cos:c,sin:s};
 }
 let low=67,high=147;
 for(let step=0;step<15;step++){
   const b=at((low+high)*.5);
   if(height(b.x,b.z)>b.y-.348)high=b.z;
   else low=b.z;
 }
 // Locally stagger buildings sharing an image column. Moving along each
 // sightline changes depth, while preserving the observed projected anchor.
 const setback={2:-2.064,4:1.68,9:1.065,12:2.896,18:1.061,21:.816,22:-2.18,24:-1.971,26:2.511,27:-2.857,28:1.14};
 return at((low+high)*.5+(setback[index]||0));
}
const homes=survey.map(plot);
function benchHeight(x,z,h){
 for(const b of homes){
   const dx=x-b.x,dz=z-b.z;
   if(abs(dx)>10||abs(dz)>7)continue;
   const X=abs(b.cos*dx-b.sin*dz)-b.w*.5;
   const dz0=b.sin*dx+b.cos*dz;
   const Z=abs(dz0+.537)-b.d*.5;
   const weathered=.047*sin(x*3.3+z)*sin(z*2.483);
   const profile=.057+max(0,-dz0-b.d*.5)*.137;
   h=lerp(h,b.y-profile-.043+weathered,1-smoothstep(max(X-.541,Z-1.032),.312,2.841));
 }
 return h;
}


// Local +Z is downhill. The wall is subdivided around real apertures, with
// separate returns, recessed glazing and a shaded band under each slab.

// Window reveals and wall finish share the same recorded dimensions. Keep
// each finish in one batch; the shader needs the jambs, sill and eave line,
// not a separate mesh or a shadow texture for every individual house.
const elevations=new Map();
function elevationSheet(finish,plane,x0,y0,x1,y1){
 const tag='valley-wall-'+finish.replace(/^valley-/,'');
 if(!elevations.has(tag))elevations.set(tag,{finish,wall:[],opening:[],course:[]});
 const attributes=elevations.get(tag);
 const {width,height,level,floor,mid,radius,sill,lintel,overhang}=plane;
 for(const [x,y] of [[x0,y0],[x1,y0],[x1,y1],[x0,y1]]){
    attributes.wall.push(x,y,width*.5,height);
    attributes.opening.push(x-mid,y-level,radius,sill);
    attributes.course.push(floor,lintel,overhang);
 }
 return tag;
}
function buildElevations(){
 for(const [key,{finish}] of elevations){
    const source=surface(finish,mats);
    const m=source.clone();
    m.name=key;
    m.customProgramCacheKey=()=>source.customProgramCacheKey()+'-valley-wall';
    m.onBeforeCompile=function(shader,renderer){
       source.onBeforeCompile.call(this,shader,renderer);
       shader.uniforms.wallDirt={value:tiles.stain};
       const fields=`
          varying vec4 wallFace,bayFace;
          varying vec3 storey,houseWorld;
       `;
       shader.vertexShader=fields+`
          attribute vec4 wall,opening;
          attribute vec3 course;
       `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
          wallFace=wall;
          bayFace=opening;
          storey=course;
          houseWorld=position;`);
       shader.fragmentShader=fields+'uniform sampler2D wallDirt;\n'+shader.fragmentShader
         .replace('#include <color_fragment>',`#include <color_fragment>
            vec2 rainUV=vec2(wallFace.x,wallFace.y)+houseWorld.xz*.264;
            vec3 wallGrain=texture2D(wallDirt,rainUV*vec2(.89,.16)).rgb;
            vec3 runs=texture2D(wallDirt,rainUV*vec2(3.321,.114)).rgb;
            vec3 dust=texture2D(wallDirt,rainUV*vec2(.491,.779)).rgb;
            float localY=bayFace.y;
            float floorTop=storey.x-localY;
            float sillEdge=bayFace.w-localY;
            float sillOffset=abs(bayFace.x)-bayFace.z;
            float hasWindow=step(.025,bayFace.z);
            float sillDrops=exp(-abs(sillOffset)*15.)*
              smoothstep(-.022,.031,sillEdge)*(1.-smoothstep(.083,.643,sillEdge))*
              hasWindow*(.63+.62*runs.g);
            float atCorner=wallFace.z-abs(wallFace.x);
            float belowCap=wallFace.w-wallFace.y;
            float grime=clamp(.904*wallGrain.g+1.316*runs.r-.253,.0,.92);
            float capRuns=grime*(.285*exp(-2.6*floorTop)+.538*exp(-1.59*belowCap));
            float kick=(1.-smoothstep(.044,.381,wallFace.y-.26*dust.r))*
              (.23+dust.g*.92+runs.r*.58);
            float cornerDamp=exp(-4.3*atCorner)*(.235+.66*wallGrain.r);
            float channel=hasWindow*exp(-max(.0,sillEdge)*13.3)*
              (1.-smoothstep(-.034,.028,sillOffset))*step(.0,sillEdge);
            float dirt=clamp(sillDrops*.327+capRuns+.417*kick+.284*cornerDamp+.167*channel,.0,.68);
            vec3 residue=mix(vec3(.421,.393,.356),vec3(.22,.306,.175),kick);
            diffuseColor.rgb*=mix(vec3(1.),residue,dirt*(.87+.327*uWet));
            diffuseColor.rgb*=.969+.207*(dust.g-.17)+.198*(runs.r-.173);
            float jamb=max(sillOffset,max(sillEdge,localY-storey.y));
            float trimAO=1.-.209*hasWindow*exp(-abs(jamb)*24.);
            diffuseColor.rgb*=trimAO;`)
         .replace('#include <aomap_fragment>',`#include <aomap_fragment>
            vec3 elevationNormal=normalize(cross(dFdx(houseWorld),dFdy(houseWorld)));
            float incident=max(.11,dot(elevationNormal,uLight));
            float extent=storey.z*max(.0,uLight.y)/incident;
            float soffit=min(floorTop,belowCap);
            float px=max(.017,fwidth(soffit));
            float projected=1.-smoothstep(extent-.061-px,extent+.124+px,soffit);
            float alcove=clamp(storey.z*2.5,.0,1.);
            float shelter=exp(-max(.0,soffit)*4.87)*(.13+.236*alcove);
            float sunMask=projected*clamp(uSunPower*(1.-.74*uCloud),.0,1.);
            reflectedLight.directDiffuse*=1.-.74*sunMask;
            reflectedLight.indirectDiffuse*=1.-shelter;
            reflectedLight.directSpecular*=1.-.86*sunMask;`);
    };
    shared.set(key,m);
 }
}
function applyElevation(mesh){
 const group=elevations.get(mesh.material?.name);
 if(!group)return;
 const geo=mesh.geometry;
 for(const [name,size] of [['wall',4],['opening',4],['course',3]]){
   const a=new T.Float32BufferAttribute(group[name],size);
   if(a.count!==geo.attributes.position.count)throw Error('Inconsistent exterior surface '+mesh.material.name);
   geo.setAttribute(name,a);
 }
}

const claddingScale={'valley-white':1.27,'valley-mosaic':2.105,'valley-shutter':2,'valley-patch':1.5,'valley-damp':1.8};
function facade(width,depth,wallHeight,levels,face,columns,color,finish,style,porch){
 const cosA=[1,0,-1,0][face],sinA=[0,1,0,-1][face];
 const span=face%2?depth:width;
 const edge=(face%2?width:depth)*.5;
 const point=(x,y,z=0)=>[cosA*x+sinA*(edge+z),y,cosA*(edge+z)-sinA*x];
 const floor=wallHeight/levels,bay=span/columns;
 const plane={width:span,height:wallHeight,floor,overhang:!face&&porch?min(.993,.495*floor):.104};
 const sheet=(x0,y0,x1,y1,z,c,mat,top=c)=>{
  if(x0>=x1||y0>=y1)return;
  const scale=claddingScale[mat]||2.47;
  if(mat===finish&&z===0)mat=elevationSheet(finish,plane,x0,y0,x1,y1);
  quad(point(x0,y0,z),point(x1,y0,z),point(x1,y1,z),point(x0,y1,z),c,mat,
   (x1-x0)/scale,(y1-y0)/scale,x0/scale,y0/scale,top);
 };
 const opaque=style==='court'||style==='veranda';
 for(let j=0;j<levels;j++){
  const y=floor*j,H=y+floor;
  const shaded=!face&&porch&&j<levels;
  const solid=tint(color,shaded?.856:face===1?.924:1);
  const frame=opaque?0x6c5846:choose([0xc8c7be,0xb1beb9,0xd9d6c6,0x455053]);
  for(let i=0;i<columns;i++){
   const left=i*bay-span*.5,right=left+bay;
   Object.assign(plane,{level:y,mid:left+.5*bay,radius:0,sill:0,lintel:0});
   const door=face===0&&i===Math.floor(columns*.48)&&(!j||shaded);
   const noDoor=face!==0&&((opaque&&i%2===0)||(face!==2&&rand()<.417));
   if(noDoor){
    sheet(left,y,right,H,0,tint(solid,.91),finish,tint(solid,.783));
    continue;
   }
   const w=door?min(floor*.83,bay*.794):min(bay*(opaque?.47:.58),floor*.887);
   const a=(right+left-w)*.5,b=a+w;
   const lo=y+floor*(door?.018:opaque?.381:.284);
   const hi=y+floor*(opaque?.809:.838);
   const inlay=-.109,wp=opaque?.052:.032;
   Object.assign(plane,{radius:w*.5,sill:lo-y,lintel:hi-y});
   const variant=(i*17+7*j+face*11+Math.floor(width*13))%53;
   const glass=choose([0x2a3840,0x526367,0x40555a,0x34454e,0x1c2927]);
   sheet(left,y,right,lo,0,tint(solid,j?.96:.606),finish,solid);
   sheet(left,lo,a,hi,0,solid,finish,tint(solid,.87));
   sheet(b,lo,right,hi,0,solid,finish,tint(solid,.87));
   sheet(left,hi,right,H,0,tint(solid,.91),finish,tint(solid,shaded?.291:.68));
   quad(point(a,lo),point(a,lo,inlay),point(a,hi,inlay),point(a,hi),tint(solid,.43),finish,.12,.56);
   quad(point(b,lo,inlay),point(b,lo),point(b,hi),point(b,hi,inlay),tint(solid,.34),finish,.12,.56);
   quad(point(a,hi),point(a,hi,inlay),point(b,hi,inlay),point(b,hi),tint(solid,.32),finish);
   quad(point(a,lo,inlay),point(a,lo,.046),point(b,lo,.046),point(b,lo,inlay),tint(color,1.16),finish,.65,.14);
   const dark=door?opaque?0x38281e:0x263333:glass;
   const corner=(x,y,z=inlay)=>point(x,y,z);
   const doorWood=door&&opaque;
   if(doorWood)sheet(a,lo,b,hi,inlay,0x5a4433,'timber',0x674e39);
   else quad(corner(a,lo),corner(b,lo),corner(b,hi),corner(a,hi),
      tint(dark,.94),'valley-glass',1,1,256+2*variant,0,tint(dark,1.264));
   const cross=lo+(hi-lo)*.739;
   if(!door&&rand()>.342){
     const pane=variant%2?0:1;
     const l=a+pane*.5*w,r=l+w*.5;
     quad(corner(l,lo,inlay+.013),corner(r,lo,inlay+.013),corner(r,cross,inlay+.013),corner(l,cross,inlay+.013),
       tint(dark,.873),'valley-glass',.5,.739,256+2*variant+pane*.5,0,tint(dark,1.052));
   }
   for(const f of [a,(a+b)*.5,b]){
      const left=f-wp*.45,right=f+wp*.49;
      sheet(left,lo,right,hi,inlay+.025,frame,'');
      // A return gives the centre mullion thickness at oblique angles.
      const x=f===a?right:left;
      quad(corner(x,lo),corner(x,lo,inlay+.025),corner(x,hi,inlay+.025),corner(x,hi),tint(frame,.423));
   }
   sheet(a,lo,b,lo+wp,inlay+.025,frame,'');
   sheet(a,cross,b,cross+wp,inlay+.025,frame,'');
   sheet(a,hi-wp,b,hi,inlay+.025,frame,'');
   if(!door){
    const p=lo+.003;
    const lip=opaque?.047:.081;
    const left=a-.047,right=b+.047;
    // Sloping sill with a narrow drip groove, on all four elevations.
    quad(point(left,p,.003),point(right,p,.003),point(right,p-.013,lip),point(left,p-.013,lip),
      tint(color,1.22),glazed,w*.63,.114);
    sheet(left,p-.044,right,p-.013,lip,tint(color,1.061),glazed);
    sheet(left,p-.055,right,p-.043,lip-.011,tint(color,.391),slab);
    if((!j||face!==0)&&!opaque&&variant%6===1){
      const n=clamp(Math.round(w/.096),4,12);
      for(let k=1;k<n;k++){
         const x=a+w*k/n;
         sheet(x-.009,lo,x+.009,hi,.031,0x88938f,'');
      }
      for(const y0 of [lo+.046,lo+.53*(hi-lo),hi-.043])
        sheet(a,y0-.009,b,y0+.009,.034,0xb0aba0,'');
    }
   }
   if(!door&&!face){
    if(opaque&&rand()>.2){
      for(const sign of sides)sheet((sign<0?a-w*.251:b),lo,(sign<0?a:b+w*.251),hi,.016,
        choose([0x736050,0x4b524b,0x6e6158]),'timber');
    }
   }
   if(door&&j===0&&(style==='villa'||style==='red')){
     sheet(a-.083,lo,a-.014,hi,.007,0x952c23,'');
     sheet(b+.014,lo,b+.083,hi,.007,0xa92d24,'');
     sheet(a-.08,hi+.023,b+.08,hi+.108,.012,0x962a1c,'');
   }
  }
 }
}
function promenade(w,d,h,n,columns,color,style){
 const step=h/n;
 const arcade=style==='arcade'||style==='arches';
 const solid=style==='flats'||style==='arches'||style==='villa';
 const bronze=style==='villa'?0xa25b3d:style==='arches'?0xeeccbc:0xe7dfcf;
 const post=style==='red'?0xd7c7a9:tint(color,1.32);
 const width=style==='flats'?w*.719:w-.199;
 const dx=style==='flats'?w*.122:0;
 const edge=d*.5+min(.993,.495*step);
 const left=dx-width*.5,right=dx+width*.5;
 const span=width/columns;
 for(let j=0;j<=n;j++){
   const y=step*j;
   const thick=step*.071;
   box(dx,y,edge*.5+d*.25,width+.186,thick,edge-d*.5+.312,j?tint(post,1.17):0xac9e89,glazed);
   box(dx,y-thick*.39,edge+.119,width+.183,.027,.076,0x746357,'grain');
   if(j===n)continue;
   for(let k=0;k<=columns;k++){
     const x=left+k*span;
     const pillar=arcade&&k%2===1?.164:.111;
     box(x,y+step*.5,edge,pillar,step,.142,post,glazed);
     box(x,y+step-.108,edge,pillar+.05,.103,.191,bronze,glazed);
     if(k===columns)break;
     if(j>0){
      const railY=y+step*.371;
      if(solid){
       box(x+.5*span,y+.164*step,edge+.006,span-.082,.298*step,.094,bronze,glazed);
       for(const side of sides)box(x+span*(.5+side*.296),y+.327*step,edge,.043,.113*step,.044,tint(post,.793));
       box(x+.5*span,y+.187*step,edge+.061,span-.247,.16*step,.054,
          style==='villa'?0xb15a41:tint(color,.944),glazed);
      }else{
       for(let t=1;t<9;t++){
         const r=x+span*t/9;
         const q=r+.022;
         quad([r,y,edge],[q,y,edge],[q,railY,edge],[r,railY,edge],0xdcd7be,'');
       }
      }
      box(x+span*.5,railY,edge,span,.064,.109,tint(post,1.04),'grain');
     }
     if(arcade&&(style==='arcade'||j===n-1&&(k===1||k===columns-2))){
       const radius=step*.267,mid=x+span*.5;
       const p=(a,z)=>[mid+.5*span*cos(a),y+step-.103-radius*(1-sin(a)),edge+z];
       for(let t=0;t<11;t++){
         const a=p(t*pi/11,.066),b=p((t+1)*pi/11,.066),top=y+step-.034;
         quad(a,b,[b[0],top,b[2]],[a[0],top,a[2]],post,glazed,.16,.27);
         quad(p(t*pi/11,-.16),p((t+1)*pi/11,-.16),b,a,tint(color,.52),glazed,.16,.16);
       }
     }
   }
   if(j>0){
    for(const x of [left,right])
      box(x,y+step*.197,(edge+d*.5)*.5,.097,step*.324,edge-d*.5,post,glazed);
   }
 }
 if(style==='arches'){
   for(const i of [1,columns-2]){
     const x=left+(i+.5)*span;
     for(const sign of sides){
       box(x+sign*span*.463,h*.5,edge+.133,.142,h+.33,.315,0xe4b5ab,glazed);
       box(x+sign*span*.396,h*.5,edge+.273,.072,h+.111,.134,0xf1dad4,glazed);
     }
     box(x,h+.123,edge+.08,span+.116,.218,.517,0xe7bcb9,glazed);
     for(let j=0;j<n-1;j++){
       box(x,(j+1)*step-.238,edge+.193,span*.693,.161,.122,0xb77260,glazed);
     }
   }
 }
}


function roof(x,y,z,w,d,rise,red=false){
 const tile=red?0xd06645:choose([0x6b6e6d,0x746f6b,0x64625e,0x4f5252]);
 const half=w*.5+.21;
 const n=Math.ceil(w/.641),eaves=d*.5+.34;
 for(const s of sides){
  const p=(k,t)=>[x+half*(2*k/n-1),y+.09+rise*(1-t)+.189*Math.pow(2*k/n-1,6)*(1.-.6*t),z+s*t*eaves];
  for(let k=0;k<n;k++){
    const a=p(k,0),b=p(k+1,0),c=p(k+1,1),e=p(k,1);
    const material=red?'grain':'slateTile';
    if(red)markDeck('penthouse '+x+' '+y+' '+z);
    quad(e,c,b,a,tint(tile,between(.85,1.224)),material,w/n*.689,eaves*.879,k*w/n*.689,0);
    if(red)markDeck();
    quad([e[0],e[1]-.153,e[2]],[c[0],c[1]-.153,c[2]],c,e,
        0x52473a,'timber',.467,.12);
    if(s>0)rod(a,b,.064,tint(tile,1.35),.064,5,false);
  }
  for(const k of [0,n]){
    const a=p(k,0),b=p(k,1);
    rod(a,b,.061,tint(tile,1.256),.061,5,false);
    tri(a,b,[a[0],y-.023,a[2]],0xb38a70,'plaster');
  }
 }
}

// The upper terraces sit outside the heritage building's sunlight frustum.
// Evaluate the shadows of the actual stair cap, parapet and cylinder on their
// own receiving plane. This stays aligned when the solar azimuth changes.
const roofFaces=[];
function roofFinish(){
 const source=shared.get('valley-flat');
 const mat=source.clone();
 mat.name='valley-roof';
 mat.customProgramCacheKey=()=>mat.name;
 mat.onBeforeCompile=function(shader,renderer){
   source.onBeforeCompile.call(this,shader,renderer);
   const varying=`
     varying vec4 roofExtent,roofStair,roofTank,roofAzimuth;
   `;
   shader.vertexShader=varying+`
     attribute vec4 boundary,headroom,cistern,bearing;
   `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      roofExtent=boundary;
      roofStair=headroom;
      roofTank=cistern;
      roofAzimuth=bearing;`);
   shader.fragmentShader=varying+shader.fragmentShader
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
       vec2 sunRay=vec2(-dot(roofAzimuth.xy,vec2(uLight.x,-uLight.z)),
                         -dot(roofAzimuth.yx,uLight.xz))/max(.087,uLight.y);
       vec2 working=roofExtent.xy;
       vec2 sideDist=roofExtent.zw-abs(working);
       vec2 boxD=working-roofStair.xy;
       vec2 stairGap=abs(boxD)-roofStair.zw;
       float shed=step(.05,roofStair.z);
       float tankHere=step(.01,roofTank.z);
       float edge=min(sideDist.x,sideDist.y);
       float pad=length(max(vec2(.0),stairGap));
       float cylinder=max(.0,length(working-roofTank.xy)-roofTank.z);
       float edgeAO=.448*exp(-7.3*edge);
       float contact=max(edgeAO,max(.66*tankHere*exp(-6.6*cylinder),.524*shed*exp(-5.2*pad)));
       vec2 dir=sign(sunRay+vec2(.000001))/max(vec2(.0001),abs(sunRay));
       vec2 step0=(-boxD-roofStair.zw-.066)*dir;
       vec2 step1=(-boxD+roofStair.zw+.066)*dir;
       vec2 lo=min(step0,step1),hi=max(step0,step1);
       float enter=max(max(lo.x,lo.y),.0),leave=min(min(hi.x,hi.y),roofAzimuth.z);
       float stairLight=smoothstep(-.033,.029,leave-enter)*shed;
       vec2 nearTank=working-roofTank.xy;
       float axis=clamp(-dot(nearTank,sunRay)/max(.00001,dot(sunRay,sunRay)),.0,2.61*roofTank.z);
       float silhouette=length(nearTank+axis*sunRay)-roofTank.z;
       float penumbra=clamp(fwidth(silhouette),.013,.144);
       float tankLight=tankHere*(1.-smoothstep(-penumbra,penumbra,silhouette));
       vec2 lipDist=roofExtent.zw-abs(working+max(.0,roofAzimuth.w-.138)*sunRay);
       float lipShadow=1.-smoothstep(-.012,.041,min(lipDist.x,lipDist.y));
       float directMask=clamp(uSunPower*(1.-.868*uCloud),.0,1.)*max(lipShadow,max(stairLight,tankLight));
       reflectedLight.directDiffuse*=1.-.85*directMask;
       reflectedLight.directSpecular*=1.-.963*directMask;
       reflectedLight.indirectDiffuse*=1.-contact*.632;
       reflectedLight.directDiffuse*=1.-contact*.532;
       vec2 j=working/vec2(1.88,1.39);
       vec2 fw=fwidth(j);
       vec2 distToSeam=abs(fract(j+.5)-.5);
       float seam=max(1.-smoothstep(.001,.0022+fw.x*.84,distToSeam.x),
          1.-smoothstep(.001,.0022+fw.y*.84,distToSeam.y));
       float ageMask=.384+.616*texture2D(vStrata,working*.471).r;
       float wear=1.-.297*seam*ageMask*(1.-smoothstep(.027,.148,max(fw.x,fw.y)));
       reflectedLight.indirectDiffuse*=wear;
       reflectedLight.directDiffuse*=wear;`);
 };
 shared.set(mat.name,mat);
}
function terraceTop(H,w,d,turn,parapet,shed,tank){
 const pts=[[-w,-d],[-w,d],[w,d],[w,-d]].map(([x,z])=>[x*.5,H+.156,z*.5]);
 patch(pts,pts.map(([x,y,z])=>[x*.365,z*.365]),0xbcc1bc,'valley-roof');
 for(const [x,y,z] of pts)roofFaces.push({
  boundary:[x,z,.5*w,.5*d],headroom:shed.slice(0,4),cistern:tank,
  bearing:[cos(turn),sin(turn),shed[4],parapet]
 });
}
function applyTerrace(mesh){
 for(const name of ['boundary','headroom','cistern','bearing']){
   const a=new T.Float32BufferAttribute(roofFaces.flatMap(f=>f[name]),4);
   if(a.count!==mesh.geometry.attributes.position.count)throw Error('Incorrect roof plane metadata');
   mesh.geometry.setAttribute(name,a);
 }
}

function waterTank(x,y,z,r){
 const metal=0xbfc4c5,high=0xdddfda;
 const h=2.58*r;
 const P=h=>[x,y+h,z];
 rod(P(.099),P(h),r,metal,r,12,true);
 for(let j=0;j<=3;j++)rod(P(.1+(h-.1)*j/3),P(.116+(h-.1)*j/3),r+.031,high,r+.031,12,false);
 rod(P(h),P(h+.138),r,metal,r*.247,12,false);
 rod(P(h+.128),P(h+.179),r*.25,0x494e49,r*.25,8,true);
 box(x,y+.044,z,r*1.82,.104,r*1.82,0x6a6862,'step');
}

// Two arched stair bays identify the pink four-storey house in the upper centre.
// The window, transom and stepped surround are independently modelled.
function stairBays(w,d,h,n){
 const storey=h/n,z=d*.5+min(.993,.495*storey)+.371;
 const warm=0xeabbb4;
 for(const sign of sides){
   const x=w*.233*sign,side=w*.093;
   const radius=side*.672;
   const y=h-.566;
   box(x,h*.5+.042,z-.082,side*1.998,h+.088,.194,warm,glazed);
   box(x,.446*h,z+.033,radius*2,h*.906,.072,0x596366,'valley-glass');
   for(let i=0;i<13;i++){
     const p=(j,r,z0)=>[x+r*cos(pi*j/13),y+r*.864*sin(pi*j/13),z+z0];
     tri(p(i,radius,.071),p(i+1,radius,.071),[x,y,z+.07],0x425468,'valley-glass');
     quad(p(i,radius,.129),p(i+1,radius,.129),p(i+1,radius+.126,.13),p(i,radius+.126,.13),
       0xf7e6cf,glazed,.18,.29);
     if(i%3===0)rod([x,y,z+.079],p(i,radius,.078),.016,0xc6c7bc,.016,4,false);
   }
   for(const s of sides){
     box(x+s*radius,.5*y,z+.11,.126,y,.118,0xe8ddcb,glazed);
     box(x+s*(side-.047),.5*h,z+.052,.115,h+.218,.203,0xd19892,glazed);
     box(x+s*radius*.366,.5*y,z+.088,.041,y,.033,0x9fa7a4);
   }
   box(x,h+.141,z+.031,side*2.176,.091,.246,0xf4d7cc,glazed);
   for(let j=0;j<n;j++){
     const y0=j*storey;
     box(x,y0+.165,z+.125,radius*1.998,.329,.112,0xdcb1a2,glazed);
     box(x,y0+.358,z+.167,radius*2.113,.061,.226,0xf4e0cd,glazed);
     box(x,y0+storey*.649,z+.106,radius*1.924,.037,.034,0xb8bcb1);
   }
 }
}
function frontWing(x,z,w,h,n,tone,open=false){
 const gh=h/n;
 box(x,h*.5,z-.429,w,h,.833,tone,glazed);
 for(let j=0;j<n;j++){
    const c=choose([0x34464b,0x405457,0x697275,0x34444a]);
    const q=x+w*.015;
    const ww=w*(open?.79:.657),winH=gh*(j?.497:.65),midY=(j+.534)*gh;
    box(q,midY,z+.003,ww+.089,winH+.088,.034,0xa89987,glazed);
    const p=(x,y)=>[q+x*ww,midY+y*winH,z+.039];
    quad(p(-.5,-.5),p(.5,-.5),p(.5,.5),p(-.5,.5),
      tint(c,.829),'valley-glass',1,1,256+2*((j*13+Math.floor(w*16))%53),0,tint(c,1.318));
    box(q,midY-winH*.53,z+.097,ww+.139,.044,.224,0xe4ddcd,slab);
    box(q,midY+winH*.608,z+.121,ww+.213,.063,.268,0xb8b7aa,slab);
    for(let i=1;i<4;i++)box(q+ww*(i/4-.5),midY,z+.047,.027,winH,.031,0xe0dbc9);
    box(q,midY+winH*.219,z+.047,ww,.025,.037,0xe0dbc9);
    if(open&&j){
      for(let i=0;i<10;i++)box(q+ww*(i/9-.5),midY-winH*.34,z+.194,.026,gh*.253,.026,0xe9e7da);
      box(q,midY+gh*.019,z+.194,ww+.057,.039,.049,0xb8ad9b);
    }
 }
 box(x,h+.058,z-.222,w+.148,.116,.784,0xf3e9d7,slab);
}
function domesticDetails(w,d,h,n,style,index,cream){
 const h0=h/n,sign=index%2===0?1:-1;
 const lip=d*.5+min(.993,.495*h0);
 const red=style==='villa'||style==='red';
 if(style==='arches')stairBays(w,d,h,n);
 if(style==='flats'){
    frontWing(-w*.349,lip+.15,w*.298,h+.21,n,index%2?0xe5d6c8:0xd4beaa,index%3!==0);
    box(-w*.355,h+.412,lip-.341,w*.17,.414,.93,tint(cream,.89),slab);
 }
 if(red){
    frontWing(sign*w*.367,lip+.313,w*.244,h+.089,n,style==='villa'?0xefddca:0xe5ceba);
    box(0,h-.022,lip+.125,w+.277,.115,.24,0xf5ead9,glazed);
    box(0,h+.193,lip+.088,w+.144,.247,.123,cream,glazed);
    box(0,h+.346,lip+.084,w+.207,.089,.162,0xb5533f,glazed);
    box(0,h+.436,lip+.081,w+.274,.081,.171,0xf9ebd3,glazed);
    
    for(let j=0;j<=4;j++){
      const x=w*(j/4-.5);
      box(x,h+.279,lip+.143,.122,.446,.206,0xeacea5,glazed);
      if(style==='villa')rod([x,h+.498,lip+.143],[x,h+.661,lip+.143],.079,0xac6747,.035,7);
    }
    if(style==='villa'){
      const x=w*.081,span=w*.135;
      box(x,h+.612,lip-.61,2*span,.681,1.088,0xd9aa78,glazed);
      box(x,h+.751,lip-.049,span*.936,.244,.071,0x9b6344,glazed);
      roof(x,h+.933,lip-.588,2*span,1.182,.329,true);
      rod([x,h+1.235,lip-.588],[x,h+1.802,lip-.588],.079,0xb28453,.029,8);
    }
 }
 if(style==='store'&&index%3===0){
    const x=.345*w;
    box(x,h*.37,d*.5+.114,w*.234,.73*h,.189,0x658586,'valley-glass');
    for(let k=0;k<8;k++)box(x-w*.117+k*w*.033,h*.37,d*.5+.231,.034,h*.732,.049,0xabbec2);
    quad([x-.154*w,h*.714,d*.5+.831],[x+.154*w,h*.714,d*.5+.831],
      [x+.154*w,h*.86,d*.5-.027],[x-.154*w,h*.86,d*.5-.027],0x769597,'grain');
 }
 if(style!=='veranda'&&style!=='court'&&style!=='arches'){
    const x=-w*.5-.116,z=d*.14*sign,y=h-h0*.353;
    box(x,y,z,.214,.387,.587,0xc9c4ad,slab);
    for(let i=0;i<5;i++)box(x-.111,y-.148+i*.07,z,.018,.021,.515,0x6b6a5c);
    rod([x,y-.174,z+.191],[x,.06,z+.227],.024,0xcfcbbb,.024,5,false);
 }
}

function construct(lot,index){
 const {x,y,z,w,d,h,n,turn,style}=lot;
 dab(x,z-1.7,w*.881,d*.86,'rgb(191,45,12)',-turn);
 dab(x-.593,z-.816,w*.812,d*.944,'rgb(91,66,0)',-turn);
 trace([[x-w*.51,z-d*.5-1.88],[x+w*.51,z-d*.5-1.88]],1.17,'rgb(23,112,0)');
 origin(x,y,z,pi+turn);
 const historic=style==='court'||style==='veranda';
 const cream=choose([0xe0d9c8,0xe2e2d7,0xd3cebf,0xd9cdb8,0xf1ead9]);
 const brick=style==='court'||style==='red'||style==='villa';
 const sunny=style==='arches'?0xe7bcb6:brick?0xce7357:style==='flats'?(index%2?0xd5b2aa:0xd9d1c5):cream;
 const face=historic?(style==='court'?'brick':'plaster'):['red','arches','flats'].includes(style)?'valley-mosaic':'valley-white';
 const porch=style!=='court'&&style!=='store';
 const cols=style==='arches'?6:clamp(Math.round(w/(h/n*1.32)),3,6);
 const H=historic?h*.827:h;
 const gh=H/n;
 const ahead=d*.5+(porch?.955:.27);
 // An actual terrace plinth and two-toned retaining wall tie each house to the slope.
 box(0,-2.276,.225,w+.73,4.407,d+2.62,0xa69c84,'stone');
 box(0,-.721,d*.5+1.568,w+.732,.069,.105,0xa6987d,'step');
 const stairX=(index%3-1)*w*.266;
 for(let i=0;i<4;i++)box(stairX,-.158-.128*i,d*.5+1.604+i*.237,1.19,.188,.271,0xbcad94,'step');
 box(0,-.099,.208,w+.806,.169,d+2.747,0xbbb09c,slab);
 box(0,-.189,d*.5+1.589,w+.69,.092,.062,0x675f50,'step');
 box(0,-.455,.104,w+.094,.909,d+.18,0x948978,'valley-damp');
 for(let j=0;j<4;j++){
   const material=j===0?face:historic?'valley-patch':index%4===0?'brick':index%3===0?slab:'valley-white';
   const tone=(!j?sunny:material==='brick'?0xb38e73:j===3?0xb8ad9f:0xcac1ad);
   facade(w,d,H,n,j,j%2===0?cols:2,tone,material,style,porch);
 }
 if(porch)promenade(w,d,H,n,cols,sunny,style);
 if(!historic){
   markDeck('terrace '+index);
   box(0,H+.036,0,w+.332,.164,d+.376,0xd1cab8,slab);
   markDeck();
   let shed=[0,0,0,0,0],tank=[0,0,0,0];
   const parapet=h/n*.194;
   for(const s of sides){
     box(s*w*.5,H+parapet*.5,0,.093,parapet,d+.113,cream,glazed);
     box(0,H+parapet*.5,s*d*.5,w,parapet,.116,s===1?sunny:cream,glazed);
     box(0,H+parapet,s*d*.5,w+.144,.061,.158,cream,'grain');
   }
   if(style!=='store'||rand()>.67){
     const x=w*choose([-.279,.09,.27]);
     const tw=w*between(.219,.34),td=d*.426;
     const height=gh*(style==='store'?.312:.547);
     const cover=style==='villa'||style==='red';
     shed=[x,-d*.143,.5*tw,.5*td,height+.062];
     const tone=cover?0xe7c6ad:cream;
     box(x,H+height*.5+.129,-d*.143,tw,height,td,tone,glazed);
     box(x+.087,H+height*.612+.11,-d*.143+.51*td,tw*.56,height*.42,.056,0x424644,'valley-glass');
     markDeck('shed '+index);
     box(x,H+height+.137,-d*.143,tw+.213,.083,td+.213,tint(cream,1.027),slab);
     markDeck();
     if(cover)roof(x,H+height+.167,-d*.143,tw,td,.255,true);
     if(style==='villa')rod([x,H+height+.57,-d*.143],[x,H+height+.961,-d*.143],.086,0xbe7645,.034,7,true);
     const openingZ=-d*.143+.51*td+.031;
     for(const k of [-1,0,1])box(x+.087+k*tw*.266,H+height*.612+.11,openingZ,.025,height*.42,.024,0xb8b9ae);
     box(x+.087,H+height*.387+.11,openingZ,tw*.613,.035,.094,0xa9ac9f,slab);
     const hinge=x>0?-1:1;
     const doorX=x+hinge*(tw*.5+.008);
     box(doorX,H+height*.485+.153,-d*.106,.03,height*.884,td*.339,0x637275,'valley-shutter');
     box(doorX+hinge*.045,H+height*.95+.152,-d*.106,.16,.043,td*.441,0xc5bcaa,slab);
     if(rand()<.64||style==='villa'){
       const tx=x>0?-w*.263:w*.24,tz=-d*.128,r=between(.215,.361);
       waterTank(tx,H+.145,tz,r);
       tank=[tx,tz,r,0];
       const a=[tx,H+.417,tz+r],b=[tx,H+.417,tz+r+.119],c=[tx,H+.196,b[2]],e=[doorX,H+.196,b[2]];
       rod(a,b,.016,0xaca897,.016,6,false);
       rod(b,c,.016,0xcecdc0,.016,6,false);
       rod(c,e,.017,0xbfbcb3,.017,6,false);
       for(let k=1;k<4;k++)box(lerp(tx,doorX,k*.25),H+.176,c[2],.067,.046,.114,0x746f63,'grain');
     }
   }
   terraceTop(H,w-.077,d-.056,turn,parapet,shed,tank);
   if(index%3===1||style==='villa'){
     const p=[-w*.44,H+.228,-d*.38],q=[p[0],H+1.741,p[2]];
     rod(p,q,.018,0x585b58,.017,5);
     for(let k=0;k<4;k++)rod([p[0]-.334,q[1]-.186*k,p[2]],[p[0]+.334,q[1]-.186*k,p[2]],.013,0x939789,.013,4);
   }
   for(const s of sides){
     const x=s*(w*.5+.062),z=d*.436;
     const finish=index%2===1?0xc1bdaa:0xb0b3b0;
     const at=(y,dx=0)=>[x+s*dx,y,z];
     rod(at(.153),at(H-.143),.038,finish,.038,7,false);
     rod(at(H-.143),at(H+.029,.116),.042,finish,.04,6,false);
     rod(at(H+.029,.116),at(H+.097,.132),.041,finish,.053,6,false);
     rod(at(.153),at(.068,.095),.041,finish,.045,6,true);
     for(let j=0;j<n;j++){
       const y=j*gh+.283;
       box(x-s*.037,y,z,.057,.034,.136,0x676353);
       rod(at(y-.022),at(y+.022),.044,0x848678,.045,6,false);
     }
     if(n>1){
       box(s*(w*.5+.021),.087,0,.047,.176,d-.097,0x797465,'valley-damp');
       for(let j=1;j<n;j++)
         box(s*(w*.5+.028),gh*j-.063,0,.052,.093,d+.027,tint(cream,.762),glazed);
     }
   }
 }else{
   roof(0,H,porch?.321:0,w,d+(porch?.712:0),h*.18);
   if(style==='court'){
    const sign=choose(sides),x=w*.312*sign;
    box(x,.358,d*.543,w*.265,H*.578,d*.611,0xa18165,'brick');
    roof(x,.358+H*.289,d*.543,w*.265,d*.611,H*.17);
    box(x,.34,d*.851,w*.089,.682,.04,0x513a29,'timber');
   }
 }
 if(style==='store'){
   const width=w*.216;
   box(-w*.253,H*.367,d*.5+.081,width,H*.68,.114,0x98a197,'valley-shutter');
   for(let i=0;i<10;i++)box(-w*.253,H*(.088+.059*i),d*.5+.139,width,.028,.02,0x818d87);
 }
 domesticDetails(w,d,H,n,style,index,cream);
 if(index%3!==1){
   const x=choose(sides)*w*.353;
   const line=H/n*.662;
   box(x,line,ahead,.941,.032,.038,0x8c7154,'timber');
   for(const s of sides){
     rod([x+s*.402,line+.018,d*.5],[x+s*.402,line+.019,ahead],.012,0x6a706b,.011,5,false);
     rod([x+s*.402,line+.178,d*.5],[x+s*.402,line+.016,ahead],.01,0x98988b,.01,5,false);
   }
   for(let i=0;i<3;i++){
    const c=choose([0x656b86,0xd2cec3,0x853c3d,0x6d8583]);
    const X=x-.379+i*.284;
    const depth=.035+.039*sin(i*2.76+x),length=.256+.096*sin(X*6.);
    const cloth=(u,v)=>[X+.219*u+.018*v,line-length*v+.014*sin(u*6.2)*v,
       ahead+.024+v*depth+.018*sin(u*13.1+i)*(.317+v)];
    for(let k=0;k<6;k++){
       const u=k/6,r=(k+1)/6;
       quad(cloth(u,1),cloth(r,1),cloth(r,0),cloth(u,0),tint(c,.872+.123*sin(k*2.7)),'');
    }
    for(const k of [0,1])box(X+.012+.186*k,line+.007,ahead+.028,.016,.054,.023,0xb9a989);
   }
 }
 origin();
}

function accessTracks(ground){
  const routes=[
   [[-32.19,54.57],[-29.36,56.62],[-25.71,59.17],[-23.22,62.66],[-18.413,65.95]],
   [[8.42,93.14],[10.513,98.5],[7.38,102.34],[9.494,106.61],[7.35,109.12],
      [5.38,112.82],[6.89,116.47],[11.53,120.11],[18.381,121.35],[27.37,124.57],[35.39,127.24]],
   [[9.07,106.48],[3.82,108.46],[-4.61,107.68],[-12.78,105.76],[-19.46,106.14],[-24.713,108.11],
      [-26.44,111.82],[-36.231,114.17],[-46.21,112.54],[-59.83,113.69]],
   [[8.98,105.27],[14.36,107.84],[21.08,106.61],[28.08,108.53],[32.81,112.13],[37.523,116.44],
      [41.71,119.18],[49.483,119.08],[57.61,116.53]],
   [[2.51,108.07],[3.17,111.63],[.45,114.91],[-6.341,114.12],[-11.53,113.17],[-18.16,112.34],[-22.21,111.8]],
   [[6.67,116.59],[9.29,123.22],[13.57,125.13],[19.62,125.32],[25.34,126.07]],
   [[-.76,115.32],[-5.27,118.82],[-5.641,121.19],[-13.98,122.31],[-23.23,122.08],[-29.78,121.72],[-38.3,123.714]],
   [[9.37,124.81],[8.417,127.83],[2.96,128.58],[-5.924,127.813],[-11.48,127.04]],
  ];
  for(const [i,points] of routes.entries()){
    const w=i===1?2.94:i===2?2.38:1.621;
    const pts=new T.CatmullRomCurve3(points.map(([x,z])=>V(x,0,z))).getSpacedPoints(points.length*7);
    const uv=pts.map(p=>[p.x,p.z]);
    reserveTrack(uv,w);
    trace(uv,w*2.46,'rgb(11,36,0)');trace(uv,w*1.371,'rgb(0,91,0)');trace(uv,w,'rgb(0,147,0)');
    for(const [x,z] of uv){
      const r=between(.819,1.432)*w;
      dab(x,z,r*1.21,r*.87,'rgb(0,19,0)');
    }
  }
  // Two flared concrete aprons at the roughly perpendicular junctions.
  for(const s of sides){
   const A=43+s*12.18*cos(yaw),X=-30.5+s*12.18*sin(yaw);
   origin(X,-8.516,A,yaw);
   const p=(x,z,h)=>[x,h,s*z];
   const sign=s>0?-1:1;
   quad(p(-1.602,-.023,-.001),p(1.602,-.023,-.001),p(2.482,1.24,-.002),p(-2.238,1.216,-.002),0xd7ccba,'road',1.81,.72);
   tri(p(sign*1.559,-.16,-.003),p(sign*2.348,1.251,-.003),p(sign*3.872,.59,-.002),0xcdbda7,'road');
   origin();
  }
  const poles=[[-35.3,55.2,5.08],[-29.33,71.39,5.23],[-23.61,85.34,5.12],
    [-19.07,100.87,5.04],[-8.16,106.42,5.21],[7.23,108.7,4.84],[18.16,107.28,4.73],[35.1,113.25,5.1]];
  let previous;
  for(const [x,z,h] of poles){
     const y=ground(x,z),p=[x,y+h,z];
     rod([x,y-.23,z],p,.089,0x837d72,.053,6);
     box(x,y+h-.24,z,1.51,.054,.081,0x675e4b,'timber');
     for(const s of [-1,0,1]){
       rod([x+s*.612,y+h-.235,z],[x+s*.612,y+h-.081,z],.042,0x7e8072,.046,5);
       if(previous){
         const [a,b,c]=previous;
         const pt=t=>[lerp(a,x,t)+s*.612,lerp(b,p[1],t)-.082-sin(pi*t)*.546,lerp(c,z,t)];
         for(let n=0;n<9;n++)rod(pt(n/9),pt((n+1)/9),.012,0x353637,.012,3,false);
       }
     }
     previous=p;
  }
}


// The broad, mottled grey slab in the lower bend of 8-0 has no large stair
// penthouse or pitched roof. A shallow fall to the corners, a bright perimeter
// curb and two low vents give this particular roof a different silhouette.
function laneDeck(w,d,h){
 const H=h-.194;
 box(0,H-.128,0,w-.12,.246,d-.12,0xbcaea1,slab);
 const nx=10,nz=7;
 const pt=(i,j)=>{
   const x=w*(i/nx-.5),z=d*(j/nz-.5);
   return [x,H+.043*(1-abs(x/w)*2)+.031*(1-abs(z/d)*2),z];
 };
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const q=[pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j)];
    patch(q,q.map(([x,y,z])=>[x*.223,z*.223]),tint(0x9c9eac,between(.863,1.137)),'valley-flat');
 }
 for(const s of sides){
    box(s*(w*.5-.068),h-.133,0,.146,.266,d,0xbbad9c,slab);
    box(s*(w*.5-.068),h+.003,0,.194,.043,d,0xd4c7b7,glazed);
    box(0,h-.133,s*(d*.5-.067),w-.21,.266,.146,0xbbad9c,slab);
    box(0,h+.003,s*(d*.5-.067),w-.189,.043,.194,0xd7c8bb,glazed);
    for(const f of [-.31,.31]){
      const x=s*(w*.5-.334),z=d*f;
      box(x,H+.036,z,.226,.042,.326,0x4e5255,'step');
      for(let i=0;i<4;i++)box(x,H+.061,z-.118+i*.076,.192,.016,.017,0x969492);
      const X=s*(w*.5-.086);
      rod([X,H-.057,z],[X,.25,z],.067,0xb8b5aa,.067,7,false);
      for(let k=0;k<4;k++)rod([X,1.18+2.18*k,z],[X,1.241+2.18*k,z],.08,0x676f71,.08,7,false);
    }
 }
 for(const [u,v,r] of [[.083,.167,.425],[-.077,-.411,.344]]){
   const x=w*u,z=d*v;
   box(x,H+.104,z,2.66*r,.203,2.82*r,0x9c9da2,'step');
   rod([x,H+.19,z],[x,H+.448,z],r*.791,0x676f74,r*.807,10);
   rod([x,H+.432,z],[x,H+.593,z],r,0x98b4c1,r*.291,12);
   for(let i=0;i<8;i++){
     const a=i*tau/8;
     rod([x+cos(a)*r,H+.442,z+sin(a)*r],[x+cos(a)*r*.227,H+.599,z+sin(a)*r*.227],
       .014,0xc8d7d2,.014,4,false);
   }
 }
}
function laneTileRoof(w,d,h,rise,iron=false){
 const a=w*.5,e=d*.5,n=iron?Math.ceil(w/.29):Math.ceil(w/.437);
 const tone=iron?0x788178:choose([0x64616a,0x535559,0x676367,0x4f5052]);
 const mat=iron?'grain':'slateTile';
 // The low houses use the same grey clay field as the village on the hill,
 // with a curved tile profile, dark under-eaves and raised verge courses.
 for(const side of sides){
   const p=(t,k)=>[w*t-a,h-rise*k+(iron?0:.164*(2*t-1)**6*(1-k*.63)-.066*sin(k*pi)),side*(k*e)];
   for(let i=0;i<n;i++){
     const l=i/n,r=(i+1)/n;
     const color=tint(tone,between(.851,1.157));
     const m=iron?1:2;
     for(let j=0;j<m;j++){
       const u=j/m,v=(j+1)/m;
       quad(p(l,v),p(r,v),p(r,u),p(l,u),color,mat,w*.764/n,e*.841/m,l*w*.764,-v*e*.841);
     }
     const q=p(l,1),b=p(r,1);
     quad([q[0],q[1]-.172,q[2]],[b[0],b[1]-.172,b[2]],b,q,0x554839,'timber',.36,.093);
     if(!iron){
       const v=p(l,.5);
       for(const [A,B] of [[p(l,0),v],[v,q]])rod(A,B,.043,tint(tone,1.35),.041,5,false);
       if(side===1)rod(p(l,0),p(r,0),.102,0x776c63,.102,7,false);
     }else if(i%2===0)rod(p(l,0),q,.018,0x89928c,.016,4,false);
   }
   for(const t of [0,1]){
     const A=p(t,0),B=p(t,1),C=[A[0],h-rise-.089,0];
     tri(A,B,C,iron?0x786c5e:0xb18c70,'plaster');
     rod(A,B,iron?.042:.083,iron?0x5d655b:0xa79c8e,iron?.042:.083,5,false);
   }
 }
}
function bendBuilding(b,ground){
 const {x,z,h,w,d,kind,turn}=b;
 const y=ground(x,z)+.208;
 const deck=kind==='deck',lean=kind==='lean-to',service=lean||kind==='washhouse';
 const levels=deck?3:1;
 const rise=deck?.277:service?.568:kind==='kiln'?1.072:1.317;
 const W=w-(deck?.426:.596),D=d-(deck?.462:.831),H=h-rise;
 const red=kind==='kiln'||kind==='west-gate';
 const colour=deck?0xd5a798:red?0xa55943:service?0xb4ad9a:0xc59177;
 const cols=deck?6:service?4:Math.max(3,Math.round(W/3.016));
 origin(x,y,z,turn);
 // Low aprons meet the undisturbed lane elevation. The wings sharing one
 // courtyard have independent eave heights and are separated at ground level.
 box(0,-.492,0,W+.192,1.067,D+.196,0x9a9084,'valley-damp');
 box(0,-.091,0,W+.491,.183,D+.468,0xb3aa9b,'step');
 for(let j=0;j<4;j++){
   const side=j%2;
   const mat=deck?j===0?'valley-mosaic':j===1?'brick':'valley-white':service?'valley-damp':j===0?'brick':'valley-patch';
   const c=deck?j===0?colour:j===1?0xae8a72:0xb9afa5:colour;
   facade(W,D,H,levels,j,side?Math.max(1,Math.floor(D/3.06)):cols,c,mat,deck?'flats':'court',false);
 }
 if(deck){
   laneDeck(w,d,h);
   for(let j=0;j<levels;j++){
     const Y=j*H/levels;
     box(0,Y+.117,D/2+.025,W+.056,.211,.103,0xe0d1bb,glazed);
     box(0,Y+H/levels-.22,D/2+.027,W+.153,.096,.139,0xa97a69,glazed);
     for(let k=0;k<=cols;k++){
       const X=W*(k/cols-.5);
       box(X,Y+H/(2*levels),D/2+.066,.149,H/levels,.166,0xe8cebc,glazed);
       if(k===cols||!j||k%2!==j%2)continue;
       const x0=X+.5*W/cols;
       box(x0,Y+.858,D/2+.169,1.983,.09,.412,0xd7c9b9,'grain');
       box(x0,Y+1.777,D/2+.31,1.876,.045,.045,0x8a8980);
       for(let k=0;k<11;k++)box(x0-.879+k*.176,Y+1.326,D/2+.31,.023,.877,.025,0x818888);
     }
   }
   for(const s of sides){
     box(s*(W/2-.227),H*.5,D/2+.079,.175,H,.191,0xf0dac2,glazed);
     box(s*W*.437,1.024,D/2+.194,1.116,.039,.368,0xc8b9a7,'grain');
   }
 }else if(kind==='washhouse'){
   box(0,h-.13,0,w,.256,d,0xf0e4d5,'grain');
   for(const s of sides)box(s*w*.5,h+.073,0,.124,.249,d,0xddd4bf,glazed);
   box(0,h+.063,d*.5,w,.219,.114,0xd9d2bb,glazed);
   box(0,h-.441,0,W,.653,D,0xc7c5b8,'plaster');
   box(-w*.137,h+.147,-d*.534,1.41,.159,1.968,0x5d8191,slab);
 }else{
   markDeck('lane '+x+' '+z);
   laneTileRoof(w,d,h,rise,lean);
   markDeck();
   box(0,H-.149,D*.5+.032,W,.178,.153,0x675042,'timber');
   if(kind==='kiln'){
     // Two low red parapet returns sit above the dark roof in the lower edge.
     for(const s of sides){
       const x=w*.289*s;
       box(x,H+.845,d*.372,w*.346,1.174,.365,0x994f37,'brick');
       box(x,H+1.457,d*.372,w*.355,.116,.441,0xaa6047,'brick');
       box(x,H+1.499,d*.372,w*.369,.057,.483,0x805951,'step');
     }
   }
   if(kind==='forecourt'||kind==='west-gate'){
     for(const s of sides){
       const X=W*.411*s;
       box(X,1.633,D/2+.113,.176,3.266,.183,0xb9ab97,'grain');
       box(X,.245,D/2+.125,.301,.471,.309,0x827761,'step');
     }
     box(0,H-.242,D/2+.202,W*.941,.269,.177,0x6f4735,'timber');
   }
 }
 const entry=W*((Math.floor(cols*.48)+.5)/cols-.5);
 for(let k=0;k<2;k++)box(entry,-.079-.113*k,D/2+.313+.239*k,2.434,.137,.283,0xaeaa97,'step');
 origin();
 const X=b.sin,Z=b.cos;
 const extent=(a,f)=>[x+b.cos*a+X*f,z-b.sin*a+Z*f];
 dab(x-.85,z-.938,w*.786,d*.923,'rgb(192,36,0)',-turn);
 trace([extent(-w*.51,0),extent(w*.51,0)],d+1.21,'rgb(111,34,0)');
 trace([extent(-w*.491,d*.5+.46),extent(w*.491,d*.5+.46)],1.344,'rgb(27,118,0)');
}


function laneCluster(ground,plan){
 for(const [i,b] of nearLots.entries())buildStructure('lane '+i,()=>bendBuilding(b,ground));
 // The cropped house on the left has two parallel ridges flanking a narrow
 // skywell. Keep this court open and tie the eaves together only at its ends.
 const E=nearLots[3],W=nearLots[4];
 const span=hypot(E.x-W.x,E.z-W.z)-(E.d+W.d)/2;
 const x0=(E.x+W.x)/2,z0=(E.z+W.z)/2;
 origin(x0,ground(x0,z0)+.188,z0,E.turn);
 box(0,-.055,0,E.w-.041,.083,span+.832,0x9b988d,'step');
 for(const s of sides){
   const x=s*(E.w*.5-1.495);
   box(x,1.372,0,2.518,2.758,span+.23,0xa36652,'brick');
   box(x,2.861,0,2.704,.222,span+.571,0x73665e,'timber');
   roof(x,2.991,0,2.356,span+.126,.593);
   box(x-1.27*s,1.11,0,.064,2.24,.982,0x4f3c32,'timber');
 }
 origin();
 // Short access spurs from the three separate bends of the road. Their widths
 // vary along their length; the public lane itself is drawn by land.js.
 const routes=[
  [2.164,[...plan(260,776)],[57.94,28.48],[62.26,27.55],[66.644,24.774],[70.28,25.64],[72.418,28.856]],
  [1.083,[72.25,28.74],[74.891,32.606],[76.788,35.611],[79.676,39.97],[81.77,44.176]],
  [1.637,[60.781,27.954],[63.128,31.72],[65.918,35.209],[68.287,38.292],[72.998,44.416]],
  [1.142,[...plan(168,742)],[57.291,44.113],[58.161,47.238],[59.492,51.08],[61.855,56.821]],
  [1.222,[...plan(332,885)],[65.53,8.78],[70.771,8.13],[76.51,7.633],[80.24,6.37]],
  [1.191,[72.998,44.416],[77.196,46.162],[82.17,45.808],[86.958,46.865],[91.96,51.668]]
 ];
 for(const [index,[w,...pts]] of routes.entries()){
    const path=new T.CatmullRomCurve3(pts.map(([x,z])=>V(x,0,z)));
    const length=path.getLength();
    const n=Math.ceil(length/.747),tail=[];
    let last;
    for(let i=0;i<=n;i++){
      const t=i/n,p=path.getPointAt(t),a=path.getTangentAt(t);
      const rx=w*(.482+.062*sin(t*tau)+.15*(1-smoothstep(t,0,.26)));
      const offset=k=>{
        const x=p.x+a.z*rx*k,z=p.z-a.x*rx*k;
        return [x,ground(x,z)+.061+.006*index,z];
      };
      const edge=[offset(-1),offset(1)];
      tail.push([p.x,p.z]);
      if(last){
        const q=[last[0],last[1],edge[1],edge[0]];
        const c=index===4?0xbca687:index===0?0xc6b294:0xb0aa92;
        patch(q,q.map(([x,y,z])=>[x*.372,z*.372]),c,index===4?earth:slab);
      }
      last=edge;
    }
    trace(tail,w*1.873,'rgb(0,108,0)');
    reserveTrack(tail,w*1.16);
 }
 // Weathered utility base just inside the road turn.
 origin(58.91,ground(58.91,46.01),46.01,-.834);
 box(0,.342,0,1.91,.786,2.84,0x94897a,'stone');
 box(0,.748,0,2.02,.167,2.904,0x999798,slab);
 box(.13,.854,-.775,.846,.084,.764,0x706863,'step');
 origin();
 for(const [x,z,r] of [[58.16,24.64,2.91],[62.61,19.54,3.18],[67.53,16.02,3.25],
    [71.52,13.47,3.16],[78.83,15.626,3.796],[84.73,16.96,2.412],
    [74.281,49.51,2.25],[84.382,50.466,2.996],[58.563,55.17,2.474],
    [64.184,46.779,2.348],[78.611,1.493,2.962]]){
    dab(x,z,r*1.37,r*1.51,'rgb(146,0,155)');
    for(let j=0;j<7;j++){
       const a=j*2.397,R=between(.28,r),X=x+sin(a)*R,Z=z+cos(a)*R;
       if(laneHomestead(X,Z,.766))continue;
       const scale=between(.716,r*.931);
       spray(X,ground(X,Z)+scale*.345,Z,scale,
         choose([0x4a6938,0x557733,0x426032,0x66813d]),false,17);
    }
 }
}

function settlement(ground){
 for(let i=0;i<homes.length;i++)buildStructure('A'+String(i+1).padStart(2,'0'),()=>construct(homes[i],i));
 for(let i=0;i<571;i++){
   const x=between(-66,64),z=between(hillStart(x)+11,145);
   if(homes.some(b=>abs(b.x-x)<b.w*.5+1.43&&abs(b.z-z)<b.d*.5+2.1))continue;
   if(z<100&&x>-22&&x<46&&rand()<.785)continue;
   const y=ground(x,z);
   dab(x-.511,z-.557,between(2.63,4.526),between(1.34,4.118),'rgb(130,0,163)');
   if(z>93&&rand()<.144)tree(x,y-.113,z,between(2.54,6.891));
   else spray(x,y+.74,z,between(1.473,4.23),choose([0x57802e,0x446631,0x517433,0x4f683a]),false,21);
 }
}
export function buildValley(options){
 for(const _ of valleyStages(options)){}
}
export function* valleyStages({ground,creek,terrace,road,plan,path}){
 state=32872;
 flush();
 renderMaterials();
 elevations.clear();
 roofFaces.length=0;
 startCrops();
 beginCanola(scene);
 const protect=(points,w)=>{
   const curve=new T.CatmullRomCurve3(points.map(([x,z])=>V(x,0,z)));
   reserveTrack(curve.getSpacedPoints(Math.ceil(curve.getLength()*1.7)).map(p=>[p.x,p.z]),w);
 };
 protect(road,2.91);
 protect([[-31.6,54.7],[-39.8,56.8],[-48.7,58.2],[-53.7,57.6],[-60,60]],2.74);
 beginMask();
 const mark=scene.children.length;
 for(let i=0;i<380;i++){
   const x=between(-87,87),z=between(hillStart(x)+4,145);
   dab(x,z,between(2.1,11.62),between(2.22,6.18),'rgb(31,0,82)',between(0,tau));
 }
 for(let i=0;i<190;i++){
   const x=between(-42,54),z=between(33,channel(x));
   dab(x,z,between(1.68,4.22),between(1.98,5.35),'rgb(41,0,128)',between(0,tau));
 }
 ribbon(ground);
 bridge();
 yield ['valley-channel'];
 banks(ground);
 accessTracks(ground);
 lowFields(plan);
 yield ['valley-fields'];
 // Stable streams keep the photo-registered roof details independent of crop density.
 state=3300859581;
 contours();
 yield ['valley-terraces'];
 state=661761518;
 settlement(ground);
 laneCluster(ground,plan);
 yield ['valley-homes'];
 buildElevations();
 roofFinish();
 flush();
 applyMask();
 for(const mesh of scene.children.slice(mark)){
   mesh.castShadow=false; // Outside the main building's 50 m local shadow frustum.
   mesh.userData.valley=true;
   applyElevation(mesh);
   if(mesh.material?.name==='valley-roof')applyTerrace(mesh);
 }
 elevations.clear();
 roofFaces.length=0;
 finishCrops();
}
import {markDeck,buildStructure} from '../../graphics/model.js';
