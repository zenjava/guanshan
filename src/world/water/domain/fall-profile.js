import {G,flightTime} from './mechanics.js';

// (linear spreading, neck contraction, contraction rate, quadratic fan).
// The upper sheets contract below their rock lips, then fan out. The
// wider overhanging fifth fall has the same linear fan as sky-water.js.
export const mountainSheet=[0,.19,3.1,.54],villageSheet=[.34,0,0,0];
// An intact, dense water sheet presents less area per unit mass to the
// wind than broken spray. These are visual drag coefficients in 1/s.
// advanceWater's full rain and saturated soil produce (1.98)^0.4 < 1.32.
export const sheetDrag=.006,mistDrag=.021,windLimit=10,peakFactor=1.32;
export function sheetDrift(time,wind){
  return sheetDrag*time*time*Math.max(-windLimit,Math.min(windLimit,wind));
}
export function sheetScale(f,[spread,neck,rate,fan]=mountainSheet){
  const t=Math.min(1,Math.max(0,rate*f));
  return 1+spread*f-neck*t*t*(3-2*t)+fan*f*f;
}
export const sheetGLSL=`
  uniform vec4 sheetProfile;
  float sheetScale(float f){
    return 1.+sheetProfile.x*f-sheetProfile.y*smoothstep(0.,1.,sheetProfile.z*f)
      +sheetProfile.w*f*f;
  }
`;

// Integrate each lip's release phase, rather than rescanning all elapsed
// seconds at the newest rain speed. The same timestamp may be rendered in
// a reflection pass, the main pass, or by multiple emitters in one frame.
export function fallClock({vx,vz=0,down,drop,actualDrop=drop},start=0){
  const kinetic=vx*vx+vz*vz+down*down,potential=2*G*drop;
  const reference=Math.sqrt(kinetic+2*G*actualDrop);
  const flight={value:0},spray={value:0};
  let last=start;
  function update(now,factor,duration,impact){
    const dt=now-last;
    if(dt<=0)return;
    last=now;
    flight.value=(flight.value+dt/(duration||flightTime(drop,down*factor)))%1;
    spray.value+=dt*reference/(impact||Math.sqrt(potential+kinetic*factor*factor));
  }
  return {flight,spray,update};
}
