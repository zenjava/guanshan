import { clamp } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import {SKY_HEIGHT} from '../rendering/sky-aether.js';
import {flightSpec} from '../../player/domain/flight-dynamics.js';
import {skyIsles} from '../rendering/sky-palace.js';
import {TERRAIN_CHECK} from '../domain/sky-boundaries.js';

const {sin,cos,hypot,atan2,abs,max,min,exp}=Math;
const cruiseHeight=SKY_HEIGHT,margin=11;
const approach=(v,w,k,dt)=>v+(w-v)*(1-exp(-k*dt));
const angle=(v,w,k,dt)=>v+atan2(sin(w-v),cos(w-v))*(1-exp(-k*dt));
const main=[0,0,0,1],zones=[main,...skyIsles];

// Position is in the same metre space as the village. Only the offset used
// when submitting vertices to the high-altitude scene changes at the clouds.
export function skyPilot(terrain){
  const vel=vec3(),dir=vec3();
  const info={speed:0,down:false,distance:0,limit:''};
  const state={info,velocity:vel,yaw:0,pitch:0,heading:0,zoom:1,bank:0,slope:0,climb:0,enterLow:false};
  let targetPitch=0,basePitch=.36,dragon=false;
  function start(camera,heading,beast,fromCity=false){
    vel.set(0,0,0);
    camera.getWorldDirection(dir);
    dragon=beast;
    state.yaw=fromCity?0:atan2(dir.x,dir.z);
    state.heading=fromCity?0:heading;
    state.pitch=targetPitch=fromCity?1.08:clamp(Math.asin(clamp(-dir.y,-1,1)),-.84,1.495);
    basePitch=state.pitch>.94?.38:state.pitch;
    state.zoom=1;state.bank=state.slope=state.climb=0;
    state.enterLow=false;info.down=targetPitch>1.34;info.speed=0;info.limit='';
  }
  function drag(x,y){
    state.yaw-=x*.0055;
    targetPitch=clamp(targetPitch+y*.004,-.85,1.495);
    info.down=targetPitch>1.34;
  }
  function look(){
    if(info.down)targetPitch=basePitch;
    else{basePitch=targetPitch>.94?.38:targetPitch;targetPitch=1.49}
    info.down=!info.down;
  }
  function zoom(k){state.zoom=clamp(state.zoom*k,.49,2.35)}
  function stop(){vel.set(0,0,0);info.speed=state.climb=0}
  const baseOf=zone=>SKY_HEIGHT+zone[2]-(zone===main?78:49*zone[3])-(dragon?5:2);
  const radiusOf=zone=>(zone===main?76:24*zone[3])+(dragon?9:4);
  // A guided approach can be interrupted both under the cliff and over
  // the gate. Route the next leg on the same side of the rock as the pilot.
  function corridor(p,exit){
    exit.copy(p);
    if(p.y<SKY_HEIGHT-130)return 'below';
    for(const zone of zones){
      const dx=p.x-zone[0],dz=p.z-zone[1],d=hypot(dx,dz),r=radiusOf(zone);
      if(d>=r+1)continue;
      if(p.y<baseOf(zone))return 'below';
      exit.x=zone[0]+(d?dx/d:0)*(r+13);
      exit.z=zone[1]+(d?dz/d:1)*(r+13);
      return 'edge';
    }
    return 'open';
  }
  // Approaching a cliff slides along its edge. Avoid moving a suspended
  // pilot who stopped in the protected final approach to the landing.
  function islands(p,x,z,y){
    if(p.y<SKY_HEIGHT-122&&y<SKY_HEIGHT-122)return y;
    for(const zone of zones){
      const [cx,cz]=zone;
      const floor=baseOf(zone);
      if(y<floor)continue;
      const r=radiusOf(zone);
      const d=hypot(p.x-cx,p.z-cz);
      if(d>=r)continue;
      info.limit='浮岛边缘 · 继续登云可抵达南天门';
      if(p.y<floor&&y>=floor){vel.y=0;return floor-.01}
      const old=hypot(x-cx,z-cz),nx=(p.x-cx)/(d||1),nz=(p.z-cz)/(d||1);
      const gap=max(0,min(r,old)-d);
      p.x+=nx*gap;p.z+=nz*gap;
      const dot=min(0,nx*vel.x+nz*vel.z);
      vel.x-=dot*nx;vel.z-=dot*nz;
      if(old<r-.05&&p.y>=SKY_HEIGHT-.05)y=max(SKY_HEIGHT,y);
    }
    return y;
  }
  function step(p,dt,side,forward,vertical,boost,rapid){
    const radial=hypot(p.x,p.z),room=terrain.radius-margin;
    const speed=dragon?(boost?98:34):(boost?flightSpec.boost:35);
    const sy=sin(state.yaw),cy=cos(state.yaw);
    const targetX=(sy*forward-cy*side)*speed,targetZ=(cy*forward+sy*side)*speed;
    const speedGain=boost?2.5:4.3;
    const k=side||forward?speedGain:9;
    vel.x=approach(vel.x,targetX,k,dt);vel.z=approach(vel.z,targetZ,k,dt);
    if(abs(vel.x)+abs(vel.z)<.02)vel.x=vel.z=0;
    const limit=rapid||boost?535:vertical>0?86:103;
    vel.y=vertical?approach(vel.y,vertical*limit,3.3,dt):0;
    if(radial>room-180){
      const dot=(vel.x*p.x+vel.z*p.z)/radial,allowed=max(0,(room-radial)*1.9);
      if(dot>allowed){
        vel.x-=(dot-allowed)*p.x/radial;vel.z-=(dot-allowed)*p.z/radial;
        info.limit='已到山界 · 向村内飞行';
      }
    }
    const x=p.x,z=p.z;
    p.x+=vel.x*dt;p.z+=vel.z*dt;
    const r=hypot(p.x,p.z);
    if(r>room){p.x*=room/r;p.z*=room/r}
    // The short docking arc can be 13 m above the level of the city.
    // Stopping on this arc must not snap down to 10,000 m.
    const cap=max(p.y,cruiseHeight);
    let h=p.y+vel.y*dt;
    if(h>cap){h=cap;vel.y=0;info.limit='已到云城高度 · 继续登云可入城'}
    if(p.y>SKY_HEIGHT-130)h=islands(p,x,z,h);
    if(h<TERRAIN_CHECK){
      let ground=terrain.ground(p.x,p.z);
      // Transfer back to the normal local flight controller on a deliberate
      // descent. Do not teleport a pilot who merely stopped near the ground.
      const gap=dragon?6:3;
      let safe=max(terrain.roofAt(p.x,p.z)?.y??ground,ground+(terrain.isBlocked(p.x,p.z)?16:0))+gap;
      if(h<safe&&p.y<safe&&(x!==p.x||z!==p.z)){
        p.x=x;p.z=z;vel.x=vel.z=0;info.limit='靠近地面 · 请先升高';
        ground=terrain.ground(x,z);
        safe=max(ground,terrain.roofAt(x,z)?.y??ground)+gap;
      }
      if(vertical<0){
        // Match the receiving controller's descent speed over the last
        // part of a dive. v² = u² + 2as keeps braking distance independent
        // of frame cadence and avoids a 535 m/s to zero discontinuity.
        const handoff=max(195,safe+105),fast=rapid||boost;
        const arrival=dragon?(fast?90:22):(fast?84:11);
        const allowed=Math.sqrt(arrival*arrival+(fast?320:158)*max(0,p.y-handoff));
        vel.y=max(vel.y,-allowed);
        h=p.y+vel.y*dt;
        if(h<=handoff){
          state.enterLow=true;
          h=max(h,min(p.y,safe));
        }
      }
    }
    p.y=h;
  }
  function update(dt,p,origin,input,vertical,boost,rapid=false){
    info.limit='';
    const lastY=p.y,nd=max(1,Math.ceil(dt*90));
    for(let i=0;i<nd&&!state.enterLow;i++)step(p,dt/nd,input.side,input.forward,vertical,boost,rapid);
    info.distance=hypot(p.x-origin.x,p.z-origin.z);
    info.speed=hypot(vel.x,vel.z);
    state.climb=dt?(p.y-lastY)/dt:0;
    state.pitch=approach(state.pitch,targetPitch,9,dt);
    // A/D alone translates across the view while the pilot still faces
    // the same way. Do not swing the mount around on the last coast frame.
    if(info.speed>.4&&abs(input.forward)>.04)state.heading=angle(state.heading,atan2(vel.x,vel.z),8,dt);
    const slip=vel.z*sin(state.yaw)-vel.x*cos(state.yaw);
    info.heading=state.heading;info.sideSpeed=slip;
    state.bank=approach(state.bank,clamp(slip*.003,-.18,.18),5,dt);
    state.slope=approach(state.slope,clamp(state.climb*.004,-.31,.25),6,dt);
    return state;
  }
  return {start,update,drag,look,zoom,stop,corridor,state};
}
