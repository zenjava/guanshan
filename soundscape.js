// Web Audio uses the listener's actual camera position. Original source
// recordings are decoded on the first gesture. Only one copy of each loop runs.
import {climate} from './weather.js';
import {isBrook} from './valley.js';
import {falls,inlet,waterway,spring,springStart,springLip} from './watershed.js';
import {upperJoin,lowerJoin} from './creek-course.js';
import {createCourtSound} from './basketball-sound.js';
import {fireworkSound} from './firework-sound.js';
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
const {sqrt,hypot,exp}=Math;
const smooth=(a,b,v)=>{const k=clamp((v-a)/(b-a));return k*k*(3-2*k)};
export function soundWorld({camera,walker,flight,terrain,creek}){
 const $=s=>document.getElementById(s);
 const icon=$('audio'),panel=$('sound-panel'),mute=$('mute'),help=$('audio-desc');
 const volumes=[$('master-level'),$('nature-level'),$('action-level')];
 const storage=new URLSearchParams(location.search);
 const storeKey='guanshan-volume-v1'+(storage.has('inspect')&&storage.has('world')?':inspect':'');
 let muted=false,pausedByArena=false,ctx,master,environment,action,limiter,analyser,samples,loading,ready=false;
 let courtSound,pyro;
 let lastStep=0,wasAir=false,wasFlying=false,airTime=0,birdTime=1.8,counter=0,stepIndex=0,lastThunder=-1;
 const loops={},voices=new Set(),scheduled=new Set(),levels=new Float32Array(256);
 try{
  const prefs=JSON.parse(localStorage.getItem(storeKey));
  if(prefs){muted=!!prefs.muted;volumes.forEach((el,i)=>el.value=prefs.levels[i]);}
 }catch{}
 function updateVolume(save=true){
   const values=volumes.map(q=>+q.value);
   const off=muted||values[0]===0;
   volumes.forEach((q,i)=>q.nextElementSibling.textContent=values[i]+'%');
   mute.textContent=off?'开启声音':'静音';
   mute.setAttribute('aria-pressed',String(off));
   $('sound-waves').setAttribute('d',off?'M16 10l5 5m0-5-5 5':'M15.5 9q3 3 0 6M18 6q6 6 0 12');
   icon.title=off?'场景已静音 · 点击设置音量':'场景音效 · U 静音';
   if(ctx){
    // Keep the user's setting independent of tab visibility.
    const t=ctx.currentTime;
    if(off||!values[2]||document.hidden){clearCourt();pyro?.clear()}
    master.gain.setTargetAtTime(off||document.hidden?0:(values[0]/100)**1.5,t,.018);
    environment.gain.setTargetAtTime(values[1]/100,t,.035);
    action.gain.setTargetAtTime(values[2]/100,t,.035);
   }
   if(save)try{localStorage.setItem(storeKey,JSON.stringify({muted,levels:values}))}catch{}
 }
 function panelState(on){
   if(on&&!$('climate').hidden)$('shutWeather').click();
   panel.hidden=!on;icon.setAttribute('aria-expanded',String(on));
 }
 icon.onclick=()=>panelState(panel.hidden);
 $('sound-close').onclick=()=>panelState(false);
 document.addEventListener('pointerdown',e=>{
   if(!panel.hidden&&!panel.contains(e.target)&&!icon.contains(e.target))panelState(false);
 },true);
 function toggle(){
  if(+volumes[0].value===0){volumes[0].value=65;muted=false;}
  else muted=!muted;
  updateVolume();if(!muted)unlock();
 }
 mute.onclick=toggle;
 window.addEventListener('keydown',e=>{
   if(e.code==='KeyU'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();toggle();}
   if(e.key==='Escape')panelState(false);
 });
 volumes.forEach(q=>q.oninput=()=>{if(q===volumes[0]&&+q.value>0)muted=false;updateVolume();unlock()});
 function seam(buffer){
   const fade=Math.round(.61*buffer.sampleRate),length=buffer.length-fade;
   const out=ctx.createBuffer(buffer.numberOfChannels,length,buffer.sampleRate);
   for(let j=0;j<buffer.numberOfChannels;j++){
     const src=buffer.getChannelData(j),dst=out.getChannelData(j);
     dst.set(src.subarray(fade));
     for(let n=0;n<fade;n++){
       const a=n/(fade-1)*Math.PI*.5;
       dst[length-fade+n]=src[length+n]*Math.cos(a)+src[n]*Math.sin(a);
     }
   }
   return out;
 }
 function graph(name,bus,repeat=false){
   const source=ctx.createBufferSource(),gain=ctx.createGain(),panner=ctx.createStereoPanner(),filter=ctx.createBiquadFilter();
   source.buffer=samples[name];source.loop=repeat;
   filter.type='lowpass';filter.Q.value=.48;filter.frequency.value=15800;
   gain.gain.value=0;
   source.connect(filter).connect(panner).connect(gain).connect(bus);
   return {source,gain:gain.gain,pan:panner.pan,cut:filter.frequency,filter};
 }
 function setLoop(name,level,pan=0,cut=13500,rate=1,decay=.25){
   const n=loops[name],t=ctx.currentTime;
   n.gain.setTargetAtTime(level,t,decay);
   n.pan.setTargetAtTime(clamp(pan,-1,1),t,.17);
   n.cut.setTargetAtTime(clamp(cut,160,17000),t,.19);
   n.source.playbackRate.setTargetAtTime(rate,t,.16);
 }
 function play(name,bus,level,pan=0,rate=1,cut=14500,start=0,length,wait=0){
   if(!ready||voices.size>23||level<=.001||document.hidden||muted)return;
   const node=graph(name,bus),a=ctx.currentTime+wait;
   const dur=Math.min(length||Infinity,node.source.buffer.duration-start);
   if(dur<=.02)return;
   node.source.playbackRate.value=rate;
   node.pan.value=clamp(pan,-1,1);node.cut.value=cut;
   node.gain.setValueAtTime(0,a);
   node.gain.linearRampToValueAtTime(level,a+Math.min(.009,.1*dur));
   node.gain.setValueAtTime(level,a+dur*.82/rate);
   node.gain.linearRampToValueAtTime(0,a+dur/rate);
   node.source.onended=()=>{voices.delete(node);scheduled.delete(node);node.source.disconnect()};
   voices.add(node);
   node.source.start(a,start,dur);
   node.at=a;
   if(wait>0)scheduled.add(node);
   return node;
 }
 const effects={knife:[.38,.986],bow:[.48,1],rifle:[.39,1],sniper:[.46,.981]};
 let lastAction='',actionCount=0;
 function soundAction(kind){
   if(!Object.hasOwn(effects,kind)||!ready||!samples[kind])return;
   const [gain,rate]=effects[kind];
   if(kind==='knife')play('wind',action,.225,-.08,2.8,8500,2.91,.55);
   const n=play(kind,action,gain,kind==='bow'?.03:-.04,rate*(.975+Math.random()*.047));
   if(n){lastAction=kind;actionCount++}
 }
 window.addEventListener('guanshan-attack',e=>{
    const k=e.detail?.kind;if(!effects[k]||muted)return;
    if(!ready){unlock();const now=performance.now();loading?.then(()=>{if(performance.now()-now<360)soundAction(k)});return}
    soundAction(k);
 });
 window.addEventListener('guanshan-duel',e=>{
    if(!ready||muted)return;
    const {name,x,z,index}=e.detail;
    const pan=Number.isFinite(x)?panTo(x,z):0;
    if(name==='red'){
      const d=hypot(x-camera.position.x,z-camera.position.z);
      play('rifle',action,clamp(.24/(.84+.037*d),.058,.27),pan,.88+Math.random()*.12,6800,0,1.1);
    }else if(name==='art'){
      play('wind',action,1.18,0,index===3?1.66:2.44,9110,1.95,index===3?2:.77);
      play('knife',action,.35,-.06,index===2?1.24:.89);
      if(index===2)for(let i=0;i<3;i++)play('knife',action,.18,i*.55-.55,1.46+i*.12,7200,0,.45,.08+i*.086);
    }else if(name==='land'&&index===3){
      play('thunder',action,.54,0,1.42,4580,.098,1.98);
    }else if(name==='tag'||name==='hit'){
      play('boots',action,name==='hit'?1.26:.87,pan,1.15,2900,1.03,.32);
    }
 });
 async function decode(){
   const packed=JSON.parse($('sounds').textContent);
   samples={};
   await Promise.all(Object.entries(packed).map(async([key,base64])=>{
     const raw=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(base64):
       Uint8Array.from(atob(base64),v=>v.charCodeAt(0));
     const b=await ctx.decodeAudioData(raw.buffer);
     samples[key]=['rain','water','wind'].includes(key)?seam(b):b;
   }));
   for(const [id,key] of [['leaves','wind'],['creek','water'],['drizzle','rain'],['slip','wind'],['cloth','rain']]){
     const n=loops[id]=graph(key,id==='slip'||id==='cloth'?action:environment,true);
     if(id==='slip'||id==='cloth'){n.filter.type='bandpass';n.filter.Q.value=.67;}
     n.source.start(0,id==='slip'?2.87:0);
   }
   ready=true;lastStep=walker.stepCount||0;
   help.textContent='雷声随距离延迟。风声和脚步随速度变化。按 U 静音。';
 }
 function unlock(){
   if(pausedByArena||muted||+volumes[0].value===0)return;
   try{
    if(!ctx){
     const Context=window.AudioContext||window.webkitAudioContext;
     if(!Context)throw new Error('Web Audio is unavailable');
     ctx=new Context({latencyHint:'interactive'});
     master=ctx.createGain();environment=ctx.createGain();action=ctx.createGain();
     analyser=ctx.createAnalyser();analyser.fftSize=256;limiter=ctx.createDynamicsCompressor();
     limiter.threshold.value=-12;limiter.knee.value=9;limiter.ratio.value=8;limiter.attack.value=.004;limiter.release.value=.22;
     master.gain.value=0;
     environment.connect(limiter);action.connect(limiter);limiter.connect(master).connect(analyser).connect(ctx.destination);
     updateVolume(false);
     loading=decode().catch(err=>{help.textContent='声音素材解码失败，画面可继续操作。';console.error('音效加载失败',err)});
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{});
   }catch{help.textContent='此浏览器未能启动音频，请允许播放声音。'}
 }
 for(const t of ['pointerdown','touchend'])window.addEventListener(t,unlock,{capture:true,passive:true});
 document.addEventListener('visibilitychange',()=>{
  if(!ctx)return;
  updateVolume(false);
  if(document.hidden){for(const node of voices)node.source.stop();ctx.suspend().catch(()=>{})}
  else if(!muted&&!pausedByArena)ctx.resume().catch(()=>{});
 });
 function pause(on){
   pausedByArena=on;
   if(on){clearCourt();ctx?.suspend().catch(()=>{});}
   else if(!document.hidden&&!muted){
     if(ctx)ctx.resume().catch(()=>{});
     else unlock();
   }
 }
 // Basketball is driven only by live contact events. It shares the existing
 // effects bus, limiter and master gain, without adding a village frame hook.
 function court(event,ball){
   if(!event||!ready||ctx.state!=='running'||pausedByArena||document.hidden||muted||
      !+volumes[0].value||!+volumes[2].value)return false;
   courtSound??=createCourtSound(ctx,action,camera);
   return courtSound.play(event,ball);
 }
 function clearCourt(){
   courtSound?.clear();
   courtSound=undefined;
 }
 function firework(type,strength,position){
   if(!ready||ctx.state!=='running'||pausedByArena||document.hidden||muted||
     !+volumes[0].value||!+volumes[2].value)return;
   pyro??=fireworkSound(ctx,action,camera);
   pyro.play(type,strength,position,panTo(position.x,position.z));
 }
 function panTo(x,z){
   const dx=x-camera.position.x,dz=z-camera.position.z;
   const mat=camera.matrixWorld.elements;
   return clamp((mat[0]*dx+mat[2]*dz)/Math.max(3,hypot(dx,dz)),-.93,.93);
 }
 window.addEventListener('guanshan-lightning',async e=>{
   if(!ctx||muted||document.hidden)return;
   const {x,z,distance,delay,intensity}=e.detail;
   const t=ctx.currentTime;
   if(!ready)await loading;
   if(!climate.target.storm||!ready)return;
   const amp=clamp(1.18/(.75+distance/1200),.32,1.21)*(.6+.4*intensity);
   const hz=clamp(13000/(1+distance/730),1950,13500);
   const rate=.92+.135*Math.random();
   const delta=Math.max(0,t+delay-ctx.currentTime);
   const hit=play('thunder',environment,2.6*amp,panTo(x,z)*.67,rate,hz,.074,9.38,delta);
   if(hit){lastThunder=hit.at;counter++;}
 });
 let lastCloudStep=-1;
 function step(dt,paused=false,journey=null){
   if(!ready||ctx.state!=='running'||muted)return;
   for(const node of scheduled){
     if(ctx.currentTime>=node.at)scheduled.delete(node);
     else if(!climate.target.storm){node.source.stop();scheduled.delete(node)}
   }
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
     const foot=walker.position,wetFoot=isBrook(foot.x,foot.z);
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
 updateVolume(false);
 // The ridge uses the existing environment, effects and mute controls. Edge
 // hiss follows actual lateral slip, not the state of the steering keys.
 let skiAir=0,skiLanding=0;
 function mountain(s,wind,cabin=false){
   if(!s){
     skiAir=0;
     if(ready)for(const id in loops)setLoop(id,0,0,450,1,.055);
     return;
   }
   if(!ready||ctx.state!=='running'||muted)return;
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
 const getActionBus=()=>ready&&!muted&&!document.hidden&&ctx?.state==='running'?{ctx,action}:null;
 function water(dt,depth,speed,mode){
   if(!ready||ctx.state!=='running'||muted)return;
   const deep=depth>1,flow=Math.min(1,speed/18);
   setLoop('leaves',deep?0:1.48,0,4400);
   setLoop('drizzle',deep?0:climate.state.rain*7.2);
   setLoop('creek',deep?.84+.52*flow:1.21,0,deep?520:4920,deep?.68:.91);
   setLoop('slip',deep?1.34+flow*6:0,0,640+flow*432,mode==='submarine'?.62:.81);
   setLoop('cloth',0);
 }
 return {step,pause,unlock,court,clearCourt,firework,getActionBus,mountain,water,toggle,get silent(){return muted||!+volumes[0].value},stopFireworks:()=>pyro?.clear(),get status(){
   if(analyser)analyser.getFloatTimeDomainData(levels);
   return {lastAction,actionCount,ready,muted,context:ctx?.state,loops:Object.keys(loops).length,time:ctx?.currentTime,lastThunder,counter,steps:stepIndex,rms:sqrt(levels.reduce((a,x)=>a+x*x,0)/levels.length)};
 }};
}
