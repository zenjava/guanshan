// Shuxiang Temple, Mount Wutai, Shanxi. This is an interpretation of
// the photographed seated image as a standing monument, not a survey.
// See Palace Museum Journal, vol. 2021, p.246 fig.1, for the diagonal
// ruyi and the relationship between the figure, lion and lotus throne.
// https://www.dpm.org.cn/Uploads/File/2022/03/09/u6228283859ac9.pdf#page=6
// https://fo.china.com/fonews/20001205/20220427/25608458.html
import {sculptFace} from './gold-head.js';
import {metal as g,TAU,PI,span,sides,profile,stroke,move,cos,sin,L,S} from './gold-craft.js';
import {cloth} from './gold-fabric.js';
import {tint} from './mesh.js';
import {regalia,aureole} from './wenshu-crown.js';
import {lionSeat} from './wenshu-lion.js';
import {hands} from './wenshu-ruyi.js';

export function robe(k,detail,seated=false){
  const n=detail?82:22;
  const line=(fn,r,c,steps=24)=>stroke(k,span(steps,fn),r,c,detail?6:4,steps);
  const torso=profile([
    [1.23,11.79,8.41,-.12,-1.18],[4.18,11.81,8.36,-.25,-1.07],
    [8.4,11.13,8.12,-.34,-1.21],[17.14,9.66,7.49,-.67,-.87],
    [25.63,8.91,7.17,-.75,-.41],[33.72,8.89,7.15,-.36,-.12],
    [41.67,9.41,7.56,.19,-.084],[47.29,9.53,7.15,.43,-.13],
    [52.11,8.24,6.66,.68,-.15],[55.1,8.46,6.68,.61,-.11],
    [61.17,9.11,6.53,.3,.059],[66.51,9.45,6.84,.296,.16],
    [71.41,10.14,6.34,.149,.18],[73.64,9.49,5.61,.052,.15],
    [75.15,7.74,4.62,.033,.151],[76.34,4.62,3.77,0,.08],
    [77.91,3.867,3.597,0,.03],[80.4,3.891,3.66,0,-.07],[82.9,4.18,3.87,0,-.14]
  ]);
  // Layered fan folds are swept around a shallow contrapposto. One knee
  // pulls the silk into diagonal folds while the other bears the weight.
  const surface=(a,y,off=0)=>{
    const [,w,d,x,z]=torso(y);
    const ax=sin(a),az=cos(a);
    const skirt=1-S(y,43.7,54),ruff=1-S(y,3,29);
    const lean=a+.155*sin(.127*y-.64+a)+.068*cos(.255*y+2*a);
    const lobe=.49*sin(14*lean)+.315*sin(8*lean+.083*y)+.202*sin(22*lean-.046*y);
    const folds=skirt*(.59+.61*ruff)*lobe;
    const drape=(.27*sin(1.47*y+3.07*ax)+.219*cos(.717*y+4.8*ax))*S(y,46,55)*(1-S(y,67,73));
    const abdomen=seated?S(y,46,57)*(1-S(y,58,68)):0;
    const step=1.45*S(az,.51,.91)*S(ax,-.05,.41)*(1-S(y,19,42));
    // Shallow neck rings are a relief on this casting, not a second
    // surface intersecting the neck below the chin in grazing light.
    const h=y+.207*az;
    const neck=detail?S(h,76.71,77.28)*(1-S(h,79.29,80.07))*
      (.123+.034*cos((h-76.86)*TAU*.972+.227*az)):0;
    const bump=folds+drape*(seated?.27:1)+off+neck+abdomen*(.364+.469*az);
    return [x+(w+bump)*ax,y+.46*ruff*sin(7*a)+.377*skirt*ax,z+(d+bump)*az+step];
  };
  // Wrap the last column onto the first so their normals also coincide.
  // Spend the old overlay's sample budget on the three neck creases.
  k.indexed((vertex,tri)=>{
    const start=seated?47.7:1.45,body=detail?(seated?67:87):21,neck=detail?29:6;
    for(let i=0;i<=body+neck;i++){
      const y=i<=body?L(start,76.5,i/body):L(76.5,82.9,(i-body)/neck);
      const v=(y-start)/(82.9-start);
      for(let j=0;j<n;j++){
        const u=j/n,a=TAU*u;
        const c=tint(y>74?g.skin:y>52?g.silk:g.robe,.914+.073*cos(4*a)+.074*sin(4.1*v));
        const p=vertex(surface(a,y),c,u,v);
        if(i&&j===n-1)for(let k=0;k<n;k++){
          const b=p-n+1+k,d=k===n-1?p-n+1:b+1;
          tri(b-n,d-n,b);tri(b,d-n,d);
        }
      }
    }
  });
  // The visible underside of the garment and the feet close against
  // the top of the gold pedestal, even when viewed upwards from below.
  if(!seated){
  k.sheet(n,1,(u,v)=>v?[0,2.9,0]:surface(TAU*u,1.45),g.old,true);
  for(const s of sides){
    const x=4.21*s,z=s===1?4.84:3.49;
    k.oval(x,1.58,z,2.36,1.58,4.41,g.skin,[0,s*.116,0],detail?18:7);
    if(detail)for(let j=0;j<5;j++){
      const a=1-j*.5,r=.583-j*.049;
      k.oval(x+s*(.68-a*1.87),r*.922+.04,z+3.64-.216*j,r,r*.916,r*1.45,g.skin,[0,s*.09,0],9);
    }
  }
  }
  const circumference=(y,off,c,r,amp=0)=>line(t=>surface(TAU*t,y+amp*sin(TAU*t-.32),off),r,c,detail?89:22);
  for(const [y,off,r,c] of [[1.53,.03,.36,g.hem],[3.22,.05,.164,g.sun],[49.45,.25,.59,g.brass],
    [51.01,.3,.36,g.hem]]){
    if((!seated||y>40)&&(detail||r>.3))circumference(y,off,c,r,y>45&&y<56?.774:0);
  }
  // Shallow neck folds fade under the chin. The pleated collar sits up
  // against the neck behind the lobes and opens into a fan over the chest.
  function collar(a,v,edge=1){
    const drop=.5+.5*cos(a),wave=sin(v*PI);
    const pleat=detail?.12*cos(26*a+.78*wave)*wave:0;
    const y=77.48-.317*drop-(2.627+1.834*drop**3)*v+.096*sin(9*a)*v;
    const thickness=.251+.423*wave+.143*cos(3.42*PI*v)+pleat;
    return surface(a,y,thickness*edge);
  }
  k.sheet(detail?111:24,detail?14:5,(u,v)=>collar(u*TAU,v),
    (u,v)=>tint(g.silk,.817+.164*cos(3.42*PI*v)+.138*cos(26*u*TAU+.78*sin(v*PI))*sin(PI*v)),true);
  for(const v of [0,1]){
    k.sheet(detail?111:24,1,(u,t)=>collar(u*TAU,v,t),g.brass,v===0);
    line(t=>collar(t*TAU,v),v===0?.166:.128,g.hem,detail?84:22);
  }
  if(detail){
    const jewel=collar(0,.962);
    k.oval(...move(jewel,0,0,.23),.742,.899,.339,g.raised,0,13);
    k.oval(...move(jewel,0,0,.473),.357,.539,.222,0x5d381c,0,12);
    k.oval(...move(jewel,0,0,.551),.295,.435,.232,0x366159,0,11);
  }
  const press=([x,y,z])=>[x*.88,y,z*.871];
  for(const s of sides){
    if(!seated){
    // Two falling strips from the knot on the brocade belt.
    const fall=(u,v)=>{
      const a=s*(.076+.97*v+.105*sin(v*6.43)+.266*u);
      const y=49.87-40.95*v+s*.537+1.13*u;
      return surface(a,y,.35+.19*sin(PI*u)+.184*cos(11*v));
    };
    cloth(k,detail?8:3,detail?48:12,fall,press,g.silk,s>0,.051);
    if(detail)for(const w of [.08,.93])
      line(t=>fall(w,t),.157,g.sun,44);
    const strip=(u,v)=>{
      const t=TAU*(v-.5);
      const y=37.4+3.11*s*sin(t)+2*s+6.94*(1-cos(t))*.5+2.43*u;
      return surface(t,y,.34-.106*cos(TAU*u)+.24*sin(v*TAU));
    };
    k.sheet(detail?7:2,detail?77:18,strip,g.silk,true);
    if(detail)line(t=>strip(.92,t),.142,g.hem,76);
    }
    // Collar curls over the shoulder, crossing behind the neck and
    // returning to the ribs; the rear section is complete for fly-bys.
    const mantle=(u,v)=>{
      const yaw=s*(1.41-.527*sin(v*PI*1.72)+.52*u);
      const y=75.28-v*(seated?25.02:31.71)+.99*u;
      return surface(yaw,y,.49+.265*sin(7.4*u+3.21*v));
    };
    cloth(k,detail?10:3,detail?39:12,mantle,press,g.silk,s===1,.06);
    if(detail)for(const u of [.04,.93])line(t=>mantle(u,t),.215,g.raised,35);
    const sash=span(detail?23:9,t=>surface(s*(.103+t*1.04),71.21-8.49*t+2.26*sin(PI*t),.406));
    stroke(k,sash,.454,g.hem,detail?8:4,detail?24:9);
    if(detail){
      for(let j=0;j<=12;j++){
        const t=j/12;
        const p=surface(s*(.103+t*1.04),71.21-8.49*t+2.26*sin(PI*t),.792);
        k.oval(...p,.248,.248,.248,g.sun,0,7);
      }
    }
  }
  for(let j=0;j<(detail?3:1);j++){
    const fn=t=>surface((2*t-1)*1.62,73.9-2.15*j-4.83*sin(PI*t),.54);
    line(fn,j===0?.29:.17,g.raised,detail?43:15);
    if(detail)for(let i=1;i<30;i++){
      const t=i/30,p=fn(t),r=i%3===0?.387:.235;
      k.oval(...p,r,r+.041,r,i%7===0?0x456969:g.sun,0,7);
    }
  }
  for(const [y,z,r] of [[65.29,7.73,1.32],[50.24,7.39,1.76]]){
    const p=[.362,y,z];
    k.oval(...p,r,r*.89,.55,g.raised,0,detail?16:8);
    if(detail){
      k.oval(...move(p,0,0,.499),r*.447,r*.55,.327,0x355e64,0,13);
      for(let j=0;j<12;j++){
        const a=TAU*j/12;
        k.oval(...move(p,r*.86*sin(a),r*.816*cos(a),.291),.213,.448,.215,g.sun,[0,0,-a],7);
      }
    }
  }
}

export function sculpt(body,base,p,detail){
  const head=body.part('文殊 · 头面',()=>sculptFace(body,p.kind,detail,{x:0,y:79.72,z:.66,scale:1,bow:.03,yaw:0,roll:0}));
  robe(body,detail);
  body.part('五佛冠与垂饰',()=>regalia(body,head,detail));
  hands(body,detail);
  lionSeat(base,detail);
  base.part('尖拱背光',()=>aureole(base,detail));
  return head.centerY;
}

