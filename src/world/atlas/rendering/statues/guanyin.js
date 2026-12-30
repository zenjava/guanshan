import {cast as shell} from './gold-fabric.js';
import {tint} from './mesh.js';
import {cos,sin,PI,TAU,S,L,mix,sides,profile} from './gold-craft.js';
import {putuoPortrait} from './guanyin-portrait.js';
import {cast,alloy as c} from './guanyin-tools.js';
import {coronet} from './guanyin-crown.js';
import {drapery} from './guanyin-fabric.js';
import {mudra} from './guanyin-mudra.js';

// Zhoushan, Putuo Shan: the Nanhai Guanyin above Longwan. The upright
// palm is on the figure's right. The other arm crosses the torso to cradle
// the wheel. The independent trailing cuffs fold under gravity at the elbow.
function sleeve(k,s,close){
  const {line,trim}=cast(k,close);
  const up=s===-1;
  const el=[14.05*s,up?43.33:44.7,up?8.92:7.19];
  const wrist=up?[-12.66,55.11,18.58]:[7.02,46.42,18.82];
  const curve=profile([
    // Y, lateral axis, depth axis, half width, half depth
    [24.41,12.98,4.37,.49,.81],[30,13.51,5.87,2.99,5.78],
    [36,13.76,6.12,4.54,6.49],[46,13.97,6.38,4.81,7.36],
    [53,13.47,6.6,4.51,6.82],[62,11.06,6.59,4.41,5.68],
    // Return the shoulder under the mantle. H004/H008 show a single
    // flowing surface here, with the arm emerging only near the elbow.
    [67,9.56,6.49,3.96,4.55],[70.55,8.48,6.58,3.22,3.81],
    [72.73,6.41,6.78,2.02,2.48],[74.03,5.53,6.97,.11,.09]]);
  const back=(u,v)=>{
    const a=TAU*u,y=L(24.41,74.03,v);
    const [,x,z,w,d]=curve(y);
    const fold=(.54*cos(6*a+5*v)+.22*sin(11*a-6*v)+.19*cos(9*a+12*v))*sin(v*PI);
    return [s*x+(w+fold)*sin(a),y,z+(d+fold)*cos(a)];
  };
  shell(k,close?31:12,close?33:10,(a,v)=>back(a/TAU,v),(a,v)=>tint(c.mantle,.836+.167*cos(6*a+5*v)));
  // Part of the forearm remains visible through the dark inner cuff.
  // Continue the forearm into the metacarpals. Cutting the tube off at
  // the wrist left its open cross-section visible inside the turned cuff.
  const inset=up?[-12.69,57.32,18.88]:[4.39,46.31,19.26];
  const turn=up?[-12.79,52.51,18.02]:[9.15,46.32,17.99];
  line([el,mix(el,wrist,.38),mix(el,wrist,.65),turn,wrist,inset],
    up?[3.07,2.86,2.32,2.01,1.91,1.55,.85]:
      [3.07,2.92,2.52,2.06,1.743,1.62,.803],c.skin,close?24:9,close?20:8);
  if(!up)k.oval(7.256,46.454,18.729,1.596,1.604,1.808,c.skin,[.056,.31,-.071],close?21:8);
  const cuff=(u,v)=>{
    const a=TAU*u;
    const top=cos(a),bias=sin(a);
    const a0=mix(el,wrist,.14+.76*v);
    const w=3.79+1.12*sin(v*PI)-.23*v+.27*cos(13*v+.43*sin(a));
    const level=top*w;
    const sag=(up?9.31:10.86)*(1-top)*(.77+.227*sin(PI*v)+.115*sin(2*a+v));
    const ridge=.24*cos(19.2*v+1.22*top)+.17*cos(38*v-.23*top);
    const spread=w+.37*cos(9*a+.54*v)+ridge;
    if(up)return [a0[0]+bias*spread-.146*sag,a0[1]+level*.58-sag,
      a0[2]-level*.74-.54*sag+ridge];
    return [a0[0]+bias*spread*.815+.31*sag+ridge,a0[1]+level-sag,
      a0[2]+bias*spread*.64-.413*sag+ridge];
  };
  k.sheet(close?35:12,close?30:8,cuff,
    (u,v)=>tint(c.facing,.81+.165*cos(19.2*v+1.22*cos(u*TAU))+.065*cos(38*v-.23*cos(u*TAU))),true);
  const hem=(u,v)=>{
    const edge=cuff(u,1);
    const [x,y,z]=mix(edge,mix(el,wrist,.672),v);
    return [x,y,z+(up?.96:1.36)*sin(v*PI)];
  };
  k.sheet(close?35:12,close?6:1,hem,(u,v)=>tint(c.die,1.28-.81*v+.15*sin(TAU*4*u)),true);
  k.sheet(close?35:12,2,(u,v)=>mix(cuff(u,0),el,v),c.mantle);
  trim(u=>cuff(u,1),.243,c.relief,34);
  if(close)for(const v of [.231,.581,.889,.947])trim(u=>cuff(u,v),v>.8?.127:.176,c.relief,34);
  // The lower edge of each sleeve trails to the ankle in the side view.
  const train=(u,v)=>{
    const a=TAU*u;
    const sway=sin(a);
    const end=5.81+2.65*cos(3*a+.731*s)+4*(1+cos(a));
    const y=L(end,40.1,v);
    const r=(2.62+.66*sway+.31*sin(7*a-.18*y))*S(v,-.05,.468);
    return [s*(13.2+1.96*sin(v*PI+.7))+(r+.471)*sway,y,
      L(-5.7,6.89,v)+(r*2.02+.55)*cos(a)+.79*sin(3*a+v)];
  };
  shell(k,close?21:9,close?17:5,(a,v)=>train(a/TAU,v),(a,v)=>tint(c.mantle,.821+.14*cos(5*a+v)));
  if(close){
    trim(u=>train(u,0),.194,c.facing,22);
    trim(v=>train(s<0?.881:.119,v),.145,c.relief,17);
  }
}

// H007 and H008: two offset rows of rounded, outward-turning lobes.
// The upper edge of each lobe curls down and shows its underside.
export function lotus(k,detail){
  const {trim}=cast(k,detail);
  k.revolve([[-.25,17.97],[.49,17.97],[.74,17.8],[1.17,17.52],[1.43,17.1],
    [1.54,16.36],[2.11,16.12],[2.58,15.07],[3.39,14.75],[5.98,15.63],
    [8.34,16.35],[10.714,15.61],[11.76,14.78],[12,14.16],[12,.001]],(u,v)=>v<.24?0x968578:c.ground,detail?64:24);
  if(detail)for(const [y,r] of [[1.54,16.52],[2.58,15.22],[3.29,14.94],[11.73,14.77]]){
    k.ring(0,y,0,r,.15,c.relief,[PI/2,0,0],68,6);
  }
  for(const row of [0,1]){
    const count=18;
    for(let j=0;j<count;j++){
      const phi=TAU*(j+.5*row)/count;
      const petal=(u,v)=>{
        const w=sin((u-.5)*PI),arch=sin(PI*u);
        const theta=phi+PI/count*(1.017+.038*sin(PI*v))*w;
        const curve=sin(PI*.5*v),turn=S(v,.68,1);
        const crest=1.44*arch+.409*arch*arch;
        const r=15.54-.367*row+(2.81-.807*row)*curve
          +(.976+.227*row)*sin(PI*v)*arch+.895*turn*(.12+arch)-.71*(1-arch)*v;
        const h=1.622+row*2.483+curve*(5.474+.306*row+crest)-.974*turn*turn;
        return [r*sin(theta),h,r*cos(theta)];
      };
      k.sheet(detail?10:4,detail?10:4,petal,(u,v)=>tint(c.facing,.599+.25*v+.181*sin(PI*u)));
      if(detail){
        trim(u=>petal(u,1),.119,c.edge,14,5);
        trim(u=>petal(u,.822),.081,c.relief,12,4);
        trim(v=>petal(.031,v),.092,c.relief,9,4);
      }
    }
  }
}

export function sculpt(body,base,p,detail=false){
  drapery(body,detail);
  for(const s of sides)sleeve(body,s,detail);
  mudra(body,detail);
  const head=body.part('观音 · 头面',()=>putuoPortrait(body,detail));
  body.part('化佛冠与披巾',()=>coronet(body,head,detail));
  if(!p.reference)lotus(base,detail);
  return head.centerY;
}
