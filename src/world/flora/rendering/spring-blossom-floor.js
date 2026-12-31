import {vegetationDamage} from '../application/vegetation-damage.js';
import * as T from 'three';
import {tiles} from '../../graphics/surfaces.js';
import {gustGLSL} from '../../weather/application/weather.js';
import {edgeDistance,randomStream} from '../domain/spring-blossom-plots.js';
import {roadOccupied} from '../../terrain/rendering/village-roads.js';

const {min,max,sin,cos,PI}=Math;
const tau=2*PI;
const shade=(hex,k)=>new T.Color(hex).multiplyScalar(k);
function canvas(n) {
  const el=document.createElement('canvas');
  el.width=el.height=n;
  return el.getContext('2d');
}

// Soft contact at each actual planting point. The dynamic directional light
// still projects the moving twigs and their cutout blossoms onto the path.
function rootMap({plot,trees}) {
  const ctx=canvas(1024), scale=1024/184,r=randomStream(plot.seed+770);
  ctx.fillStyle='white';ctx.fillRect(0,0,1024,1024);
  for(const tree of trees){
    const u=512+(tree.x-plot.x)*scale,v=512-(tree.z-plot.z)*scale;
    const rad=tree.size*scale*(plot.id==='peach'?3.23:4.65);
    const fade=ctx.createRadialGradient(u,v,0,u,v,rad);
    fade.addColorStop(0,'rgba(0,0,0,.83)');fade.addColorStop(.13,'rgba(0,0,0,.46)');
    fade.addColorStop(.44,'rgba(0,0,0,.21)');fade.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=fade;ctx.fillRect(u-rad,v-rad,2*rad,2*rad);
    for(let k=0;k<5;k++){
      const a=k*2.39996+tree.phase,b=r(.29,.68)*rad,l=r(.43,.78)*rad;
      const x=u+cos(a)*b,y=v+sin(a)*b;
      const lobe=ctx.createRadialGradient(x,y,0,x,y,l);
      lobe.addColorStop(0,'rgba(0,0,0,.21)');lobe.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=lobe;ctx.fillRect(x-l,y-l,l*2,l*2);
    }
  }
  return new T.CanvasTexture(ctx.canvas);
}

function petalMap(cherry) {
  const ctx=canvas(512),r=randomStream(10677);
  const colours=cherry?['#ffe9ea','#ffe8e6','#f6cdd6','#f3e6dd']:['#d49b96','#eeb6b7','#ae6977','#e7c6ae'];
  for(let i=0;i<(cherry?810:390);i++){
    ctx.save();ctx.translate(r(0,512),r(0,512));ctx.rotate(r(0,tau));ctx.scale(r(.48,1.07),r(.44,1.15));
    ctx.fillStyle=colours[i%4];ctx.beginPath();ctx.moveTo(0,4);
    ctx.bezierCurveTo(-7,-1,-3,-6,0,-4);ctx.bezierCurveTo(4,-6,5,1,0,4);ctx.fill();ctx.restore();
  }
  const texture=new T.CanvasTexture(ctx.canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4;
  return texture;
}

// Reuse the exact terrain triangles. Sampling a rectangular grid would cut
// corners on steeper faces and let the original ground poke through the path.
function carpet(scene,terrain,garden,air) {
  const {plot,route}=garden,{start,end,half,cherry}=route;
  const hill=scene.getObjectByName('真实高程 · 观山村山脊与林地')?.geometry;
  if(!hill?.index)return;
  const loc=hill.attributes.position.array,idx=hill.index.array;
  const lookup=new Map(),positions=[],uv=[],lanes=[],faces=[];
  function vertex(id){
    if(lookup.has(id))return lookup.get(id);
    const k=id*3,x=loc[k],z=loc[k+2];
    const [s,d]=route.local(x,z);
    const j=positions.length/3;
    positions.push(x,loc[k+1]+.012,z);uv.push(x*.43,z*.43);lanes.push(s,d,edgeDistance(plot,x,z));
    lookup.set(id,j);
    return j;
  }
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2];
    if(Math.abs(loc[a*3]-plot.x)>plot.rx*1.11+5||Math.abs(loc[a*3+2]-plot.z)>plot.rz*1.11+5)continue;
    const x=(loc[a*3]+loc[b*3]+loc[c*3])/3,z=(loc[a*3+2]+loc[b*3+2]+loc[c*3+2])/3;
    if(edgeDistance(plot,x,z)>1.015||terrain.isBlocked(x,z)||roadOccupied(x,z,.85))continue;
    faces.push(vertex(a),vertex(b),vertex(c));
  }
  if(!faces.length)return;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('lane',new T.Float32BufferAttribute(lanes,3));
  geometry.setIndex(faces);geometry.computeVertexNormals();
  const material=new T.MeshStandardMaterial({map:tiles.grass,roughness:.94,side:T.DoubleSide,
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.45,polygonOffsetUnits:-1});
  material.forceSinglePass=true;
  const roots=rootMap(garden),petals=petalMap(cherry);
  material.customProgramCacheKey=()=>'blossom-meadow-v1';
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      uWet:air.uWet,uMainLight:air.uMainLight,uSpringSoil:{value:tiles.soil},uSpringPaving:{value:tiles.pavers},
      uSpringRoots:{value:roots},uSpringPetals:{value:petals},
      laneBounds:{value:new T.Vector4(start,end,half,cherry?1:0)},plotCentre:{value:new T.Vector2(plot.x,plot.z)}
    });
    shader.vertexShader='attribute vec3 lane;varying vec3 gardenLane;varying vec2 gardenP;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ngardenLane=lane;gardenP=position.xz;');
    shader.fragmentShader=`
      varying vec3 gardenLane;
      varying vec2 gardenP;
      uniform float uWet;
      uniform vec3 uMainLight;
      uniform vec4 laneBounds;
      uniform vec2 plotCentre;
      uniform sampler2D uSpringSoil,uSpringPaving,uSpringRoots,uSpringPetals;
    `+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 laneUV=gardenLane.xy;
      float s=laneUV.x, d=abs(laneUV.y), w=laneBounds.z;
      float away=length(vViewPosition);
      vec2 rootUV=.5+(gardenP-plotCentre)/184.;
      float gardenOcclusion=texture2D(uSpringRoots,rootUV).r;
      float canopy=texture2D(uSpringRoots,rootUV+uMainLight.xz*(.014+.009*laneBounds.w)).r;
      vec3 grit=texture2D(uSpringSoil,gardenP*.49).rgb;
      float wash=texture2D(map,gardenP*.073).g;
      float verge=d-w+(.137-wash)*mix(.93,.21,laneBounds.w);
      float ends=smoothstep(0.,3.6,min(s-laneBounds.x,laneBounds.y-s));
      float track=(1.-smoothstep(-.24,.24,verge))*ends;
      float breakUp=texture2D(uSpringSoil,gardenP*.032+vec2(.2,.6)).g;
      float cut=1.-smoothstep(.66,1.,gardenLane.z+.21*(wash-.17));
      diffuseColor.a*=max(cut,track)*(1.-smoothstep(122.,182.,away));
      if(diffuseColor.a<.001)discard;
      vec3 sod=diffuseColor.rgb*vec3(.19,.36,.24)+vec3(.017,.029,.012);
      sod*=.77+.58*wash+.78*breakUp;
      vec3 litter=vec3(.048,.044,.022)+.31*grit;
      vec3 dirt=vec3(.124,.081,.053)+grit*vec3(.83,.71,.52);
      vec3 paving=texture2D(uSpringPaving,laneUV*.364).rgb*vec3(1.66,1.84,2.13);
      vec3 path=mix(dirt,mix(paving,vec3(.26,.246,.235),.29),laneBounds.w);
      float compost=smoothstep(.41,.83,1.-gardenOcclusion+.53*breakUp+.64*grit.r);
      vec3 carpet=mix(mix(sod,litter,.87*compost),path,track);
      vec4 fall=texture2D(uSpringPetals,gardenP*mix(.67,.49,laneBounds.w));
      float driftEdge=1.-smoothstep(.0,.88,abs(verge));
      float litterPockets=smoothstep(.28,.65,.55*breakUp+.45*wash);
      float peachDrifts=(.11+.77*litterPockets+.5*(1.-gardenOcclusion))*(.44+.56*driftEdge+.56*(1.-track));
      float drifts=mix(peachDrifts,.31+.54*driftEdge+.6*wash,laneBounds.w);
      carpet=mix(carpet,fall.rgb,clamp(fall.a*drifts,0.,1.));
      gardenOcclusion*=mix(1.,canopy,.79*smoothstep(14.,46.,away));
      diffuseColor.rgb=carpet*gardenOcclusion*(1.-.27*uWet);`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=1.-.41*uWet;');
  };
  const mesh=new T.Mesh(geometry,material);
  mesh.name=plot.name+' · 林下土壤与落英';mesh.matrixAutoUpdate=false;
  mesh.receiveShadow=true;mesh.renderOrder=-1;scene.add(mesh);
  return mesh;
}

function border(scene,terrain,garden,air,compact) {
  const damage=vegetationDamage(scene);
  const {plot,route}=garden,{start,end,point,at,cherry,half}=route;
  const r=randomStream(plot.seed+3840), groups=[];
  for(let begin=start;begin<end;begin+=20){
    const stop=min(end,begin+20),p=[],c=[],ix=[],flex=[];
    function put(q,col,k=0){
      p.push(...q);c.push(col.r,col.g,col.b);flex.push(k);return p.length/3-1;
    }
    function flag(s,d,radius,width){
      const n=cherry?8:12, h=cherry?.058:r(.036,.053), skew=cherry?0:r(-.1,.1);
      const stone=shade(cherry?0xa99e93:0xc1b5a2,r(.74,1.07));
      const cap=put(point(s,d,h),stone,-1), dark=stone.clone().multiplyScalar(.55);
      const phase=r(0,tau);
      for(let j=0;j<=n;j++){
        const a=tau*(j+.5)/n,shape=cherry?.19:.58;
        const chip=cherry?1:1+.079*sin(3*a+phase)+.052*cos(5*a-phase);
        const v=Math.sign(sin(a))*Math.pow(Math.abs(sin(a)),shape)*width*chip;
        const u=Math.sign(cos(a))*Math.pow(Math.abs(cos(a)),shape)*radius*chip+v*skew;
        const [x,y,z]=point(s+u,d+v,.019);
        const k=put(point(s+.92*u,d+.94*v,h-.004),stone.clone().multiplyScalar(.91+.064*cos(3*a)),-1);
        put([x,y,z],stone.clone().multiplyScalar(.74),-1);
        put([x,y-.069,z],dark,-1);
        if(j)ix.push(cap,k-3,k,k-3,k-2,k+1,k-3,k+1,k,k-2,k-1,k+2,k-2,k+2,k+1);
      }
    }
    if(cherry){
      for(let s=begin+.4;s<=stop-.39;s+=.8){
        for(const side of [-1,1])flag(s,side*(half+.05),.408,.116);
      }
    }else{
      for(let s=begin+.4;s<stop-.31;s+=r(.65,.79)){
        flag(s,r(-.14,.14)+.096*sin(s*1.63),r(.24,.306),r(.36,.61));
      }
    }
    // Tufts share a patch of soil, a growth direction and a colour. Keep
    // bare, leaf-strewn patches between them rather than spacing plugs evenly.
    const count=compact?68:106;
    for(let j=0;j<count;j++){
      const sign=j%2?1:-1,d0=half+.21+Math.pow(r(),1.45)*4.63,s0=r(begin,stop);
      const az=r(0,tau),reach=r(.14,.71),height=r(.046,.178)*(cherry?.85:1);
      const tone=[0x839549,0x98a858,0x6b893d,0xb19d60,0x749147][(r()*5)|0];
      const buds=r()<(cherry?.14:.32),tufts=2+Math.floor(r(0,6));
      for(let l=0;l<tufts;l++){
        const d=d0+reach*r(-.69,.69);
        if(d<half+.134)continue;
        const [x,z]=at(s0+reach*r(-1,1),d*sign);
        if(terrain.isBlocked(x,z)||roadOccupied(x,z,.48))continue;
        const y=terrain.ground(x,z)+.011;
        const h=height*r(.48,1.49),light=r(.78,1.29);
        damage.addLow(buds?'flower':'grass',x,y,z,h*1.18,.13);
        const base=shade(0x526135,light),leaf=shade(tone,light);
        const blades=3+Math.floor(r(0,5));
        for(let k=0;k<blades;k++){
          const a=az+k*2.39996+r(-.3,.28),u=cos(a),v=sin(a),t=h*r(.43,1.21),w=r(.003,.009);
          const drift=r(.32,1.19)*t,lateral=t*r(-.27,.27);
          const bx=x+u*.023,bz=z+v*.023,mx=bx+.35*drift*u,mz=bz+.35*drift*v;
          const top=[bx+u*drift-v*lateral,y+t*(1.08-.37*drift/t),bz+v*drift+u*lateral];
          const i=put([bx+v*w,y-.009,bz-u*w],base);
          put([bx-v*w,y-.009,bz+u*w],base);
          put([mx+.57*v*w,y+t*.63,mz-.57*u*w],leaf,.37);
          put([mx-.57*v*w,y+t*.63,mz+.57*u*w],leaf,.37);
          put(top,leaf,1);ix.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4);
          if(k===0 && buds && r()<.59){
            const bud=shade(0xffb838,.95),petal=shade(r()>.24?0xffdd7a:0xfff3db,1.08);
            const centre=put(top,bud,1),diam=r(.013,.023);
            for(let f=0;f<5;f++){
              const b=f*tau/5;
              const q=put([top[0]+diam*cos(b),top[1]+.009,top[2]+diam*sin(b)],petal,1);
              put([top[0]+diam*cos(b+.88),top[1]+.007,top[2]+diam*sin(b+.88)],petal,1);
              ix.push(centre,q,q+1);
            }
          }
        }
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(c,3));
    geometry.setAttribute('grassFlex',new T.Float32BufferAttribute(flex,1));
    geometry.setIndex(ix);geometry.computeVertexNormals();geometry.computeBoundingSphere();
    const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.93});
    material.customProgramCacheKey=()=>'spring-verge';
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,air,{uSpringStone:{value:tiles.stone}});
      shader.vertexShader=gustGLSL+'\nattribute float grassFlex;varying vec3 vergeSite;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`#include <begin_vertex>
         vergeSite=vec3(position.xz,grassFlex);
         if(grassFlex>.0)transformed+=flutter(position,.007*grassFlex,.006*grassFlex);`);
      shader.fragmentShader='uniform sampler2D uSpringStone;uniform float uWet;varying vec3 vergeSite;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec3 mottling=texture2D(uSpringStone,vergeSite.xy*.91).rgb;
          if(vergeSite.z<-.5)diffuseColor.rgb*=(.41+1.34*mottling)*(1.-.25*uWet);`)
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=1.-.32*uWet;');
    };
    const m=new T.Mesh(geometry,material);
    m.name=plot.name+(cherry?' · 石缘与林下野花':' · 桃径踏石与野花');
    m.matrixAutoUpdate=false;m.receiveShadow=true;scene.add(m);groups.push(m);
  }
  return groups;
}

export function gardenFloor(scene,terrain,garden,air,compact){
  const soil=carpet(scene,terrain,garden,air);
  let detail;
  return (eye,dist)=>{
    if(soil)soil.visible=dist<270;
    if(!detail){
      if(dist>=142)return;
      detail=border(scene,terrain,garden,air,compact);
    }
    for(const m of detail){
      const sphere=m.geometry.boundingSphere;
      m.visible=dist<142 && sphere.center.distanceToSquared(eye)<((compact?27:42)+sphere.radius)**2;
    }
  };
}
