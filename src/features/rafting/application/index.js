import { vec3 } from '../../../engine/spatial/coordinates.js';
import {createVehicleContact} from '../../people/application/vehicle-contact.js';
import { sceneLayer } from '../../../engine/rendering/scene-queries.js';
import {watchFocus} from '../../../engine/platform/browser/input.js';
import {borrowProjection} from '../../../engine/rendering/scene-state.js';
import {claimSurface} from '../../../engine/presentation/scene-surface.js';
import {advanceWater,trackBody,releaseBody} from '../../../world/water/application/basin.js';
import {mouth} from '../../../world/water/domain/watershed.js';
import {newRun,isRaftRoute} from './course.js';
import {riverProfile} from '../domain/clearance.js';
import {packraft} from '../rendering/boat.js';
import {chase,markers,spray} from '../rendering/river-view.js';
import {makeHUD} from '../ui/hud.js';

export {isRaftRoute};
const keys={KeyW:'power',ArrowUp:'power',KeyA:'left',ArrowLeft:'left',
  KeyS:'brake',ArrowDown:'brake',KeyD:'right',ArrowRight:'right',Space:'power'};
const round=x=>Math.round(x*1000)/1000;
const setRoute=route=>history.replaceState(null,'',location.pathname+location.search+'#'+route);

export function createRaft({scene,canvas,camera,air,audio,people,surface}){
  const contact=people && createVehicleContact(people);
  let releaseSurface,stopFocus;
  const controls={},sources=new Map(),velocity=vec3(),shadow=vec3();
  let root,hud,boat,follow,flags,foam,run,restore,saved,profile,mode='',snap=false;
  function clearInput(){
    sources.clear();
    for(const key in controls)controls[key]=false;
    hud?.press(controls);
  }
  function input(source,key){
    if(mode!=='run')return;
    if(key)sources.set(source,key);else sources.delete(source);
    for(const k in controls)controls[k]=false;
    for(const k of sources.values())controls[k]=true;
    hud.press(controls);
  }
  function build(){
    root=sceneLayer('溪源 · 皮筏漂流');
    profile=riverProfile(scene);
    boat=packraft(root);flags=markers(root);foam=spray(root,profile);follow=chase(camera);
    hud=makeHUD(command,input);
  }
  function state(next){
    mode=next;clearInput();
    hud.setMode(mode,run.r);
    hud.update(mode,run,audio.silent);
  }
  function launch(route,ready=false){
    releaseBody();foam.reset();snap=true;
    run=newRun(route,profile);
    boat.pose(run.r,0,ready);follow(run.r,0,true,ready);
    flags(run.r);
    shadow.copy(boat.group.position);
    setRoute(route);
    state(ready?'ready':'run');
  }
  function enter(route,back){
    if(restore||!isRaftRoute(route))return false;
    if(!root)build();
    restore=back;
    saved=borrowProjection(camera,true);
    camera.near=.043;camera.far=7200;
    scene.add(root);hud.show(true);
    releaseSurface=claimSurface('at-raft',canvas,'溪源 · 皮筏漂流');
    stopFocus=watchFocus(clearInput,hidden=>{if(hidden&&mode==='run')state('paused')});
    launch(route,route==='raft');
    return true;
  }
  function leave(result){
    const back=restore;
    if(!back)return;
    restore=null;mode='';clearInput();releaseBody();scene.remove(root);
    stopFocus();
    hud.show(false);
    releaseSurface();
    saved();
    back(result);
  }
  function navigate(id){
    if(!restore)return;
    if(!isRaftRoute(id))setRoute(run.r.route);
    else if(id!==run.r.route)launch(id,id==='raft');
  }
  function command(id){
    if(!restore)return;
    audio.unlock();
    if(id==='exit'||id==='lake')return leave(id);
    if(id==='sound'){audio.toggle();hud.update(mode,run,audio.silent);return}
    if(id==='choose')return launch('raft',true);
    if(id==='source'||id==='pool')return launch('raft-'+id);
    if(id==='retry'||(id==='start'&&mode==='done'))return launch(run.r.route);
    if(id==='start'&&(mode==='ready'||mode==='paused'))return state('run');
    if(id==='pause'&&mode==='run')state('paused');
  }
  function key(e){
    if(!restore||e.metaKey||e.ctrlKey||e.altKey||e.code==='KeyO'||e.code==='KeyY')return;
    e.stopImmediatePropagation();
    if(e.code==='Tab'||(e.target?.tagName==='BUTTON'&&['Enter','Space'].includes(e.code)))return;
    const action=keys[e.code];
    if(!action&&!['Escape','KeyR','KeyP','Enter'].includes(e.code))return;
    e.preventDefault();
    const down=e.type==='keydown';
    if(!down)return input(e.code,null);
    if(e.repeat)return;
    if(e.code==='Escape'||e.code==='KeyP')return command(mode==='paused'?'start':mode==='run'?'pause':'exit');
    if(e.code==='KeyR')return command('retry');
    if(e.code==='Enter'||e.code==='Space'&&mode!=='run')return command('start');
    if(action)input(e.code,action);
  }
  function advance(dt){
    if(mode!=='run')return;
    run.advance(dt,controls);
    if(run.r.done)state('done');
  }
  function update(dt,t){
    if(!restore)return;
    const paused=mode==='paused',step=paused?0:dt;
    advance(step);
    const {r}=run,waiting=mode==='ready'||mode==='done';
    contact?.before(boat.group.position,boat.group.rotation.y);
    boat.pose(r,t,waiting);follow(r,step,snap,waiting);
    if(!waiting&&!paused&&step>0)contact?.after('raft',boat.group.position,boat.group.rotation.y);
    const p=boat.group.position,lake=!paused&&r.x>mouth.x+1;
    // changeSky skips its own water tick in this mode. A single wake grid
    // is shared by the lake activities and the final glide of this boat.
    advanceWater(step,air,camera,lake);
    if(lake){
      const {tx,tz}=r.q;
      velocity.set(tx*r.speed-tz*r.side,0,tz*r.speed+tx*r.side);
      trackBody(p,boat.group.rotation.y,velocity,0,'raft',r.stroke,step);
    }
    if(snap||shadow.distanceToSquared(p)>121)shadow.copy(p);
    flags(r);foam.step(r,boat.strokeTip,mode==='ready'?0:step,air.uNight.value,air.uLight?.value);
    audio.water(step,0,waiting||paused?0:r.speed,'raft');
    hud.update(mode,run,audio.silent);
    surface(shadow,step,t);
    snap=false;
  }
  function inspect(){
    if(!restore)return {active:false};
    const r=run.r;
    return {active:true,route:r.route,mode,stage:r.stage,progress:round(r.progress),speed:round(r.speed),time:round(r.time),
      x:round(r.x),y:round(r.y),z:round(r.z),offset:round(r.n),width:round(r.q.width),flow:round(r.flow),
      hydro:{depth:round(r.water.depth),cross:round(r.water.cross),slip:round(r.water.slip),relative:round(r.water.relative),
        force:round(r.water.drag),load:round(r.water.load),heave:round(r.water.heave),peak:round(foam.waveHeight),paddleWet:foam.paddleWet},
      limits:[round(r.low),round(r.high)],bumps:r.bumps,churn:round(r.churn),
      air:r.air?{drop:r.air.drop,t:round(r.air.age),base:r.air.base}:null,waterY:r.waterY===null?null:round(r.waterY),
      drops:r.drops,impact:round(r.impact),distance:round(r.travel),gates:r.gates.length,passed:r.next,hits:r.hits,
      folded:round(r.fold),held:{...controls},done:r.done};
  }
  // Local browser fixture only. Exercise the same integrator, without an
  // additional draw loop, audio, water simulation, timers or scene ticks.
  function preview(seconds){
    if(!restore||!Number.isFinite(seconds)||typeof window.wakeFrames!=='function')return;
    let left=Math.min(420,Math.max(0,seconds));
    const samples=[];
    while(mode==='run'&&left>.000001){
      const step=Math.min(.1,left);advance(step);left-=step;samples.push(inspect());
    }
    if(samples.length){
      snap=true;foam.reset();releaseBody();
      hud.update(mode,run,audio.silent);
    }
    return samples;
  }
  return {enter,navigate,key,clearInput,update,preview,
    get active(){return !!restore},get status(){return inspect()},
    get skillContext(){return mode==='run'?'raft':''},
    get skillOrigin(){return boat?.group.position}
  };
}
