import * as T from 'three';
import { clone as copyRig } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const { clamp, smoothstep } = T.MathUtils;
const { sin, cos } = Math;

import {faceSculpt,guideFaceMaterials,animateGuideFace} from './heritage-host-face.js';
import {cutBlouse,blouseMaterial} from './heritage-host-blouse.js';
import {guideHair} from './heritage-host-hair.js';

// blouse / trouser / band collar, cuffs and piping
const wardrobe=[
  [0xeae2cc,0x3d5355,0x578379],[0x82ada9,0x373c49,0xdaeadf],
  [0xb5524b,0x373343,0xf3d8ac],[0x546787,0x474448,0xb5d2dc],
  [0xe6ad93,0x423e45,0x974e47],[0x819173,0x443f36,0xf2dfb0],
  [0xd8c3c4,0x3d3742,0x805768],[0x577577,0x46474d,0xe2d4af],
  [0xc7995e,0x3b4351,0xf5e6c8],[0xd6e2e5,0x414956,0x426582],
  [0xbb7770,0x4c3c35,0xf2d3ae],[0xabb4b2,0x3f4350,0x594d66],
].map(set=>set.map(hex=>new T.Color(hex)));

// Explicit costumes avoid linking a face type to a particular haircut.
// [face, cut, cloth, mirrored part, accessory] in the guide registry order.
const styles=[
  [0,0,0], [1,1,1,1], [2,2,2], [3,3,3,0,'glasses'], [2,4,4],
  [1,5,5,1], [0,6,6], [3,7,7,1], [3,2,8,1], [2,0,9,1,'glasses'],
  [1,4,10,1], [0,1,11], [2,6,1,1,'hat'], [3,5,0], [1,3,2,1],
  [0,2,5,1,'glasses'], [0,4,9], [1,6,4,1], [2,7,3], [3,1,10,1],
  [2,3,7], [1,0,8,0,'hat'], [0,5,11,1,'glasses'],
];

function tailor(source){
  const src=source.geometry,a=src.attributes,g=new T.BufferGeometry();
  const index=[],bones=source.skeleton.bones;
  const bag=bones.findIndex(b=>b.name==='Rucksack'),head=bones.findIndex(b=>b.name==='Head');
  const neck=bones.findIndex(b=>b.name==='Neck');
  // The guide hairstyle includes its own fitted scalp. Stop before the
  // original cap and omit all short hair from per-guide buffers.
  const hairRange=src.groups.find(g=>g.materialIndex===5);
  const scalp=src.index.getX(hairRange.start);
  const limit=scalp;
  const cloth=[],skull=[],skin=[],seams=[];
  for(const [k,v] of Object.entries(a)){
    g.setAttribute(k,new T.BufferAttribute(v.array.slice(0,limit*v.itemSize),v.itemSize,v.normalized));
  }
  const {skinIndex,skinWeight,position:p}=g.attributes;
  const hide=new Uint8Array(limit),sleeves=new Uint8Array(limit),panel=[];
  const same=new Map();
  for(let i=0;i<limit;i++){
    const x=a.position.getX(i),y=a.position.getY(i),z=a.position.getZ(i);
    const bone=a.skinIndex.getX(i);
    const r=a.color.getX(i),green=a.color.getY(i),b=a.color.getZ(i);
    const name=bones[bone].name;
    // The lowest forearm rings blend from the wrist into the elbow.
    // Retire the old hand without removing these shared transition rings.
    const lowerArm=name.startsWith('Wrist ')&&bones[a.skinIndex.getY(i)].name.startsWith('Elbow ');
    if(bone===bag||name==='Spine'||name==='Chest'||
       (!lowerArm&&/^(Wrist|Knuckles|Fingertips)/.test(name))){hide[i]=1;continue}
    if(bone===head){
      skull.push(i);
      const w=smoothstep(z,.01,.067)*(1-smoothstep(y,1.533,1.543));
      if(w>0){
        skinIndex.setY(i,bones.length);
        skinWeight.setXY(i,1-w,w);
      }
      continue;
    }
    // Share shading across coincident vertices on both sides of a UV seam.
    const key=Math.round(x*1e6)+','+Math.round(y*1e6)+','+Math.round(z*1e6);
    if(same.has(key))seams.push(same.get(key),i);else same.set(key,i);
    const isArm=lowerArm||/^(Upper arm|Elbow)/.test(name);
    const isSkin=bone===neck||isArm;
    if(isSkin && r>green*1.5 && green>b*1.6 && r>.165){
      skin.push(i,r/.533);
    }
    if(bone===neck){
      p.setXYZ(i,x*.86,y,z*.873);
      continue;
    }
    if(b>r*1.145&&green>r*1.08){
      const top=y>.904&&b>.085;
      const trim=top&&isArm&&r/b>.77;
      if(top&&isArm){
        sleeves[i]=1;
        g.attributes.uv.setXY(i,.585+x*.46,.4+(y-1.15)*1.31);
      }
      cloth.push(i,trim?2:top?0:1,clamp(b/(top?(trim?.556:.465):.061),.36,1.25));
    }
    if(isArm){
      const side=Math.sign(x);
      const axis=(.247-.015*smoothstep(y,.867,1.148)-.045*smoothstep(y,1.19,1.392))*side;
      const wrist=1-smoothstep(y,.867,1.045);
      const sleeve=smoothstep(y,1.131,1.151);
      const cuff=1-.057*smoothstep(y,1.158,1.2);
      const stretch=1+.032*smoothstep(y,1.225,1.378);
      const taper=(.824+.09*wrist+.112*sleeve)*stretch;
      const high=smoothstep(y,1.319,1.425);
      const inward=.007+.009*smoothstep(y,1.05,1.317);
      const newY=y-.017*high+.019*(1-smoothstep(y,.704,.858));
      p.setXYZ(i,axis+(x-axis)*taper-side*inward,newY,z*(.83+.058*wrist+.119*sleeve)*cuff);
      continue;
    }
    const leg=1-smoothstep(y,.946,1.026);
    const taper=.062*Math.exp(-((y-1.085)**2)/.019);
    const waist=1-smoothstep(Math.abs(x),.17,.2);
    const upper=smoothstep(y,1.335,1.446);
    p.setXYZ(i,x*(1+.108*leg-.027*upper*waist-taper*waist),y,
      z*(1-.12*leg-.06*upper-.078*taper*waist));
  }
  for(const range of src.groups){
    const mat=range.materialIndex,start=index.length;
    if(mat===5)continue;
    const count=range.count;
    for(let j=range.start;j<range.start+count;j+=3){
      const u=src.index.array[j],v=src.index.array[j+1],w=src.index.array[j+2];
      if(hide[u]===1||hide[v]===1||hide[w]===1)continue;
      if(!mat&&sleeves[u]){panel.push(u,v,w);continue;}
      index.push(u,v,w);
    }
    if(index.length>start)g.addGroup(start,index.length-start,mat);
  }
  cutBlouse(g,bones,index,cloth,seams,panel);
  g.setIndex(index);
  const sculpt=faceSculpt(a,skull,bones[head].userData.home.y);
  const mix=new T.Vector3(),other=new T.Vector3();
  function dress(geometry,id,portrait,dye){
    const {color,normal}=geometry.attributes,palette=wardrobe[dye];
    for(let k=0;k<cloth.length;k+=3){
      const c=palette[cloth[k+1]],shade=cloth[k+2];
      color.setXYZ(cloth[k],c.r*shade,c.g*shade,c.b*shade);
    }
    for(let k=0;k<skin.length;k+=2){
      const f=skin[k+1]*(.934+.051*cos(id*2.02));
      color.setXYZ(skin[k],.719*f,.37*f,.242*f);
    }
    sculpt(geometry,id,portrait);
    geometry.computeVertexNormals();
    for(let k=0;k<seams.length;k+=2){
      const i=seams[k],j=seams[k+1];
      mix.fromBufferAttribute(normal,i).add(other.fromBufferAttribute(normal,j)).normalize();
      normal.setXYZ(i,mix.x,mix.y,mix.z);
      normal.setXYZ(j,mix.x,mix.y,mix.z);
    }
    geometry.attributes.position.needsUpdate=true;
    color.needsUpdate=true;
    normal.needsUpdate=true;
  }
  return {g,dress};
}

// Fittings use local metres relative to their chest and head bones.
function fittings(material) {
  function tube(points,r) {
    return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),16,r,6,false);
  }
  const frames=[], cord=[];
  for(const s of [-1,1]){
    const rim=new T.TorusGeometry(.023,.00106,7,40).scale(1,.825,1);
    rim.rotateY(.19*s).translate(.0325*s,.076,.097);
    frames.push(rim,tube([[.055*s,.08,.093],[.066*s,.08,.087],[.08*s,.081,.023],[.082*s,.078,-.009]],.0014));
    cord.push(tube([[0,.232,-.076],[.064*s,.232,-.055],[.078*s,.24,.006],
      [.076*s,.224,.063],[.068*s,.186,.092],[.052*s,.124,.12],
      [.032*s,.066,.137],[.009*s,-.006,.128]],.00334));
  }
  frames.push(tube([[-.01,.079,.102],[0,.082,.105],[.01,.079,.102]],.0013));
  // Small enamel volunteer badge with a brick-red gable, lettering and seal.
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=320;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#f7ebc9';ctx.fillRect(0,0,256,320);
  ctx.fillStyle='#904432';ctx.fillRect(0,0,256,42);
  ctx.strokeStyle='#904432';ctx.lineWidth=8;
  ctx.beginPath();ctx.moveTo(33,105);ctx.quadraticCurveTo(55,119,91,84);
  ctx.lineTo(164,84);ctx.quadraticCurveTo(202,119,223,105);ctx.stroke();
  ctx.textAlign='center';ctx.fillStyle='#293c32';ctx.font='bold 70px serif';ctx.fillText('观山',128,196);
  ctx.font='bold 50px sans-serif';ctx.fillText('讲解员',128,272);
  const print=new T.CanvasTexture(canvas);
  print.colorSpace=T.SRGBColorSpace;
  const badge=new T.Mesh(new T.BoxGeometry(.062,.077,.003),
    new T.MeshStandardMaterial({map:print,roughness:.72}));
  badge.position.set(0,-.043,.121);badge.rotation.x=.127;
  const strap=new T.Mesh(mergeGeometries(cord),new T.MeshStandardMaterial({color:0x873f30,roughness:.94}));
  const glasses=new T.Mesh(mergeGeometries(frames),new T.MeshStandardMaterial({color:0x926539,metalness:.52,roughness:.39}));
  // Curved straw sunhat, a rolled lip and a woven ribbon.
  const profile=[[.001,.268],[.036,.265],[.071,.248],[.096,.194],[.105,.155],
    [.146,.143],[.213,.122],[.217,.119],[.216,.113],[.211,.112],[.21,.115],
    [.145,.137],[.099,.151],[.088,.19],[.066,.24],[.036,.26],[.001,.263]];
  const weave=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),52);
  const v=weave.attributes.uv;
  for(let i=0;i<v.count;i++){
    v.setXY(i,v.getX(i)*6,v.getY(i)*2);
  }
  const straw=new T.Mesh(weave,new T.MeshStandardMaterial({
    map:material.map,bumpMap:material.map,bumpScale:.002,color:0xe9bc77,side:T.DoubleSide,roughness:.94,
  }));
  const ribbon=new T.Mesh(new T.CylinderGeometry(.102,.108,.021,52,1,true),new T.MeshStandardMaterial({color:0x74322a}));
  ribbon.position.y=.164;
  straw.add(ribbon);
  straw.rotation.x=-.086;straw.position.y=.02;
  straw.scale.z=1.08;
  return {glasses,straw,strap,badge};
}

export function hostModels(source) {
  const {g,dress}=tailor(source);
  const extras=fittings(source.material[0]);
  const pool=[],hair=guideHair(),blouse=blouseMaterial();
  const {skin,eyes}=guideFaceMaterials(source);
  function make(){
    const mesh=copyRig(source);
    mesh.position.set(0,0,0);mesh.rotation.set(0,0,0);mesh.scale.setScalar(1);
    mesh.skeleton.pose();
    const bone=Object.fromEntries(mesh.skeleton.bones.map(b=>[b.name,b]));
    const jaw=new T.Bone();jaw.name='Jaw';jaw.position.set(0,.034,.004);bone.Head.add(jaw);
    mesh.bind(new T.Skeleton([...mesh.skeleton.bones,jaw]));
    mesh.visible=true;
    mesh.frustumCulled=true;
    mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.96,0),1.18);
    const model=new T.Group();
    model.add(mesh);
    // Share bone weights and indices. Each guide needs her own facial UVs.
    const geometry=new T.BufferGeometry();
    for(const [key,a] of Object.entries(g.attributes))geometry.setAttribute(key,['position','color','normal','uv'].includes(key)?a.clone():a);
    geometry.setIndex(g.index);
    for(const range of g.groups)geometry.addGroup(range.start,range.count,range.materialIndex);
    mesh.geometry=geometry;
    mesh.material=source.material.slice();
    mesh.material[3]=skin;mesh.material[4]=eyes;mesh.material[5]=blouse;
    const glasses=extras.glasses.clone(), hat=extras.straw.clone(), badge=extras.badge.clone();
    bone.Head.add(glasses,hat);bone.Chest.add(badge,extras.strap.clone());
    const shadow=source.parent.children.find(x=>x.material?.map?.isDataTexture&&x.material.transparent);
    if(shadow)for(const side of [-1,1]){
      const s=shadow.clone();s.position.set(side*.11,.014,.045);s.visible=true;model.add(s);
    }
    const actor={model,mesh,bone,jaw,glasses,hat,badge};
    pool.push(actor);
    return actor;
  }
  function acquire(host){
    const actor=pool.find(a=>!a.host)||make();
    const {index:id,story,site,baseYaw}=host;
    const {model,mesh,bone,hat,glasses}=actor;
    const [portrait,cut,dye,mirror,accessory]=styles[id%styles.length];
    dress(mesh.geometry,id,portrait,dye);
    actor.hair=hair.wear(bone.Head,actor.hair,cut,mirror);
    model.userData.guide={site:site.id,portrait,cut,dye,mirror:!!mirror};
    actor.host=host;
    host.actor=actor;
    model.name='观山 · '+site.title+'讲解员 · '+story[0];
    mesh.name='讲解员 · '+story[0];
    model.position.copy(host.position);
    model.rotation.y=baseYaw;
    const width=.815+.024*cos(id*2.34),depth=.911+.019*sin(id*4);
    model.scale.set(width,host.height,depth);
    bone.Head.scale.set((.987+.018*cos(id*3.2))/width,
      (.989+.018*sin(id*2.41))/host.height,.995/depth);
    glasses.visible=accessory==='glasses';
    hat.visible=accessory==='hat';
    host.node.add(model);
    return actor;
  }
  function release(host){
    if(!host.actor)return;
    host.actor.model.removeFromParent();
    host.actor.host=null;
    host.actor=null;
  }
  function dispose(){
    for(const a of pool){
      a.model.removeFromParent();a.mesh.geometry.dispose();a.mesh.skeleton.dispose();
    }
    for(const extra of Object.values(extras))extra.traverse(n=>{n.geometry.dispose();n.material.dispose()});
    extras.badge.material.map.dispose();
    g.dispose();hair.dispose();skin.dispose();eyes.dispose();blouse.dispose();
  }
  return {acquire,release,dispose};
}

export function animateHost(host,target,dt,time,talking,sinceLine) {
  const {model,bone,jaw,badge}=host.actor;
  const dx=target.x-host.position.x,dz=target.z-host.position.z;
  const t=time+host.index*2.37, breath=sin(2.27*t), sway=sin(1.17*t);
  const follow=talking||dx*dx+dz*dz<35;
  const yaw=follow?Math.atan2(dx,dz):host.baseYaw+.12*sin(t*.77);
  const d=yaw-model.rotation.y;
  const turn=Math.atan2(sin(d),cos(d));
  const immediate=talking&&sinceLine<=dt;
  model.rotation.y+=turn*(immediate?1:1-Math.exp(-dt*5.8));
  const speaking=talking?smoothstep(sinceLine,0,.22)*(1-smoothstep(sinceLine,7.8,9)):0;
  animateGuideFace(host.actor.mesh.geometry,time,speaking,host.index,talking||dx*dx+dz*dz<36);
  const explaining=talking?(speaking*.88+.12)*(.55+.45*sin(sinceLine*1.8+host.index*.84)):0;
  bone.Spine.rotation.set(.018+.008*breath,.058*sin(t*.575),.026*sin(.88*t));
  bone.Chest.rotation.set(-.013*breath,.067*explaining,.017*sway);
  bone.Neck.rotation.x=.033+.008*breath;
  bone.Head.rotation.set(-.028+.018*sin(t*1.3)+speaking*.05*sin(3.2*t),
    clamp(turn,-.38,.38)*(immediate?0:.74)+(follow ? .029 : .21)*sin(1.24*t),.024*cos(t*.8));
  jaw.rotation.x=speaking*(.025+.015*sin(23*time)+.009*sin(33*time));
  badge.rotation.z=.023*sway;
  for(const s of [-1,1]){
    const gesture=s===(host.index%2?-1:1)?explaining:.11*explaining;
    bone['Upper arm '+s].rotation.set(.012+.028*s*breath-.27*gesture,-s*.12,s*(.024+.009*sway+.355*gesture));
    bone['Elbow '+s].rotation.set(-.217-.031*sway-1.14*gesture,s*.56*gesture,.012*s);
    bone['Wrist '+s].rotation.set(-.066+.15*gesture,s*(-.07+1.48*gesture),.044*s*gesture);
    bone['Knuckles '+s].rotation.z=-s*(.22-.26*gesture);
    bone['Fingertips '+s].rotation.z=-s*(.29-.23*gesture);
    bone['Boot '+s].rotation.y=.1*s;
  }
}
