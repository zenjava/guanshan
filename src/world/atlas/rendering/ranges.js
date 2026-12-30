import * as T from 'three';
import {ridge} from '../application/sites.js';
import {alpineSurface} from './ski-summit.js';
import {mountSample,sampleLand as sampleRanges} from './range-mesh.js';
export {snowSurvey,noise} from './range-mesh.js';
export const sampleLand=step=>sampleRanges(step,reliefHeight);
const {max,abs}=Math;
import {reliefHeight} from '../../terrain/application/relief.js';
import {air} from '../../weather/application/weather.js';
import {tiles} from '../../graphics/surfaces.js';

let material;
export function hillside(){
  return material??=new T.ShaderMaterial({
    uniforms:{...air,granite:{value:tiles.rock},stoneN:{value:tiles['rock-n']},forest:{value:tiles.moss},grass:{value:tiles.grass}},
    side:T.DoubleSide,
    vertexShader:`
      attribute vec3 biome;
      varying vec3 p,n,habitat;
      varying float h;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        p=world.xyz;n=mat3(modelMatrix)*normal;habitat=biome;h=position.y;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec3 p,n,habitat;
      varying float h;
      uniform sampler2D granite,stoneN,forest,grass;
      uniform vec3 uHorizon,uLight,uSunColor;
      uniform float uNight,uCloud,uFlash,uTwilight,uSunPower,uHazeDensity;
      void main(){
        vec3 N=normalize(n);
        float upward=clamp(N.y,0.,1.);
        float d=distance(p,cameraPosition);
        vec2 plane=p.xz+vec2(-.29,.34)*h;
        vec2 q=p.zy+vec2(.34,-.11)*p.x;
        vec2 s=p.xy+vec2(-.23,.17)*p.z;
        float turn=smoothstep(.09,.87,abs(N.x));
        vec3 layer=mix(texture2D(granite,s*.047).rgb,texture2D(granite,q*.047).rgb,turn);
        vec3 base=texture2D(granite,plane*.0143).rgb;
        vec3 closeDetail=texture2D(granite,plane*.327).rgb;
        vec3 rough=mix(texture2D(stoneN,s*.13).xyz,texture2D(stoneN,q*.13).xyz,turn)*2.-1.;
        float tree=texture2D(forest,plane*.0071).g;
        float tuft=texture2D(grass,plane*.043).g;
        float fracture=clamp(dot(layer,vec3(.85))*.47+base.r*.57+closeDetail.g*.135,.0,1.);
        float facet=upward+.094*rough.y+.19*(base.r-.35);
        float slope=1.-smoothstep(.37,.81,facet);
        float grit=smoothstep(.09,.33,layer.g);
        vec3 stone=(layer*.74+base*.43)*vec3(.81,.87,.89)*(closeDetail.r+.78)+vec3(.028,.033,.031)*grit;
        vec3 meadow=mix(vec3(.016,.042,.018),vec3(.121,.176,.052),clamp(tree*1.35+tuft*.63,.05,1.));
        vec3 dry=mix(meadow,stone,slope);
        float wind=texture2D(forest,mat2(.23,-.76,.99,.34)*plane*vec2(.012,.019)).r;
        float rime=clamp(habitat.x-.48*(1.-upward)+.66*(wind-.2)+.27*(fracture-.26),.0,1.);
        float coat=smoothstep(.18,.61,rime)*smoothstep(.24,.78,facet+.24*rime);
        coat=mix(coat,1.,habitat.y);
        vec3 snow=mix(vec3(.36,.549,.712),vec3(.87,.946,1.),.54+.32*fracture+.14*wind);
        snow=mix(snow,vec3(.689,.833,.938),habitat.z*.89);
        float flank=smoothstep(.04,.25,habitat.x);
        vec3 result=mix(mix(dry,stone,flank),snow,coat);
        N=normalize(N+vec3(rough.x,0.,rough.y)*mix(.23,.046,coat)*(1.-smoothstep(22.,255.,d)));
        float sunshine=max(0.,dot(N,uLight));
        vec3 light=vec3(.29,.369,.48)*(.75+.25*upward)*(1.-.53*uTwilight)
          +uSunColor*sunshine*1.35*uSunPower*(1.-uCloud*.52);
        result*=mix(light,vec3(.041,.082,.138)*(.52+.42*upward),uNight);
        result+=vec3(.63,.76,.92)*uFlash*.52;
        float density=p.y< -5500.?.000015:uHazeDensity*mix(.81,.29,smoothstep(38.,761.,cameraPosition.y));
        float haze=1.-exp(-max(0.,d-95.)*density);
        gl_FragColor=vec4(mix(result,uHorizon,haze*.84),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
export async function buildLand(world,terrain,step,samples){
  const base=terrain.ground;
  const tiles=(samples??await sampleLand(step)).map(mountSample).map(({geometry,origin:p,height,end})=>{
    const group=new T.Group();group.position.set(p.x,p.y,p.z);group.rotation.y=p.yaw;
    const mountain=new T.Mesh(geometry,p===ridge?alpineSurface():hillside());
    mountain.name=p.name+' · 山体';group.name=p.name;
    group.add(mountain);world.add(group);
    return {group,height,mountain,origin:p,end};
  });
  terrain.ground=(x,z)=>{
    let y=base(x,z);
    if(Math.max(abs(x),abs(z))<251)return y;
    for(const {origin:p,height} of tiles){
      y=max(y,height(p.u(x,z),p.v(x,z)));
    }
    return y;
  };
  return tiles;
}

