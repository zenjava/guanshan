import * as T from 'three';
import {pass,shoulder} from './pass.js';
import {createVehicleContact} from '../../people/application/vehicle-contact.js';
import {createMapPeople} from '../../people/application/village-people.js';
import {vehicle} from './cars.js';
import {rearViews} from './rear-views.js';
import {canvasMap,removeMeshes} from './mesh.js';
import {clamp,random,HALF} from '../domain/course.js';

function trails(scene){
  const rng=random(4375);
  const fog=canvasMap(64,64,ctx=>{
    const a=ctx.createRadialGradient(32,32,1,32,32,32);
    a.addColorStop(0,'#eeeef2df');a.addColorStop(.42,'#dde1e499');a.addColorStop(1,'#e0e2e400');
    ctx.fillStyle=a;ctx.fillRect(0,0,64,64);
  });
  const group=new T.Group();scene.add(group);
  const puffs=Array.from({length:22},()=>{
    const s=new T.Sprite(new T.SpriteMaterial({map:fog,transparent:true,depthWrite:false}));
    s.visible=false;group.add(s);return s;
  });
  // Ring buffer of two rear contact patches. Re-use one draw call while
  // appending rubber instead of allocating a decal per wheel per frame.
  const count=172,positions=new Float32Array(count*2*6*3);
  const line=new T.BufferGeometry(),attribute=new T.BufferAttribute(positions,3);
  line.name='黄旗尖·胎痕';
  attribute.setUsage(T.DynamicDrawUsage);line.setAttribute('position',attribute);
  const tireMarks=new T.Mesh(line,new T.MeshBasicMaterial({color:0x1f1d1d,side:T.DoubleSide,
    transparent:true,opacity:.43,depthWrite:false}));
  group.add(tireMarks);tireMarks.frustumCulled=false;
  let puff=0,index=0,saved=null,next=0;
  const at=new T.Vector3();
  function reset(){
    puffs.forEach(o=>o.visible=false);
    positions.fill(0);attribute.needsUpdate=true;saved=null;next=0;
  }
  function tick(dt,r,root,fp){
    for(const smoke of puffs){
      if(!smoke.visible)continue;
      smoke.position.y+=dt*.72;smoke.position.x+=dt*.23;
      smoke.material.opacity-=dt*.225;
      if(smoke.material.opacity<=0)smoke.visible=false;
      const s=1.59-smoke.material.opacity*4.9;smoke.scale.set(s,s*.84,1);
    }
    if(!r.skid||fp){saved=null;return}
    if(saved&&r.tread<next)return;
    next=r.tread+.36;
    const now=[];
    for(const sign of [-1,1]){
      at.set(sign*(r.car.width*.5-.11),.024,r.car.wheelbase*.5).applyQuaternion(root.quaternion).add(root.position);
      const o=puffs[puff++%puffs.length];
      o.visible=true;o.material.opacity=.21+rng()*.05;
      o.material.rotation=rng()*6.28;o.position.copy(at);o.position.y+=.121;
      o.scale.set(.48,.39,1);
      const dx=sign*.094*r.pose.rx,dz=sign*.094*r.pose.rz;
      now.push([at.x-dx,at.y,at.z-dz],[at.x+dx,at.y,at.z+dz]);
    }
    if(saved){
      let start=index*36;
      for(const k of [0,2])for(const q of [now[k],saved[k],now[k+1],saved[k],saved[k+1],now[k+1]]){
        positions.set(q,start);start+=3;
      }
      index=(index+1)%count;attribute.needsUpdate=true;
    }
    saved=now;
  }
  return {reset,tick,dispose(){fog.dispose();removeMeshes(group,true)}};
}

export function stage({track,renderer,environment,render}){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,innerWidth/innerHeight,.046,1800);
  scene.name='黄旗尖 · 山路计时赛';
  scene.environment=environment;scene.background=environment||new T.Color(0x9dccef);
  scene.environmentIntensity=.58;scene.environmentRotation.y=-1.55;
  scene.backgroundRotation.y=-1.55;scene.backgroundIntensity=1.68;
  scene.fog=new T.FogExp2(0xc2d6ce,.0072);
  const lamp=new T.DirectionalLight(0xffe0b8,3.55);
  lamp.castShadow=true;
  lamp.shadow.mapSize.setScalar(innerWidth<720?768:1024);
  Object.assign(lamp.shadow.camera,{left:-23,right:23,bottom:-23,top:23,near:1,far:130});
  lamp.shadow.camera.updateProjectionMatrix();lamp.shadow.normalBias=.014;lamp.shadow.bias=-.000092;
  scene.add(lamp,lamp.target,new T.HemisphereLight(0xc6e6ff,0xffd391,1.22));
  const route=pass(scene,track),effects=trails(scene);
  const mirrors=rearViews(renderer,scene,route);
  const contact=canvasMap(96,96,ctx=>{
    const grd=ctx.createRadialGradient(48,48,10,48,48,48);
    grd.addColorStop(0,'#060909ff');grd.addColorStop(.67,'#060b0dd9');grd.addColorStop(1,'#08090900');
    ctx.fillStyle=grd;ctx.fillRect(0,0,96,96);
  });
  const shadow=new T.Mesh(new T.PlaneGeometry(3.34,6.39),new T.MeshBasicMaterial({
    map:contact,transparent:true,depthWrite:false,opacity:.85
  }));
  scene.add(shadow);
  shadow.geometry.name=shadow.name='黄旗尖·轮下接触阴影';
  const direction=new T.Vector3(),origin=new T.Vector3();
  const facing=new T.Vector3(), road={};
  let driver, populationTime=0;
  const people=createMapPeople({training:true,scene,camera,id:'drift',perKind:1,
    landingAt(x,z) {
      const p=driver.pose;
      const along=(x-p.x)*p.rz-(z-p.z)*p.rx;
      track.sample(driver.s+along,driver.dir,road);
      const side=(x-road.x)*road.rx+(z-road.z)*road.rz;
      const d=Math.abs(side);
      if (d>HALF+1 && d<HALF+10)
        return new T.Vector3(x,road.y+shoulder(road,Math.sign(side),d),z);
    },
  });
  const skillStage={scene,camera,people,origin,direction,lift:1.5};
  const bodyContact=createVehicleContact(people);
  let car,model,hull,previousRun,angle=0;
  const field=[];
  function grid(rivals){
    // Retain the four exteriors on a restart. They have no cockpit, mirror
    // targets or separate shadow textures. The garage owns only one car.
    while(field.length>rivals.length){
      const item=field.pop();item.car.dispose();scene.remove(item.contact);
    }
    rivals.forEach((run,i)=>{
      if(!field[i]){
        const contact=shadow.clone();scene.add(contact);
        field.push({contact,car:vehicle(run.car,scene,true)});
      }
      field[i].run=run;
    });
  }
  function place(run,vehicle,footprint,driver){
    const p=run.pose,root=vehicle.root;
    root.position.set(p.x+p.rx*run.offset,p.y+.012,p.z+p.rz*run.offset);
    root.rotation.set(Math.atan(p.g),-p.a,0,'YXZ');
    root.rotateY(-run.heading-run.slip);
    vehicle.update(run,driver);
    footprint.position.copy(root.position);footprint.position.y+=.017;
    footprint.quaternion.copy(root.quaternion);footprint.rotateX(-Math.PI/2);
  }
  const chase={},look={},target=new T.Vector3(),pov=new T.Vector3(),right=new T.Vector3();
  function select(spec){
    if(model!==spec){
      mirrors.reset();car?.dispose();
      model=spec;car=vehicle(model,scene);
      hull={width:spec.width*.5,length:spec.length*.5,height:spec.height};
      previousRun=null;
    }
    effects.reset();angle=0;
  }
  function orient(fov){
    const aspect=innerWidth/Math.max(1,innerHeight);
    if(Math.abs(camera.fov-fov)>.1||camera.aspect!==aspect){
      camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();
    }
  }
  function draw(r,dt,garage,first,pan,skills){
    const p=r.pose,root=car.root;
    // Align the chassis to the grade before applying yaw. Local rotation
    // preserves the road's tangent plane under all four tyres during a slide.
    const moving=!garage && previousRun===r && dt>0;
    if (moving) bodyContact.before(root.position,root.rotation.y,-root.rotation.x,root.rotation.z);
    place(r,car,shadow,!garage&&first);
    if (moving) bodyContact.after('car',root.position,root.rotation.y,-root.rotation.x,root.rotation.z,hull);
    previousRun=garage?null:r;
    const {x,z}=root.position;
    let traffic=false;
    for(const item of field){
      const delta=item.run.s-r.s;
      const visible=delta<300&&delta>(first?-124:-12);
      item.car.root.visible=item.contact.visible=visible;
      if(!visible)continue;
      if(delta<4)traffic=true;
      place(item.run,item.car,item.contact,false);
    }
    origin.copy(root.position);direction.set(0,0,-1).applyQuaternion(root.quaternion);
    route.move(r);
    const snap=v=>Math.round(v*12)/12;
    lamp.target.position.set(snap(x+p.rz*8),snap(p.y),snap(z-p.rx*8));
    lamp.position.set(36,57,25).add(lamp.target.position);
    const aspect=innerWidth/Math.max(1,innerHeight);
    const wide=aspect>1.23;
    if(camera.view?.enabled&&(!garage||wide))camera.clearViewOffset();
    if(garage){
      const height=wide?2.03:1.92;
      const radius=wide?6.85:5.28;
      // Move the lens, not the selected car. Leave the right side free for
      // the garage information at desktop sizes.
      const h=p.a+pan;
      camera.position.set(x+Math.sin(h)*radius,p.y+height+Math.cos(pan)*p.g*radius,z-Math.cos(h)*radius);
      right.set(-Math.cos(h),0,-Math.sin(h));
      target.set(x,p.y+.73,z).addScaledVector(right,wide?1.57:0);
      // Widen the portrait lens instead of pulling it behind the guardrail.
      // Shift the projection to keep the selected car above the bottom panel.
      const fov=wide?Math.max(42,2*Math.atan(4.41/(radius*aspect))*180/Math.PI):
        Math.max(46,2*Math.atan(2.965/(radius*aspect))*180/Math.PI);
      orient(fov);camera.lookAt(target);
      if(!wide)camera.setViewOffset(innerWidth,innerHeight,0,innerHeight*.193,innerWidth,innerHeight);
    }else if(first){
      camera.position.copy(car.seat).applyQuaternion(root.quaternion).add(root.position);
      camera.quaternion.copy(root.quaternion);
      camera.rotateY(r.slip*.41);camera.rotateX(-.074);camera.rotateZ(-.013*r.turn);
      orient((aspect<1?83:70)+r.speed*.105);
    }else{
      const distance=6.89+r.speed*.029+Math.max(0,1-aspect)*3.2;
      track.sample(r.s-distance,r.dir,chase);
      track.sample(r.s+9,r.dir,look);
      angle+=(r.heading+.25*r.slip-angle)*(1-Math.exp(-dt*7.2));
      const lane=clamp(r.offset-distance*Math.sin(angle)*.73,-4.53,4.53);
      pov.set(chase.x+chase.rx*lane,chase.y+2.74+r.speed*.009,chase.z+chase.rz*lane);
      camera.position.copy(pov);
      // The projected line of travel keeps the next apex on screen.
      target.set(x+p.rz*3.37+p.rx*Math.sin(angle)*1.51,
        p.y+.982+(look.y-p.y)*.37,z-p.rx*3.37+p.rz*Math.sin(angle)*1.51);
      camera.lookAt(target);orient((aspect<1?63:54)+r.speed*.24);
    }
    driver=r;
    camera.getWorldDirection(facing);
    populationTime+=dt;
    people.update(populationTime,garage?'drift-garage':'drift',origin,Math.atan2(facing.x,facing.z));
    mirrors.draw(camera,car,r,!garage&&first,traffic);
    effects.tick(dt,r,root,first);
    skills();
    renderer.shadowMap.needsUpdate=true;
    render(camera,scene);
  }
  function dispose(){
    grid([]);
    mirrors.dispose();car?.dispose();effects.dispose();route.dispose();lamp.shadow.dispose();
    shadow.geometry.dispose();shadow.material.dispose();contact.dispose();
    people.dispose();
    scene.clear();
  }
  return {draw,select,grid,dispose,skillStage,get people(){return people.status},get mirrors(){return mirrors.status()},reset(){effects.reset();mirrors.reset();angle=0;previousRun=null},get chunks(){return route.chunks}};
}
