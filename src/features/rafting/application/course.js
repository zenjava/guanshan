// One boat, one downstream coordinate. No second water mesh or off-map route.
import {falls,springLip,springStart,mouth,outlet,lake,inlet} from '../../../world/water/domain/watershed.js';
import {sourceX,cascadeRows,flights} from '../../../world/water/domain/highland.js';
import {cascadeAt,channelAt,lateralSpeed} from '../../../world/water/domain/channel.js';
import {BASE_Q,G} from '../../../world/water/domain/mechanics.js';
import {landingTime} from '../../../world/water/domain/plunge.js';
import {jetAt} from '../../../world/water/domain/jet.js';
import {waveAt,hydroUniforms} from '../../../world/water/application/basin.js';
import {sheetDrift} from '../../../world/water/domain/fall-profile.js';
import {clearRails} from '../domain/clearance.js';

const {sin,cos,min,max,exp,hypot,abs,atan}=Math;
export const limit=(v,a,b)=>max(a,min(b,v));
export const mix=(a,b,t)=>a+(b-a)*t;
export function ease(t){t=limit(t,0,1);return t*t*(3-2*t)}
export const damp=(a,b,t)=>mix(a,b,1-exp(-t));
const S=x=>(x-mouth.x)/outlet.x;
export const finish=mouth.x+outlet.x*29;
const launches={
  raft:springStart+4.45,'raft-source':sourceX+5,'raft-fall':springLip-5,
  'raft-pool':falls.x+18,'raft-bridge':-48,'raft-inlet':mouth.x-35
};
export const isRaftRoute=id=>Object.prototype.hasOwnProperty.call(launches,id);
const angles=[-987,-879,-789,-663,-565,-464,-407,-332,-277,-237,-183,-149,-103,-61,-15,26,71,113,mouth.x-17,mouth.x+11];
const lipX=[...flights.map(f=>f.x),springLip];
let mountain;

// Use the actual water renderer's highland samples, including exact lips and
// pool kinks. Never interpolate between the two levels of a waterfall.
function upper(x){
  mountain??=cascadeRows();
  const rows=mountain[flights.reduce((k,f)=>k+Number(x>f.x),0)];
  let lo=0,hi=rows.length-1;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(rows[mid].x>x)hi=mid;else lo=mid;
  }
  const l=rows[lo],r=rows[hi],t=limit((x-l.x)/(r.x-l.x),0,1),q={x};
  for(const k in l)if(k!=='x')q[k]=mix(l[k],r[k],t);
  q.speed=BASE_Q/q.area;
  return q;
}
export function sectionAt(x){
  if(x<springStart)return upper(x);
  if(x<=springLip)return channelAt(x,true);
  if(x<=inlet.x)return channelAt(x);
  const s=S(x),half=outlet.half+outlet.flare*s;
  return {x,z:mouth.z+s*outlet.z,y:lake.y,w:half/outlet.x,width:half*2,tx:outlet.x,tz:outlet.z,
    bend:0,froude:0,depth:2,slope:0,speed:0,travel:0};
}
const wave={};
function waterline(q,n,scale,clock,churn=0){
  // Mirror the stream shader's advected short waves, and use lake waves
  // (including actual impulses from this body) below the hydraulic jump.
  const f=n*2/q.width,phase=q.travel-clock;
  const amp=min(.043,.0125*q.froude*scale**.25+.018*max(q.impactFoam||0,churn));
  const lift=amp*(sin(2.7*phase+f*2.65)+.49*sin(5.64*phase-3.1*f));
  const y=q.y+(1-ease((abs(f)-.56)/.44))*(lift+min(.069,q.depth*(scale**1.5-1)));
  return q.x<mouth.x?y:mix(y,lake.y+waveAt(q.x,q.z+n/q.tx,wave).y,ease(S(q.x)/1.7));
}
const bridgeFold=x=>ease((x+39)/5)*(1-ease((x+27)/5));
function corridor(q){
  const free=max(.075,q.width*.5-.82-min(.28,abs(q.bend)*.92));
  return min(free*.88,3.85,4-3.6*bridgeFold(q.x));
}
function gates(start){
  return angles.filter(x=>x>start+3).map((x,i)=>{
    const q=sectionAt(x),room=corridor(q);
    const offset=room*[.58,-.49,.33,-.63,.55,-.29][i%6];
    const half=min(1.08,q.width*.5-abs(offset)-.13);
    return {q,x,offset,half,safe:max(.13,half-.57),hit:null};
  });
}
export function newRun(route,profile){
  const start=launches[route],first=sectionAt(start);
  const sample=new Float32Array(3);
  const totalRise=first.y-lake.y;
  const r={route,x:start,y:first.y,z:first.z,q:first,start,progress:0,time:0,speed:0,peak:0,travel:0,
    flow:0,n:0,side:0,turn:0,stroke:0,roll:0,pitch:0,fold:0,drive:0,brake:0,
    low:0,high:0,churn:0,guard:0,
    gates:gates(start),next:0,hits:0,streak:0,best:0,bumps:0,air:null,
    drops:0,lastHit:null,impact:0,edge:0,done:false,waterY:first.y,stage:'',note:'',noteTime:0,
    upcoming:lipX.findIndex(x=>x>=start),jet:{}};
  const announce=msg=>{r.note=msg;r.noteTime=r.time+1.4};
  function launch(scale){
    const f=flights[r.upcoming],main=f?null:cascadeAt(scale);
    const lip=sectionAt(lipX[r.upcoming]),vx=f?f.vx*scale:main.vx;
    const down=f?f.down*scale:main.down,drop=f?f.drop:main.drop;
    // The boat retains a small take-off impulse relative to the curtain.
    // Its forward travel must still fit the receiving pool in a storm.
    const boost=limit((r.speed-vx)*.26,.24,1.04);
    const y=r.waterY,base=lip.y-drop,wind=hydroUniforms.flowWind.value;
    r.air={x:lip.x,y,z:lip.z+r.n/lip.tx,drop,vx:vx+boost,vz:(main?.vz||0)+limit(r.side*.09,-.17,.17),
      down,age:0,duration:landingTime(y-base,down,vx+boost,wind.x,main?.grade,main?.lipX),base,windX:wind.x,windZ:wind.y};
    r.x=lip.x;r.z=r.air.z;r.y=y;
    r.waterY=null;r.flow=vx;r.edge=0;r.side=0;
    r.upcoming++;if(r.upcoming===lipX.length)r.upcoming=-1;
    r.noteTime=0;
  }
  function flying(h){
    const a=r.air;
    a.age=min(a.duration,a.age+h);
    r.x=a.x+a.vx*a.age+sheetDrift(a.age,a.windX);
    r.z=a.z+a.vz*a.age+sheetDrift(a.age,a.windZ);
    r.y=a.y-a.down*a.age-.5*G*a.age*a.age;
    const vertical=a.down+G*a.age;
    r.speed=hypot(a.vx,a.vz,vertical);
    r.roll=damp(r.roll,.058*sin(3*a.age),h*2);
    r.pitch=damp(r.pitch,.72*atan(vertical/a.vx)*(1-ease((a.age-a.duration+.84)/.72)),h*6);
    if(a.age<a.duration)return;
    const q=r.q=sectionAt(r.x);
    r.n=limit((r.z-q.z)*q.tx,-corridor(q),corridor(q));
    r.z=q.z+r.n/q.tx;
    r.lastHit={time:r.time,x:r.x,y:r.y,z:r.z,speed:r.speed,drop:a.drop};
    r.waterY=q.y;r.y=q.y;r.air=null;r.impact=1;r.drops++;
    r.speed=min(8.6,a.vx+.097*vertical);
    announce('落水  ·  '+a.drop+' 米飞瀑');
  }
  function wet(h,scale,clock,power,brake){
    const q=r.q,s=S(r.x),k=ease((s+1)/2),f=r.n*2/q.width;
    const sampled=profile?.(q,f,sample);
    let current=q.speed*scale*(sampled?sample[0]:lateralSpeed(f,2.5*q.bend));
    let cross=sampled?q.speed*scale*sample[1]:0;
    r.churn=sampled?sample[2]:q.impactFoam||0;
    if(k){
      const jet=jetAt(s,r.n,clock,scale,r.jet);
      current=mix(current,jet.u,k);cross=k*jet.v;
    }
    r.flow=current;
    // Relative paddle thrust and water drag. The fastest stream is not at
    // the bank. A backstroke nearly holds position on a gentle reach.
    const fold=bridgeFold(q.x),row=(1-fold)*(1-.8*r.impact);
    const pull=brake?0:power?5.8:2.05;
    const target=brake?max(.19,current*.23):current+pull*row;
    r.speed=damp(r.speed,target,h*(brake?4.5:1.58+.22*abs(target-r.speed)));
    r.speed=max(.15,r.speed);
    const bend=limit(-q.bend*r.speed*r.speed*.48,-1.1,1.1);
    r.side+=((r.turn*2.8*row+cross-r.side)*3.9+bend-r.n*(fold*9+.34))*h;
    const oldX=r.x,oldN=r.n;
    r.x=min(finish,r.x+h*r.speed*q.tx);
    if(r.upcoming>=0&&r.x>=lipX[r.upcoming]){
      r.waterY=waterline(sectionAt(lipX[r.upcoming]),r.n,scale,clock);
      launch(scale);return;
    }
    const b=r.q=sectionAt(r.x);
    clearRails(r,corridor(b));
    const pending=oldN+r.side*h;
    r.n=limit(pending,r.low,r.high);
    if(r.n!==pending&&r.side*r.n>0){
      if(abs(r.side)>.5&&r.edge<.1){
        r.bumps++;r.speed*=.78;r.edge=1;announce('擦岸  ·  向河心回桨');
      }
      r.side*=-.29;
    }
    r.fold=bridgeFold(r.x);
    r.z=b.z+r.n/b.tx;
    r.waterY=waterline(b,r.n,scale,clock,r.churn);
    const shock=r.lastHit?r.time-r.lastHit.time:0;
    r.y=r.waterY-.14*r.impact*sin(10.9*shock);
    const grade=b.x<springStart?b.slope*b.tx:b.slope;
    r.pitch=damp(r.pitch,atan(grade)*(1-r.fold)+.07*r.impact*cos(10*shock),h*10);
    r.roll=damp(r.roll,limit((-r.side*.075+.018*sin(2*r.stroke)+bend*.045)*(1-r.fold),-.21,.21),h*6);
    const cadence=mix(3.82+3.08*r.drive,-2.6,r.brake);
    r.stroke+=h*row*cadence;
    const g=r.gates[r.next];
    if(g&&r.x>=g.x){
      const n=mix(oldN,r.n,(g.x-oldX)/(r.x-oldX));
      g.hit=abs(n-g.offset)<=g.safe;
      if(g.hit){r.hits++;r.streak++;r.best=max(r.best,r.streak)}else r.streak=0;
      r.next++;announce(g.hit?(r.streak>1?'连续穿门  ×  '+r.streak:'漂亮穿门'):'错过旗门');
    }
    if(r.x===finish){r.done=true;r.speed=0;r.turn=0;r.side=0;r.roll=0;}
  }
  function advance(dt,keys){
    const scale=hydroUniforms.riverSpeed.value,clock=hydroUniforms.riverClock.value;
    const count=max(1,Math.ceil(dt*90)),h=dt/count;
    const steer=+!!keys.right-+!!keys.left;
    for(let i=0;i<count&&!r.done;i++){
      const x=r.x,y=r.y,z=r.z;
      r.time+=h;r.edge*=exp(-h*3.8);r.impact*=exp(-h*2.34);
      r.turn=damp(r.turn,steer,h*6);r.drive=damp(r.drive,keys.power?1:0,h*5);r.brake=damp(r.brake,keys.brake?1:0,h*6);
      if(r.air)flying(h);
      else wet(h,scale,clock+(i+1)*h*scale,keys.power,keys.brake);
      r.travel+=hypot(r.x-x,r.y-y,r.z-z);
      r.peak=max(r.peak,r.speed);
    }
    r.progress=r.done?1:limit((r.x-start+first.y-r.y)/(finish-start+totalRise),0,.9999);
    const left=lipX[r.upcoming]-r.x;
    r.guard=r.air?1:r.upcoming>=0?ease((3.4-left)/3.4):0;
    if(!r.air&&r.lastHit)r.guard=max(r.guard,1-ease((r.time-r.lastHit.time)/.48));
    r.stage=r.done?'青潭 · 终点':r.air?r.air.drop+' 米飞瀑':left<12?'前方飞瀑':r.x<springStart?'源头 · 五叠溪':
      r.x<springLip?'溪源 · 叠泉':r.x<falls.x+33?'冲击潭':r.x< -46?'山谷急流':r.x< -21?'村口石桥':
      r.x<mouth.x-27?'观山村溪':r.x<mouth.x?'入潭跌水':'青潭';
  }
  function message(){
    if(r.fold>.03)return '低头收桨  ·  穿过石桥';
    if(r.air)return '距水面  '+Math.ceil(r.y-r.air.base)+' 米';
    if(r.time<r.noteTime)return r.note;
    const lip=lipX[r.upcoming];
    if(lip-r.x<15)return '前方 '+(flights[r.upcoming]?.drop||98)+' 米飞瀑  ·  收桨';
    const g=r.gates[r.next];
    if(g&&g.x-r.x<17)return abs(g.offset-r.n)<g.safe*.8?'保持航向':(g.offset>r.n?'向右划  →':'←  向左划');
    return '';
  }
  advance(0,{});
  r.pitch=atan(first.slope*(first.x<springStart?first.tx:1));
  return {r,advance,message};
}
