import {hasPointerLock} from '../../../engine/platform/browser/input.js';
import { Vector3, MathUtils } from 'three';
import { arenaSite, atField, coverDepth, confineStep } from './arena-field.js';
import { setArenaRider } from '../input/arena-look.js';
import { createRideProjectiles } from '../../rides/application/rides-projectiles.js';

const { x: X, z: Z } = arenaSite;
const { sin, cos, max, min, hypot, atan2, exp } = Math;
const { clamp, smoothstep } = MathUtils;
const reach = 65, reload = .96, minHeight = 4.35, maxHeight = 18;
const eyeHeight = 3.64, eyeForward = pitch => .88 + 3.88*smoothstep(pitch,.35,1);
const vector = () => new Vector3();

// The dragon is borrowed from the village. Its position in the driving
// controller is never overwritten by the arena simulation.
export function createArenaDragon({ scene, terrain, camera, walker, canvas, red, enabled }) {
  const fx = createRideProjectiles(scene);
  const held = new Set(), touch = new Map(), look = new Map();
  const p = walker.position, velocity = walker.velocity;
  const muzzle = vector(), target = vector(), chest = vector(), ray = vector(), focus = vector();
  const forward = vector(), direction = vector(), end = vector(), explosion = vector(), rider = vector();
  const hud = document.createElement('div');
  hud.id = 'arena-dragon';
  hud.innerHTML = `
    <style>
      body.dragon-duel :is(#gear,#side,#flight-height,#flight-control,#walker-jump){display:none!important}
      body.round-menu #arena-dragon,body:not(.dragon-duel) #arena-dragon{display:none}
      #arena-dragon{font-size:13px;font-variant-numeric:tabular-nums;color:var(--sand)}
      #arena-dragon .readout,#arena-dragon .legend{position:absolute;padding:8px 12px;border-radius:16px;background:var(--dark);white-space:nowrap}
      #arena-dragon .readout{top:calc(var(--gap) + 69px);left:var(--gap);color:#c0f7e0;letter-spacing:.04em}
      #arena-dragon .legend{bottom:calc(29px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%)}
      #arena[data-spell] #arena-dragon .legend{bottom:calc(105px + env(safe-area-inset-bottom))}
      #arena-dragon .weapons{position:absolute;right:var(--gap);bottom:calc(18px + env(safe-area-inset-bottom));display:grid;grid-template-columns:50px 82px;gap:7px;align-items:center}
      #arena-dragon button{touch-action:none;border:1px solid #a4ead16b;border-radius:50%;background:var(--dark);padding:0;color:#e8fff4;letter-spacing:.02em;height:50px;font-size:13px;user-select:none;-webkit-user-select:none}
      #arena-dragon button[data-active]{box-shadow:inset 0 0 0 2px #a5fbe3}
      #arena-dragon .weapons{grid-template-columns:50px 50px 82px}
      #arena-dragon .weapons .burst{grid-column:3}
      #arena-dragon .weapons :is([data-control=KeyZ],[data-control=KeyB]){border-color:#f8d28e;color:#ffe7b5}
      #arena-dragon .burst{grid-area:1 / 2 / 3 / 3;height:82px;align-self:end;display:grid;align-content:center;justify-items:center;gap:3px;border:1px solid #fde2a3;color:#fff1c7;font-size:15px;font-weight:600;background:radial-gradient(at 42% 10%,#216960,#103e38 65%,#092623);box-shadow:inset 0 0 0 3px #0d2a27,0 3px 18px #0b2d37aa}
      #arena-dragon .burst small{font-size:11px;font-weight:400;color:#c4ffea}
      #arena-dragon .burst[data-loading]{background:conic-gradient(#0f4a42 var(--charge),#0b211ee6 0)}
      #arena-dragon .reticle{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:32px;height:32px;border:1px solid #dbfff380;box-shadow:0 0 3px #051b18b3;border-radius:50%}
      #arena-dragon .reticle[data-lock]{border:2px solid #fddb88;box-shadow:0 0 5px #ac6716, inset 0 0 6px #f8bc63a6}
      #arena-dragon .reticle[data-hit]{outline:2px solid #fff9d0;outline-offset:5px}
      body.dragon-duel .rival-tag[data-target]{border-color:#fddb88;color:#fff6d6;background:#5d3814ed;box-shadow:0 0 0 2px #482910bd,0 0 8px #ffdc7a70}
      body.dragon-duel .rival-tag[data-target]::after{border-top-color:#fddb88}
      @media(max-width:860px),(max-height:520px),(pointer:coarse){#arena-dragon .legend{display:none}}
      @media(max-width:760px),(max-height:500px){
        #arena-dragon .readout{top:calc(var(--gap) + 58px);font-size:11px;padding:6px 9px}
        #arena-dragon .weapons{grid-template-columns:44px 44px 72px;gap:6px}
        #arena-dragon button{height:44px;font-size:12px}
        #arena-dragon .burst{height:72px;font-size:14px}
      }
    </style>
    <div class="readout"></div><div class="reticle" aria-hidden="true"></div>
    <div class="legend">WASD 飞行　空格升 · Q 降　Z 快升 · B 快降　左键或 J 元气炮</div>
    <div class="weapons">
      <button data-control="Space" type="button" aria-label="上升" aria-keyshortcuts="Space">上升</button>
      <button data-control="KeyZ" type="button" aria-label="快升" aria-keyshortcuts="Z">快升</button>
      <button data-control="KeyQ" type="button" aria-label="下降" aria-keyshortcuts="Q">下降</button>
      <button data-control="KeyB" type="button" aria-label="快降" aria-keyshortcuts="B">快降</button>
      <button data-control="KeyJ" type="button" class="burst" aria-label="元气炮" aria-keyshortcuts="J">元气炮<small>就绪</small></button>
    </div>`;
  document.querySelector('#arena').append(hud);
  const controls = [...hud.querySelectorAll('button')];
  const status = hud.querySelector('.readout'), reticle = hud.querySelector('.reticle');
  const fire = hud.querySelector('.burst'), indicator = fire.querySelector('small');
  let token, events, first, queued, lock, shots, hits, height, cooldown, flash, roll, overEdge, gauge;
  const text = (el,value) => { if(el.textContent!==value)el.textContent=value };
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
    document.addEventListener('visibilitychange',clear,capture);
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
    document.body.classList.remove('dragon-duel');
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
    const dy=p.y+eyeHeight-firstTarget.y-1.16,dz=p.z-firstTarget.z;
    const pitch=atan2(dy,dz-eyeForward(0));
    walker.faceView(Math.PI,atan2(dy,dz-eyeForward(pitch)));
    token.group.visible=true;
    document.body.classList.add('dragon-duel');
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
      p.x+=velocity.x*h;p.z+=velocity.z*h;
      const next=height+velocity.y*h;
      height=clamp(next,minHeight,maxHeight);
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
    if(range&&arenaSite.custom)range=max(0,coverDepth(focus,ray.copy(direction).negate(),range)-.2);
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
    return d<.01||coverDepth(from,ray.multiplyScalar(1/d),d)>=d-.025;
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
    const wall=coverDepth(focus,direction,reach);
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
    const depth=coverDepth(from,ray,distance);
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
    if(fx.fire('qi',from,to,impact,track,charging)){
      token.audio?.('qi','fire');
      shots++;cooldown=reload;
    }
  }
  function impact(point){
    if(!enabled())return;
    token.audio?.('qi','impact');
    explosion.copy(point);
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
    move(dt);
    view(dt,time);
    mouth();
    cooldown=max(0,cooldown-dt);flash=max(0,flash-dt);
    fx.update(dt);
    targetAtSight();
    if(canFire&&cooldown===0&&(queued||pressed('mouse')||pressed('KeyJ'))){
      if(!lock)freeAim();
      launch(lock);
    }
    queued=false;
    reticle.toggleAttribute('data-lock',!!lock);
    reticle.toggleAttribute('data-hit',flash>0);
    fire.toggleAttribute('data-loading',cooldown>0);
    const level=Math.round(100*(1-cooldown/reload));
    if(gauge!==level){
      gauge=level;
      fire.style.setProperty('--charge',level+'%');
    }
    text(indicator,cooldown>0?cooldown.toFixed(1)+' 秒':'就绪');
    const info=overEdge?' · 边界':lock?' · 锁定 '+lock.name:'';
    text(status,'神龙　'+height.toFixed(1)+' m'+info);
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
