// Chrome extension only. Break work up so no long synchronous descent
// competes with the user's own tabs. No renderer or real input is used.
import {createSnowRoute} from '../src/features/snow/domain/snow-route.js';
import {createSnowContact} from '../src/features/snow/domain/snow-contact.js';
const {abs,max,min}=Math;
const round=x=>Math.round(x*1000)/1000;
const yieldToBrowser=()=>new Promise(done=>setTimeout(done,18));

export async function parkCases(full=false){
  const route=createSnowRoute(),{gates,pads,jumps}=route.park;
  const motion=createSnowContact({route}),cases=[];
  let active=0,longest=0,total=0;
  async function probe(name,board,s,d,speed,metres,assist,hold=0,plan={},condition=()=>true){
    const p=motion.reset({board,s,d,plan,speed});
    let high=0,previous=speed,loss=0,slow=0,peak=0,offset=0,n=0;
    const limit=120*(full?365:metres>100?44:11);
    while(p.s<s+metres&&n<limit){
      const start=performance.now();
      for(let i=0;i<130&&p.s<s+metres;i++){
        motion.step(1/120,{assist,jump:n<hold});
        if(!Number.isFinite(p.s+p.x+p.y+p.speed+p.edge))throw Error(name+' 非有限值');
        high=max(high,p.clearance);peak=max(peak,p.speed*3.6);offset=max(offset,abs(p.d));
        if(p.speed<.05)slow++;
        loss=max(loss,previous-p.speed);previous=p.speed;
        n++;
        if((i&15)===15&&performance.now()-start>=1.7)break;
      }
      const span=performance.now()-start;
      active+=span;longest=max(span,longest);
      await yieldToBrowser();
    }
    total+=n;
    const state=motion.park.status;
    const pass=p.s>=s+metres&&p.falls===0&&slow===0&&condition(state,high,loss,peak);
    cases.push({name,board,pass,steps:n,end:round(p.s),peak:round(peak),peakOffset:round(offset),height:round(high),
      speedLoss:round(loss),falls:p.falls,events:[state.cleared,state.poles,state.bumps,state.air,state.jumped]});
  }
  let error=0,gradient=0;
  for(const g of jumps){
    const p=route.at(g.s,g.d,{blue:g.lane==='blue'});
    const q=route.nearest(p.x,p.z),offset=route.height(p.x,p.z);
    error=max(error,abs(g.h-(p.y-g.y)),abs(q.y-p.y),abs(p.y-offset));
    const r=route.at(g.s-.26*g.rz,g.d+.34*g.rx,{blue:g.lane==='blue'});
    const cx=Math.cos(r.yaw),sz=Math.sin(r.yaw),eps=.015;
    const sample=(dx,dz)=>route.height(r.x+dx*eps,r.z+dz*eps);
    const lateral=(sample(cx,sz)-sample(-cx,-sz))/(2*eps);
    const downhill=(sample(-sz,cx)-sample(sz,-cx))/(2*eps);
    gradient=max(gradient,abs(Math.atan(lateral)-r.bank),abs(Math.atan(downhill)-r.slope));
  }
  const g=gates[0],pad=pads[0],ramp=jumps[0];
  for(const board of ['ski','snowboard']){
    if(full){
      const plan=board==='snowboard'?{black:true,blue:true}:{};
      await probe('辅助滑行',board,0,0,3.5,4650,true,0,plan,s=>s.cleared>15&&!s.poles&&!s.bumps);
    }else{
      await probe('居中通过',board,g.s-3,0,13,6,true,0,{},s=>s.cleared===1&&!s.poles);
      await probe('擦旗',board,g.s-2,g.d+g.reach,18,5,false,0,{},(s,h,v)=>s.poles===1&&!s.cleared&&v>.5);
      await probe('软垫',board,pad.s-2,pad.d,13,6,false,0,{},(s,h,v)=>s.bumps===1&&v>2);
      await probe('跃过',board,pad.s-13.2,pad.d,12,17,false,74,{},s=>s.jumped===1&&!s.bumps);
      await probe('雪包',board,ramp.s-7,ramp.d,13,28,false,0,{},(s,h)=>s.air===1&&h>.25);
      await probe('高速直线',board,1530,0,17,600,true,0,{black:true},(s,h,v,peak)=>s.cleared===4&&!s.poles&&peak>=120);
    }
  }
  motion.dispose();
  return {passed:cases.filter(x=>x.pass).length,total:cases.length,steps:total,drift:round(error),
    normalError:round(gradient),timing:{workMs:round(active),maxSlice:round(longest)},counts:[gates.length,pads.length,jumps.length],cases};
}
