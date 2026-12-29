import {metal as g,TAU,PI,span,sides,stroke,move,mix,cos,sin,L} from './gold-craft.js';
import {tint} from './mesh.js';

const red=0xa93319,ochre=0xf5b334,blue=0x24608b;
const right=[-7.24,67.8,12.06],left=[7.91,50.09,12.79];

function arm(k,s,w,detail){
  const el=s<0?[-13.58,57.64,2.48]:[13.18,58.13,3.27];
  const sh=[8.31*s,70.92,.13];
  const upper=(u,v)=>{
    const a=u*TAU;
    const c=mix(el,sh,v);
    const r=4.46+.79*sin(PI*v)+.4*cos(6*a+v*10)+.165*sin(v*18.8);
    const taper=.68+.36*sin(PI*v)-.26*v**5;
    return move(c,r*taper*sin(a)+s*1.43*sin(PI*v),L(-4.47,3.3,v),r*taper*1.11*cos(a));
  };
  const n=detail?29:9;
  k.sheet(n,detail?21:8,upper,g.silk);
  k.sheet(n,3,(u,v)=>move(mix(upper(u,1),move(sh,-2.11*s,3.76,-.15),v),0,.51*sin(PI*v),0),g.silk);
  k.sheet(n,2,(u,v)=>mix(upper(u,0),move(el,0,-4.61,0),v),g.brass,true);
  const b=mix(el,w,s<0?.7:.64);
  const yaw=Math.atan2(w[0]-el[0],w[2]-el[2]);
  const crimp=(u,v)=>{
    const a=u*TAU,p=mix(el,b,v);
    const r=4.31+.51*sin(PI*v)+.493*cos(a*7-6*v)+.224*sin(v*16+a);
    const f=sin(a),x=r*cos(a),sag=(1-f)**2*(1.76+1.67*v+.54*sin(3.2*v)+.148*cos(a*6));
    return move(p,x*cos(yaw),r*f-sag,-x*sin(yaw)+.68*(1-v));
  };
  k.sheet(n,detail?23:7,crimp,(u,v)=>tint(g.silk,.89+.08*cos(5*v-7*TAU*u)),true);
  k.sheet(n,3,(u,v)=>mix(crimp(u,1),mix(el,b,.79),v),g.old,true);
  k.sheet(n,3,(u,v)=>mix(crimp(u,0),move(el,0,-4.18,-1.2),v),g.robe);
  for(const t of detail?[.8,.935,1]:[1])
    stroke(k,span(n,u=>crimp(u,t)),t===1?.38:.209,g.raised,detail?6:4,n+1);
  stroke(k,[mix(el,w,.41),mix(el,w,.64),mix(el,w,.89),w],[2.34,2.03,1.44,1.42],g.skin,detail?13:6,detail?11:4);
  const angle=Math.atan2(w[1]-el[1],Math.hypot(w[2]-el[2],w[0]-el[0]));
  for(const t of detail?[.77,.83,.91]:[.8]){
    const p=mix(el,w,t),r=L(1.84,1.389,(t-.77)/.14);
    stroke(k,span(17,u=>{
      const x=r*cos(TAU*u),y=r*sin(TAU*u);
      return move(p,x*cos(yaw)-y*sin(angle)*sin(yaw),y*cos(angle),-x*sin(yaw)-y*sin(angle)*cos(yaw));
    }),.207,g.hem,detail?6:4,detail?19:9);
  }
}

// The fingers roll individually around the diagonal, rather than meeting
// behind it. The opposing palm supports the lower terminal of the sceptre.
function grasp(k,s,p,detail){
  const x=(a,b,c)=>move(p,-s*.76*a-.65*b,-s*.65*a+.76*b,c);
  const wrist=x(-3.33,-.14,-1.01);
  arm(k,s,wrist,detail);
  const palm=(u,v)=>{
    const a=TAU*u;
    const w=1.31+.56*sin(PI*v)+.22*v;
    return x(-3.67+4.26*v,w*cos(a),-1.11+.963*sin(a));
  };
  k.sheet(detail?17:8,detail?8:3,palm,g.skin,s<0);
  k.sheet(detail?17:8,1,(u,v)=>mix(palm(u,1),x(.73,0,-1.02),v),g.skin);
  for(let j=0;j<4;j++){
    const b=(1.5-j)*.824;
    const w=1.37+.278*sin((j+.17)*1.21);
    const pts=[x(-.488,b,-1.22),x(.842,b,-1.01),x(w,b,-.29),x(w*.81,b,.62),
      x(.327,b+.018,.956),x(-.24+.105*j,b,.821)];
    stroke(k,pts,[.504,.444,.404,.39,.344,.168],g.skin,detail?9:5,detail?12:5);
    if(detail){
      k.oval(...pts[5],.249,.247,.221,g.skin,0,8);
      k.oval(...move(pts[4],0,0,.312),.272,.201,.068,g.hem,[0,.05,.68],8);
    }
  }
  const thumb=[x(-2.71,1.15,-.94),x(-1.77,1.92,-.66),x(-1,2.24,.18),
    x(-.69,1.73,.93),x(-.24,1.08,1.27),x(.26,.73,1.19)];
  stroke(k,thumb,[.76,.65,.563,.523,.421,.18],g.skin,detail?9:5,detail?15:6);
  k.oval(...thumb[5],.224,.245,.221,g.skin,0,detail?8:5);
}

function ruyi(k,detail){
  const top=[-15.27,77.58,11.78];
  const handle=[[10.44,47.3,13.1],left,[3.15,55.88,12.53],[-3.4,63.32,12.37],
    right,[-9.38,70.4,11.97],[-12.01,74.21,11.79],top];
  stroke(k,handle,[.96,.587,.658,.582,.576,.54,.67,.91],g.raised,detail?14:7,detail?33:11);
  k.oval(10.44,47.3,13.1,1.15,.744,.69,g.silk,[0,0,.65],detail?14:6);
  const f=(x,y,z)=>move(top,.769*x-.64*y,.64*x+.769*y,z);
  const lobe=(x,y,r,h,d,c,pad=0)=>k.oval(...f(x,y,pad),r,h,d,c,[0,0,.691],detail?16:8);
  for(const s of sides)lobe(s*1.46,.74,1.77,1.82,.71,g.hem);
  lobe(0,1.54,2.03,2.62,.73,g.silk);
  if(detail){
    for(const s of sides){
      const edge=[[0,-.71],[1.89,-.83],[3.19,.45],[2.55,2.18],[1.59,2.38],[1.22,3.4],[0,4.1]];
      stroke(k,edge.map(([x,y])=>f(x*s,y,.15)),.174,g.sun,7,19);
      stroke(k,span(15,u=>{
        const a=u*TAU*1.23,t=.841*(1-u);
        return f((1.88+t*cos(a))*s,.818+t*sin(a),.676);
      }),[.179,.165,.149,.05],g.raised,6,15);
    }
    k.ring(...f(0,1.81,.802),1.18,.198,g.sun,0,28,7);
    lobe(0,1.81,.86,1.05,.38,g.hem,.972);
    for(const t of [.22,.43,.63,.81]){
      const p=mix(right,left,t);
      k.oval(...p,.931,.638,.831,g.sun,[0,0,.701],10);
    }
  }
  for(let i=0;i<3;i++){
    const point=(u,v)=>[-9.45+.84*i+u*.72-1.69*sin(PI*v)+.26*sin(5.17*v+i),
      69.92-v*(20.12-1.39*i)-1.08*u,13.06+.81*sin(7*v+i)+.14*sin(PI*u)];
    k.sheet(detail?5:2,detail?22:8,point,[red,ochre,blue][i],true);
    if(detail)stroke(k,span(24,t=>point(.933,t)),.062,g.sun,5,26);
  }
}

export function hands(k,detail){
  grasp(k,-1,right,detail);
  grasp(k,1,left,detail);
  ruyi(k,detail);
}

