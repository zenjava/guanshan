import * as T from 'three';
import { courtLayout as court } from '../domain/court-layout.js';

// Two portable, shielded sideline rigs for evening games. These are staging
// for play, not a claim about fixed infrastructure at the surveyed location.
// They don't allocate shadow maps. Moon shadows still use the village atlas.
function build(scene){
  const group=new T.Group();
  group.position.set(court.center[0],court.floorY,court.center[1]);
  group.rotation.y=court.yaw;
  group.name='球场 · 临时夜场灯';
  const pole=new T.CylinderGeometry(.048,.091,8.36,10);
  const box=new T.BoxGeometry();
  const steel=new T.MeshStandardMaterial({color:0x747873,roughness:.65,metalness:.32});
  const led=new T.MeshBasicMaterial({color:new T.Color(2.9,2.75,2.52)});
  const lamps=[];
  function mount(x,z,color,power){
    const post=new T.Mesh(pole,steel);
    post.position.set(x,4.17,z);
    const head=new T.Mesh(box,steel);
    head.position.set(x,8.55,z);
    head.scale.set(.86,.47,.12);
    const light=new T.SpotLight(color,0,26,.872,.72,2);
    light.target.position.set(7.5,0,-z*.23);
    head.lookAt(light.target.position);
    const face=new T.Mesh(box,led);
    face.position.z=.52;face.scale.set(.91,.86,.06);head.add(face);
    light.position.copy(head.position).lerp(light.target.position,.018);
    lamps.push({light,power});
    group.add(post,head,light,light.target);
  }
  mount(3.65,10.38,0xffebce,382);
  mount(12.75,-10.41,0xd9eaff,321);
  scene.add(group);
  return {
    level(n){
      group.visible=n>0;
      led.color.setRGB(2.9*n,2.75*n,2.52*n);
      for(const lamp of lamps)lamp.light.intensity=n*lamp.power;
    },
    dispose(){
      group.removeFromParent();pole.dispose();box.dispose();steel.dispose();led.dispose();
      for(const lamp of lamps)lamp.light.dispose();
    }
  };
}
export function courtLights(scene){
  let lights,last=0;
  return {
    update(night){
      const n=T.MathUtils.smoothstep(night,.1,.86);
      if(n===last)return;
      if(n>0)lights??=build(scene);
      lights?.level(n);last=n;
    },
    dispose(){lights?.dispose();lights=null;last=0}
  };
}
