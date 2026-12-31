import * as T from 'three';
import {createVisitor} from '../../player/rendering/walker-visitor.js';
import {SHAFT} from '../domain/survey.js';
import {liftCar} from './geology.js';
import {moteCloud} from './mineral.js';
const {min,max,sin,cos}=Math;

export function release(group){
  group.removeFromParent();
  const mats=new Set(),shapes=new Set();
  group.traverse(o=>{
    if(o.material)for(const mat of [].concat(o.material))mats.add(mat);
    if(o.geometry&&!o.isSprite)shapes.add(o.geometry);
  });
  for(const g of shapes)g.dispose();
  for(const m of mats)m.dispose();
}

export function createCaveStage(f,walking,p){
  let scene,cam,avatar,ambient,torch,deck;
  const dir=new T.Vector3(),target=new T.Vector3(),focus=new T.Vector3(),test=new T.Vector3();
  function world(){
    const s=new T.Scene();s.name='观山 · 地底岩洞';
    s.fog=new T.FogExp2(0x103239,.018);s.background=new T.Color();
    scene=s;cam=new T.PerspectiveCamera(57,1,.067,1090);
    avatar=createVisitor(walking);
    s.add(avatar.group);
    ambient=new T.HemisphereLight(0xccf2fa,0x987566,1.43);s.add(ambient);
    const key=new T.DirectionalLight(0xffdb9f,2.13);key.position.set(7,12,3);s.add(key);
    const rim=new T.DirectionalLight(0x9df7ef,2.38);rim.position.set(-11,7,-7);s.add(rim);
    torch=new T.PointLight(0xffcf93,15.5,12,1.8);s.add(torch);
    deck=liftCar(scene);
    s.add(moteCloud(f));
  }
  function camera(ratio,first,yaw,pitch,zoom,ride,stage,depth,lamp,{low,prone}){
    const fov=first?69:ratio<.88?69:56;
    if(ratio!==cam.aspect||cam.fov!==fov){
      cam.aspect=ratio;cam.fov=fov;cam.updateProjectionMatrix();
    }
    dir.set(sin(yaw)*cos(pitch),-sin(pitch),cos(yaw)*cos(pitch));
    focus.copy(p);focus.y+=(first?1.59:1.96)-.42*low-.71*prone;
    let arm=first?0:zoom;
    if(ride&&arm){
      // Keep the orbit inside the moving shaft even while looking back.
      const dot=p.x*dir.x+p.z*dir.z,h=dir.x*dir.x+dir.z*dir.z;
      const safe=SHAFT-.52;
      arm=min(arm,(dot+Math.sqrt(dot*dot+h*(safe*safe-p.x*p.x-p.z*p.z)))/max(.0001,h));
    }
    if(!first&&!ride){
      const n=Math.ceil(arm/.24);
      for(let i=1;i<=n;i++){
        const d=arm*i/n;
        test.copy(focus).addScaledVector(dir,-d);
        if(stage.blocked(test.x,test.y+depth,test.z)){arm=max(.13,d-.25);break}
      }
    }
    avatar.group.visible=!first&&arm>1.02;
    cam.position.copy(focus).addScaledVector(dir,-arm);
    target.copy(cam.position).add(dir);
    cam.lookAt(target);cam.updateMatrixWorld();
    f.beam.value.copy(dir);f.lamp.value=lamp?1:0;
    torch.position.copy(focus).addScaledVector(dir,-1.4);torch.position.y+=.29;
    torch.intensity=lamp?14.4:1.32;
  }
  world();
  return {scene,cam,avatar,ambient,torch,deck,camera};
}
