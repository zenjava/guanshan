import {clamp,HALF} from './course.js';
export const TIME=300;
export const GRID=24;
const follow=(value,target,response,dt)=>value+(target-value)*(1-Math.exp(-response*dt));
const abs=Math.abs;
export function newRun(car,dir){
  return {
    car,dir,s:GRID,offset:0,heading:0,slip:0,speed:0,steer:0,turn:0,accel:0,
    throttle:0,brake:0,rpm:1050,gear:1,tread:0,slide:0,hit:0,contacts:0,
    drift:0,chain:0,best:0,points:0,bonus:0,elapsed:0,timeLeft:TIME,
    skid:false,hand:false,drifting:false,pose:{},next:{},accumulator:0
  };
}
export function neutral() {return {left:false,right:false,gas:false,brake:false,hand:false}}
export function resetCar(r){
  Object.assign(r,{speed:0,heading:0,turn:0,steer:0,slip:0,offset:0,accel:0,
    throttle:0,brake:0,skid:false,drifting:false,chain:0,hit:0,hand:false,slide:0,gear:1,rpm:1050});
}
export const score=r=>Math.max(0,Math.floor(r.s-GRID+r.points-r.contacts*20));

// A planar bicycle model in path coordinates. The rear slip angle affects body
// yaw independently from velocity. Friction budget limits how tightly the car
// can turn when accelerating/braking. A small yaw assist makes keys practical.
function step(r,track,input,dt){
  const car=r.car;
  const p=track.sample(r.s,r.dir,r.pose),v=r.speed;
  const preview=track.sample(r.s+clamp(v*.28,3,10),r.dir,r.next);
  const steer=Number(input.right)-Number(input.left);
  r.steer=follow(r.steer,steer,steer?9.4:12,dt);
  r.throttle=follow(r.throttle,input.gas&&!input.brake?1:0,7.5,dt);
  r.brake=follow(r.brake,input.brake?1:0,13,dt);
  r.hand=input.hand;
  r.hit=Math.max(0,r.hit-dt);
  const corner=(.65*p.k+.35*preview.k);
  const hand=r.hand&&v>6;
  const fast=clamp((v-5)/8,0,1);
  const powerSlide=clamp((abs(r.steer)*v-15)/11,0,1)*r.throttle;
  const want=fast*(hand?.95:powerSlide*.54);
  r.slide=follow(r.slide,want,want>r.slide?9:2.65,dt);
  const desiredSlip=car.loose*r.slide*clamp(r.steer*1.05+corner*10,-1,1);
  r.slip=follow(r.slip,desiredSlip,desiredSlip*r.slip<0?5:8,dt);
  const drive=r.throttle*car.pull*Math.min(1,19/Math.max(1,v));
  const drag=.22+.00205*v*v+(1-r.throttle)*v*.035;
  const braking=r.brake*11.4+(input.hand?5.8:0);
  const slope=-9.81*p.g/Math.sqrt(1+p.g*p.g);
  r.accel=drive-braking-drag+slope-v*abs(r.slip)*.33;
  // Hill hold prevents movement in either direction before the launch.
  r.speed=clamp(v+r.accel*dt,0,car.limit);
  if(v<.2&&!input.gas)r.speed=0;

  const tire=10.9*car.grip*(1-.17*r.slide-.22*r.brake-.075*r.throttle);
  const lock=.53/(1+.0067*v*v);
  const wheel=v*Math.tan(lock*r.steer)/car.wheelbase;
  const yawAssist=v*corner*.72-clamp(v*.16,0,1)*(r.heading*1.24+r.offset*.028);
  const maxTurn=tire/Math.max(5,v);
  const yaw=clamp(wheel+yawAssist,-maxTurn,maxTurn);
  r.turn=follow(r.turn,yaw,7+car.grip*2,dt);
  // Explicit step with a curved-route metric. Accumulated collision response
  // moves the axle inward and never skips a shoulder, even at top speed.
  const ds=v*Math.cos(r.heading)*dt/(1-p.k*r.offset);
  r.s=Math.min(track.length-GRID,r.s+ds);
  r.offset+=v*Math.sin(r.heading)*dt;
  r.heading=clamp(r.heading+r.turn*dt-p.k*ds,-1.05,1.05);
  const angle=r.heading+r.slip;
  const clearance=HALF-.19-(car.width*abs(Math.cos(angle))+car.length*abs(Math.sin(angle)))*.5;
  if(abs(r.offset)>clearance){
    const sign=Math.sign(r.offset);
    r.offset=sign*(clearance-.075);
    if(r.hit<=0){
      r.contacts++;
      r.speed*=.72-.29*abs(Math.sin(r.heading));
      r.hit=.55;
    }else r.speed*=Math.exp(-1.3*dt);
    r.heading=-sign*clamp(abs(r.heading)*.32,.065,.22);
    r.turn*=.2;r.slip*=.44;r.chain=0;
  }
  r.tread+=v*dt;
  r.gear=1;
  const ratios=car.gears;
  while(r.gear<ratios.length&&v>ratios[r.gear-1])r.gear++;
  r.rpm=follow(r.rpm,Math.max(980+r.throttle*1060,(car.redline-220)*v/ratios[r.gear-1])+r.slide*530,9,dt);
  r.drifting=abs(r.slip)>.14&&v>8.2&&r.hit<=0&&abs(r.steer)>.15;
  r.skid=r.drifting||v>11&&(input.hand||r.brake>.85);
  if(r.drifting){
    r.chain+=dt; r.best=Math.max(r.best,r.chain);r.drift+=ds;
    r.bonus=Math.min(5,1+Math.floor(r.chain*1.4));
    r.points+=ds*(.85+abs(r.slip)*2.5)*r.bonus;
  }else {r.chain=0;r.bonus=0}
}

// Only the active race clock consumes wall time. Collision integration has a
// bounded catch-up budget after long GPU stalls. Hidden tabs pause explicitly.
export function advance(r,track,input,seconds){
  const tick=Math.min(r.timeLeft,Math.max(0,seconds));
  r.elapsed=Math.min(TIME,r.elapsed+tick);r.timeLeft=TIME-r.elapsed;
  r.accumulator+=Math.min(tick,.25);
  const dt=1/120;
  while(r.accumulator+1e-10>=dt){
    step(r,track,input,dt);
    r.accumulator-=dt;
  }
  track.sample(r.s,r.dir,r.pose);
}
