import {cos,sin,PI,TAU,S,L,mix,smooth as G} from './gold-craft.js';
import {cast,alloy as c} from './guanyin-tools.js';
import {circlet,diadem} from './guanyin-diadem.js';
import {tint} from './mesh.js';

// The headcloth rolls over the diadem in two waves beside the central
// Amitabha. Its scalloped edge and the small recess underneath can be seen
// against the sky in the photographs taken from the Longwan terrace.

function hood(k,head,detail){
  const {trim}=cast(k,detail);
  const turn=1.192;
  function dome(theta,v){
    const f=cos(theta),a=Math.acos(f);
    const t=v*PI*.5;
    // H003/H005: the front follows the three scrolls, then opens only
    // over the mandorla. A narrow return joins the fabric to the crown.
    const arch=3.211*G(a,0,.307)+.524*G(a,.555,.179)-.116*G(a,.814,.198);
    const y0=12.65+.284*cos(a*6.21)+.294*cos(2*a)+arch+.138*cos(12*theta)+.059*sin(theta*6);
    const fold=.213*cos(theta*8+1.38*v)+.141*cos(theta*14-.52*v)
      +.083*sin(theta*21+1.91*v)+.157*sin(theta*5-.613*v);
    const radius=7.305+fold-.53*G(a,0,.354);
    // The coif narrows just above the rim before rounding at the top.
    const r=(radius-2.81*sin(t)+.144*sin(PI*v))*cos(t);
    const z=-.037+f*r-.854*sin(t)+.223*sin(2*theta)*cos(t);
    return head.pose(r*sin(theta),L(y0,19.316,sin(t)),z);
  }
  // Silhouette of the coif runs from the shoulders, behind both ears,
  // over the skull and up to the smooth domed apex of the head cloth.
  const shroud=(u,v)=>{
    const d=u<.5?1:-1;
    const b=Math.min(u,1-u)*2;
    const low=44.1+10.95*sin(b*PI*.7)+7.23*sin(b*PI*2+.56);
    const y=L(low,91,v);
    const edge=.554+.491*S(y,64,81)+.041*sin(v*7.94);
    const a=(u-.5)*(TAU-2*edge)+PI;
    const s=S(y,63,80),t=S(y,58,74);
    const shoulder=G(y,66.62,5.164)*G(cos(a),-.087,.611);
    const w=L(15.874,7.811,s)+.889*sin(t*PI)+.745*shoulder;
    const face=10.337+5.92*(1-t)+.75*sin(5.14*v);
    const r=1.16*cos(6*a+.111*y)+.414*cos(16*a+.089*y)+.17*sin(27*a+v*9);
    const seam=.576*G(b,.073,.026)-.31*G(b,.109,.031)+.37*G(b,.144,.036);
    const off=(1-S(y,82,89))*((1-.721*s)*(1-.335*shoulder)*r+seam);
    const front=Math.max(0,cos(a));
    const x=(w+off)*sin(a)+d*.161*front;
    const z=(face+off)*cos(a)+(6.334+2.836*v)-(5.81-3.94*t)*(1-t)*front;
    const p=[x,y,z];
    return mix(p,dome(turn+(TAU-2*turn)*u,0),S(v,.682,1));
  };
  k.sheet(detail?76:18,detail?39:9,shroud,(u,v)=>tint(c.mantle,.967+.109*cos(u*57+v*2)));
  // Meet both the crown band and the hood at their real contours. Wrap the
  // cloth all the way around the crown to preserve the rounded silhouette.
  const rim=(u,v)=>{
    const a=(2*u-1)*turn;
    const b=circlet(head.pose,a,.909,.029);
    const p=mix(b,dome(a,0),v);
    p[1]-=.109*sin(PI*v);
    return p;
  };
  k.sheet(detail?44:12,4,rim,(u,v)=>tint(c.die,.737+.424*v));
  k.sheet(detail?76:18,detail?21:8,(u,v)=>dome(turn+(TAU-2*turn)*u,v),c.mantle);
  k.sheet(detail?44:12,detail?21:8,(u,v)=>dome((2*u-1)*turn,v),c.mantle);
  trim(t=>rim(t,1),.165,c.facing,37);
  if(detail)trim(t=>dome((2*t-1)*turn,.028),.065,c.relief,33,4);
  for(const edge of [0,1]){
    k.sheet(3,5,(u,v)=>mix(rim(edge,1-v),shroud(edge,1-.154*v),u),c.ground,edge===0);
    trim(v=>shroud(edge,v),.266,c.facing,27);
    if(detail){
      trim(v=>shroud(.011+edge*.978,v),.108,c.relief,29);
      trim(v=>shroud(.023+edge*.954,v),.079,c.facing,25);
    }
  }
  trim(u=>shroud(u,0),.216,c.facing,35);
}
export function coronet(k,head,detail){
  diadem(k,head,detail);
  hood(k,head,detail);
}
