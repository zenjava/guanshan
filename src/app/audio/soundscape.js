import {attackCue,duelCue,lightningCue} from '../../engine/resources/audio-events.js';
import {createAudioSession} from '../../engine/runtime/audio-session.js';
import {createMixer} from '../../engine/platform/browser/audio-mixer.js';
import {createAudioPanel} from '../../engine/presentation/audio-panel.js';
import {saves} from '../../engine/resources/saves.js';
// Web Audio uses the listener's actual camera position. Original source
// recordings are decoded on the first gesture. Only one copy of each loop runs.
import {binary} from '../../engine/resources/pack-reader.js';
import {climate} from '../../world/weather/application/weather.js';
import {isBrook} from '../../world/terrain/application/valley.js';
import {jettyFloor} from '../../world/water/domain/jetty.js';
import {falls,inlet,waterway,spring,springStart,springLip} from '../../world/water/domain/watershed.js';
import {upperJoin,lowerJoin} from '../../world/water/domain/creek-course.js';
import {createCourtSound} from '../../features/basketball/audio/basketball-sound.js';
import {fireworkSound} from '../../features/fireworks/audio/firework-sound.js';
import {createStormSound} from '../../features/characters/audio/storm-sound.js';
import {createSurfAudio} from '../../world/ocean/audio/surf-audio.js';
import {createSkillSound} from './skill-sound.js';
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
const {sqrt,hypot,exp}=Math;
const smooth=(a,b,v)=>{const k=clamp((v-a)/(b-a));return k*k*(3-2*k)};
export function soundWorld({camera,walker,flight,terrain,creek}){
 const storage=new URLSearchParams(location.search);
 const storeKey='guanshan-volume-v1'+(storage.has('inspect')&&storage.has('world')?':inspect':'');
 const prefs=saves.load(storeKey);
 const panel=createAudioPanel(prefs);
 let ctx,environment,action,loading,mixer,play,setLoop,ready=false;
 let courtSound,pyro,surf,skills,skillGeneration=0;
 let surfOn=false,stormSound,localStorm=false,stormPaused=false,stormGeneration=0;
 let lastStep=0,wasAir=false,wasFlying=false,airTime=0,birdTime=1.8,counter=0,stepIndex=0,lastThunder=-1;
 function open(){
   mixer=createMixer(()=>ready&&!panel.hidden()&&!session.muted);
   ({ctx,environment,action,play,setLoop}=mixer);
   ctx.addEventListener('statechange',resumeStorm);
   loading=decode().catch(err=>{panel.describe('声音素材解码失败，画面可继续操作。');console.error('音效加载失败',err)});
   return mixer;
 }
 const session=createAudioSession({
   open,hidden:panel.hidden,
   render(levels,off){panel.render(levels,off);if(!off&&localStorm)resumeStorm()},
   persist:data=>saves.save(storeKey,data),
   clearEffects(pause){
     setSurf(null);clearCourt();
     skillGeneration++;skills?.clear();
     if(!pause)pyro?.clear();
     if(pause||session.silent||panel.hidden()){stormGeneration++;stormSound?.clear()}
   },
   unavailable:()=>panel.describe('此浏览器未能启动音频，请允许播放声音。'),
 },panel.levels,!!prefs?.muted);
 const {pause,unlock,toggle}=session;
 const effects={rifle:[.39,1],sniper:[.46,.981]};
 let lastAction='',actionCount=0;
 function soundAction(kind){
   if(!Object.hasOwn(effects,kind)||!ready||!mixer.has(kind))return;
   const [gain,rate]=effects[kind];
   const n=play(kind,action,gain,-.04,rate*(.975+Math.random()*.047));
   if(n){lastAction=kind;actionCount++}
 }
 function skillSound(detail){
   if(!session.audible)return;
   const generation=skillGeneration;
   function playNow(){
     if(generation!==skillGeneration||!session.audible||ctx.state!=='running')return;
     skills??=createSkillSound(mixer);
     const pan=Number.isFinite(detail.x)&&Number.isFinite(detail.z)?panTo(detail.x,detail.z):0;
     skills.play({...detail,pan});
     if(!detail.impact){
       lastAction=detail.form||detail.skill||'art-'+(detail.index??1);
       actionCount++;
     }
   }
   if(ctx?.state==='running'){playNow();return}
   unlock();
   if(!mixer)return;
   const queued=performance.now();
   ctx.resume().then(()=>{if(performance.now()-queued<420)playNow()}).catch(()=>{});
 }
 attackCue.listen(detail=>{
    const k=detail?.kind;
    if(!session.audible)return;
    if(detail.form||k==='knife'||k==='bow'){skillSound({...detail,form:detail.form||k});return}
    if(!effects[k])return;
    if(!ready){unlock();const now=performance.now();loading?.then(()=>{if(performance.now()-now<360)soundAction(k)});return}
    soundAction(k);
 });
 duelCue.listen(detail=>{
    if(detail.name==='art'||detail.name==='weapon-impact'||detail.name==='land'){
      skillSound({...detail,impact:detail.name!=='art'});
      return;
    }
    if(!ready||session.muted)return;
    const {name,x,z}=detail;
    const pan=Number.isFinite(x)?panTo(x,z):0;
    if(name==='red'){
      const d=hypot(x-camera.position.x,z-camera.position.z);
      const bow=detail.kind==='bow';
      play(bow?'bow':'rifle',action,clamp(.24/(.84+.037*d),.058,.27),pan,.88+Math.random()*.12,6800,0,1.1);
    }else if(name==='tag'||name==='hit'){
      play('boots',action,name==='hit'?1.26:.87,pan,1.15,2900,1.03,.32);
    }
 });
 async function decode(){
   await Promise.all(Object.entries(panel.sources()).map(async([key,source])=>{
     await mixer.decode(key,await binary(source),['rain','water','wind'].includes(key));
   }));
   for(const [id,key] of [['leaves','wind'],['creek','water'],['drizzle','rain'],['slip','wind'],['cloth','rain']]){
     const effect=id==='slip'||id==='cloth';
     mixer.repeat(id,key,effect?action:environment,effect,id==='slip'?2.87:0);
   }
   ready=true;lastStep=walker.stepCount||0;resumeStorm();
   panel.describe('雷声随距离延迟。风声和脚步随速度变化。按 U 静音。');
 }
 panel.bind(session);
 // Basketball is driven only by live contact events. It shares the existing
 // effects bus, limiter and master gain, without adding a village frame hook.
 function court(event,ball){
   if(!event||!ready||ctx.state!=='running'||!session.audible)return false;
   courtSound??=createCourtSound(ctx,action,camera);
   return courtSound.play(event,ball);
 }
 function clearCourt(){
   courtSound?.clear();
   courtSound=undefined;
 }
 function firework(type,strength,position){
   if(!ready||ctx.state!=='running'||!session.audible)return;
   pyro??=fireworkSound(ctx,action,camera);
   pyro.play(type,strength,position,panTo(position.x,position.z));
 }
 function panTo(x,z){
   const dx=x-camera.position.x,dz=z-camera.position.z;
   const mat=camera.matrixWorld.elements;
   return clamp((mat[0]*dx+mat[2]*dz)/Math.max(3,hypot(dx,dz)),-.93,.93);
 }
 function resumeStorm(){
   if(!localStorm||stormPaused||!ready||ctx?.state!=='running'||session.silent||panel.hidden())return;
   stormSound??=createStormSound(mixer);
   stormSound.rain(true);
 }
 async function thunder(detail) {
   if(detail.thor==='end'||detail.thor==='suspend'){
     stormPaused=detail.thor==='suspend';
     if(!stormPaused)localStorm=false;
     stormGeneration++;stormSound?.clear();
     return;
   }
   if(detail.thor==='begin'){localStorm=detail.independent;stormPaused=false}
   if(detail.thor==='resume'){stormPaused=false;resumeStorm();return}
   if(stormPaused||session.silent||panel.hidden())return;
   const token=stormGeneration,started=performance.now();
   unlock();
   if(!ctx)return;
   if(!ready)await loading;
   if(!ready||token!==stormGeneration||session.silent||panel.hidden()||ctx.state!=='running')return;
   stormSound??=createStormSound(mixer);
   stormSound.rain(localStorm);
   const elapsed=(performance.now()-started)*.001;
   if(detail.thor==='begin'||elapsed>detail.delay+.32)return;
   const time=stormSound.strike(detail,elapsed);
   if(time!==undefined){lastThunder=time;counter++}
 }
 lightningCue.listen(async detail=>{
   if(detail.thor)return thunder(detail);
   if(!ctx||session.muted||panel.hidden())return;
   const {x,z,distance,delay,intensity,hostile}=detail;
   const t=ctx.currentTime;
   if(!ready)await loading;
   if(!climate.conditions.storm||!ready)return;
   const amp=clamp(1.18/(.75+distance/1200),.32,1.21)*(.6+.4*intensity);
   const hz=clamp(13000/(1+distance/730),1950,13500);
   const rate=.92+.135*Math.random();
   const delta=Math.max(0,t+delay-ctx.currentTime);
   const hit=play('thunder',environment,(hostile?1.35:2.6)*amp,panTo(x,z)*.67,rate,hz,.074,hostile?1.45:9.38,delta);
   if(hit){lastThunder=hit.at;counter++;}
 });
 let lastCloudStep=-1;
 function setSurf(frame){
   const on=!!frame&&ctx?.state==='running'&&!session.silent&&!panel.hidden();
   if(on){
     surf??=createSurfAudio(ctx,environment);
     surf.update(frame.hs,frame.phase,frame.distance,frame.submerged);
   }
   if(on!==surfOn){surfOn=on;surf?.setAudible(on)}
 }
 function step(dt,paused=false,journey=null,surfFrame=null){
   setSurf(paused||journey?null:surfFrame);
   if(!ready||ctx.state!=='running'||session.muted)return;
   mixer.updateScheduled(climate.conditions.storm);
   if(journey){
     // The island camera is local to its own scene. Do not place the river,
     // birds or ground-level showers at those local coordinates.
     const count=journey.footsteps,flow=clamp(Math.abs(journey.climb)/569);
     setLoop('leaves',.85+.41*flow,0,2850,.74);
     setLoop('drizzle',0);setLoop('creek',0);
     setLoop('slip',2.4+20*flow,.035,480+1470*flow,.85+1.23*flow,.19);
     setLoop('cloth',.28+flow*2.1,0,640+1740*flow,1.02+.53*flow,.12);
     if(count>=0&&lastCloudStep>=0&&count!==lastCloudStep)
       play('boots',action,2.3,(count%2?.13:-.13),1.04,11000,1.037,.24);
     lastCloudStep=count;
     return;
   }
   lastCloudStep=-1;
   const pos=camera.position,s=climate.state;
   const roof=terrain.roofAt(pos.x,pos.z),under=roof&&roof.y>pos.y+.2;
   const high=Math.max(0,pos.y-terrain.ground(pos.x,pos.z));
   const breeze=clamp(s.wind*(s.gust||1)/6,0,1.5);
   const dash=flight.active?flight.speed:0,rush=1-exp(-dash/53);
   const actor=walker.active&&!paused&&!flight.active&&!walker.flying&&!walker.portrait;
   const speed=actor?hypot(walker.velocity.x,walker.velocity.z):0;
   // Carry the stream beyond the old bridge. Blend in the broader source at
   // the foot of the cascade without starting an additional audio stream.
   const x=clamp(pos.x,springStart,inlet.x);
   const reach=x<=springLip?spring(x):x<upperJoin||x>lowerJoin?waterway(x):null;
   const z=reach?reach.z:creek(x);
   const proximity=1/(1+(hypot(x-pos.x,z-pos.z,pos.y-(reach?.y??-9))/15.3)**2);
   const torrent=pos.x<falls.x+96?1-smooth(7,95,hypot(pos.x-falls.x,pos.y-falls.y-6,pos.z-falls.z)):0;
   const exposed=under?.46:1;
   const open=paused?.13:1;
   const wet=clamp(s.rain);
   setLoop('leaves',open*(2.9+12*breeze)*exposed*(1-.45*wet),panTo(pos.x+s.vx,pos.z+s.vz)*.265,under?2230:10240,.85+.22*breeze);
   setLoop('drizzle',open*wet*(under?11:8.7),0,under?5110:14600,.91+.17*wet);
   setLoop('creek',open*(proximity*1.55+torrent*3.3)*(1-.43*wet)*exposed,
     panTo(x+(falls.x-x)*torrent,z+(falls.z-z)*torrent),under?2400:11580-5310*torrent,.998+wet*.069-.22*torrent);
   setLoop('slip',open*rush*27,0,345+2011*rush,.91+1.78*rush,.137);
   setLoop('cloth',open*(rush*4.3+smooth(2,12,speed)*2.21),0,690+2037*rush,1.23+.38*rush,.11);
   const count=walker.stepCount||0,jumping=actor&&walker.airborne;
   if(jumping)airTime+=dt;
   const landed=wasAir&&!jumping&&actor;
   const landedSword=wasFlying&&!flight.active&&actor;
   if(actor&&!jumping&&(count!==lastStep||landed||landedSword)){
     const foot=walker.position,wetFoot=isBrook(foot.x,foot.z)&&!Number.isFinite(jettyFloor(foot.x,foot.z));
     const roof=walker.onRoof;
     const i=stepIndex++%4;
     const strike=[0,1.037,2.033,3.136][i],gain=[6.6,1.59,9.3,10.5][i];
     const energy=landed?clamp(.9+airTime,.92,1.82):landedSword?1.24:.6+.39*smooth(.15,10,speed);
     play('boots',action,gain*energy,(i%2?.12:-.12),(.95+.12*Math.random())*(roof?1.18:1),roof?14880:high<4?6610:4350,strike,.26);
     if(wetFoot)play('water',action,1.8,0,1.2,7500,2.2,.38);
     if(landed||landedSword)airTime=0;
   }
   if(actor&&jumping&&!wasAir)play('boots',action,1.52,0,1.19,5830,1.035,.28);
   if(!wasFlying&&flight.active)play('wind',action,14,0,2.23,8500,2.1,.95);
   lastStep=count;wasAir=jumping;wasFlying=flight.active;
   birdTime-=dt;
   if(birdTime<=0&&!paused){
     birdTime=7+Math.random()*18;
     const nearRoof=hypot(pos.x-9.07,pos.z-5.4,pos.y-6.3);
     const audible=(1-wet)**2*(1-smooth(13,49,high))*(1-.95*rush);
     const skip=Math.random()<.5?0:2.1;
     play('birds',environment,(.63+1.26/(1+nearRoof/17))*audible,nearRoof<45?panTo(9.07,5.4):Math.random()*1.6-.8,.965+Math.random()*.09,under?5560:15500,skip,skip?3.38:1.98);
   }
 }

 // The ridge uses the existing environment, effects and mute controls. Edge
 // hiss follows actual lateral slip, not the state of the steering keys.
 let skiAir=0,skiLanding=0;
 function mountain(s,wind,cabin=false){
   setSurf(null);
   if(!s){
     skiAir=0;
     if(ready)mixer.silenceLoops();
     return;
   }
   if(!ready||ctx.state!=='running'||session.muted)return;
   const t=ctx.currentTime;
   const v=clamp(s.speed/25),air=clamp(wind/13),glide=s.pose==='ski'&&s.grounded;
   const scrape=glide?clamp(Math.abs(s.slip)*.18+Math.abs(s.edge)*.43):0;
   const pan=clamp(s.lean*.3,-.36,.36),open=cabin?.23:1;
   setLoop('leaves',open*(1.85+5.2*air),.06,1150+1850*air,.66+.19*air,.25);
   setLoop('creek',0);
   setLoop('slip',open*(1.24+5.3*air+11.5*v),-pan,315+1520*v,.84+.93*v,.12);
   setLoop('cloth',open*(.06+1.62*v),pan,810+1450*v,1.05+.47*v,.09);
   setLoop('drizzle',glide?(1.3*v+scrape*7.3):0,pan,2460+10500*scrape,1.01+.45*v+scrape*.34,.051);
   if(s.pose==='ski'&&!s.grounded)skiAir=Math.max(skiAir,s.airTime||0);
   else{
     if(s.pose==='ski'&&skiAir>.15&&t-skiLanding>.45){
       play('boots',action,Math.min(6.2,1.48+skiAir*3.8),pan,.84,4700,1.037,.3);
       skiLanding=t;
     }
     skiAir=0;
   }
 }
 const getActionBus=()=>ready&&!session.muted&&!panel.hidden()&&ctx?.state==='running'?{ctx,action}:null;
 function water(dt,depth,speed,mode){
   setSurf(null);
   if(!ready||ctx.state!=='running'||session.muted)return;
   const deep=depth>1,flow=Math.min(1,speed/18);
   setLoop('leaves',deep?0:1.48,0,4400);
   setLoop('drizzle',deep?0:climate.state.rain*7.2);
   setLoop('creek',deep?.84+.52*flow:1.21,0,deep?520:4920,deep?.68:.91);
   setLoop('slip',deep?1.34+flow*6:0,0,640+flow*432,mode==='submarine'?.62:.81);
   setLoop('cloth',0);
 }
 return {step,pause,unlock,court,clearCourt,firework,getActionBus,mountain,water,toggle,get silent(){return session.silent},stopFireworks:()=>pyro?.clear(),get status(){
   return {lastAction,actionCount,skillVoices:skills?.active??0,ready,stormVoices:stormSound?.voices??0,stormRain:!!stormSound?.raining,surf:surfOn,muted:session.muted,context:ctx?.state,loops:mixer?.count??0,time:ctx?.currentTime,lastThunder,counter,steps:stepIndex,rms:mixer?.rms()??0};
 }};
}
