import * as T from 'three';
import {kit} from '../../../world/atlas/rendering/statues/mesh.js';
import {mountSkin} from '../../rides/rendering/ride-beast-render.js';

const V=(...xyz)=>new T.Vector3(...xyz);
const smooth=T.MathUtils.smoothstep;

// Author in saddle space. Each tailored piece follows a bone, including
// both sleeves and gloves, while the entire rider shares one draw.
function tailor(){
  const fabric=kit(),bones=[],breeches=new Set();
  function bone(name,pivot,sew){
    const joint=new T.Bone();
    joint.name=name;
    joint.position.copy(pivot);
    fabric.part(bones.length,sew);
    bones.push(joint);
    return joint;
  }
  function mount(seat,silk,name,chest){
    const g=fabric.make(silk,name).geometry;
    const ids=new Uint8Array(g.attributes.position.count*4);
    const weights=new Float32Array(ids.length);
    const waist=bones.indexOf(chest);
    for(const part of g.userData.sculptParts){
      const leg=breeches.has(bones[part.name]);
      for(let i=part.start,end=i+part.count;i<end;i++){
        const index=g.index.array[i],at=index*4;
        ids[at]=part.name;
        // Pin the knee to the iron, but let the top of each trouser leg
        // follow the waistband through the full off-saddle stroke.
        const w=leg?smooth(g.attributes.uv.getY(index),.31,.91):0;
        weights[at]=1-w;
        if(w){ids[at+1]=waist;weights[at+1]=w}
      }
    }
    g.setAttribute('skinIndex',new T.BufferAttribute(ids,4));
    g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
    g.addGroup(0,g.index.count,0);
    const mesh=new T.SkinnedMesh(g,[silk]);
    mesh.name=name;
    mesh.add(...bones);
    mesh.bind(new T.Skeleton(bones));
    mountSkin(mesh,.09,.08,1.19);
    seat.add(mesh);
  }
  return {fabric,bone,mount,breeches};
}

function limb(rig,s,h){
  const {bone,fabric:f}=rig;
  const pants=0xf5f4e7,boots=0x20191e;
  const hip=V(s*.128,.128,-.06),knee=V(s*.38,-.17,.286),ankle=V(s*.336,-.54,.062);
  const shoulder=V(s*.182,.46,.202),elbow=V(s*.26,.223,.147),hand=V(s*.18,.30,.45);
  const side=s>0?'左':'右';
  bone(side+'靴 · 镫',V(),()=>{
    f.oval(...knee,.079,.082,.083,pants);
    f.pole(knee.toArray(),ankle.toArray(),.071,boots,12,.052);
    f.pole([s*.369,-.24,.245],[s*.338,-.487,.098],.078,0x322525,12,.052);
    f.pole([s*.443,-.247,.236],[s*.392,-.488,.097],.006,0x6f5045,6);
    f.pole([s*.368,-.216,.26],[s*.367,-.245,.246],.081,0x683d2d,12);
    f.pole(knee.toArray(),[s*.378,-.205,.265],.076,h.silk,12);
    // The horse's tread is at z=.116, y=-.647 (centre dips 7 mm).
    // Fit the ball of the boot between the side irons, on the tread.
    f.oval(s*.33,-.586,.115,.059,.062,.136,boots);
    f.oval(s*.33,-.634,.117,.058,.013,.134,0x172526);
    f.oval(s*.33,-.64,.034,.051,.016,.047,0x1b1619);
  });
  const hipAxis=hip.clone().sub(knee),length=hipAxis.length();
  hipAxis.normalize();
  const thigh=bone(side+'腿',knee,()=>{
    const turn=new T.Quaternion().setFromUnitVectors(V(0,1,0),hipAxis);
    const p=V();
    f.revolve([[0,.073],[.045,.08],[.129,.084],[.235,.094],
      [.316,.106],[.377,.114],[.432,.112],[.469,.09],[length,.061],[length+.025,.006]],
      pants,14,([x,y,z])=>p.set(x,y,z).applyQuaternion(turn).add(knee).toArray());
  });
  rig.breeches.add(thigh);
  const upper=bone(side+'上臂',shoulder,()=>{
    f.oval(...shoulder,.082,.079,.082,h.silk);
    f.pole(shoulder.toArray(),elbow.toArray(),.078,h.silk,12,.05);
    f.pole([s*.206,.385,.184],[s*.223,.334,.173],.074,h.trim,12,.067);
    f.oval(...elbow,.058,.063,.059,h.silk);
  });
  const fore=bone(side+'前臂',elbow,()=>{
    f.pole(elbow.toArray(),hand.toArray(),.058,h.silk,12,.037);
    f.pole([s*.199,.283,.38],hand.toArray(),.044,h.trim,12,.039);
  });
  const glove=bone(side+'手 · 夹缰',hand,()=>{
    f.oval(...hand,.046,.057,.055,boots);
    f.oval(s*.143,.311,.473,.026,.022,.035,0x30211a);
    for(let i=0;i<4;i++)f.oval(s*.181,.275+i*.013,.491,.027,.006,.009,0x49352a);
    f.pole([s*.18,.297,.44],[s*.18,.262,.402],.01,0x49291a,6);
    f.ring(s*.18,.254,.396,.012,.0028,0xdcb977,[0,Math.PI/2,0],10,4);
  });
  const upperAxis=elbow.clone().sub(shoulder),foreAxis=hand.clone().sub(elbow);
  const a2=upperAxis.lengthSq(),b2=foreAxis.lengthSq();
  upperAxis.normalize();foreAxis.normalize();
  const direction=V(),pole=V(),to=V();
  return function pose(chest,pelvis,grip,bit,reins){
    // Boots stay in the irons. A small knee rotation absorbs the difference
    // between the horse's bounce and the jockey's off-saddle pelvis.
    to.subVectors(hip,pelvis).add(chest.position).sub(knee).normalize();
    thigh.quaternion.setFromUnitVectors(hipAxis,to);
    upper.position.subVectors(shoulder,pelvis).applyQuaternion(chest.quaternion).add(chest.position);
    glove.position.set(s*.18,0,0).applyQuaternion(reins.quaternion).add(grip);
    glove.quaternion.setFromUnitVectors(forward,to.subVectors(bit,glove.position).normalize());
    // Project the outward elbow pole onto the shoulder-to-wrist plane.
    // The law of cosines preserves both arm lengths as the bit moves.
    direction.subVectors(glove.position,upper.position);
    const d=Math.max(.001,direction.length());
    direction.multiplyScalar(1/d);
    const mid=(a2-b2+d*d)/(2*d);
    pole.set(s*.52,-.9,-.82);
    pole.addScaledVector(direction,-pole.dot(direction)).normalize();
    fore.position.copy(upper.position).addScaledVector(direction,mid)
      .addScaledVector(pole,Math.sqrt(Math.max(0,a2-mid*mid)));
    upper.quaternion.setFromUnitVectors(upperAxis,to.subVectors(fore.position,upper.position).normalize());
    fore.quaternion.setFromUnitVectors(foreAxis,to.subVectors(glove.position,fore.position).normalize());
  };
}
const forward=V(0,0,1);

export function jockey(horse,h,silk,helmet){
  const seat=horse.getObjectByName('Rider'),spine=seat.parent;
  const reins=horse.getObjectByName('Reins'),poll=horse.getObjectByName('Poll'),neck=poll.parent;
  const pelvis=V(0,.135,-.05),hinge=V(0,.527,.265),rig=tailor(),top=rig.fabric;
  const left=limb(rig,1,h),right=limb(rig,-1,h);
  const skin=0xce8b67;
  const chest=rig.bone('半蹲 · 腰背',pelvis,()=>{
    top.revolve([[-.012,.056,.059,0,-.055],[.006,.132,.101,0,-.059],
      [.04,.176,.128,0,-.066],[.09,.194,.144,0,-.064],
      [.131,.187,.141,0,-.049],[.168,.174,.116,0,-.023]],0xf5f4e7,20);
    top.revolve([[.125,.152,.104,0,-.05],[.18,.176,.109,0,-.005],[.31,.178,.13,0,.075],
      [.411,.22,.122,0,.169],[.475,.21,.096,0,.21],[.523,.08,.065,0,.25]],h.silk,22);
    top.oval(0,.164,-.019,.187,.038,.14,0x20191e);
    top.pole([0,.463,.212],[0,.564,.29],.068,skin);
    top.pole([0,.502,.24],[0,.531,.265],.086,h.trim,16);
    for(const s of [-1,1]){
      top.pole([0,.291,-.063],[s*.143,.415,.072],.017,h.trim);
      top.pole([0,.247,-.094],[s*.135,.367,.03],.01,h.trim);
    }
  });
  const head=rig.bone('骑师 · 视线',hinge,()=>{
    top.pole([0,.524,.264],[0,.59,.311],.063,skin);
    helmet(top,h,skin);
  });
  rig.mount(seat,silk,'骑师 · '+h.name,chest);
  const bit=V(),grip=V();
  return {chest,pelvis,pose(run,bank,eye){
    const cycle=run.phase*2*Math.PI;
    const pace=smooth(run.speed,1.4,12),sprint=smooth(run.speed,16.8,19.8);
    // Derive the bit from the sampled cervical and poll bones, expressed in
    // seat space. Both original leather reins are skinned to the same grip.
    bit.set(0,-.326,.386).applyQuaternion(poll.quaternion).add(poll.position)
      .applyQuaternion(neck.quaternion).add(neck.position).sub(seat.position);
    grip.set(bit.x*.32+run.side*.009,
      .30+.36*(bit.y-.008)-.025*pace+.013*pace*Math.sin(cycle-.64),
      .45+.51*(bit.z-1.306)+.057*pace+.046*sprint+.029*pace*Math.sin(cycle+.36));
    reins.position.copy(seat.position).add(grip);
    reins.rotation.y=.036*bank-.024*run.side;
    const lift=spine.position.y-1.157;
    const lean=.085*bank-.044*run.side;
    chest.position.set(-lean*.082,pelvis.y+pace*(.029-.64*lift),pelvis.z-.025*pace+.014*pace*Math.sin(cycle));
    chest.rotation.set(-.095+pace*(.32+.055*Math.sin(cycle-.7))+.114*sprint,
      run.side*.026-.05*bank,lean);
    head.position.subVectors(hinge,pelvis).applyQuaternion(chest.quaternion).add(chest.position);
    head.rotation.set(.04+.05*pace-spine.rotation.x*.74,run.side*.063-.165*bank,lean*.42-spine.rotation.z*.58);
    // In the jockey POV the helmet would otherwise cross the near plane.
    head.scale.setScalar(eye?.0001:1);
    left(chest,pelvis,grip,bit,reins);
    right(chest,pelvis,grip,bit,reins);
  }};
}
