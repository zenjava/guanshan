import {createVehicleContact} from '../../people/application/vehicle-contact.js';
import {projectileImpact} from '../../../world/village/application/projectile-impact.js';
import {groundContact} from '../../../world/flora/application/vegetation-damage.js';
import { clamp, smoothstep } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import {dragonHud} from '../ui/dragon-hud.js';
import {hasPointerLock,watchVisibility} from '../../../engine/platform/browser/input.js';
import { arenaSite, atField, confineStep, flightCeiling, flightClearance } from './arena-field.js';
import { setArenaRider } from '../input/arena-look.js';
import { createRideProjectiles } from '../../rides/application/rides-projectiles.js';

const { x: X, z: Z } = arenaSite;
const { sin, cos, max, min, hypot, atan2, exp } = Math;
const reach = 65, reload = .96, minHeight = .85, maxHeight = 18;
const bodyClearance = 1.1;
const eyeHeight = 3.64, eyeForward = pitch => .88 + 3.88*smoothstep(pitch,.35,1);
const vector = () => vec3();

// The dragon is borrowed from the village. Its position in the driving
// controller is never overwritten by the arena simulation.
export function createArenaDragon({ scene, terrain, camera, walker, canvas, red, people, enabled, grass }) {
  const bodyContact=people && createVehicleContact(people);
  const fx = createRideProjectiles(scene), impacts=projectileImpact(scene);
  const segment=vector();
  const held = new Set(), touch = new Map(), look = new Map();
  const p = walker.position, velocity = walker.velocity;
  const muzzle = vector(), target = vector(), chest = vector(), ray = vector(), focus = vector();
  const forward = vector(), direction = vector(), end = vector(), explosion = vector(), rider = vector();
  const hud=dragonHud(reload),{controls}=hud;
  let token, events, first, queued, lock, shots, hits, height, cooldown, flash, roll, overEdge;
  const pressed = code => held.has(code)||touch.has(code);
  const latch = (code,on) => {
    if(on) {
      held.add(code);
      if(code==='KeyJ'||code==='mouse')queued=true;
    }else held.delete(code);
  };
  function clear(){
    // A menu can open while one thumb is steering and the other is firing.
    // A captured release must not be delivered to the resumed battle.
    for(const b of controls){
      const id=touch.get(b.dataset.control)?.pointerId;
      if(id!=null&&b.hasPointerCapture(id))b.releasePointerCapture(id);
    }
    for(const id of look.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    held.clear();touch.clear();look.clear();queued=false;
    for(const b of controls)b.removeAttribute('data-active');
  }
  function button(index,down){
    if(index===0)latch('mouse',down);
  }
  function listen(){
    events = new AbortController();
    const capture = {capture:true,signal:events.signal};
    window.addEventListener('keyup',e=>latch(e.code,false),capture);
    window.addEventListener('blur',clear,capture);
    watchVisibility(clear,capture);
    for(const b of controls){
      const code=b.dataset.control;
      b.addEventListener('pointerdown',e=>{
        if(!enabled()||e.button!==0||touch.has(code))return;
        e.preventDefault();b.setPointerCapture(e.pointerId);
        touch.set(code,e);
        b.setAttribute('data-active','');
        if(code==='KeyJ')queued=true;
      },capture);
      if(code==='KeyJ')b.addEventListener('pointermove',e=>{
        const prev=touch.get(code);
        if(prev?.pointerId!==e.pointerId||!enabled())return;
        walker.turn(e.clientX-prev.clientX,e.clientY-prev.clientY);
        touch.set(code,e);
      },capture);
      for(const type of ['pointerup','pointercancel','lostpointercapture']){
        b.addEventListener(type,e=>{
          if(touch.get(code)?.pointerId!==e.pointerId)return;
          touch.delete(code);b.removeAttribute('data-active');
        },capture);
      }
      b.addEventListener('click',e=>{if(!e.detail&&enabled()&&code==='KeyJ')queued=true},capture);
    }
    // arenaLook owns mouse motion (including free-cursor edge turns) and
    // locked clicks. This listener covers swipes and unlocked clicks.
    for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture','pointerleave','wheel']){
      canvas.addEventListener(type,e=>{
        if(!enabled()||hasPointerLock(canvas))return;
        e.stopImmediatePropagation();
        if(e.cancelable)e.preventDefault();
        const mouse=e.pointerType==='mouse',id=e.pointerId;
        if(type==='wheel')return;
        if(type==='pointerdown'){
          canvas.focus({preventScroll:true});
          canvas.setPointerCapture(id);
          // Keep the free mouse capture in the same lifecycle as a swipe.
          // arenaLook handles its motion while it remains captured.
          look.set(id,mouse?null:e);
          if(mouse)button(e.button,true);
        }else if(type==='pointermove'){
          const prev=look.get(id);
          if(prev)walker.turn(e.clientX-prev.clientX,e.clientY-prev.clientY);
          if(prev)look.set(id,e);
        }else{
          if(type==='pointerleave'&&canvas.hasPointerCapture(id))return;
          look.delete(id);
          if(mouse)button(0,false);
        }
      },{...capture,passive:false});
    }
    setArenaRider(canvas,{enabled,button,clear});
  }
  function detach(){
    events?.abort();
    clear();
    setArenaRider(canvas,null);
    fx.reset();
    hud.show(false);
    if(token)token.group.visible=false;
    walker.setFlight(false);
    token=null;
  }
  function start(mount,total){
    token=mount;
    shots=hits=cooldown=flash=roll=0;
    lock=null;overEdge=false;
    height=5.4;
    first=true;
    walker.setFlight(true);
    walker.weaponSocket.parent.visible=false;
    const z=Z+arenaSite.spawn-1.05;
    p.set(X,terrain.ground(X,z)+height,z);
    velocity.set(0,0,0);
    red.create(total);
    const firstTarget=red.people[0].p;
    const dy=p.y+eyeHeight-firstTarget.y-1.16,dz=hypot(p.x-firstTarget.x,p.z-firstTarget.z);
    const pitch=atan2(dy,dz-eyeForward(0));
    walker.faceView(atan2(firstTarget.x-p.x,firstTarget.z-p.z),atan2(dy,dz-eyeForward(pitch)));
    token.group.visible=true;
    hud.show(true);
    clear();listen();step(0,0,false);
  }
  function changeView(code){
    if(code==='KeyV')first=!first;
    if(code==='KeyR')walker.turnBy(Math.PI,0);
  }
  function key(e){
    const code=e.code;
    if(['Tab','KeyP','KeyU','Enter'].includes(code)||e.ctrlKey||e.metaKey||e.altKey)return false;
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat){
      if(code==='KeyV'||code==='KeyR')changeView(code);
      else latch(code,true);
    }
    return true;
  }
  function coverTop(x,z,feet){
    const cover=flightClearance(x,z,bodyClearance,feet);
    return arenaSite.whole ? max(cover,terrain.roofAt(x,z)?.y??-Infinity) : cover;
  }
  function move(dt){
    const down=(a,b)=>Number(pressed(a)||pressed(b));
    const stick=walker.flightStick(),yaw=walker.viewYaw;
    const side=stick.x+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
    const run=stick.y+down('KeyW','ArrowUp')-down('KeyS','ArrowDown');
    const up=Number(down('Space','KeyE')||pressed('KeyZ'))-down('KeyQ','KeyB');
    const boost=down('ShiftLeft','ShiftRight')||hypot(stick.x,stick.y)>.91;
    const speed=(boost?13.2:8.2)/max(1,hypot(side,run));
    const dx=(sin(yaw)*run-cos(yaw)*side)*speed,dz=(cos(yaw)*run+sin(yaw)*side)*speed;
    const dy=up*(down('KeyZ','KeyB')?13.2:boost?8.4:5.6);
    // Bound each substep independently. Holding a diagonal along a flag line
    // keeps the tangential component and never tunnels out at low frame rates.
    const n=Math.ceil(dt*90),h=dt/max(n,1),gain=1-exp(-12*h),rise=1-exp(-9*h);
    overEdge=false;
    for(let j=0;j<n;j++){
      velocity.x+=(dx-velocity.x)*gain;velocity.z+=(dz-velocity.z)*gain;
      velocity.y+=(dy-velocity.y)*rise;
      confineStep(p,velocity,h,1.4);
      const x=p.x+velocity.x*h,z=p.z+velocity.z*h;
      const floor=terrain.ground(x,z);
      const next=height+velocity.y*h;
      const feet=floor+height, ceiling=arenaSite.heaven?flightCeiling(x,z,bodyClearance,feet)-eyeHeight:Infinity;
      if(floor+max(height,next)>=coverTop(x,z,feet)+minHeight && feet<=ceiling){
        p.x=x;p.z=z;
      }else{
        velocity.x=velocity.z=0;
        overEdge=true;
      }
      const ground=terrain.ground(p.x,p.z);
      const lower=clamp(coverTop(p.x,p.z,ground+height)+minHeight-ground,minHeight,maxHeight);
      const upper=arenaSite.heaven?min(maxHeight,flightCeiling(p.x,p.z,bodyClearance,ground+height)-eyeHeight-ground):maxHeight;
      height=clamp(next,lower,upper);
      if(height!==next){velocity.y=0;overEdge=true}
    }
    overEdge=overEdge||!atField(p.x,p.z,-1.41);
    p.y=terrain.ground(p.x,p.z)+height;
    roll+=(clamp(side,-1,1)*.205-roll)*(1-exp(-dt*6));
  }
  function view(dt,time){
    const yaw=walker.viewYaw,pitch=clamp(walker.viewPitch,-.33,1.44);
    if(walker.viewPitch!==pitch)walker.faceView(yaw,pitch);
    const body=token.group;
    body.position.copy(p);
    body.rotation.set(clamp(pitch*.63,-.13,.53),yaw,roll,'YXZ');
    token.pose(dt,time,hypot(velocity.x,velocity.z),velocity.y);
    // The saddle is 1.7 m above the root. Keep the opponent's aim on
    // the seated torso when the mount dives or banks.
    rider.set(0,2.15,.09).applyQuaternion(body.quaternion).add(p);
    forward.set(sin(yaw),0,cos(yaw));
    direction.copy(forward).multiplyScalar(cos(pitch)).setY(-sin(pitch));
    // Move the sight out over the snout as the rider looks straight down.
    // Both cameras share a single sightline through this point.
    focus.copy(p).addScaledVector(forward,eyeForward(pitch));
    focus.y+=eyeHeight;
    let range=first?0:(camera.aspect<.8?16.7:13.2);
    if(range&&(arenaSite.custom||arenaSite.whole))range=max(0,red.clearance(focus,ray.copy(direction).negate(),range)-.2);
    camera.position.copy(focus).addScaledVector(direction,-range);
    camera.position.y=max(camera.position.y,terrain.ground(camera.position.x,camera.position.z)+1.25);
    camera.up.set(0,1,0);
    camera.lookAt(end.copy(focus).addScaledVector(direction,25));
    direction.subVectors(end,camera.position).normalize();
    if(!first)focus.copy(camera.position).addScaledVector(direction,range);
    camera.fov=first?68:60;
    camera.near=.09;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  function mouth(){
    if(token.muzzle){token.muzzle(muzzle);return muzzle}
    return muzzle.set(0,1.91,4.08).applyQuaternion(token.group.quaternion).add(p);
  }
  function clearSight(from,to){
    ray.subVectors(to,from);
    const d=ray.length();
    return d<.01||red.clearance(from,ray.multiplyScalar(1/d),d)>=d-.025;
  }
  function centre(out,enemy){
    out.copy(enemy.p);
    out.y+=1.16-.37*enemy.low;
  }
  function targetAtSight(){
    const previous=lock;
    lock=null;
    let best=Infinity;
    for(const enemy of red.people){
      if(!enemy.hp)continue;
      centre(chest,enemy);
      ray.subVectors(chest,camera.position);
      const depth=direction.dot(ray);
      if(depth<.1||depth>reach)continue;
      const miss=ray.addScaledVector(direction,-depth).length();
      const score=miss/depth*(enemy===previous ? .82 : 1);
      if(score>best||miss>min(2.9,.48+depth*.047))continue;
      if(!clearSight(camera.position,chest)||!clearSight(muzzle,chest))continue;
      best=score;target.copy(chest);lock=enemy;
    }
  }
  function freeAim(){
    const wall=red.clearance(focus,direction,reach);
    const limit=wall<reach?max(0,wall-.04):reach;
    target.copy(focus);
    let d=0;
    while(d<limit){
      const prev=d;
      d=min(d+.68,limit);
      target.copy(focus).addScaledVector(direction,d);
      if(target.y<=terrain.ground(target.x,target.z)){
        // Keep the impact flash on the near surface when the camera is
        // aimed steeply down into the floor.
        let lo=prev,hi=d;
        for(let i=0;i<5;i++){
          const mid=.5*(lo+hi);
          target.copy(focus).addScaledVector(direction,mid);
          if(target.y>terrain.ground(target.x,target.z))lo=mid;
          else hi=mid;
        }
        target.copy(focus).addScaledVector(direction,lo);
        break;
      }
    }
    clipShot(muzzle,target);
  }
  function clipShot(from,to){
    ray.subVectors(to,from);
    const distance=ray.length();
    if(distance<.01)return false;
    ray.multiplyScalar(1/distance);
    const depth=red.clearance(from,ray,distance);
    if(depth>=distance-.002)return false;
    // Stop just outside cover. Splash cannot travel through its far face.
    to.copy(from).addScaledVector(ray,max(0,depth-.04));
    return true;
  }
  function launch(enemy){
    // Freeze the selected opponent per shot. Once released, a turn cannot
    // redirect the orb and a rival ducking behind a wall can still evade it.
    const from=muzzle.clone(),to=target.clone();
    function charging(){return from.copy(muzzle)}
    function track(){
      if(enemy?.hp)centre(to,enemy);
      if(clipShot(from,to))enemy=null;
      return to;
    }
    if(fx.fire('qi',from,to,impact,track,charging,null,sweep)){
      token.audio?.('qi','fire');
      shots++;cooldown=reload;
    }
  }
  function sweep(a,b){
    segment.subVectors(b,a);
    const length=segment.length();
    const wall=red.clearance(a,segment.multiplyScalar(1/length),length);
    const t=Math.min(wall<length-.002?wall/length:Infinity,groundContact(a,b,terrain.ground));
    const cover=impacts.trace(a,b,t);
    const person=people?.trace({kind:'qi',origin:a,direction:segment,distance:length*(cover?.t??1)});
    if(person && (!cover || person.distance<cover.t*length))
      return {t:person.distance/length,person:person.id,direction:segment.clone()};
    return cover;
  }
  function impact(point,contact,radius){
    if(!enabled())return;
    token.audio?.('qi','impact');
    explosion.copy(point);
    if(contact?.person)people.hit({kind:'qi',id:contact.person,point,direction:contact.direction});
    else impacts.hit(point,contact,grass?.(point.x,point.z));
    people?.blast('qi',explosion,radius);
    for(const enemy of red.people){
      if(!enemy.hp)continue;
      centre(chest,enemy);
      const d=chest.distanceTo(explosion);
      if(d>3.18||!clearSight(explosion,chest))continue;
      red.hurt(enemy,d<1.46?100:d<2.35?66:36);
      hits++;flash=.17;
    }
  }
  function step(dt,time,canFire){
    const body=token.group;
    if(dt>0)bodyContact?.before(body.position,body.rotation.y,-body.rotation.x,body.rotation.z);
    move(dt);
    view(dt,time);
    if(dt>0)bodyContact?.after('dragon',body.position,body.rotation.y,-body.rotation.x,body.rotation.z);
    mouth();
    cooldown=max(0,cooldown-dt);flash=max(0,flash-dt);
    fx.update(dt);
    targetAtSight();
    if(canFire&&cooldown===0&&(queued||pressed('mouse')||pressed('KeyJ'))){
      if(!lock)freeAim();
      launch(lock);
    }
    queued=false;
    hud.display(lock,flash,cooldown,height,overEdge);
  }
  return {
    step,start,key,changeView,clear,detach,rider,
    get lockId(){return lock?.id},
    get token(){return token},
    get first(){return first},
    get status(){
      return {height,shots,hits,queued,projectiles:fx.count,cooldown,edge:overEdge,lock:lock?.id||null};
    }
  };
}
