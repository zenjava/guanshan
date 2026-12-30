// Measured albedo, OpenGL normal and packed ambient-occlusion/roughness maps.
// Textures are decoded locally even when index.html is opened via file://.
import * as T from 'three';
import {air, gustGLSL, wetnessGLSL} from '../weather/application/weather.js';
import {decodeSky} from './sky-pack.js';
import {prepareFanzai} from '../village/rendering/fanzai-pack.js';
import {leafCoverage,leafRelief} from '../flora/rendering/plant-optics.js';

export const tiles = {}, shared=new Map(), color=T.Color;
const codec={
// map, linear tint, roughness, normal strength
 fanBond:['brick',[2.23,2.17,3.67],.94,.72],
 fanPillar:['granite',[2.12,2.81,4.18],.96,.49],
 fanClay:['stain',[2.27,2.51,3.22],.97,.41],
 fanTile:['stain',[1.42,1.64,2.12],.93,.4],
 brick:['brick',[2.48,2.35,4.05],.95,.7],
 smoked:['brick',[2.62,2.76,4.35],.96,.49],
 grain:['granite',[3.5,4.6,6.35],.97,.36],
 pillar:['granite',[2.85,3.82,5.54],.93,.39],
 arch:['stain',[2.54,2.71,3.28],.98,.38],
 timber:['wood',[2.83,2.92,2.95],.97,.54],
 step:['step',[1.35,1.5,1.81],.92,.58],
 plaster:['stain',[2.5,2.62,2.8],.98,.56],
 rock:['rock',[1.28,1.52,1.96],.98,1.0],
 stone:['stone',[1.18,1.23,1.36],.94,.82],
 cobble:['cobble',[1.2,1.3,1.55],.97,.94],
 pave:['pavers',[2.04,2.38,2.73],.9,.4],
 slab:['granite',[2.94,3.77,5.28],.94,.47],
 road:['stain',[1.9,2.08,2.14],.93,.4],
 slateTile:['slate',[1.09,1.09,1.11],.95,.81],
 field:['soil',[.74,1.03,.84],.93,0],
 grass:['grass',[.38,1.12,.37],.98,0],
 bark:['bark',[.91,1.06,1.53],.95,.78],
 moss:['moss',[1.14,1.45,1.09],.98,0]
};
import {sculpture} from '../atlas/rendering/statues/art-data.js';
import {readMaterials,compressed,loadSculpture} from './scene-resources.js';
export {unpack} from './scene-resources.js';
export async function loadMaps(scene,mats,onRelief){
 const el=document.getElementById('materials');
 const data=JSON.parse(el.textContent);el.remove();
 tiles.alpine=data.snow?{packs:data.snow}:{mesh:data.alpine,field:data['alpine-sun-n']};
 delete data.alpine;delete data['alpine-sun-n'];
 performance.mark('guanshan:manifest');
 // The sky and reflection probe share their source, including the UV
 // clone in createSky. Geometry can be built while the HDR packet arrives.
 const panorama=new T.DataTexture(null,0,0,T.RGBAFormat,T.HalfFloatType);
 panorama.colorSpace=T.LinearSRGBColorSpace;
 panorama.flipY=true;
 panorama.mapping=T.EquirectangularReflectionMapping;
 panorama.minFilter=panorama.magFilter=T.LinearFilter;
 scene.background=panorama;
 scene.backgroundIntensity=1.67;
 scene.backgroundRotation.y=-1.55;
 scene.environment=panorama;
 scene.environmentIntensity=.365;
 scene.environmentRotation.y=-1.55;
 const artwork=data.art?loadSculpture(data.art).then(assets=>Object.assign(sculpture,assets)):null;
 artwork?.catch(()=>{});
 const loading=await readMaterials(data,async(id,bits)=>{
   if(id==='sky'){
     const hdr=decodeSky(
       bits.byteOffset||bits.length!==bits.buffer.byteLength?bits.slice().buffer:bits.buffer);
     panorama.image={data:hdr.data,width:hdr.width,height:hdr.height};
     panorama.needsUpdate=true;
     performance.mark('guanshan:hdr');
     return;
   }
   if(compressed.has(id)){
     tiles[id]=bits;
     if(id==='relief'&&onRelief)await onRelief(tiles[id]);
     if(id==='fanzai'){prepareFanzai(tiles[id]);performance.mark('guanshan:building')}
     return;
   }
   tiles[id].image=bits;
   tiles[id].needsUpdate=true;
 },el.stream,id=>{
   const tex=new T.Texture();
   tex.name=id;
   tex.colorSpace= /-n$|-alpha$|-arm$/.test(id)?T.NoColorSpace:T.SRGBColorSpace;
   tex.anisotropy=4;
   tex.wrapS=tex.wrapT=T.RepeatWrapping;
   tiles[id]=tex;
 });
 if(tiles.lightField){
   const field=new T.Data3DTexture(new Uint8Array(tiles.lightField),130,50,112);
   field.format=T.RGBAFormat;field.type=T.UnsignedByteType;field.minFilter=field.magFilter=T.LinearFilter;
   field.unpackAlignment=1;field.needsUpdate=true;tiles.lightField=field;
 }
 for(const [k,[name]] of Object.entries(codec))mats[k]=tiles[name]
 return artwork?{complete:Promise.all([loading.complete,artwork])}:loading;
}
const common=`
${wetnessGLSL}
varying vec3 vSite;
uniform float uWet,uCloud,uSunPower;
uniform vec3 uLight;
uniform highp sampler3D uProbes;
uniform sampler2D uDirt;
uniform sampler2D uLichen;
float hash(vec2 p){vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float vn(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
`;
const weather=`
vec3 site=vSite;
vec2 wall=vec2(site.x+.839*site.z,site.y-.043*site.z);
vec2 detailUV=site.xz*vec2(.29,.27)+site.y*vec2(.178,.317);
vec3 surface=texture2D(uDirt,detailUV).rgb;
vec3 mottles=texture2D(uLichen,detailUV*1.39+vec2(.32,.15)).rgb;
float variation=vn(wall*.74+site.z*.184);
float erosion=clamp(.52 + (surface.g-.22)*2.38+(mottles.g-.146)*2.05,0.,1.);
float fiber=vn(3.18*wall)+.55*vn(13.71*wall)+.24*vn(76.71*wall);
float edge=abs(max(abs(site.x),abs(site.z))-8.51);
float course=mod(site.y-.72,3.74);
float damp=1.-smoothstep(.015,.31+.12*variation,course);
float under=1.-smoothstep(.09,.45,3.74-course);
float outer=1.-smoothstep(.4,.88,edge);
float runoff=vn(vec2(wall.x*9.4,site.y*.68))*.7+vn(vec2(wall.x*34.,site.y*1.5))*.3;
float stain=clamp(.28+.83*fiber-.76*erosion,0.,1.);
float farSite=smoothstep(17.,35.,length(site.xz));
float exposed=smoothstep(7.55,8.97,max(abs(site.x),abs(site.z)));
float wetness=surfaceWater(site,uWet)*(.56+.44*erosion);
diffuseColor.rgb*=.75+.28*erosion+.15*variation;
`;
const grime={
 fanBond:`
 // Dark fired flecks and lime remain on sheltered areas of the lower arcade.
 float lower=1.-smoothstep(4.18,4.48,site.y);
 float bloom=smoothstep(.57,1.03,erosion*.76+variation*.31+runoff*.18-.13*fiber);
 float apron=outer*(.21+.79*lower);
 float streak=smoothstep(.57,.87,runoff*.58+fiber*.39+variation*.18);
 float chalk=clamp(.039+.13*bloom+apron*(.43*bloom+.21*streak),0.,.73);
 vec3 fired=diffuseColor.rgb*(.886+.18*variation);
 fired=mix(fired,vec3(.535,.465,.39),chalk);
 float soot=apron*(.61*under*runoff+.35*damp*stain+.43*streak*stain);
 diffuseColor.rgb=fired*mix(vec3(1.),vec3(.215,.236,.198),clamp(soot,0.,1.));
 `,
 fanClay:`
 float wash=1.-smoothstep(4.1,4.47,site.y);
 float residue=smoothstep(.65,1.07,erosion*.69+.44*variation+.36*runoff-.12*fiber);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.523,.459,.38),(.21+.385*wash)*residue);
 diffuseColor.rgb*=1.-wash*.36*stain*smoothstep(.55,.94,runoff);
 `,
 fanPillar:`
 // Staining on the front granite follows porous bands below the drip,
 // flowing down the edges of each shaft with a different length and density.
 float h=clamp((site.y-.72)/1.76,0.,1.);
 float u=vMapUv.x;
 float tag=hash(floor(site.xz*1.15+.53));
 float d=abs(u-.5)*2.;
 float lateral=u+.037*vn(12.*wall)+.07*vn(3.39*wall);
 float drip=.52*vn(vec2(7.6*lateral+tag*15.,site.y*.62))+
        .29*vn(vec2(18.4*lateral,site.y*1.24))+.19*vn(vec2(51.*lateral,site.y*2.1));
 float depth=(.19+.51*tag)*(.58*drip+.42*(.24+stain))+.22*d*d*runoff;
 float streak=.35*smoothstep(.51,.75,drip)*smoothstep(.075,.48,h);
 float dirt=smoothstep(.90,1.14,h+depth+.08*runoff+streak);
 vec3 granite=diffuseColor.rgb*(.96+.13*variation+.087*erosion)*vec3(.96,1.,1.13);
 granite*=mix(vec3(1.),vec3(.125,.17,.21),min(.97,dirt*(.58+.48*stain+.20*runoff)));
 granite*=mix(vec3(1.),vec3(.62,.445,.316),(1.-smoothstep(.0,.38,h))*(.29+.71*stain));
 diffuseColor.rgb=granite;
 `,
 fanTile:`
 // Fired clay, repaired rows and small islands of lichen, without a second
 // shingle pattern crossing the geometric tiles.
 float smoke=.47+.26*variation+.21*runoff+.17*fiber;
 float lichen=smoothstep(.69,.99,erosion-.16*fiber+.24*variation-.06*runoff);
 vec3 clay=diffuseColor.rgb*smoke;
 // Fine lap lines run across the water flow. Subpixel marks fade away.
 float row=vMapUv.y*27.17+.028*fiber+.039*erosion;
 float antialias=fwidth(row);
 float lap=1.-smoothstep(.004,.052+antialias*.63,abs(fract(row)-.5));
 clay*=1.075-.245*lap*(1.-smoothstep(.095,.59,antialias));
 float gray=dot(clay,vec3(.25,.64,.11));
 clay=mix(clay,vec3(gray)*vec3(.97,1.,1.032),.51);
 diffuseColor.rgb=mix(clay,vec3(.251,.234,.181),lichen*.43);
 `,
 brick:`
 // Lime traces, water damage and bloom follow the masonry courses.
 vec3 c=diffuseColor.rgb;
 float faded=clamp(.03+(1.-smoothstep(.55,.9,fiber+.32*variation))*.39+.045*erosion,0.,.53);
 float wash=outer*(.18+.57*(1.-step(4.35,site.y)));
 float crust=smoothstep(.81,1.19,erosion+.3*variation-.26*fiber+.12*runoff);
 c=mix(c, vec3(.62,.565,.48), wash*crust*.65+faded*.37);
 float seam=pow(under,.7)*runoff*stain;
 c*=1.-wash*(.5*seam+.27*damp);
 diffuseColor.rgb=mix(c,c*vec3(.38,.49,.27),smoothstep(.67,.95,seam+stain*.2)*wash);
 `,
 smoked:`
 vec2 at=vec2(site.x+site.z,site.y)*vec2(3.97,12.78);
 vec2 grid=vec2(at.x+.5*mod(floor(at.y),2.),at.y);
 vec2 brick=fract(grid);float seed=hash(floor(grid));
 float seam = smoothstep(.018,.046,min(min(brick.x,1.-brick.x)*2.3,min(brick.y,1.-brick.y)));
 float slant=mod(floor(at.y),2.)>.5?-1.:1.;
 float line=abs(fract(at.x*1.46+slant*(brick.y*.41)+.037*fiber)-.45);
 float fire=1.-smoothstep(.09,.246+.042*stain,line);
 vec3 redclay=mix(vec3(.345,.099,.047),vec3(.167,.048,.021),seed);
 redclay*=.78+erosion*.44;
 redclay=mix(redclay,vec3(.055,.038,.026),fire*(.55+.27*variation));
 diffuseColor.rgb=mix(vec3(.45,.35,.26),redclay,seam)*(.64+.35*surface.g+.33*erosion);
 `,
 pillar:`
 float h=clamp((site.y-.72)/1.82,0.,1.);
 float index=floor(site.x*.72+site.z*1.64);float intensity=hash(vec2(index,5.1));
 float j=site.x+site.z;
 float x=j+.019*vn(wall*11.)+.025*vn(wall*4.32);
 float washed=vn(vec2(10.5*x,site.y*1.15))*.51+vn(vec2(24.*x,site.y*.65))*.21+vn(vec2(93.*x,site.y*1.76))*.12+vn(vec2(3.4*x,.3*site.y))*.16;
 float patina=smoothstep(.01,.32,h-1.04+washed*(.51+intensity*.57)+.16*(.42-erosion));
 float foot=smoothstep(.7,1.03,1.-h+.29*stain-.11);
 vec3 rock=diffuseColor.rgb;
 rock=mix(rock,rock*vec3(.56,.41,.257),foot*.68);
 rock*=mix(vec3(1.),vec3(.064,.087,.097),clamp(patina*(.51+.54*intensity+.06*erosion)+.37*smoothstep(.82,1.,h),0.,1.));
 rock=mix(rock,rock*.22,smoothstep(.67,.97,stain*foot)*step(.05,site.x-6.));
 diffuseColor.rgb=rock;
 `,
 slateTile:`
 float lichen=smoothstep(.72,1.,erosion-.09*fiber+variation*.11);
 diffuseColor.rgb*=mix(vec3(.48,.49,.495),vec3(.82,.83,.81),erosion);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.16,.117),lichen*.16);
 `,
 rock:`
 diffuseColor.rgb*=.76+erosion*.51;
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.27,.5,.15),smoothstep(.6,1.2,stain+variation*.31)*.78);
 `,
 grass:`
 diffuseColor.rgb*=.62+erosion*.26+.6*vn(site.xz*.38);
 `,
 field:`
 float groundWash=vn(site.xz*.09+4.791);
 float grassClump=vn(site.xz*.42+2.41)*.41+.29*vn(site.xz*1.75)+.39*groundWash;
 float soilMix=smoothstep(.32,.78,grassClump);
 diffuseColor.rgb*=.39+.49*vn(site.xz*.16)+.23*vn(site.xz*.7)+.34*erosion;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.106,.038)*(.37+.65*erosion+.6*variation),soilMix*.64);
 diffuseColor.rgb*=mix(vec3(.52,.78,.64),vec3(1.15,.925,1.04),groundWash);
 `,
 slab:`
 vec2 u=fract(vMapUv);
 vec2 dist=min(u,1.-u);
 float lines=min(dist.x*1.56,dist.y);
 float joint=smoothstep(.002,.007,lines);
 float ink=hash(floor(vMapUv));
 diffuseColor.rgb*=mix(.26,1.,joint)*(.8+.23*ink)*(.91+.13*erosion);
 diffuseColor.rgb*=1.-.28*(1.-smoothstep(.05,.32,abs(edge-.31)))*stain;
 `,
 step:`diffuseColor.rgb*=mix(vec3(.91,.93,.97),vec3(.36,.5,.23),smoothstep(.64,1.12,stain+variation*.22));`,
 grain:`diffuseColor.rgb*=1.-.38*pow(stain,3.)*outer; `,
 arch:`diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.49,.41),smoothstep(.73,1.,erosion)*.38); `,
};
// The identical deformation is injected into the beauty pass and the shadow pass.
export function swaying(shader,kind){
 const branch=kind==='leaf', grass=kind==='weed', ivy=kind==='ivy';
 Object.assign(shader.uniforms,air);
 const scale=branch?'.079':grass?'.0032':ivy?'.016':'.004';
 const flutter=branch?'.036':grass?'.069':ivy?'.03':'.01';
 shader.vertexShader=gustGLSL+'\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\ntransformed += flutter(position,'+scale+', '+flutter+'*uv.y);');
}
const depths=new Map();
export function attachShadow(mesh,kind){
 if(!['leaf','weed','ivy'].includes(kind))return;
 if(!depths.has(kind)){
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide,map:mesh.material.map,alphaMap:mesh.material.alphaMap,alphaTest:.36});
  depth.onBeforeCompile=shader=>swaying(shader,kind);
  depth.customProgramCacheKey=()=>kind+'Shadow';
  depths.set(kind,depth);
 }
 mesh.customDepthMaterial=depths.get(kind);
}
export function surface(mat,mats){
 if(shared.has(mat))return shared.get(mat);
 let material;
 const cfg=codec[mat], foliage=mat==='leaf'||mat==='ivy'||mat==='weed';
 if(!cfg) {
  const alpha=mat==='leaf'?tiles['canopy-leaves-alpha']:mat==='ivy'?tiles['sapling-leaves-alpha']:null;
  material=new T.MeshLambertMaterial({vertexColors:true,map:mats[mat]||null,side:T.DoubleSide,alphaMap:alpha||null,alphaTest:alpha?.345:0,alphaToCoverage:!!alpha,
    color:mat==='leaf'?new T.Color(6.21,4.38,5.97):mat==='ivy'?new T.Color(1.19,2.054,1.18):new T.Color(1,1,1)});
 } else {
  const [id,rgb,base,normal]=cfg;
  const arm=tiles[id+'-arm'];
  material=new T.MeshStandardMaterial({
    vertexColors:true,map:mats[mat]||null,
    color:new color(...rgb),
    roughnessMap:arm||null,roughness:base,
    normalMap:normal?(tiles[id+'-n']||null):null,normalScale:new T.Vector2(normal,normal),
    side:T.DoubleSide
  });
 }
 material.name=mat||'trim';
 material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,air);
   shader.uniforms.uProbes={value:tiles.lightField};
   shader.uniforms.uDirt={value:tiles.stain};
   shader.uniforms.uLichen={value:tiles.moss};
   shader.vertexShader='varying vec3 vSite;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSite=position;');
   if(foliage)swaying(shader,mat);
   shader.fragmentShader=common+shader.fragmentShader
    .replace('#include <color_fragment>','#include <color_fragment>\n'+(cfg?weather+(grime[mat]||'')+'\ndiffuseColor.rgb*=1.-wetness*.37;':''))
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n'+ (cfg?'roughnessFactor=mix(roughnessFactor,.239,wetness*.83); roughnessFactor=mix(roughnessFactor,.116,waterFilm(vSite)*.73);':''))
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
       // Sample toward the open side of the surface. Two offsets reduce leakage at the
       // edge of a column while retaining the soft falloff on the underside of a vault.
       vec3 normSite=inverseTransformDirection(normal,viewMatrix);
       vec3 uvw=(vSite+vec3(17.5,.5,14.))/vec3(32.5,12.5,28.);
       vec3 distBox=min(uvw,1.-uvw)*vec3(32.5,12.5,28.);
       float fieldWeight=smoothstep(.02,1.1,min(min(distBox.x,distBox.y+.35),distBox.z));
       vec3 bounce=vec3(1.);
       if(fieldWeight>.005){
        vec3 offset=normSite/vec3(32.5,12.5,28.);
        vec4 lightNear=texture(uProbes,uvw+offset*.161);
        vec4 lightFar=texture(uProbes,uvw+offset*.387);
        vec4 field=mix(lightNear,lightFar,.316);
        vec3 E=field.rgb*field.rgb;
        float red=dot(E,vec3(.29,.58,.13));
        vec3 chroma=E/max(.045,red);
        float alight=clamp(2.48*red+.34*field.a+.046,.052,1.11);
        float occluded=mix(alight,.92*alight+.41*field.a,(1.-uSunPower)*.72);
        vec3 sourced=occluded*mix(vec3(1.),min(vec3(1.36),chroma),.59+.22*uSunPower);
        bounce=mix(vec3(1.),sourced,fieldWeight);
       }
       float sunShadow=cloudTransmission(vSite);
       reflectedLight.directDiffuse*=sunShadow;
       reflectedLight.directSpecular*=sunShadow;
       reflectedLight.indirectDiffuse*=bounce;
       ${/^(fanBond|fanClay|fanPillar|fanTile)$/.test(mat)?'reflectedLight.indirectDiffuse*=mix(1.,1.57,fieldWeight*exposed*uSunPower);':''}
       reflectedLight.indirectSpecular*=bounce;
       ${foliage?'reflectedLight.directDiffuse*=.89;reflectedLight.indirectDiffuse*=1.14;reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.31,.32,.18)*uSunPower;':''}
    `);
   if(foliage){
     leafCoverage(shader,mat==='weed');
     leafRelief(shader,'.00031*dot(diffuseColor.rgb,vec3(.26,.62,.12))');
   }
 };
 // Share only identical shader source. Three also keys native defines
 // (including maps, instancing and shadows) and binds uniforms per draw.
 const program=foliage||grime[mat]||/^(fanBond|fanClay|fanPillar|fanTile)$/.test(mat)
    ? mat : cfg?'site-standard':'site-lambert';
 material.customProgramCacheKey=()=>program;
 shared.set(mat,material);
 return material
}
