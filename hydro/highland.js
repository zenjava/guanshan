// Heights are in local metres, measured from the same vertical reference as
// relief.js. The summit, freshwater spring and four successive lips are
// separate landmarks. A fifth, lower fall feeds the surveyed village brook.
import {section,flightTime,BASE_Q,G} from './mechanics.js';
import {sheetScale,sheetDrift,peakFactor,windLimit} from './fall-profile.js';
const {cos,sin,PI,hypot,abs,max,min}=Math;
const S=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;
export const sourceX=-1056,joinX=-255;
const levels=[
  // lip X, Z, free surface, fall height, lip width, positive grade at lip
  [-956,247,715,192,5.84,.074],
  [-716,163,483,151,4.43,.111],
  [-497,196,296,108,6.17,.089],
  [-375,117,167,54,4.65,.072],
];
export const flights=levels.map(([x,z,y,drop,width,slope])=>{
  const lip=section(width,slope,.037,BASE_Q);
  const vx=lip.speed,down=vx*slope;
  const time=flightTime(drop,down);
  const reach=vx*time,impact=hypot(vx,down+G*time);
  return {x,z,y,drop,width,slope,vx,down,time,reach,impact};
});
export const jetPoint=(q,f,factor=1,windX=0,windZ=0)=>{
  const t=f*flightTime(q.drop,q.down*factor);
  const v=hypot(q.vx*factor,q.down*factor+G*t);
  const width=q.width*sheetScale(f);
  return {x:q.x+q.vx*t*factor+sheetDrift(t,windX),z:q.z+sheetDrift(t,windZ),
    y:q.y-q.down*factor*t-.5*G*t*t,
    time:t,v,width,depth:BASE_Q*factor**2.5/(width*v)};
};
// Short tranquil pools catch the falling jets. Each rock-controlled outlet
// leads to a steeper cascade. Both endpoints have the exact same elevations,
// gradients and velocities used by the corresponding airborne jet.
const runs=[];
// Boundary conditions at u=1 of watershed.spring(). That module imports
// highWater(), so keep the endpoint here and check against the live spring
// and downstream section in the browser suite. Width is full across Z.
const span=37.65, tangent=-2.6*PI/span, widthSlope=-2*.24*19*cos(19)/span;
const join={x:joinX,z:105,y:99.45,width:2*(3.62+.24*sin(19)),slope:2.98/span};
// channelAt uses the first 0.61 m forward chord for its section normal.
// Match that normal as well as the exact analytical waterline tangent.
const step=.61,angle=PI*step/span;
const normalSlope=sin(angle)*(3.8*sin(3*angle)-2.6)/step;
let start={x:sourceX,z:267,y:726,width:8.4};
for(const end of [...flights,join]){
  const dist=end.x-start.x;
  runs.push({start,end,dist});
  if(end.drop){
    // Size the receiving basin once for the wet-weather landing envelope.
    // The longest flight gives the largest transverse drift, whereas
    // peak discharge gives the furthest down-valley landing.
    const side=jetPoint(end,1,1,0,windLimit);
    const wet=jetPoint(end,1,peakFactor,windLimit,0);
    start={x:end.x+.05,z:end.z,y:end.y-end.drop,
      width:max(13.7,side.width+2*(side.z-end.z+.95)),
      impact:end.reach,impactX:end.x+end.reach,pool:wet.x-end.x+2};
  }
}
function stream(r,x,hydraulics=false){
  const {start:a,end:b,dist}=r;
  const s=x-a.x,pool=a.pool||1;
  const t=max(0,min(1,(s-pool)/(dist-pool)));
  const slope=(a.y-b.y)/(dist-pool);
  const shoulder=max(0,s-pool);
  const y=a.y-(a.y-b.y)*t*t*(3-2*t)
    +b.slope*(dist-pool)*t*t*(1-t);
  const lateral=S(t)*PI,bend=min(13,dist*.057);
  // A compact Hermite correction preserves the upstream run and meets
  // both banks of the headwater without a centreline or width kink.
  const tail=b===join?min(0,max(-12,x-joinX)):-12;
  const u=1+tail/12,blend=S(u),offset=tail*blend;
  const z=mix(a.z,b.z,S(t))+sin(lateral*3.)*bend*sin(lateral)+tangent*offset;
  const w=mix(mix(a.width,6.18,S(shoulder/21)),b.width,S((t-.73)/.22))
    +sin(lateral)*(1.45*cos(7*lateral)+.58*sin(12*lateral))+widthSlope*offset;
  const grade=t*(6*slope*(1-t)+b.slope*(3*t-2));
  const q={y,z,w:w*.5,slope:max(.00009,grade),pool:1-S(shoulder/14)};
  if(!hydraulics)return q;
  // Analytical tangent avoids a spurious cross-flow from one-sided
  // differences at the rock lips. Project the span onto the flow normal.
  const dz=6*t*(1-t)/(dist-pool)*(b.z-a.z+PI*bend*(
    3*cos(3*lateral)*sin(lateral)+sin(3*lateral)*cos(lateral)))
    +tangent*(blend+tail/12*6*u*(1-u))+(normalSlope-tangent)*blend;
  const tx=1/hypot(1,dz),tz=dz*tx;
  const flow=section(w*tx,q.slope*tx,.037,BASE_Q);
  return {...q,...flow,tx,tz};
}
export function highWater(x){
  for(const r of runs)if(x<=r.end.x)return stream(r,x);
  return stream(runs[4],x);
}
export function highSection(x){
  const r=runs.find(({end})=>x<=end.x)||runs[4];
  return stream(r,x,true);
}
// Insert the exact splash point into each strip. The sheltered water
// behind it is not another length the falling parcel has to travel.
export function cascadeRows(spacing=.92){
  let time=0,distance=0;
  const strips=[];
  for(const {start,end} of runs){
    const hit=start.impactX??start.x;
    const left=Math.ceil((hit-start.x)/spacing),right=Math.ceil((end.x-hit)/spacing);
    const rows=[];
    let prior;
    for(let i=-left;i<=right;i++){
      const x=i===-left?start.x:i===right?end.x:i<0?
        hit+(hit-start.x)*i/left:hit+(end.x-hit)*i/right;
      const q=highSection(x);
      if(prior){
        const ds=hypot(x-prior.x,q.z-prior.z);
        distance+=ds;
        time+=ds*.5*(1/prior.speed+1/q.speed);
      }
      prior={...q,x,distance,bend:prior?q.tz-prior.tz:0,travel:time,
        impactFoam:start.impact?Math.exp(-abs(x-hit)*.22):0};
      rows.push(prior);
    }
    const offset=rows[left].travel-rows[0].travel;
    for(const row of rows)row.travel-=offset;
    time+=(end.time||0)-offset;
    strips.push(rows);
  }
  // channelAt(springStart,true) begins at travel = 0.
  for(const rows of strips)for(const row of rows)row.travel-=time;
  return strips;
}
// The coarser satellite mesh must not poke into the new thalweg. The
// finely sampled overlay above this cut supplies the visible terrain.
export function cutHighland(x,z,old){
  if(x<sourceX-43||x>joinX+10||z<27||z>366)return old;
  const q=highWater(max(sourceX,min(joinX,x)));
  const shoulder=abs(z-q.z);
  const mixIn=S((joinX+10-x)/10)*S((x-sourceX+43)/42)*(1-S((shoulder-23)/43));
  return mix(old,min(old,q.y-3.2),mixIn);
}
export const channelSteps=runs;

