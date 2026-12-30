import {PerspectiveCamera,Scene,Vector3} from 'three';
import {dragonPalace} from '../src/features/lake/rendering/dragon-palace.js';
import {lakeCamera} from '../src/features/lake/rendering/lake-camera.js';
import {bedY,palaceSolid,palaceViews} from '../src/features/lake/domain/palace.js';
import {court,nearbyCourt} from '../src/features/lake/domain/palace-court.js';
import {lake} from '../src/world/water/domain/watershed.js';

export function palaceChecks(equal){
  return {
    '龙王与六位朝臣均可由所在位置触发，龙座后方不会隔墙觐见'(){
      equal(court.length,7);
      for(const v of court)equal(nearbyCourt(v.x,v.face,v.z+.95)?.id,v.id);
      equal(nearbyCourt(0,5.13,-13.92)?.id==='king',false);
      equal(nearbyCourt(0,4.1,-6.1)?.id,'king');
    },
    '横竖屏从双龙阙及含珠殿下潜，肩后镜头避开实体并保留龙座视线'(){
      const camera=new PerspectiveCamera(),p=new Vector3(),vel=new Vector3();
      const lens=lakeCamera(camera,lake,()=>lake.depth,p,vel);
      for(const ratio of [16/9,402/789]){
        camera.aspect=ratio;
        for(const stop of palaceViews.slice(0,2)){
          p.set(lake.x+stop.x,bedY+stop.y,lake.z+stop.z);
          lens.follow('dive',1.45,stop.yaw,stop.pitch,true);
          const q=camera.position;
          equal(palaceSolid(q.x-lake.x,q.y-bedY,q.z-lake.z,.11),false);
          const hero=p.clone().project(camera);
          const face=new Vector3(lake.x,bedY+court[0].face,lake.z+court[0].z).project(camera);
          equal(Math.abs(hero.x)<1&&Math.abs(face.x)<1&&Math.abs(hero.x-face.x)>.12,true);
        }
      }
    },
    '全身镜头在横竖屏为冠冕、戟尖、双脚与台词留出画幅'(){
      const camera=new PerspectiveCamera();
      const lens=lakeCamera(camera,lake,()=>lake.depth,new Vector3(),new Vector3());
      for(const ratio of [16/9,402/789]){
        camera.aspect=ratio;
        for(const v of court){
          lens.audience(v,1,0,.04);
          const king=v.id==='king',guard=v.id==='crab'||v.id==='shrimp';
          const project=(h,offset,x=0)=>new Vector3(lake.x+v.x+x,bedY+v.y+h,lake.z+v.z+offset).project(camera);
          const tip=king?project(5.7,0):guard?project(3.03,.44,.63):project(2.45,.05);
          const sole=king?project(0,1.9):project(0,.42);
          if(!(tip.y<.979&&sole.y>-.61&&Math.abs(tip.x)<.96)){
            throw Error([v.title,ratio,tip.y,sole.y,tip.x].map(x=>typeof x==='number'?x.toFixed(3):x).join(' '));
          }
        }
      }
    },
    '角色对话、眨眼、托珠均在独立关节中，离开龙宫后释放共享资源'(){
      const scene=new Scene(),clock={value:0},palace=dragonPalace(scene,clock);
      const resources=new Set(),find=name=>scene.getObjectByName(name);
      try{
        const columns=[];
        scene.traverse(o=>{
          if(o.geometry){
            resources.add(o.geometry);
            if(o.name==='双龙阙 · 错金叠鳞')columns.push(o.geometry);
            const p=o.geometry.attributes.position;
            if(p&&!p.array.every(Number.isFinite))throw Error('非法顶点 '+o.name);
          }
          if(o.material){
            resources.add(o.material);
            if(o.material.map)resources.add(o.material.map);
          }
          if(o.isInstancedMesh)resources.add(o);
        });
        equal(columns.length,2);equal(columns[0]===columns[1],true);
        for(const [i,v] of court.entries()){
          const jaw=find(i?'下颌 · '+v.name:'颌骨与银髯');
          const eye=find(i?'眉眼 · '+v.name:'眼睑');
          equal(jaw?.isMesh&&eye?.isMesh,true);
          const focus={person:v,line:0,started:0,yaw:0,pitch:0};
          const time=.283,blink=i?4.07+.117*(i-1)+.21-.791*(i-1):4.71-1.3+.19;
          palace.update(time,null);const quiet=jaw.rotation.x;
          palace.update(time,focus);equal(jaw.rotation.x>quiet,true);
          palace.update(blink,focus);equal(eye.scale.y<.1,true);
          palace.update(10,focus);equal(eye.scale.y>0,true);
        }
        const palm=find('托珠掌'),gem=find('潮生珠 · 碧潮与金辉');
        equal(gem.parent===palm,true);
        const focus={person:court[0],line:0,started:0,yaw:0,pitch:0};
        const at=t=>{palace.update(t,focus);return gem.getWorldPosition(new Vector3()).y};
        equal(at(2.88)>at(.1)+.07,true);
      }finally{
        for(const r of resources)r.addEventListener('dispose',()=>resources.delete(r));
        palace.dispose();
      }
      equal(scene.children.length,0);
      equal(resources.size,0);
    },
  };
}
