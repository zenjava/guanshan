import {vegetationDamage} from '../../flora/application/vegetation-damage.js';
import * as T from 'three';
import {air} from '../../weather/application/weather.js';
import {tiles} from '../../graphics/surfaces.js';
import {reserveLift} from '../../../features/snow/domain/snow-lift-path.js';
import {plantMountain} from '../../../features/snow/domain/snow-forest-layout.js';
import {treeModels} from '../../../features/snow/rendering/snow-forest-trees.js';
import {stoneModels} from '../../../features/snow/rendering/snow-forest-rocks.js';
import {boughAtlas} from '../../../features/snow/rendering/snow-forest-textures.js';
import {projectCrown} from '../../../features/snow/rendering/snow-forest-profiles.js';
import {ridge} from '../application/sites.js';

// The flight world has a rotated origin. Draw distant conifers around the
// world-space foot, sampling the yaw of the same spruce as the ski scene.
// The close model takes over at the base rather than its projected tip.
function winterProfile(model){
  const profile={value:tiles['forest-crowns']},ready={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{...air,specimen:profile,projected:ready,topView:{value:tiles['forest-crowns']}},
    side:T.DoubleSide,
    vertexShader:`
      uniform float uWindClock,uHazeDensity;
      uniform vec2 uVelocity;
      varying vec2 card,rootUV;
      varying float fade,shadow,zenith,mirror;
      void main(){
        vec3 foot=(modelMatrix*instanceMatrix[3]).xyz;
        vec3 eye=cameraPosition-foot;
        float dist=length(eye);
        vec3 axisX=(modelMatrix*vec4(instanceMatrix[0].xyz,0.)).xyz;
        vec3 axisZ=(modelMatrix*vec4(instanceMatrix[2].xyz,0.)).xyz;
        vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
        vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
        float a=atan(dot(right,axisZ),dot(right,axisX))*1.27323954;
        float sector=floor(a+.5);
        mirror=step(4.,mod(sector,8.));
        vec2 tc=mix(vec2(.003),vec2(.997),uv);
        card=.25*vec2(mod(sector,4.)+mix(tc.x,1.-tc.x,mirror),3.+tc.y);
        rootUV=vec2((4.+mod(sector,4.)+tc.x)/8.,tc.y/6.);
        zenith=smoothstep(.67,.955,eye.y/max(.1,dist));
        float h=instanceMatrix[1].y;
        float w=length(axisX);
        vec3 center=foot+vec3(0.,.495*h,0.);
        vec3 p=center+position.x*w*right+position.y*h*vec3(0.,1.,0.);
        vec3 crown=center+w*2.79*(right*(uv.x-.5)+up*(uv.y-.5));
        p=mix(p,crown,zenith);
        float gust=sin(uWindClock*1.6+.083*foot.x+foot.z*.037);
        p.xz+=uVelocity*.0011*gust*h*uv.y*uv.y;
        fade=1.-exp(-uHazeDensity*dist*.46);
        shadow=.75+.31*uv.y+.076*sin(foot.x+2.*foot.z);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D specimen,topView;
      uniform float projected,uCloud,uTwilight,uNight,uFlash;
      uniform vec3 uHorizon;
      varying vec2 card,rootUV;
      varying float fade,shadow,zenith,mirror;
      void main(){
        vec2 side=vec2((4.+mod(floor(card.x*4.),4.)+fract(card.x*4.))/8.,
                       (4.+fract(card.y*4.))/6.);
        vec4 leaf=projected>.5?texture2D(specimen,card):texture2D(topView,side);
        vec4 top=texture2D(topView,rootUV);
        top.rgb=mix(top.rgb,vec3(.61,.75,.88)*top.a,.42);
        leaf=mix(leaf,top,zenith);
        if(leaf.a<.19)discard;
        vec3 lit=leaf.rgb/max(.37,leaf.a)*shadow;
        lit*=mix(1.-.43*uTwilight,.091,uNight)*(1.-.29*uCloud);
        lit+=uFlash*vec3(.33,.41,.55);
        gl_FragColor=vec4(mix(lit,uHorizon,fade),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.PlaneGeometry(2*model.extent,1.12,1,3);
  return {mesh,material,assign(target){profile.value=target.texture;ready.value=1}};
}

// Shared instance transforms for bark, sprays and snow. No insertion,
// destruction or per-tree draw inside the frame loop.
function pool(parent,name,capacity,parts){
  const meshes=parts.map(([geometry,material])=>{
    const mesh=new T.InstancedMesh(geometry,material,capacity);
    mesh.name=name;
    mesh.raycast=()=>{};
    mesh.frustumCulled=false;
    mesh.visible=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(mesh);
    return mesh;
  });
  for(let i=1;i<meshes.length;i++)meshes[i].instanceMatrix=meshes[0].instanceMatrix;
  let count=0;
  const matrix=new T.Matrix4();
  return {
    add(site){
      if(count===capacity)return false;
      const {x,y,z,c,s,width:w,height:h}=site;
      matrix.set(c*w,0,s*w,x, 0,h,0,y, -s*w,0,c*w,z, 0,0,0,1);
      meshes[0].setMatrixAt(count++,matrix);
      return true;
    },
    flush(){
      if(!count&&!meshes[0].visible)return;
      for(const mesh of meshes){
        mesh.visible=count>0;
        mesh.count=count;
      }
      if(count){
        const a=meshes[0].instanceMatrix;
        a.clearUpdateRanges();
        a.addUpdateRange(0,16*count);
        a.needsUpdate=true;
      }
      count=0;
    }
  };
}
function plant(parent,tile,route,stations,trees,stones){
  let scene=parent;
  while(scene.parent&&!scene.isScene)scene=scene.parent;
  parent.updateWorldMatrix(true,false);
  const damage=vegetationDamage(scene),root=new T.Vector3(),enabled=()=>parent.visible;
  const layout=plantMountain(route,{reserved:(x,z,r)=>reserveLift(stations,x,z,r)},trees,stones);
  const patches=[];
  for(const list of layout.patches.values()){
    const patch={list,x:0,y:0,z:0,radius:0};
    for(const site of list){
      // Adapt only the foot of a tree/rock to the triangle visible in
      // flight. Keep all XZ, height, species and yaw survey values intact.
      site.y=tile.height(site.x,site.z)-ridge.y;
      if(site.kind==='tree'){
        root.set(site.x,site.y,site.z).applyMatrix4(parent.matrixWorld);
        damage.add({kind:'tree',x:root.x,y:root.y,z:root.z,h:site.height,crown:site.width*.68,enabled});
      }
      patch.x+=site.x;patch.y+=site.y;patch.z+=site.z;
    }
    patch.x/=list.length;patch.y/=list.length;patch.z/=list.length;
    for(const p of list)patch.radius=Math.max(patch.radius,
      Math.hypot(p.x-patch.x,p.y-patch.y,p.z-patch.z)+p.height);
    patches.push(patch);
  }
  layout.dispose();
  const wood=new T.MeshLambertMaterial({vertexColors:true,map:tiles.bark||null,color:tiles.bark?0xc7c9cd:0x665044});
  const snow=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const rock=new T.MeshLambertMaterial({vertexColors:true,map:tiles.rock||null,side:T.DoubleSide});
  const atlas=boughAtlas();
  const spray=new T.MeshLambertMaterial({map:atlas,alphaTest:.24,side:T.DoubleSide,vertexColors:true});
  const batches=[];
  function reserve(name,n,parts){
    const batch=pool(parent,name,Math.max(1,n),parts);batches.push(batch);return batch;
  }
  for(const m of trees){
    const name=['风剪松','云杉','雪松'][m.id];
    m.billboard=winterProfile(m);
    m.far=reserve(name+' · 山坡树群',m.count,[[m.billboard.mesh,m.billboard.material]]);
    m.near=reserve(name+' · 霜枝',32,[[m.wood,wood],[m.green,spray],[m.snow,snow]]);
  }
  for(const m of stones){
    m.near=reserve('山麓 · 冰碛岩',m.count,[[m.rock,rock],[m.cap,snow]]);
  }
  const last=new T.Vector3(Infinity,Infinity,Infinity);
  let next=0;
  return (eye,renderer)=>{
    // Bake just one species on each approach frame. The renderer may
    // be omitted for thumbnails and previews which retain the base atlas.
    if(renderer?.isWebGLRenderer&&next<trees.length&&eye.y<1020&&eye.z<route.at(2310).z+845){
      const tree=trees[next++];
      const target=projectCrown(tree,renderer,tiles,atlas,true);
      tree.billboard.assign(target);
    }
    if(last.distanceToSquared(eye)<1.44)return;
    last.copy(eye);
    for(const patch of patches){
      if((eye.x-patch.x)**2+(eye.y-patch.y)**2+(eye.z-patch.z)**2>(patch.radius+849)**2)continue;
      for(const site of patch.list){
        const {x,y,z,model,height:h}=site;
        const d2=(eye.x-x)**2+(eye.y-y-.41*h)**2+(eye.z-z)**2;
        if(site.kind==='tree'){
          if(d2>842**2)continue;
          if(d2<(9+h*.64)**2&&model.near.add(site))continue;
          model.far.add(site);
        }else if(d2<(70+Math.min(470,site.width*84))**2)model.near.add(site);
      }
    }
    for(const b of batches)b.flush();
  };
}

// A distant view or the village map never prepares the ski meshes.
// Split the survey into stages as the camera approaches the mountain.
export function makeSkiWoods(parent,tile,route,stations){
  let trees,stones,update;
  return (eye,renderer)=>{
    if(!stones){
      stones=stoneModels();
      for(const m of stones){m.nearBody=m.nearCap=m.sections=null}
      return;
    }
    if(!trees){trees=treeModels();return}
    update??=plant(parent,tile,route,stations,trees,stones);
    update(eye,renderer);
  };
}
