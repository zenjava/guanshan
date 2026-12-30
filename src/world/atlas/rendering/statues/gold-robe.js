import {tint} from './mesh.js';
import {metal as g,jewel,profile,stroke,span,move,smooth,sides,PI,TAU,sin,cos,S,L,abs,max} from './gold-craft.js';

// A slightly shifted axis at the hip transfers weight to one foot. The
// hems and strings of beads are evaluated on this same draped surface.
const silhouette=profile([
  [1.65,11.58,8.32,-.5],[3.5,11.66,8.29,-.39],[8,10.92,7.72,-.23],
  [17,9.86,6.72,.15],[25,9.2,6.25,.32],[33,9.33,6.53,.64],
  [43,9.87,6.8,.81],[48,9.27,6.3,.57],[53.6,8.06,5.55,.28],
  [58,8.67,5.91,.12],[64,10.4,6.44,.05],[68,11.48,6.15,0],
  [71,11.54,5.28,0],[73.48,9.34,4.72,0],[75.63,4.27,3.87,0],
  [76.65,3.65,3.31,0],[81.74,3.57,3.39,0]
]);
function cloth(kind,detail){
  const broad=[0,.43,1.49,.55][kind];
  const weight=[1,-1,.32,-.63][kind];
  return (a,y,extra=0)=>{
    const [,w,d,x]=silhouette(y);
    const leg=1-S(y,46,57);
    const phase=a+.124*sin(.09*y+kind)+.06*weight*sin(a*4+.13*y);
    const motion=(1-S(y,1.6,22))*(.71*sin(3*a+.24)+.31*sin(8*a));
    const folds=.45*cos(12*phase)+.16*cos(20*phase-.7)+.147*sin(6*phase+.05*y);
    const gathered=.19*sin(12*phase+.54*y)*smooth(y,49,6);
    const drape=.33*sin(y*.85+4.6*cos(a)+.1*y*sin(2*a))*S(y,8,25);
    const back=1-S(y,67,78);
    const f=detail?leg*(folds+drape)+gathered-.16*back*cos(6*phase):.21*leg*sin(7*phase);
    const size=extra+f+back*broad;
    const step=.86*smooth(y,10,11)*sin(a+.24);
    return [weight*x+(size+w)*sin(a),y+motion,-.42*leg+(d+size)*cos(a)+step];
  };
}

function feet(k,detail){
  for(const s of sides){
    const cx=3.7*s,cz=s<0?5.25:5.87;
    k.oval(cx,1.18,cz,2.41,1.18,4.82,g.skin,.156*s,detail?16:6);
    if(!detail)continue;
    k.oval(cx,2.97,cz-.44,2,2.5,2.15,g.skin,0,12);
    for(let i=0;i<5;i++){
      const r=.604-.066*i,x=cx+s*(i*.86-1.12),z=cz+4.71-.101*i*i;
      k.oval(x,r+.102,z,r,r,r+.69,g.skin,s*.19,10);
      k.oval(x,1.71*r+.104,z+.52,r*.61,.13,r*.76,g.raised,[.39,.22*s,0],8);
    }
  }
}

function wrap(k,kind,s,skin){
  // The two overlapping panels start at the waist and sweep out to a
  // curved edge. Their shallow parallel welts catch grazing sunlight.
  const edge=t=>.86+.52*cos(PI*t*.89)-.16*t+s*(.24-.35*t);
  const patch=(u,t)=>{
    const a=edge(t)+u*(PI-edge(t)+.21);
    const y=L(2.8+6.61*(1-u)**4,52.24,t);
    const folds=.29*sin(7.5*u*PI+.18*y+.58*sin(9*u))+.21*cos(4.4*u*PI+.84*y);
    return skin(a*s,y,.46+.59*(1-u)*(1-t)+folds);
  };
  k.sheet(22,28,patch,(u,v)=>tint(kind===2?g.brass:g.robe,.929+.064*cos(58*u+.28*v*PI)),s<0);
  for(const u of [.005,.041])
    stroke(k,span(13,t=>patch(u,t)),u<.02?.293:.128,u<.02?g.raised:g.hem,6,24);
  stroke(k,span(14,u=>patch(u,0)),.245,g.sun,5,23);
}

function stole(k,kind,s,skin,detail){
  const monk=kind===2;
  if(monk&&s>0)return;
  const border=(u,v)=>{
    const a0=monk?1.29-2.14*v:-.12+.99*v+(s>0?.43:0);
    const a=a0+u*(monk?1.29:1.02);
    const start=monk?45:45+3*abs(u-.3);
    const y=L(start,73.06-3.72*u,v)+(monk?2*sin(PI*v):1.17*sin(PI*v)*sin(u*3-.61));
    const cut=(.87+.13*cos(20*u-.88*v)+.28*cos(8*u+3.65*v))*(.78+.23*sin(v*PI));
    return skin(s*a,y,cut+(s>0?.52:0));
  };
  k.sheet(detail?14:4,detail?18:5,border,monk?g.silk:s<0?g.robe:g.silk,s<0);
  if(!detail)return;
  for(const u of [0,.075,.94])
    stroke(k,span(12,v=>border(u,v)),u===0?.34:.128,u===0?g.sun:g.hem,6,18);
  if(monk){
    // Seamed rectangular patches of the monastic kashaya.
    for(let i=1;i<=6;i++){
      stroke(k,span(9,u=>border(u,i/7)),.104,g.brass,5,12);
      for(let j=0;j<3;j++)
        stroke(k,span(4,v=>border((j+(i%2?.38:.65))/3,(v+i-1)/7)),.082,g.raised,4,6);
    }
  }
}

function belt(k,kind,surface,detail){
  const y=a=>49.54+(kind===2?-1.44:1.21)*sin(a)+.86*cos(3*a);
  const belt=(u,v)=>{
    const a=(u-.5)*TAU;
    return surface(a,y(a)+3.57*v,1.55+.24*sin(v*PI)+.11*sin(v*PI*6));
  };
  k.sheet(detail?48:14,detail?9:1,belt,g.brass);
  if(!detail)return;
  for(const v of [0,.2,.83,1])stroke(k,span(24,u=>belt(u,v)),v===0||v===1?.199:.104,g.raised,5,42);
  const z=surface(0,51.4,2.18)[2];
  k.oval(.47,52.21,z,2.01,2.1,.54,g.raised,0,15);
  k.oval(.47,52.21,z+.54,.91,1.04,.21,jewel[kind],0,12);
  for(const side of sides){
    for(const shift of [0,1]){
      const points=span(21,t=>{
        const a=side*t*1.43;
        return surface(a,47.7+2*t+shift*1.82-7.5*sin(PI*t),1.412+.28*shift);
      });
      stroke(k,points,.101,g.raised,5,31);
      for(let i=1;i<points.length-1;i++){
        const r=i%4?.218:.308;
        k.oval(...points[i],r,r,r,i%4?g.sun:g.hem,0,6);
      }
    }
  }
}
function necklace(k,kind,skin){
  for(let row=0;row<2;row++){
    const monk=kind===2,drop=monk?15:row?11.48:6.31;
    if(row&&monk)break;
    const bead=(a)=>skin(a,74.39-drop*cos(1.13*a)+.45*row,1.53+row*.23);
    const pts=span(36,t=>bead((t-.5)*2.74));
    stroke(k,pts,.16,g.sun,5,46);
    for(let i=0;i<pts.length;i++){
      const r=monk?.64:row?(i%3?.28:.48):.41;
      k.oval(...pts[i],r,r,r,monk?g.brass:i%6?g.raised:g.pearl,0,7);
    }
    if(!monk){
      const point=pts[18],r=row?1.05:.76;
      k.oval(...move(point,0,-r,.15),r,r*1.42,.45,g.sun,0,12);
      k.oval(...move(point,0,-r,.55),r*.49,r*.81,.18,jewel[kind],0,9);
      if(row)for(let i=0;i<4;i++)
        k.oval(...move(point,0,-2.6-.66*i,.17),.26,.4,.29,g.hem,0,7);
    }
  }
}

function streamers(k,kind,s,detail){
  const edge=(u,v)=>{
    const w=2*u-1;
    const phase=kind*.876+s;
    const tail=S(v,0,.19);
    const x=L(8,12.42+3.71*sin(PI*v)+1.5*sin(phase+v*8.96),tail)+w*(.51+.86*v);
    const z=L(-1.62,-3.2+2.9*sin(phase+v*11.46)+4.71*v,tail)+w*1.44+.45*sin(PI*3*u+.66*v);
    return [s*x,52.56-43.2*v+1.72*w+3.82*cos(phase+v*5.17),z];
  };
  k.sheet(detail?6:2,detail?23:9,edge,g.silk,s>0);
  if(detail)for(const i of [0,1])stroke(k,span(16,v=>edge(i,v)),.199,g.raised,5,26);
}

export function mantle(k,kind,detail){
  const skin=cloth(kind,detail);
  const meridian=detail?span(64,v=>L(1.65,81.74,v)):
    [1.65,4,13,26,42,49,54,64,70,73,76,81.74];
  k.sheet(detail?64:16,meridian.length-1,(u,v,j,i)=>skin((u-.5)*TAU,meridian[i]),
    (u,v,p)=>tint(p[1]>69?g.skin:g.silk,.97-.16*cos(5.14*u)-.097*cos(6.9*u+.35*v)));
  k.sheet(detail?64:16,2,(u,v)=>{
    const [x,y,z]=skin((u-.5)*TAU,1.65);
    return [x*(1-v),y+2*v,z*(1-v)];
  },g.old,true);
  feet(k,detail);
  for(const s of sides){
    if(detail)wrap(k,kind,s,skin);
    stole(k,kind,s,skin,detail);
    if(kind!==2)streamers(k,kind,s,detail);
  }
  if(kind!==2)belt(k,kind,skin,detail);
  if(!detail)return;
  for(const y of [1.71,2.53,3.19]){
    stroke(k,span(49,u=>skin((u-.5)*TAU,y,.09)),y<2?.219:.135,g.raised,5,66);
  }
  for(const y of [77.28,77.93,78.59])
    stroke(k,span(21,u=>skin((u-.5)*TAU,y,-.045)),.138,g.hem,6,35);
  necklace(k,kind,skin);
}

