import {waterway,falls,inlet,spring,springStart,springLip,mouth,outlet} from '../watershed.js';
import {section,G,BASE_Q} from './mechanics.js';
import {parcel} from './plunge.js';
import {villageSheet} from './fall-profile.js';

const {max,min,hypot,ceil,abs,atan2,sin}=Math;
// Nominal SI discharge for the fictional watershed. Rain changes it slowly,
// preserving the same throughput across every section of the system.
export {BASE_Q};
const STEP=.25;
// Specific force per unit width across a rectangular hydraulic jump is
// h²/2 + q²/(g h). Use the area-equivalent depth of the trapezoid.
function toeSection(){
  const dx=outlet.x,ref=mouth.x-5.3*dx;
  const slope=(waterway(ref-.25*dx).y-waterway(ref+.25*dx).y)*2;
  const width=2*outlet.half;
  const upper=section(width,slope,.039,BASE_Q);
  const depth=upper.area/width;
  const conjugate=depth*.5*(Math.sqrt(1+8*upper.froude**2)-1);
  return {upper,depth,conjugate,width};
}
export const toe=toeSection();
function reach(left,right,sample,roughness) {
  const n=ceil((right-left)/STEP),spacing=(right-left)/n,rows=[];
  let distance=0,travel=0,prev;
  for(let i=0;i<=n;i++){
    const x=left+spacing*i;
    const l=max(left,x-.61),r=min(right,x+.61);
    const before=sample(l),after=sample(r),center=sample(x);
    const ds=hypot(r-l,after.z-before.z);
    const tx=(r-l)/ds,tz=(after.z-before.z)/ds;
    const wetWidth=2*center.w*tx;
    const slope=max(.00001,(before.y-after.y)/ds);
    const solve=section(wetWidth,slope,roughness,BASE_Q);
    // The rapid ends in a short backwater. Manning normal depth is not
    // applicable on the level lake surface. Join by conserved discharge.
    const s=(x-mouth.x)/outlet.x;
    if(right===inlet.x&&s> -5.3){
      const t=max(0,min(1,(s+5.3)/4.4));
      const h=toe.depth+(toe.conjugate-toe.depth)*t*t*(3-2*t);
      solve.area=h*(1+max(0,s)*outlet.entrain)*wetWidth;
      solve.depth=solve.area/(.78*wetWidth);
      solve.speed=BASE_Q/solve.area;
      solve.froude=solve.speed/Math.sqrt(G*solve.area/wetWidth);
    }
    const bend=sin(atan2(after.z-center.z,r-x)-atan2(center.z-before.z,x-l));
    if(prev){
      const advance=hypot(spacing,center.z-prev.z);
      distance+=advance;
      travel+=advance*.5*(1/prev.speed+1/solve.speed);
    }
    prev={x,...center,...solve,tx,tz,distance,travel,slope,bend:i>0&&i<n?bend:0};
    rows.push(prev);
  }
  const sampleAt=x=>{
    const i=max(0,min(n,(x-left)/spacing));
    const a=rows[Math.floor(i)],b=rows[Math.ceil(i)],mix=i-Math.floor(i);
    if(a===b)return a;
    const at={};for(const key in a)at[key]=a[key]+(b[key]-a[key])*mix;
    // Interpolate area and discharge, not independent area and velocity.
    at.speed=BASE_Q/at.area;
    return at;
  };
  return {rows,sampleAt};
}
let upstream,downstream;
export const channelAt=(x,head=false)=>head?
  (upstream??=reach(springStart,springLip,spring,.037)).sampleAt(x):
  (downstream??=reach(falls.x,inlet.x,waterway,.039)).sampleAt(x);
export const inletSpeed=()=>BASE_Q/(2*outlet.half*toe.conjugate);
let lastLip;
export function villageLip(){
  if(!lastLip){
    const lip=channelAt(springLip,true);
    // This run is linear in x. Use the actual receiving mesh gradient,
    // including the setback between the rock lip and the pool origin.
    const grade=falls.y-waterway(falls.x+1).y;
    lastLip={vx:lip.speed*lip.tx,vz:lip.speed*lip.tz,down:lip.slope*lip.speed,
      width:lip.width,drop:lip.y-falls.y,lipX:springLip-falls.x,grade};
  }
  return lastLip;
}
export function cascadeAt(speedScale=1,windX=0,windZ=0) {
  const lip=villageLip(),p=parcel(lip,1,speedScale,windX,windZ,villageSheet);
  return {...lip,vx:lip.vx*speedScale,vz:lip.vz*speedScale,down:lip.down*speedScale,
    x:p.x,z:p.z,duration:p.duration,speed:p.speed,actualDrop:lip.drop-p.y,
    sheetWidth:p.width,thickness:p.thickness};
}

// Frequency of ballistic spray emission relative to the calm reference
// case. Each droplet's flight time is proportional to impact speed.
let referenceSpeed;
export function sprayRate(speedScale) {
  referenceSpeed??=cascadeAt().speed;
  return referenceSpeed/parcel(villageLip(),1,speedScale,0,0,villageSheet,rateSample).speed;
}
const rateSample={};

// Unit mean in a trapezoidal cross section (flat bottom / top width = .56).
// Velocity tends to the slower banks; positive bend moves the fastest
// thread toward the outside of the curve and has zero net flux.
const fourthMoment=(1-.56**6)/(15*(1-.56**2));
export const lateralSpeed=(f,bend=0)=>1+.68*(fourthMoment-f**4)-.16*bend*f;


// Adjacent vertices interpolate linearly across each section. Integrate
// the product of the linear velocity and trapezoidal depth exactly, with
// breakpoints at the two edges of the flat bed. Cache the two mesh rules.
const rules=new Map();
function weights(count){
  if(rules.has(count))return rules.get(count);
  const result=new Float64Array(count);
  const h=f=>max(0,min(1,(1-abs(f))/.44));
  for(let i=0;i<count-1;i++){
    const a=2*i/(count-1)-1,b=2*(i+1)/(count-1)-1;
    const cuts=[a,...[-.56,.56].filter(x=>x>a&&x<b),b];
    for(let j=1;j<cuts.length;j++){
      const l=cuts[j-1],r=cuts[j],dl=(l-a)/(b-a),dr=(r-a)/(b-a);
      const wl=(r-l)*(2*h(l)+h(r))/6,wr=(r-l)*(h(l)+2*h(r))/6;
      result[i]+=wl*(1-dl)+wr*(1-dr);
      result[i+1]+=wl*dl+wr*dr;
    }
  }
  rules.set(count,result);
  return result;
}
// Water slowed behind stones must pass through the remaining gap. Apply
// the correction to both components to preserve local flow direction.
export function balanceSection(data,start,end){
  const w=weights(end-start);
  let flux=0;
  for(let i=start;i<end;i++)flux+=w[i-start]*data[4*i];
  const ratio=1.56/max(.001,flux);
  for(let i=start;i<end;i++){
    data[4*i]*=ratio;
    data[4*i+1]*=ratio;
  }
}
