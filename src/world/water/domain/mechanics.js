// Metres, seconds, cubic metres per second. These are model parameters,
// not measured discharge or roughness values for Guanshan.
export const BASE_Q=3.65;
export const G = 9.81, RHO = 998, SIGMA_OVER_RHO = .072 / RHO, TAU = 2 * Math.PI;
// The rendering and drift models use speed / reference speed as the
// control variable for the wide-channel approximation, U ~ Q^(2/5).
export const dischargeAt=speed=>BASE_Q*Math.max(0,speed)**2.5;
export const hydrostaticPressure=depth=>RHO*G*Math.max(0,depth);
const {cos, sin, sqrt, hypot, tanh, exp, abs, min, max} = Math;

export function angularFrequency(k, depth) {
  return sqrt((G + SIGMA_OVER_RHO * k*k) * k * tanh(k * max(0,depth)));
}
// Group speed d(omega)/dk transports a finite ripple packet, while the
// crests inside it propagate at omega/k. The two need not have equal speeds.
export function groupSpeed(k,depth) {
  if(depth<=0)return 0;
  if(k===0)return sqrt(G*depth);
  const f=tanh(k*depth),tension=SIGMA_OVER_RHO*k*k;
  return ((G+3*tension)*f+(G+tension)*k*depth*(1-f*f))/(2*angularFrequency(k,depth));
}
export function flightTime(drop, down=0, gravity=G) {
  if(drop<=0)return 0;
  const v=sqrt(down*down+2*gravity*drop);
  return down<0 ? (v-down)/gravity : 2*drop/(v+down);
}

// A trapezoidal open-channel section. The width in the mesh is measured
// along world Z. Project it onto the local normal before solving Q=A*U.
// Solve the SI Manning equation for normal depth by bracketed bisection.
export function section(width, slope, roughness, discharge, bedRatio=.56) {
  const bottom = width*bedRatio, meanWidth = .5*(width+bottom);
  let low = 0, high = 4;
  for (let n=0;n<22;n++) {
    const h=(low+high)*.5, area=meanWidth*h;
    const radius=area/(bottom+2*hypot((width-bottom)*.5,h));
    const flux = area*radius**(2/3)*sqrt(slope)/roughness;
    if (flux<discharge) low=h;
    else high=h;
  }
  const depth=(low+high)*.5, area=meanWidth*depth;
  const speed=discharge/area;
  return {width,depth,area,speed,froude:speed/sqrt(G*area/width)};
}

// Fixed wavevectors give a continuous phase even when the wind veers or stops.
// A short, irregular set of lattice harmonics per band fits a periodic GPU tile.
// Normalise the directional weights by variance, not by the number of waves.
export const BANDS = [
  {span:39.7, minLength:1.55, maxLength:14.2, rms:.0043, cap:.046},
  {span:6.31, minLength:.138, maxLength:1.64, rms:.0021, cap:.010},
];
export const MODES = 36;
export function waveBand(band, seed=1) {
  const {span,minLength,maxLength,rms,cap}=band;
  const terms = new Float32Array(MODES*4);
  const modes = [], unique = new Set();
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let j=0;j<MODES;j++){
    const r=span/maxLength*(maxLength/minLength)**((j+random())/MODES);
    let x,z,a=j*2.39996323+.44*random();
    do {
      x=Math.round(cos(a)*r);z=Math.round(sin(a)*r);a+=.721;
    } while(unique.has(x+','+z));
    unique.add(x+','+z);
    const k=hypot(x,z)*TAU/span;
    terms[j*4]=x*TAU/span;
    terms[j*4+1]=z*TAU/span;
    modes.push({k,omega:angularFrequency(k,18),dirX:terms[j*4]/k,dirZ:terms[j*4+1]/k,
      random: .52+random()*.91,phase:random()*TAU,amp:0,weight:0});
  }
  let first=true;
  function advance(dt,vx,vz) {
    const speed=hypot(vx,vz);
    // Fetch-limited lake, with longer waves building and dissipating more slowly.
    const peak=min(maxLength,max(minLength,.255*speed*speed));
    const energy=min(cap,rms*speed**(span>10?1.12:.74));
    let variance=0;
    for(const m of modes){
      const d=(vx*m.dirX+vz*m.dirZ)/max(.001,speed);
      const ratio=TAU/(peak*m.k);
      m.weight=m.random*(.064+max(d,0)**2.4)*ratio**.74*exp(-.43*ratio**1.74);
      variance+=m.weight*m.weight;
    }
    const normalization=energy*sqrt(2/max(1e-12,variance));
    for(let j=0;j<MODES;j++){
      const m=modes[j];
      const approach=first?1:1-exp(-dt*min(3.1,.43*sqrt(m.k)));
      m.amp+=(m.weight*normalization-m.amp)*approach;
      m.phase=(m.phase-dt*m.omega)%TAU;
      terms[4*j+2]=m.amp;
      terms[4*j+3]=m.phase;
    }
    first=false;
  }
  function sample(x,z,out) {
    for(let i=0;i<terms.length;i+=4){
      const phase=terms[i]*x+terms[i+1]*z+terms[i+3];
      const slope=terms[i+2]*cos(phase);
      out.y+=terms[i+2]*sin(phase);
      out.dx+=slope*terms[i];
      out.dz+=slope*terms[i+1];
    }
    return out;
  }
  return {advance,terms,sample,span};
}

