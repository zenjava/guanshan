import * as T from 'three';
import {station} from '../domain/fleet.js';
import {vessel,jetModel} from './shipyard.js';
import {ball,box,group,bake} from './models.js';
import {clamp} from '../../../world/ocean/domain/geography.js';
// Aircraft positions match the numbered devices in the command panel.
const stands=[[-14,78,0],[8,38,0],[-23,-63,-.26],[24,-77,-.26],[21,16,-.26]];
export function fleetView(parent,fleet,waves){
  let draw;
  return (t,camera)=>{
    const near=Math.hypot(camera.position.x-station.x,camera.position.z-station.z)<5500;
    if(!near&&!draw)return;
    if(!draw)draw=createFleet(parent,fleet,waves);
    draw(t,near);
  };
}
function createFleet(parent,fleet,waves){
  const root=group(parent),sea=waves.state;
  const ships=fleet.vessels.map((v,i)=>{const m=vessel(i);root.add(m);m.name=v.name;return m});
  const enemies=fleet.contacts.map(({kind})=>{
    if(kind==='空')return jetModel(2);
    if(kind==='陆'){
      const target=group();ball(target,0x807060,0,-6,0,90,25,85);
      box(target,0xd7cbb8,0,9,0,14,12,14);box(target,0xdf6a42,0,17,0,15,4,15);return bake(target);
    }
    return vessel(kind==='潜'?3:1,true);
  });
  const planes=stands.map((_,i)=>{
    const m=jetModel(i);m.name=fleet.systems[0][i].name;return m;
  });
  root.add(...enemies,...planes);
  const shot=ball(root,0xffcc72,0,0,0,3,3,7),burst=ball(root,0xff7a35,0,0,0,1,1,1);
  burst.material=new T.MeshBasicMaterial({color:0xff992c,transparent:true});
  const origin=new T.Vector3(),end=new T.Vector3();
  const route=new T.CubicBezierCurve3(),tangent=new T.Vector3(),pass=new T.Vector3();
  function sortie(jet,deck,u){
    // Match velocity direction at the flyover and line up with the deck
    // on return. The game clock still determines impact and recovery.
    const returning=u>.56,k=returning?(u-.56)/.44:u/.56;
    pass.subVectors(end,origin).setY(0).normalize();
    const berth=returning?route.v3:route.v0,runway=returning?route.v2:route.v1;
    const overhead=returning?route.v0:route.v3,approach=returning?route.v1:route.v2;
    berth.copy(origin);
    runway.set(0,4,returning?-162:162).applyQuaternion(deck.quaternion).add(origin);
    overhead.copy(end);overhead.y+=54;
    approach.set(-pass.z,0,pass.x).multiplyScalar(returning?150:-150).add(overhead);
    approach.y+=128;
    route.getPoint(k,jet.position);
    route.getTangent(k,tangent);
    jet.lookAt(tangent.add(jet.position));
  }
  return (t,near)=>{
    root.visible=near;
    if(!root.visible)return;
    const mission=fleet.mission;
    for(const [i,v] of fleet.vessels.entries()){
      const wave=waves.sample(v.x,v.z);
      ships[i].position.set(v.x,wave.y,v.z);
      ships[i].rotation.set(clamp(wave.dz*.08,-.04,.04),0,clamp(wave.dx*.08,-.04,.04));
    }
    fleet.contacts.forEach((v,i)=>{
      const m=enemies[i];m.visible=!!v.life;
      m.position.set(v.x,v.kind==='海'?waves.sample(v.x,v.z).y:sea.mean+(v.kind==='空'?95:v.kind==='潜'?-8:0),v.z);
      m.rotation.y=t*.012+i;
    });
    const deck=ships[0];
    planes.forEach((m,i)=>{
      const [x,z,heading]=stands[i];
      m.position.set(x,19.87,z).applyQuaternion(deck.quaternion).add(deck.position);
      m.quaternion.copy(deck.quaternion);m.rotateY(heading);
    });
    burst.visible=shot.visible=false;
    if(!mission)return;
    const {unit,enemy,device,time,duration}=mission,u=time/duration;
    const jet=unit===0?planes[device]:null;
    origin.copy((jet||ships[unit]).position);
    if(!jet)origin.y+=unit===3?-3:14;
    if(enemy)end.copy(enemies[fleet.contacts.indexOf(enemy)].position);
    else end.copy(origin).add(new T.Vector3(140,80,460));
    const obj=jet||shot,returning=u>.56;
    if(jet||enemy){
      obj.visible=true;
      const k=returning?(1-u)/.44:u/.56;
      if(jet)sortie(jet,deck,u);
      else{
        obj.position.lerpVectors(origin,end,k);
        obj.position.y+=Math.sin(Math.PI*k)*(unit===3?-5:60);
        obj.lookAt(returning?origin:end);
        if(returning){
          if(!fleet.shield)obj.position.y+=Math.sin(Math.PI*k)*44;
          else obj.visible=false;
        }
      }
      if(enemy&&Math.abs(u-.6)<.1){
        burst.visible=true;burst.position.copy(end);burst.position.y+=9;
        burst.scale.setScalar(12+220*(u-.5));burst.material.opacity=clamp((.7-u)*5);
      }
    }
  };
}
