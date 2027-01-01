import * as T from 'three'

const noise=new Uint8Array(256*256)
for(let i=0;i<noise.length;i++)noise[i]=(Math.sin(i*578.31)*43758.5453)%1*255
const tex=new T.DataTexture(noise,256,256,T.RedFormat)
tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true
export function wildSkin(mat,id,size,clock){
 mat.roughness=[8,9].includes(id)?.69:[14,15,17,18,19,20].includes(id)?.385:.51
 mat.customProgramCacheKey=()=>'refined-'+id
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{tm:clock,bodySize:{value:size},grain:{value:tex},beat:{value:[.18,.21,.36,.38,.56,.54,.31,.68,.49,.44,1.54,1.78,2.22,2.2][id]||.3}})
  s.vertexShader='varying float visibilityMask; varying vec3 local; uniform float tm,bodySize,beat; attribute vec2 motion;\n'+s.vertexShader.replace('#include <begin_vertex>',`
  vec3 transformed=position; local=position/bodySize;
  float u=clamp(local.x+.5,0.,1.);
  // Signed motion marks a sinking instance. Fade without sorting the whole school.
  visibilityMask=abs(motion.y);
  float pulse=max(0.,motion.y); float age=tm+motion.x; float p=age*beat*6.28318-6.2*u;
  float amp=pow(u,2.65)*${id===6?'.053':id===8||id===9?'.044':'.085'};
  float w=amp*sin(p)*pulse;
  ${id===15?`float lead=smoothstep(-.21,.08,local.x);transformed.yz*=1.+.045*cos(age*4.)*(1.-lead)*pulse;transformed.y+=bodySize*.014*lead*pulse*sin(2.4*age-9.*u+12.*local.z);transformed.z+=bodySize*.014*lead*pulse*cos(2.2*age-8.*u+10.*local.y);`:id>=19&&id<=22?`transformed.y+=bodySize*pulse*(.032*sin(age*2.8+4.*u)*smoothstep(.12,.49,local.x)+.025*sin(age*3.2+7.*local.z)*(1.-smoothstep(-.95,-.49,local.x))); `:id===14?`transformed.z+=bodySize*.009*pulse*sin(3.*age+local.y*9.)*(1.-smoothstep(-.27,.13,local.y));`:id<=13?`transformed.${[2,4,5,10,11,12,13,15].includes(id)?'z':'y'}+=w*bodySize;
  transformed.x-=bodySize*pulse*.019*pow(u,4.)*pow(abs(cos(p)),2.);`:id===16||id===27?'transformed.y+=pulse*bodySize*.024*sin(p+local.z*8.)*smoothstep(.15,.44,length(local.xz));':''}
  `)
  s.fragmentShader=`varying float visibilityMask; varying vec3 local; uniform float tm; uniform sampler2D grain;
  float n(vec2 q){return texture2D(grain,q/256.).r;}
  float vn(vec3 p){vec3 i=floor(p),t=fract(p);t=t*t*(3.-2.*t);
  vec2 st=i.xy+t.xy+vec2(17.,53.)*i.z+.5;
  return mix(n(st),n(st+vec2(17.,53.)),t.z); }\n`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  if(visibilityMask<1. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>visibilityMask)discard;
  vec2 q=vec2(local.x,local.y+local.z*.71);
  vec2 q2=vec2(local.x+local.z*.08,local.z-local.y*.72);
  float a=(n(q*69.)+n(q2*74.))*.24+(n(q*154.)+n(q2*167.))*.175+n(q*426.)*.17;
  float b=n(q*924.);
  ${[0,1].includes(id)?`
   float blotch=smoothstep(.54,.675,a);
   diffuseColor.rgb*=.8+.36*a+.18*(b-.5)+.26*(n(q*24.)+n(q2*26.)-1.);
   diffuseColor.rgb=mix(diffuseColor.rgb,${id===9?'vec3(.028,.035,.04)':'vec3(.54,.65,.69)'},blotch*${id===0?'.27':id===9?'.82':'.092'}*smoothstep(.01,.08,diffuseColor.b));
  `:''}
  vec3 P=local;
  float pigment=vn(P*31.)*.45+vn(P*73.)*.29+vn(P*165.)*.17+vn(P*357.)*.09;
  float stipple=vn(P*337.+8.);
  float pores=vn(P*773.);
  float bodyMask=smoothstep(.007,.046,dot(diffuseColor.rgb,vec3(.6,.32,.08)));
  vec3 albedo=diffuseColor.rgb;
  ${id===2?`
    vec3 cells=P*vec3(49.,55.,56.);
    float wav=.18*vn(P*19.)+.083*sin(52.*P.z);
    vec2 grid=vec2(cells.x+wav,cells.z*.94+cells.y*.47);
    if(abs(P.z)>.035&&abs(P.z)<.091&&P.y<.081)grid.y=cells.y-cells.z*.12;
    vec2 jitter=vec2(n(floor(grid)+.5),n(floor(grid)+24.5));
    float radius=length(fract(grid)-.5-.38*(jitter-.5));
    float marks=1.-smoothstep(.077,.155+.07*jitter.x,radius);
    float line=pow(abs(cos(3.14159*(grid.x*.27+.15*P.y))),38.);
    float under=smoothstep(.014,.067,albedo.g)*(1.-smoothstep(.18,.39,albedo.r));
    albedo+=under*vec3(.65,.65,.51)*(.69*marks+.123*line);
  `:''}
  ${[2,4,5].includes(id)?`
    albedo*=.74+.27*stipple+.26*pigment;
  `:''}
  ${id===6?`
   vec3 grey=mix(vec3(.092,.091,.073),vec3(.284,.242,.181),smoothstep(.22,.81,pigment));
   albedo=mix(albedo,grey,.44);
   float algae=smoothstep(.5,.67,pigment)*smoothstep(-.025,.053,P.y);
   albedo=mix(albedo,vec3(.067,.093,.034),algae*.74);
   float cut=abs(vn(P*14.+vec3(9.,0.,1.))-.49);
   albedo+=.121*(1.-smoothstep(.001,.018,cut))*smoothstep(.54,.64,pigment);
  `:''}
  ${[8,9].includes(id)?`
   float fur=vn(vec3(P.x*96.,P.y*886.,P.z*890.)+vn(P*41.)*8.);
   float patchValue=vn(P*37.)*.51+vn(P*86.)*.26+vn(P*170.)*.16+.07*fur;
   albedo*=.63+.46*fur+.33*stipple+.41*(pigment-.5);
   ${id===9?`
    albedo=mix(albedo,vec3(.029,.026,.021),.86*smoothstep(.588,.663,patchValue));
    albedo+=.137*(1.-smoothstep(.26,.365,patchValue));
   `:`
    albedo*=.89+vn(P*9.)*.5;
    albedo+=vec3(.16,.10,.046)*smoothstep(.43,.79,pigment)*smoothstep(.09,.2,P.y);
   `}
  `:''}
  ${id===7||id===0?`
    float mark=abs(vn(P*54.+.75*vn(P*137.))-.51);
    albedo*=.86+.22*pigment+.11*(pores-.4);
    albedo+=smoothstep(.59,.77,pigment)*vec3(.074,.076,.076);
    albedo+=.128*(1.-smoothstep(.004,.052,mark))*smoothstep(.6,.79,pigment);
  `:''}
  ${id>=14&&id<=22?`
   vec3 coffee=vec3(.17,.038,.012);
   float speckle=smoothstep(.6,.78,stipple);
   float freckle=smoothstep(.56,.68,pigment+.18*(pores-.5));
   float tip=smoothstep(.565,.69,vn(P*95.)*.48+stipple*.25+pigment*.27);
   albedo*=.36+1.06*pigment+.34*(pores-.34)+.34*(vn(P*8.)-.5);
   ${id===14?`
    albedo=mix(albedo,vec3(.82,.63,.33),.7*tip);
    albedo*=1.-.47*smoothstep(.55,.78,stipple);
    albedo=mix(albedo,coffee,.51*freckle);
   `:id===15||id===16?`
    float dots=smoothstep(.52,.78,pores+(.13-stipple*.34));
    albedo=mix(albedo,vec3(.26,.033,.019),dots*.81);
    albedo=mix(albedo,vec3(.75,.49,.39),tip*.41);
    albedo*=vec3(1.14,.91,.82);
   `:id===20?`
    float vein=1.-smoothstep(.001,.058,abs(vn(P*18.+pigment*1.8)-.47));
    float band=sin(P.x*73.+3.5*P.y+2.3*pigment);
    albedo=mix(albedo,vec3(.31,.32,.255),.32);
    albedo*=1.-.35*smoothstep(.68,.89,band);
    albedo+=.138*vein+.15*tip;
    albedo=mix(albedo,coffee,speckle*.52);
   `:`
    albedo*=.75+.47*vn(P*19.);
    albedo=mix(albedo,vec3(.095,.022,.008),.58*freckle);
    albedo=mix(albedo,vec3(.89,.682,.387),.48*tip);
    albedo*=1.-.52*speckle;
    ${id===19?`
      float spot=vn(P*vec3(48.,54.,43.))*.74+pigment*.26;
      albedo=mix(albedo,vec3(.028,.055,.063),smoothstep(.58,.69,spot)*.86);
      albedo=mix(albedo,vec3(.94,.73,.54),smoothstep(.71,.75,spot));
    `:id===17?'albedo*=vec3(1.13,.62,.46);':'albedo*=vec3(.78,.87,.83);'}
   `}
  `:''}
  diffuseColor.rgb=mix(diffuseColor.rgb,albedo,bodyMask);
  vec2 rayUV=vec2(P.x+.37*P.y,P.z+.57*P.y);
  float caust=abs(vn(vec3(rayUV*10.,tm*.097))-.5);
  float ray=1.-smoothstep(.002,.077,caust);
  diffuseColor.rgb*=.88+.19*vn(P*21.+vec3(tm*.12,0.,0.))+.31*ray*ray*smoothstep(-.02,.056,P.y);

  `)
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  float bump=(pores*.66+stipple*.3+pigment*.4)*bodyMask;
  vec3 gg=vec3(dFdx(bump),dFdy(bump),0.);
  normal=normalize(normal-${id===7?'.063':id>=14?'.31':'.154'}*gg);
  `)
 }
}
