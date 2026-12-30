// Putuoshan, Zhoushan. The central seated figure, swept gold hair and
// open scrolls are easiest to distinguish in the low three-quarter view
// https://gs.ctrip.com/html5/you/sight/zhoushan479/16855.html
// and in the frontal aerial view in https://www.lifeweek.com.cn/h5/article/detail?artId=70002
import {abs,cos,sin,PI,TAU,S,L,sides,profile,smooth as G} from './gold-craft.js';
import {sculptFace} from './gold-head.js';
import {cast,alloy as c} from './guanyin-tools.js';
import {tint} from './mesh.js';

const hairline=profile([
  // Angle from the middle part, height at temple, top of roll.
  [0,8.829,10.01],[.093,9.05,10.224],[.319,9.156,10.426],
  [.57,9.128,10.477],[.89,8.72,10.46],[1.121,8.49,10.487],
  [1.27,7.789,10.625],[1.395,6.034,10.437],[1.59,6.86,10.41],
  [1.768,6.342,10.32],[2.235,4.158,10.11],[PI,3.607,10.04]
]);

// The rows of fine combed lines bend with each of the larger swept locks.
// The lower edge returns into the forehead. Its centre rises just above
// the urna while the two tapered sideburns run down in front of the ears.
function sweptHair(k,head,detail){
  const {line}=cast(k,detail);
  const at=head.pose;
  function hair(theta,v){
    const a=abs(theta);
    const [,low,high]=hairline(a);
    const curl=a+(.265*v*(1-.31*v)+.033*sin(PI*v))*S(a,0,.33);
    const slit=G(curl,.391,.035)+G(curl,.786,.039)+G(curl,1.151,.036)
      +G(curl,1.417,.03)+G(a,0,.044);
    const sweep=-.093*cos(15.97*curl)-.102*slit;
    const lines=detail?.013*cos(89*curl+.64*sin(curl*4))+.011*cos(53*curl):0;
    const roll=(.58*S(v,0,.272)+.401*sin(PI*v)+sweep+lines)*(1-.36*S(a,1.29,1.728));
    const width=5.258+.128*S(a,.451,1.168)+roll;
    const depth=5.95+roll+.132*S(a,1.517,2.11);
    const y=L(low+.083*cos(curl*16)*S(a,.016,.49),high,v);
    return at(sin(theta)*width,y,cos(theta)*depth-.571);
  }
  const end=1.629;
  k.sheet(detail?162:28,detail?15:5,(u,v)=>hair((2*u-1)*end,v),
    (u,v)=>tint(c.facing,.771+.163*sin(PI*v)-.099*cos(15.97*(abs(2*u-1)*end+.175*v))));
  k.sheet(detail?27:10,detail?7:3,(u,v)=>hair(end+(TAU-2*end)*u-TAU*(u>.5),v),c.ground);
  if(!detail)return;
  // Each lock is combed from a common part under the crown down to
  // the forehead. The paths are traced on the roll instead of floating
  // in front of it. H004 shows the small lock turning over the ear.
  for(const sign of sides){
    for(let j=1;j<24;j++){
      const offset=j*.049;
      const path=Array.from({length:8},(_,i)=>{
        const v=.115+i*.111;
        return hair(sign*(offset-.192*v*S(offset,0,.427)),v);
      });
      line(path,[.004,.018,.023,.023,.018,.004],j%3?c.facing:c.relief,4,8);
    }
    // A curled tier passing over the temple, tucked in behind the ear.
    line([[5.195,7.91,2.224],[5.427,7.523,2.067],[5.575,6.746,1.768],
      [5.554,6.198,1.392],[5.397,5.842,1.204]].map(([x,y,z])=>at(x*sign,y,z)),
    [.117,.379,.398,.285,.032],c.ground,8,11);
  }
}

// A head-local radius lets the chased relief, rail and lining of the
// headdress all share the same attachment point from every viewing angle.
export function circlet(at,a,v,h=0){
  const [, ,crest]=hairline(abs(a));
  const y0=crest-.218;
  const y1=12.652+.285*cos(a*6.21+.017)+.294*cos(2*a);
  const r=6.18+.18*cos(v*PI)+.091*sin(PI*v)+.061*cos(3*a)+h;
  return at(sin(a)*r,L(y0,y1,v),cos(a)*r-.277);
}

function chasing(k,head,detail){
  const {trim,line,pearl}=cast(k,detail);
  const at=head.pose;
  const band=(u,v)=>circlet(at,(2*u-1)*PI,v);
  k.sheet(detail?80:22,detail?8:3,band,(u,v)=>tint(c.hair,.749+.301*sin(PI*v)));
  trim(t=>band(t,.022),.163,c.facing,46);
  trim(t=>band(t,.953),.128,c.facing,43);
  if(!detail)return;
  for(const s of sides){
    const p=(a,v,h=.244)=>circlet(at,s*a,v,h);
    for(let i=0;i<20;i++)pearl(p(.256+.056*i,.058,.063),.142,c.relief);
    // Each side carries two large acanthus curls and a smaller return leaf.
    // Draw these on the curved band so the flourishes wrap around the head.
    for(const [start,w,h,base] of [[.246,.44,.376,.559],[.714,.342,.347,.484],[1.115,.266,.358,.505]]){
      const point=(x,y,z)=>p(start+w*x,base+h*y,z);
      const scroll=u=>{
        const t=8.634*u,r=1-u*.921;
        return point(.5-.479*r*cos(t),.907*r*sin(t),.183+.104*u);
      };
      trim(scroll,.144,c.relief,22,6);
      pearl(scroll(1),.201,c.edge);
      line([[.222,.04,.175],[.074,-.645,.176],[.33,-.839,.204],
        [.78,-.654,.215],[1.026,-.034,.159]].map(e=>point(...e)),
        [.045,.158,.169,.157,.026],c.facing,6,13);
      const leaf=(u,v)=>{
        const span=.246*sin(PI*v);
        return point(.69+.312*v+span*cos(TAU*u),.592+.571*v,
          .168+.16*sin(TAU*u)*sin(PI*v));
      };
      k.sheet(8,5,leaf,c.facing,s>0);
    }
  }
}

// Raised almond-shaped mandorla, a tiny face modelled in its own frame,
// robe, crossed legs and folded hands on a lotus plinth.
function amitayus(k,head,detail){
  const {trim,line,pearl}=cast(k,detail);
  const at=head.pose;
  function border(a,b,r=0){
    const width=2.048*(1-.232*cos(a));
    return at(width*sin(a)*b,13.365+3.085*cos(a)*b,7.665-.203*b+r);
  }
  k.sheet(detail?38:12,detail?7:2,(u,v)=>border(TAU*u,v),c.ground);
  k.sheet(detail?38:12,3,(u,v)=>border(TAU*u,1-.07*(1-v),-1.683*(1-v)),
    (u,v)=>tint(c.ground,.583+.397*v),true);
  trim(t=>border(TAU*t,1),.113,c.facing,32);
  if(detail){
    for(let j=0;j<39;j++)pearl(border(TAU*j/39,.929,.02),.121,c.edge);
    trim(t=>border(TAU*t,.859),.075,c.relief,28,4);
    line([at(0,9.36,6.205),at(0,9.83,6.401),at(0,10.185,7.058),at(0,10.726,7.643)],
      [.056,.213,.239,.308],c.facing,7,9);
  }
  const A=at(0,13.674,7.936),B=at(1,13.674,7.936);
  const scale=Math.hypot(B[0]-A[0],B[1]-A[1],B[2]-A[2]);
  sculptFace(k,0,detail,{x:A[0],y:A[1],z:A[2],scale:scale*.116,
    bow:.191,yaw:-.014,roll:0,lod:detail?1:-1});
  k.sheet(detail?28:10,detail?11:4,(u,v)=>{
    const a=u*TAU;
    const r=(.696+.037*cos(13*a+v*3.7))*cos(v*PI*.5);
    return at(r*sin(a),14.674+.734*sin(v*PI*.5),8.051+r*cos(a));
  },c.hair);
  k.oval(...at(0,15.42,8.077),.36,.318,.334,c.ground,0,9);
  pearl(at(0,15.696,8.091),.158,c.edge);
  const torso=profile([[11.773,1.052,.531],[12.258,.93,.578],
    [12.993,1.012,.605],[13.362,.877,.498],[13.569,.406,.397],[13.99,.361,.354]]);
  k.sheet(detail?24:11,detail?14:5,(u,v)=>{
    const a=u*TAU;
    const [y,w,d]=torso(L(11.773,13.99,v));
    const folds=.045*sin(13*v+4*cos(a+.866))*sin(v*PI);
    return at(sin(a)*(w+folds),y,7.875+cos(a)*(d+folds));
  },c.mantle);
  for(const s of sides){
    k.oval(...at(s*.673,11.914,8.076),1.082,.459,.608,c.facing,[0,0,-.143*s],detail?11:6);
    if(!detail)continue;
    line([[.72,13.207,7.911],[.989,12.933,8.099],[1.073,12.429,8.187],
      [.688,12.251,8.489],[.192,12.204,8.659]].map(([x,y,z])=>at(s*x,y,z)),
      [.203,.287,.248,.177,.131],c.facing,8,13);
    k.oval(...at(s*.164,12.25+.054*s,8.657),.347,.142,.179,c.skin,0,8);
    trim(t=>at(s*(.174+.613*t),12.893+.457*t,8.513-.264*t),.062,c.edge,7,4);
  }
  if(detail)for(let j=-3;j<=3;j++){
    const x=j*.392;
    k.oval(...at(x,11.426+.1*x*x,8.093-.205*x*x),.345,.163,.259,c.relief,[0,0,j*.157],7);
  }
}

export function diadem(k,head,detail){
  sweptHair(k,head,detail);
  chasing(k,head,detail);
  amitayus(k,head,detail);
}
