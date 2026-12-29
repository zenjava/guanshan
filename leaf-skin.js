import {leafRelief} from './plant-optics.js';
// Local blade coordinates stay attached to the flexing mesh. The source leaf supplies
// its wax colour and surface normal. The midrib, arched veins and marginal weathering
// are laid out in blade space so that they still line up on a narrower, curved leaf.
const common=`
varying vec4 vBotanic;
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
float filament(float d,float w){
 float aa=clamp(fwidth(d),.001,.23);
 return (1.-smoothstep(w-aa*.46,w+aa*.83,abs(d)))*min(1.,w*1.73/aa);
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
 float midrib=filament(local.x,.010*(1.08-height*.78));
 float ribsMask=filament(fract(ribs+.5)-.5,.029)*(1.-smoothstep(.47,1.,sidePt));
 float capillary=filament(fract(height*28.+.19*sin(34.*axial)-.26*ribs+.5)-.5,.046);
 float vein=clamp(midrib+ribsMask*.771+.19*capillary*(1.-sidePt*.68),0.,1.);
 float pores=folNoise(local*vec2(37.,81.)+kLeaf*79.);
 float wash=folNoise(local*vec2(4.,7.7)+kLeaf*13.51);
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
 diffuseColor.rgb=base;
`;
const transmission=`
 vec3 L=(viewMatrix*vec4(uLight,0.)).xyz;
 float through=pow(max(0.,dot(normalize(vViewPosition),-L)),3.9);
 float foliar=max(0.,dot(-normal,L));
 float rim=pow(1.-abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.)),3.7);
 float back=gl_FrontFacing?1.:1.24;
 float thinness=clamp(.48+.49*tissue+.143*height-.35*vein,.31,1.1);
 float transmit=.153+foliar*1.12+through*1.47+.39*rim;
 reflectedLight.directDiffuse+=diffuseColor.rgb*back*vec3(1.13,1.,.464)*transmit*thinness*uSunPower;
 reflectedLight.directSpecular*=.5+.61*uWet;
 reflectedLight.indirectDiffuse*=back*1.32;
 reflectedLight.indirectSpecular*=.59+.42*uWet;
`;
const skin=`
 vec3 p=vBotanic.xyz;
 float seed=vBotanic.a;
 vec2 fruitUV=vec2(p.x+.57*p.z,p.y-.41*p.z)+seed*151.4;
 float blush=folNoise(fruitUV*1.83);
 float speck=folNoise(fruitUV*61.);
 float mark=folNoise(fruitUV*24.);
 float shoulder=smoothstep(.28,.911,p.y);
 float stone=smoothstep(.408,.71,-p.y)*(1.-smoothstep(.084,.36,length(p.xz)));
 float mature=clamp(.51+.46*blush+.21*seed-.38*shoulder+.12*(speck-.5),.03,1.);
 vec3 fleshy=mix(vec3(.91,.55,.13),vec3(1.12,.42,.06),mature);
 diffuseColor.rgb=mix(diffuseColor.rgb,fleshy,.17+.29*shoulder);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.14,.018),blush*.158);
 diffuseColor.rgb*=vec3(1.03,.97,.73)*(.74+.39*blush+.21*speck);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.043,.012,.004),.84*max(stone,smoothstep(.76,.92,mark*.57+speck*.43)));
 diffuseColor.rgb+=vec3(.091,.044,.024)*smoothstep(.716,.98,speck);
`;
export function skinShader(shader,isLeaf){
 shader.vertexShader='varying vec4 vBotanic;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vBotanic=vec4(position,fract(dot(instanceMatrix[3].xyz,vec3(14.93,73.19,6.11))));
 `);
 shader.fragmentShader=common+shader.fragmentShader
  .replace('#include <color_fragment>','#include <color_fragment>\n'+(isLeaf?bladeColour:skin))
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+(isLeaf?
    'roughnessFactor=clamp(roughnessFactor+.1-.12*tissue+.108*vein+.123*float(!gl_FrontFacing)-.224*uWet,.235,.88);':
    'roughnessFactor=clamp(.39+.142*mark+.121*speck-.22*uWet,.16,.74);'))
  .replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+(isLeaf?transmission:
    'reflectedLight.indirectDiffuse*=1.19;reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.14,.042,.015)*uSunPower;'));
 if(isLeaf)leafRelief(shader,'(.00031*midrib+.000168*ribsMask+.000059*capillary+.000057*pores)*(gl_FrontFacing?1.:-1.)');
}
