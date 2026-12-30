import * as T from 'three';
import {lake,shore,depthAtRadius,TAU} from '../../../world/water/domain/watershed.js';
import {waterTrails,driftLines} from './lake-trails.js';
import {tiles} from '../../../world/graphics/surfaces.js';
import {lightShafts} from '../../../world/water/rendering/shafts.js';
import {hydroUniforms,sampleGLSL} from '../../../world/water/application/basin.js';
import {air} from '../../../world/weather/application/weather.js';
import {dragonPalace} from './dragon-palace.js';

const {sin,cos,pow,abs,min,max}=Math;
const {smoothstep}=T.MathUtils;
const paint=t=>new T.Color(t);
function bedGeometry(){
  const vertices=[],indices=[],radii=[],uv=[];
  for(let i=0;i<=186;i++)radii.push(i/186);
  const n=248;
  for(let i=0;i<radii.length;i++){
    const r=radii[i],h=depthAtRadius(r);
    for(let j=0;j<=n;j++){
      const a=j*TAU/n,p=shore(a,r),index=vertices.length/3;
      vertices.push(p.x,lake.y-h,p.z);
      if(r<.228)uv.push(p.x*.177,p.z*.177);
      else uv.push(j/n*62,h*.121+r*24);
      if(i&&j)indices.push(index-n-2,index-1,index,index-n-2,index,index-n-1);
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  return g;
}

function movingLight(scene,time){
  // The glints are projected on the moving surface, not a screen overlay.
  const mat=new T.ShaderMaterial({
    uniforms:{...hydroUniforms,...air,sun:{value:1},shoreRadius:{value:new T.Vector2(lake.rx,lake.rz)}},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec3 p;
      varying float bank;
      uniform vec2 shoreRadius;
      ${sampleGLSL}
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        vec2 local=(p.xz-modelMatrix[3].xz)/shoreRadius;
        float a=atan(local.y,local.x+.000001);
        float edge=1.+.063*cos(3.*a+.17)+.051*sin(5.*a-1.3)+.033*cos(8.*a+.4)
          +.012*sin(13.*a-.35)+.009*cos(17.*a);
        bank=(1.-length(local)/edge)*139.;
        p.y+=waveField(p.xz,bank).x;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p;
      varying float bank;
      uniform float sun,uNight,uCloud;
      uniform vec3 uLight,uMoonDir;
      ${sampleGLSL}
      void main(){
        vec3 dir=normalize(p-cameraPosition);
        vec4 field=waveField(p.xz,bank);
        vec3 normal=normalize(vec3(-field.y,1.,-field.z));
        // Water to air: total internal reflection outside Snell's window.
        float cosine=clamp(dot(normal,dir),0.,1.);
        float transmitted=1.-1.333*1.333*(1.-cosine*cosine);
        vec3 ray=refract(dir,-normal,1.333);
        float windowLight=smoothstep(-.015,.09,transmitted);
        float shine=pow(max(0.,dot(mix(uLight,uMoonDir,uNight),ray)),120.)*(1.-.91*uCloud);
        float distanceToSurface=length(p-cameraPosition);
        vec3 sky=mix(vec3(.49,.78,.83),vec3(.21,.62,.84),ray.y)+vec3(1.,.95,.77)*shine;
        vec3 color=mix(vec3(.017,.17,.19),sky,windowLight);
        color=mix(color,vec3(.72,.91,.87),field.w);
        vec3 extinction=exp(-vec3(.146,.047,.036)*distanceToSurface);
        color=mix(vec3(.012,.131,.16),color,extinction);
        gl_FragColor=vec4(color*sun,.98*exp(-.018*distanceToSurface));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const top=new T.Mesh(new T.PlaneGeometry(405,405,116,116),mat);
  top.rotation.x=Math.PI*.5;top.position.set(lake.x,lake.y,lake.z);
  top.name='青潭 · 透光水面';scene.add(top);
  const rays=lightShafts(scene,air);
  return (position,depth,sun)=>{
    mat.uniforms.sun.value=sun;top.visible=depth<120;
    rays.visible=depth<33&&sun>.26&&air.uLight.value.y>.02;
  };
}
function environment(scene,time){
  const debris=[];
  for(let j=0;j<2800;j++)debris.push((j*.641%1)*64-32,(j*.77551%1)*52-26,(j*.29783%1)*64-32);
  const cloud=new T.BufferGeometry();
  cloud.setAttribute('position',new T.Float32BufferAttribute(debris,3));
  const dust=new T.Points(cloud,new T.ShaderMaterial({
    uniforms:{time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float time;varying float opacity;void main(){
      vec3 v=position+vec3(.22*sin(position.y+time*.4),time*.23,.37*sin(position.x+time*.8));
      vec3 span=vec3(64.,52.,64.);
      v=mod(v-cameraPosition+span*.5,span)-span*.5;
      opacity=.65*exp(-length(v)*.066)*smoothstep(0.,1.1,length(v));
      vec4 p=projectionMatrix*viewMatrix*vec4(v+cameraPosition,1.);
      gl_Position=p;gl_PointSize=clamp(24./max(.3,p.w),1.,7.);
    }`,
    fragmentShader:`varying float opacity;void main(){
      gl_FragColor=vec4(.53,.94,.88,(1.-smoothstep(.1,.5,length(gl_PointCoord-.5)))*opacity);
    }`,
  }));
  dust.name='青潭 · 悬浮微粒';dust.frustumCulled=false;scene.add(dust);
  const rock=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),
    new T.MeshStandardMaterial({map:tiles.rock,roughness:1,flatShading:true}),1470);
  const reeds=new T.InstancedMesh(new T.ConeGeometry(1,1,5),
    new T.MeshStandardMaterial({color:0x537a48,roughness:1}),2550);
  const obj=new T.Object3D();
  let seed=6720;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<rock.count;i++){
    const r=i<1150?.761+rand()*.224:Math.sqrt(rand())*.203;
    // Keep the navigable floor clear of boulders crossing the camera boom.
    const p=shore(TAU*rand(),r),size=.056+rand()**3*(r<.193?.12:1.62);
    obj.position.set(p.x,lake.y-depthAtRadius(r)+.009,p.z);
    obj.rotation.set(rand()*.51,rand()*TAU,.23*rand());
    obj.scale.set(size,size*(.35+.44*rand()),size*(1+rand()));
    obj.updateMatrix();rock.setMatrixAt(i,obj.matrix);
    rock.setColorAt(i,paint(i%4?0x7d7555:0x4f5837).multiplyScalar(.63+rand()));
  }
  for(let i=0;i<reeds.count;i++){
    const r=.77+rand()*.212,a=(i%94)*2.33+rand()*.052;
    const p=shore(a,r),h=.51+rand()**1.4*2.17;
    obj.position.set(p.x,lake.y-depthAtRadius(r)+.31*h,p.z);
    obj.rotation.set(rand()*.32,rand()*TAU,.35+rand()*.41);
    obj.scale.set(.049,h,.135);obj.updateMatrix();reeds.setMatrixAt(i,obj.matrix);
  }
  rock.name='青潭 · 溪石';reeds.name='青潭 · 苦草';scene.add(rock,reeds);
  const floor=new T.Mesh(bedGeometry(),new T.MeshStandardMaterial({
    color:0x668779,map:tiles.rock,normalMap:tiles['rock-n'],roughness:.91,side:T.DoubleSide,
  }));
  floor.name='青潭 · 五千米水下地形';scene.add(floor);
  return depth=>{reeds.visible=depth<81;rock.visible=depth<81||depth>4840};
}

export function deepWorld(){
  const scene=new T.Scene(),time={value:0};
  scene.userData.submerged=true;
  scene.background=paint(0x0c5467);scene.fog=new T.FogExp2(0x0c5467,.05);
  const sky=new T.HemisphereLight(0xc1fff5,0x60788e,1.96),sun=new T.DirectionalLight(0xfffde6,1.79);
  const lamp=new T.SpotLight(0xb1f3ff,221,59,.69,.42,1.64);
  const fill=new T.PointLight(0x92ebe0,31,19,1.58);
  scene.add(sky,sun,sun.target,lamp,lamp.target,fill);
  const shaft=movingLight(scene,time),plants=environment(scene,time),dawn=paint(0x216d75),
    mid=paint(0x0d385c),deep=paint(0x03132c),bottom=paint(0x020b18);
  const wake=waterTrails(scene),drift=driftLines(scene,time),aqua=paint(0x06415a);
  let palace;
  function releasePalace(){palace?.dispose();palace=null}
  function update(t,depth,position,view,study,actor,mode,velocity,audience){
    const who=audience?.person.id;
    time.value=t;
    wake(actor,t,study||who?'':mode,study||who?0:velocity.length());
    drift(study?null:velocity);
    const lux=1-.8*air.uNight.value,fade=smoothstep(depth,1,46),dark=smoothstep(depth,28,200),night=smoothstep(depth,200,1340);
    const fog=scene.background.copy(dawn).lerp(mid,fade).lerp(deep,dark).lerp(bottom,night);
    fog.multiplyScalar(lux+dark*(1-lux));scene.fog.color.copy(fog);
    scene.fog.density=.053-.026*dark;
    sky.intensity=1.94*lux*(1-.76*dark)+.64;
    sun.intensity=(1.75-.84*fade)*lux;
    sun.position.copy(position).add(offset.set(-6,12,4));sun.target.position.copy(position);
    lamp.position.copy(position);lamp.position.y+=.42;
    view.getWorldDirection(offset);
    lamp.target.position.copy(position).addScaledVector(offset,16);
    lamp.intensity=study?0:92+451*dark+106*night;
    fill.position.copy(view.position).lerp(position,.33);fill.position.y+=1.44;
    fill.intensity=study?6:31;
    // The palace belongs to this lake, including the ordinary G descent.
    // Allocate only within visual range and keep a little hysteresis when
    // rising so that holding at the threshold cannot rebuild the complex.
    if(depth>lake.depth-104&&!study){
      palace??=dragonPalace(scene,time);
      palace.update(t,audience);
      const k=smoothstep(depth,lake.depth-99,lake.depth-37);
      scene.background.lerp(aqua,k);scene.fog.color.copy(scene.background);
      scene.fog.density-=.008*k;
      sky.intensity+=.89*k;sun.intensity+=1.39*k;
      lamp.intensity*=1-.79*k;fill.intensity*=1-.67*k;
      if(who){
        lamp.intensity=0;fill.position.copy(view.position);fill.intensity=who==='king'?6:1+2.9*Math.min(1,audience.range**2);
        scene.fog.density=.009;
      }
    }else if(palace&&(depth<lake.depth-149||study))releasePalace();
    if(study){
      // Diffuse neutral inspection light so scales retain colour at a
      // palm's length, even without the sun in the deep zone.
      sky.intensity=1.4;sun.intensity=2.02;
    }
    shaft(position,depth,lux);plants(depth);
  }
  const offset=new T.Vector3();
  return {scene,update,releasePalace,get palace(){return !!palace}};
}
