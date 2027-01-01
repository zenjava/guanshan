import { clamp, smoothstep } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import {createVehicleContact} from '../../people/application/vehicle-contact.js';
import {bindPointers,focusCanvas,watchPageExit} from '../../../engine/platform/browser/input.js';
import {borrowProjection} from '../../../engine/rendering/scene-state.js';
import {claimSurface} from '../../../engine/presentation/scene-surface.js';
import {lakeCamera} from '../rendering/lake-camera.js';
import {createLakeCues} from '../audio/lake-sound.js';
import {lake,shore,dockAngle,pier,lakeDepth,lakePoint,isLake,depthAtRadius} from '../../../world/water/domain/watershed.js';
import {jettyY} from '../../../world/water/domain/jetty.js';
import {air} from '../../../world/weather/application/weather.js';
import {advanceWater,releaseBody,trackBody,waveAt,currentAt} from '../../../world/water/application/basin.js';
import {lakeUI,lakeModes} from '../ui/lake-ui.js';
import {lakeActors} from '../rendering/lake-actors.js';
import {createAngler} from './lake-fishing.js';
import {deepWorld} from '../rendering/lake-deep.js';
import {createSchools} from '../rendering/lake-fish.js';
import {bands,layer,logbook,species} from '../storage/lake-species.js';
import {palaceRoute,palaceViews,palaceZone,palaceFloor,palaceSolid,bedY} from '../domain/palace.js';
import {kingRoute,court,nearbyCourt} from '../domain/palace-court.js';
const {sin,cos,PI,min,max,hypot,abs,atan2,exp}=Math;
const V = vec3;
export const isLakeRoute=id=>id===kingRoute||id===palaceRoute||Object.hasOwn(lakeModes,id);
const focusYaw=atan2(lake.x-pier.x,lake.z-pier.z);

export function lakeWorld({scene,canvas,camera,render,audio,people,surface}){
  const contact=people && createVehicleContact(people);
  let releaseSurface;
  let ui,actors,schools,book,deep,angler,restore,mode='',under=false,clock=0,automatic=false,edge=false,ready=0;
  let depth=0,heading=focusYaw,yaw=focusYaw,pitch=.27,range=1,side=0,forward=0,lastAngle=0,rising=false;
  let savedProjection,observation,canWalk;
  let stop=-1,audience=null, swimmer=null;
  const p=V(),vel=V(),held=new Set(),drags=new Map();
  const lens=lakeCamera(camera,lake,lakeDepth,p,vel);
  const rescue=()=>{held.clear();drags.clear();side=forward=0;angler?.press(false)};
  const afloat={},drift={x:0,z:0};
  const atDock=()=>mode==='lake'||mode==='fishing';
  const isMachine=()=>mode==='submarine'||mode==='dragon-dive';
  const updateRoute=()=>{
    const id=audience?.person.id==='king'?kingRoute:stop>=0?palaceRoute:mode;
    if(id&&location.hash!=='#'+id)history.replaceState(null,'','#'+id);
  };
  const toward=(a,b,k)=>a+atan2(sin(b-a),cos(b-a))*k;
  const active=()=>!!restore;
  const cue=createLakeCues(audio);
  const resident=()=>!observation&&depth>lake.depth-18?nearbyCourt(p.x-lake.x,p.y-bedY,p.z-lake.z):null;
  function speak(person){
    if(!person)return;
    rescue();releaseBody();automatic=rising=false;vel.set(0,0,0);
    schools.show(false);ready=0;
    audience={person,line:0,started:clock,range:audience?.range??1,yaw:0,pitch:.04};
    updateRoute();focusCanvas(canvas);
  }
  function endAudience(){
    if(!audience)return;
    audience=null;schools.show(true);rescue();ready=0;
    updateRoute();focusCanvas(canvas);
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
    if(next===palaceRoute||next===kingRoute){
      const index=next===kingRoute?1:first||depth<lake.depth-43?0:(stop+1)%palaceViews.length;
      switchMode(first||atDock()||mode==='swim'?'dive':mode,first);
      stop=index;
      const view=palaceViews[index];
      depth=lake.depth-view.y;
      p.set(lake.x+view.x,bedY+view.y,lake.z+view.z);
      yaw=heading=lastAngle=view.yaw;pitch=view.pitch;
      range=isMachine()?1:1.45;
      if(next===kingRoute)speak(court[0]);
      updateRoute();cue('sonar');return;
    }
    endAudience();
    stop=-1;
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
    if(depth<lake.depth-149)deep.releasePalace();
    if(depth>lake.depth-24&&isMachine()&&palaceSolid(p.x-lake.x,p.y-bedY,p.z-lake.z,1.48)){
      // Do not materialise a wider hull inside a wall when boarding.
      const view=palaceViews[0];
      depth=lake.depth-view.y;p.set(lake.x+view.x,bedY+view.y,lake.z+view.z);
      heading=yaw=view.yaw;pitch=view.pitch;
    }
    range=1;lastAngle=heading;
    updateRoute();focusCanvas(canvas);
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
    savedProjection=borrowProjection(camera);
    init();restore=onReturn;
    releaseSurface=claimSurface('at-lake',canvas,'青潭 · 水域探索');
    ui.show();ui.sound(audio.silent);
    switchMode(next,true,entry);
  }
  function leave(rejoin=null){
    if(!restore)return;
    const back=restore;
    endAudience();endStudy();
    restore=null;mode='';under=false;automatic=rising=false;
    rescue();ui.hide();actors.hide();schools.clear();deep.releasePalace();book.save();angler.hide();stop=-1;
    releaseBody();
    releaseSurface();
    savedProjection();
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
    if(code==='talk')return speak(resident());
    if(code==='close-talk')return endAudience();
    if(audience&&(code==='prev-guest'||code==='next-guest')){
      const index=court.indexOf(audience.person)+(code==='prev-guest'?-1:1);
      return speak(court[(index+court.length)%court.length]);
    }
    if(code==='next-line'&&audience){
      if(++audience.line>=audience.person.lines.length)endAudience();
      else audience.started=clock;
      return;
    }
    if(code==='inspect-king'&&audience){
      audience.range=audience.range<.8?1:.52;
      return;
    }
    if(audience)endAudience();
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
      focusCanvas(canvas);return;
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
    focusCanvas(canvas);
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
    if(audience){
      if(code==='Escape')return endAudience();
      if(code==='KeyE')return command('next-line');
      if(code==='ArrowLeft'||code==='ArrowRight')return command(code==='ArrowLeft'?'prev-guest':'next-guest');
      if(/^(Key[WASDQBZ]|Arrow\w+|Space)$/.test(code))endAudience();
    }
    if(observation){
      const next=code==='ArrowRight'?1:code==='ArrowLeft'?-1:0;
      if(next)return study((observation.id+next+species.length)%species.length);
      endStudy();
      if(code==='Escape'||code==='KeyE')return;
    }
    if(code==='KeyE')return command(resident()?'talk':'ashore');
    if(code==='KeyG')return command('auto');
    if(code==='KeyN')return command('fly');
    if(code==='Escape')return leave();
    if(code==='Digit7')return command(palaceRoute);
    if(code==='Digit8')return command(kingRoute);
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
    const inCourt=depth>lake.depth-25,room=machine?1.28:.34;
    const valid=(x,z)=>lakeDepth(x,z)>=max(radius,min(lake.depth,depth+margin))&&
      (!inCourt||!palaceSolid(x-lake.x,p.y-bedY,z-lake.z,room));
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
    const X=p.x-lake.x,Z=p.z-lake.z;
    const bottom=lakeDepth(p.x,p.z),floor=bottom>=4999.99?lake.depth-palaceFloor(X,Z):bottom;
    const limit=bottom>=4999.99?floor:max(0,bottom-margin);
    const next=depth+vel.y*dt;
    let target=clamp(next,0,limit);
    if(target>lake.depth-25||inCourt){
      // Sweep high-speed dragons and submersibles across intermediate roof
      // heights. A substep of rapid descent can cover an entire roof.
      const steps=Math.max(1,Math.ceil(abs(target-depth)/.43));
      for(let i=1;i<=steps;i++){
        const h=lake.depth-depth-(target-depth)*i/steps;
        if(!palaceSolid(X,h,Z,room))continue;
        target=depth+(target-depth)*(i-1)/steps;
        edge=true;vel.y=0;automatic=rising=false;break;
      }
    }
    depth=target;
    if(stop>=0&&depth<lake.depth-43){stop=-1;updateRoute()}
    if(next>limit||automatic&&next>=lake.depth){
      edge=!automatic;vel.y=0;
      if(automatic&&depth>=4999.99){automatic=false;cue('sonar')}
    }else if(next<0)vel.y=0;
    if(!depth&&mode==='dive'&&u<=0&&!automatic){mode='swim';updateRoute()}
    const foot=bottom>=4999.99?max(0,depth+margin-floor):0;
    p.y=lake.y-depth+foot;
  }
  function view(actor,t,dt){
    const move=hypot(vel.x,vel.z),speed=hypot(move,vel.y);
    const dragon=mode==='dragon-dive',sub=mode==='submarine',fishing=mode==='fishing';
    const turn=atan2(sin(heading-lastAngle),cos(heading-lastAngle));
    lastAngle=heading;
    swimmer=mode==='swim'||mode==='dive'?actor.root:null;
    actor.root.visible=!observation&&!audience;
    if(audience){
      lens.audience(audience.person,audience.range,audience.yaw,audience.pitch);
      return;
    }
    if(observation){
      lens.study(observation.base,t,schools,range,yaw,pitch);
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
    const tiltLimit=smoothstep(clearance,.14,isMachine()?3.5:1.2);
    const divePitch=mode==='dive'?clamp(atan2(vel.y,move+1.7)*.69,-.97,.97):0;
    actor.root.rotation.set(clamp(.49*pitchWave,-.145,.145)+tiltLimit*(isMachine()?clamp(atan2(vel.y,move+3)*.51,-.63,.63):divePitch),
      heading,clamp(-turn*1.39+.56*bankWave,-.26,.26),'YXZ');
    if(fishing)angler.draw(actor,heading);
    lens.follow(mode,range,yaw,pitch,under);
  }
  function update(dt,t){
    if(!active())return;
    if(ui.visible)return;
    clock+=dt;
    if(mode==='fishing')angler.step(dt);
    const n=observation||audience?0:Math.ceil(dt*60);
    if(isMachine())contact?.before(p,heading);
    for(let i=0;i<n;i++)travel(dt/n);
    if(isMachine() && depth<2)contact?.after(mode==='dragon-dive'?'dragon':'submarine',p,heading);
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
      deep.update(clock,depth,p,camera,!!observation,actor.root,mode,vel,audience);
      if(!audience)schools.update(dt,clock,p,camera,depth,mode,vel.length());
      render(camera,deep.scene);
    }else surface(p,dt,t);
    audio.water(dt,depth,vel.length(),mode);
    if(ready<=0){ui.update(state());ready=.083}
    ready-=dt;
  }
  function state(){
    if(!mode)return {active:false};
    const palace=palaceZone(p.x-lake.x,p.y-bedY,p.z-lake.z);
    const person=audience?.person;
    return {active:true,mode,under,clock,depth,bottom:atDock()?lakeDepth(pier.x,pier.z):lakeDepth(p.x,p.z),
      x:p.x,z:p.z,y:p.y,speed:vel.length(),driftX:drift.x,driftZ:drift.z,yaw,heading,automatic,rising,edge,zone:palace||bands[layer(depth)].name,
      palace,palaceLoaded:deep.palace,nextView:palaceViews[(stop+1)%palaceViews.length].name,
      courtCount:deep.palace?court.length:0,resident:resident()?.title,
      guestNumber:person?court.indexOf(person)+1:0,guestZone:person&&palaceZone(person.x,person.face,person.z),
      audience:person?.id,speaker:person?.name,title:person?.title,speech:person?.lines[audience.line],
      lastLine:!!person&&audience.line===person.lines.length-1,portraitClose:audience?.range<.8,
      fish:under&&!audience?schools.count:0,closest:under&&!audience?schools.closest:null,book:book.status,
      observe:observation?.name,observeId:observation?.id,canWalk,
      catalog:ui.visible,catching:angler.status,area:lake.area,maximum:lake.depth};
  }
  function zoom(factor){
    if(audience)audience.range=clamp(audience.range*factor,.39,1.22);
    else range=clamp(range*factor,.58,2.48);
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
        zoom(separation(before)/separation(e));
      }else if(drags.size===1&&audience){
        audience.yaw=clamp(audience.yaw-(e.clientX-before.clientX)*.0054,-.62,.62);
        audience.pitch=clamp(audience.pitch+(e.clientY-before.clientY)*.0051,-.26,.35);
      }else if(drags.size===1){
        yaw-=(e.clientX-before.clientX)*.0054;
        pitch=clamp(pitch+(e.clientY-before.clientY)*.0051,under?-1.27:-.06,1.27);
      }
      drags.set(id,e);
    }else if(e.type!=='pointermove')drags.delete(id);
  }
  bindPointers(canvas,pointer);
  canvas.addEventListener('wheel',e=>{
    if(!active()||ui.visible)return;
    e.stopImmediatePropagation();e.preventDefault();zoom(Math.exp(e.deltaY*.0011));
  },{capture:true,passive:false});
  const blur=()=>{if(active()){rescue();book.save()}};
  watchPageExit(blur);
  return {enter,key,leave,update,keepRoute:updateRoute,get active(){return active()},get status(){return state()},
    clearSkillInput:rescue,
    get skillContext(){return mode&&!ui.visible&&!observation&&!audience?(under?'deep':'lake'):''},
    get skillStage(){return {scene:under?deep.scene:scene,camera,origin:p,range:under?10:15,
      swimmer,swimSpeed:vel.length(),
      floorAt:(x,z)=>under?lake.y-lakeDepth(x,z):lake.y-.44,
      lift:atDock()?1.2:isMachine()?1.72:.32,follow:!atDock(),freePitch:under}}};
}
