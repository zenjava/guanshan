import { marineForms, marineRange } from '../../characters/domain/marine-forms.js';
import { clamp, lerp, smoothstep } from '../../../engine/core/scalars.js';
import { vec3, unitRotation } from '../../../engine/spatial/coordinates.js';
import {bindKeyboard,watchFocus,bindPointers,focusCanvas,isHidden} from '../../../engine/platform/browser/input.js';
import {claimSurface} from '../../../engine/presentation/scene-surface.js';
import {windLines} from '../rendering/wind-lines.js';
import {SKY_HEIGHT,createAether} from '../rendering/sky-aether.js';
import {skyHud} from '../ui/sky-hud.js';
import {skyCity} from './sky-city.js';
import {skyPilot} from './sky-pilot.js';
import {createVisitor} from '../../player/rendering/walker-visitor.js';
import {createVehicleContact} from '../../people/application/vehicle-contact.js';
import {CLOUD_LINE} from '../domain/sky-boundaries.js';

const {PI,hypot,sin,cos,atan2,min,max,abs}=Math;
const V = vec3;
const duration=19.16,approach=16.76,ramp=2.42;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

// The integral of a smoothstep velocity ramp gives zero acceleration at both
// joins. Evaluate at visible wall time so low FPS cannot stretch a 20 s trip.
function progress(t){
  const rise=f=>ramp*f*f*f*(1-.5*f);
  if(t<ramp)return rise(max(0,t/ramp))/(approach-ramp);
  if(t<=approach-ramp)return (t-.5*ramp)/(approach-ramp);
  return 1-rise(max(0,(approach-t)/ramp))/(approach-ramp);
}
export function createSkyJourney({canvas,camera,renderer,scene,render,flight,rides,walker,terrain,people,gear,drawLow,onFinish}){
  const contact=people && createVehicleContact(people);
  let releaseSurface;
  const startAt=V(),originEye=V(),originQuat=unitRotation(),local=V(),world=V(),aim=V(),wind=V(1.9,0,.57);
  const held=new Set(),touch=new Set(),taps=new Set(),contacts=new Map();
  const pilot=skyPilot(terrain),linkFrom=V(),clearOfIsland=V(),blendEye=V(),blendQuat=unitRotation();
  const input={side:0,forward:0,run:false,sprint:false,attack:false,dodge:false,cast:false};
  let sky,city,cloudHero,streaks,hud,leg='off',dragon=null,mount,restore;
  let departure=0,hiddenAt=null,seconds=0,arrival=null;
  let guided=false,span=duration,runTime=approach,entryTime=0,exitTime=0,relocate=false,crossingHeight=0;
  let holdFraction=0,returnCrest=0;
  let tiltFrom=0,linkedYaw=0,linkedFace=0,viewAngle=0,viewPitch=0,blendFov=0,blendAge=0;
  let heading=0,originFov=0,altitude=0,velocity=0,stickX=0,stickY=0,far=7200,clock=0;
  let pinch=null,enterCS=false,offsetYaw=0,offsetPitch=0;
  const active=()=>leg!=='off';
  let queuedSpell;
  function reset(){
    queuedSpell=undefined;
    city?.cancelStaffInput();
    held.clear();touch.clear();taps.clear();contacts.clear();pinch=null;
    stickX=stickY=0;hud?.release();
  }
  const stick=(x,y)=>{stickX=x;stickY=y};
  function press(action,down,cancelled=false){
    if(leg==='city'&&(action==='attack'||action==='trigger')&&city.staffTrigger(action,down,cancelled))return;
    if(down){touch.add(action);taps.add(action)}else touch.delete(action);
  }
  let suspendedAt=null;
  function clearSkillInput(pausing){
    if(pausing)suspendedAt=performance.now();
    else if(suspendedAt!=null){
      departure+=Math.max(0,performance.now()-suspendedAt);
      suspendedAt=null;
    }
    for(const id of contacts.keys()){
      if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    }
    reset();
    if(leg==='city')city.clearSkillInput();
  }
  function castSkill(id){
    if(leg!=='city'||city.skillContext!=='fight')return false;
    queuedSpell=typeof id==='string'?id:undefined;
    taps.add('cast');
    return true;
  }
  function begin(now){
    departure=now;hiddenAt=isHidden()?now:null;
  }
  // Survey the takeoff and return corridors once per leg. A low hover
  // on the other side of the ski ridge must not fly through the mountain
  // when returning to the original X/Z. Include temple and village roofs.
  function crest(from,x,z){
    const n=Math.ceil(hypot(x-from.x,z-from.z)/6);
    if(n<2)return 0;
    let peak=0;
    for(let i=0;i<=n;i++){
      const u=lerp(from.x,x,i/n),v=lerp(from.z,z,i/n);
      peak=max(peak,terrain.ground(u,v),terrain.roofAt(u,v)?.y??0);
    }
    return peak>75?peak+(dragon?42:28):0;
  }
  function chartAscent(from){
    holdFraction=0;
    if(from.y>=CLOUD_LINE)return;
    const peak=crest(from,0,102);
    if(peak<=from.y)return;
    // Invert the existing vertical curve. Only lateral travel is delayed,
    // so the 19.16 s full ascent keeps its original timing and velocity.
    const need=(peak-from.y)/(SKY_HEIGHT+13-from.y);
    let lo=0,hi=.5;
    for(let i=0;i<11;i++){
      const mid=(lo+hi)*.5;
      if(progress(mid*approach)<need)lo=mid;else hi=mid;
    }
    holdFraction=hi;
  }
  function start(onDragon=false){
    if(active()||(!onDragon&&!flight.active))return false;
    const now=performance.now();
    dragon=onDragon?rides.suspend():null;
    if(onDragon&&!dragon)return false;
    const state=dragon||flight.state;
    heading=state.heading;startAt.copy(dragon?dragon.position:state);
    world.copy(startAt);viewAngle=heading;viewPitch=.29;
    originEye.copy(camera.position);originQuat.copy(camera.quaternion);originFov=camera.fov;
    far=camera.far;
    mount=dragon?dragon.group:flight.model;
    restore=dragon?dragon.resume:flight.suspendForArena();
    if(!dragon)walker.setFlight(true);
    else mount.visible=true;
    releaseSurface=claimSurface('skyward');
    focusCanvas(canvas);
    reset();
    hud??=skyHud(action,stick,press);
    leg='ascent';seconds=offsetYaw=offsetPitch=velocity=0;arrival=null;enterCS=false;
    guided=false;span=duration;runTime=approach;entryTime=exitTime=0;
    chartAscent(startAt);returnCrest=0;
    altitude=startAt.y;
    hud.view(leg,!!dragon);
    begin(now);
    return true;
  }
  function load(t){
    if(!sky&&(t>=.16||startAt.y>760)){
      sky=createAether(renderer,scene.environment,terrain.ground);
      streaks=windLines(sky.scene,reduced);
      cloudHero=createVisitor({floorAt:()=>0,onRoof:true});
      cloudHero.group.visible=false;
      sky.scene.add(cloudHero.group);
    }else if(!city&&t>=3.9){
      city=skyCity({scene:sky.scene,camera,renderer,hud,input,reset,returnHome,gear,pick:render.pick});
    }else if(city&&t>4.1)city.warm();
  }
  function captureView(){
    blendEye.copy(camera.position);
    blendQuat.copy(camera.quaternion);
    blendFov=camera.fov;
    blendAge=reduced?1:0;
  }
  // Hover is live flight. Do not pause the cloud, rider or camera clocks.
  function hover(fromCity=false){
    if(!active()||leg==='hover')return;
    if(fromCity){
      world.set(0,SKY_HEIGHT,111);
      city.done();
      blendAge=1;
    }else captureView();
    reset();
    leg='hover';altitude=world.y;velocity=0;
    pilot.start(camera,mount.rotation.y,!!dragon,fromCity);
    if(!fromCity){
      viewAngle=pilot.state.yaw;
      viewPitch=pilot.state.pitch;
    }
    hud.view(leg,!!dragon);
    begin(performance.now());
    focusCanvas(canvas);
  }
  // A new leg starts at the current position, even after a long lateral
  // excursion. Finish horizontal travel below the islands or above the roofs.
  function connect(up){
    captureView();
    linkFrom.copy(world);
    const horizontal=hypot(world.x-(up?0:startAt.x),world.z-(up?102:startAt.z));
    const gap=abs((up?SKY_HEIGHT+13:startAt.y)-world.y);
    const corridor=pilot.corridor(world,clearOfIsland);
    relocate=up&&world.y>SKY_HEIGHT-1000&&horizontal>17;
    crossingHeight=corridor==='below'?SKY_HEIGHT-138:SKY_HEIGHT+103;
    entryTime=relocate?max(.8,abs(world.y-crossingHeight)/415):!up&&corridor==='edge'?1.65:0;
    exitTime=relocate?1.32:0;
    runTime=max(.72,gap/(up?598:921),horizontal/(up?205:289));
    returnCrest=0;
    if(up)chartAscent(world);
    else{
      returnCrest=crest(world,startAt.x,startAt.z);
      if(returnCrest){
        // Climb in place if needed, cross the mountain, then descend at
        // the same point the pilot left. Each vertical join is stationary.
        returnCrest=max(returnCrest,startAt.y+9);
        if(world.y<returnCrest)entryTime=max(entryTime,.5,(returnCrest-world.y)/433);
        runTime=max(.75,(world.y-returnCrest)/921,horizontal/289);
        exitTime=max(.58,(returnCrest-startAt.y)/486);
      }
    }
    span=entryTime+runTime+exitTime+(up?duration-approach:0);
    linkedFace=mount.rotation.y;linkedYaw=viewAngle;tiltFrom=viewPitch;
    leg=up?'ascent':'return';
    seconds=offsetYaw=offsetPitch=0;guided=true;
    reset();hud.view(leg,!!dragon);
    begin(performance.now());
    focusCanvas(canvas);
  }
  function returnHome(cs=false){
    if(!active()||leg==='return')return;
    if(cs){
      // Enter the arena during the same user gesture for browser pointer lock.
      if(leg==='city')city.done();
      enterCS=true;finishJourney(clock);return;
    }
    if(leg==='city'){hover(true);return}
    connect(false);
  }
  function finishJourney(time,transfer=null){
    if(mount.parent!==scene)scene.add(mount);
    if(cloudHero)cloudHero.group.visible=false;
    streaks?.(local,time,0);
    reset();hud.hide();
    releaseSurface();
    leg='off';velocity=0;
    camera.far=far;camera.near=.095;camera.up.set(0,1,0);
    walker.position.copy(transfer?world:startAt);
    restore(time,transfer);restore=null;
    camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;
    focusCanvas(canvas);
    const via=!!dragon;dragon=null;
    onFinish(enterCS,via,!!transfer);
  }
  function action(id){
    if(leg==='city')city.action(id);
    else if(id==='back')returnHome();
    else if(id==='hover')hover();
    else if(leg==='hover'&&id==='look')pilot.look();
    else if(leg==='hover'&&id==='ascend')connect(true);
  }
  function key(e){
    if(!active()||e.ctrlKey||e.metaKey||e.altKey||e.code==='KeyU')return;
    const code=e.code;
    e.stopImmediatePropagation();
    if(code==='Tab'||((code==='Enter'||code==='Space')&&e.target.closest?.('#cloud-city button')&&e.type==='keydown'))return;
    e.preventDefault();
    if(leg==='city'&&city.phase==='fight'&&code==='KeyJ'&&
       (e.repeat||city.staffTrigger(code,e.type==='keydown')))return;
    if(e.type==='keyup'){held.delete(code);return}
    if(e.repeat)return;
    if(leg==='city'){
      held.add(code);
      const act={KeyJ:'attack',KeyK:'dodge',KeyL:'cast',KeyY:'cast',Space:'dodge'}[code];
      if(act)taps.add(act);
      city.hotkey(code);return;
    }
    if(code==='KeyV'||code==='Escape'){returnHome();return}
    if(code==='KeyX'||code==='KeyP'){
      if(leg==='hover'){reset();pilot.stop()}else hover();
      return;
    }
    if(leg!=='hover'&&['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyF','KeyQ','KeyZ','KeyB'].includes(code))hover();
    if(leg!=='hover'&&(code==='Space'||code==='KeyE')){hover();return}
    held.add(code);
    if(leg==='hover'){
      if(code==='KeyF')pilot.look();
      if((e.shiftKey||held.has('ShiftLeft')||held.has('ShiftRight'))&&(held.has('Space')||held.has('KeyE')))connect(true);
    }
  }
  function gather(){
    const has=(...keys)=>+keys.some(k=>held.has(k));
    const x=stickX+has('KeyD','ArrowRight')-has('KeyA','ArrowLeft');
    const y=stickY+has('KeyW','ArrowUp')-has('KeyS','ArrowDown');
    const r=max(1,hypot(x,y));
    input.side=x/r;input.forward=y/r;
    input.sprint=!!has('ShiftLeft','ShiftRight','Space');
    input.run=input.sprint||hypot(stickX,stickY)>.91;
    input.attack=!!has('KeyJ')||touch.has('attack')||taps.has('attack');
    input.trigger=touch.has('trigger')||taps.has('trigger');
    input.dodge=taps.has('dodge');input.cast=queuedSpell||!!has('KeyL','KeyY')||touch.has('cast')||taps.has('cast');
    queuedSpell=undefined;
    taps.clear();
  }
  bindKeyboard({release:key});
  watchFocus(reset,hidden=>{
    if(!active()||suspendedAt!=null)return;
    reset();
    const now=performance.now();
    if(hidden)hiddenAt=now;
    else if(hiddenAt!==null){departure+=now-hiddenAt;hiddenAt=null}
  });
  function pointer(e){
    if(!active()||e.target!==canvas)return;
    if(e.cancelable)e.preventDefault();
    e.stopImmediatePropagation();
    if(e.type==='wheel'){
      const k=Math.exp(clamp(e.deltaY*.001,-.25,.25));
      if(leg==='city')city.magnify(k);
      if(leg==='hover')pilot.zoom(k);
      return;
    }
    if(e.type==='pointerdown'){
      focusCanvas(canvas);canvas.setPointerCapture(e.pointerId);
      const aim=leg==='city'&&city.interactive;
      if(aim&&e.button===2){city.action('aim');return}
      // A walk-mode drag steers the camera. Commit a click on release so
      // looking around never spends an arrow, a round or a sword cooldown.
      const shoot=aim&&e.button===0&&e.pointerType==='mouse';
      const staff=shoot&&city.staffTrigger(e.pointerId,true);
      if(shoot&&!staff&&city.phase==='fight')press('trigger',true);
      contacts.set(e.pointerId,{x:e.clientX,y:e.clientY,staff,click:shoot&&!staff&&city.phase==='walk',travel:0});
      return;
    }
    if(e.type==='pointermove'){
      const prev=contacts.get(e.pointerId);if(!prev)return;
      const x=e.clientX-prev.x,y=e.clientY-prev.y;
      prev.x=e.clientX;prev.y=e.clientY;
      prev.travel+=hypot(x,y);
      if(prev.staff&&city.phase==='walk'&&(prev.travel>=5||contacts.size>1))
        city.staffTrigger(e.pointerId,false,true);
      if(contacts.size>1){
        const [a,b]=contacts.values(),r=max(1,hypot(a.x-b.x,a.y-b.y));
        a.click=b.click=false;
        if(pinch&&leg==='city')city.magnify(pinch/r);
        if(pinch&&leg==='hover')pilot.zoom(pinch/r);
        pinch=r;
      }else if(leg==='city')city.drag(x,y);
      else if(leg==='hover')pilot.drag(x,y);
      else{offsetYaw-=x*.006;offsetPitch=clamp(offsetPitch+y*.004,-1.1,1.1)}
      return;
    }
    if(e.type==='pointerup'||e.type==='lostpointercapture'||e.type==='pointercancel'){
      const prev=contacts.get(e.pointerId);
      if(prev?.staff){
        const dragged=city.phase==='walk'&&prev.travel+hypot(e.clientX-prev.x,e.clientY-prev.y)>=5;
        city.staffTrigger(e.pointerId,false,e.type!=='pointerup'||dragged);
      }
      if(e.type==='pointerup'&&prev?.click&&prev.travel+hypot(e.clientX-prev.x,e.clientY-prev.y)<5)
        press('trigger',true);
      if(e.pointerType==='mouse'&&!prev?.staff)press('trigger',false);
      contacts.delete(e.pointerId);pinch=null;
    }
  }
  bindPointers(window,pointer,['dblclick','contextmenu','wheel']);
  function renderAir(t,dt){
    sky.update(camera,t,altitude>9770);
    render(camera,sky.scene);
  }
  function cityFrame(t,dt){
    gather();
    city.backdrop(dt,t,false);
    city.update(dt,t);
    walker.position.copy(city.position);walker.position.y+=SKY_HEIGHT;
    altitude=walker.position.y;velocity=0;
    renderAir(t,dt);
  }
  const turn=(a,b,f)=>a+atan2(sin(b-a),cos(b-a))*f;
  function heightAt(s,up){
    const f=progress(clamp((s-entryTime)/runTime,0,1)*approach);
    if(!up&&returnCrest){
      const top=max(linkFrom.y,returnCrest);
      if(s<entryTime)return lerp(linkFrom.y,top,smoothstep(s,0,entryTime));
      return lerp(top,returnCrest,f)+(startAt.y-returnCrest)*smoothstep(s,entryTime+runTime,span);
    }
    if(!up)return lerp(linkFrom.y,startAt.y,f);
    const gate=SKY_HEIGHT+13,end=span-duration+approach;
    // Cross below the rocks if hovering underneath an island, otherwise
    // cross above the skyline. Always approach the gate from the south.
    const peak=relocate?lerp(linkFrom.y,crossingHeight,smoothstep(s,0,entryTime))+
      (gate-crossingHeight)*smoothstep(s,end-exitTime,end):lerp(guided?linkFrom.y:startAt.y,gate,f);
    return peak-13*smoothstep(s,end,span);
  }
  function travel(t,dt){
    const inVillage=mount.parent===scene;
    if(inVillage)contact?.before(world,mount.rotation.y,-mount.rotation.x,mount.rotation.z);
    const up=leg==='ascent',free=leg==='hover',s=seconds;
    let angle=0,finish=0,swing=0,speed=0,bank=0,slope=0;
    const end=span-duration+approach;
    if(free){
      gather();
      const rise=held.has('KeyZ')||touch.has('fastRise'),sink=held.has('KeyB')||touch.has('fastDown');
      const vertical=Number(held.has('Space')||held.has('KeyE')||touch.has('rise')||rise)-
        Number(held.has('KeyQ')||touch.has('lower')||sink);
      const fast=held.has('ShiftLeft')||held.has('ShiftRight')||touch.has('boost');
      const p=pilot.update(dt,world,startAt,input,vertical,fast,rise||sink);
      if(p.enterLow){
        finishJourney(t,{position:world,heading:p.heading,yaw:p.yaw,pitch:p.pitch,zoom:p.zoom,
          motion:p.velocity,keys:[...held],bank:p.bank,slope:p.slope,fov:camera.fov,
          lower:held.has('KeyQ')||held.has('KeyB'),fast:held.has('KeyB')});return;
      }
      altitude=world.y;velocity=p.climb;angle=p.heading;
      viewAngle=p.yaw;viewPitch=p.pitch;speed=p.info.speed;
      bank=p.bank;slope=p.slope;
    }else{
      const u=clamp((s-entryTime)/runTime,0,1);
      finish=up?smoothstep(s,end,span):0;
      altitude=heightAt(s,up);
      velocity=(heightAt(s+.005,up)-heightAt(s-.005,up))*100;
      if(guided){
        const drift=up?smoothstep(u,max(.01,holdFraction),relocate?1:.80):smoothstep(u,.20,.94);
        const exit=!up&&entryTime>0?smoothstep(s,0,entryTime):0;
        const x=lerp(linkFrom.x,clearOfIsland.x,exit),z=lerp(linkFrom.z,clearOfIsland.z,exit);
        world.set(lerp(x,up?0:startAt.x,drift),altitude,lerp(z,up?102:startAt.z,drift)-43*finish);
        const face=smoothstep(s,0,min(span*.83,3.15));
        angle=turn(linkedFace,up?PI:heading,face);
        swing=up?smoothstep(s,end-2.5,end+.65):0;
        viewAngle=turn(linkedYaw,up?PI:heading,face)+offsetYaw*(1-finish);
        viewPitch=clamp(lerp(tiltFrom,up?.44-.24*swing:.87,face)+offsetPitch*(1-finish),-.87,1.49);
      }else{
        const drift=smoothstep(s,max(2,approach*holdFraction),approach-.06);
        world.set(lerp(startAt.x,0,drift),altitude,lerp(startAt.z,102,drift)-43*finish);
        angle=turn(heading,PI,smoothstep(s,.32,5.6));
        const orbit=reduced?0:sin(PI*smoothstep(s,1,16.6));
        swing=smoothstep(s,13.1,17.35);
        viewAngle=angle+orbit*1.18+offsetYaw*(1-finish);
        viewPitch=clamp(.29+.46*orbit-.09*swing+offsetPitch*(1-finish),-.92,1.35);
      }
    }
    const fast=smoothstep(abs(velocity),5,640);
    if(!free){
      bank=fast*.053*sin(t*1.48);slope=fast*(up?.315:-.194);
      speed=fast*(dragon?40:46);
    }
    const high=altitude>CLOUD_LINE;
    local.copy(world);
    if(high)local.y-=SKY_HEIGHT;
    const source=high?sky.scene:scene;
    if(inVillage&&!high)contact?.after(dragon?'dragon':walker.unaidedFlight?'flyer':'sword',world,angle,slope,bank);
    if(mount.parent!==source)source.add(mount);
    mount.position.copy(local);mount.rotation.set(-slope,angle,bank,'YXZ');
    walker.position.copy(world);
    if(high&&!dragon&&!cloudHero.group.visible){
      cloudHero.appearance.select(walker.avatar);
      cloudHero.appearance.transform(walker.animal);
    }
    if(cloudHero)cloudHero.group.visible=high&&!dragon;
    if(dragon){
      mount.visible=true;
      dragon.pose(dt,t,speed,velocity);
    }else{
      flight.animateMount(dt,t,free?speed:fast*65,3,speed);
      if(high)cloudHero.fly(dt,local,angle,bank,slope,speed,wind,!flight.ridingCloud&&walker.unaidedFlight);
      else walker.flyPose(dt,world,angle,bank,slope,speed,flight.ridingCloud);
    }
    const range=(dragon?13.4:5.05)+(dragon?2.6:1.05)*fast;
    const form=dragon?null:marineForms[walker.animal];
    const d=max(marineRange(form,camera.aspect),lerp(range*(camera.aspect<.81?1.18:1),4.9,finish)*(free?pilot.state.zoom:1));
    aim.copy(local);aim.y+=form ? form.lift+(high?0:walker.marineLift) : lerp(dragon?1.89:1.04,1.26,swing);
    const yaw=viewAngle,pitch=viewPitch;
    camera.position.set(aim.x-d*sin(yaw)*cos(pitch),aim.y+d*sin(pitch),aim.z-d*cos(yaw)*cos(pitch));
    camera.up.set(0,1,0);camera.lookAt(aim);
    camera.fov=lerp(camera.aspect<.81?66:52,72,fast);
    camera.near=high?lerp(.76,.094,smoothstep(finish,.45,.97)):lerp(.094,.55,smoothstep(altitude,180,1200));
    camera.far=high?96000:max(far,8200);
    // Start and end on the original camera. Never interpolate across the two
    // coordinate frames at the low cloud layer (a 10,000 m translation).
    const into=free||guided?0:1-smoothstep(s,.017,1.06);
    const out=leg==='return'?1-smoothstep(span-s,0,min(.92,span*.24)):0;
    if(!high&&(into>0||out>0)){
      const f=max(into,out);
      camera.position.lerp(originEye,f);camera.quaternion.slerp(originQuat,f);camera.fov=lerp(camera.fov,originFov,f);
    }
    if((free||guided)&&blendAge<1){
      blendAge=min(1,blendAge+dt/.36);
      const f=1-smoothstep(blendAge,0,1);
      if(abs(camera.position.y-blendEye.y)<200){
        camera.position.lerp(blendEye,f);camera.quaternion.slerp(blendQuat,f);camera.fov=lerp(camera.fov,blendFov,f);
      }
    }
    if(!high&&altitude<terrain.ground(world.x,world.z)+d*5+55){
      const eye=camera.position;
      const floor=terrain.ground(eye.x,eye.z)+.7;
      if(eye.y<floor){eye.y=floor;camera.lookAt(aim)}
    }
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const cover=altitude-CLOUD_LINE;
    const cloud=smoothstep(cover,-330,-81)*(1-smoothstep(cover,58,425));
    const dock=dragon?smoothstep(finish,.78,.995)*.87:0;
    hud.flight(altitude,velocity,max(0,span-s),free?0:max(cloud,dock),up,free?pilot.state.info:null);
    if(high){
      streaks(local,t,fast*Math.sign(velocity));
      city?.backdrop(dt,t,altitude>9650);
      renderAir(t,dt);
    }else drawLow(dt);
  }
  function update(dt,time){
    if(isHidden())return;
    clock=time;
    if(leg!=='city'||!city.overlay)gear.tick(dt);
    if(leg==='city'){cityFrame(time,dt);return}
    const wall=max(0,(performance.now()-departure)*.001);
    if(leg!=='hover')seconds=min(span,wall);
    load(max(seconds,wall));
    if(leg==='return'&&wall>=span){finishJourney(time);return}
    if(leg==='ascent'&&wall>=span){
      if(!city)load(duration);
      leg='city';mount.visible=false;cloudHero.group.visible=false;streaks(local,time);
      camera.far=96000;camera.near=.095;camera.up.set(0,1,0);
      city.stand(walker.avatar,walker.animal);cityFrame(time,dt);
      arrival=(performance.now()-departure)*.001;
      return;
    }
    travel(time,dt);
  }
  return {start,update,key,reset,get active(){return active()},get climb(){return velocity},
    clearSkillInput,castSkill,
    selectAvatar(id, animal) {
      if (leg==='city') city.selectAvatar(id,animal);
      else if (cloudHero) {
        cloudHero.appearance.select(id);
        cloudHero.appearance.transform(animal);
      }
    },
    forEachSkillEnemy(stage,visit) {
      if (leg==='city' && stage===sky.scene) city.forEachSkillEnemy(visit);
    },
    lightningTarget(stage, from, damage, excluded, range) {
      return leg === 'city' && stage === sky.scene ? city.lightningTarget(from, damage, excluded, range) : null;
    },
    castBlade(index){if(leg==='city'&&city.interactive)city.action('art-'+index)},
    get skillContext(){
      if(leg==='city')return city.skillContext;
      return active()&&mount?.parent?(mount.parent===scene?'ascent':'highflight'):'';
    },
    get skillStage(){
      if(leg==='city')return {scene:sky.scene,camera,people:city.people,
        origin:city.phase==='walk'?city.position:null,stormOrigin:city.interactive?city.position:null,
        formAction:city.interactive?city.formAction:null,
        actor:city.interactive?city.skillModel:null,lift:1.15,range:13,castPalm:city.castPalm};
      return {scene:mount.parent,camera,origin:local,lift:dragon?2.16:1.15,range:17,follow:true,freePitch:true,
        castPalm:mount.parent===scene?walker.castPalm:cloudHero?.castPalm};
    },
    get footsteps(){return leg==='city'?city.footsteps:-1},
    get status(){
    return {active:active(),phase:leg,seconds,arrival,altitude,velocity,dragon:!!dragon,
      layer:leg==='off'?'off':altitude>CLOUD_LINE?'sky':'village',
      ...(leg==='city'?city.status:{position:{x:world.x,y:world.y,z:world.z},remaining:leg==='hover'?null:max(0,span-seconds)}),
      ...(leg==='hover'?{...pilot.state.info,yaw:viewAngle,pitch:viewPitch}:{}),
    };
  }};
}
