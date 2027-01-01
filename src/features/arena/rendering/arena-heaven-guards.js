import {
  BoxGeometry, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh,
  MeshStandardMaterial, Object3D, SphereGeometry, Vector3, Float32BufferAttribute,
} from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {createVisibility} from '../../../engine/rendering/scene-queries.js';

import {RIFLEMAN,ARCHER,GENERAL} from '../domain/heaven-guards.js';
import {guardDetail} from './heaven-guard-detail.js';

const gilt=0xe6b466, trim=0x956531, ivory=0xe6ded0, hide=0x62403b, skin=0xc18d69;
const {sin,min,max,PI}=Math;

function sculpt() {
  const parts=[];
  function add(shape,color,x,y,z,rx=0,ry=0,rz=0){
    shape.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const g=shape.toNonIndexed(), c=new Color(color);
    const shades=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<shades.length;i+=3)c.toArray(shades,i);
    g.setAttribute('color',new Float32BufferAttribute(shades,3));
    parts.push(g);
    shape.dispose();
  }
  return {
    box:(x,y,z,w,h,d,c,rx,ry,rz)=>add(new BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz),
    tube:(x,y,z,a,b,h,c,rx,ry,rz)=>add(new CylinderGeometry(a,b,h,7),c,x,y,z,rx,ry,rz),
    ball:(x,y,z,w,h,d,c)=>add(new SphereGeometry(1,8,5).scale(w,h,d),c,x,y,z),
    finish(){
      const g=mergeGeometries(parts);
      for(const part of parts)part.dispose();
      return g;
    },
  };
}

function torso(cloth,rank) {
  const p=sculpt();
  p.tube(0,1.10,0,.238,.149,.46,cloth,0,PI/7);
  p.box(0,1.13,.14,.315,.33,.093,gilt);
  p.tube(0,1.26,.201,.071,.081,.03,ivory,PI/2);
  p.box(0,.90,0,.335,.095,.27,trim);
  p.tube(0,.77,0,.16,.237,.23,cloth,0,PI/7);
  for(const s of [-1,1]){
    p.ball(s*.251,1.29,.014,.128,.092,.16,gilt);
    p.box(s*.239,1.207,.013,.143,.11,.25,trim,0,0,-.32*s);
    p.box(s*.177,.786,.067,.09,.26,.178,gilt,0,0,.23*s);
  }
  p.ball(0,1.515,.005,.122,.139,.116,skin);
  p.ball(0,1.604,-.021,.137,.142,.129,gilt);
  p.box(0,1.592,.079,.244,.058,.087,trim);
  const general=rank===GENERAL, archer=rank===ARCHER;
  p.box(0,1.69,.014,.054,.162,.147,cloth,-.34);
  p.tube(0,1.755,-.008,.018,.042,.15,gilt,-.27);
  // The same silhouettes and colours are legible in the instanced ranks.
  p.box(0,general?.87:1.04,-.2,general?.57:.362,general?1.05:.61,.044,archer?0x267886:0xa52721,.15);
  if(general){
    for(const s of [-1,1]){
      p.tube(s*.062,1.881,-.087,.012,.022,.335,0xa52721,-.52,0,-s*.27);
      p.tube(s*.13,1.948,-.313,.017,.013,.373,0x8c231f,-1.91,0,-s*.21);
      p.box(s*.228,1.377,.013,.161,.071,.268,gilt,0,0,-s*.31);
    }
  }else if(archer){
    p.tube(-.14,1.305,-.232,.083,.068,.47,hide,.05,0,.35);
    for(let j=-1;j<=1;j++)p.tube(j*.03-.235,1.568,-.225,.014,.009,.209,ivory,.05,0,.35);
  }else p.tube(0,1.807,-.147,.038,.029,.32,0xbf3831,1.22);
  return p.finish();
}

function boot() {
  const p=sculpt();
  p.tube(0,-.18,0,.077,.065,.39,hide);
  p.tube(0,-.56,.01,.069,.055,.38,ivory);
  p.box(0,-.52,.056,.12,.185,.049,trim);
  p.box(0,-.745,.052,.127,.127,.236,hide);
  return p.finish();
}

function weapon(kind,cloth) {
  const p=sculpt();
  for(const s of [-1,1]){
    p.tube(s*.205,-.087,.088,.062,.063,.24,cloth,-.78,0,-s*.35);
    p.tube(s*.139,-.129,.216,.047,.055,.242,gilt,-1.62,0,-s*.32);
    p.ball(s*.103,-.123,.321,.055,.045,.054,hide);
  }
  if(kind===GENERAL){
    p.tube(0,-.122,.321,.021,.019,1.82,hide,0,0,-.99);
    p.tube(.795,.399,.321,.004,.079,.32,gilt,0,0,-.99);
    p.box(.71,.414,.321,.14,.163,.024,gilt,0,0,-.56);
  }else if(kind===RIFLEMAN){
    p.box(.005,-.113,.353,.085,.102,.487,hide);
    p.box(.005,-.104,.465,.102,.067,.28,trim);
    p.tube(.005,-.067,.674,.022,.022,.49,0x42454a,PI/2);
    p.tube(.005,-.067,.916,.034,.034,.117,gilt,PI/2);
    p.box(.005,-.177,.36,.074,.11,.105,0x42454a,-.25);
  }else{
    for(const s of [-1,1]){
      p.tube(-.103,-.124+s*.170,.319,.039,.044,.37,hide,-s*.18);
      p.tube(-.103,-.124+s*.453,.239,.023,.036,.24,gilt,-s*.47);
      p.tube(-.103,-.124+s*.273,.207,.007,.007,.56,ivory,s*.075);
    }
    p.tube(-.103,-.11,.448,.013,.013,.66,ivory,PI/2);
  }
  return p.finish();
}

export function createHeavenGuards(scene,capacity) {
  const root=new Group(), visibility=createVisibility(), pose=new Object3D(), point=new Vector3();
  const material=new MeshStandardMaterial({vertexColors:true,roughness:.67,metalness:.13});
  const leg=boot();
  root.name='天庭 · 天兵天将';
  scene.add(root);
  const nearby=guardDetail(root,capacity),visible=[];
  const ranks=[RIFLEMAN,ARCHER,GENERAL];
  const batches=ranks.map(rank=>{
    const cloth=[0,0x892e26,0x206266,0x151d38][rank];
    function instance(g){
      const mesh=new InstancedMesh(g,material,capacity);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled=false;
      mesh.receiveShadow=true;
      mesh.count=0;
      root.add(mesh);
      return mesh;
    }
    const pieces=[torso(cloth,rank),leg,leg,weapon(rank,cloth)];
    if(rank===GENERAL)pieces.push(weapon(RIFLEMAN,cloth));
    return pieces.map(instance);
  });
  function stamp(mesh,x,y,z,pitch=0,roll=0){
    const index=mesh.count++;
    pose.position.set(x,y,z);
    pose.rotation.set(pitch,0,roll);
    pose.updateMatrix();
    pose.matrix.premultiply(rootPose.matrix);
    mesh.setMatrixAt(index,pose.matrix);
  }
  const rootPose=new Object3D();
  function update(people,camera,time) {
    root.visible=true;
    visibility.update(camera);
    for(const batch of batches)for(const mesh of batch)mesh.count=0;
    visible.length=0;
    nearby.begin(time);
    for(const a of people){
      if(a.type==='deity'||(!a.hp&&a.hit>3.2))continue;
      point.copy(a.p).y+=.9;
      const d=point.distanceToSquared(camera.position);
      if(d>165**2||!visibility.intersects(point,1.45))continue;
      visible.push(a);
      nearby.consider(a,d);
    }
    nearby.commit();
    for(const a of visible){
      if(nearby.includes(a))continue;
      const [body,left,right,held,gun]=batches[a.rank-1];
      const stride=sin(nearby.phase(a)*2*PI)*min(.62,a.speed*.21);
      const fall=a.down*a.down;
      rootPose.position.copy(a.p);
      rootPose.position.y-=.23*a.low;
      rootPose.position.y+=.22*fall;
      rootPose.rotation.set(.06*a.speed+1.48*fall,a.yaw,0,'YXZ');
      rootPose.updateMatrix();
      stamp(body,0,0,0);
      stamp(left,-.095,.785,0,stride);
      stamp(right,.095,.785,0,-stride);
      const kick=max(0,1-a.fire*7);
      const ready=a.tracking>0||a.fire<.5;
      stamp(gun && ready?gun:held,0,1.28,-.073*kick,a.pitch-.12*kick);
    }
    for(const batch of batches)for(const mesh of batch){
      if(mesh.count)mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {
    update,
    hide(){root.visible=false;nearby.clear();visible.length=0},
    get status(){return {detailed:nearby.status,instanced:batches.map(batch=>batch[0].count),visible:visible.length}},
  };
}
