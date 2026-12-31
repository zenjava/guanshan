import {
  BoxGeometry, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh,
  MeshStandardMaterial, Object3D, SphereGeometry, Vector3, Float32BufferAttribute,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createVisibility } from '../../../engine/rendering/scene-queries.js';

const gilt=0xe6b466, trim=0x956531, ivory=0xe6ded0, hide=0x62403b, skin=0xc18d69;
const {sin,cos,min,max,PI}=Math;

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

function torso(cloth) {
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
  p.box(0,1.69,.014,.054,.162,.147,cloth,-.34);
  p.tube(0,1.755,-.008,.018,.042,.15,gilt,-.27);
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
  if(kind==='rifle'){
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
  const batches=Object.fromEntries([['rifle',0xc04537],['bow',0x267886]].map(([kind,cloth])=>{
    const parts=[torso(cloth),leg,leg,weapon(kind,cloth)].map(g=>{
      const mesh=new InstancedMesh(g,material,capacity);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled=false;
      mesh.receiveShadow=true;
      mesh.count=0;
      root.add(mesh);
      return mesh;
    });
    return [kind,{parts,count:0}];
  }));
  function stamp(mesh,index,x,y,z,pitch=0,roll=0){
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
    for(const batch of Object.values(batches))batch.count=0;
    for(const a of people){
      if(a.type==='deity'||(!a.hp&&a.hit>3.2))continue;
      point.copy(a.p).y+=.9;
      if(point.distanceToSquared(camera.position)>165**2||!visibility.intersects(point,1.25))continue;
      const batch=batches[a.type], [body,left,right,held]=batch.parts, i=batch.count++;
      const stride=sin(time*(5.5+a.speed*1.3)+a.index*2.4)*min(.62,a.speed*.21);
      const fall=a.down*a.down;
      rootPose.position.copy(a.p);
      rootPose.position.y-=.23*a.low;
      rootPose.position.y+=.22*fall;
      rootPose.rotation.set(.06*a.speed+1.48*fall,a.yaw,0,'YXZ');
      rootPose.updateMatrix();
      stamp(body,i,0,0,0);
      stamp(left,i,-.095,.785,0,stride);
      stamp(right,i,.095,.785,0,-stride);
      const kick=max(0,1-a.fire*7);
      stamp(held,i,0,1.28,-.073*kick,a.pitch-.12*kick);
    }
    for(const {parts,count} of Object.values(batches))for(const mesh of parts){
      mesh.count=count;
      if(count)mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {update,hide:()=>{root.visible=false}};
}
