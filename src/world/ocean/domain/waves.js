import {angularFrequency,groupSpeed,hydrostaticPressure,RHO} from '../../water/domain/mechanics.js';
import {bearing,TAU,clamp} from './geography.js';
export const heights=[0,.06,.3,.9,1.9,3.1,5,7.5,11.5,16];
export const seaPressure=depth=>hydrostaticPressure(depth)*1025/RHO;
const harmonics=[[12.4206,1.1,0],[12,.46,.8],[23.934,.25,0],[25.819,.18,.5]];
export const tideAt=h=>harmonics.reduce((v,[p,a,offset])=>v+a*Math.cos(TAU*h/p+offset),0);
export function waveEngine(geo){
  const bands=[74,46,26,13,7,3.1,1.4,.68].map((length,i)=>{
    const k=TAU/length,a=bearing(.78+Math.sin(i*11)*(.25+i*.1));
    return {k,x:-k*Math.sin(a),z:-k*Math.cos(a),phase:i*2.4,omega:angularFrequency(k,200),
      speed:groupSpeed(k,200),weight:[.62,.49,.38,.27,.19,.11,.07,.04][i],amp:0};
  });
  const norm=Math.sqrt(8*bands.reduce((v,b)=>v+b.weight*b.weight,0));
  const state={grade:3,offset:0,tide:0,bands,mean:geo.seaLevel,current:0};
  function step(dt,sky){
    const h=(sky.day-1)*24+sky.hour+state.offset+(sky.time||0)/120;
    state.tide=tideAt(h);state.mean=geo.seaLevel+state.tide;
    state.current=(tideAt(h+.05)-tideAt(h-.05))*4;
    const wind=Math.atan2(sky.vz,sky.vx);
    let energy=0;
    for(const b of bands){
      b.phase=(b.phase-b.omega*dt)%TAU;
      b.amp=b.weight*(1+.22*Math.cos(Math.atan2(b.z,b.x)-wind));
      energy+=b.amp*b.amp;
    }
    const scale=heights[state.grade]/(Math.sqrt(8*energy)||norm);
    for(const b of bands)b.amp*=scale;
  }
  function sample(x,z,bed=geo.bed(x,z)){
    const depth=Math.max(0,state.mean-bed);
    let y=0,dx=0,dz=0,v=0;
    for(const b of bands){
      const p=b.x*x+b.z*z+b.phase,c=b.amp*Math.cos(p);
      y+=b.amp*Math.sin(p);dx+=b.x*c;dz+=b.z*c;v-=b.omega*c;
    }
    const gain=Math.min(1+.28*Math.exp(-depth*.18),.39*depth/Math.max(.01,heights[state.grade]*.55));
    return {y:state.mean+gain*y,dx:dx*gain,dz:dz*gain,vy:v*gain,depth};
  }
  return {state,sample,step};
}
