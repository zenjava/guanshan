import { Object3D, PerspectiveCamera, Scene, Vector3 } from 'three';
import { createVillagePeople } from '../src/features/people/application/village-people.js';
import { createVehicleContact } from '../src/features/people/application/vehicle-contact.js';
import { makeProjectiles } from '../src/features/equipment/rendering/equipment-projectiles.js';
import { createArmament } from '../src/features/rides/application/rides-armament.js';
import { rideTypes } from '../src/features/rides/application/rides-drive.js';
import { createRides } from '../src/features/rides/application/rides.js';
import { createOutdoorSkills } from '../src/features/skills/application/outdoor-skills.js';
import { currentSkySkill, equipSkySkill, tickSkySkills } from '../src/features/skills/storage/sky-skills.js';

const v = (x,y,z) => new Vector3(x,y,z);
const level = () => 0;
function village(x=0,z=0) {
  const scene = new Scene(), camera = new PerspectiveCamera(50,1,.05,500);
  const terrain = {ground:level,roofAt:()=>null};
  const positions = [[0,22],[5.5,22],[0,44],[40,0],[0,12],[-18,0],[-30,0],[-40,0]];
  const walker = {position:v(x,0,z),viewYaw:0,clearance:(_,__,d)=>d,
    landingAt() { const p=positions.shift(); return p ? v(x+p[0],0,z+p[1]) : null }};
  const people = createVillagePeople({scene,camera,walker,terrain});
  camera.position.set(x,1.16,z);
  camera.lookAt(x,1.16,z+22); camera.updateMatrixWorld();
  camera.fov=20;
  people.update(1,'world',walker.position,0);
  camera.fov=50;
  camera.updateProjectionMatrix();
  const fallen = () => people.status.filter(p=>p.downAt!==null).map(p=>p.position);
  return {scene,camera,walker,terrain,people,fallen};
}

export function peopleDamageChecks(equal) {
  return {
    '弓箭、步枪和狙击按实际弹道命中首个可受伤的人物'() {
      for (const kind of ['bow','rifle','sniper']) {
        const {scene,camera,walker,terrain,people,fallen}=village();
        let result;
        const fx=makeProjectiles({scene,camera,walker,terrain,people,settle:(_,r)=>result=r});
        const model=new Object3D(); model.userData.fx=[0,0,0]; model.position.copy(camera.position);
        fx.launch({kind,id:1,model,origin:camera.position.clone(),direction:v(0,0,1)});
        equal(fallen(),[]);
        fx.update(1);
        equal(result.fallen,true);
        equal(fallen(),[[0,0,kind==='sniper'?12:22]]);
        fx.dispose();
      }
    },
    '刀有近身距离，剑招和爆炸按范围、遮挡和倒地状态结算'() {
      const {people,walker,fallen}=village(), origin=v(0,1.1,20);
      const knife={kind:'knife',origin,direction:v(0,0,1),distance:4};
      equal(people.trace(knife),null);
      walker.position.z=21;
      equal(people.trace(knife).name,'蒙面黑衣人');
      walker.clearance=()=>0;
      equal(people.blast('ground',v(2.6,1,22),4),0);
      walker.clearance=(_,__,d)=>d;
      people.blade(1,v(0,0,19),v(0,0,1),v(0,0,22));
      equal(fallen(),[[0,0,22]]);
      equal(people.blast('ground',v(2.6,1,22),4),1);
      equal(people.blast('ground',v(2.6,1,22),4),0);
      equal(fallen(),[[0,0,22],[5.5,0,22]]);
      people.update(31.1,'world',null,0);
      equal(people.status.length,6);
    },
    '坦克炮、两种战机导弹、龙的元气炮从驾驶开火入口击倒黑衣人'() {
      for (const round of ['tank','air','ground','qi']) {
        const {scene,camera,people,fallen}=village();
        camera.rotateX(-Math.atan(.2*Math.tan(camera.fov*Math.PI/360))); camera.updateMatrixWorld();
        const muzzle=new Object3D(); muzzle.position.copy(camera.position); muzzle.updateMatrixWorld();
        const model={muzzle,group:new Object3D(),racks:[{pin:muzzle}],arm(){},charge(){},release(){}};
        const id=round==='qi'?'dragon':round==='tank'?'tank':'jet';
        const arms=createArmament({scene,camera,people,ground:{at:level,high:level,shotHeight:level,obstacle:()=>false},
          sound:{shot(){}},ui:{hint(){},sight(){}},lens:{face(){}}});
        arms.bind({state:{id,heading:Math.PI/2,position:v(0,0,0),velocity:v(0,0,0),speed:0,altitude:0},model});
        if(round==='ground')arms.action('round');
        arms.action('look'); arms.action('fire');
        equal(fallen(),[]);
        for(let i=0;i<40 && arms.status.count;i++)arms.update(.1,false);
        equal([arms.status.kind,arms.status.shots,arms.status.hits,fallen()],[round,1,1,[[0,0,22]]]);
        arms.reset();
      }
    },
    '全载具连续扫掠，停车、高空掠过和已倒地人物不触发新伤害'() {
      for(const id of [...Object.keys(rideTypes),'sword','raft','submarine']) {
        const {people,fallen}=village(), contact=createVehicleContact(people);
        const x=id==='jet'?3:0;
        const move=(from,to)=>{
          contact.before(from,0);
          contact.after(id,to,0,0,0,rideTypes[id]);
        };
        move(v(x,0,22),v(x,0,22)); move(v(x,15,0),v(x,15,65));
        equal(fallen(),[]);
        move(v(x,0,60),v(x,0,0));
        const expected=id==='jet'?[[0,0,22],[5.5,0,22],[0,0,44]]:[[0,0,22],[0,0,44]];
        equal(fallen(),expected);
        move(v(x,0,0),v(x,0,60)); equal(fallen(),expected);
      }
    },
    '从车辆选择界面出发，驾驶跑车经过两名黑衣人'() {
      const {scene,camera,walker,terrain,people,fallen}=village(630,700);
      const url=location.href;
      Object.assign(walker,{active:true,heading:0,velocity:v(0,0,0),weaponSocket:{parent:new Object3D()},
        rememberView:()=>()=>{},setFlight(){},faceView(){}});
      Object.assign(terrain,{radius:2000,outside:()=>false,isBlocked:()=>false});
      const rides=createRides({scene,camera,walker,terrain,people,canvas:document.createElement('canvas'),
        air:{uWet:{value:0},uRain:{value:0}}});
      try {
        equal(rides.open('car'),true);
        rides.update(.1);
        equal(fallen(),[]);
        equal(rides.start('car'),true);
        rides.key(new KeyboardEvent('keydown',{code:'KeyW'}));
        for(let i=0;i<220 && walker.position.z<748;i++)rides.update(.05);
        equal(fallen(),[[630,0,722],[630,0,744]]);
      } finally {
        rides.stop('orbit');
        history.replaceState(null,'',url);
      }
    },
    '户外掌法在技能命中时结算黑衣人'() {
      const {scene,camera,walker,terrain,people,fallen}=village();
      const skills=createOutdoorSkills({scene,camera,walker,terrain,people,wildlife:{animals:[]},
        birds:{forEachPrey(){}},notice(){}});
      const previous=currentSkySkill().id;
      try {
        equipSkySkill('xianglong'); tickSkySkills(60);
        equal(skills.cast('hunt'),true);
        equal(fallen(),[]);
        skills.update(2,'hunt');
        equal(fallen().some(p=>p[0]===0&&p[2]===22),true);
      } finally {
        skills.clear();
        equipSkySkill(previous);
      }
    },
  };
}
