import * as T from 'three';
import {advanceWater,trackBody,releaseBody} from '../hydro/basin.js';
import {mouth} from '../watershed.js';
import {newRun,isRaftRoute} from './course.js';
import {riverProfile} from './clearance.js';
import {packraft} from './boat.js';
import {chase,markers,spray} from './river-view.js';
import {makeHUD} from './hud.js';

export {isRaftRoute};
const keys={KeyW:'power',ArrowUp:'power',KeyA:'left',ArrowLeft:'left',
  KeyS:'brake',ArrowDown:'brake',KeyD:'right',ArrowRight:'right',Space:'power'};
const round=x=>Math.round(x*1000)/1000;
const setRoute=route=>history.replaceState(null,'',location.pathname+location.search+'#'+route);

export function createRaft({scene,canvas,camera,air,audio,surface}){
  const main=document.querySelector('main');
  const controls={},sources=new Map(),velocity=new T.Vector3(),shadow=new T.Vector3();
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
    root=new T.Group();root.name='溪源 · 皮筏漂流';
    profile=riverProfile(scene);
    boat=packraft(root);flags=markers(root);foam=spray(root);follow=chase(camera);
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
    saved={near:camera.near,far:camera.far,fov:camera.fov,label:canvas.getAttribute('aria-label'),inert:main.inert};
    camera.near=.043;camera.far=7200;
    scene.add(root);hud.ui.hidden=false;main.inert=true;
    document.body.classList.add('at-raft');
    canvas.setAttribute('aria-label','溪源 · 皮筏漂流');
    window.addEventListener('blur',blur);
    document.addEventListener('visibilitychange',visibility);
    launch(route,route==='raft');
    return true;
  }
  function blur(){clearInput()}
  function visibility(){if(document.hidden&&mode==='run')state('paused')}
  function leave(result){
    const back=restore;
    if(!back)return;
    restore=null;mode='';clearInput();releaseBody();scene.remove(root);
    window.removeEventListener('blur',blur);
    document.removeEventListener('visibilitychange',visibility);
    hud.ui.hidden=true;document.body.classList.remove('at-raft');main.inert=saved.inert;
    if(saved.label===null)canvas.removeAttribute('aria-label');else canvas.setAttribute('aria-label',saved.label);
    camera.near=saved.near;camera.far=saved.far;camera.fov=saved.fov;camera.up.set(0,1,0);camera.updateProjectionMatrix();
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
    boat.pose(r,t,waiting);follow(r,step,snap,waiting);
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
    flags(r);foam.step(r,boat.strokeTip,mode==='ready'?0:step,air.uNight.value);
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
