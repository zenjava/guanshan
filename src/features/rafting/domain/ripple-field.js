import {G} from '../../../world/water/domain/mechanics.js';

// The raft carries a window, not the waves. Solve small surface perturbations
// on the local discharge field. X/Z are fixed world axes even while turning.
// Adapt vertical flux to finite depth (tanh(kh)/k) as on the lake.
export const SIDE=49,DX=.17;
const {max,min,exp,ceil,floor,abs,tanh}=Math;
const n=SIDE,total=n*n,K=2.54;
const buffer=()=>new Float32Array(total);
const state=()=>({eta:buffer(),x:buffer(),z:buffer(),foam:buffer()});
export function rippleField(){
  const a=state(),b=state();
  const u=buffer(),v=buffer(),depth=buffer(),soft=buffer(),cx=buffer(),cz=buffer();
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const boundary=min(i,j,n-1-i,n-1-j);
    soft[j*n+i]=max(0,1-boundary/6)**2;
  }
  function reset(){a.eta.fill(0);a.x.fill(0);a.z.fill(0);a.foam.fill(0)}
  function cell(index,h,vx,vz){
    depth[index]=h>.012?tanh(K*h)/K:0;
    u[index]=vx;v[index]=vz;
  }
  // Backtrace one step on the current, adding the grid shift just once.
  // Bilinear interpolation limits shear without an unbounded CFL at rapids.
  function carry(dt,dx,dz){
    for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
      const x=i+(dx-u[k]*dt)/DX,z=j+(dz-v[k]*dt)/DX;
      if(!depth[k]||x<0||z<0||x>=n-1||z>=n-1){
        b.eta[k]=b.x[k]=b.z[k]=b.foam[k]=0;continue;
      }
      const l=floor(x),m=floor(z),p=l+m*n,q=p+n,s=x-l,t=z-m;
      const ll=(1-s)*(1-t),lr=s*(1-t),ul=(1-s)*t,ur=s*t;
      b.eta[k]=a.eta[p]*ll+a.eta[p+1]*lr+a.eta[q]*ul+a.eta[q+1]*ur;
      b.x[k]=a.x[p]*ll+a.x[p+1]*lr+a.x[q]*ul+a.x[q+1]*ur;
      b.z[k]=a.z[p]*ll+a.z[p+1]*lr+a.z[q]*ul+a.z[q+1]*ur;
      b.foam[k]=a.foam[p]*ll+a.foam[p+1]*lr+a.foam[q]*ul+a.foam[q+1]*ur;
    }
  }
  // Clip a compact pressure footprint against the bank, then rebalance its
  // positive and negative lobes so even a blade beside a rock adds no water.
  function push(x,z,radius,amplitude,froth){
    const r=radius/DX,rr=1/(r*r),col=x/DX,row=z/DX;
    const l=max(0,ceil(col-r)),h=min(n-1,floor(col+r));
    const bottom=max(0,ceil(row-r)),top=min(n-1,floor(row+r));
    let count=0,sum=0;
    for(let j=bottom;j<=top;j++)for(let i=l;i<=h;i++){
      const f=1-((col-i)**2+(row-j)**2)*rr;
      if(f>0&&depth[i+j*n]){sum+=f*f*f;count+=f}
    }
    if(!count)return;
    const mean=sum/count,weight=amplitude/max(.2,1-mean);
    for(let j=bottom;j<=top;j++)for(let i=l;i<=h;i++){
      const f=1-((col-i)**2+(row-j)**2)*rr,k=i+j*n;
      if(f<=0||!depth[k])continue;
      b.eta[k]+=weight*f*(f*f-mean);
      b.foam[k]=min(1,b.foam[k]+f*f*froth);
    }
  }
  // Equal and opposite impulses leave a rotating couple on the blade's
  // trailing edge. sign, turn and immersion reverse it during back-paddling.
  function vortex(x,z,spin){
    const i0=x/DX,j0=z/DX;
    for(let j=max(0,ceil(j0-4));j<=min(n-1,j0+4);j++){
      for(let i=max(0,ceil(i0-4));i<=min(n-1,i0+4);i++){
        const s=i-i0,t=j-j0,k=i+n*j,edge=max(0,1-(s*s+t*t)/16);
        const force=spin*edge*edge*depth[k];
        b.x[k]-=t*force;b.z[k]+=s*force;
      }
    }
  }
  function advance(dt,moveX,moveZ,force){
    if(dt<=0)return;
    // c*dt/dx <= 0.39 on both axes, including the deepest landing pools.
    const steps=max(1,ceil(dt*30)),h=dt/steps,R=h/DX;
    const drag=exp(-1.31*h),decay=exp(-1.48*h);
    for(let k=0;k<total;k++){
      cx[k]=(k+1)%n?G*R*min(depth[k],depth[k+1]):0;
      cz[k]=k<total-n?G*R*min(depth[k],depth[k+n]):0;
    }
    for(let iter=0;iter<steps;iter++){
      carry(h,moveX/steps,moveZ/steps);
      force((iter+1)/steps,h,push,vortex);
      // Face-centred flux, zero normal flow into a dry cell. Reuse the
      // exact same value with opposite signs in its two neighbouring cells.
      for(let k=0;k<total;k++){
        const sink=drag*(1-soft[k]*h*12);
        a.x[k]=cx[k]?sink*(b.x[k]+cx[k]*(b.eta[k]-b.eta[k+1])):0;
        a.z[k]=cz[k]?sink*(b.z[k]+cz[k]*(b.eta[k]-b.eta[k+n])):0;
      }
      for(let k=0;k<total;k++){
        const flux=(k%n?a.x[k-1]:0)-a.x[k]+(k>=n?a.z[k-n]:0)-a.z[k];
        const sponge=1-soft[k]*h*12;
        const eta=(b.eta[k]+R*flux)*sponge;
        a.eta[k]=max(-.126,min(.126,eta));
        const breakage=max(0,abs(eta)-.23*depth[k]);
        a.foam[k]=min(1,b.foam[k]*decay+breakage*6*h)*sponge;
      }
    }
  }
  return {cell,reset,advance,eta:a.eta,foam:a.foam,depth};
}
