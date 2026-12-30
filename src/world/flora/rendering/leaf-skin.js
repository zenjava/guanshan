import {leafRelief,leafWaterGLSL,filterLeafGloss} from './plant-optics.js';
import {plantSurfaceGLSL} from '../domain/plant-response.js';
import {wetnessGLSL} from '../../weather/application/weather.js';
// Local blade coordinates stay attached to the flexing mesh. The source leaf supplies
// its wax colour and surface normal. The midrib, arched veins and marginal weathering
// are laid out in blade space so that they still line up on a narrower, curved leaf.
const common=`
varying vec4 vBotanic;
varying vec3 vPlantSite;
uniform vec3 uLight;
uniform float uSunPower,uWet;
float scatterSeed(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1061,.1137,.0983));
 v+=dot(v,v.zxy+31.8);
 return fract((v.x+v.y)*v.z);
}
float folNoise(vec2 p){
 vec2 i=floor(p),u=fract(p);
 u=u*u*(3.-2.*u);
 return mix(mix(scatterSeed(i),scatterSeed(i+vec2(1.,0)),u.x),
            mix(scatterSeed(i+vec2(0,1)),scatterSeed(i+vec2(1)),u.x),u.y);
}
float filament(float d,float w,float aa){
 aa=max(aa,.001);
 return (1.-smoothstep(w-aa*.46,w+aa*.83,abs(d)))*min(1.,w*1.73/aa);
}
// Differentiate the phase before folding it. Across a period boundary
// fwidth(fract(phase)) can be nearly zero even when a pixel spans many veins.
float forkLines(float phase,float w){
 float aa=fwidth(phase);
 return filament(fract(phase+.5)-.5,w,aa)*(1.-smoothstep(.21,.76,aa));
}
float resolvedNoise(vec2 p){
 vec2 pixel=fwidth(p);
 float amount=1.-smoothstep(.29,1.,max(pixel.x,pixel.y));
 if(amount<.002)return .5;
 return mix(.5,folNoise(p),amount);
}
`;
const bladeColour=`
 vec2 local=vBotanic.xy;
 float kLeaf=vBotanic.a;
 float axial=abs(local.x), height=local.y;
 float radius=max(.05,.52*pow(max(.001,sin(height*3.14159)),.74));
 float sidePt=clamp(axial/radius,0.,1.);
 float veinY=height-axial*(.393+.18*height)-axial*axial*.213;
 float ribs=veinY*(6.7+2.3*kLeaf)+kLeaf*1.92+.23*sign(local.x)+.075*sin(31.*veinY+.3*kLeaf);
 float midrib=filament(local.x,.010*(1.08-height*.78),fwidth(local.x));
 float ribsMask=forkLines(ribs,.029)*(1.-smoothstep(.57,1.,sidePt));
 float pores=resolvedNoise(local*vec2(37.,81.)+kLeaf*79.);
 float wash=resolvedNoise(local*vec2(4.,7.7)+kLeaf*13.51);
 float forks=forkLines(ribs*3.+axial*9.1+.51*wash,.036);
 float joints=forkLines(ribs*2.-axial*12.6+.23*pores,.019);
 float capillary=(forks*.78+joints*.52)*smoothstep(.01,.08,axial)*(1.-.67*sidePt);
 float vein=clamp(midrib+ribsMask*.771+.27*capillary,0.,1.);
 float tissue=clamp(.27+.53*wash+.24*pores+.13*height,0.,1.);
 float molt=smoothstep(.66,.85,wash*.43+pores*.32+.22*sidePt+.16*kLeaf);
 float flecks=smoothstep(.73,.925,pores)*smoothstep(.29,.72,kLeaf)*smoothstep(.4,.88,sidePt+.13*wash);
 vec3 base=diffuseColor.rgb;
 float lum=dot(base,vec3(.23,.68,.09));
 base=mix(base,vec3(lum),.11);
 base*=mix(vec3(.59,.73,.69),vec3(1.45,1.31,1.21),tissue);
 base=mix(base,vec3(1.49,.81,.25)*lum,.76*molt);
 base=mix(base,vec3(.063,.027,.008),.81*flecks);
 base=mix(base,vec3(.58,.65,.24)*(.42+lum),vein*(gl_FrontFacing?.46:.69));
 if(!gl_FrontFacing)base=base*vec3(1.13,1.121,1.52)+vec3(.004,.008,.007);
 // New growth catches a ribbon of waxy light either side of each rib.
 float polish=clamp(.41+.42*tissue+.23*height-.6*molt-.5*flecks-.24*vein,0.,1.);
 diffuseColor.rgb=base*(1.-.115*film);
`;
const transmission=`
 vec3 L=(viewMatrix*vec4(uLight,0.)).xyz;
 float through=pow(max(0.,dot(normalize(vViewPosition),-L)),3.9);
 float foliar=plantTranslucence(normal,L,uSunPower,1.19);
 float rim=pow(1.-abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.)),3.7);
 float back=gl_FrontFacing?1.:1.24;
 float thinness=clamp(.48+.49*tissue+.143*height-.35*vein,.31,1.1);
 float transmit=foliar+(.153+through*1.47+.39*rim)*uSunPower;
 reflectedLight.directDiffuse+=diffuseColor.rgb*back*vec3(1.13,1.,.464)*transmit*thinness;
 reflectedLight.directSpecular*=(.58+.35*polish+.15*film)*mix(.68,1.,float(gl_FrontFacing));
 reflectedLight.indirectDiffuse*=back*1.32;
 reflectedLight.indirectSpecular*=.48+.25*polish+.34*film;
`;
// Keep the skin in fruit space. A single projected image stretches to long
// streaks at its tangent; blend the other two axes only on resolved skin.
const fruitNoise=`
float rindNoise(vec3 p,vec3 weights,float frequency,float seed,float footprint){
 float visible=1.-smoothstep(.3,1.,footprint*frequency);
 if(visible<.002)return .5;
 vec3 q=frequency*p+seed*vec3(101.,163.,53.);
 vec3 value=vec3(folNoise(q.yz),folNoise(q.zx),folNoise(q.xy));
 return .5+visible*dot(value-.5,weights);
}
`;
const skin=`
 vec3 p=vBotanic.xyz;
 float seed=vBotanic.a;
 vec2 fruitUV=vec2(p.x+.57*p.z,p.y-.41*p.z)+seed*151.4;
 float blush=resolvedNoise(fruitUV*1.83);
 vec3 weights=normalize(p*p+vec3(.0001));
 float footprint=max(length(dFdx(p)),length(dFdy(p)));
 float speck=rindNoise(p,weights,73.,seed,footprint);
 float mark=rindNoise(p,weights,29.,seed,footprint);
 float shoulder=smoothstep(.28,.911,p.y);
 float centre=length(p.xz);
 float scar=length(p.xz*vec2(.964,1.08))+.016*(mark-.5)+.012*(speck-.5);
 float stone=smoothstep(.61,.756,-p.y)*(1.-smoothstep(.018,.067,scar));
 float cup=shoulder*(1.-smoothstep(.102,.82,centre));
 float wax=smoothstep(.18,.91,.53*blush+.31*(1.-mark)+.19*speck)*(1.-film);
 float freckles=smoothstep(.792,.959,mark*.33+speck*.67);
 float mature=clamp(.51+.46*blush+.21*seed-.38*shoulder+.12*(speck-.5),.03,1.);
 vec3 fleshy=mix(vec3(.91,.55,.13),vec3(1.12,.42,.06),mature);
 diffuseColor.rgb=mix(diffuseColor.rgb,fleshy,.208+.32*shoulder);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.172,.023),blush*.16);
 diffuseColor.rgb*=vec3(.98,1.01,.81)*(.742+.36*blush+.097*speck+.043*mark);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.156,.047,.012),.65*freckles);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.094,.036,.009),.81*stone);
 diffuseColor.rgb+=vec3(.039,.028,.014)*smoothstep(.751,.99,speck)+wax*vec3(.018,.017,.014);
 diffuseColor.rgb*=1.-.58*cup-.072*film;
`;
const fruitLight=`
 // Let the renderer's light and shadow BRDF drive the moving highlight.
 // The thin wax coating softens it while the flesh warms the terminator.
 vec3 fruitSun=mat3(viewMatrix)*uLight;
 float wrap=smoothstep(-.31,.55,dot(normal,fruitSun));
 reflectedLight.directSpecular*=1.-.18*wax-.34*stone;
 reflectedLight.indirectDiffuse*=1.17;
 reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.176,.081,.029)*uSunPower*wrap;
`;
export function skinShader(shader,isLeaf){
 shader.vertexShader='varying vec4 vBotanic; varying vec3 vPlantSite;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vPlantSite=instanceMatrix[3].xyz;
 vBotanic=vec4(position,fract(dot(instanceMatrix[3].xyz,vec3(14.93,73.19,6.11))));
 `);
 shader.fragmentShader=wetnessGLSL+plantSurfaceGLSL+leafWaterGLSL+common+(isLeaf?'':fruitNoise)+shader.fragmentShader
  .replace('#include <color_fragment>','#include <color_fragment>\nfloat film=plantFilm(surfaceWater(vPlantSite,uWet),.95);\n'+(isLeaf?bladeColour:skin))
  .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   float condensate=leafBeads(${isLeaf?'local*vec2(12.,26.)+kLeaf*179.':'fruitUV*8.6'},film);
   `+(isLeaf?
    'roughnessFactor=plantRoughness(clamp(roughnessFactor+.093-.219*polish+.037*pores+.096*vein+.127*float(!gl_FrontFacing),.275,.88),film,.265);':
    'roughnessFactor=plantRoughness(clamp(.329+.096*mark+.052*speck+.134*wax+.21*stone,.3,.83),film,.257);')+
    'roughnessFactor=mix(roughnessFactor,.141,condensate);')
  .replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+(isLeaf?transmission:fruitLight)+
    '\nfloat lightAtLeaf=cloudTransmission(vPlantSite);reflectedLight.directDiffuse*=lightAtLeaf;reflectedLight.directSpecular*=lightAtLeaf;');
 if(isLeaf)filterLeafGloss(shader);
 leafRelief(shader,isLeaf?
   '(.00031*midrib+.000168*ribsMask+.000066*capillary+.000057*pores)*(gl_FrontFacing?1.:-1.)+.00063*condensate':
   '.000015*speck+.000028*mark-.000029*freckles-.00014*stone+.00058*condensate');
}
