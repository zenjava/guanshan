import { DynamicDrawUsage, Object3D, Vector3 } from 'three';
import { coachwork, finish, graphite, steel, amber, bright } from './ride-auto-kit.js';

const {cos,sin,PI}=Math;
const cyan=finish(0x4ee2ea,.21,.33,1.42);
const basalt=finish(0x304240,.52,.41);
const chalk=finish(0xb9c7c1,.39,.19);

// The visible store under the wing and the freed projectile use the same
// local origin and outline. +Z points along the aircraft's nose.
export function jetRoundModel(ground=false){
  const b=coachwork();
  b.rod([0,0,-.97],[0,0,-.72],.145,graphite,.115,14);
  b.rod([0,0,-.74],[0,0,.43],.124,chalk,.146,14);
  b.rod([0,0,.43],[0,0,.59],.147,basalt,.135,14);
  b.rod([0,0,.59],[0,0,.91],.135,bright,.061,14);
  b.oval([0,0,.896],[.062,.062,.096],steel);
  for(const z of [-.71,.35])b.rod([0,0,z],[0,0,z+.04],.147,amber,.147,14);
  for(let i=0;i<4;i++){
    const a=PI*.5*i,x=cos(a),y=sin(a);
    b.box([x*.21,y*.21,-.61],[.24,.035,.39],basalt,.009,[0,0,a]);
    b.box([x*.33,y*.33,-.62],[.045,.045,.32],cyan,0,[0,0,a]);
  }
  if(ground){
    // Wide orange bands and broad folding fins identify the ground round.
    b.rod([0,0,-.52],[0,0,.25],.172,basalt,.174,14);
    for(const z of [-.46,.16])b.rod([0,0,z],[0,0,z+.082],.178,amber,.179,14);
    for(const k of [-1,1])b.box([k*.259,0,-.19],[.32,.055,.43],chalk,.017,[0,k*.39,0]);
  }else{
    b.rod([0,0,.17],[0,0,.28],.15,cyan,.15,14);
  }
  return b;
}

function set(parent,builder,name){
  const m=builder().make(parent,name,24);
  m.count=0;
  m.instanceMatrix.setUsage(DynamicDrawUsage);
  m.visible=m.castShadow=m.receiveShadow=m.frustumCulled=false;
  m.raycast=()=>{};
  let used=0;
  return {
    submit(pose){
      if(used>=m.instanceMatrix.count)return;
      pose.updateMatrix();
      m.setMatrixAt(used++,pose.matrix);
    },
    flush(){
      m.count=used;
      m.visible=used>0;
      if(used){
        m.instanceMatrix.clearUpdateRanges();
        m.instanceMatrix.addUpdateRange(0,used*16);
        m.instanceMatrix.needsUpdate=true;
      }
      used=0;
    },
    reset(){m.visible=false;used=m.count=0},
  };
}

export function projectileRig(parent){
  const pose=new Object3D(),forward=new Vector3(0,0,1);
  let air,ground;
  return {
    rocket(p,dir,size,strike=false){
      if(size<=.001)return;
      const ship=strike
        ?(ground??=set(parent,()=>jetRoundModel(true),'载具 · 空对地'))
        :(air??=set(parent,jetRoundModel,'载具 · 空对空'));
      pose.position.copy(p);
      pose.scale.setScalar(size);
      pose.quaternion.setFromUnitVectors(forward,dir);
      ship.submit(pose);
    },
    flush(){ground?.flush();air?.flush()},
    reset(){ground?.reset();air?.reset()},
  };
}
