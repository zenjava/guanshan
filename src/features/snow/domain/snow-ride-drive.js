import {clamp,lerp} from '../../../engine/core/scalars.js';

// Match the reference distance used by the gates. On branch lines each
// reference metre represents a different distance along the snow.
export function createSnowRideDrive(route,state){
 const center={},point={},axle={};
 let spec,altitude,maxAltitude,offset,steer;
 function pose(s,d,dt){
   const oldX=state.x,oldY=state.y,oldZ=state.z;
   const q=route.at(s,d,state.plan,point);
   const margin=Math.max(0,q.width*.5-spec.width-2);
   offset=clamp(d,-margin,margin);
   if(offset!==d)route.at(s,offset,state.plan,q);
   const axleSpan=spec.axle/q.scale;
   const front=route.at(s+axleSpan,offset,state.plan,axle).y;
   const rear=route.at(s-axleSpan,offset,state.plan,axle).y;
   const pitch=Math.atan2(front-rear,2*spec.axle*Math.cos(q.slope));
   const y=Math.max(q.y,(front+rear)*.5)+altitude;
   Object.assign(state,{
     s,d:offset,x:q.x,y,z:q.z,
     yaw:q.yaw+steer*.12,routeYaw:q.yaw,boardYaw:q.yaw,
     surfaceY:q.y,slope:q.slope,bank:q.bank,width:q.width,scale:q.scale,segment:q.segment,lane:q.lane,
     clearance:altitude,grounded:altitude<.1,steer,ridePitch:pitch,rideRoll:q.bank-steer*.12,
     vx:dt?(q.x-oldX)/dt:0,vy:dt?(y-oldY)/dt:0,
     vz:dt?(q.z-oldZ)/dt:0,
   });
 }
 function reset(type,id){
   spec=type;maxAltitude=id==='jet'?12:id==='dragon'?6:0;
   altitude=offset=steer=0;
   state.rideDistance=0;state.rideAccel=0;
   pose(state.s,0,0);
 }
 function step(dt,input,stop){
   const previous=state.speed,braking=input.brake||stop;
   const target=braking?0:input.drive<-.05?spec.cruise*(1+input.drive)*.65:
     Math.min(spec.top,56,Math.max(6,spec.cruise)*(input.tuck?1.48:1+input.drive*.25));
   state.speed=previous+clamp(target-previous,-spec.brake*dt,spec.power*dt);
   state.rideAccel=(state.speed-previous)/dt;
   state.rideDistance+=state.speed*dt;
   state.parked=state.speed<.1;
   state.brake=braking?1:0;
   const flying=maxAltitude&&state.speed>=Math.min(spec.cruise*.6,25)&&!stop;
   altitude=lerp(altitude,flying?maxAltitude*(input.jump?1.5:1):0,1-Math.exp(-dt*1.1));
   steer=lerp(steer,input.steer,1-Math.exp(-dt*5));
   const s=Math.min(4807,state.s+state.speed*dt/state.scale);
   const q=route.at(s,0,state.plan,center);
   // Merge toward the centre at each junction.
   const room=Math.max(0,Math.min(q.width*.5-spec.width-2,
     Math.abs(s-1530)*.1,Math.abs(s-2130)*.1,Math.abs(s-2895)*.1,Math.abs(s-3870)*.1));
   const d=clamp(offset+steer*Math.min(state.speed*.28,6)*dt,-room,room);
   pose(s,d,dt);
 }
 return {reset,step};
}
