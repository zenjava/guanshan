import { clamp, lerp, smoothstep } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import {LOCAL_CEILING} from '../../sky/domain/sky-boundaries.js';
export {createJetField,jetSpawn} from '../rendering/rides-airfield.js';

const {abs,atan2,cos,exp,hypot,max,min,sin,sqrt}=Math;
const step=1/120;
const move=(a,b,d)=>a+clamp(b-a,-d,d);
const damp=(a,b,rate)=>lerp(a,b,1-exp(-step*rate));
const turn=(a,b)=>atan2(sin(b-a),cos(b-a));
const stopInput={steer:0,throttle:0,brake:true,lift:0,boost:false};

// Original arcade flight model. Values are tuned to the size of the map,
// the chase camera and the short deck, not to a particular aircraft.
export const jetSpec={
  name:'六代机 · 概念型',sub:'山脊起降坪',look:1.87,range:19.8,fov:59,preview:[-.77,.42,.64,1.78,18.4],
  axle:2.98,track:1.53,width:6.2,length:7.9,travel:.19,cruise:103,top:224,power:38,brake:63,
  reverse:0,grade:.16,grip:12,steering:.65,pivot:.67,
};

export function jetDrive(ground,home){
  const spec=jetSpec,sy=sin(home.heading),cy=cos(home.heading),edge=ground.radius-53;
  const p=vec3(home.x,home.y,home.z),velocity=vec3();
  const patch={y:home.y,center:home.y,rough:0,pitch:0,roll:0,cross:0,rise:0,heights:new Float64Array(4).fill(home.y)};
  // The contact renderer expects four samples. Split the nose wheel contact.
  const wheel=(x,z)=>({x,y:0,z});
  const state={
    id:'jet',position:p,velocity,patch,heading:home.heading,pitch:0,roll:0,steer:0,speed:0,sideSpeed:0,
    suspension:[0,0,0,0],feet:[wheel(-.07,4.15),wheel(.07,4.15),wheel(1.53,-1.81),wheel(-1.53,-1.81)],
    distance:0,travelled:0,time:0,accel:0,climb:0,bump:0,grip:1,grade:0,wet:0,
    flying:false,grounded:true,boost:false,throttle:0,altitude:0,blocked:'',surface:'road',
    gear:1,phase:'待飞',homeDistance:0,autoland:false,returnRemaining:0,
  };
  const localX=(x,z)=>(x-home.x)*cy-(z-home.z)*sy;
  const localZ=(x,z)=>(x-home.x)*sy+(z-home.z)*cy;
  const overDeck=(x,z)=>{
    const u=localX(x,z),v=localZ(x,z);
    return abs(u)<14&&v>=-28&&v<=44 || u>=14&&u<30&&v>=2&&v<=22;
  };
  function safe(x,z){
    // Preserve clearance over the canopy and the entire roof of a nearby
    // building. Never sample a non-finite surface beyond the radial map.
    const h=ground.high(x,z);
    if(!Number.isFinite(h))return -Infinity;
    const u=localX(x,z),v=localZ(x,z);
    if(abs(u)<23&&v>=-37&&v<=53 || u>6&&u<39&&v>=-7&&v<=31){
      // The painted runway is clear and the auxiliary apron sits to the left.
      return max(home.y+(u>15&&v>-7&&v<31?11:0),h+2);
    }
    return max(h+5,ground.at(x,z)+23);
  }
  let accumulated=0,age=0,assist=0,route=null,manualDock=false;
  let sampleX=Infinity,sampleZ=0,sampleYaw=0,sampleSpeed=0,sampleSide=0,floor=home.y,aim=home.y;
  function forecast(){
    if(abs(p.x-sampleX)+abs(p.z-sampleZ)<1.4&&abs(sampleYaw-state.heading)<.03&&
      abs(sampleSpeed-state.speed)<2&&abs(sampleSide-state.sideSpeed)<2)return;
    sampleX=p.x;sampleZ=p.z;sampleYaw=state.heading;sampleSpeed=state.speed;sampleSide=state.sideSpeed;
    const s=sin(sampleYaw),c=cos(sampleYaw);
    floor=max(safe(p.x,p.z),safe(p.x+s*8,p.z+c*8),safe(p.x-s*7,p.z-c*7),
      safe(p.x+c*6.4,p.z-s*6.4),safe(p.x-c*6.4,p.z+s*6.4));
    aim=floor;
    if(hypot(sampleSpeed,sampleSide)<1)return;
    for(let i=1;i<=7;i++){
      const t=i*.212,d=sampleSpeed*t,l=sampleSide*t;
      const x=p.x+s*d+c*l,z=p.z+c*d-s*l;
      const u=x+s*8,v=z+c*8;
      let y=max(safe(u,v),safe(u+c*7,v-s*7),safe(u-c*7,v+s*7));
      if(sampleSide){
        const wing=Math.sign(sampleSide)*6.4;
        y=max(y,safe(x+c*wing,z-s*wing),safe(x-s*7,z-c*7));
      }
      aim=max(aim,y-7*t*t);
    }
  }
  function takeOff(){
    state.flying=true;state.grounded=false;
    state.phase='起飞';state.climb=3;
    sampleX=Infinity;age=0;
  }
  function taxi(input){
    const vertical=input.lift>0&&state.speed<3&&abs(input.throttle)<.12;
    const stop=input.brake||input.autoland||!vertical&&input.throttle<0;
    const thrust=stop||vertical?0:max(0,input.throttle);
    state.throttle=damp(state.throttle,thrust,5);
    state.steer=vertical&&!stop?0:damp(state.steer,stop?0:input.steer,9);
    state.heading+=state.steer*.72*step;
    state.speed=move(state.speed,thrust*27,(stop?27:thrust?(input.boost?23:15):7)*step*state.grip);
    const x=p.x+state.speed*sin(state.heading)*step,z=p.z+state.speed*cos(state.heading)*step;
    // All three wheels and both wingtips remain inside the edge lines.
    const inLane=abs(localX(x,z))<5.55&&localZ(x,z)>-19&&localZ(x,z)<35;
    if(inLane){p.x=x;p.z=z}
    else state.speed=0;
    if(state.speed<.001)state.speed=0;
    state.phase=state.speed>.05?'滑跑':'待飞';
    if(!stop&&(input.lift>0||state.speed>=18||(!inLane&&thrust>.1)))takeOff();
  }
  function cruise(input){
    age+=step;
    const d=hypot(p.x,p.z),remaining=edge-d;
    const radial=atan2(p.x,p.z),outward=cos(state.heading-radial);
    // At low airspeed a lateral input translates along the left wing. A
    // deliberate forward command restores normal steering immediately.
    const hover=state.speed<3&&input.throttle<.12;
    const lateral=hover&&!input.brake&&abs(input.steer)>.05?input.steer:0;
    if(hover)assist=0;
    else if(!assist&&outward>.03&&remaining<max(27,state.speed*2.6)){
      assist=Math.sign(input.steer)||Math.sign(turn(radial,state.heading))||1;
    }
    if(assist&&outward<-.6)assist=0;
    const throttle=hover&&abs(input.throttle)<.12?0:input.throttle;
    state.steer=hover?0:damp(state.steer,assist||input.steer,6.6);
    state.sideSpeed=move(state.sideSpeed,lateral*18,(lateral?32:46)*step);
    if(assist)state.blocked='地图边缘 · 辅助转向';
    const braking=input.brake||throttle<-.03;
    state.boost=!!input.boost&&!braking&&!assist&&(throttle>0||input.lift!==0);
    const wanted=state.boost?spec.top:spec.cruise;
    // Vertical boost from hover must not introduce forward thrust.
    const power=braking?0:max(0,throttle);
    state.throttle=damp(state.throttle,power,braking?6:3.7);
    const drag=4.3+state.speed*.047;
    const accel=spec.power*(state.boost?1.42:1)*(1-.45*(state.speed/spec.top)**2);
    let speedGoal=braking||hover?0:power?wanted*power:min(state.speed,69);
    if(assist)speedGoal=min(88,speedGoal);
    if(age<1.1)speedGoal=min(29,speedGoal);
    const rate=input.brake?spec.brake:braking?42:assist?48:speedGoal>state.speed?accel:drag;
    state.speed=move(state.speed,speedGoal,rate*step);
    if(assist&&outward>0)state.speed=min(state.speed,max(0,remaining*1.8));
    const yawRate=state.steer*(assist?1.18:lerp(1.45,.54,smoothstep(state.speed,12,spec.top)));
    state.heading+=yawRate*step;
    const s=sin(state.heading),c=cos(state.heading);
    p.x+=state.speed*s*step;
    p.z+=state.speed*c*step;
    if(state.sideSpeed){
      // Intersect the wing axis with the circular map rim. Decelerate along
      // that axis so hovering near the boundary never forces a yaw change.
      const along=p.x*s+p.z*c,side=p.x*c-p.z*s;
      const room=max(0,sqrt(max(0,edge*edge-along*along))-Math.sign(state.sideSpeed)*side);
      const limit=min(room/step,sqrt(2*46*room));
      if(abs(state.sideSpeed)>limit){
        state.sideSpeed=Math.sign(state.sideSpeed)*limit;
        state.blocked='地图边缘';
      }
      p.x+=state.sideSpeed*c*step;
      p.z-=state.sideSpeed*s*step;
    }
    const radius=hypot(p.x,p.z);
    if(radius>edge){p.x*=edge/radius;p.z*=edge/radius}
    forecast();
    const speed=input.fastLift||state.boost?168:68;
    const ceiling=max(LOCAL_CEILING,floor+110);
    // After take-off allow a negative command. Ease out of fast dives and
    // climbs over the distance needed to stop instead of hitting the limits.
    const lift=input.lift*speed;
    const lower=-min(speed,sqrt(2*65*max(0,p.y-floor)));
    const upper=min(speed,sqrt(2*60*max(0,ceiling-p.y)));
    const target=clamp(max(age<.8?max(lift,15):lift,(aim-p.y)*2.9),lower,upper);
    const arrest=abs(target)<1||state.climb*target<0;
    const force=arrest?(input.brake?760:590):target>state.climb?87:76;
    state.climb=move(state.climb,target,force*step);
    const next=p.y+step*state.climb;
    p.y=clamp(next,floor,ceiling);
    if(p.y!==next)state.climb=0;
    if(input.lift<0&&p.y<floor+2)state.blocked='低空保护 · E 返航降落';
    if(input.lift>0&&p.y>ceiling-1)state.blocked='已到最高飞行高度';
    const flying=max(0,p.y-floor);
    const free=smoothstep(flying,.25,8);
    const bank=-state.steer*lerp(.14,1.04,smoothstep(state.speed,0,99))-.009*state.sideSpeed;
    const nose=.65*atan2(state.climb,max(33,state.speed))+.05*smoothstep(state.speed,1,34);
    state.roll=damp(state.roll,bank*free,4.8);
    state.pitch=damp(state.pitch,nose*free,5.1);
    state.gear=move(state.gear,flying>11?0:1,1.5*step);
    state.phase=age<1?'起飞':abs(state.sideSpeed)>.4&&hover?(state.sideSpeed>0?'左移':'右移'):
      state.speed<.45?(abs(state.climb)<1?'悬停':state.climb>0?'爬升':'下降'):
      state.boost?'加速':braking?'减速':assist?'转向':'巡航';
  }

  // E/R can be used anywhere, including directly over a blocked building.
  // Survey the route once, clear the intervening ridge, cross it and settle
  // vertically on the apron. Each leg begins and ends at zero vertical speed.
  function approach(){
    const dx=home.x-p.x,dz=home.z-p.z,d=hypot(dx,dz);
    const short=d<10;
    const dir=short?home.heading:atan2(dx,dz);
    let top=max(p.y,home.y+(short?2:16));
    const spans=Math.ceil(d/19),sideX=8*cos(dir),sideZ=-8*sin(dir);
    for(let j=1;j<spans;j++){
      const x=p.x+dx*j/spans,z=p.z+dz*j/spans;
      top=max(top,safe(x,z)+16,safe(x+sideX,z+sideZ)+16,safe(x-sideX,z-sideZ)+16);
    }
    // Turn in hover so the nose already points along the return leg when
    // the crossing starts. Reserve time to square up once over the deck.
    const lift=clamp(max(.5+(top-p.y)/121,abs(turn(state.heading,dir))/1.8),.5,4);
    // Ease in and out of a constant-speed crossing, with no peak above top.
    const travel=short?.5:d/spec.top+1.2;
    const lower=clamp(max(1+(top-home.y)/143,abs(turn(dir,home.heading))/1.8),1.2,8.8);
    route={x:p.x,z:p.z,y:p.y,heading:state.heading,dir,top,lift,travel,lower,clock:0,
      duration:lift+travel+lower};
    state.autoland=true;
    state.sideSpeed=0;
    state.boost=false;
    assist=0;
  }
  function land(){
    const a=route;
    const time=a.clock=min(a.duration,a.clock+step);
    const up=smoothstep(time,0,a.lift);
    const t=clamp(time-a.lift,0,a.travel),ramp=min(1.2,a.travel*.5);
    const across=t<ramp?t*t/(2*ramp*(a.travel-ramp)):
      t>a.travel-ramp?1-(a.travel-t)**2/(2*ramp*(a.travel-ramp)):(t-ramp*.5)/(a.travel-ramp);
    const down=smoothstep(time,a.lift+a.travel,a.duration);
    const x=lerp(a.x,home.x,across),z=lerp(a.z,home.z,across);
    const y=lerp(lerp(a.y,a.top,up),home.y,down);
    const speed=hypot(x-p.x,z-p.z)/step;
    const climb=(y-p.y)/step;
    const yaw=a.heading+turn(a.heading,a.dir)*up
      +turn(a.dir,home.heading)*smoothstep(time,a.lift+a.travel,a.lift+a.travel+min(2,a.lower*.85));
    const bank=clamp(-turn(state.heading,yaw)/step*.11,-.24,.24);
    p.set(x,y,z);
    state.speed=speed;state.climb=climb;state.heading=yaw;
    state.returnRemaining=a.duration-time;
    state.roll=damp(state.roll,bank*(1-down),5);
    state.pitch=damp(state.pitch,.21*Math.tanh(climb*.02)*(1-down),5);
    state.steer=damp(state.steer,0,6);
    state.gear=move(state.gear,state.returnRemaining<1.75||p.y<home.y+12&&state.homeDistance<60?1:0,1.8*step);
    state.throttle=damp(state.throttle,min(1,.3+speed/spec.top),5);
    state.phase=down>0?'降落':up<1?'爬升':'返航';
    if(time<a.duration)return;
    p.set(home.x,home.y,home.z);
    state.pitch=state.roll=state.speed=state.sideSpeed=state.steer=state.climb=state.throttle=0;
    state.heading=home.heading;
    state.gear=1;state.phase='待飞';
    state.grounded=true;state.flying=state.autoland=manualDock=false;
    route=null;
  }
  function tick(input){
    const x=p.x,y=p.y,z=p.z,v=state.speed;
    state.time+=step;
    state.blocked='';
    state.grip=state.flying?1:1-.19*state.wet;
    if(!state.flying){
      state.boost=!!input.boost&&input.throttle>0&&!input.brake&&!input.autoland;
      taxi(input);
    }else{
      const crossing=!route&&(abs(state.sideSpeed)>.05||state.speed<3&&abs(input.steer)>.05);
      if(input.autoland||input.lift>0||input.throttle>.05||input.brake||crossing)manualDock=false;
      else if(input.lift<0&&age>.75&&state.homeDistance<68&&p.y<home.y+30&&state.speed<24)manualDock=true;
      if(input.autoland||manualDock){
        // Keep the current velocity continuous on E/R. The normal brake
        // first settles into hover, then we survey from that actual point.
        if(!route&&(state.speed>.05||abs(state.sideSpeed)>.05||abs(state.climb)>1)){
          cruise(stopInput);
          state.phase='减速';state.blocked='';state.autoland=true;
        }else{
          if(!route)approach();
          land();
        }
      }else{
        if(state.autoland){
          route=null;sampleX=Infinity;
          state.autoland=false;state.returnRemaining=0;
          state.speed=min(state.speed,spec.top);
          state.climb=clamp(state.climb,-80,80);
        }
        cruise(input);
      }
    }
    const dx=p.x-x,dy=p.y-y,dz=p.z-z;
    state.homeDistance=hypot(p.x-home.x,p.z-home.z);
    velocity.set(dx/step,dy/step,dz/step);
    if(state.grounded){
      state.distance+=hypot(dx,dz);
      state.altitude=0;
    }else{
      const base=overDeck(p.x,p.z)?home.y:ground.at(p.x,p.z);
      state.altitude=max(0,p.y-base);
    }
    state.travelled+=hypot(dx,dy,dz);
    state.accel=damp(state.accel,clamp((state.speed-v)/step,-85,85),9);
    state.surface=state.grounded?'road':'air';
  }
  function update(dt,input,wet=0){
    accumulated+=clamp(dt,0,.2);
    state.wet=clamp(wet,0,1);
    if(input.autoland)state.blocked='';
    while(accumulated>=step-1e-10){
      tick(input);
      accumulated-=step;
    }
  }
  return {state,update,footfalls(){}};
}
