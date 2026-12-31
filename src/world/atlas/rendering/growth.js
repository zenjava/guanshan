import {vegetationDamage,packedPlants} from '../../flora/application/vegetation-damage.js';
import {plantFallGLSL} from '../../flora/rendering/plant-fall.js';
import {recordPlant} from '../../../features/gallery/domain/catalogue.js';
import {inRange} from '../../../features/hunting/domain/wildlife-range.js';
import * as T from 'three';
import {air} from '../../weather/application/weather.js';
import {tiles} from '../../graphics/surfaces.js';
import {plantWindGLSL} from '../../flora/domain/plant-response.js';
import {crownGLSL,woodlandDetailGLSL} from '../../flora/rendering/woodland-crown.js';
import {randFor} from './statues/mesh.js';
import {ridge,cavern,torrent} from '../application/sites.js';
import {snowSurvey,noise} from './ranges.js';
import {sourceX,joinX,highWater,flights} from '../../water/domain/highland.js';
import {reliefHeight} from '../../terrain/application/relief.js';
import {stationSites,reserveLift} from '../../../features/snow/domain/snow-lift-path.js';
export {skiCrossing} from './ski-crossing.js';

const crowns=new WeakMap();
function canopy(detail,plantTime){
  if(crowns.has(detail))return crowns.get(detail);
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,alphaToCoverage:true,
    uniforms:{...air,forestAtlas:{value:tiles['forest-crowns']},uWoodDetail:detail,plantTime},
    vertexShader:plantWindGLSL+woodlandDetailGLSL+plantFallGLSL+`
      attribute vec4 root;
      attribute vec3 kind;
      varying vec4 card;
      varying float shade,haze,frost,cover,profile;
      uniform vec2 uVelocity;
      uniform float uWindClock,uHazeDensity,uWet;
      void main(){
        vec3 p=(modelMatrix*vec4(root.xyz,1.)).xyz;
        float d=length(cameraPosition-p);
        // The original ski-world spruce layout replaces the broad forest
        // belt on approach. Stagger the hand-off by individual tree.
        cover=1.;
        if(kind.y>1.5&&projectionMatrix[3][3]<.5){
          float border=710.+85.*sin(.9*p.x+p.z);
          // The ski map's own trees already cover the last 842 metres.
          cover=smoothstep(border-42.,border+42.,d);
          if(cover<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        }
        vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
        vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
        vec3 centre=p+vec3(0.,.47*root.w,0.);
        float distanceToCrown=distance(cameraPosition,centre);
        profile=1.;
        if(uWoodDetail.x>0.&&distanceToCrown<45.){
          float limit=woodLimit(root.w,.5*mod(kind.x,4.)-.75);
          profile=smoothstep(limit-8.,limit,distanceToCrown);
          if(profile<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        }
        float a=projectionMatrix[3][3]>.5?1.:(cameraPosition.y-centre.y)/max(.05,distanceToCrown);
        frost=mod(kind.y,2.);
        vec3 sway=vec3(0.);
        if(d<466.&&projectionMatrix[3][3]<.5){
          sway.xz=.005*uVelocity*sin(uWindClock*2.3+.43*p.x+.21*p.z)*uv.y*(1.-smoothstep(310.,466.,d));
          sway=plantBend(sway,kind.x<8.?1.:.92,uWet,frost);
        }
        p=centre+1.38*root.w*(position.x*right+position.y*normalize(mix(vec3(0.,1.,0.),up,smoothstep(.1,.74,a)))+sway);
        vec3 foot=(modelMatrix*vec4(root.xyz,1.)).xyz;
        p=foot+tiltPlant(p-foot);
        float tilt=a+.041*sin(dot(root.xz,vec2(.87,.47)));
        float pitch=smoothstep(.25,.49,tilt)+smoothstep(.78,.96,tilt);
        card=vec4(uv,kind.x,pitch);
        shade=mix(.64+.44*uv.y,.91,smoothstep(1.,2.,pitch))*kind.z;
        haze=1.-exp(-d*uHazeDensity*.39);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:crownGLSL+`
      varying vec4 card;
      varying float shade,haze,frost,cover,profile;
      uniform sampler2D forestAtlas;
      uniform float uNight,uTwilight,uFlash,uMoonPower;
      uniform vec3 uHorizon;
      void main(){
        float pixel;
        vec4 leaf=sampleCrown(forestAtlas,card,pixel);
        leaf.a*=cover;
        if(leaf.a<.065)discard;
        if(profile<.999&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<1.-profile)discard;
        vec3 color=mix(leaf.rgb,vec3(.57,.71,.82),frost*smoothstep(.017,.186,leaf.g)*shade*.84);
        float sky=mix(1.-.57*uTwilight,.046+.069*uMoonPower,uNight);
        color*=shade*(crownLight(card,pixel,1.)*sky*(1.-.16*uWet)+.7*uFlash);
        gl_FragColor=vec4(mix(color,uHorizon,haze),leaf.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  crowns.set(detail,material);
  return material;
}
export function treeBelts(tile){
  const {origin:p,height,end}=tile,snow=p===ridge,gate=p===cavern;
  const seed=randFor(Math.floor(10689+p.x)),points=[],kind=[];
  const cap=snow?28160:gate?1130:3890;
  const stations=snow?stationSites(snowSurvey()):null;
  const r=snow?1520:gate?153:490,cut=snow?snowSurvey():null,probe={};
  for(let i=0;i<cap;i++){
    const u=(seed()*2-1)*r,v=snow?763+(end-1298)*seed():(seed()*2-1)*r;
    if(!snow&&(Math.hypot(u,v)>r||Math.hypot(u,v)<(gate?17:82)))continue;
    if(!snow&&!gate&&Math.abs(u)<61&&v>0&&v<130)continue;
    const y=height(u,v)-p.y;
    let stands=false;
    if(snow&&(y>588+21*Math.sin(.054*u+.02*v)||reserveLift(stations,u,v,5)))continue;
    if(snow){
      const q=cut.ground(u,v,probe,true);
      if(q.s>=0&&(q.s<2310||Math.abs(q.d)<q.width*.5+9))continue;
      stands=q.s>=2310&&q.s<4780&&Math.abs(q.d)-q.width*.5<213;
    }
    const cover=noise(.013*u,.012*v)+noise(.042*u,.043*v)*.46;
    if(cover<-.25||y+p.y<14)continue;
    const h=seed()*9+7+(gate||snow?0:8);
    if(Math.abs(height(u+2,v)-p.y-y)>4.9)continue;
    points.push(u,y-h*.071,v,h);
    const frost=snow?.24+.55*T.MathUtils.smoothstep(y,74,429):0;
    kind.push(snow?12+(seed()*4|0):(seed()*15|0),frost+(stands?2:0),1);
  }
  return grove(tile,points,kind,p);
}
function grove(tile,points,kind,{id,name}){
  const base=new T.PlaneGeometry(),g=new T.InstancedBufferGeometry();
  g.attributes=base.attributes;g.index=base.index;
  g.setAttribute('root',new T.InstancedBufferAttribute(new Float32Array(points),4));
  g.setAttribute('kind',new T.InstancedBufferAttribute(new Float32Array(kind),3));
  g.instanceCount=points.length/4;
  recordPlant('atlas-'+id,g.instanceCount);
  g.boundingSphere=tile.mountain.geometry.boundingSphere.clone();g.boundingSphere.radius+=40;
  let scene=tile.group;
  while(scene.parent&&!scene.isScene)scene=scene.parent;
  const damage=vegetationDamage(scene);
  const poses=new T.InstancedBufferAttribute(new Float32Array(points.length),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute('fallPose',poses);
  g.userData.getFall=i=>poses.getZ(i)>0?{dx:poses.getX(i),dz:poses.getY(i),angle:poses.getZ(i),start:poses.getW(i)}:null;
  const detail=tile.origin===ridge?null:scene.userData.addWoodlandBelt?.(tile,g);
  const m=new T.Mesh(g,canopy(detail??{value:new T.Vector2()},damage.clock));m.name='坡林 · '+name;
  m.raycast=()=>{};
  tile.group.add(m);
  tile.group.updateWorldMatrix(true,false);
  const bounds=g.boundingSphere.clone().applyMatrix4(tile.group.matrixWorld),point=new T.Vector3();
  const source=g.attributes.root.array;
  let locate,roots;
  damage.addSource((x0,z0,x1,z1,visit,low,high)=>{
    const {center:c,radius:r}=bounds;
    if(!m.visible||c.x+r<x0||c.x-r>x1||c.y+r<low||c.y-r>high||c.z+r<z0||c.z-r>z1)return;
    if(!locate){
      roots=new Float32Array(source.length);
      for(let i=0;i<source.length;i+=4){
        point.fromArray(source,i).applyMatrix4(tile.group.matrixWorld).toArray(roots,i);
        roots[i+3]=source[i+3];
      }
      locate=packedPlants(roots,g.instanceCount);
    }
    locate(x0,z0,x1,z1,i=>{
      const k=i*4,x=roots[k],y=roots[k+1],z=roots[k+2],h=roots[k+3];
      if(x<x0||x>x1||z<z0||z>z1||y<low||y>high)return;
      visit({x,y,z,h,fall:g.userData.getFall(i),getFall:()=>g.userData.getFall(i),setFall(fall){
        poses.setXYZW(i,fall.dx,fall.dz,fall.angle,fall.start);
        poses.addUpdateRange(i*4,4);poses.needsUpdate=true;
      }});
    });
  });
  return m;
}

// The torrent overlays the surveyed hills. The old forest stays on that
// original surface, so place a separate mixed canopy only on raised ground.
export function uplandTrees(tile){
  const {smoothstep:S}=T.MathUtils;
  const seed=randFor(120038),points=[],kind=[],foot={};
  function plant(x,z,near){
    if(inRange(x,z,-12))return;
    const y=tile.height(x,z,foot);
    if(!(y>20))return;
    const slope=Math.hypot(foot.dx,foot.dz);
    if(slope>1.61||Math.hypot(x-torrent.x,z-torrent.z)<17)return;
    const bank=x<sourceX-8?Infinity:foot.bank;
    if(bank<5.5||near!==(bank<36))return;
    if(near&&flights.some(f=>x>f.x-9&&x<f.x+f.reach+10&&Math.abs(z-f.z)<25))return;
    const high=S(y,420,780),ledge=S(slope,.57,1.67);
    const patch=noise(.011*x+.004*z,.014*z)+.52*noise(.034*x,.037*z);
    if(patch<-.51+.46*ledge+.26*high-(near?.15:0)||y<reliefHeight(x,z)+7)return;
    const h=(12.6+seed()*9.1)*(1-.28*high-.35*ledge)*
      (near ? .40+.32*S(bank,6,32) : 1);
    if(bank<.62*h+2)return;
    const pine=seed()<.09+.46*high+.23*ledge+.15*patch;
    // A gap in the canopy over a cliff or a crag remains visible from the
    // air. On narrow terraces leave room for the crown and a planted root.
    points.push(x,y-h*.058,z,h);
    const exposure=.87+.24*seed()-.08*ledge+.07*patch;
    kind.push(pine?12+(seed()*4|0):seed()*12|0,0,exposure);
  }
  // Jittered cells avoid rows and large piles of alpha-tested billboards.
  for(let x=-1712;x<joinX-11;x+=9.3){
    for(let z=-421;z<900;z+=9.3)plant(x+seed()*8.9,z+seed()*8.9,false);
  }
  // Lower, denser streamside stands. The water, splash zone and individual
  // plunge pools stay clear even when viewed along the valley.
  for(let x=sourceX;x<joinX-11;x+=5.6){
    const q=highWater(x);
    for(const sign of [-1,1])for(let d=6;d<36;d+=5.6){
      plant(x+seed()*5.1,q.z+sign*(q.w+d+seed()*5.1),true);
    }
  }
  return grove(tile,points,kind,torrent);
}

