import * as T from 'three';
import {lake,shore,dockAngle,pier,lakeDepth,lakePoint,isLake,depthAtRadius} from './watershed.js';
import {jettyY} from './watercourse.js';
import {air} from './weather.js';
import {advanceWater,releaseBody,trackBody,waveAt,currentAt} from './hydro/basin.js';
import {lakeUI,lakeModes} from './lake-ui.js';
import {lakeActors} from './lake-actors.js';
import {createAngler} from './lake-fishing.js';
import {deepWorld} from './lake-deep.js';
import {createSchools} from './lake-fish.js';
import {bands,layer,logbook,species} from './lake-species.js';
const {sin,cos,PI,min,max,hypot,abs,atan2,exp}=Math;
const {clamp}=T.MathUtils;
const V=(...a)=>new T.Vector3(...a);
export const isLakeRoute=id=>Object.hasOwn(lakeModes,id);
const focusYaw=atan2(lake.x-pier.x,lake.z-pier.z);

export function lakeWorld({scene,canvas,camera,render,audio,surface}){
  const main=document.querySelector('main');
  let ui,actors,schools,book,deep,angler,restore,mode='',under=false,clock=0,automatic=false,edge=false,ready=0;
  let depth=0,heading=focusYaw,yaw=focusYaw,pitch=.27,range=1,side=0,forward=0,lastAngle=0,rising=false;
  let savedProjection,observation,canWalk;
  const specimen=V();
  const p=V(),vel=V(),facing=V(),look=V(),held=new Set(),drags=new Map();
  const rescue=()=>{held.clear();drags.clear();side=forward=0;angler?.press(false)};
  const afloat={},drift={x:0,z:0};
  const atDock=()=>mode==='lake'||mode==='fishing';
  const isMachine=()=>mode==='submarine'||mode==='dragon-dive';
  const updateRoute=()=>{if(mode&&location.hash!=='#'+mode)history.replaceState(null,'','#'+mode)};
  const toward=(a,b,k)=>a+atan2(sin(b-a),cos(b-a))*k;
  const active=()=>!!restore;
  function cue(name){
    const bus=audio.getActionBus();
    if(!bus)return;
    const {ctx,action}=bus;
    const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
    const [a,b,d]=({cast:[187,445,.072],splash:[255,68,.21],bite:[891,560,.22],hook:[510,175,.1],
      lost:[242,83,.31],catch:[735,1290,.22],sonar:[480,393,.37]})[name]||[148,81,.22];
    osc.type='sine';osc.frequency.setValueAtTime(a,now);osc.frequency.exponentialRampToValueAtTime(b,now+d);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.124,now+.013);
    gain.gain.exponentialRampToValueAtTime(.0001,now+d);
    osc.connect(gain);gain.connect(action);osc.start(now);osc.stop(now+d+.01);
  }
  function endStudy(){
    if(!observation)return;
    observation=null;schools.study(null);
    yaw=heading;pitch=.15;range=1;ready=0;
  }
  function study(id){
    const f=species[id];
    if(!f)return;
    switchMode('dive');
    observation=f;
    const drop=shore(dockAngle,[.787,.713,.575,.51,.39,.093][f.band]);
    depth=bands[f.band].at;
    p.set(drop.x,lake.y-depth,drop.z);
    heading=atan2(lake.x-p.x,lake.z-p.z);lastAngle=heading;
    yaw=PI/2;pitch=.06;range=1;
    schools.study(f);
  }
  function switchMode(next,first=false,entry=null){
    endStudy();
    releaseBody();
    const wasDock=atDock();
    const wasWater=mode&&!wasDock;
    rescue();automatic=rising=false;edge=false;ready=0;angler.hide();mode=next;
    vel.set(0,0,0);drift.x=drift.z=0;
    if(atDock()){
      p.set(pier.x,jettyY,pier.z);depth=0;
      heading=yaw=focusYaw;pitch=mode==='fishing'?.24:.092;
    }else{
      if(!wasWater||first){
        const s=shore(dockAngle,isMachine()?.56:.773);
        if(entry&&isLake(entry.x,entry.z,6)){
          const {a,r}=lakePoint(entry.x,entry.z);
          Object.assign(s,shore(a,min(r,.974)));
        }
        depth=mode==='swim'?0:mode==='dive'?3.6:mode==='dragon-dive'?6:4.2;
        p.set(s.x,lake.y-depth,s.z);
        heading=yaw=atan2(lake.x-p.x,lake.z-p.z);pitch=mode==='swim'?.24:.11;
      }else if(mode==='swim'){
        depth=0;p.y=lake.y;pitch=.2;
      }else if(depth<1){
        depth=min(lakeDepth(p.x,p.z),isMachine()?5.7:2.8);
        p.y=lake.y-depth;
      }
      // When boarding in the shallows, slide inward only as far as the
      // new keel needs. Otherwise even a move into deeper water would
      // start with an invalid footprint and get stuck at the bank.
      const clearance=isMachine()?1.57:.32;
      const required=min(lake.depth,max(isMachine()?1.99:.54,depth+clearance+.04));
      if(lakeDepth(p.x,p.z)<required){
        const {a,r}=lakePoint(p.x,p.z);
        let lo=0,hi=r;
        for(let i=0;i<15;i++){
          const m=(lo+hi)*.5;
          if(depthAtRadius(m)>=required)lo=m;else hi=m;
        }
        const anchor=shore(a,lo);p.x=anchor.x;p.z=anchor.z;
      }
      if(!first)cue('splash');
    }
    range=1;lastAngle=heading;
    updateRoute();canvas.focus({preventScroll:true});
  }
  function init(){
    if(ui)return;
    book=logbook();actors=lakeActors();
    deep=deepWorld();schools=createSchools(deep.scene,book);
    angler=createAngler(scene,book,schools,cue);
    ui=lakeUI({command,input,book,print:schools.print,aim(x,y){side=x;forward=y;if(x||y)automatic=rising=false}});
  }
  function enter(next,onReturn,entry,walking=true){
    canWalk=walking;
    if(active()||!isLakeRoute(next))return;
    savedProjection={near:camera.near,far:camera.far,fov:camera.fov};
    init();restore=onReturn;
    main.inert=true;document.body.classList.add('at-lake');ui.show();ui.sound(audio.silent);
    canvas.setAttribute('aria-label','青潭 · 水域探索');
    switchMode(next,true,entry);
  }
  function leave(rejoin=null){
    if(!restore)return;
    const back=restore;
    endStudy();
    restore=null;mode='';under=false;automatic=rising=false;
    rescue();ui.hide();actors.hide();schools.clear();book.save();angler.hide();
    releaseBody();
    document.body.classList.remove('at-lake');main.inert=false;
    canvas.setAttribute('aria-label','观山村番仔楼三维场景');
    Object.assign(camera,savedProjection);camera.updateProjectionMatrix();
    back(rejoin);
  }
  function command(code,value){
    if(!restore)return;
    ready=0;
    if(isLakeRoute(code))return switchMode(code);
    if(code==='sound'){
      audio.toggle();ui.sound(audio.silent);return;
    }
    if(code==='exit')return leave();
    if(code==='stop-study')return endStudy();
    if(code==='ashore'&&canWalk&&mode==='swim'&&lakeDepth(p.x,p.z)<2.35){
      const {a}=lakePoint(p.x,p.z);
      const spot=shore(a,1.018);
      return leave({shore:spot,yaw});
    }
    if(code==='study'){ui.hideBook();return study(value)}
    if(code==='book'){
      rescue();book.save();return ui.openBook(atDock()?angler.status.band:layer(depth),observation?.id);
    }
    if(code==='close'||code==='target'){
      ui.hideBook();
      if(code==='target'){switchMode('fishing');angler.track(value)}
      canvas.focus({preventScroll:true});return;
    }
    if(code==='auto'){
      if(atDock())return;
      endStudy();
      if(mode==='swim')switchMode('dive');
      automatic=!automatic;rising=false;rescue();cue('sonar');
      return;
    }
    if(code==='fly'&&mode==='dragon-dive'){
      rising=!rising;automatic=false;rescue();cue('splash');
      return;
    }
    if(code==='cancel')angler.cancel();
    if(code==='level')angler.choose(value);
    if(code==='bait')angler.choose(undefined,value);
    canvas.focus({preventScroll:true});
  }
  function input(code,on){
    if(!active())return;
    if(!on){
      held.delete(code);
      if(code==='KeyF')angler.press(false);
      return;
    }
    if(held.has(code))return;
    if(mode==='fishing'&&code==='KeyF'){
      angler.press(true,heading);held.add(code);ready=0;return;
    }
    if(code==='KeyR')return command('book');
    if(observation){
      const next=code==='ArrowRight'?1:code==='ArrowLeft'?-1:0;
      if(next)return study((observation.id+next+species.length)%species.length);
      endStudy();
      if(code==='Escape'||code==='KeyE')return;
    }
    if(code==='KeyE')return command('ashore');
    if(code==='KeyG')return command('auto');
    if(code==='KeyN')return command('fly');
    if(code==='Escape')return leave();
    if(mode==='lake'&&code==='KeyF')return switchMode('fishing');
    if(/^Digit[1-6]$/.test(code))return switchMode(Object.keys(lakeModes)[+code.slice(-1)-1]);
    if(mode==='swim'&&(code==='KeyQ'||code==='KeyB')){mode='dive';updateRoute()}
    if(/^(Key[WASDQBZ]|Arrow\w+|Space)$/.test(code))automatic=rising=false;
    held.add(code);
  }
  function key(e){
    if(!active())return;
    e.stopImmediatePropagation();
    const down=e.type==='keydown',code=e.code;
    if(e.ctrlKey||e.metaKey||e.altKey||code==='Tab')return;
    if(code==='KeyU'){
      e.preventDefault();
      if(down&&!e.repeat)command('sound');
      return;
    }
    if(ui.visible){
      if((code==='Escape'||code==='KeyR')&&down&&!e.repeat){e.preventDefault();command('close')}
      return;
    }
    if(e.target.closest('select')&&code!=='Escape')return;
    if(e.target.closest('button')&&(code==='Enter'||code==='Space'))return;
    e.preventDefault();
    if(!e.repeat)input(code,down);
  }
  function travel(dt){
    if(atDock())return;
    const sub=mode==='submarine',dragon=mode==='dragon-dive',machine=sub||dragon;
    const count=(...keys)=>Number(keys.some(k=>held.has(k)));
    const run=forward+count('KeyW','ArrowUp')-count('KeyS','ArrowDown');
    const h=side+count('KeyD','ArrowRight')-count('KeyA','ArrowLeft');
    const u=count('KeyB','KeyQ')-count('Space','KeyZ');
    const boost=count('ShiftLeft','ShiftRight')||hypot(side,forward)>.91;
    const top=sub?(boost?25:12):dragon?(boost?36:16):boost?5.84:2.57;
    const speed=top/max(1,hypot(h,run)),vertical=sub?23:dragon?32:4.66;
    const glide=sub?311:dragon?431:76;
    const rapid=rising||count('KeyB','KeyZ');
    const dx=lake.x-p.x,dz=lake.z-p.z,toCentre=hypot(dx,dz);
    let vx=speed*(run*sin(yaw)-h*cos(yaw)),vz=speed*(run*cos(yaw)+h*sin(yaw));
    let sink=rising?-min(glide,depth*3.8+9):u*(rapid?glide:vertical);
    if(automatic){
      const ratio=min(2.8,(machine?34:18)/max(.1,toCentre));
      vx=dx*ratio;vz=dz*ratio;
      sink=min(glide,max(0,(lake.depth-depth)*2.4)+.65);
      if(toCentre>2)yaw=toward(yaw,atan2(dx,dz),1-exp(-dt*3.4));
    }
    const g=1-exp(-dt*(machine?4.5:7.45));
    vel.x+=(vx-vel.x)*g;vel.z+=(vz-vel.z)*g;
    vel.y+=(sink-vel.y)*(1-exp(-dt*(rapid||automatic?3.2:6.3)));
    if(!u&&!automatic&&!rising)vel.y*=exp(-dt*6);
    if(hypot(vx,vz)>.25)heading=toward(heading,atan2(vx,vz),1-exp(-dt*(machine?4.9:8.2)));
    const radius=machine?1.95:.52,margin=machine?1.57:.32;
    const valid=(x,z)=>lakeDepth(x,z)>=max(radius,min(lake.depth,depth+margin));
    // Controls and wakes measure velocity through water. Ground travel also
    // includes the local current. Autopilot holds its own ground track.
    if(automatic||depth>19)drift.x=drift.z=0;
    else currentAt(p.x,p.z,depth,drift);
    const nx=p.x+(vel.x+drift.x)*dt,nz=p.z+(vel.z+drift.z)*dt;
    edge=false;
    if(valid(nx,nz)){p.x=nx;p.z=nz}
    else{
      if(valid(nx,p.z))p.x=nx;else {vel.x=drift.x=0;edge=true}
      if(valid(p.x,nz))p.z=nz;else {vel.z=drift.z=0;edge=true}
    }
    const bottom=lakeDepth(p.x,p.z),limit=bottom>=4999.99?5000:max(0,bottom-margin);
    const next=depth+vel.y*dt;
    depth=clamp(next,0,limit);
    if(next>limit||automatic&&next>=lake.depth){
      edge=!automatic;vel.y=0;
      if(automatic&&depth>=4999.99){automatic=false;cue('sonar')}
    }else if(next<0)vel.y=0;
    if(!depth&&mode==='dive'&&u<=0&&!automatic){mode='swim';updateRoute()}
    const foot=bottom>=4999.99?max(0,depth+margin-bottom):0;
    p.y=lake.y-depth+foot;
  }
  function view(actor,t,dt){
    const move=hypot(vel.x,vel.z),speed=hypot(move,vel.y);
    const dragon=mode==='dragon-dive',sub=mode==='submarine',fishing=mode==='fishing';
    const turn=atan2(sin(heading-lastAngle),cos(heading-lastAngle));
    lastAngle=heading;
    actor.root.visible=!observation;
    if(observation){
      const size=observation.base;
      const distance=range*size*max(1.2,1.67/camera.aspect);
      specimen.copy(p);specimen.z+=size*.48*sin(t*.52);specimen.y+=size*.065*cos(t*.87);
      schools.positionStudy(specimen,t);
      camera.position.set(-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch));
      camera.position.multiplyScalar(distance).add(specimen);
      camera.position.y=min(lake.y-.096,camera.position.y);
      camera.up.set(0,1,0);camera.lookAt(specimen);
      camera.fov=42;camera.near=min(.035,size*.049);camera.far=237;
      camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
      return;
    }
    actor.root.position.copy(p);
    actor.pose(dt,t,speed,mode,angler.action);
    if(!atDock())trackBody(p,heading,vel,depth,mode,actor.stroke??0,dt);
    const contact=atDock()?0:Math.exp(-Math.max(0,depth-.05)*2.85);
    if(contact>.001)waveAt(p.x,p.z,afloat);
    const bob=contact*(afloat.y||0);
    const pitchWave=-contact*((afloat.dx||0)*sin(heading)+(afloat.dz||0)*cos(heading));
    const bankWave=contact*((afloat.dx||0)*cos(heading)-(afloat.dz||0)*sin(heading));
    if(!atDock())actor.root.position.y+=bob-(under?0:sub?.32:dragon?.49:.27);
    if(!isMachine())actor.root.position.y+=atDock()?.94:0;
    const clearance=Math.min(depth,lakeDepth(p.x,p.z)-depth);
    const tiltLimit=T.MathUtils.smoothstep(clearance,.14,isMachine()?3.5:1.2);
    const divePitch=mode==='dive'?clamp(atan2(vel.y,move+1.7)*.69,-.97,.97):0;
    actor.root.rotation.set(clamp(.49*pitchWave,-.145,.145)+tiltLimit*(isMachine()?clamp(atan2(vel.y,move+3)*.51,-.63,.63):divePitch),
      heading,clamp(-turn*1.39+.56*bankWave,-.26,.26),'YXZ');
    if(fishing)angler.draw(actor,heading);
    const dist=range*(dragon?12.1:sub?8.6:fishing?4.08:atDock()?5.52:3.89)*(camera.aspect<.78?1.21:1);
    facing.set(sin(yaw),0,cos(yaw));
    look.copy(p);look.y+=mode==='lake'?1.77:fishing?1.36:dragon?1.11:sub?.36:.28;
    if(fishing)look.addScaledVector(facing,1.35);
    const tilt=clamp(pitch+(under?.32*clamp(vel.y/(isMachine()?34:12),-1,1):0),-1.46,1.46);
    camera.position.copy(look).addScaledVector(facing,-cos(tilt)*dist);
    camera.position.y+=sin(tilt)*dist;
    if(fishing){
      camera.position.x-=1.34*cos(yaw);camera.position.z+=1.34*sin(yaw);
      look.addScaledVector(facing,1.72);look.y-=.29;
    }
    if(under){
      camera.position.y=min(lake.y-.17,camera.position.y);
      // The camera boom has its own shelf test. It must stay in the same
      // connected water volume when the player follows a steep drop.
      for(let i=0;i<12&&lake.y-camera.position.y+.16>lakeDepth(camera.position.x,camera.position.z);i++)
        camera.position.lerp(look,.204);
      camera.position.y=max(camera.position.y,lake.y-lakeDepth(camera.position.x,camera.position.z)+.13);
    }else camera.position.y=max(lake.y+.31,camera.position.y);
    if(mode==='swim')camera.position.y=max(lake.y+1.12,camera.position.y);
    camera.up.set(0,1,0);camera.lookAt(look);
    camera.fov=dragon?63:sub?57:fishing?52:mode==='lake'?59:56;
    camera.near=.044;camera.far=under?480:7200;
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  function update(dt,t){
    if(!active())return;
    if(ui.visible)return;
    clock+=dt;
    if(mode==='fishing')angler.step(dt);
    const n=observation?0:Math.ceil(dt*60);
    for(let i=0;i<n;i++)travel(dt/n);
    if(rising&&depth===0&&mode==='dragon-dive'&&!ui.visible){
      const position=p.clone();position.y=lake.y+4.6;
      return leave({position,heading,yaw,pitch:max(.14,pitch),zoom:range});
    }
    under=!atDock()&&depth>(under?.34:.72);
    const actor=actors.use(mode,under?deep.scene:scene);
    if(observation)releaseBody();
    // Advance once before sampling the actor, line and the GPU mesh. In
    // the village this is normally driven by the atmospheric update.
    advanceWater(dt,air,camera,!atDock()&&!observation&&depth<=3.4);
    view(actor,clock,dt);
    if(under){
      deep.update(clock,depth,p,camera,!!observation,actor.root,mode,vel);
      schools.update(dt,clock,p,camera,depth,mode,vel.length());
      render(camera,deep.scene);
    }else surface(p,dt,t);
    audio.water(dt,depth,vel.length(),mode);
    if(ready<=0){ui.update(state());ready=.083}
    ready-=dt;
  }
  function state(){
    if(!mode)return {active:false};
    return {active:true,mode,under,clock,depth,bottom:atDock()?lakeDepth(pier.x,pier.z):lakeDepth(p.x,p.z),
      x:p.x,z:p.z,y:p.y,speed:vel.length(),driftX:drift.x,driftZ:drift.z,yaw,heading,automatic,rising,edge,zone:bands[layer(depth)].name,
      fish:under?schools.count:0,closest:under?schools.closest:null,book:book.status,
      observe:observation?.name,observeId:observation?.id,canWalk,
      catalog:ui.visible,catching:angler.status,area:lake.area,maximum:lake.depth};
  }
  function pointer(e){
    if(!active()||ui.visible)return;
    e.stopImmediatePropagation();e.preventDefault();
    const id=e.pointerId;
    if(e.type==='pointerdown'){canvas.setPointerCapture(id);drags.set(id,e)}
    else if(e.type==='pointermove'&&drags.has(id)){
      const before=drags.get(id);
      if(drags.size===2){
        const fixed=[...drags.values()].find(other=>other.pointerId!==id);
        const separation=q=>max(8,hypot(q.clientX-fixed.clientX,q.clientY-fixed.clientY));
        range=clamp(range*separation(before)/separation(e),.58,2.48);
      }else if(drags.size===1){
        yaw-=(e.clientX-before.clientX)*.0054;
        pitch=clamp(pitch+(e.clientY-before.clientY)*.0051,under?-1.27:-.06,1.27);
      }
      drags.set(id,e);
    }else if(e.type!=='pointermove')drags.delete(id);
  }
  for(const name of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])
    canvas.addEventListener(name,pointer,{capture:true,passive:false});
  canvas.addEventListener('wheel',e=>{
    if(!active()||ui.visible)return;
    e.stopImmediatePropagation();e.preventDefault();range=clamp(range*Math.exp(e.deltaY*.0011),.58,2.48);
  },{capture:true,passive:false});
  const blur=()=>{if(active()){rescue();book.save()}};
  window.addEventListener('pagehide',blur);
  window.addEventListener('blur',blur);document.addEventListener('visibilitychange',blur);
  return {enter,key,leave,update,keepRoute:updateRoute,get active(){return active()},get status(){return state()},
    clearSkillInput:rescue,
    get skillContext(){return mode&&!ui.visible&&!observation?(under?'deep':'lake'):''},
    get skillStage(){return {scene:under?deep.scene:scene,camera,origin:p,range:under?10:15,
      floorAt:(x,z)=>under?lake.y-lakeDepth(x,z):lake.y-.44,
      lift:atDock()?1.2:isMachine()?1.72:.32,follow:!atDock(),freePitch:under}}};
}
