import { MathUtils, Vector3 } from 'three';
import { courtLayout } from './court-layout.js';

const {sin,cos,hypot,atan2}=Math;
const {clamp,smoothstep,lerp}=MathUtils;
const rim=courtLayout.hoops.plusX.center;
const hz=120, airTicks=62;
// The existing 1.75 m player needs an exceptional vertical to direct the
// ball down through this ring. Keep gravity and arm lengths unchanged.
export const dunkImpulse=5.06;
export const dunkRange=2.2;
const coast=.33;
const pocket=.5;
const offset=.11;

export function dunkDistance(actor) {
  return hypot(rim.x-actor.root.x,rim.z-actor.root.z);
}

export function dunkAvailable(actor) {
  return actor.root.x<=rim.x+.10 && dunkDistance(actor)<=dunkRange;
}

// Commit the last stride only after a real two-handed gather. The final
// plant leaves room to swing the ball up outside the rim. Momentum carries
// the body a further 17 cm by the apex, with the right shoulder on line.
export function planDunk(actor,tick) {
  const {root,heading,velocity,shot}=actor;
  const x=rim.x-root.x,z=rim.z-root.z;
  const yaw=atan2(Math.max(.075,x),z);
  const turn=atan2(sin(yaw-heading),cos(yaw-heading));
  const c=cos(yaw),s=sin(yaw);
  const reach=pocket+coast*airTicks/hz;
  const dx=x-s*reach+c*offset,dz=z-c*reach-s*offset;
  const stride=Math.max(25,Math.ceil(hypot(dx,dz)*hz*.366),Math.ceil(Math.abs(turn)*hz/6));
  shot.T=tick;
  shot.launchTick=tick+stride;
  shot.releaseTick=shot.launchTick+airTicks;
  shot.approach={x:root.x,z:root.z,dx,dz,vx:velocity.x,vz:velocity.z,
    heading,turn,stride,exitX:s*coast,exitZ:c*coast};
}

export function strideDunk(actor,tick) {
  const {root,shot}=actor;
  const a=shot.approach;
  const u=clamp((tick-shot.T)/a.stride,0,1);
  const weight=smoothstep(u,0,1);
  const tangent=a.stride/hz*u*(1-u);
  const air=Math.max(0,tick-shot.launchTick)/hz;
  actor.heading=a.heading+weight*a.turn;
  root.x=a.x+weight*a.dx+tangent*((1-u)*a.vx-u*a.exitX)+a.exitX*air;
  root.z=a.z+weight*a.dz+tangent*((1-u)*a.vz-u*a.exitZ)+a.exitZ*air;
}

// One reusable local-space target per rig. Lift the ball beside the head
// before driving it over the lip. The last six ticks accelerate downward;
// their measured velocity, not a homing trajectory, launches the ball.
export function dunkMotion() {
  const center=new Vector3(),scratch=new Vector3();
  return function pose(arms,shot,tick) {
    const age=tick-shot.launchTick;
    const after=tick-shot.releaseTick;
    const dip=sin(Math.PI*clamp((age+22)/18,0,1));
    const set=smoothstep(age,-12,18),rise=smoothstep(age,9,46);
    const raise=smoothstep(age,-3,43);
    const cross=smoothstep(age,47,airTicks);
    const snap=clamp((age-56)/6,0,1)**2;
    const split=smoothstep(age,-2,23);
    center.set(
      -.018-.237*set+.145*cross,
      1.052-.069*dip+.455*set+.489*rise-.088*snap,
      .352+.069*sin(Math.PI*set)-.228*rise+.326*cross,
    );
    for(const a of arms) {
      const s=a.s;
      if(s>0) {
        // Support the gather, release the guide hand, then counterbalance
        // the right shoulder as the torso extends and twists in mid-air.
        const recover=smoothstep(after,2,55);
        const reach=split*(1-recover);
        a.normal.set(-.79,.128,.605).lerp(scratch.set(-.18,-.46,.86),split).normalize();
        a.finger.set(.075,1,.32).lerp(scratch.set(.74,-.26,.68),split);
        a.touch(center,split?'none':'hold',.43-.24*reach);
        a.palm.lerp(scratch.set(.275+.29*reach,.89+.34*reach,.18-.24*reach),split);
        a.elevate(.38*reach);
      } else if(after<=0) {
        a.normal.set(lerp(.79,.045,raise),.128+.29*set-.36*rise-.332*cross,
          lerp(.605,.956,raise));
        a.finger.set(-.075,1,.32-.42*rise+.38*cross);
        a.touch(center,after===0?'release':'hold',.43-.161*raise,snap);
        a.elevate(raise);
        a.stroke(Math.min(54,54+after),true,0);
      } else {
        // Fold the wrist over the rim, let the fingers curl, then draw
        // the elbow back as the legs extend to absorb the landing.
        const flex=smoothstep(after,0,11),draw=smoothstep(after,10,31);
        const drop=smoothstep(after,15,58);
        const reach=1-drop;
        a.free(
          -.115-.158*drop-.131*sin(Math.PI*drop),
          1.942-.098*flex-.993*drop,
          .335-.069*flex-.09*drop+.156*sin(Math.PI*drop),
          .046+.66*drop,-.276-.62*flex+.706*drop,.96-1.31*flex+.86*drop,
          -.075-.28*drop,1-1.32*flex-.09*drop,.28+.72*flex-.31*drop,
          .26-.14*flex+.33*draw,.41+.59*reach,reach,
        );
      }
    }
  };
}
