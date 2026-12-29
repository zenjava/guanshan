// Front elevations were measured against the temple's 18-metre figure
// and its 2.65 × 2.4 m face. The proportional forward lean is particularly
// clear in the two photographs taken from the side of the headland.
import {cloth} from './gold-fabric.js';
import {tint} from './mesh.js';
import {profile,cos,sin,S,smooth,PI,TAU,abs,L,max} from './gold-craft.js';
import {cast,alloy as c} from './guanyin-tools.js';

const bodySection=profile([
  [0,12.3,9.4,-1.7],[1.27,12.6,9.65,-1.66],[6,11.38,8.61,-1.2],
  [15,10.45,7.1,-.08],[24,10.07,6.86,1.16],[36,10.86,7.36,2.51],
  [46,10.41,7.37,3.55],[52,9.96,7.09,4.46],[58,10.74,7.66,4.95],
  [63,11.24,7.55,5.51],[68,11.8,6.55,6.15],[70.4,11.7,6.02,6.4],
  [72.11,10.05,5.58,6.83],[73.78,6.12,4.8,7.32],[75.03,4.93,4.33,7.62],
  [77.61,4.48,4.27,7.78],[80.92,4.15,3.94,7.88]
]);
function fold(a,y){
  const front=max(0,cos(a));
  const s=a+.046*cos(y*.113+a*3)+.036*sin(a*7+y*.078);
  const streak=.385*cos(12*s+2)+.194*sin(18*s-.57)+.146*cos(6*s-.264*y);
  const drape=.47*sin(1.22*(y+10.5*cos(a*.92)))+.185*sin(2.47*y+25*cos(a));
  const legs=1-S(y,35,53);
  const cowl=S(y,18,34)*(1-S(y,58,63))*front;
  return legs*(streak-.74*smooth(a,0,.163)+.45*cos(a*5)*front)
    +drape*cowl+(1-cowl)*streak*.246*(1-S(y,52,64));
}
const skin=(a,y,r=0,isClose=true)=>{
  const [,w,d,z]=bodySection(y);
  // The three folds under the chin are part of the figure's flesh. Ease
  // them into the back of the neck and let each arc sag towards the chin.
  const ny=y+.54*cos(a)+.072*sin(2*a);
  const rolls=y>71&&y<79&&isClose ? S(cos(a),-.62,.66)*(
    .194*smooth(ny,73.22,.515)-.139*smooth(ny,73.79,.198)
    +.213*smooth(ny,74.47,.491)-.138*smooth(ny,75.04,.176)
    +.173*smooth(ny,75.63,.462)-.116*smooth(ny,76.17,.197)) : 0;
  const offset=r+(isClose?fold(a,y)+rolls:.141*sin(a*11)*(1-S(y,65,71)));
  return [(w+offset)*sin(a),y,z+(d+offset)*cos(a)];
};

// Raised transverse folds traverse the front, bend around the abdomen and
// then disappear under the sleeve. Radial offset, height and hanging thread
// positions are sampled from the same cloth rather than floating rings.
function cowl(k,close){
  const {trim,blossom}=cast(k,close);
  const hem=(a,y,r=0)=>skin(a,y,r,close);
  const trimRows=[[57.44,9.35,.92],[55.87,9.05,1.08],[53.46,8.74,1.12],
    [45.8,2.21,.84],[43.3,3.39,.97],[41.05,4,.94],
    [33.76,6.21,.96],[31.41,7.17,1.14],[25.02,9.36,1.2],[22.21,9.72,1.15]];
  for(let i=0;i<trimRows.length;i++){
    if(!close&&i%2)continue;
    const [y,arc,r]=trimRows[i];
    const pt=(u,t)=>{
      const a=(u-.5)*2.7;
      const h=y+arc*abs(a/1.35)**(i<3?2.12:2.4)+.29*sin(a*4+i*.57);
      const depth=L(-.104,r+.37*sin(t*PI)-.45*t,S(t,0,.205)*(1-S(t,.78,1)));
      return hem(a,h+t*(2.66+.423*sin(a*3+.91*i)),depth);
    };
    k.sheet(close?28:12,close?6:2,pt,(u,v)=>tint(i<3?c.facing:c.mantle,.73+.39*sin(v*2.65)));
    if(close)trim(t=>pt(t,.235),i===0?.244:.173,c.relief,23);
    if(close&&i===4){
      // Rolled brocade band beneath the hand: six-lobed flowers chase
      // around the abdomen between the two raised selvages.
      trim(t=>pt(t,.701),.124,c.relief,28);
      for(let j=-4;j<=4;j++){
        const fig=(x,y,z)=>{
          const a=.5+.069*j+x*.0298,theta=(a-.5)*2.7;
          const q=pt(a,.475+.218*y);
          q[0]+=(z+.12)*sin(theta);
          q[2]+=(z+.12)*cos(theta);
          return q;
        };
        blossom(fig,.873,6);
        trim(t=>fig(1.144*(2*t-1),.707*sin(TAU*t),.101),.081,c.edge,11,4);
      }
    }
  }
}

function necklace(k){
  const {trim,pearl,blossom}=cast(k,true);
  const medallion=(method,w,links=5)=>{
    const [x,y,z]=method(.5);
    blossom((a,b,d)=>[x+a,y+b,z+d+.12],w,8);
    for(let i=0;i<links;i++)pearl([x,y-w*(1+i*.242),z+.17],w*(i===links-1?.21:.133));
    k.oval(x,y-(1.38+links*.242)*w,z+.21,.224*w,.424*w,.219*w,c.relief,0,8);
  };
  function thread(level,sag,r,half,beads,rad,curve=0){
    const fn=t=>{
      const a=(t-.5)*2*half;
      const l=abs(2*t-1);
      const y=level+sag*l**1.74+curve*(1-cos(a*4));
      return skin(a,y,r);
    };
    trim(fn,rad*.51,c.relief,30);
    for(let i=0;i<beads;i++){
      const t=(i+.5)/beads;
      pearl(fn(t),rad*(i%4===0?1.27:1),i%5===0?c.facing:c.relief);
    }
    return fn;
  }
  // The broad ornament around the collar is flanked by two swags with
  // short suspended tassels. The longest central pendant rests on the chest.
  thread(69.66,3.55,.405,1.26,41,.255);
  // Scrolls are embossed on an articulated pendant plate. Its scalloped
  // points follow the convex chest rather than occupying a flat plane.
  const collar=(u,v)=>{
    const a=(2*u-1)*.758,b=abs(a/.758);
    const h=L(64.25+4.02*b**1.32+.23*cos(31*a),68.25+1.21*b*b,v);
    return skin(a,h,.223+.17*sin(PI*v)+.085*cos(37*a));
  };
  k.sheet(39,8,collar,(u,v)=>tint(c.ground,.716+.279*sin(PI*v)));
  for(const t of [0,1])trim(u=>collar(u,t),.11,c.relief,29);
  for(const sign of [-1,1])for(let j=0;j<3;j++){
    const p=u=>{
      const a=1.79*TAU*u;
      const x=.5+sign*(.101+.128*j+.077*cos(a)*(1-u));
      const pt=collar(x,.52+.41*(1-u)*sin(a));
      pt[2]+=.196;
      return pt;
    };
    trim(p,.083,c.relief,13);
    pearl(p(1),.167,c.edge);
  }
  const lower=thread(65.13,6.15,.55,1.05,33,.279);
  thread(64.07,5.99,.56,1.04,33,.174);
  medallion(lower,1.15,11);
  for(const s of [-1,1]){
    const side=u=>skin(s*(.23+u*.67),68.9+1.3*u-1.61*sin(PI*u),.709);
    trim(side,.153,c.relief,16);
    for(let j=0;j<13;j++)pearl(side((j+.5)/13),.204,c.relief);
    for(const t of [.16,.56,.92]){
      const [x,y,z]=side(t);
      const length=11-Math.round(5*t);
      for(let i=0;i<length;i++)pearl([x,y-.354*i,z+.113*i],.197);
      k.oval(x,y-.354*length-.445,z+.113*length,.226,.62,.23,c.facing,0,7);
    }
  }
  for(const [y,s,e,h] of [[38.24,5.01,1.88,.99],[36.28,6.23,1.91,1.06],[27.64,9.36,1.82,1.10]]){
    const a=thread(y,s,e,h,40,.228,.15);
    if(y!==38.24)medallion(a,1.15);
  }
}

function hemPanels(k,close){
  const {trim}=cast(k,close);
  for(const side of [-1,1]){
    const panel=(u,v)=>{
      const a=.54+.25*sin(PI*v)-.119*v+2.57*u;
      const v0=1.41+9.32*(1-u)**6+.92*sin(19*u);
      const y=L(v0,46.94,v);
      const drag=1-S(y,8,32);
      const lift=1.41+.32*sin(9*a+.072*y)+.55*sin(6*a-.099*y)+drag*2.21*sin(a)**2;
      const p=skin(a*side,y,lift,close);
      p[2]-=(1+3.48*drag)*sin(a)**2;
      p[1]=max(.374,p[1]+.88*sin(a*4.2+side)*drag);
      return p;
    };
    cloth(k,close?36:10,close?28:6,panel,([x,y,z])=>[x*.691,y+.16,bodySection(y)[3]*.31+z*.69],
      (u,v)=>tint(c.mantle,.73+.23*cos(54*u+v*2)+.102*v),side<0,.126);
    trim(t=>panel(0,t),.251,c.relief,26);
    if(close){
      trim(t=>panel(.028,t),.149,c.facing,26);
      trim(t=>panel(t,0),.211,c.relief,32);
    }
  }
}
// Beneath the short hood is a second hanging panel. The folds converge
// between the shoulders and open behind the feet, which is most visible
// from the stairway side and when flying past the rear of the statue.
function backPanel(k,close){
  const {trim}=cast(k,close);
  const train=(u,v)=>{
    const side=2*u-1;
    const y0=1.77+6.76*(1-side*side)+1.23*sin(3*PI*u);
    const y=L(y0,72.34,v),gather=S(y,42,73);
    const a=PI+side*(1.43-.361*gather);
    const [,w,d,z]=bodySection(y);
    const pull=sin(PI*v)*(.71+1.31*(1-gather));
    const seam=TAU*(4*u+v*.36+.095*sin(PI*u));
    const folds=(.574*cos(seam)+.273*sin(2.55*seam)+.205*sin(.52*y+side*5.51))*(1-.55*gather);
    const flare=(1-S(y,8,29))*(1.87+1.34*(1-side*side));
    return [(w+folds+pull+1.67-gather)*sin(a),y,z+(d+3.71+folds+pull+flare-3.94*gather)*cos(a)];
  };
  cloth(k,close?38:14,close?38:7,train,([x,y,z])=>[x*.72,y+.123,bodySection(y)[3]*.51+z*.49],
    (u,v)=>tint(c.skirt,.814+.107*cos(8*PI*u+.331*v)),false,.1);
  trim(u=>train(u,0),.226,c.relief,28);
  if(close){
    trim(u=>train(u,.022),.128,c.facing,28);
    for(const u of [0,1])trim(v=>train(u,v),.163,c.facing,23);
  }
}
export function drapery(k,close){
  const {trim}=cast(k,close);
  const body=(u,v)=>{
    const a=(u-.5)*TAU;
    const low=.72+.36*sin(a*8+.211)*sin(a)**2+.78*max(0,cos(a))**5;
    const h=close ? (v<=.6?L(low,72.15,v/.6):L(72.15,80.92,(v-.6)/.4)) : L(low,80.92,v);
    return skin(a,h,0,close);
  };
  k.sheet(close?70:22,close?135:25,body,(u,v)=>{
    if(v>(close?.49:.73))return c.skin;
    return tint(c.skirt,.84+.10*cos(15*TAU*u+7*v)+.13*v);
  });
  k.sheet(close?70:22,1,(u,v)=>v?[0,.79,0]:body(u,0),c.die);
  trim(u=>body(u,0),.248,c.facing,42);
  // Bare feet in the recess between the pairs of vertical train folds.
  for(const s of [-1,1]){
    const x=3.26*s,z=5.84+.59*s;
    k.oval(x,1.172,z,2.61,1.172,5.31,c.skin,.197*s,close?16:8);
    k.oval(x,2.19,z-1.29,2.08,1.98,2.23,c.skin,0,close?10:6);
    if(close)for(let j=0;j<5;j++){
      const a=x+s*(j*.91-1.11),r=.68-.051*j,d=z+5.32-.112*j*j;
      k.oval(a,.763,d,r,.626,r+.734,c.skin,.139*s,8);
      k.oval(a,1.28,d+.59,r*.625,.104,.467,c.relief,[.31,.14*s,0],7);
    }
  }
  hemPanels(k,close);
  backPanel(k,close);
  cowl(k,close);
  if(close)necklace(k);
}
