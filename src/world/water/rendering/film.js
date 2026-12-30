import {G} from '../domain/mechanics.js';

// Viscous runoff on the one-metre weather grid. Heights in metres, film
// storage and flux in mm (one mm per cell = one litre). Values are taken
// from the same old time level, then each interface transfer is applied once.
const NU=1.005e-6; // m^2/s, fresh water near room temperature
const {min,max,round,sqrt,abs}=Math;
export function thinFilm(n,open=true){
  const count=n*n,delta=new Float64Array(count);
  const motion=new Uint8Array(4*count);
  const flux=new Float64Array(4);
  const directions=[-1,1,-n,n];
  const ledger={inGrid:0,outGrid:0,edge:0,eaves:0};
  const encode=u=>max(1,min(255,128+round(127*u/(.045+abs(u)))));
  function step(water,bed,retained,roof,dt){
    delta.fill(0);
    let edge=0,eaves=0,before=0,after=0;
    for(let i=0;i<count;i++){
      const k=4*i;
      motion[k]=motion[k+1]=128;
      motion[k+2]=0;motion[k+3]=255;
      const volume=water[i];
      before+=volume;
      const free=volume-retained[i];
      if(free<=0||!dt)continue;
      const h=.001*free;
      const mobility=G*h*h/(3*NU);
      const head=bed[i]+volume*.001;
      let total=0;
      for(let j=0;j<4;j++){
        const to=i+directions[j];
        const outside=to<0||to>=count||j===0&&i%n===0||j===1&&i%n===n-1;
        const drop=outside?(open?h:0):head-(bed[to]+water[to]*.001);
        if(drop<=0){flux[j]=0;continue}
        // Resolve the downslope component of gravity even on a pitched roof.
        const speed=mobility*drop/sqrt(1+drop*drop);
        // Four-sided positivity and equalisation limit for large weather ticks.
        flux[j]=min(speed*dt*free,drop*250);
        total+=flux[j];
      }
      if(!total)continue;
      const scale=min(1,free/total);
      for(let j=0;j<4;j++){
        if(!flux[j])continue;
        const to=i+directions[j],amount=flux[j]*scale;
        delta[i]-=amount;
        if(to<0||to>=count||j===0&&i%n===0||j===1&&i%n===n-1)edge+=amount;
        else {
          delta[to]+=amount;
          if(roof[i]&&!roof[to])eaves+=amount;
        }
      }
      const perSecond=scale/(dt*free);
      motion[k]=encode((flux[1]-flux[0])*perSecond);
      motion[k+1]=encode((flux[3]-flux[2])*perSecond);
      motion[k+2]=round(min(1,total*scale/free)*255);
    }
    for(let i=0;i<count;i++){
      water[i]=max(0,water[i]+delta[i]);
      after+=water[i];
    }
    ledger.inGrid=before;ledger.outGrid=after;ledger.edge=edge;ledger.eaves=eaves;
    return ledger;
  }
  return {step,motion};
}
