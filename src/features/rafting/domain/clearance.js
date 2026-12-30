import {mouth,springStart,springLip,spring,waterway} from '../../../world/water/domain/watershed.js';
import {highWater,flights} from '../../../world/water/domain/highland.js';

const {abs,min,max,cos,sin,floor}=Math;
// The hull is 2.48 m by 1.35 m. Sample the swept rails at the widest
// shoulders and at the rounded kick ends. Array pairs are axial position
// and half breadth in the boat frame, from the same tube as boat.js.
const rail=[-1.147,.31,-.842,.582,.842,.582,1.147,.31];
const lips=[...flights.map(v=>v.x),springLip];
const section=x=>x<springStart?highWater(x):x<=springLip?spring(x):waterway(x);

export function steerAngle(r){
  return max(-.24,min(.24,r.turn*.13+.061*r.side))*(1-r.fold);
}

// Offsets are normal distances in the projected cross-section, not world Z.
// Check both the bow and stern against the banks *at their own X* so that
// the bow cannot cut a tight corner as the boat turns. The low bridge gets
// a narrower corridor from the caller. Stop at a lip, before a vertical gap.
export function clearRails(r,half){
  const q=r.q;
  let low=-half,high=half;
  if(q.x<mouth.x){
    const angle=steerAngle(r),c=cos(angle),s=sin(angle);
    const tx=q.tx*c-q.tz*s,tz=q.tz*c+q.tx*s;
    const lip=r.upcoming<0?Infinity:lips[r.upcoming];
    for(let i=0;i<rail.length;i+=2){
      const axial=rail[i],width=rail[i+1];
      for(let dir=-1;dir<=1;dir+=2){
        const across=dir*width;
        const x=min(lip,q.x+axial*tx-across*tz);
        const z=q.z+axial*tz+across*tx;
        const b=section(x);
        const boundary=q.tx*(b.z+dir*(b.w-.18)-z);
        if(dir>0)high=min(high,boundary);
        else low=max(low,boundary);
      }
    }
  }
  // On a very tight inside bend preserve a small viable centre corridor.
  r.low=min(low,-.03);r.high=max(high,.03);
}

// Locate the existing wet-stone velocity profiles only when first boarding.
// The water material already compensated the streamwise and transverse
// velocities to preserve discharge. Reuse the spatial samples after that
// correction, without querying the GL context or raycasting every stone.
export function riverProfile(scene){
  const profiles=[];
  scene.traverse(m=>{
    const a=m.geometry?.attributes;
    if(!a?.banks||!a.hydraulic||!a.basis||m.material?.name!=='valley-water')return;
    const {position:p,banks}=a;
    const start=p.getX(0),end=p.getX(p.count-1);
    if(start<springStart||end<=start)return; // High reaches use cascadeRows.
    let stride=1;
    while(stride<p.count&&p.getX(stride)===start)stride++;
    if(stride<2||stride>=p.count||p.count%stride)return;
    const rows=p.count/stride;
    const metres=(end-start)/(rows-1);
    // Only the valley reaches use regular longitudinal spacing.
    if(abs(p.getX(stride)-start-metres)>.001)return;
    profiles.push({start,end,stride,rows,metres,data:banks.array});
  });
  return (q,f,out)=>{
    if(q.x<springStart||q.x>=mouth.x)return false;
    for(let i=0;i<profiles.length;i++){
      const a=profiles[i];
      if(q.x<a.start||q.x>a.end)continue;
      const row=(q.x-a.start)/a.metres,j=min(a.rows-2,floor(row)),v=row-j;
      // The surveyed valley water strip intentionally overlaps each bank
      // by 4 percent to hide the gravel seam.
      const col=(a.stride-1)*(.5+.5*f/1.04),k=max(0,min(a.stride-2,floor(col))),u=col-k;
      const base=(j*a.stride+k)*4,next=base+a.stride*4;
      const data=a.data;
      for(let lane=0;lane<3;lane++){
        const m=base+lane,n=next+lane;
        out[lane]=(1-v)*((1-u)*data[m]+u*data[m+4])+v*((1-u)*data[n]+u*data[n+4]);
      }
      return true;
    }
    return false;
  };
}
