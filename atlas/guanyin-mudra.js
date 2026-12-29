import {cos,sin,TAU,PI,S} from './gold-craft.js';
import {cast,alloy as c} from './guanyin-tools.js';
import {tint} from './mesh.js';

// The two real hands play different roles. The right is open toward the
// viewer, fingers almost touching. On the left the wheel is supported by
// the curved fingertips, with the thumb sweeping in front of the rim.
function blessing(k,detail){
  const {line,trim,pearl}=cast(k,detail);
  const palm=(x,y,z)=>[-12.66+x+.046*y,55.11+y-.112*z,18.58+z+.111*y];
  const section=(u,v)=>{
    const a=u*TAU,spread=S(v,.02,.71),round=1-.79*S(v,.8,1);
    const w=(1.977+spread*.982)*round,depth=(1.461-.3*spread)*round;
    const x=sin(a),z=cos(a);
    return palm(w*x-.42*v,7.016*v-.54-.263*x*x,depth*z+.46*x*x*spread);
  };
  k.sheet(detail?26:10,detail?16:5,section,c.skin);
  if(detail){
    // Upper metacarpals and the fleshy outer margin beside the thumb.
    line([[1.33,.45,.741],[1.71,1.69,1.036],[1.965,2.82,1.176],[2.733,4.76,.97]]
      .map(p=>palm(...p)),[.32,.931,.88,.45],c.skin,12,12);
    trim(t=>palm(-2.78+4.98*t,5.08-.34*sin(t*PI),1.121+.147*cos(TAU*t)),.046,c.ground,10);
    trim(t=>palm(-.071+1.33*t,1.21+3.37*t,1.254+.052*sin(t*PI)),.043,c.ground,10);
  }
  const fingerX=[-2.415,-1.087,.233,1.542],length=[10.81,11.94,12.42,12.08];
  for(let j=0;j<4;j++){
    const x=fingerX[j],y=length[j],d=j===0?-.118:j===3?.066:-.045;
    const ratio=j===0?.974:1.122;
    const p=t=>palm(x+d*t,4.59+(y-4.59)*t,.16+.45*(j===0?1:.25)+.67*t*t-.26*sin(t*PI));
    const finger=[0,.2,.42,.641,.83,.912,.956,.987,1];
    // Taper to the distal pad, then round its last half-metre independently
    // of finger length so that the shorter little finger has its own dome.
    const radius=t=>{
      const tip=(1-t)*(y-4.59)/(.552*ratio);
      const pad=.548+.091*(1-t)+.041*cos(6*PI*t+.61)*(1-t)+.156*(1-t)**5;
      return ratio*pad*(tip>=1?1:Math.sqrt(Math.max(.0001,tip*(2-tip))));
    };
    line(finger.map(p),radius,c.skin,detail?11:5,detail?24:8);
    if(detail){
      k.oval(...p(.131),.77*ratio,.878,.973,c.skin,.038,9);
      for(const t of [.391,.665]){
        const [a,b,d]=p(t);
        trim(u=>[a+(u-.5)*.86,b-.088*sin(PI*u),d+(.463+.16*sin(PI*u))*ratio],.035,c.mantle,6);
      }
      const [xx,yy,zz]=p(.915);
      k.oval(xx,yy,zz-.508*ratio,.414,.61,.139,c.relief,[.325,.012,-.038],8);
    }
  }
  line([[1.02,.5,.24],[2.25,2.16,.82],[2.94,3.92,1.16],[3.37,5.53,1],[3.86,6.78,.84],
      [3.98,7.38,.62],[4.01,7.62,.59]].map(q=>palm(...q)),
    [.841,1.27,1.06,.948,.823,.694,.076],c.skin,11,detail?16:6);
  if(detail)k.oval(...palm(3.956,7.049,.728),.627,.611,.61,c.skin,.2,10);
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
