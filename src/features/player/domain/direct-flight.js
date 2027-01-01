import {clamp,lerp,smoothstep} from '../../../engine/core/scalars.js';

// Map travel is a short, time-compressed flight. Sample the corridor once,
// then evaluate a continuous arch instead of chasing the terrain each frame.
// Leave room at both ends to clear the eaves directly above the two points.
const along=t=>smoothstep(t,.12,.88);
const lift=t=>4*t*(1-t);
export function directFlight(from,to,obstacle){
  const {x,y,z}=from,dx=to.x-x,dz=to.z-z;
  const span=Math.hypot(dx,dz),distance=Math.hypot(span,to.y-y);
  const duration=distance<.35?0:clamp(.49+.031*Math.sqrt(distance)+span*.00013,.6,10);
  const bearing=span>.1?Math.atan2(dx,dz):to.yaw;
  const count=clamp(Math.ceil(span/9),16,4500);
  let rise=clamp(distance*.105,3,170);
  const clearance=clamp(span*.026,2,27);
  for(let i=0;i<=count;i++){
    const t=.12+.76*i/count,u=along(t);
    const floor=obstacle(x+dx*u,z+dz*u);
    rise=Math.max(rise,(floor+clearance-lerp(y,to.y,u))/lift(t));
  }
  return {
    duration,bearing,to,
    at(fraction,out){
      const t=smoothstep(fraction,0,1),u=along(t);
      out.x=lerp(x,to.x,u);out.z=lerp(z,to.z,u);
      out.y=lerp(y,to.y,u)+lift(t)*rise;
      return out;
    }
  };
}
