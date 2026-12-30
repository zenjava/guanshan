// Energy and momentum balance at a falling sheet. SI in, SI out. There
// are no scene objects or per-particle CPU loops in this module. The lip
// datum is at height 'drop' above y = -grade * x, with x = lipX at t = 0.
import {BASE_Q, G, RHO, flightTime, angularFrequency, dischargeAt} from './mechanics.js';
import {sheetScale, mountainSheet, sheetDrag, windLimit} from './fall-profile.js';

const {cos, sin, hypot, max, min, sqrt, PI} = Math;
const clampWind=v=>max(-windLimit,min(windLimit,v));
const clamp01=v=>min(1,max(0,v));
const dragAccel=v=>2*sheetDrag*clampWind(v);

// Solve the intersection with the *sloping* receiving surface. In particular
// do not use the elevation of the mountain summit as the free fall height.
export function landingTime(height,down,vx,windX=0,grade=0,lipX=0) {
  return flightTime(height+grade*lipX,down-grade*vx,G-grade*dragAccel(windX));
}
export function parcel(lip,f=1,scale=1,windX=0,windZ=0,profile=mountainSheet,out={}) {
  const {drop,down,width,vx,vz=0,grade=0,lipX=0}=lip;
  const duration=landingTime(drop,down*scale,vx*scale,windX,grade,lipX);
  const t=clamp01(f)*duration,ax=dragAccel(windX),az=dragAccel(windZ);
  out.time=t;out.duration=duration;
  out.x=lipX+t*(vx*scale+.5*ax*t);
  out.z=t*(vz*scale+.5*az*t);
  out.y=drop-t*(down*scale+.5*G*t);
  out.vx=vx*scale+ax*t;out.vz=vz*scale+az*t;
  out.down=down*scale+G*t;
  out.speed=hypot(out.vx,out.vz,out.down);
  out.width=width*sheetScale(clamp01(f),profile);
  out.discharge=dischargeAt(scale);
  out.thickness=out.discharge/max(1e-9,out.width*out.speed);
  return out;
}

// Normal incident momentum flux, not the hydrostatic force on the pool bed.
// The wall jet and ejecta are a reduced-order closure: net discharge stays
// in the stream (spray is returned), and only part of the impact energy can
// feed the surface roller. The rest is aeration, entrainment and dissipation.
export function plungeImpact(hit,depth,grade=0,out={}) {
  const vn=max(0,(hit.down-grade*hit.vx)/hypot(1,grade));
  const lineFlux=hit.discharge/max(.0001,hit.width);
  const head=sqrt(lineFlux*vn/G);
  const submergence=max(0,depth)/max(.001,head);
  const cushion=1/(1+.56*submergence);
  const flux=RHO*hit.discharge;
  out.normalSpeed=vn;
  out.force=flux*vn;
  out.pressure=.5*RHO*vn*vn;
  out.power=.5*flux*vn*vn;
  out.tangentX=(hit.vx+grade*hit.down)/(1+grade*grade);
  out.tangentZ=hit.vz;
  out.head=head;
  out.radius=1.62*head;
  out.spread=min(.72*vn,sqrt(G*head)*(.91+.66*cushion));
  out.amplitude=min(.24*max(0,depth),.135*head)*(.58+.42*cushion);
  out.omega=angularFrequency(4.35/max(.35,head),max(.02,depth));
  // Dimensionless energy / mass fractions. These are visual calibration
  // parameters, not measurements from Guanshan. They cap the energy budget.
  out.sprayFraction=(.039+.063*cushion)*clamp01(vn/9);
  out.ejectSpeed=vn*sqrt(.017+.052*cushion);
  out.sprayPower=.5*flux*out.sprayFraction*out.ejectSpeed**2;
  out.wallPower=.5*flux*(1-out.sprayFraction)*out.spread**2;
  out.remainder=out.power-out.sprayPower-out.wallPower;
  return out;
}

// Gravity + a linear drag towards the local air velocity. The exact apex
// and non-trivial positive crossing of y(t)=0 are shared by the pool
// droplets, their re-entry ripple and the browser checks. Different drag
// constants give coarse drops, fragments and fine windblown mist.
export function arcTime(lift,k) {
  if(lift<=0)return 0;
  if(k<1e-6)return 2*lift/G;
  const speed=G/k, ratio=lift/speed;
  if(ratio<1e-5)return (2*lift/G)*(1-ratio/3);
  let u=ratio*(2+ratio)/(1+ratio);
  for(let i=0;i<5;i++){
    const gap=-Math.expm1(-u);
    u-=((1+ratio)*gap-u)/((1+ratio)*(1-gap)-1);
  }
  return u/k;
}
export const sprayBands=12;
export function ejection(impact,i,out={}) {
  const group=i%3;
  const fraction=(i+.5)/sprayBands;
  const angle=(.16+.25*fraction)*PI;
  const speed=impact.ejectSpeed*(.42+.58*fraction);
  const drag=(group===0?.88:group===1?1.93:4.16)*(1.12-.24*fraction);
  out.lift=speed*sin(angle);out.radial=speed*cos(angle);out.drag=drag;
  out.life=arcTime(out.lift,drag);
  const t=Math.log1p(out.lift*drag/G)/drag;
  out.apex=(out.lift-G*t)/drag;
  return out;
}
// For a sample path relative to the local tangent plane. For the amount
// of horizontal transport the air and launch weights sum to t.
export function arcAt(band,time,vx,vz,windX=0,windZ=0,grade=0,out={}) {
  const k=band.drag, t=max(0,min(time,band.life));
  if(k<1e-6){
    out.x=t*vx;out.z=t*vz;
    out.y=t*(band.lift-.5*G*t)-grade*out.x;
    return out;
  }
  const span=-Math.expm1(-k*t)/k;
  out.x=span*vx+(t-span)*windX;
  out.z=span*vz+(t-span)*windZ;
  out.y=band.lift*span-(t-span)*G/k-grade*out.x;
  return out;
}
export const sprayGLSL=`
  // Offset, in metres, in a frame fixed at the plunging jet.
  vec3 sprayArc(float t,float drag,float lift,vec2 launch,vec2 wind,float grade){
    float span=(1.-exp(-drag*t))/drag;
    vec2 path=launch*span+wind*(t-span);
    return vec3(path.x,lift*span-(t-span)*${G}/drag-grade*path.x,path.y);
  }
`;
