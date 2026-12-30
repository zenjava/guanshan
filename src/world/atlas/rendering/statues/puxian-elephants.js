// The Emei throne is read in silhouette by its lowered, recurved trunks,
// three tusks on either side, hanging panel cloths and round relief each
// side. The four elephants share their hindquarters with the central drum.
import {PI,TAU,sin,cos,span,metal as g,petals,sides,S} from './gold-craft.js';
import {radial,gold as c,charm} from './puxian-craft.js';

function elephant(k,yaw,detail){
  const r=radial(k,yaw,detail),{oval,line,sheet,rotate}=r;
  const n=detail?18:8;
  oval(0,6.67,8.3,3.71,3.56,4.94,c.middle,n);
  oval(0,7.25,11.61,2.92,2.66,2.47,c.satin,n);
  oval(0,6.25,12.28,2,1.76,1.47,c.shaded,n);
  for(const d of sides){
    const X=2.04*d;
    rotate([[1.98,.95,.94,X,10.73],[2.09,1.24,1.37,X,10.73],
      [2.51,1.13,1.18,X,10.67],[3.27,.93,1.03,X,10.41],
      [3.45,1,1.05,X,10.38],[4.69,1.12,1.28,X,10.17],
      [5.92,1.48,1.59,X,10.12],[7.37,1.67,1.7,X,9.68],[8.4,.94,1,X,9]],
    c.middle,detail?14:7);
    if(detail){
      for(let j=-2;j<=2;j++){
        const t=.59*j;
        oval(X+1.14*sin(t),2.29,10.74+1.26*cos(t),.304,.252,.096,c.edge,7,t);
      }
      for(const h of [2.81,2.92,3.46,4.21]){
        const z=h<3?10.6:10.32;
        line(span(9,t=>[X+1.01*cos(PI*t),h-.08*sin(PI*t),z+1.13*sin(PI*t)]),.046,c.shaded,4,10);
      }
    }
    // A fan with an irregular rolled edge in front of the shoulder.
    function ear(u,v){
      const a=PI*(.986*u-.48);
      const l=(1.01+.26*cos(a*1.8)+.089*sin(a*6))*v;
      return [d*(2.14+l*(1.85*cos(a)+.54*sin(a))),7.53+2.22*l*sin(a),
        12.01-1.38*l+.632*v*v+.176*cos(8*a)*v*v];
    }
    sheet(detail?17:6,detail?7:3,ear,(u,v)=>v>.82?g.hem:c.middle,d>0);
    // The two lobes of the crown flow into the bridge above the trunk.
    oval(.895*d,8.18,12.23,1.52,1.91,1.72,g.hem,n);
    oval(1.58*d,7.18,12.58,1.12,1.11,1.2,g.silk,n);
    if(detail){
      line(span(13,t=>ear(t,1)),t=>.058+.105*sin(t*PI),g.raised,6,18);
      line(span(10,t=>ear(t,.826)),.049,c.incised,4,13);
      const eye=t=>[d*(1.23+t*.94),7.35+.29*sin(t*2.89)+.05*t,
        13.78+.043*cos(t*2.8)-.18*t*t];
      line(span(7,eye),t=>.052+.087*sin(t*PI),c.edge,6,9);
      line(span(6,t=>[eye(t)[0],7.27+.137*sin(t*PI),eye(t)[2]+.02]),.047,c.sable,5,8);
      oval(d*1.68,7.28,13.744,.221,.134,.085,c.sable,8,.26*d);
      oval(d*1.62,7.34,13.821,.071,.054,.044,c.highlight,6);
      for(let j=0;j<3;j++){
        const w=2.5+j*.22;
        line([[d*w,9.22,11.05],[d*(w+.58),8.9,10.45],[d*(w+.68),7.53,10.03],
          [d*(w+.78),6.02,10.86],[d*(w+.56),5.03,10.12]],.079,g.sun,5,9);
      }
    }
    // Each side has three independent curved tusks, rooted in the cheek.
    for(let j=0;j<3;j++){
      const y=5.73+j*.535;
      const end=17.35-.23*Math.abs(1-j);
      const ray=[[1.16*d,y+.19,13.06],[1.48*d,y,14.16],
        [(1.77+.116*j)*d,y-.1,15.62],[(2+.19*j)*d,y+.03,end-.47],
        [(2.02+.25*j)*d,y+.32+.067*j,end]];
      line(ray,[.283,.219,.168,.104,.01],c.highlight,detail?8:4,detail?9:4);
      if(detail)line([ray[0],ray[1]],.235,c.edge,6,2);
    }
  }
  // The heavy taper follows the cut armature. Ridges across the outer
  // bend catch the light along the entire length of the trunk.
  const trunk=[[0,8.77,12.85],[0,8.04,13.45],[0,7.21,13.87],[0,6.16,14.07],
    [.08,5.09,14.33],[.13,3.87,14.41],[.14,2.82,14.93],[.1,2.58,15.88],
    [.055,2.91,16.53],[0,3.43,16.34]];
  const rad=t=>.277+.95*(1-t)**2+.085*S(t,.86,1)+.037*sin(t*PI*50)*sin(t*PI);
  line(trunk,rad,g.hem,detail?13:6,detail?40:12);
  if(detail){
    oval(0,3.4,16.35,.37,.29,.38,g.raised,10);
    oval(.06,3.63,16.32,.248,.066,.236,c.sable,10);
    for(let i=0;i<3;i++)line(span(8,t=>[(t-.5)*4.02,8.95+i*.19+.39*sin(PI*t),
      13.76-i*.15+.29*sin(PI*t)-.62*cos(PI*t)**2]),.083,i===1?c.incised:c.edge,5,10);
    charm(r,0,8.79,13.77,.59);
  }
}

function wheel(k,yaw,detail){
  const {sheet,line,oval}=radial(k,yaw,detail);
  sheet(8,detail?14:3,(u,v)=>{
    const t=u*2-1;
    return [t*(2.84+.75*v),3+7*v+.65*t*t,10.67+1.02*v-.44*t*t+.028*sin(t*14)];
  },(u,v)=>(u<.11||u>.89||v<.074)?c.edge:g.silk);
  if(!detail)return;
  for(const d of sides){
    line([[d*3.42,10.35,11.18],[d*3.21,6.8,10.96],[d*2.76,3.69,10.37]],
      .09,c.shaded,6,8);
  }
  const medallion=(a,r,z)=>[r*sin(a),6.95+r*cos(a),z+r*cos(a)*.136];
  for(const radius of [1.81,2.23,2.38]){
    line(span(30,t=>medallion(t*TAU,radius,11.46)),radius===2.23?.062:.12,radius===2.23?g.brass:c.edge,6,30);
  }
  for(let j=0;j<12;j++){
    const a=j*TAU/12;
    line([medallion(a,.19,11.46),medallion(a,1.83,11.46)],t=>.076+.054*cos(PI*t)**2,g.hem,6,3);
    oval(...medallion(a,2.05,11.52),.112,.112,.112,g.sun,6);
  }
  oval(0,6.95,11.49,.58,.58,.23,g.raised,12);
  oval(0,6.95,11.67,.29,.29,.19,g.brass,10);
}
export function elephantThrone(k,detail,reference=false){
  const n=detail?72:22;
  k.revolve([[-.4,17.9],[.24,17.9],[.29,17.43],[.68,17.14],[.76,17.19],[1.02,16.1],
    [1.91,15.23],[1.98,15.94],[2.13,15.89],[2.19,10.1],[2.55,10.05],[3.26,9.9],
    ...(reference?[[7.27,10.36],[8.83,9.84],[9.37,8.43],[9.88,6.54],[10.68,6.04],[10.75,.04]]:
      [[9.41,10.93],[10.36,11.93],[11.17,12.36],[11.66,12.53],[11.95,12.34],[12,.04]])],
    (u,v)=>v<.24?c.base:v<.42?g.brass:v<.8?c.shaded:c.middle,n);
  for(let j=0;j<4;j++){
    const a=PI*.5*j;
    elephant(k,a,detail);
    wheel(k,a+PI*.25,detail);
  }
  if(detail){
    petals(k,true,0,1.99,0,15,.93,1.08,48,0,true);
    if(!reference)petals(k,true,0,10.17,0,11.46,1.18,1.49,30,.5);
    for(const [h,rad] of [[.68,17.1],[2.13,15.84],[10.18,11.9],[11.92,12.28]])
      if(!reference||h<8)k.ring(0,h,0,rad,.127,c.edge,[PI/2,0,0],68,6);
  }
}
