import {CARS} from './cars.js';
import {course} from './course.js';
import {advance,GRID,newRun,neutral,resetCar,score,TIME} from './handling.js';
import {stage} from './stage.js';
import {userInterface} from './interface.js';
import {engine} from './sound.js';

const controls={
  KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',
  KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'hand'
};
const momentary={KeyC:'camera',KeyR:'reset',KeyP:'pause',Escape:'pause'};
const params=new URLSearchParams(location.search);
const preview=params.has('inspect')&&params.get('qa')==='hydro'&&window.parent!==window;
function highScore(r,save=false){
  const id='guanshan.hill.v1.'+r.dir;
  try {
    const old=Math.max(0,Number(localStorage.getItem(id))||0);
    if(save&&score(r)>old){
      if(!preview)localStorage.setItem(id,String(score(r)));
      return score(r);
    }
    return old;
  }catch {return save?score(r):0}
}

// Only this controller is allocated during a village visit. Building the
// road, car, Web Audio sources and HUD is deferred until the user enters.
export function createDrift({canvas,renderer,render,environment,audio,notice}){
  const main=document.querySelector('main');
  let exit,ui,track,world,sound,run,input,abort;
  let phase='inactive',pausedFrom='',count=0,first=false,dir=1,choice=0;
  let pan=-.982,drag=null,dirty=false,skip=false,refresh=0,hint='',hintUntil=0;
  let oldLabel='',oldInert=false,lastError='',invalidRows=0;
  const held=new Map();
  const play=()=>phase==='race'||phase==='count';
  function updateInput(){
    const set=new Set(held.values());
    for(const k of Object.keys(input))input[k]=set.has(k);
    ui.root.querySelectorAll('[data-hold]').forEach(b=>b.classList.toggle('hold',!!input[b.dataset.hold]));
  }
  function clearInput(){
    if(!exit||!ui)return;
    held.clear();drag=null;updateInput();sound?.stop();
  }
  function keepRoute(){history.replaceState(null,'','#drift')}
  function mark(){dirty=true;refresh=0}
  function setPhase(next){
    phase=next;
    ui.phase(phase,run,highScore(run,phase==='finish'));
    mark();
  }
  function choose(){
    clearInput();
    run=newRun(CARS[choice],dir);
    advance(run,track,input,0);
    world.select(run.car);
    hint='';hintUntil=0;count=0;
    ui.select(run,highScore(run));
    setPhase('garage');
  }
  function launch(){
    clearInput();audio.unlock();
    run=newRun(CARS[choice],dir);
    advance(run,track,input,0);
    world.reset();skip=true;count=3;hint='';hintUntil=0;
    setPhase('count');
  }
  function pause(){
    if(!play())return;
    pausedFrom=phase;clearInput();setPhase('pause');
  }
  function leave(){
    if(!exit)return;
    const resume=exit;
    clearInput();exit=null;phase='inactive';
    abort.abort();
    ui?.root.remove();world?.dispose();
    ui=world=track=sound=run=input=null;
    document.body.classList.remove('drifting');
    main.inert=oldInert;canvas.setAttribute('aria-label',oldLabel);
    renderer.shadowMap.needsUpdate=true;resume();
  }
  function fail(error){
    lastError=String(error?.stack||error);
    console.error('黄旗尖',error);leave();notice('赛车暂时无法载入，已返回村庄');
  }
  function act(id){
    switch(id){
      case 'start':if(phase==='garage')launch();break;
      case 'restart':if(phase==='finish'||phase==='pause')launch();break;
      case 'pause':
        if(phase==='pause')act('resume');
        else if(phase==='finish')choose();
        else if(phase==='garage')leave();
        else pause();
        break;
      case 'resume':
        if(phase==='pause'){clearInput();skip=true;setPhase(pausedFrom)}
        break;
      case 'chase':case 'cockpit':
        if(phase==='garage'){first=id==='cockpit';mark()}
        break;
      case 'camera':if(play()||phase==='garage'){first=!first;mark()}break;
      case 'reset':
        if(play()){
          clearInput();resetCar(run);world.reset();mark();
          hint='已回到道路中央';hintUntil=run.elapsed+1.15;
        }
        break;
      case 'garage':choose();break;
      case 'volume':audio.toggle();ui.volume(audio.silent);break;
      case 'exit':leave();break;
    }
  }
  function key(e){
    if(!exit||e.metaKey||e.ctrlKey||e.altKey)return;
    e.stopImmediatePropagation();
    if(e.code==='Tab')return;
    if((e.code==='Enter'||e.code==='Space'&&!play())&&e.target?.tagName==='BUTTON')return;
    e.preventDefault();
    if(e.type==='keyup'){
      if(held.delete(e.code))updateInput();
      return;
    }
    if(controls[e.code]&&play()){
      if(!e.repeat){held.set(e.code,controls[e.code]);updateInput()}
      return;
    }
    if(e.repeat)return;
    if(momentary[e.code]){
      if(e.code!=='KeyP'||phase!=='garage')act(momentary[e.code]);
    }else if(e.code==='Enter'){
      if(phase==='garage'||phase==='finish')launch();else if(phase==='pause')act('resume');
    }else if(phase==='garage'&&/^Digit[1-5]$/.test(e.code)){
      choice=Number(e.code.slice(-1))-1;choose();
    }
  }
  function bind(){
    const root=ui.root;
    const listen=(target,id,fn)=>target.addEventListener(id,fn,{signal:abort.signal});
    listen(root,'click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.dataset.car!=null&&phase==='garage'){choice=+b.dataset.car;choose()}
      else if(b.dataset.dir!=null&&phase==='garage'){dir=+b.dataset.dir;choose()}
      else if(b.dataset.do)act(b.dataset.do);
    });
    listen(root,'contextmenu',e=>e.preventDefault());
    listen(root,'pointerdown',e=>{
      if(e.button!==0)return;
      const b=e.target.closest('[data-hold]');
      if(b&&play()){
        e.preventDefault();
        held.set(e.pointerId,b.dataset.hold);updateInput();
        if(b.hasPointerCapture(e.pointerId)||e.isTrusted)b.setPointerCapture(e.pointerId);
      }else if(e.target.classList.contains('hq-wheel')&&phase==='garage'){
        drag={id:e.pointerId,x:e.clientX,pan};
        if(e.isTrusted)root.setPointerCapture(e.pointerId);
      }
    });
    listen(root,'pointermove',e=>{
      if(e.pointerId!==drag?.id)return;
      pan=drag.pan+(e.clientX-drag.x)*.012;mark();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(root,type,e=>{
      if(held.delete(e.pointerId))updateInput();
      if(drag?.id===e.pointerId)drag=null;
    });
    listen(window,'blur',pause);
    listen(document,'visibilitychange',()=>{if(document.hidden)pause();mark()});
  }
  function enter(restore){
    if(exit)return;
    exit=restore;lastError='';
    abort=new AbortController();
    oldInert=main.inert;oldLabel=canvas.getAttribute('aria-label')||'';
    main.inert=true;canvas.setAttribute('aria-label','黄旗尖 · 山道漂移计时赛');
    document.body.classList.add('drifting');keepRoute();
    try{
      audio.mountain(null);
      track=course();input=neutral();
      if(preview)invalidRows=track.rows.reduce((n,p)=>
        n+Number(!Number.isFinite(p.x+p.y+p.z+p.g+p.k+p.s+p.a+p.rx+p.rz)||
          Math.abs(p.rx*p.rx+p.rz*p.rz-1)>1e-6),0);
      ui=userInterface(track);
      world=stage({track,renderer,environment,render});
      sound=engine(audio);ui.volume(audio.silent);
      choose();bind();
    }catch(e){fail(e)}
  }
  function step(dt){
    if(phase==='count'){
      const warm=Math.min(dt,count);
      count-=warm;dt-=warm;
      if(count<=1e-8){count=0;setPhase('race')}
    }
    if(phase!=='race')return;
    advance(run,track,input,dt);
    if(run.timeLeft<=0){
      clearInput();setPhase('finish');
    }
  }
  function paint(){
    refresh=.06;
    ui.draw(run,phase,count,first,run.elapsed<hintUntil?hint:'');
  }
  function update(dt,skills){
    if(!exit)return;
    try{
      if(skip){dt=0;skip=false}
      const moving=play();
      if(moving)step(dt);
      if(phase==='race')sound.update(run);
      if(!dirty&&!moving){skills();return}
      refresh-=dt;
      if(refresh<=0||dirty)paint();
      world.draw(run,Math.min(dt,.12),phase==='garage',first,pan,skills);
      dirty=false;
    }catch(e){fail(e)}
  }
  function status(){
    if(!exit||!run)return {active:false,error:lastError};
    return {
      active:true,phase,vehicle:run.car.id,models:CARS.map(c=>c.id),direction:dir===1?'up':'down',
      camera:first?'cockpit':'chase',...(preview?{mirrors:world.mirrors}:{}),countdown:count,remaining:run.timeLeft,elapsed:run.elapsed,
      speed:run.speed*3.6,angle:run.slip*180/Math.PI,yaw:run.heading,gear:run.gear,
      distance:run.s-GRID,altitude:run.pose.y,lateral:run.offset,grade:run.pose.g,
      score:score(run),drift:run.drifting,driftMeters:run.drift,combo:run.bonus,
      collisions:run.contacts,course:track.length,sections:world.chunks,invalidRows,controls:{...input},error:lastError
    };
  }
  // The local, same-origin extension fixture advances the exact same driver
  // code without issuing hundreds of GPU renders or changing player records.
  function previewStep(seconds){
    if(!exit||!preview||!Number.isFinite(seconds))return;
    skip=false;
    let left=Math.max(0,Math.min(seconds,TIME+4));
    while(left>0&&play()){
      const dt=Math.min(.125,left);step(dt);left-=dt;
    }
    skip=true;mark();paint();return status();
  }
  return {enter,update,key,keepRoute,clearInput,resize:mark,
    get skillContext(){return phase==='race'?'drift':''},
    get skillStage(){return world?.skillStage},
    get active(){return !!exit},
    get status(){return status()},
    preview:preview?previewStep:undefined
  };
}
