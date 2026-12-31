import {saves} from '../../../engine/resources/saves.js';
import {chuteProfile as chute,gateHeights} from '../domain/snow-route.js';
export const gates=[0,540,chute.start,chute.end,2895,3870,4650];
export const sections=['风脊','冰川雪盆','岩门回旋','横坡长弯','松林连弯','谷地冲线'];
export const stations=['峰顶站','林线中站','山谷站'];
export const stationAt=[0,2895,4650];
// Ground height in the ski simulation is relative to the valley floor.
// Maps, lift signs and flight all reference the same sea-level datum.
export const valleyElevation=760;
export const gateElevations=gateHeights.map(y=>valleyElevation+y);
export const altitudes=stationAt.map(s=>gateElevations[gates.indexOf(s)]);
export const altitudeLabel=y=>String(y).replace(/(\d)(?=\d{3}$)/,'$1 ');
export const conditions={clear:'晴天',snow:'飘雪',storm:'风雪'};
export const sectionName=(n,plan)=>n===2&&plan.black?'岩门陡槽':n===4&&plan.blue?'松林缓线':sections[n];
export const boardName=board=>board==='ski'?'双板':'单板';
export const displayTime=(s,ms=true)=>{
 const centis=Math.round(s*100);
 const two=n=>String(n).padStart(2,'0');
 return two(Math.floor(centis/6000))+':'+two(Math.floor(centis/100)%60)+(ms?'.'+two(centis%100):'');
};
// Branches share gate identifiers with the main trail. Convert the reference
// coordinate back to true 3-D arc length for the map and distance-to-go.
export function metres(s,plan){
 const progress=(a,b)=>Math.min(1,Math.max(0,(s-a)/(b-a)));
 return Math.min(4650,Math.max(0,s))-(plan.black?(chute.end-chute.start-chute.length)*progress(chute.start,chute.end):0)
   +(plan.blue?255*progress(2895,3870):0);
}
export function createTiming(scope){
 const race={};
 function reset(start=0,practice=false,sprint=false){
   const n=Math.max(0,gates.indexOf(start));
   Object.assign(race,{start,practice:practice||n!==0,sprint,time:0,elapsed:0,splits:[],checkpoint:n,
     chute:{peak:0,first:null,last:null,streak:0,longest:0,distance:0},
     finished:false,newRecord:false,record:0,maxSpeed:0,falls:0,air:0,topAir:0,topRise:0,actual:0});
 }
 function rewind(){
   race.practice=true;
   return gates[Math.min(5,race.checkpoint)];
 }
 function key(board,plan){
   return 'guanshan-ridge-v1'+scope+':'+board+':'+Number(plan.black)+Number(plan.blue);
 }
 function best(board,plan){
   const time=Number(saves.read(key(board,plan)));
   return time>0&&Number.isFinite(time)?time:0;
 }
 function finish(board,plan){
   // A flying split or a short practice attempt never competes with a
   // timed summit-to-valley run, even if they share a board and a lane.
   if(race.sprint){race.finished=true;return}
   const record=best(board,plan);
   race.finished=true;race.record=record;
   if(!race.practice&&(!record||record>race.time)){
     if(saves.write(key(board,plan),race.time))race.newRecord=true;
   }
 }
 function tick(dt,prev,state){
   if(race.finished)return;
   const s=state.s,next=race.checkpoint+1,gate=gates[next];
   race.maxSpeed=Math.max(race.maxSpeed,state.speed);
   if(state.plan.black&&prev.s<chute.end&&s>=chute.start){
     const c=race.chute,v=state.speed*3.6;
     if(state.grounded&&!state.fallen)c.peak=Math.max(c.peak,v);
     if(state.grounded&&!state.fallen&&v>=chute.target){
       const d=(Math.min(s,chute.end)-chute.start)*chute.length/(chute.end-chute.start);
       c.first??=d;c.last=d;
       c.streak+=dt;c.longest=Math.max(c.longest,c.streak);
       c.distance+=state.speed*dt;
     }else c.streak=0;
   }
   race.actual+=Math.hypot(state.x-prev.x,state.y-prev.y,state.z-prev.z);
   race.topAir=Math.max(race.topAir,state.airTime);
   if(!state.grounded){race.air+=dt;race.topRise=Math.max(race.topRise,state.clearance||0)}
   if(state.fallen&&!prev.fallen)race.falls++;
   if(prev.s<gate&&s>=gate){
     const time=race.elapsed+dt*(gate-prev.s)/(s-prev.s);
     const last=race.splits[race.splits.length-1]?.time||0;
     race.splits.push({segment:next-1,time,seconds:time-last});
     race.checkpoint=next;
     if(next===6||(race.sprint&&gate===chute.end)){race.time=time;finish(state.board,state.plan);return}
   }
   race.elapsed+=dt;
   race.time=race.elapsed;
 }
 reset();
 return {race,reset,best,tick,rewind};
}

// Hold a second copy only of fields consumed by rendering. The simulation
// keeps sole ownership of its mutable objects, especially the blade arrays.
export function createInterpolation(state){
 const prev={boards:[]},frame={boards:[]};
 const properties=['x','y','z','s','d','yaw','routeYaw','slope','bank','speed','edge','lean','crouch','charge','impact',
   'vx','vy','vz','slip','pressureL','pressureR','airTime','flex','pressure','brake','drive','tuck','takeoff','pole',
   'boardYaw','skidAngle','tipFlex','tailFlex','tipTwist','tailTwist','fallTime','unstable','airPitch','airRoll',
   'ridePitch','rideRoll','rideDistance'];
 const remember=(dst,src)=>{
   for(const f of properties)dst[f]=src[f];
   dst.fallen=src.fallen;
 };
 function save(){
   remember(prev,state);
   for(let i=0;i<state.boards.length;i++)remember(prev.boards[i]??={},state.boards[i]);
 }
 const blend=(dst,a,b,k)=>{
   for(const f of properties)if(typeof b[f]==='number'&&typeof a[f]==='number'){
     let delta=b[f]-a[f];
     if(f==='yaw'||f==='routeYaw'||f==='boardYaw'){
       if(delta>Math.PI)delta-=Math.PI*2;
       if(delta<-Math.PI)delta+=Math.PI*2;
     }
     dst[f]=a[f]+delta*k;
   }
 };
 function at(k,pose){
   const boards=frame.boards;
   Object.assign(frame,state);frame.boards=boards;frame.pose=pose;
   blend(frame,prev,state,k);
   boards.length=state.boards.length;
   for(let i=0;i<boards.length;i++){
     const b=state.boards[i];
     const out=Object.assign(boards[i]??={},b);
     blend(out,prev.boards[i],b,k);
   }
   return frame;
 }
 return {save,prev,at};
}
