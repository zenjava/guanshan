import {angularFrequency,groupSpeed} from '../domain/mechanics.js';

// GLSL constants for a wave packet of 75 rad per spatial cell. Precompute
// the two propagation rates once, not per pixel. The first .337 cell is
// the usable radius before it encounters the next seeded drop.
function speeds(cellsPerMetre,depth){
  const k=75*cellsPerMetre,group=groupSpeed(k,depth),phase=angularFrequency(k,depth)/k;
  return 'vec2('+(group*cellsPerMetre/.337).toFixed(6)+','+(.337*phase/group).toFixed(6)+')';
}
// Surface slope from a population of short-lived rain impacts. Each cell
// has its own emission time and centre. Limit the support of a drop to its
// cell, avoid discontinuities when a drop is replaced and band-limit rings.
export const wetOptics=`
  vec3 dropSeed(vec2 p){
    vec3 r=fract(p.xyx*vec3(.1031,.11369,.13787));
    r+=dot(r,r.yxz+19.19);
    return fract((r.xxy+r.yzz)*r.zyx);
  }
  vec2 dropWave(vec2 p,float t,float amount,vec2 rate){
    vec2 id=floor(p);
    vec3 rnd=dropSeed(id);
    float life=t*rate.x+3.*rnd.z;
    vec3 shift=dropSeed(id+floor(life)*vec2(.717,.311));
    vec2 d=fract(p)-.5-(shift.xy-.5)*.33;
    float age=fract(life);
    float r=length(d);
    float front=r-age*.337;
    float wave=sin(75.*(r-age*rate.y))*exp(-193.*front*front);
    float weight=step(shift.z,amount)*smoothstep(.001,.08,age)
      *(1.-smoothstep(.0,.96,age))*(1.-smoothstep(.266,.33,r));
    return d*(wave*weight/max(.01,r));
  }
  vec2 rainfall(vec2 p,float seconds,float rain){
    float fringe=max(length(dFdx(p)),length(dFdy(p)));
    if(rain<.001||fringe>.066)return vec2(0.);
    #ifdef SHALLOW_FILM
    vec2 first=${speeds(1.76,.0013)},second=${speeds(2.93,.0013)};
    #else
    vec2 first=${speeds(1.76,.18)},second=${speeds(2.93,.18)};
    #endif
    vec2 ring=dropWave(p*1.76,seconds,rain,first);
    ring+=dropWave((p.yx+vec2(29.,8.))*2.93,seconds+.58,rain,second).yx;
    return ring*(.16*(1.-smoothstep(.01,.066,fringe)));
  }
  float fresnelWater(float c){
    float a=1.-clamp(c,0.,1.);
    return .02037+.97963*a*a*a*a*a;
  }
`;

