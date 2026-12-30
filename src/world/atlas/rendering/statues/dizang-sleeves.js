import {cast,cloth} from './gold-fabric.js';
import {cos,sin,PI,profile,smooth as G,S,L} from './gold-craft.js';
import {tint} from './mesh.js';

const silk=0xf2bc60;
// The monk's elbows hang low. The hem then falls vertically from the
// forearm, longer at the staff than beneath the jewel (H052, H055).
const section=profile([
  [20,10.14,1.49,2.64,2.9],[26,11.32,2.79,3.9,3.14],[34,12.27,3.13,4.72,3.06],
  [45,13.56,3.93,6.25,2.67],[53,14.02,4.44,7.13,2.58],[57.1,14.12,4.29,6.91,2.21],
  [61,13.61,4.14,6.18,.99],[67,13.57,3.52,5.94,.38],[72,12.96,3.54,5.61,-.01],
  [75.1,11.93,3.33,5.27,-.12],[77.64,9.43,3.65,4.48,-.04],
  [79.34,6.81,2.91,3.24,-.13],[80.44,4.5,1.74,2.41,-.19],
  [81,3.09,1,1.77,-.13]
]);
function arm(s,a,y,extra=0){
  const [,cx,w,d,cz]=section(y);
  const side=cos(a);
  const taper=(1-S(y,74,81))*S(y,20,39);
  const pleats=.24*cos(7*a+.067*y)+.14*sin(13*a+.09*y)+.25*sin(4*a+.32*y);
  const hinge=.2*cos(.79*y+1.42*side)*G(y,56,7);
  const f=taper*(pleats+hinge)+extra;
  return [s*(cx+(w+f)*sin(a)),y,cz+(d+f)*side];
}
function shoulder(k,s,detail){
  cast(k,detail?44:16,detail?51:17,(a,v)=>{
    const y=L(20.5+1.17*cos(a),80.65,v);
    return arm(s,a,y);
  },(a,t)=>tint(silk,.85+.06*cos(7*a+3*t)-.17*G(t,.71,.03)),s<0);
  // Thick shoulder cape with an S turn over the upper arm. The inner
  // edge sinks into the back of the mantle, even below the armpit.
  function flap(u,v){
    const a=L(-1.16,3.93,u);
    const low=65.24+2.21*G(u,.264,.052)-.87*G(u,.374,.118)+
      1.28*G(u,.52,.074)-.63*G(u,.643,.11)+.26*s*sin(17*u);
    const y=L(low,80.65-.13*sin(PI*u),v);
    const flute=.44*cos(29*u-.68*s+.58*v)+.15*sin(48*u+v);
    const turn=.78*G(u,.29,.029)+.62*G(u,.54,.035);
    const under=S(v,.64,1);
    const pad=(.763+.49*G(v,0,.19)+flute+turn)*(1-under)-.63*under;
    const p=arm(s,a,y,pad);
    p[0]-=s*.67*(1-S(u,0,.07));
    p[1]+=.17*sin(24*u)*sin(PI*v);
    return p;
  }
  cloth(k,detail?47:15,detail?19:7,flap,([x,y,z],u,v)=>[x*.931,y-.09-.39*v,z*.763],
    (u,v)=>tint(0xf4c366,1-.12*G(u,.267,.025)+.12*G(v,0,.047)-.21*G(v,.08,.032)),s<0,.117);
}
function hanging(k,s,detail){
  const left=s>0;
  const inner=left?7.39:10.46,fore=left?14.1:10.94;
  const high=left?59.21:61.81;
  // A rounded forearm rolls over into the hanging panel. Parameter zero
  // is inside the trunk at the elbow, one is the mouth of the sleeve.
  const path=left?[
    [0,14.9,54.21,4.32,4.31,4.11],[.26,13.65,54.98,8.38,3.97,3.89],
    [.48,12.18,55.31,10.78,3.41,3.16],[.76,9.86,55.47,12.32,3.07,2.94],
    [.92,8.37,55.55,12.68,3.03,3.1],[1,7.5,55.6,12.91,2.74,2.81]]:
    [[0,14.37,55.1,2.88,4.44,4.01],[.26,14.09,55.62,6.47,4.16,4.41],
    [.57,13.41,56.86,8.78,3.57,3.75],[.85,12.02,57.57,10.12,3.06,3.48],
    [1,11.15,57.84,10.48,2.79,2.99]];
  const bend=profile(path);
  cast(k,detail?36:13,detail?28:11,(a,v)=>{
    const [,x,y,z,w,h]=bend(v),beta=L(1.14,left?.123:.67,v);
    const f=(.107*cos(23*v+.91*cos(a))+.079*sin(5*a+v*7.6)+.17*G(v,.946,.056))*S(v,0,.31);
    const narrow=S(1-v,0,.32);
    const dx=(w+f-(left?.51+narrow*.65:.31+narrow*.52))*sin(a);
    return [s*(x+sin(beta)*dx-.39*narrow),y+(h+f-.41-narrow*.38)*cos(a),z+cos(beta)*dx-.59*narrow];
  },(a,v)=>tint(silk,.931+.043*cos(23*v+.91*cos(a))-.32*S(v,.955,1)),s>0);
  // Cuff lip and shadow turn back under the wrist. Limit the thickness
  // at the inner rolled edge instead of cutting a flat vertical plate.
  cast(k,detail?44:16,detail?14:6,(a,v)=>{
    const x=left?7.63:11.22,y=left?55.59:57.91,z=left?12.87:10.44;
    const r=2.61+.437*cos(v*2*PI);
    const beta=left?.153:.64,end=.189+.42*sin(v*2*PI)+.13*cos(a);
    return [s*(x+sin(beta)*sin(a)*r-end*cos(beta)),y+cos(a)*r,z+cos(beta)*sin(a)*r+end*sin(beta)];
  },(a,v)=>tint(0xffd477,.82+.21*cos(v*2*PI)),s<0,null);
  const drape=(u,v)=>{
    const lower=left?13.95:10.16;
    const roll=.73*cos(PI*u)-.7*sin(1.41*PI*u)+2.39*u**5;
    const t=S(v,.661,.92);
    const edge=left?L(9.51,inner,v):L(9.17,inner,v);
    const outer=left?L(14.33,18.18,v):L(13.41,18.28,v);
    const width=L(edge,outer,u);
    const x=width+.47*sin(2.14*PI*v+.07)+.36*sin(PI*v)+1.41*G(v,.653,.105)*(1-u)**3;
    const y=L(lower+roll+2.18*(1-u)**5,high-(left?1.39:3.114)*u**1.67,v)+.181*sin(5*PI*u+.43*s)*t+.673*G(v,.973,.028);
    const furrow=.39*cos(17*u+1.63*v)+.21*sin(31*u+.52-1.75*v);
    const slack=(.61*sin(9*v+1.21*u)+.36*cos(21*v-.96*u))*(1-.6*t);
    const border=.71*G(u,.039,.063)-.47*G(u,.136,.041)+.23*G(u,.21,.06);
    const z=L(left?8.77:8.39,fore,v)+furrow+slack+border
      +t*(left?2.78:2.56)+.82*t*G(u,.7,.21)-u**2*(1.42+.96*v)-u**4*(2.24+3.17*v)
      -(left?5.34:4.146)*G(v,1,.033)-.68*t*u;
    return [s*x,y,z];
  };
  cloth(k,detail?34:12,detail?65:21,drape,([x,y,z],u,v)=>{
    const rim=(1-u)**9;
    return [x*(.804+.161*rim),y+.39-v*.67-1.47*G(v,1,.051),z*(.45+.343*rim)-.73];
  },(u,v)=>tint(silk,.921+.094*cos(17*u+1.63*v)+.169*G(u,0,.069)-.185*G(u,.123,.041)+.08*G(v,0,.025)),s<0,.194);
}
export function sleeves(k,detail){
  for(const s of [-1,1])k.part('地藏 · 袈裟'+(s<0?'右袖':'左袖'),()=>{
    shoulder(k,s,detail);
    hanging(k,s,detail);
  });
}
