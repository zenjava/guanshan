import {G} from './mechanics.js';

// Linear free-surface equations on a staggered grid. Fluxes sit on the
// positive X/Z faces. Each internal flux leaves one cell and enters the next.
// In deep water use tanh(k*h)/k at the dominant wake wavelength rather than
// treating the entire deep column as shallow water. No flow through dry faces.
export const WAKE_SIDE=144, DX=.145, STEP=1/48, WAKE_K=2.54;
const {min,max,abs,exp,round,floor}=Math;
export function disturbance(depthAt,solidAt=()=>false,absorb=true) {
  const n=WAKE_SIDE, total=n*n;
  const field=()=>new Float32Array(total);
  const eta=field(),qx=field(),qz=field(),foam=field(),drag=field(),dragQ=field();
  const effective=field(),cx=field(),cz=field();
  const packed=new Uint8Array(total*4);
  const mask=new Uint8Array(total),support=new Uint8Array(total);
  let barriers=false;
  let ox=NaN,oz=NaN,ttl=0,residual=0,revision=0;
  const ratio=STEP/DX;
  // On an unobstructed patch the long-wave equations are Galilean
  // invariant. Transport the grid as a whole instead of interpolating
  // heights four more times per cell. Stop translating the patch when
  // the mesh includes a fixed bank or piling.
  let driftX=0,driftZ=0;
  function drift(x,z){
    if(!barriers&&ttl>0){
      driftX+=x;driftZ+=z;
    }
  }
  const neutral=()=>{packed.fill(128);for(let i=3;i<packed.length;i+=4)packed[i]=0};
  neutral();
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    const i=z*n+x, edge=min(x,z,n-1-x,n-1-z);
    const sponge=absorb?max(0,1-edge/14)**2:0;
    drag[i]=exp(-STEP*sponge*9);
    dragQ[i]=exp(-STEP*(1.21+sponge*9));
  }
  function clear(){
    eta.fill(0);qx.fill(0);qz.fill(0);foam.fill(0);
    residual=ttl=0;neutral();revision++;
  }
  // Translate by integral cells. Never drag old waves along with the actor.
  function focus(x,z) {
    const nextX=round((x-driftX)/DX)-n/2,nextZ=round((z-driftZ)/DX)-n/2;
    const sx=nextX-ox,sz=nextZ-oz;
    if(abs(sx)<6&&abs(sz)<6)return;
    ox=nextX;oz=nextZ;
    const jump=!Number.isFinite(sx)||abs(sx)>=n-8||abs(sz)>=n-8;
    if(jump){clear();driftX=driftZ=0;ox=round(x/DX)-n/2;oz=round(z/DX)-n/2;}
    if(!jump)for(const a of [eta,qx,qz,foam,effective]){
      const offset=sx+n*sz;
      a.copyWithin(max(0,-offset),max(0,offset),min(total,total+offset));
      if(sz>0)a.fill(0,total-n*sz);else if(sz<0)a.fill(0,0,-n*sz);
      if(sx)for(let j=0;j<n;j++){
        const edge=j*n+(sx>0?n:0);
        a.fill(0,edge-max(0,sx),edge-min(sx,0));
      }
    }
    barriers=false;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=j*n+i;
      if(jump||i+sx<0||i+sx>=n||j+sz<0||j+sz>=n){
        const wx=(ox+i)*DX+driftX,wz=(oz+j)*DX+driftZ,depth=depthAt(wx,wz);
        effective[k]=depth>.008&&!solidAt(wx,wz)?Math.tanh(depth*WAKE_K)/WAKE_K:0;
      }
      mask[k]=effective[k]>0?1:0;
      if(!mask[k])barriers=true;
    }
    for(let i=0;i<total;i++){
      const h=effective[i];
      const hx=(i+1)%n?effective[i+1]:0,hz=i<total-n?effective[i+n]:0;
      cx[i]=G*ratio*min(h,hx);
      cz[i]=G*ratio*min(h,hz);
      if(!cx[i])qx[i]=0;
      if(!cz[i])qz[i]=0;
    }
    if(!jump&&ttl)pack();
  }
  // A footprint can straddle two wet cells separated by a dry pier or
  // headland. Clip the source as well as the fluxes at solid boundaries.
  function wetPath(x,z,i,j){
    const span=max(abs(i-x),abs(j-z));
    let px=x,pz=z;
    for(let m=1;m<=span;m++){
      const a=x+round((i-x)*m/span),b=z+round((j-z)*m/span);
      if(!mask[b*n+a]||a!==px&&b!==pz&&!(mask[pz*n+a]||mask[b*n+px]))return false;
      px=a;pz=b;
    }
    return true;
  }
  // Pressure impulse over a finite footprint. A negative displacement at
  // impact is balanced by the displaced rim, even when clipped by the shore.
  function impulse(x,z,width,height,froth=0){
    if(!Number.isFinite(ox)||abs(height)<.00001)return;
    const u=(x-driftX)/DX-ox,v=(z-driftZ)/DX-oz,r=max(1.92,width/DX);
    if(u<0||v<0||u>n-1||v>n-1)return;
    const startX=round(u),startZ=round(v),centre=startZ*n+startX;
    if(!mask[centre])return;
    const x1=max(0,floor(u-r)),x2=min(n-1,Math.ceil(u+r));
    const z1=max(0,floor(v-r)),z2=min(n-1,Math.ceil(v+r));
    let mass=0,area=0;
    for(let j=z1;j<=z2;j++)for(let i=x1;i<=x2;i++){
      const s=1-((i-u)**2+(j-v)**2)/(r*r);
      const k=j*n+i;
      if(s>0&&mask[k]&&(!barriers||wetPath(startX,startZ,i,j))){
        support[k]=1;mass+=s*s*s;area+=s;
      }else support[k]=0;
    }
    const mean=mass/max(1e-9,area),factor=height/max(.24,1-mean);
    for(let j=z1;j<=z2;j++)for(let i=x1;i<=x2;i++){
      const k=j*n+i,s=1-((i-u)**2+(j-v)**2)/(r*r);
      if(!support[k])continue;
      eta[k]+=s*(s*s-mean)*factor;
      foam[k]=min(1,foam[k]+froth*s*s);
    }
    ttl=7.5;
  }
  function step(){
    for(let k=0;k<total;k++){
      qx[k]=cx[k]?(qx[k]+cx[k]*(eta[k]-eta[k+1]))*dragQ[k]:0;
      qz[k]=cz[k]?(qz[k]+cz[k]*(eta[k]-eta[k+n]))*dragQ[k]:0;
    }
    for(let k=0;k<total;k++){
      const flux=(k%n?qx[k-1]:0)-qx[k]+(k>=n?qz[k-n]:0)-qz[k];
      eta[k]=(eta[k]+ratio*flux)*drag[k];
      foam[k]*=.957;
    }
  }
  const byte=x=>min(255,max(0,round(x*127)+128));
  function pack(){
    for(let k=0;k<total;k++){
      const h=eta[k],a=k*4;
      const x1=cx[k]?eta[k+1]:h, x0=k%n&&cx[k-1]?eta[k-1]:h;
      const z1=cz[k]?eta[k+n]:h, z0=k>=n&&cz[k-n]?eta[k-n]:h;
      packed[a]=byte(6*h);
      packed[a+1]=byte((x1-x0)/DX);
      packed[a+2]=byte((z1-z0)/DX);
      packed[a+3]=round(foam[k]*255);
    }
    revision++;
  }
  function tick(dt,forcing){
    const elapsed=max(0,min(.166,dt)),pending=residual;
    const count=floor((pending+elapsed+1e-10)/STEP);
    residual=max(0,pending+elapsed-count*STEP);
    let dirty=false;
    for(let j=0;j<count;j++){
      // Evaluate the swept trajectory at the actual simulation times,
      // including the fraction carried over from the last display frame.
      if(forcing)forcing(min(1,((j+1)*STEP-pending)/elapsed),STEP,impulse);
      if(ttl>0){
        step();dirty=true;ttl-=STEP;
        if(ttl<=0){clear();return}
      }
    }
    if(dirty)pack();
  }
  function sample(x,z,out){
    if(ttl<=0)return out;
    const u=(x-driftX)/DX-ox,v=(z-driftZ)/DX-oz,i=floor(u),j=floor(v);
    if(i<0||i>=n-1||j<0||j>=n-1)return out;
    for(let a=0;a<2;a++)for(let b=0;b<2;b++){
      const k=((j+b)*n+i+a)*4;
      const w=(1-abs(i+a-u))*(1-abs(j+b-v))/127;
      out.y+=w*(packed[k]-128)/6;
      out.dx+=w*(packed[k+1]-128)*.5;out.dz+=w*(packed[k+2]-128)*.5;
    }
    return out;
  }
  return {focus,drift,impulse,tick,sample,clear,packed,
    get x(){return (ox-.5)*DX+driftX},get z(){return (oz-.5)*DX+driftZ},get revision(){return revision},
    get active(){return ttl>0},eta,qx,qz,foam};
}

