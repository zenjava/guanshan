import * as T from 'three';
import {tiles} from './surfaces.js';
import {createStepper} from './core/fixed-step.js';
import {createSnowRoute,chuteProfile as chute} from './snow-route.js';
import {createSnowSurface} from './snow-surface.js';
import {createSnowContact} from './snow-contact.js';
import {createSnowWeather} from './snow-weather.js';
import {createSnowForest} from './snow-forest.js';
import {createSnowTerrain} from './snow-terrain.js';
import {openMassif} from './snow-massif.js';
import {createSnowLift} from './snow-lift.js';
import {createSnowRig} from './snow-rig.js';
import {createSnowCrowd} from './snow-crowd.js';
import {createParkMesh} from './snow-park-mesh.js';
import {createSnowCrystal,habits} from './snow-crystal.js';
import {createSnowCamera} from './snow-camera.js';
import {lookouts,snowHash} from './snow-lookout.js';
import {createSnowHud} from './snow-hud.js';
import {createSnowInput} from './snow-input.js';
import {createTiming,createInterpolation,stationAt,gates,conditions,displayTime,sectionName} from './snow-course.js';

const views={follow:'跟随',high:'高位',helmet:'第一人称'};
function lighting({scene,env}){
 const sun=new T.DirectionalLight(0xffecd6,2.45);
 const ambient=new T.HemisphereLight(0xcde5ff,0xb1c9e6,1.35);
 sun.castShadow=true;
 const side=env.compact?1024:2048,tile=47/side;
 sun.shadow.mapSize.set(side,side);
 Object.assign(sun.shadow.camera,{left:-23.5,right:23.5,top:23.5,bottom:-23.5,near:1,far:145});
 sun.shadow.normalBias=.017;sun.shadow.bias=-.000091;
 sun.shadow.camera.updateProjectionMatrix();
 const right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),env.sun).normalize();
 const up=new T.Vector3().crossVectors(env.sun,right);
 scene.add(ambient,sun,sun.target);
 const snap=x=>Math.round(x/tile)*tile-x;
 return {update(dt,p,seat){
   const intensity=env.weather==='storm'?.41:env.weather==='snow'?1.19:2.45;
   sun.intensity+=(intensity-sun.intensity)*(1-Math.exp(-2*dt));
   ambient.intensity=1.35+.39*(2.45-sun.intensity);
   const anchor=sun.target.position;
   if(seat)anchor.copy(seat.position);
   else anchor.set(p.x+Math.sin(p.yaw)*4,p.y,p.z-Math.cos(p.yaw)*4);
   // Texel-lock the sliding shadow volume so groomer lines and pine needles
   // do not shimmer as the skier crosses thousands of metres.
   anchor.addScaledVector(right,snap(anchor.dot(right))).addScaledVector(up,snap(anchor.dot(up)));
   sun.position.copy(anchor).addScaledVector(env.sun,82);
 },dispose(){sun.shadow.dispose()}};
}
function measurements(){
 const frames=[],times=[],sample={frames:0,frame95:0,physics95:0,max:0,fps:0};
 // Only enabled in the visible inspection panel. Keep a fixed memory budget
 // for the full five-minute run, even on high-refresh displays.
 const names=['interval','step','contact','stamp','cameraAndRig','tracks','terrain','forest','weather','render','hud','total'];
 const bins=names.map(()=>new Uint32Array(501)),peaks=new Float64Array(names.length);
 const sums=new Float64Array(names.length);
 let n=0,total=0,start=0,cursor=0,contact=0,stamp=0;
 function note(i,cost){
   bins[i][Math.min(500,Math.round(cost*10))]++;
   sums[i]+=cost;
   peaks[i]=Math.max(peaks[i],cost);
 }
 function report(){
   if(!sample.frames)return null;
   const r={};
   for(let i=0;i<bins.length;i++){
     let sum=0,j=0;
     const centile=f=>{while(j<bins[i].length&&sum<sample.frames*f)sum+=bins[i][j++];return (j-1)*.1};
     r[names[i]]=[sums[i]/sample.frames,centile(.95),centile(.99),peaks[i]].map(x=>Math.round(x*100)/100);
   }
   return r;
 }
 function begin(){start=cursor=performance.now();contact=stamp=0}
 function step(t,v){contact+=t;stamp+=v}
 function mark(i){const now=performance.now(),cost=now-cursor;cursor=now;if(n>=9)note(i,cost);return cost}
 const p95=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length*.95)];
 function reset(){
   frames.length=times.length=n=total=0;
   for(const b of bins)b.fill(0);peaks.fill(0);sums.fill(0);
   Object.assign(sample,{frames:0,frame95:0,physics95:0,max:0,fps:0});
 }
 function add(dt,cpu){
   if(!dt)return;
   if(++n<10)return;
   sample.frames++;
   note(0,dt*1000);note(2,contact);note(3,stamp);note(11,cursor-start);
   total+=dt;
   frames.push(dt*1000);times.push(cpu);
   sample.max=Math.max(sample.max,dt*1000);
   if(frames.length===60){
     sample.frame95=p95(frames);sample.physics95=p95(times);sample.fps=60/total;
     frames.length=times.length=total=0;
   }
 }
 return {add,sample,reset,begin,mark,step,report};
}

export function createSnowWorld({canvas,renderer,render,environment,audio,notice}){
 const query=new URLSearchParams(location.search),inspect=query.has('inspect');
 const bench=inspect&&query.has('world');
 const still=query.get('still')==='1';
 const scope=bench?':qa:'+String(query.get('qa')||'isolated'):'';
 const memory=()=>({geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,
   programs:renderer.info.programs?.length});
 const main=document.querySelector('main');
 let current=null,leaving=null,disposers=[],error='',last=null,arrival=null;
 let hash='#snow';
 const keepRoute=()=>{if(location.hash!==hash)history.replaceState(null,'',hash)};
 const own=obj=>{disposers.push(()=>obj.dispose());return obj};
 function leave(){
   const restore=leaving;
   if(!restore)return;
   leaving=null;current=null;
   arrival?.remove();arrival=null;
   audio.mountain(null);
   for(let i=disposers.length-1;i>=0;i--){
     try{disposers[i]()}catch(e){console.error('霁雪岭 · 释放资源',e)}
   }
   disposers=[];
   document.body.classList.remove('skiing');
   main.inert=false;canvas.setAttribute('aria-label','观山村番仔楼三维场景');
   renderer.shadowMap.needsUpdate=true;
   restore();
   if(inspect)last=memory();
 }
 function fail(e){
   error=String(e?.stack||e);
   console.error('霁雪岭',e);
   leave();notice('雪场未能载入，已返回原视角');
 }
 function enter(restore,target={}){
   if(leaving)return;
   leaving=restore;error='';
   hash=snowHash(target);
   keepRoute();
   document.body.classList.add('skiing');
   main.inert=true;
   canvas.setAttribute('aria-label','霁雪岭 · 雪山滑降');
   // Let the browser present the transfer screen before generating the
   // mountain. The village loop has already yielded to this activity.
   const entry=arrival=document.createElement('div');
   entry.id='ridge-loading';
   entry.setAttribute('role','status');
   entry.innerHTML='<svg viewBox="0 0 86 35" aria-hidden="true"><path d="M2 32 21 10 29 17 41 2 56 21 65 11 84 32 M31 15 38 12 43 16 47 10 M17 15 22 18 26 14"/></svg>'+
     '<strong>霁雪岭</strong><span>正在准备雪道与索道</span><i></i>';
   document.body.appendChild(entry);
   requestAnimationFrame(()=>requestAnimationFrame(async()=>{
     if(arrival!==entry)return;
     try{
       const massif=await openMassif(tiles);
       if(arrival!==entry){massif.dispose();return}
       current=build(target,own(massif));
     }catch(e){if(arrival===entry)fail(e)}
   }));
 }
 function build({lookout:initialLookout,sprint:initialSprint=false,weather:initialWeather='clear'},massif){
   const scene=new T.Scene(),camera=new T.PerspectiveCamera(46,innerWidth/innerHeight,.1,18500);
   scene.name='霁雪岭';scene.background=new T.Color(0x80b7dd);
   scene.environment=environment;scene.environmentIntensity=.25;
   const env={time:0,weather:initialWeather,wind:new T.Vector3(),sun:new T.Vector3(.52,.61,-.59).normalize(),
     mountainAir:new T.Vector4(),drift:new T.Vector2(),
     compact:innerWidth<760||innerHeight<475};
   const route=createSnowRoute(),context={scene,camera,renderer,route,env,tiles,massif};
   const lights=own(lighting(context));
   const surface=context.surface=own(createSnowSurface(context));
   const terrain=own(createSnowTerrain(context));
   const lift=context.lift=own(createSnowLift(context));
   const forest=context.forest=own(createSnowForest(context));
   const physics=own(createSnowContact(context));
   const obstacles=own(createParkMesh(context,physics.park));
   context.training=route.park;
   const rig=own(createSnowRig(context)),weather=own(createSnowWeather(context));
   const crowd=own(createSnowCrowd(context));
   const lens=createSnowCamera(context);
   const crystal=own(createSnowCrystal(context));
   const timing=createTiming(scope),race=timing.race;
   const plan={black:false,blue:false},state=physics.state;
   const run={phase:'ready',panel:'',station:0,sprint:false,assist:true,board:'ski',foot:1,plan,crystal:0,lookout:'',
     view:'follow',muted:audio.silent,practice:false,best:0,detail:'',until:0,skip:false};
   const hud=own(createSnowHud({run,race,route,env,lift,act,state,training:physics.park.status}));
   const controls=own(createSnowInput({root:hud.root,run,act,lens}));
   const interpolator=createInterpolation(state);
   const perf=inspect?measurements():null;
   let advance,alpha=1,dirty=true,resetClock=true,frames=0,draws=0,triangles=0;
   // Optional still links stop at the station. Orbit and zoom redraw on
   // input. Skiing and lift motion always use the normal world clock.
   let redraw=2;
   if(still){
     const wake=e=>{if(e.type!=='pointermove'||e.buttons)redraw=2};
     for(const e of ['pointermove','wheel','pointerdown','pointerup','keydown','resize','hashchange']){
       window.addEventListener(e,wake,{passive:true,capture:true});
       disposers.push(()=>window.removeEventListener(e,wake,true));
     }
   }
   const show=(text,seconds=2.25)=>{run.detail=text;run.until=env.time+seconds};
   function refresh(){
     run.best=timing.best(run.board,plan);
     dirty=true;hud.sync();
   }
   function park(s,speed=0,snap=true){
     surface.breakTrail();controls.clear();if(snap)lens.reset();
     physics.reset({s,board:run.board,foot:run.foot,plan,speed});
     interpolator.save();advance=createStepper(120,24);
     alpha=1;dirty=true;resetClock=true;
   }
   let previousBlack=false;
   function observe(id){
     if(run.phase!=='ready'||(id&&!Object.hasOwn(lookouts,id)))return;
     controls.clear();lens.reset();lens.lookout.set(id);
     run.lookout=id;run.panel='';run.detail='';
     syncHash();resetClock=true;refresh();hud.focus();
   }
   function syncHash(){
     hash=snowHash({lookout:run.lookout,sprint:run.sprint,weather:env.weather});
     keepRoute();
   }
   const startMark=()=>run.sprint?chute.start:stationAt[run.station];
   function station(n,practice=false,sprint=false){
     if(run.lookout){lens.lookout.set('');run.lookout=''}
     const at=sprint?chute.start:stationAt[n];
     const point=route.at(at,0,plan);
     if(!Number.isFinite(point.x+point.y+point.z)){show('站点暂未就绪');return}
     if(sprint&&!run.sprint){previousBlack=plan.black;plan.black=true}
     if(!sprint&&run.sprint)plan.black=previousBlack;
     run.sprint=sprint;syncHash();
     lift.cancel();run.phase='ready';run.station=n;run.panel='';
     run.practice=practice||sprint||n===1;run.detail='';run.skip=false;
     timing.reset(at,run.practice,sprint);
     park(at);crowd.meet(at,plan);refresh();
   }
   function start(){
     if(run.phase!=='ready'||run.station>1)return;
     const s=startMark();
     timing.reset(s,run.practice,run.sprint);
     run.phase='slide';run.panel='';run.detail='';
     park(s,3.5,false);refresh();perf?.reset();
     hud.focus();
   }
   function board(){
     if(run.sprint||!['ready','finish'].includes(run.phase)||run.station===0)return;
     if(!lift.board(run.station,run.board,run.foot))return;
     run.panel='';run.detail='';run.phase='ride';run.skip=false;
     controls.clear();lens.reset();surface.breakTrail();resetClock=true;refresh();
     hud.focus();
   }
   function panel(id){
     controls.clear();
     run.panel=id;resetClock=true;hud.sync();hud.focus();
     if(id)audio.mountain(null);
   }
   function changeBranch(branch,enabled){
     if(run.sprint)return;
     const s=branch==='black'?1530:2895;
     if(run.phase==='slide'&&(state.s>=s||race.checkpoint>=(branch==='black'?2:4)))return;
     plan[branch]=enabled;
     // A stopped skier at the junction has not yet committed to a trail.
     if(run.phase==='ready'){
       if(run.station===1)park(2895);
       crowd.reroute(startMark(),plan);
     }
     refresh();
   }
   function act(id){
     if(!leaving)return;
     if(id==='exit')return leave();
     if(id.startsWith('see-'))return observe(id.slice(4));
     if(id==='crystal-next'&&run.lookout==='crystal'){
       run.crystal=(run.crystal+1)%habits.length;
       refresh();return;
     }
     if(run.lookout&&!run.panel&&['start','board','confirm','escape','view'].includes(id))return observe('');
     if(id==='escape')return panel(run.panel?'':'pause');
     if(id==='resume')return panel('');
     if(id==='map')return panel(run.panel==='map'?'':'map');
     if(id==='confirm'){
       if(run.panel)return panel('');
       if(run.phase==='finish')return act('again');
       if(run.phase==='ready')return run.station===2?board():start();
       return;
     }
     if(id==='mute'){audio.toggle();run.muted=audio.silent;hud.sync();return}
     if(id==='weather'){
       env.weather=env.weather==='clear'?'snow':env.weather==='snow'?'storm':'clear';
       syncHash();show(conditions[env.weather]);hud.sync();return;
     }
     if(id==='assist'){run.assist=!run.assist;show(run.assist?'弯道辅助已开启':'自由滑行 · 自主控速');hud.sync();return}
     if(id==='view'){
       run.view=lens.cycle();show(views[run.view]+'视角');dirty=true;hud.sync();return;
     }
     if(id==='center')return lens.center();
     if(id==='sprint'){
       station(0,true,true);hud.focus();return;
     }
     if(id.startsWith('warp-')){
       const n=Number(id.slice(-1));if(!Number.isInteger(n)||n<0||n>2)return;
       station(n,run.phase==='slide');hud.focus();return;
     }
     if(id==='again'){station(0,false,run.sprint);hud.focus();return}
     if(id==='black'||id==='blue')return changeBranch(id,!plan[id]);
     if(id==='reset'&&run.phase==='slide'){
       if(run.sprint){station(0,true,true);start();return}
       run.panel='';run.practice=true;
       const s=timing.rewind();
       park(s,3.5);show('回到检查点 · 本趟练习');refresh();hud.focus();return;
     }
     if(run.panel)return;
     if(id==='board')return board();
     if(id==='skip'&&run.phase==='ride'){
       if(lift.skip()){run.skip=true;hud.sync()}
       return;
     }
     if((id==='main'||id==='detour')&&run.phase==='slide'&&!run.sprint){
       if(state.s>=2895)return;
       const branch=state.s<1530?'black':'blue';
       changeBranch(branch,id==='detour');
       show(plan[branch]?branch==='black'?'已选岩门陡槽':'已选松林缓线':'已选主线');return;
     }
     if(run.phase!=='ready')return;
     if(id==='start')return start();
     if(id==='ski'||id==='snowboard'||id==='foot'){
       if(id==='foot')run.foot*=-1;
       else run.board=id;
       park(startMark());refresh();hud.focus();
     }
   }
   if(inspect)scene.onAfterRender=()=>{
     draws=renderer.info.render.calls;
     triangles=renderer.info.render.triangles;
   };
   function fixed(step){
     if(run.phase!=='slide'&&run.phase!=='braking')return;
     const prev=interpolator.prev;
     interpolator.save();
     const t=inspect?performance.now():0;
     const note=physics.park.status.serial;
     physics.step(step,controls.read());
     if(note!==physics.park.status.serial&&run.phase==='slide'&&!run.sprint)show(physics.park.status.event,.98);
     const v=inspect?performance.now():0;
     surface.stamp(state,step);
     if(perf)perf.step(v-t,performance.now()-v);
     if(run.phase==='braking'){
       if(state.parked||state.speed<.1||state.s>4806){
         run.phase='finish';run.station=run.sprint?0:2;run.detail='';refresh();
       }
       return;
     }
     const check=race.checkpoint;
     timing.tick(step,prev,state);
     if(race.finished){
       controls.clear();run.phase='braking';run.detail='';refresh();
     }else if(race.checkpoint!==check){
       const info=race.splits[race.splits.length-1];
       const speed=check===2&&plan.black?'　极速 '+race.chute.peak.toFixed(1)+' km/h':'';
       show(sectionName(check,plan)+'　'+displayTime(info.seconds)+speed+'　✓',2.6);
     }else if(state.fallen&&!prev.fallen)show('摔倒 · 正在起身',1.5);
   }
   function update(delta){
     const paused=!!run.panel;
     if(paused&&!dirty)return;
     const freeze=still&&run.phase==='ready';
     if(freeze&&!dirty&&redraw<=0)return;
     env.still=freeze;
     if(freeze)redraw--;
     const dt=paused||resetClock?0:Math.min(delta,.2);
     resetClock=false;
     env.time+=dt;
     perf?.begin();
     if(run.phase==='slide'||run.phase==='braking')alpha=advance(dt,fixed);
     const cpu=perf?.mark(1);
     const aboard=run.phase==='ride';
     if(aboard){
       lift.update(dt,state);
       if(lift.status.done){
         station(lift.status.to);
         hud.focus();
       }
     }
     const pose=run.phase==='ride'?'lift':run.phase==='ready'?'ready':run.phase==='finish'?'arrive':'ski';
     const p=interpolator.at(alpha,pose);
     const seat=lift.seat;
     if(seat){
       const pos=seat.position;
       p.x=pos.x;p.y=pos.y-.8;p.z=pos.z;p.yaw=seat.yaw;p.speed=0;
     }
     lens.update(dt,p,seat);
     crystal.update(lens.lookout.frame,lens.lookout.target,run.crystal);
     camera.updateMatrixWorld();
     if(!aboard||!seat)lift.update(aboard?0:dt,p);
     rig.group.visible=!run.lookout&&run.view!=='helmet';
     rig.update(dt,p,seat);
     crowd.update(dt,p,run.phase==='ready');
     perf?.mark(4);
     surface.update(dt,p);perf?.mark(5);
     terrain.update(dt,p);obstacles.update();perf?.mark(6);
     forest.update(dt,p);perf?.mark(7);
     weather.update(dt,p);lights.update(dt,p,seat);perf?.mark(8);
     renderer.shadowMap.needsUpdate=true;
     render(camera,scene);
     perf?.mark(9);
     if(freeze)audio.mountain(null);
     else if(!paused)audio.mountain(p,weather.status.gust,seat?.kind==='cabin');
     hud.update(p,dirty);
     perf?.mark(10);
     frames++;dirty=false;perf?.add(dt,cpu);
   }
   function suspend(){
     controls.clear();
     if(!run.panel&&(run.phase==='slide'||run.phase==='braking'||run.phase==='ride'))panel('pause');
     resetClock=true;
   }
   function blur(){
     // In the isolated extension bench the visible toolbar shares the same
     // browser tab. A switch to the background still freezes the simulation.
     if(bench&&window!==window.parent&&!document.hidden){controls.clear();return}
     suspend();
   }
   function visibility(){if(document.hidden)suspend();else resetClock=true}
   window.addEventListener('blur',blur);document.addEventListener('visibilitychange',visibility);
   disposers.push(()=>{
     window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',visibility);
     scene.environment=null;scene.clear();
   });
   station(0,false,initialSprint);
   if(initialLookout)observe(initialLookout);
   hud.focus();
   return {update,key:controls.key,
     clearSkillInput:controls.clear,
     get skillContext(){return run.panel?'':run.lookout?'lookout':'ski'},
     get skillStage(){
       // The rig shares the interpolated render pose, including lift seats.
       return {scene,camera,origin:run.lookout?null:rig.group.position,lift:1.23,range:15,floorAt:route.height,
         follow:true,freePitch:true,wake:()=>{dirty=true}};
     },
     navigate(target){
       if(!target||run.phase!=='ready')return keepRoute();
       env.weather=target.weather;
       if(!target.lookout&&run.sprint!==target.sprint)station(0,false,target.sprint);
       observe(target.lookout);
     },
     resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();dirty=true},
     get status(){
       const {x,y,z,s,d,edge,lean,speed,grounded,fallen,airTime,pressureL,pressureR,charge,slope,bank,segment,
         lane,surfaceY,boardYaw,clearance,parked,fallCause,impact,brake,slip,landingSpeed}=state;
       const h=lift.seat?.position;
       return {active:true,version:'jx-4650-v2',sprint:run.sprint,seed:0x3972eb5,hz:120,frames,draws,triangles,
         phase:run.phase,station:run.station,panel:run.panel,board:run.board,foot:run.foot,assist:run.assist,view:run.view,lookout:run.lookout,
         room:state.width*.5-Math.abs(state.d),
         plan:{...plan},clock:env.time,x,y,z,s,d,edge,lean,speed,grounded,fallen,airTime,pressureL,pressureR,charge,
         slope,bank,segment,lane,surfaceY,boardYaw,clearance,parked,fallCause,impact,brake,slip,landingSpeed,
         lift:{...lift.status,passenger:h?.toArray()},screen:camera.position.toArray(),weather:env.weather,
         crystal:run.lookout==='crystal'?habits[run.crystal]:null,park:{...physics.park.status},
         climate:{...weather.status},massif:terrain.massif,crowd:{...crowd.status},surface:{...surface.status},wind:env.wind.toArray(),
         tracks:state.boards.map(b=>surface.sample(b.x,b.z,{})),
         physics:state.boards.map(b=>[b.pressure,b.flex,b.grounded,b.yaw,b.slope,b.edge]),
         race:{...race},stats:perf?.sample,cost:perf?.report(),memory:memory()};
     }};
 }
 return {enter,keepRoute,get active(){return !!leaving},
   get skillContext(){return current?.skillContext||''},
   get skillStage(){return current?.skillStage},
   clearSkillInput(){current?.clearSkillInput()},
   navigate(target){if(current)current.navigate(target);else keepRoute()},
   resize(){current?.resize()},
   key(e){
     if(current)return current.key(e);
     e.stopImmediatePropagation();
     if(e.type==='keydown'&&e.code==='Escape')leave();
   },
   update(delta){
     if(!current)return;
     try{
       current.update(delta);
       if(arrival){arrival.remove();arrival=null}
     }catch(e){fail(e)}
   },
   get status(){return current?.status||{active:false,error,last,memory:memory()}}};
}
