import {box,buildStructure,drainGeometry,markDeck,origin} from '../src/world/graphics/mesh-core.js';
import {buildingDamage} from '../src/world/village/application/building-damage.js';
import {projectileImpact} from '../src/world/village/application/projectile-impact.js';
import {roofSampler} from '../src/world/village/domain/roof-surface.js';
import {Mesh,MeshStandardMaterial,Object3D,PerspectiveCamera,Scene,Vector3} from 'three';
import {vegetationDamage,groundContact,fallSeconds} from '../src/world/flora/application/vegetation-damage.js';
import {createArmament} from '../src/features/rides/application/rides-armament.js';
import {createRideProjectiles} from '../src/features/rides/application/rides-projectiles.js';

const v=(x,y,z)=>new Vector3(x,y,z);
const level=()=>0;
const world=()=>{
  const scene=new Scene(),plants=vegetationDamage(scene);
  plants.configure(level);
  return {scene,plants};
};

function rideShot(scene,id,x,z){
  const camera=new PerspectiveCamera(52,1.5,.05,900);
  camera.position.set(x,5,z);
  camera.lookAt(x,-11,z+40);
  camera.updateMatrixWorld();
  const muzzle=new Object3D();
  muzzle.position.set(x,5,z);
  muzzle.updateMatrixWorld();
  const state={id,position:v(x,0,z),heading:Math.PI/2,velocity:v(0,0,0),flying:false,altitude:0,speed:0};
  const model={group:new Object3D(),muzzle,racks:[{pin:muzzle}],arm(){},charge(){},release(){}};
  const ground={at:level,high:level,shotHeight:level,obstacle:()=>false};
  const armament=createArmament({scene,camera,ground,ui:{hint(){},sight(){}},lens:{face(){}},sound:{shot(){}}});
  armament.bind({state,model});
  if(id==='jet')armament.action('round');
  armament.action('look');
  armament.action('fire');
  for(let i=0;i<30&&armament.status.count;i++)armament.update(.1,false);
  return armament.status;
}
function sampleHouses(scene,x,z){
  const houses=buildingDamage(scene),material=new MeshStandardMaterial({name:'brick'});
  origin(x,0,z);
  for(const [i,id] of ['front','back'].entries())buildStructure(id,()=>{
    markDeck(id);
    box(0,3.25,8+i*27,12,6.5,5,0xbb8877,'test-houses');
    markDeck();
  });
  drainGeometry((_,geometry,roofs,ranges)=>{
    const mesh=new Mesh(geometry,material);
    mesh.userData.roofs=roofs;
    houses.register(mesh,ranges);
    scene.add(mesh);
  });
  return houses;
}
export function vegetationChecks(equal){
  return {
    '载具炮弹沿轨迹命中第一株植被'(){
      for(const kind of ['tank','air','ground','qi']){
        const {scene,plants}=world(),rounds=createRideProjectiles(scene);
        const first=plants.add({x:20,y:0,z:0,h:18});
        plants.add({x:32,y:0,z:0,h:18});
        const start=v(0,5,0),end=v(42,5,0),rail=v(45,0,0);
        let hit;
        equal(rounds.fire(kind,start,end,(point,contact)=>{hit={point,contact}},null,null,rail,plants.trace),true);
        for(let i=0;i<16&&rounds.count;i++)rounds.update(.1);
        equal([hit.contact.plant===first,hit.point.x<25,rounds.count],[true,true,0]);
      }
    },
    '坦克、飞机和神龙从载具开火入口点燃植被'(){
      for(const id of ['tank','jet','dragon']){
        const {scene,plants}=world(),shot=rideShot(scene,id,631,708);
        plants.update(.25);
        const fire=scene.getObjectByName('植被 · 燃烧');
        equal([shot.shots,shot.count,!!fire?.getObjectByName('草地 · 焦痕')],[1,0,true]);
      }
    },
    '蕨类、花、农作物、藤蔓和水生植物各自能被命中点燃'(){
      const {scene,plants}=world(),impacts=projectileImpact(scene);
      for(const [i,kind] of ['fern','flower','crop','vine','water-plant'].entries()){
        const x=610+10*i,y=kind==='vine'?2:0,z=700;
        plants.addLow(kind,x,y,z,.8,.29);
        const a=v(x,y+.36,z-2),b=v(x,y+.36,z+9);
        const contact=impacts.trace(a,b,Infinity);
        equal(contact?.plant.kind,kind);
        impacts.hit(a.clone().lerp(b,contact.t),contact);
      }
      plants.update(.25);
      equal(scene.getObjectByName('植被 · 燃烧').children.filter(m=>m.visible).length,2);
    },
    '三种载具的炮弹都能击垮前屋并保留后屋和瓦砾'(){
      for(const id of ['tank','jet','dragon']){
        const {scene,plants}=world(),x=632,z=706;
        const houses=sampleHouses(scene,x,z),roof=roofSampler(scene);
        equal([roof(x,z+8)?.id,roof(x,z+35)?.id],['front','back']);
        const shot=rideShot(scene,id,x,z);
        equal([shot.shots,shot.count,houses.down('front'),houses.down('back')],[1,0,true,false]);
        equal([roof(x,z+8),roof(x,z+35)?.id],[null,'back']);
        houses.update(1.6);plants.update(2);
        equal([scene.getObjectByName('倒塌 · 砖石')?.visible,
          scene.getObjectByName('植被 · 燃烧')?.children[0].visible],[true,true]);
      }
    },
    '房屋会挡住后方植被并让前方植被优先被命中'(){
      const {scene,plants}=world(),x=636,z=703;
      const houses=sampleHouses(scene,x,z),impacts=projectileImpact(scene);
      const a=v(x,.46,z),b=v(x,.46,z+20);
      plants.addLow('shrub',x,0,z+11,.85,.52);
      equal(impacts.trace(a,b,Infinity)?.building.id,'front');
      plants.addLow('fern',x,0,z+2,.8,.49);
      const first=impacts.trace(a,b,Infinity);
      equal(first?.plant.kind,'fern');
      impacts.hit(a.clone().lerp(b,first.t),first);
      equal(houses.down('front'),false);
    },
    '倒下的树能在新位置继续被炮弹点燃'(){
      const {scene,plants}=world();
      const tree=plants.add({x:6,y:0,z:0,h:8,pose(){}});
      plants.crush(v(0,0,0),v(4,0,0),Math.PI/2,Math.PI/2,{width:1.7,length:3.2});
      plants.update(fallSeconds);
      const a=v(11.5,3,0),b=v(11.5,.1,0),hit=plants.trace(a,b);
      equal(hit?.plant===tree,true);
      plants.ignite(a.lerp(b,hit.t),tree);
      plants.update(.16);
      equal(scene.getObjectByName('植被 · 燃烧').children.some(child=>child.visible),true);
    },
    '植被命中遵循较早的地面交点'(){
      const {plants}=world();
      plants.add({x:6,y:-3,z:0,h:2.1});
      const a=v(0,1,0),b=v(9,-2,0);
      const t=groundContact(a,b,level);
      equal([t>0&&t<.4,plants.trace(a,b,t),!!plants.trace(a,b)],[true,null,true]);
    },
    '履带经过时附近树竹倒伏并保留最终姿态'(){
      const {plants}=world(),poses=[];
      const pose=(angle,fall)=>poses.push([angle,fall]);
      const t=plants.add({x:4.7,y:0,z:0,h:5,pose});
      const bamboo=plants.add({kind:'bamboo',x:5.4,y:0,z:1,h:10,pose});
      const across=plants.add({x:14,y:0,z:0,h:4,pose});
      const a=v(0,0,0),b=v(4,0,0),angle=Math.PI/2,spec={length:3.18,width:1.69};
      plants.crush(a,b,angle,angle,spec);
      equal([!!t.fall,!!bamboo.fall,!!across.fall,plants.revision],[true,true,false,2]);
      plants.update(fallSeconds*.5);
      equal(poses.map(([rotation,fall])=>Math.abs(4*rotation-fall.angle)<1e-6),[true,true]);
      plants.crush(a,b,angle,angle,spec);
      plants.update(fallSeconds);
      equal([plants.revision,...poses.slice(-2).map(([rotation,fall])=>rotation===fall.angle)],[2,true,true]);
    },
  };
}
