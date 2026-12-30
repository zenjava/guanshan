import { clamp, lerp, smoothstep } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { linearColor, createVisibility } from '../../../engine/rendering/scene-queries.js';
import {seedStream} from '../domain/snow-forest-layout.js';
import {createCrowdRig} from '../rendering/snow-crowd-rig.js';
import {createSkierTraces} from '../rendering/snow-crowd-trails.js';

const {sin,cos,atan2,tan,hypot,abs,max,min}=Math;
const jackets=[0x126aba,0xd52663,0x07847c,0xf5b620,0x6b4ac2,0x1a435d,0xba3824,0x86be32,0x0a9dce];
const origin=-38, finish=4742;

// Uniform time slots on each line. Integrate the physical track length,
// including the shorter black chute and the long glade, into an inverse
// timetable. Off-screen skiers have no rig, no per-frame simulation state
// to catch up, and reappear at the same continuous position after a turn.
function timetable(route,plan) {
  const q={}, stride=4, times=[0], speeds=[];
  for(let s=origin;s<=finish;s+=stride) {
    route.at(s,0,plan,q);
    let pace=min(21,8.7+19*sin(q.slope))/(1+abs(q.curvature)*13);
    if(q.lane==='blue')pace*=.81;
    if(q.lane==='black')pace+=4.9*smoothstep(q.slope,.38,.87);
    pace*=.61+.39*smoothstep(s,0,105);
    pace*=1-.7*smoothstep(s,4610,4710);
    speeds.push(pace);
    if(s<finish)times.push(times.at(-1)+q.scale*stride/pace);
  }
  function at(t,rider){
    let lo=0,hi=times.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(times[mid]<t)lo=mid;else hi=mid;
    }
    const u=(t-times[lo])/(times[hi]-times[lo]);
    rider.s=origin+(lo+u)*stride;
    rider.speed=speeds[lo]+u*(speeds[hi]-speeds[lo]);
  }
  function start(s){
    const x=(s-origin)/stride,k=Math.floor(x);
    return times[k]+(times[k+1]-times[k])*(x-k);
  }
  return {at,start,period:times.at(-1),plan};
}

function athlete(index,line,track,rnd) {
  const single=index%3===1||index%7===4;
  const size=.892+.167*rnd();
  return {index,track,plan:track.plan,lane:'main',line,size,build:size*(.89+.22*rnd()),
    foot:rnd()>.36?1:-1,board:single?'snowboard':'ski',single,
    coat:linearColor(jackets[index%jackets.length]),phase:6.28*rnd(),
    pace:.84+.4*rnd(),s:0,lastS:1e6,pose:'ski',d:0,velocity:0,grounded:true,airTime:0,
    speed:0,q:{},boards:[{},{}],frequency:.049+.043*rnd(),terrain:{},x:0,y:0,z:0};
}

function articulate(a,time) {
  const q=a.q, turn=a.turn;
  const angle=atan2(a.velocity,max(3,a.speed*cos(q.slope)));
  const sa=sin(angle),ca=cos(angle);
  a.time=time+a.phase;
  a.lean=turn;
  a.edge=turn*1.05;
  a.skidAngle=turn*.12;
  a.tuck=smoothstep(a.speed,16,26)*(.75-.51*abs(turn));
  a.crouch=.019+.16*smoothstep(a.speed,2,16)+.18*abs(turn)+.07*sin(a.time*2.7);
  a.pressureL=.5+.38*turn;
  a.pressureR=1-a.pressureL;
  a.slope=q.slope;
  a.lane=q.lane;
  a.yaw=q.yaw+angle;
  a.polePhase=a.single?0:((time*.63+a.phase)%1);
  a.pole=a.single?0:.45*max(0,sin(6.28*a.polePhase))*(1-smoothstep(a.speed,2,13));
  const downhill=tan(q.slope)*ca-tan(q.bank)*sa, lateral=tan(q.bank)*ca+tan(q.slope)*sa;
  const slope=Math.atan(downhill),roll=-Math.atan(lateral*cos(slope));
  for(let i=0;i<(a.single?1:2);i++){
    const b=a.boards[i],side=a.single?0:(i?1:-1);
    const offset=side*(.181+.041*abs(turn));
    b.x=a.x+offset*cos(a.yaw); b.z=a.z+offset*sin(a.yaw);
    b.y=a.y+lateral*offset;
    b.slope=slope;b.yaw=a.yaw+side*turn*.014;
    b.edge=roll+a.edge;
    b.pressure=i?a.pressureR:a.pressureL;
    b.front=b.pressure*.54;b.rear=b.pressure*.46;
  }
}

export function createSnowCrowd(context){
  const {env,route,camera}=context,rig=createCrowdRig(context);
  const traces=createSkierTraces(context),spray=context.sprayRiders=[];
  const rnd=seedStream(276799);
  // Mixed itineraries have different elapsed times after each fork.
  const schedules=[];
  function schedule(black,blue){
    const key=+black+2*blue;
    return schedules[key]??=timetable(route,{black,blue});
  }
  const people=[],active=[],companions=[];
  for(let i=0;i<4;i++){
    const track=schedule(!!(i%2),!!(i%2)),line=[-2,-1,1,2][i];
    const n=[18,25,27,21][i],interval=track.period/n;
    for(let j=0;j<n;j++){
      const a=athlete(people.length,line,track,rnd);
      a.offset=interval*(j+.11+.21*rnd());
      a.pace=[.87,1.08,.82,1.19][i];
      people.push(a);
    }
  }
  const status={population:people.length,visible:0,close:0,boards:0,avoid:0,pass:0,closest:null};
  function reroute(s,plan){
    const track=schedule(plan.black,plan.blue);
    for(const a of companions){
      a.track=track;a.plan=track.plan;
      a.offset=track.start(s+[4.5,8.2,16][a.index-93]);
    }
  }
  function meet(s,plan){
    traces.clear();
    companions.length=0;
    status.population=people.length;status.avoid=status.pass=0;
    if(s>=4650)return;
    const track=schedule(plan.black,plan.blue);
    for(let i=0;i<3;i++){
      const a=athlete(93+i,[1,-1,2][i],track,rnd);
      a.single=i===0;a.board=a.single?'snowboard':'ski';
      a.speed=0;a.elapsed=0;a.wait=[.85,.2,0][i];a.pace=[.97,1.21,.79][i];a.friend=true;
      companions.push(a);
    }
    reroute(s,plan);
    status.population+=companions.length;
  }

  const visibility=createVisibility(),centerPoint=vec3();
  function locate(a,focusS,dt,ready) {
    const track=a.track;
    let t=env.time,pace=1;
    if(a.friend){
      if(!ready)a.elapsed+=dt;
      const u=max(0,a.elapsed-a.wait);
      pace=1-Math.exp(-u*.78);
      t=u-pace/.78;
      if(a.offset+t*a.pace>=track.period)return;
    }
    track.at((a.offset+t*a.pace)%track.period,a);
    if(abs(a.s-focusS)>486)return;
    a.speed*=a.pace*pace;
    const q=route.at(a.s,0,a.plan,a.q);
    const dx=q.x-camera.position.x,dz=q.z-camera.position.z;
    if(dx*dx+dz*dz>345**2)return;
    const side=Math.sign(a.line);
    const u=a.s*a.frequency+a.phase;
    const half=q.width*.5-2.66;
    const outer=abs(a.line)===2;
    const center=outer?half*.74:min(5.7,half*.29);
    const span=min(outer?4:3.6,half*.151);
    a.target=side*center+span*(.81*sin(u)+.19*sin(1.93*u+a.phase));
    if(a.friend){
      const start=side*[3.3,4.35,7][a.index-93];
      a.target=lerp(start,a.target,smoothstep(t,0,4));
    }
    a.half=half;
    a.sway=-span*a.frequency**2*sin(u);
    a.warp=abs(a.lastS-a.s)>7||a.lastTime==null||env.time-a.lastTime>.32;
    if(a.warp){
      a.d=a.target;a.velocity=0;a.turn=0;a.hold=0;
    }
    a.lastTime=env.time;
    a.lastS=a.s;
    active.push(a);
  }

  function avoid(a,b,gap,lead,free=0) {
    const relative=a.speed-b.speed;
    const future=clamp(gap/((relative>=0?1:-1)*max(1,abs(relative))),0,lead);
    const separation=abs(gap-relative*future);
    if(separation>8+free)return;
    const drift=b.d+(b.velocity||0)*future*.69;
    const left=drift-(2.24+free),right=drift+(2.24+free);
    if(a.target<left||a.target>right)return;
    const dir=left< -a.half?1:right>a.half?-1:Math.sign(a.d-b.d)||Math.sign(a.line);
    a.target+=(dir<0?left-a.target:right-a.target)*(1-smoothstep(separation,1.8,8+free));
  }

  const player={},liftPoint={};
  function advance(a,i,p,dt){
    const q=a.q;
    const ds=(p.s-a.s)*q.scale;
    if(p.pose!=='lift'&&abs(ds)<66&&abs(p.y-q.y)<27&&
       (p.lane===q.lane||hypot(p.x-q.x,p.z-q.z)<26)){
      player.speed=p.speed;player.d=p.d;
      player.velocity=p.vx*cos(p.routeYaw)+p.vz*sin(p.routeYaw);
      const before=a.target;
      avoid(a,player,ds,2.33,.95);
      if(abs(a.target-before)>.16&&!a.avoiding)status.avoid++;
      a.avoiding=abs(a.target-before)>.16;
      if(!a.warp&&a.previousGap*ds<0)status.pass++;
      a.previousGap=ds;
    }
    for(let k=i-1;k>=0;k--){
      const b=active[k],ahead=(b.s-a.s)*q.scale;
      if(ahead>42)break;
      if(q.lane!==b.q.lane&&hypot(q.x-b.q.x,q.z-b.q.z)>23)continue;
      avoid(a,b,ahead,1.9);
    }
    if(context.training)a.target=context.training.steer(a);
    a.target=clamp(a.target,-a.half,a.half);
    if(a.warp)a.d=a.target;
    const direction=clamp((a.target-a.d)*2.65,-6.25,6.25);
    const accel=clamp(5.35*(direction-a.velocity),-7.1,7.1);
    a.velocity+=accel*dt;
    a.d=clamp(a.d+a.velocity*dt,-a.half,a.half);
    const load=(q.curvature+a.sway*.21)*a.speed*a.speed+.69*accel;
    const lean=clamp(Math.atan(load/10),-.77,.77)*smoothstep(a.speed,.3,3);
    a.turn+=(lean-a.turn)*(a.warp?1:1-Math.exp(-dt*5.6));
    route.at(a.s,a.d,a.plan,q);
    a.x=q.x;a.z=q.z;a.y=q.y+.021;
    centerPoint.set(a.x,a.y+.74,a.z);
    const dist=centerPoint.distanceTo(camera.position);
    if(dist>32&&!visibility.intersects(centerPoint,1.82))return;
    if(dist>300)return;
    if(dist<.97)return;
    articulate(a,env.time);
    if(!rig.add(a,dist))return;
    traces.add(a,dist);
    if(dist<52&&a.speed>4&&spray.length<10)spray.push(a);
    if(a.single)status.boards++;
    if(!status.closest||dist<status.closest.range){
      status.closest={range:dist,board:a.board,lean:a.lean,s:a.s,d:a.d,speed:a.speed};
    }
  }

  function update(dt,p,ready){
    spray.length=0;
    active.length=0;status.boards=0;status.closest=null;
    visibility.update(camera);
    const center=p.pose==='lift'?route.nearest(p.x,p.z,liftPoint).s:p.s;
    for(const a of people)locate(a,center,dt,ready);
    for(const a of companions)locate(a,center,dt,ready);
    active.sort((a,b)=>b.s-a.s);
    rig.begin();
    for(let i=0;i<active.length;i++)advance(active[i],i,p,dt);
    rig.end(status);
    traces.update(status);
  }
  return {update,meet,reroute,status,dispose(){spray.length=0;traces.dispose();rig.dispose()}};
}
