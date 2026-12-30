import {G,RHO,groupSpeed} from '../../../world/water/domain/mechanics.js';
import {steerAngle} from './clearance.js';

const {abs,min,max,sin,cos,hypot,sqrt}=Math;
const bound=(v,a,b)=>max(a,min(b,v));
// SI, one paddler plus boat and entrained water. The dimensionless
// coefficients tune the packraft, not an estimate of a particular river.
const mass=108,area=.097,cd=.31;
const formDrag=.5*RHO*cd*area/mass;
const heaveK=RHO*G*1.24/mass,heaveC=2*.245*sqrt(heaveK);
const friction=.62;
export function hullWater(){
  return {depth:0,cross:0,slip:0,sway:0,relative:0,froude:0,displaced:0,
    heave:0,heaveRate:0,load:0,drag:0};
}

// Resolve both components of the *relative* flow. River slope is already
// included in the discharge solution. Applying gravity again would make a
// freely drifting craft accelerate indefinitely on a uniform grade.
export function driveHull(r,dt,current,cross,depth,fold,braking){
  const water=r.water,free=1-fold,row=free*(1-.8*r.impact);
  water.depth=max(.04,depth);water.cross=cross;
  const gate=1-r.guard;
  const stroke=sin(r.stroke);
  const dip=stroke*stroke*row*gate;
  // An alternating stroke delivers most impulse when the blade is deepest.
  // The return phase and the bridge tuck give the hull a chance to coast.
  const slip=r.speed-current;
  const shallow=bound((.34-water.depth)/.29,0,1);
  const resistance=(friction+formDrag*(1+.26*shallow)*abs(slip))*slip;
  const thrust=(1.95+5.87*r.drive)*(.22*row*gate+1.56*dip);
  const rudder=braking?1:r.brake;
  water.load=bound(dip*(.48+.52*r.drive)+.68*rudder*row,0,1);
  const drag=braking?3.9*r.speed:rudder*1.2*r.speed;
  water.drag=resistance*mass;
  r.speed=max(.15,r.speed+dt*((1-rudder)*thrust-resistance-drag));

  const bend=bound(-r.q.bend*r.speed*r.speed*.48,-1.1,1.1);
  const steering=r.turn*row*(.68+.64*stroke*stroke)*2.8;
  const sideSlip=r.side-cross;
  r.side+=dt*(3.9*steering-(3.26+.47*abs(sideSlip))*sideSlip+bend-r.n*(fold*9+.34));
  return bend;
}

// The centre of buoyancy responds to a damped heave mode. A higher-energy
// impact displaces more water, but the visible rebound stays within the
// tube diameter. Entry is intentionally limited for the fantasy high drops.
export function plunge(r,vertical){
  const w=r.water;
  w.heave=0;
  w.heaveRate=-bound(.035*vertical,.78,1.81);
}
export function floatHull(r,dt){
  const w=r.water,theta=steerAngle(r),s=sin(theta),c=cos(theta);
  const along=r.speed-r.flow,across=r.side-w.cross;
  w.slip=along*c+across*s;w.sway=across*c-along*s;
  w.relative=hypot(w.slip,w.sway);
  w.froude=w.relative/sqrt(G*w.depth);
  w.displaced=.113*abs(w.slip)+.192*abs(w.sway); // swept volume per second
  const lift=.021*bound((w.froude-.6)*.45,0,1)*(1-r.fold);
  w.heaveRate+=dt*(heaveK*(lift-w.heave)-heaveC*w.heaveRate);
  w.heave=bound(w.heave+w.heaveRate*dt,-.145,.105);
  r.y=r.waterY+w.heave;
}
export const crestSpeed=depth=>groupSpeed(2*Math.PI/2.14,depth);
