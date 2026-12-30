import * as T from 'three';
import { buildVisitor, contactMap } from '../../player/rendering/walker-visitor.js';
import { loom, brocade } from './sky-deity-craft.js';
import { portrait, fitPortrait } from './sky-deity-portrait.js';
import { dress } from './sky-deity-robes.js';
import { regalia } from './sky-deity-regalia.js';
import { drive } from './sky-deity-motion.js';
import { regent } from './sky-deity-palette.js';
import { silhouette } from './sky-deity-distance.js';

function closeRig(kit) {
  let parts;
  const { mesh }=buildVisitor(bind => {
    parts=loom(bind);
    dress(parts,kit);
    regalia(parts,kit);
    return portrait(parts,kit);
  });
  // Construction helpers close over temporary vertex arrays.
  for (const key of Object.keys(parts)) if (typeof parts[key]==='function') delete parts[key];
  parts.mesh=mesh;
  fitPortrait(mesh,kit);
  // The head has its own anthropometry. In particular, Tuxing Sun has a
  // shorter stride and trunk, while the skull keeps an adult profile.
  if(kit.id==='tuxing')parts.head.scale.set(.973,1.205,1);
  else if(kit.id==='nezha')parts.head.scale.set(1.058,1.039,1.045);
  else if(kit.id==='taiyi')parts.head.scale.set(.951,1.005,.985);
  else if(kit.lady)parts.head.scale.set(1.045,.968,1.025);
  else if(kit.id==='yang')parts.head.scale.set(1.021,.976,1.023);
  mesh.name='封神 · '+kit.name+' · 法相';
  mesh.scale.set(...kit.size);
  mesh.frustumCulled=true;
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1.28,.245),2.74);
  // The palace shadow atlas has 8.6 cm texels. Across a face it produces
  // a single moving stripe under the crown. Let the sculpted normals and
  // local occlusion shade these two groups. Hair and clothing keep shadows.
  mesh.onBeforeRender=(_,scene,camera,g,m)=>{
    mesh.receiveShadow=m!==mesh.material[3]&&m!==mesh.material[4];
  };
  const fabric=mesh.material[0];
  brocade(fabric.map,kit);
  fabric.roughness=.821;
  fabric.bumpScale=.00152;
  const armour=mesh.material[2];
  armour.roughness=.545;
  armour.metalness=.581;
  armour.bumpMap=armour.roughnessMap=fabric.map;
  armour.bumpScale=.00042;
  const update=drive(parts,kit);
  function dispose(){
    mesh.removeFromParent();
    mesh.geometry.dispose();
    mesh.skeleton.dispose();
    // Only the woven map is private. Village characters share the atlases.
    fabric.map.dispose();
    for(const material of mesh.material)material.dispose();
  }
  return {mesh,update,dispose};
}

// Hold the two most recently visited, out-of-range rigs. This prevents a
// rapid dialogue swap from rebuilding them, while keeping a hard bound on
// invisible skin buffers. Visible opponents and neighbours are never evicted.
const resting=new Set();
function park(release) {
  resting.add(release);
  if(resting.size>2)resting.values().next().value();
}

// Owner supplies translation and heading. All animation is local to +Z.
// A larger departure threshold avoids oscillation during camera damping.
export function createDeity(id,distant=false) {
  const kit=regent(id);
  const group=new T.Group();
  group.name='封神 · '+kit.name;
  const shade=new T.Mesh(new T.PlaneGeometry(.91,.71),new T.MeshBasicMaterial({
    color:0x261b26, map:contactMap(), transparent:true, depthWrite:false,
    opacity:kit.robe?.33:.29, polygonOffset:true, polygonOffsetFactor:-1,
  }));
  shade.rotation.x=-Math.PI/2;
  shade.position.y=.011;
  group.add(shade);
  let rig,far,close=false,disposed=false;
  function release() {
    resting.delete(release);
    rig?.dispose();
    rig=null;
  }
  function update(dt,time,pose,distanceSq=0) {
    if(disposed)return;
    if(distanceSq<(close?19*19:14*14)){
      if(!close){
        resting.delete(release);
        rig??=closeRig(kit);
        if(far)far.visible=false;
        group.add(rig.mesh);
        close=true;
      }
      rig.update(dt,time,pose);
      shade.visible=true;
    }else{
      if(close){
        rig.mesh.removeFromParent();
        park(release);
        close=false;
      }
      if(!far){far=silhouette(kit);group.add(far)}
      far.visible=true;
      far.position.y=kit.size[1]*kit.float*(1+.125*Math.sin((time+kit.phase)*2.84));
      shade.visible=distanceSq<35*35;
    }
  }
  update(0,0,undefined,distant?Infinity:0);
  function dispose() {
    if(disposed)return;
    disposed=true;
    group.removeFromParent();
    shade.geometry.dispose();
    shade.material.map.dispose();
    shade.material.dispose();
    release();
    far?.geometry.dispose();
    far?.material.dispose();
  }
  return {group,update,dispose};
}
