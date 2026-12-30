// SI units. The sword is a fictitious vectored-thrust vehicle. Inputs request
// ground speed and altitude. Only force integration changes velocity in flight.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const {hypot,exp}=Math;
export const flightSpec=Object.freeze({
 mass:78,gravity:9.81,airDensity:1.17,cruise:11.2,boost:800/3.6,
 bodyCdA:.55,verticalCdA:.32,normalThrust:575,boostThrust:2540,
 horizontalBrake:822,verticalLift:1810,landingBrake:1100
});
export function propulsion(o={}){
 const cfg={...flightSpec,...o};
 const {gravity:g,mass:m,airDensity:rho,bodyCdA,verticalCdA}=cfg;
 const force={x:0,y:m*g,z:0};
 const result={x:0,y:0,z:0,gLoad:1,airspeed:0,boost:0,thrust:0,drag:0};
 const reset=()=>{
  force.x=force.z=0;force.y=m*g;
  Object.assign(result,{x:0,y:0,z:0,gLoad:1,airspeed:0,boost:0,thrust:0,drag:0});
 };
 function step(dt,v,cmd){
  const {vx,vz,climb,boost=false,landing=false,wx=0,wz=0,altitude=0}=cmd;
  const dx=vx-v.x,dz=vz-v.z,slipX=v.x-wx,slipZ=v.z-wz;
  const speed=hypot(slipX,slipZ,v.y);
  const halfRho=.5*rho*exp(-altitude/8500);
  // At high speed, the fictional sword's slipstream shields the rider.
  // Compensate a still-air trim force. Actual drag uses local relative wind.
  const groundSpeed=hypot(v.x,v.z);
  const fairing=clamp((groundSpeed-11)/51,0,1);
  const aero=bodyCdA-(bodyCdA-.105)*fairing*fairing*(3-2*fairing);
  const drag=halfRho*aero*speed,vertical=halfRho*verticalCdA*speed;
  const moving=hypot(vx,vz)>.09;
  const braking=v.x*dx+v.z*dz<-.12;
  const spool=clamp(groundSpeed/38,0,1);
  const brake=cfg.horizontalBrake+m*22*clamp((groundSpeed-9)/62,0,1);
  const cap=landing?cfg.landingBrake:braking?brake:boost?cfg.boostThrust*(.36+.64*spool):cfg.normalThrust;
  const gain=(landing?5.9:!moving?4.1:2.85)*m;
  const limit=Math.min(1,cap/Math.max(gain*hypot(dx,dz),.0001));
  const trim=halfRho*aero*groundSpeed;
  const tx=gain*dx*limit+(moving?trim*v.x:-drag*wx);
  const tz=gain*dz*limit+(moving?trim*v.z:-drag*wz);
  const factor=Math.min(1,6300/Math.max(hypot(tx,tz),.0001));
  // Brake with opposing thrust until the old velocity is gone, then use
  // the requested gear. A short actuator lag avoids bouncing through zero.
  const stopping=cmd.manualLift&&(!climb||climb*v.y<0||Math.abs(climb)<Math.abs(v.y)-.5);
  const control=stopping?14:cmd.rapid?8:5.7;
  const ty=clamp(m*(g+control*(climb-v.y))+vertical*climb,
    stopping?-33600:cmd.rapid?-6500:0,stopping?35100:cmd.rapid?8250:cfg.verticalLift);
  const blend=1-exp(-dt/(landing?.063:boost?.114:.095));
  force.x+=(tx*factor-force.x)*blend;
  force.z+=(tz*factor-force.z)*blend;
  force.y+=(ty-force.y)*(1-exp(-dt/(stopping?.019:.073)));
  result.x=(force.x-drag*slipX)/m;
  result.y=(force.y-vertical*v.y)/m-g;
  result.z=(force.z-drag*slipZ)/m;
  result.airspeed=speed;
  result.drag=hypot(slipX*drag,slipZ*drag,v.y*vertical);
  result.thrust=hypot(force.x,force.y,force.z);
  result.gLoad=result.thrust/(m*g);
  result.boost+=((cmd.rapid||boost&&moving?1:0)-result.boost)*(1-exp(-dt*4.2));
  v.x+=result.x*dt;v.y+=result.y*dt;v.z+=result.z*dt;
  const actual=hypot(v.x,v.y,v.z);
  if(actual>cfg.boost){
    const governor=cfg.boost/actual;
    v.x*=governor;v.y*=governor;v.z*=governor;
  }
  return result;
 }
 return {step,reset,result};
}
