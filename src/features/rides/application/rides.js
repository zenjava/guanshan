import {vegetationDamage} from '../../../world/flora/application/vegetation-damage.js';
import {createVehicleContact} from '../../people/application/vehicle-contact.js';
import {bindKeyboard,watchFocus} from '../../../engine/platform/browser/input.js';
import {createRideModel as motorcycle} from '../rendering/ride-motorcycle.js';
import {createRideModel as horse} from '../rendering/ride-horse.js';
import {createRideModel as dragon} from '../rendering/ride-dragon.js';
import {isLake,lake} from '../../../world/water/domain/watershed.js';
import {createRideModel as tank} from '../rendering/ride-tank.js';
import {createRideModel as car} from '../rendering/ride-car.js';
import {createRideModel as jet} from '../rendering/ride-jet.js';
import {createJetField} from './ride-jet-drive.js';
import {createRideHunt} from './rides-hunt.js';
import {createArmament} from './rides-armament.js';
import {createRideProjectiles} from './rides-projectiles.js';
import {rideTypes,rideDrive,rideGround} from './rides-drive.js';
import {createRider} from '../rendering/rides-rider.js';
import {rideUI} from '../ui/rides-ui.js';
import {rideCamera} from '../rendering/rides-camera.js';
import {rideWake} from '../rendering/rides-wake.js';
import {rideSound} from '../audio/rides-sound.js';
import {rideContact} from '../rendering/rides-contact.js';
import {createJetWrecks} from '../rendering/ride-jet-wreck.js';
import {createJetEgress,jetEgressDuration} from '../rendering/ride-jet-egress.js';
import {jetEgressLanding} from './ride-jet-egress.js';

const makers={motorcycle,horse,dragon,tank,car,jet};
export const rideIds=Object.keys(makers);
const clamp=x=>Math.max(-1,Math.min(1,x));

export function createRides({scene,camera,walker,terrain,canvas,air,notice,boost,onExit,audioWorld,wildlife,birds,people,arena,water}){
  const plants=vegetationDamage(scene);
  const bodyContact=people && createVehicleContact(people);
  const ground=rideGround(terrain,walker,plants,scene),cache=new Map();
  let previousTank;
  const keys=new Set(),touch=new Set();
  let ui,driver,current,restore,origin,heading,back,waiting,ascent,cancelSelection;
  let selected=rideIds[0],stickX=0,stickY=0,picking=false;
  const input={steer:0,throttle:0,boost:false,lift:0,fastLift:false,brake:false,autoland:false};
  const active=()=>!!current&&!ascent;
  const lens=rideCamera(camera,canvas,walker,ground,active,action);
  const wake=rideWake(scene,ground,air);
  const sound=rideSound(audioWorld);
  let contact,field,arms,hunt,homeDragon,wrecks,blast,pilot;
  const pressed=(a,b)=>keys.has(a)||keys.has(b)||touch.has(a)||touch.has(b);
  const focus=()=>canvas.focus({preventScroll:true});
  function clear(){
    keys.clear();touch.clear();stickX=stickY=0;
    lens.clear();ui?.reset();wake.reset();
  }
  function makeUI(){
    ui??=rideUI({
      choose,action,go:()=>start(selected),exit:()=>request('exit'),swap:()=>request('swap'),cloud,
      press(k,on){if(on)touch.add(k);else touch.delete(k)},
      stick(x,y){stickX=x;stickY=y},
    });
    hunt??=createRideHunt({wildlife,birds,terrain,camera,walker});
    arms??=createArmament({scene,ground,camera,hunt,sound,lens,ui,people});
  }
  function model(id){
    if(!cache.has(id)){
      const obj=makers[id]();
      obj.group.visible=false;
      cache.set(id,obj);
    }
    return cache.get(id);
  }
  function place(id){
    const spec=rideTypes[id];
    // The forecourt is a narrow, walled pedestrian terrace. Start on the
    // existing access road, beside the fields below the steps, instead of
    // clipping the guide or leaving a wide vehicle trapped on the terrace.
    const viaLane=id!=='jet'&&origin.x> -17&&origin.x<12&&origin.z> -11&&origin.z<13;
    const spawn=ground.spawn(spec,viaLane?{x:-14,z:31.77}:origin,viaLane?1.54:heading);
    if(!spawn)return null;
    const {state,update,footfalls}=rideDrive(id,ground,spawn);
    if(id==='dragon')state.groundHeight=ground.at;
    return {state,update,footfalls,spec,viaLane,offset:spawn.offset,model:model(id)};
  }
  function bind(next,menu,rejoin){
    if(menu||next!==current)sound.stop();
    clear();
    waiting=null;
    if(current)current.model.group.removeFromParent();
    selected=next.state.id;
    picking=menu;
    current=next;
    const {model,spec,state}=next;
    if(model.seat&&!picking)driver??=createRider();
    driver?.fit(menu?null:model,selected);
    scene.add(model.group);
    contact??=rideContact();
    if(!contact.mesh.parent)scene.add(contact.mesh);
    model.group.visible=true;
    lens.begin(spec,state,menu,rejoin);
    if(selected==='jet')field??=createJetField(scene,ground);
    if(field)field.visible=selected==='jet';
    if(!menu&&selected!=='dragon')homeDragon=null;
    // A borrowed dragon can return to either the hunt or the village.
    // Commit the route only on departure, never when browsing previews.
    if(!menu){
      const route=homeDragon?'#dragon-hunt':'#'+selected;
      if(location.hash!==route)history.replaceState(null,'',route);
    }
    ui.show(selected,menu,next.viaLane,!!homeDragon);
    if(menu)arms.reset();
    else arms.bind(next,!!homeDragon);
    focus();
    update(0);
    if(!menu&&selected!=='jet'&&next.offset>2.5)ui.hint('已移到附近空地 · '+Math.round(next.offset)+' 米');
    else if(!menu&&next.viaLane)ui.hint('田边村道 · 番仔楼下',1.85);
    if(!menu)next.viaLane=false;
  }
  function enter(id,menu){
    if(!walker.active||ascent||!rideIds.includes(id))return false;
    if(!current){
      if(walker.airborne){notice?.('请先落地再选择载具');return false}
      origin=walker.position.clone();heading=walker.heading;
      restore=walker.rememberView();
      makeUI();
    }
    const next=picking&&selected===id?current:back?.state.id===id?back:place(id);
    if(!next){
      if(current)ui.hint('附近空间较窄，请选用较小的载具');
      else {notice?.('附近没有合适的空地');restore=null}
      return false;
    }
    if(!current){
      walker.setFlight(true);
      walker.weaponSocket.parent.visible=false;
    }
    if(!menu){restore=null;back=null;cancelSelection=null}
    bind(next,menu);
    return true;
  }
  function start(id=selected){
    if(!rideIds.includes(id))return false;
    if(active()&&!picking){
      if(id===selected)return true;
      if(current.state.flying||current.state.crash)return false;
      origin=(selected==='jet'?field.userData.exit:current.state.position).clone();heading=current.state.heading;
    }
    return enter(id,false);
  }
  function open(id=selected,onCancel){
    if(active()&&!picking){request('swap');return true}
    const fresh=!current;
    const opened=enter(rideIds.includes(id)?id:selected,true);
    if(opened&&fresh)cancelSelection=onCancel;
    return opened;
  }
  function choose(id){
    if(picking&&id!==selected)enter(id,true);
  }
  function swap(){
    origin=(selected==='jet'?field.userData.exit:current.state.position).clone();heading=current.state.heading;
    back=current;
    enter(selected,true);
  }
  function close(){
    if(!active())return;
    if(picking&&back){
      const prior=back;back=null;
      bind(prior,false);
    }else{
      // Only a deliberate cancel returns to the tour camera. A hash change
      // can stop the preview too, but must keep its own destination.
      if(picking&&cancelSelection)restore=cancelSelection;
      stop();
    }
  }
  function request(action){
    if(!active())return;
    if(picking){close();return}
    const state=current.state;
    if(state.crash){
      if(action==='exit')stop('orbit');
      return;
    }
    if(waiting){
      waiting=null;
      ui.hint('继续行进',.85);
      return;
    }
    if(state.flying||!state.grounded||Math.abs(state.speed)>1){
      waiting=action;
      clear();
      ui.hint(state.flying?(state.id==='jet'?'自动返航 · 再按一次取消':'正在降落 · 再按一次取消'):'正在制动',state.flying?3:1);
      return;
    }
    if(action==='swap')swap();else stop();
  }
  function stop(destination){
    if(!current)return;
    sound.stop();
    clear();ui.hide();arms.reset();homeDragon=null;
    if(field)field.visible=false;
    contact.mesh.removeFromParent();
    driver?.fit(null);
    pilot?.stop();
    current.model.group.removeFromParent();
    const state=(picking&&back?back:current).state;
    const landing=current.egress?.landing;
    current=null;ascent=null;back=null;picking=false;waiting=null;cancelSelection=null;
    walker.setFlight(false);
    if(destination==='orbit'){
      restore=null;
      onExit?.(destination);
      return;
    }
    if(restore)restore();
    else{
      const p=state.id==='jet'?field.userData.exit:state.position;
      let landed=false;
      if(landing){
        const {point}=landing;
        walker.setStance('stand');
        landed=walker.dropAt(point.x,point.z,point.y,!!point.id,true);
      }
      if(!landed&&!walker.dropAt(p.x,p.z,ground.at(p.x,p.z)))walker.reset();
      walker.faceView(landing?.heading??state.heading,.22);
    }
    restore=null;
    focus();
    onExit?.();
  }
  function action(id){
    if(id==='submarine'&&picking){stop();water('submarine');return}
    if(!active()||picking||waiting||current.state.crash)return;
    if(id!=='look')focus();
    if(id==='dive'&&selected==='dragon')return water('dragon-dive');
    if(id==='hunt'&&selected==='dragon'){
      if(homeDragon){
        const prior=homeDragon;homeDragon=null;
        bind(prior,false);
        return;
      }
      const spot=hunt.enter();
      if(!spot){ui.hint('未找到安全的林间空地');return}
      homeDragon=current;
      const next={...current,...rideDrive('dragon',ground,spot),viaLane:false,offset:0};
      next.state.groundHeight=ground.at;
      bind(next,false);
      lens.face(next.state,spot.point,true);
      arms.action('look');update(0);
      ui.hint('拖动瞄准 · J 元气炮 · F 拾取',2.8);
    }else if(id==='duel'&&selected==='dragon'){
      arena();
    }else arms.action(id);
  }
  function activity(id){
    if(id==='hunt'&&homeDragon)return;
    action(id);
  }
  function cloud(){
    if(!active()||picking||selected!=='dragon')return;
    clear();waiting=null;
    if(!boost||boost()===false)ui.hint('暂时无法登云，请稍后再试');
  }
  function suspend(temporary=false){
    if(ascent)return ascent;
    if(!temporary&&(!current||picking||selected!=='dragon'))return null;
    sound.stop();
    clear();ui?.hide();arms?.reset();waiting=null;
    contact?.mesh.removeFromParent();
    // A lobby entry can be made while standing on a roof, or in a narrow
    // alley. Borrow the rig directly without finding a village parking spot.
    const {model:rig,state}=temporary?{
      model:model('dragon'),
      state:{position:walker.position,velocity:walker.velocity,heading:walker.viewYaw,
        time:0,distance:0,accel:0,speed:0,climb:0},
    }:current;
    if(temporary){
      driver??=createRider();driver.fit(rig,'dragon');scene.add(rig.group);
    }
    const sky={...state,velocity:state.velocity.clone(),suspension:[0,0,0,0],flying:true,grounded:false,steer:0,sideSpeed:0,boost:true,groundHeight:null};
    const group=rig.group;
    const token={group,temporary,position:state.position.clone(),heading:state.heading,pose,resume,
      muzzle:out=>rig.muzzle.getWorldPosition(out),
      audio(kind,phase){if(phase==='fire')rig.charge();sound.shot(kind,phase)},
    };
    function pose(dt,time,speed,climb){
      if(ascent!==token)return;
      sky.speed=Number.isFinite(speed)?speed:0;
      sky.climb=Number.isFinite(climb)?climb:0;
      sky.distance+=Math.min(69,Math.abs(sky.speed))*dt;
      sky.pitch=-group.rotation.x;sky.roll=group.rotation.z;
      sky.time+=dt;
      rig.update(dt,sky);
      driver.update(sky);
    }
    function resume(time,rejoin){
      if(ascent!==token)return;
      ascent=null;
      if(temporary){
        group.visible=false;group.removeFromParent();driver.fit(null);sound.stop();
        walker.setFlight(false);
        return;
      }
      scene.add(group);
      group.visible=true;
      walker.setFlight(true);
      walker.weaponSocket.parent.visible=false;
      state.speed=state.sideSpeed=state.climb=0;
      state.velocity.set(0,0,0);
      if(rejoin){
        state.position.copy(rejoin.position);
        state.heading=rejoin.heading;
        state.flying=true;state.grounded=false;
        state.pitch=state.roll=state.bump=0;
        state.altitude=Math.max(0,state.position.y-ground.at(state.position.x,state.position.z));
        state.suspension.fill(0);
      }
      bind(current,false,rejoin);
      if(rejoin?.lower)keys.add(rejoin.fast?'KeyB':'KeyQ');
    }
    ascent=token;
    return token;
  }
  function resume(){
    ascent?.resume();
  }
  function fromLake(rejoin){
    if(current||!walker.active||!rejoin)return false;
    const {position,heading:direction}=rejoin;
    makeUI();origin=position.clone();heading=direction;
    const next={...rideDrive('dragon',ground,{...position,heading:direction}),
      model:model('dragon'),spec:rideTypes.dragon,viaLane:false,offset:0};
    Object.assign(next.state,{groundHeight:ground.at,flying:true,grounded:false,
      altitude:position.y-lake.y,pitch:0,roll:0});
    walker.setFlight(true);walker.weaponSocket.parent.visible=false;
    bind(next,false,rejoin);
    return true;
  }
  function key(e){
    if(!active()||e.metaKey||e.ctrlKey||e.altKey||e.code==='KeyU')return;
    const code=e.code;
    e.stopImmediatePropagation();
    if(code==='Tab')return;
    if((code==='Enter'||code==='Space')&&e.target?.closest?.('#rides button'))return;
    e.preventDefault();
    if(e.type==='keyup'){keys.delete(code);return}
    if(e.repeat)return;
    if(code==='Escape'||code==='KeyE')return request('exit');
    if(current.state.crash)return;
    if(picking){
      const index=rideIds.indexOf(selected);
      if(code==='Enter'||code==='Space')start();
      else if(code==='ArrowLeft'||code==='KeyA')choose(rideIds[(index+rideIds.length-1)%rideIds.length]);
      else if(code==='ArrowRight'||code==='KeyD')choose(rideIds[(index+1)%rideIds.length]);
      else if(/^Digit[1-6]$/.test(code))choose(rideIds[Number(code[5])-1]);
      return;
    }
    if(code==='KeyR')return request('swap');
    if(code==='KeyH')return action('hunt');
    if(code==='KeyC')return action('duel');
    if(code==='KeyN'&&selected==='dragon')return action('dive');
    if(code==='KeyF')return action('take');
    if(code==='KeyT')return action('target');
    if(code==='KeyK')return action('round');
    if(code==='KeyJ'){
      if(waiting)return;
      action('fire');
    }
    keys.add(code);
    if(selected==='dragon'&&keys.has('Space')&&(keys.has('ShiftLeft')||keys.has('ShiftRight')))cloud();
  }
  function crash(dt,state,model,spec){
    if(!current.wreck){
      waiting=null;
      clear();arms.reset();sound.stop();
      ui.crash();
      model.group.visible=false;
      contact.mesh.removeFromParent();
      wrecks??=createJetWrecks(scene,ground.wreckFloor);
      current.wreck=wrecks.add(state);
      current.crashTime=0;
      blast??=createRideProjectiles(scene);
      const radius=blast.burst(state.crash,state.velocity);
      people?.blast('crash',state.crash,radius);
      sound.shot('ground','impact');
    }
    current.crashTime+=dt;
    const {wreck}=current,p=wreck.position;
    let egress=current.egress;
    if(!wreck.mainLanded&&current.crashTime>=8){
      stop('orbit');
      notice?.('残骸仍在坠落 · 已返回主界面');
      return;
    }
    if(!egress&&wreck.mainLanded&&current.crashTime>=1.45){
      const landing=jetEgressLanding(wreck,walker);
      if(!landing){
        stop('orbit');
        notice?.('残骸附近无法安全站立 · 已返回主界面');
        return;
      }
      egress=current.egress={landing,time:0};
      pilot??=createJetEgress(scene);
      pilot.start(wreck,landing);
      lens.frameEscape(landing.side);
      state.phase='爬出座舱';
      ui.hint('正在爬出座舱',jetEgressDuration);
    }else if(egress){
      egress.time+=dt;
      if(egress.time>=jetEgressDuration){
        stop();
        notice?.('已在残骸旁恢复行动 · 点「全景环视」返回主界面');
        return;
      }
      pilot.pose(egress.time);
    }
    model.group.position.copy(p);
    lens.frame(dt,spec,{...state,position:p,heading:egress?wreck.heading:state.heading,climb:0,speed:0,pitch:0});
  }
  function updateEffects(dt){
    wrecks?.update(dt);
    blast?.update(dt);
  }
  function updateCrash(dt,state,model,spec){
    try{
      crash(dt,state,model,spec);
    }catch(error){
      if(current?.state!==state)throw error;
      console.error('战机坠毁恢复失败',error);
      stop('orbit');
      notice?.('无法继续离舱 · 已返回主界面');
    }
  }
  function update(dt){
    if(!active())return;
    const {state,model,update:advance,spec}=current;
    if(state.crash){updateCrash(dt,state,model,spec);return}
    if(picking)state.time+=dt;
    else{
      const stopping=!!waiting;
      const forward=Number(pressed('KeyW','ArrowUp'))-Number(pressed('KeyS','ArrowDown'));
      const boost=pressed('ShiftLeft','ShiftRight');
      const rapidRise=pressed('KeyZ'),rapidDown=pressed('KeyB');
      input.lift=stopping?-1:Number(rapidRise||pressed('Space'))-Number(rapidDown||pressed('KeyQ'));
      input.fastLift=!stopping&&!!input.lift&&(boost||rapidRise||rapidDown);
      input.boost=!stopping&&boost;
      input.steer=stopping?0:clamp(Number(pressed('KeyA','ArrowLeft'))-Number(pressed('KeyD','ArrowRight'))+stickX);
      input.throttle=stopping?0:clamp(forward+stickY||(touch.has('ShiftLeft')&&!input.lift?1:0));
      input.autoland=selected==='jet'&&stopping;
      input.brake=stopping||pressed('KeyX')||selected!=='dragon'&&selected!=='jet'&&pressed('Space');
      const tank=selected==='tank';
      if(tank){
        previousTank??=state.position.clone();
        previousTank.copy(state.position);
      }
      const headingBefore=state.heading;
      bodyContact?.before(state.position,state.heading,state.pitch,state.roll);
      advance(dt,input,Math.max(air?.uWet?.value||0,air?.uRain?.value||0));
      bodyContact?.after(selected,state.position,state.heading,state.pitch,state.roll,spec);
      if(state.crash){updateCrash(dt,state,model,spec);return}
      if(tank&&state.grounded)plants.crush(previousTank,state.position,headingBefore,state.heading,spec);
      if(!stopping&&selected==='dragon'&&input.lift<0&&state.position.y<lake.y+1.92&&
          isLake(state.position.x,state.position.z,-5)&&water('dragon-dive'))return;
      if(stopping){
        if(state.grounded&&Math.abs(state.speed)<.12){
          const action=waiting;waiting=null;
          if(action==='swap')swap();else stop();
          return;
        }
        if(selected!=='jet'&&state.flying&&state.blocked&&Math.abs(state.climb)<.1){
          waiting=null;ui.hint('此处不宜落地，请飞到附近空地');
        }
      }
      walker.position.copy(state.position);
      walker.velocity.copy(state.velocity);
      walker.faceView(state.heading,.23);
    }
    model.group.position.copy(state.position);
    model.group.position.y+=state.bump||0;
    model.group.rotation.set(-state.pitch,state.heading,state.roll,'YXZ');
    model.update(dt,state);
    contact.update(spec,state);
    if(!picking){
      if(model.seat){
        current.footfalls(dt);
        driver.update(state);
      }
      if(selected!=='jet')wake.update(dt,spec,state);
      sound.update(spec,state);
    }
    lens.frame(dt,spec,state);
    if(!picking)arms.update(dt,!waiting&&keys.has('KeyJ'));
    ui.update(state,dt);
  }
  bindKeyboard({release:e=>keys.delete(e.code)});
  watchFocus(clear,clear);
  return {start,stop,update,updateEffects,key,open,close,suspend,resume,activity,fromLake,
    clearSkillInput:clear,
    showSkillHint:message=>ui.hint(message,2.2),
    get skillContext(){
      if(!active()||picking||waiting||current.state.crash)return '';
      if(selected==='dragon')return homeDragon?'dragon-hunt':'dragon';
      return selected==='jet'||selected==='tank'?'range':'ride';
    },
    get skillStage(){return {scene,camera,origin:current?.state.position,lift:selected==='horse'?2.16:1.5,range:18,follow:true}},
    get spellProvider(){return arms?.spells},
    get active(){return active()},
    get shadowGroup(){return current?.model.group},
    // Conservative reach from the seat, including the waving tail, horns,
    // rider and the tank barrel. The last footprint must also be erased.
    get shadowRadius(){return selected==='dragon'?10.8:selected==='jet'?10:selected==='tank'?6.6:selected==='car'?3.4:3.05},
    get menu(){return picking},
    get status(){
      const wreckage=wrecks?.status??[];
      if(!current)return {active:false,wreckage};
      const {state:s}=current;
      return {active:active(),menu:picking,driving:active()&&!picking&&!s.crash,suspended:!!ascent,id:selected,
        impact:s.crash?.toArray(),wreckage,
        x:s.position.x,y:s.position.y,z:s.position.z,speed:s.speed,sideSpeed:s.sideSpeed,heading:s.heading,climb:s.climb,altitude:s.altitude,
        roll:s.roll,pitch:s.pitch,distance:s.travelled,steer:s.steer,boost:s.boost,throttle:s.throttle,
        flying:s.flying,grounded:s.grounded,blocked:s.blocked,waiting,traction:s.grip,
        surface:s.surface,wet:s.wet,sound:sound.status,
        weapon:arms?.status,phase:s.phase,autoland:s.autoland,homeDistance:s.homeDistance,
        gear:s.gear,returnRemaining:s.returnRemaining,hunting:!!homeDragon,
        wakeInstances:wake.count,suspension:s.suspension.slice()};
    },
  };
}
