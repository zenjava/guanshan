import {metal as g,stroke,petals,span,move,sides,PI,TAU,cos,sin,S,L} from './gold-craft.js';

export function vessel(k,[x,y,z],detail){
  k.revolve([[0,1.67],[.49,1.83],[.92,1.61],[2.87,2.61],[4.22,2.55],[5.48,1.46],
    [6.17,.67],[9.05,.56],[9.82,.89],[10.05,1.31],[10.32,1.29],[10.38,.86],[9.87,.42]]
    .map(([h,r])=>[y+h,r,r,x,z]),g.raised,detail?30:9);
  if(!detail)return;
  for(const [h,r] of [[.34,1.83],[3.29,2.63],[3.91,2.66],[6.46,.66],[9.05,.612],[10.35,1.28]])
    k.ring(x,y+h,z,r,.092,g.brass,[PI/2,0,0],29,6);
  petals(k,true,x,y+1.3,z,1.72,.87,2.01,11);
  k.oval(x,y+10.026,z,.75,.091,.75,g.shadow,0,12);
}

export function willow(k,origin,detail){
  const point=t=>move(origin,-9.53*t-1.92*sin(t*PI),25.7*t-10.1*t*t,1.29*t);
  stroke(k,span(9,t=>point(1.12*t-.12)),[.27,.21,.068],g.brass,detail?7:4,detail?22:6);
  for(let j=0;j<(detail?6:3);j++){
    const root=point(.35+.107*j);
    const d=j%2?-1:1;
    const branch=t=>move(root,d*(.463*j+3.12)*t,6.21*sin(t*2.1)-t*t*(6.61+.65*j),2.06*t*sin(j*1.93));
    stroke(k,span(6,branch),[.14,.082,.027],g.silk,detail?6:3,detail?13:5);
    const count=detail?9:4;
    for(let i=0;i<count;i++){
      const leaf=branch((i+.43)/count),s=i%2?-1:1;
      const a=1.223*i+.485*j;
      k.sheet(2,detail?5:2,(u,v)=>{
        const w=(2*u-1)*sin(v*PI)**.76;
        return move(leaf,s*.81*v+.42*w*cos(a),-v*(2.09+.58*cos(a))+.27*w*w,
          v*sin(a)+.45*w*sin(a));
      },s>0?g.sun:g.hem);
    }
  }
}

export function lotus(k,p,detail){
  const [x,y,z]=move(p,2.2,16.35,-1.23);
  stroke(k,[move(p,-2.1,-9,.84),p,move(p,.95,7,-.65),[x,y+.77,z]],[.214,.38,.29,.45],g.raised,detail?9:5,detail?21:6);
  k.oval(x,y+2.47,z,2.69,2.55,2.69,g.silk,0,detail?16:7);
  petals(k,detail,x,y+.08,z,.87,3.79,3.61,detail?11:8);
  petals(k,detail,x,y+.38,z,1.16,2.15,5.59,detail?9:5,.5);
  if(!detail)return;
  petals(k,true,x,y+1.5,z,.79,1.24,5.44,7);
  const bud=move(p,6.53,11.9,-.17);
  stroke(k,[move(p,.44,4,-.38),move(p,4.36,6.47,-.69),bud],[.31,.17,.26],g.silk);
  k.oval(...bud,.92,1.62,.92,g.raised,[0,0,-.411],12);
  for(const d of sides){
    k.sheet(9,7,(u,v)=>{
      const a=(u-.5)*1.84,r=1.17+4.17*v;
      return move(p,.85+d*r*cos(a),8.38+.92*cos(6*a)*v+.41*sin(v*PI)+.24*v,r*sin(a));
    },d<0?g.silk:g.hem);
  }
}

export function pearl(k,[x,y,z],detail){
  const r=2.47;
  k.oval(x,y+r-.12,z,r,r,r,g.sun,0,detail?24:10);
  if(!detail)return;
  for(const s of sides){
    stroke(k,[[x+s*.63,y+.113,z],[x+s*2.81,y+2.03,z],[x+s*2.66,y+4.17,z],
      [x+s*1.349,y+6.81,z],[x,y+8.21,z]],[.32,.29,.165,.204,.027],g.hem,6,19);
  }
  k.oval(x,y+2.6,z+2.39,.57,.74,.163,0xa43217,0,12);
}
export function staff(k,[x,y,z],detail){
  const r=detail?.58:.768;
  k.pole([x,.013,z],[x,80.7,z],r,g.hem,detail?15:7);
  for(const [h,h2,w] of [[.04,2.73,.81],[72.57,75.74,.93],[79.32,81.36,1.14],[88.21,90.21,.77]])
    k.pole([x,h,z],[x,h2,z],w,g.brass,detail?12:5);
  k.ring(x,84.91,z,4.23,.42,g.sun,0,detail?41:13,detail?7:4);
  for(const s of sides){
    k.ring(x+1.58*s,84.43,z,2.49,.255,g.hem,0,detail?26:10,detail?6:3);
    for(let i=0;i<3;i++)
      k.ring(x+s*(3.61+i*.73),82.39+i*.27,z+.66*sin(i*2),1.28,.159,g.raised,[0,s*(.37+.38*i),0],detail?15:8,detail?6:3);
  }
  if(detail){
    petals(k,true,x,78.47,z,.881,.74,2.21,9);
    for(const h of [2.69,y-5.27,y+4.45,73.32,74.84,76.24,88.91])
      k.ring(x,h,z,.829,.149,g.sun,[PI/2,0,0],17,6);
  }
  k.oval(x,90.92,z,.98,1.38,.98,g.raised,0,detail?12:7);
}

export function flamingSword(k,o,detail){
  const blade=(x,y,z)=>move(o,x*.984-y*.178,x*.178+y*.984,z);
  k.pole(blade(0,-5.11,0),blade(0,4.21,0),.587,g.brass,detail?14:7);
  k.oval(...blade(0,-5.29,0),.97,1.18,.97,g.raised,0,detail?12:7);
  stroke(k,[blade(-4.13,5,.16),blade(-3.24,3.74,.09),blade(0,3.56,0),blade(3.26,3.74,.09),
    blade(4.13,5,.16)],[.26,.53,.87,.53,.26],g.hem,detail?9:4,detail?29:7);
  for(const d of sides){
    k.sheet(4,8,(u,v)=>{
      const a=2*u-1,shrink=1-.99*S(v,.809,1)-.21*v*(1-v);
      return blade(a*1.48*shrink,3.96+v*29.24,d*.47*(1-Math.abs(a))*shrink);
    },d>0?g.sun:g.hem,d<0);
    if(!detail)continue;
    for(let j=0;j<5;j++){
      const h=4.86+3.33*j;
      const r=4.06-.42*j;
      k.sheet(4,7,(u,v)=>{
        const x=1.12+.68*sin(v*PI*2)+v*r+.89*u*(1-v);
        return blade(x*d,h+v*6+.67*u,.18+sin(u*PI)*.29);
      },j%2?g.raised:g.silk,d<0);
    }
    stroke(k,[blade(.226*d,4,.443),blade(.146*d,19.4,.429),blade(0,31.59,.16)],[.103,.081,.012],g.brass,5,11);
  }
  k.oval(...blade(0,4.31,.71),1.16,1.24,.39,g.raised,0,detail?12:7);
  if(detail)k.oval(...blade(0,4.38,1.04),.616,.66,.19,0x2f6773,0,10);
}

export function scripture(k,[x,y,z],detail){
  for(const side of sides)k.block(x,y+1.05+.81*side,z,9.04,.44,4.19,g.hem);
  k.block(x,y+1.03,z,8.63,1.26,3.98,g.pearl);
  for(const d of sides){
    k.block(x+2.99*d,y+1.11,z,.39,2.24,4.31,g.brass);
    k.pole([x+3.84*d,y+2.26,z-2.29],[x+3.84*d,y+2.26,z+2.29],.41,g.raised,detail?11:5);
  }
  if(!detail)return;
  for(let j=0;j<5;j++)k.block(x,y+.584+.227*j,z+1.988,8.63,.036,.044,g.brass);
  k.block(x,y+2.17,z,4.23,.34,1.56,g.silk);
  for(let j=0;j<7;j++)k.block(x+(j-3)*.491,y+2.363,z,.231,.103,.83,g.brass);
}

