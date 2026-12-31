import {buildingDamage} from '../../village/application/building-damage.js';
import {cutHighland} from '../../water/domain/highland.js';
import {carvePond,pondLevel} from '../../../features/hunting/rendering/wildlife-pond.js';
import {pond,gradeMeadow} from '../../../features/hunting/domain/wildlife-range.js';
import {replaceNearHome} from '../../village/rendering/heritage-neighbors.js';
import {ringRows,ringOffset} from '../domain/terrain-grid.js';
import * as T from 'three';
import {air} from '../../weather/application/weather.js';
import {skyVariant} from '../../weather/rendering/climate-sky.js';
import {tiles,shared} from '../../graphics/surfaces.js';
import {reliefHeight,coverUV,coverPixels,footprintRings,landType} from '../application/relief.js';
export {reliefHeight as mountainHeight};
const {smoothstep,lerp}=T.MathUtils;
// WorldCover contains labels, not reflectances. Filtering the labels directly
// generates spurious classes. Encode fractional grass/field/settlement/water.
function makeCover(labels){
 const mask=new Uint8Array(labels.length*4);
 for(let i=0;i<labels.length;i++){
  const c=labels[i];
  if(c===30)mask[i*4]=255;
  if(c===40)mask[i*4+1]=255;
  if(c===50||c===60)mask[i*4+2]=c===50?255:140;
  if(c===80)mask[i*4+3]=255;
 }
 const map=new T.DataTexture(mask,1024,1024,T.RGBAFormat);
 map.generateMipmaps=true;
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.needsUpdate=true;
 return map;
}
const haze=night=>`
 uniform vec3 uHorizon,uLight,uSunColor;
 uniform float uHazeDensity,uSunPower,uWet,uTwilight,uCloud;${night?`
 uniform float uNight,uMoonPower,uLamp,uFlash;
 uniform vec3 uMoonDir;`:''}
 vec3 aerial(vec3 col,vec3 p){
   float d=length(p-cameraPosition);
   float light=pow(max(dot(normalize(p-cameraPosition),uLight),0.),6.);
   float h=clamp(1.04-.0011*(p.y+max(0.,cameraPosition.y)),.42,1.16);
   float k=exp(-h*(.98+.42*light)*uHazeDensity*max(0.,d-75.));
   ${night?`vec3 glint=light*.115*uSunColor;
   if(uNight>0.)glint=mix(glint,vec3(.013,.020,.038)*uMoonPower*
     pow(max(0.,dot(normalize(p-cameraPosition),uMoonDir)),8.),uNight);
   return mix(uHorizon*vec3(.76,.854,.91)+glint,col,k);`:
   'return mix(uHorizon*vec3(.76,.854,.91)+light*.115*uSunColor,col,k);'}
 }
 vec3 day(vec3 n){
  float sky=clamp(.70+.30*n.y,.36,1.);
  ${night?'vec3 light=':'return '}vec3(.33,.39,.466)*sky*(1.-.25*uTwilight)+1.56*uSunColor*max(0.,dot(n,uLight))*uSunPower;${night?`
  if(uNight>0.)light=mix(light,sky*vec3(.036,.058,.109)+
    max(0.,dot(n,uMoonDir))*uMoonPower*vec3(.066,.104,.162)+uFlash*vec3(.44,.62,.95),uNight);
  return light;`:''}
 }`;
const vert=`varying vec3 p,n;
varying vec2 uv0;
void main(){p=position;n=normal;uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
function geometry(positions,uv,ix,colors){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(ix);g.computeVertexNormals();
 return g;
}
function distantHomes(scene,ground){
 const positions=[],uv=[],ix=[],colors=[],tint=new T.Color();
 let count=0;
 const rings=footprintRings(),roofSpans=[],structures=[];
 const add=([x,z],y,u,v)=>{positions.push(x,y,z);uv.push(u,v);colors.push(tint.r,tint.g,tint.b)};
 const wallColor=[0xc5b7a5,0xc2977a,0xa07660,0xc8c3b4,0xe2d9c5,0xbda486,0xb78c76,0xd7c4b9];
 const roofs=[0x57544e,0x757273,0x954e37,0x895141,0xa09a90,0xa49481,0xb9b4aa,0x70665c];
 for(const path of rings){
   if(replaceNearHome(path))continue;
   const center=path.reduce((a,[x,z])=>[a[0]+x/path.length,a[1]+z/path.length],[0,0]);
   const [xc,zc]=center;
   if(reserveWater(xc,zc,8))continue;
   const levels=path.map(([x,z])=>ground(x,z));
   const min=Math.min(...levels),max=Math.max(...levels);
   const seed=Math.abs(Math.round(917.45*xc-261.171*zc));
   const signedArea=T.ShapeUtils.area(path.map(([x,y])=>new T.Vector2(x,y)));
   const area=Math.abs(signedArea);
   const floors=area<45?1:1+((seed>>4)%3);
   const floorY=.73*ground(xc,zc)+.27*max,top=floorY+3.22*floors;
   const wall=wallColor[(seed>>9)%8],roof=roofs[(seed>>6)%8];
   const pitch=path.length===4&&((seed%7)<4||floors===1);
   // Intrinsic corner sequence in East/North is reversed by the local transform.
   const poly=signedArea>0?[...path].reverse():path;
   const start=ix.length;
   tint.setHex(wall);
   for(let j=0;j<poly.length;j++){
    const a=poly[j],b=poly[(j+1)%poly.length];
    const k=positions.length/3,u=Math.max(1,Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])/3.21));
    add(a,min-3,0,(min-3-floorY)/3.22);add(b,min-3,u,(min-3-floorY)/3.22);
    add(b,top,u,floors);add(a,top,0,floors);
    ix.push(k,k+1,k+2,k,k+2,k+3);
   }
   tint.setHex(roof);
   const roofStart=ix.length;
   const eaves=poly.map(([x,z])=>[xc+(x-xc)*1.052,zc+(z-zc)*1.052]);
   if(pitch){
    const len=i=>Math.hypot(eaves[i][0]-eaves[i+1][0],eaves[i][1]-eaves[i+1][1]);
    if(len(0)<len(1))eaves.push(eaves.shift());
    const rise=Math.min(2.4,.202*len(1));
    const mid=(a,b)=>eaves[a].map((x,i)=>lerp((x+eaves[b][i])*.5,center[i],.18));
    const P=mid(0,3),Q=mid(1,2);
    const facet=(a,b,c,d=null)=>{
     const i=positions.length/3;
     add(a,top,0,0);add(b,top,1,0);add(c,top+rise,.81,1);
     ix.push(i,i+1,i+2);
     if(d){add(d,top+rise,.19,1);ix.push(i,i+2,i+3)}
    };
    facet(eaves[0],eaves[1],Q,P);facet(eaves[1],eaves[2],Q);
    facet(eaves[2],eaves[3],P,Q);facet(eaves[3],eaves[0],P);
   }else{
    const i=positions.length/3;
    for(let p of eaves)add(p,top,p[0]/5,p[1]/5);
    const tris=T.ShapeUtils.triangulateShape(eaves.map(([x,y])=>new T.Vector2(x,y)),[]);
    for(const [a,b,c] of tris)ix.push(i+a,i+b,i+c);
   }
   const id='village '+count;
   buildingDamage(scene).linkFootprint(path,id);
   roofSpans.push([id,roofStart,ix.length]);
   structures.push([id,start,ix.length]);
   count++;
 }
 const m=new T.Mesh(geometry(positions,uv,ix,colors),new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,uniforms:{...air,grain:{value:tiles.stain},slate:{value:tiles.slate}},
    vertexShader:vert.replace('varying vec3 p,n;', 'varying vec3 p,n,c;').replace('p=position;', 'p=position;c=color;'),
 }));
 skyVariant(scene,m.material,homeLight);
 m.userData.roofs=roofSpans;
 m.name='观山村周边 · 东亚建筑轮廓';m.userData.footprints=count;scene.add(m);
 buildingDamage(scene).register(m,structures);
}
// Keep the retained lighting callbacks outside the geometry builders so
// temporary vertex and index arrays can be collected after upload.
function homeLight(material,night){
    material.fragmentShader=`varying vec3 p,n,c;
    varying vec2 uv0;
    uniform sampler2D grain,slate;
    ${haze(night)}
    void main(){
     vec3 N=normalize(n);
     bool roof=abs(N.y)>.5;
     vec2 edge=abs(fract(uv0)-.5);
     float win=(1.-smoothstep(.16,.218,edge.x))*(1.-smoothstep(.21,.255,edge.y))*step(.0,uv0.y);
     vec3 wall=c*(.59+.99*texture2D(grain,uv0).rgb);
     wall=mix(wall,vec3(.038,.047,.05),win*.88);
     vec3 cl=roof?c*(.78+.65*texture2D(slate,p.xz*.168).rgb):wall;
     if(roof&&N.y<0.)N=-N;
     ${night?`vec3 lit=day(N)*cl;
     if(!roof&&uLamp>0.&&win>0.){
       vec2 room=floor(uv0)+floor(p.xz*.12);
       float seed=fract(sin(dot(room,vec2(23.161,78.323)))*7374.17);
       lit+=vec3(.75,.365,.116)*win*smoothstep(.858,.905,seed)*uLamp;
     }
     gl_FragColor=vec4(aerial(lit,p),1.);`:'gl_FragColor=vec4(aerial(day(N)*cl,p),1.);'}
    }`;
}
const regional=`
    uniform sampler2D leafy,soil,moss,cover;
    #ifdef STREAM_CLIFF
    uniform sampler2D cliffFace;
    uniform vec4 basinBounds;
    uniform float basinLevel;
    #endif
    
    vec3 hillRadiance(vec3 p,vec3 n,vec2 uv0){
      vec2 q=p.xz+vec2(.56,.31)*p.y;
      float a=texture2D(moss,q*.0191).g;
      float b=texture2D(leafy,q*.0614).g;
      vec2 detail=texture2D(soil,q*.031).rg;
      float slope=smoothstep(.21,.75,1.-abs(normalize(n).y));
      float upstream=0.;
      vec3 outcrop=vec3(0.);
      #ifdef STREAM_CLIFF
      upstream=slope*(1.-smoothstep(78.,156.,length(p.xz-vec2(-248.,105.))));
      #endif
      if(slope>.001&&((p.x>105.&&p.x<560.&&p.z> -65.&&p.z<403.)||upstream>.001)){
        vec2 side=abs(normalize(n).xz);
        float blend=side.x/(side.x+side.y+.00001);
        vec2 zx=p.zy+vec2(.28,-.23)*p.x;
        vec2 xx=p.xy+vec2(-.31,.24)*p.z;
        float l=mix(texture2D(moss,xx*.037).g,texture2D(moss,zx*.037).g,blend);
        float m=mix(texture2D(leafy,xx*.083).g,texture2D(leafy,zx*.083).g,blend);
        vec2 s=mix(texture2D(soil,xx*.087).rg,texture2D(soil,zx*.087).rg,blend);
        a=mix(a,l,slope);b=mix(b,m,slope);detail=mix(detail,s,slope);
        #ifdef STREAM_CLIFF
        if(upstream>.001)outcrop=mix(texture2D(cliffFace,xx*.113).rgb,texture2D(cliffFace,zx*.113).rgb,blend);
        #endif
      }
      vec4 land=texture2D(cover,uv0+(vec2(b,a)-.2)*.00148);
      vec3 wood=mix(vec3(.016,.044,.021),vec3(.103,.162,.049),clamp(.76*a+.52*b+detail.g*.61,0.,1.));
      vec3 field=mix(vec3(.074,.126,.031),vec3(.203,.238,.074),smoothstep(.17,.74,a+b));
      vec3 color=mix(wood,field,clamp(.58*land.r+land.g,0.,1.));
      color=mix(color,vec3(.194,.156,.124)*(.77+detail.r),land.b*.81);
      color=mix(color,vec3(.047,.102,.081),land.a*.85);
      color=mix(color,outcrop*vec3(.92,1.09,.9),upstream*.87);
      #ifdef STREAM_CLIFF
      // Use the actual height of the mountain mesh, including its submerged
      // vertices. A narrow damp band follows the waterline at grazing angles.
      vec2 bank=(p.xz-basinBounds.xy)/basinBounds.zw;
      if(dot(bank,bank)<2.25){
        float y=p.y-basinLevel;
        vec3 grain=texture2D(soil,p.xz*.517).rgb;
        vec3 grit=texture2D(cliffFace,p.xz*.893).rgb;
        float gritMask=smoothstep(.055,.49,b+.4*grit.g);
        vec3 silt=mix(vec3(.174,.113,.063),vec3(.262,.211,.142),gritMask);
        silt*=.57+.97*grain+.35*grit;
        silt*=.63+.37*smoothstep(-.021,.189,y+.049*(grain.g-.33));
        silt=mix(silt,vec3(.058,.125,.078),.33*(1.-smoothstep(-.56,.05,y)));
        float edge=1.-smoothstep(1.09,1.41,length(bank)+.115*(a-.32)+.047*(grit.g-.33));
        color=mix(color,silt,edge);
      }
      #endif
      float bevel=(.6+.69*a+.58*b+.67*detail.g);
      vec3 result=day(normalize(n))*color*bevel;
      return aerial(result,p);
    }`;
export function mountains(scene,ground=reliefHeight){
 if(!tiles.soil||!coverPixels())return;
 const positions=[],uv=[],ix=[],N=616,rows=ringRows;
 const cover=makeCover(coverPixels());
 // All 257 rings have identical radial directions. Compute one set of
 // unrounded base coordinates, including the four corner seams.
 const spokes=Array.from({length:N},(_,j)=>{
   const s=-154+2*(j%154);
   const [xx,zz]=[[s,154],[154,-s],[-s,-154],[-154,s]][Math.floor(j/154)];
   return {xx,zz,r:Math.hypot(xx,zz)};
 });
 for(let i=0;i<=rows;i++){
   // Match every 2 m vertex of the village square. Farther out transition to
   // concentric rings to avoid over-sampling diagonal ridges.
   const offset=ringOffset(i);
   for(let j=0;j<N;j++){
    const {xx,zz,r}=spokes[j],gain=1+offset/r;
    const x=xx*gain,z=zz*gain;
    const h=offset<280||x< -130&&x> -440&&z> -65&&z<278||x>112&&x<530&&z> -42&&z<375?ground(x,z):reliefHeight(x,z);
    positions.push(x,x< -244?cutHighland(x,z,gradeMeadow(x,z,h)):h,z);uv.push(...coverUV(x,z));
    if(!i)continue;
    const a=i*N+j,b=i*N+(j+1)%N;
    ix.push(a-N,a,b,b,b-N,a-N);
   }
 }
 const basin=carvePond(positions,uv,ix);
 const surface=geometry(positions,uv,ix);
 surface.userData.pond=basin;
 const m=new T.Mesh(surface,new T.ShaderMaterial({
   defines:{STREAM_CLIFF:1},
   uniforms:{...air,leafy:{value:tiles.grass},soil:{value:tiles.soil},moss:{value:tiles.moss},cover:{value:cover},cliffFace:{value:tiles.rock},
     basinBounds:{value:new T.Vector4(pond.x,pond.z,pond.rx,pond.rz)},basinLevel:{value:pondLevel()}},
   side:T.DoubleSide,vertexShader:vert,
 }));
 skyVariant(scene,m.material,hillLight);
 m.name='真实高程 · 观山村山脊与林地';scene.add(m);
 blendApron(scene,m.material.uniforms);
 distantHomes(scene,ground);
 return surface;
}
function hillLight(material,night){
   material.fragmentShader=`
    varying vec3 p,n;
    varying vec2 uv0;
    ${haze(night)}
    ${regional}
    void main(){gl_FragColor=vec4(hillRadiance(p,n,uv0),1.);
    }`;
}
// Both meshes share the same WGS84 sampling, illumination and extinction
// before the ring boundary. The centre keeps its close PBR textures.
function blendApron(scene,uniforms){
 const m=shared.get('field');
 if(!m)return;
 const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
 const [u,v]=coverUV(0,0),dx=coverUV(1,0),dz=coverUV(0,1);
 let night;
 skyVariant(scene,m,(_,active)=>{night=active});
 m.customProgramCacheKey=()=>key+(night?'-relief-night':'-relief');
 m.onBeforeCompile=function(shader,renderer){
   compile.call(this,shader,renderer);
   const add=haze(night).replace('uHorizon,uLight,uSunColor','uHorizon,uSunColor').replace('uHazeDensity,uSunPower,uWet,uTwilight,uCloud','uHazeDensity,uTwilight');
   Object.assign(shader.uniforms,uniforms,{vSiteOrigin:{value:new T.Vector2(u,v)},vSiteEast:{value:new T.Vector2(dx[0]-u,dx[1]-v)},vSiteNorth:{value:new T.Vector2(dz[0]-u,dz[1]-v)}});
   shader.fragmentShader=shader.fragmentShader.replace('void main()',
    'uniform vec2 vSiteOrigin,vSiteEast,vSiteNorth;\n'+add+'\n'+regional+'\nvoid main()')
    .replace('#include <fog_fragment>',`#include <fog_fragment>
     float blendTerrain=max(smoothstep(88.,148.,abs(vSite.x)),max(smoothstep(136.,152.,vSite.z),smoothstep(48.,130.,-vSite.z)));
     vec2 forestUv=vSiteOrigin+vSite.x*vSiteEast+vSite.z*vSiteNorth;
     vec3 regionalNormal=normSite*sign(normSite.y);
     vec3 farRGB=hillRadiance(vSite,regionalNormal,forestUv);
     gl_FragColor.rgb=mix(gl_FragColor.rgb,farRGB,blendTerrain);
    `);
 };
 m.needsUpdate=true;
}

import {reserveWater} from '../../water/domain/watershed.js';
