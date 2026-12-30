import {cos,sin,TAU,PI,S} from './gold-craft.js';
import {cast,alloy as c} from './guanyin-tools.js';
import {tint} from './mesh.js';
import {raisedPalm} from './guanyin-palm.js';

// H001 and H003. Right palm faces outward, left thumb overlaps the wheel.
function blessing(k,detail){
  const {trim,pearl}=cast(k,detail);
  const palm=(x,y,z)=>[-12.66+x+.046*y,55.11+y-.112*z,18.58+z+.111*y];
  raisedPalm(k,palm,detail);
  const bracelet=(t,h)=>palm(2.181*sin(TAU*t),h,1.84*cos(TAU*t));
  for(const h of detail?[-.32,.494]:[0])trim(t=>bracelet(t,h),detail?.189:.325,c.relief,24);
  if(detail)for(let i=0;i<22;i++)pearl(bracelet(i/22,.078),.271,c.edge);
}

function support(k,detail){
  const {line}=cast(k,detail);
  const wrist=(x,y,z)=>[7.02-x,46.42+y-.058*x,18.82+z+.64*sin(.33*x)];
  k.sheet(detail?24:8,detail?14:5,(u,v)=>{
    const a=TAU*u,w=1.84+1.01*S(v,.12,.66),h=1.64-.36*v;
    const off=1-.902*S(v,.814,1);
    return wrist(v*6.78-.57,h*off*cos(a)+.138*sin(a)**2-.224*sin(v*PI),
      w*off*sin(a)-.19*v);
  },c.skin);
  for(let j=0;j<4;j++){
    const tip=[10.66,11.87,12.44,11.98][j],z=(j-1.5)*1.306;
    const q=(x,h,d)=>wrist(x,h+.21*(j-1),z+d);
    line([q(4.28,.02,0),q(6.38,0,.1),q(8.01,.15,.285),q(tip-1.71,.45,.43),
      q(tip-.84,1.02,.56),q(tip-.368,1.43,.787),q(tip,1.54,.91)],
      [.913,.871,.67,.596,.555,.481,.038],c.skin,10,detail?15:6);
    if(detail)k.oval(...q(tip-.486,.975,.995),.627,.179,.45,c.relief,[.568,.188,-.62],8);
  }
  line([wrist(.51,.58,.6),wrist(2.43,1.03,1.91),wrist(4.31,1.88,2.48),
    wrist(5.88,2.42,2.93),wrist(7.493,2.61,2.76),wrist(8.23,2.69,2.55),wrist(8.72,2.74,2.36)],
    [.692,1.023,.91,.78,.64,.564,.046],c.skin,10,detail?14:6);
  if(detail)k.oval(...wrist(7.97,2.691,3.305),.705,.425,.142,c.relief,[0,-.314,-.158],9);
}

function wheel(k,detail){
  const {blossom,pearl}=cast(k,detail);
  const x=-.37,y=51.64,z=19.37,origin=(u,v,d=0)=>[x+u,y+v,z+d];
  function point(a,r,d=0){return origin(r*sin(a),r*cos(a),d)}
  const n=detail?52:20;
  k.ring(x,y,z,3.948,.355,c.facing,0,n,detail?8:4);
  if(detail){
    for(const r of [3.626,4.242])k.ring(x,y,z+.221,r,.084,c.edge,0,n,5);
    for(let i=0;i<66;i++)pearl(point(i*TAU/66,3.948,.34),.131,c.relief);
  }
  // Eight tapered, turned spokes with shoulders on the outer rim.
  for(let i=0;i<8;i++){
    const a=TAU*i/8;
    const axle=(u,v,r)=>point(a,v,r).map((d,k)=>d+(k===0?cos(a):k===1?-sin(a):0)*u);
    k.pole(point(a,.681),point(a,4.58),.265,c.facing,detail?9:5,.154);
    pearl(point(a,4.72),.271,c.relief);
    if(detail){
      k.pole(point(a,3.064),point(a,3.53),.216,c.relief,9,.442);
      k.pole(point(a,1.126),point(a,1.943),.454,c.relief,9,.211);
      for(const r of [2.147,2.857])pearl(point(a,r),.302,c.relief);
      k.sheet(10,5,(u,v)=>{
        const a=u*TAU,s=.514*sin(v*PI);
        return axle(cos(a)*s,.42+1.393*v,.27+.338*sin(a)*sin(PI*v));
      },(u,v)=>tint(c.relief,.89+.091*cos(TAU*u)));
    }
  }
  k.pole(origin(0,0,-.48),origin(0,0,.48),1.19,c.ground,detail?24:12);
  if(detail){
    k.ring(x,y,z+.43,1.131,.141,c.edge,0,24,6);
    blossom((a,b,h)=>origin(a,b,h+.48),1.1,10);
    k.oval(x,y,z+1.11,.419,.419,.22,c.edge,0,10);
  }
}
export function mudra(k,detail){
  blessing(k,detail);
  support(k,detail);
  wheel(k,detail);
}
