import {smoothstep, lerp} from '../../../engine/core/scalars.js';

// The same scale must drive the distance accumulator and the planted foot.
export function strideScale(traits,speed){
  return traits.hoof ? 1+.72*smoothstep(speed,1.2,5.3) :
    1+(traits.stretch??.35)*smoothstep(speed,.95,3.58);
}

const wave=x=>x-Math.floor(x);

// Phase 0 = touchdown. Shorten the stance as the animal gains speed.
// The gallop has two distinct periods when no paws touch the ground.
export function lionCycle(out,progress,stretch,speed){
  const trot=smoothstep(speed,1.19,3.06),run=smoothstep(speed,3.02,6.39);
  out.stance=(.592-.076*run)/stretch;
  out.run=run;
  out.leftFront=wave(progress);
  out.rightFront=wave(progress-lerp(.5,.106,run));
  out.leftRear=wave(progress-lerp(.746,.5,trot)-.087*run);
  out.rightRear=wave(progress-lerp(.246,0,trot)+.528*run);
  const age=Math.min(out.leftFront,out.rightFront,out.leftRear,out.rightRear)-out.stance;
  const remaining=1-Math.max(out.leftFront,out.rightFront,out.leftRear,out.rightRear);
  // Both the height and its derivative go to zero at the contacts. The
  // changing phase spacing can introduce or remove a flight during a turn.
  out.air=age<=0 ? 0 : Math.sin(Math.PI*age/(age+remaining))**2*
    smoothstep(age+remaining,0,.142)*lerp(.031,.062,run);
  return out;
}
