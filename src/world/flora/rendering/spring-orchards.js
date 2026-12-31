import {vegetationDamage} from '../application/vegetation-damage.js';
import {tiltPlant} from './plant-fall.js';
import {recordPlant} from '../../../features/gallery/domain/catalogue.js';
import * as T from 'three';
import {orchards,randomStream} from '../domain/spring-blossom-plots.js';
import {planGarden} from './spring-blossom-path.js';
import {treeModel,treeMaterials,blossomBuffer} from './spring-blossom-model.js';
import {blossomPortrait} from './spring-peach-branch.js';
import {peachPortraitJoint} from './spring-peach-tree.js';
import {cherrySpecimen} from './spring-cherry-branch.js';
import {gardenFloor} from './spring-blossom-floor.js';

const {sin,cos,min,max,PI}=Math, tau=PI*2;
const v=(...args)=>new T.Vector3(...args);

// Three variants per species, three levels per variant. A visible stand uses
// one draw per material and level, independent of its actual stem count.
function treeBatches(scene,air,garden,compact,observer){
  const {route,trees,plot}=garden,{cherry}=route;
  const origins=[], damage=vegetationDamage(scene);
  let poseVersion=0,lastPose=0;
  let materials;
  const buckets=[],levels=[];
  function batch(parts,count,variant,level,first=0){
    const mix=new T.InstancedBufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage);
    const meshes=parts.map((g,i)=>{
      const kind=first+i;
      g.setAttribute('springMix',mix);
      const {mat,depth}=(level===2&&kind===1?materials.farCanopy:null)??materials.parts[kind];
      const mesh=new T.InstancedMesh(g,mat,count);
      mesh.name=plot.name+' · '+['枝干','花枝','花蕊与新叶'][kind]+' '+variant+'/'+level;
      mesh.customDepthMaterial=depth;mesh.matrixAutoUpdate=false;
      mesh.castShadow=kind===0&&level<2||kind===1&&(cherry?level<2:level===0);
      mesh.receiveShadow=level<2;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.count=0;mesh.visible=false;
      scene.add(mesh);return mesh;
    });
    const bucket={meshes,mix,n:0,order:[],poses:[],dirty:false,first};
    buckets.push(bucket);
    return bucket;
  }
  // Each variant has its own random stream. Build the exact batch on its
  // first use instead of generating all 18 LODs and both macro shoots when
  // the player is still on the other side of the hill.
  const counts=[0,0,0];
  for(const t of trees)counts[t.variant]++;
  function levelFor(variant,level){
    const index=variant*3+level;
    if(levels[index])return levels[index];
    materials??=treeMaterials(air,cherry,observer);
    const count=counts[variant],{parts,lowSpurs,joint}=treeModel(cherry,variant,level);
    if(joint)origins[variant]=joint;
    const group=batch(parts,count,variant,level);
    if(lowSpurs){
      group.buds=lowSpurs.buds;
      group.regular=batch([lowSpurs.regular],count,variant,level,2);
      group.fine=batch([lowSpurs.fine],count,variant,level,2);
    }
    return levels[index]=group;
  }
  // The original registration is made before scaling older peach trees.
  // Preserve just those transforms so the same branch still fills the lens.
  const atEntry=v(...garden.place.eye);
  let portrait,anchors=trees.map(t=>({variant:t.variant,avenue:t.avenue,
    matrix:!cherry&&!t.avenue?t.matrix.clone():t.matrix}));
  function macro(){
    if(anchors){
      materials??=treeMaterials(air,cherry,observer);
      for(let variant=0;variant<3;variant++){
        if(cherry)levelFor(variant,0);
        else origins[variant]=peachPortraitJoint(variant);
      }
      portrait=blossomPortrait(scene,{...garden,trees:anchors},origins,materials.parts[2],blossomBuffer,cherry?cherrySpecimen:undefined);
      anchors=null;
    }
    return portrait?.place||garden.place;
  }
  garden.portrait={...garden.place,id:plot.id+'-flower',macro};
  function write(bucket,tree,opacity){
    const i=bucket.n++;
    // A camera turn often leaves all distant instances intact, especially
    // when only the edge of the grove is in view. Keep their GPU buffers.
    if(bucket.order[i]===tree&&bucket.poses[i]===tree.pose&&bucket.mix.getX(i)===Math.fround(opacity))return;
    bucket.poses[i]=tree.pose;
    bucket.order[i]=tree;bucket.dirty=true;
    bucket.mix.setX(i,opacity);
    for(let k=0;k<bucket.meshes.length;k++){
      const m=bucket.meshes[k];
      m.setMatrixAt(i,tree.matrix);
      if(k+bucket.first)m.setColorAt(i,tree.tint);
    }
  }
  const frustum=new T.Frustum(),projection=new T.Matrix4(),sphere=new T.Sphere();
  function add(tree,level,opacity){
    const group=levelFor(tree.variant,level);
    write(group,tree,opacity);
    if(!group.buds)return;
    // Upgrade only the blossoms of a tree being inspected at arm's length.
    // Never promote an entire variant, or the entire grove, for one close-up.
    let close=false;
    if(allowMacro&&tree.crown.distanceToSquared(observer)<30){
      const threshold=tree.micro?1.32:.85;
      for(const point of group.buds){
        sphere.center.copy(point).applyMatrix4(tree.matrix);
        if(sphere.center.distanceToSquared(observer)>threshold)continue;
        sphere.radius=.25*tree.size;
        if(frustum.intersectsSphere(sphere)){close=true;break}
      }
    }
    tree.micro=close;
    write(close?group.fine:group.regular,tree,opacity);
  }
  const grove=new T.Box3();
  const pearl=new T.Color(.99,.97,.975);
  for(const t of trees){
    // Petals already carry their own pigment. A gentle wash distinguishes
    // trees without tinting their pale rims or young leaves deep pink.
    if(!cherry){
      t.tint.lerp(pearl,.54);
      if(!t.avenue){
        // Mature crowns flatten in patches, with taller, narrower young
        // trees between them. Retain root coordinates and walkway clearances.
        const age=.47*sin(t.x*.23-t.z*.12)+.29*cos(t.z*.33)+.24*t.phase;
        t.matrix.scale(v(1+.113*age,.946-.146*age,1+.094*age));
        t.tint.multiplyScalar(.987+.082*t.phase);
      }
    }
    t.crown=v(t.x,t.y+(cherry?3.2:2.2)*t.size,t.z);
    t.extent=(cherry?8.2:5.8)*t.size;
    const standing=t.matrix.clone();
    const crown=t.crown.clone().applyMatrix4(standing.clone().invert());
    damage.add({x:t.x,y:t.y,z:t.z,h:(cherry?6.2:4.8)*t.size,pose(angle,fall){
      tiltPlant(t.matrix,standing,angle,fall);
      t.crown.copy(crown).applyMatrix4(t.matrix);
      t.pose=++poseVersion;
    }});
    sphere.set(t.crown,t.extent);
    grove.union(sphere.getBoundingBox(new T.Box3()));
  }
  const bound=grove.getBoundingSphere(new T.Sphere());
  const last=v(Infinity,Infinity,Infinity),orientation=new T.Quaternion();
  let lastFov=0,active=false,allowMacro=true;
  return function select(camera,dist,inspect) {
    if(anchors&&camera.position.distanceToSquared(atEntry)<38*38)macro();
    portrait?.update(camera,inspect);
    const eye=camera.position, fov=camera.fov||55;
    if(dist>735){
      if(active)for(const b of buckets)for(const m of b.meshes)m.visible=false;
      active=false;return;
    }
    if(active && lastPose===poseVersion && allowMacro===inspect && eye.distanceToSquared(last)<.055 && orientation.angleTo(camera.quaternion)<.018
          && Math.abs(lastFov-fov)<.6)return;
    lastPose=poseVersion;
    allowMacro=inspect;
    active=true;last.copy(eye);orientation.copy(camera.quaternion);lastFov=fov;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const zoom=T.MathUtils.clamp(56/fov,.91,1.55);
    const close=(cherry?(compact?7.7:10.4):(compact?5.5:7.6))*zoom;
    const mid=(cherry?(compact?25:36):(compact?18:24))*zoom;
    for(const b of buckets){b.n=0;b.dirty=false}
    // Cover every padded crown, plus nearby offscreen shadow casters.
    const range=bound.center.distanceTo(eye);
    sphere.set(bound.center,bound.radius+.034*(range+bound.radius));
    if(range<=bound.radius+mid+6||frustum.intersectsSphere(sphere))for(const t of trees){
      sphere.center.copy(t.crown);
      const d=sphere.center.distanceTo(eye);
      sphere.radius=t.extent+.034*d;
      // Nearby trunks keep casting their shadows from immediately offscreen.
      if(d>(cherry?mid+6:close+4)&&!frustum.intersectsSphere(sphere))continue;
      const a=close+t.phase,b=mid+3*t.phase;
      if(!cherry){
        // Peach LODs share the same shoots. Hysteresis prevents repeated
        // switches when a camera moves along the edge of one tier.
        t.level=d<a+(t.level===0?.85:0)?0:d<b+(t.level===2?-2:0)?1:2;
        add(t,t.level,1);
      }else if(d<a-1)add(t,0,1);
      else if(d<a+1){
        const f=(d-a+1)*.5;
        add(t,0,1-f);add(t,1,-(1-f));
      }else if(d<b-2)add(t,1,1);
      else if(d<b+2){
        const f=(d-b+2)*.25;
        add(t,1,1-f);add(t,2,-(1-f));
      }else add(t,2,1);
    }
    for(const b of buckets){
      if(b.n&&b.dirty)b.mix.needsUpdate=true;
      for(const m of b.meshes){
        const countChanged=m.count!==b.n;
        m.visible=b.n>0;m.count=b.n;
        if(!b.n||(!b.dirty&&!countChanged))continue;
        if(b.dirty){
          m.instanceMatrix.needsUpdate=true;
          if(m.instanceColor)m.instanceColor.needsUpdate=true;
        }
        m.computeBoundingSphere();m.boundingSphere.radius+=.64;
      }
    }
  };
}

// A folded, translucent-looking petal with an indented outer edge. Drift
// starts on nearby crowns and ends on the current ground triangle.
function driftingPetals(scene,terrain,air,garden,compact) {
  const {plot,trees,route}=garden, {cherry}=route;
  const r=randomStream(plot.seed+10321),count=compact?112:224;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([
    0,0,-.6, -.42,.08,-.12, -.38,.24,.38, -.15,.23,.56,
    0,.18,cherry?.42:.56, .16,.24,.57, .42,.18,.29, .35,.06,-.19, 0,-.07,.04
  ],3));
  const ix=[];
  for(let j=0;j<8;j++)ix.push(8,j,(j+1)%8);
  g.setIndex(ix);g.computeVertexNormals();
  const m=new T.InstancedMesh(g,new T.MeshLambertMaterial({side:T.DoubleSide}),count);
  m.name=plot.name+' · 随风落瓣';m.frustumCulled=false;m.matrixAutoUpdate=false;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.visible=false;scene.add(m);
  const tmp=new T.Object3D(), nearby=[],last=v(Infinity,Infinity,Infinity);
  const petals=Array.from({length:count},(_,i)=>{
    const tone=cherry?(r()<.52?0xfff2eb:0xffcfdd):(r()<.54?0xff89a7:0xffc6c6);
    m.setColorAt(i,new T.Color(tone).multiplyScalar(r(.89,1.25)));
    return {phase:r(0,tau),size:r(.026,.052),spin:r(1,3.7),speed:r(.48,.91)};
  });
  function spawn(p,spread) {
    const tree=nearby[(r()*nearby.length)|0],a=r(0,tau),radius=r(.73,cherry?3.75:2.55)*tree.size;
    p.x=tree.x+cos(a)*radius;p.z=tree.z+sin(a)*radius;
    p.floor=terrain.ground(p.x,p.z)+.038;
    p.y=max(p.floor+1.07,tree.y+r(cherry?3.45:2.18,cherry?6.35:4.46)*tree.size);
    p.settled=0;p.age=0;
    if(spread){p.y=T.MathUtils.lerp(p.floor,p.y,r());p.age=r(.37,4.9)}
  }
  return function tick(eye,dist,dt,t) {
    if(dist>116){m.visible=false;return}
    const delta=eye.distanceToSquared(last),reset=!m.visible||delta>20*20;
    if(reset||delta>9){
      nearby.length=0;last.copy(eye);
      for(const tree of trees)if((tree.x-eye.x)**2+(tree.z-eye.z)**2+(tree.y+2.8-eye.y)**2<19**2)nearby.push(tree);
      if(!nearby.length){m.visible=false;return}
    }
    m.visible=true;
    const wind=air.uVelocity.value, speed=air.uWind.value, rain=air.uRain.value;
    const drag=.86/(1+speed*.54);
    for(let i=0;i<count;i++){
      const p=petals[i];
      if(reset||p.settled>.61||(p.x-eye.x)**2+(p.z-eye.z)**2>23*23)spawn(p,reset);
      p.age+=dt;
      const a=p.phase+t*p.spin, b=p.phase+2.38*t;
      if(!p.settled){
        p.x+=dt*(wind.x*drag*(.59+.23*sin(a))+.26*cos(b));
        p.z+=dt*(wind.y*drag*(.62+.31*cos(b))+.24*sin(a));
        p.y-=dt*(p.speed*(1+.53*rain)+.25*sin(1.7*a));
        if(p.y-p.floor<1.15||((i+Math.floor(t*60))%11===0))p.floor=terrain.ground(p.x,p.z)+.038;
        if(p.y<=p.floor){p.y=p.floor;p.settled=.0001}
      }else p.settled+=dt;
      const fade=min(1,p.age*3,max(0,(.61-p.settled)*4));
      tmp.position.set(p.x,p.y,p.z);
      tmp.rotation.set(p.settled?0:.94*sin(a),a,p.settled?0:1.3*cos(b));
      tmp.scale.setScalar(p.size*fade);tmp.updateMatrix();m.setMatrixAt(i,tmp.matrix);
    }
    m.instanceMatrix.needsUpdate=true;
  };
}

export function createOrchards({scene,camera,terrain,air}){
  const compact=(globalThis.innerWidth||1024)<760;
  const gardens=orchards.map(plot=>planGarden(plot,terrain)).filter(Boolean);
  const ticks=gardens.map(garden=>{
    const {plot}=garden, centre=v(plot.x,terrain.ground(plot.x,plot.z),plot.z);
    recordPlant(plot.id,garden.trees.length);
    const select=treeBatches(scene,air,garden,compact,camera.position);
    const floor=gardenFloor(scene,terrain,garden,air,compact);
    const drift=driftingPetals(scene,terrain,air,garden,compact);
    return (dt,time,inspect)=>{
      const eye=camera.position,dist=eye.distanceTo(centre);
      select(camera,dist,inspect);floor(eye,dist);drift(eye,dist,dt,time);
    };
  });
  function update(dt=0,elapsed=0,inspect=true){
    for(const tick of ticks)tick(min(.08,max(0,dt)),elapsed,inspect);
  }
  update();
  return {update,places:gardens.flatMap(g=>g.portrait?[g.place,g.portrait]:[g.place])};
}
