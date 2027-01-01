const {sin,cos,PI,sqrt,min,max,floor,round}=Math;
const tau=PI*2,rad=PI/180;
const ramp=(a,b,t)=>min(1,max(0,(t-a)/(b-a)));
export function waveSeed(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
export function waveModes(n,L,id,D,rng){
  const energy=new Map();
  const distribute=(f,power,dir,second,a,b)=>{
    const opts=[];let total=0;
    for(let j=0;j<52;j++){
     const ang=(j+rng())*tau/52;
     // Direction from true north. World +x is east and -z north.
     const density=max(0,.5+a*cos(ang-dir*rad)+b*cos(2*(ang-second*rad)));
     const k=(tau*f)**2/9.81;
     const ix=round(-sin(ang)*k*L/tau),iz=round(cos(ang)*k*L/tau);
     if(!(ix||iz)||!density||max(Math.abs(ix),Math.abs(iz))>=n/2)continue;
     opts.push([(iz+n)%n*n+(ix+n)%n,density]);total+=density;
    }
    if(!total)throw Error('unresolved frequency '+f);
    for(const [index,density] of opts)energy.set(index,(energy.get(index)||0)+power*density/total);
  };
  if(id<2){
   for(let [f,width,S,d,e,a,b] of D.bins){
    if(!S||id!==+(f>.2))continue;
    for(let j=0;j<4;j++)distribute(f+width*((j+.5)/4-.5),S*width/4,d,e,a,b)
   }
  }else{
   // Supplemental short wind waves outside the buoy bandwidth, using a f^-5 tail.
   const low=id===2?.495:1.3,high=id===2?1.3:2.62;
   for(let j=0;j<54;j++){
    const f=low*(high/low)**((j+.5)/54),df=f*Math.log(high/low)/54;
    const S=.0081*9.81**2/tau**4*f**-5*(.16+.84*ramp(2,13,D.speed));
    distribute(f,S*df,D.wind,D.wind,.58,.23)
   }
  }
  const modes=[];
  let power=0;
  for(const [j,val] of energy){
    let u=j%n,v=floor(j/n);if(u>=n/2)u-=n;if(v>=n/2)v-=n;
    const len=Math.hypot(u,v),k=len*tau/L;
    modes.push({j,omega:sqrt(9.81*k+7.2e-5*k**3),amp:sqrt(2*val),phase:rng()*tau,u:u/len,v:v/len});
    power+=val;
  }
  return {modes,variance:power};
 }
