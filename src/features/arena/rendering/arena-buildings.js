// Geometry for the two optional fields. Generated only on entry and batched by
// the same PBR material bank as the village. Building heights include the ridge.
import {box,cut,origin,quad,tri,rod,tint} from '../../../world/graphics/model.js';
const half=Math.PI/2;
const steel=0x38464a,ivory=0xe4d8b9,slate=0x5e645e;
function house(w,h,d,i,industrial){
  const e=h-(industrial?1.04:.94),col=industrial?0x8b9993:0xd5ae99;
  box(0,e/2,0,w,e,d,col,industrial?'plaster':'brick');
  box(0,.32,0,w+.06,.64,d+.06,0x9b9389,'rock');
  box(0,e-.17,0,w+.16,.27,d+.16,industrial?steel:ivory,'grain');
  const side=d*.5+.3,span=w*.5+.32;
  for(const s of [-1,1]){
    const z=d*.5*s;
    const r=s*side;
    quad([-s*span,e,r],[s*span,e,r],[s*span,h,0],[-s*span,h,0],industrial?0x657579:0x918478,
      industrial?'plaster':'slateTile',span*1.35,side*.7);
    box(0,e-.065,r,span*2,.13,.13,industrial?steel:0x633b2b,'timber');
    for(const sign of [-1,1]){
      const x=sign*w*.5;
      if(s>0)tri([x,e,sign*d*.5],[x,e,-sign*d*.5],[x,h,0],col,'plaster');
      box(x,e/2,z,e*.047,e,.23,industrial?steel:ivory,'grain');
      rod([x,e+.03,r],[x,h+.03,0],.083,industrial?steel:slate,.083,7);
    }
    if(industrial){
      const c=i%2?1:-1;
      box(2*c,1.95,z+s*.035,6,3.9,.11,0x405457,'plaster');
      for(let k=0;k<15;k++)box(2*c,k*.25+.16,z+s*.114,5.75,.19,.065,0x7e8c87,'grain');
      box(2*c,4.08,z+s*.33,7,.12,.85,0xa49066,'timber');
      for(const k of [-1,1]){
        box(-4*c+k*.86,3.7,z+s*.07,1.54,.88,.12,steel,'plaster');
        box(-4*c+k*.86,3.7,z+s*.16,.07,.95,.1,ivory);
      }
    }else{
      const door=i%2?0x783424:0x724831;
      box(0,1.29,z+s*.038,1.85,2.58,.12,0x372820,'timber');
      for(const sign of [-1,1]){
        box(sign*.43,1.26,z+s*.119,.79,2.32,.067,door,'timber');
        box(sign*.95,1.3,z+s*.146,.14,2.6,.14,ivory,'slab');
        box(sign*.2,1.32,z+s*.178,.06,.28,.09,0xc59758);
        for(let u=2.02;u<w*.5-.48;u+=2.48){
          const cx=sign*u;
          box(cx,1.98,z+s*.027,1.4,1.6,.12,0x242b28,'smoked');
          for(let k=-2;k<=2;k++)box(cx+k*.28,1.98,z+s*.11,.043,1.54,.046,0x79533a,'timber');
          for(const j of [-1,1])box(cx,1.98+j*.71,z+s*.115,1.52,.134,.183,ivory,'grain');
          box(cx,2.1,z+s*.117,1.35,.052,.06,0x926c46,'timber');
        }
      }
      box(0,2.62,z+s*.13,2.08,.2,.25,ivory,'slab');
      box(0,2.88,z+s*.23,2.5,.108,.67,slate,'grain');
      box(0,3,z+s*.14,2.22,.1,.41,slate,'slateTile');
    }
  }
  rod([-span,h,0],[span,h,0],.134,industrial?steel:0x744334,.134,8);
  if(!industrial)for(const s of [-1,1]){
    rod([s*(span-.65),h,0],[s*(span+.2),h+.34,0],.145,0x884731,.074,9);
    rod([s*(span+.2),h+.34,0],[s*(span+.45),h+.65,0],.077,0xbd8350,.02,8);
  }
}
function cargo(w,h,d,i){
  const rows=h>4?2:1;
  for(let j=0;j<rows;j++){
    const cy=(j+.5)*h/rows,ink=[0x396476,0x9b4635,0x46796c,0xb08344,0x647e86,0x833e32][(i*5+j*3)%6];
    box(0,cy,0,w-.05,2.54,d-.12,ink,'plaster');
    for(const s of [-1,1]){
      const z=(d*.5-.034)*s,x=(w*.5-.036)*s;
      for(let k=-w*.5+.22;k<w*.5-.12;k+=.304)
        box(k,cy,z,.11,2.34,.07,tint(ink,1.18),'grain');
      for(const a of [-1,1]){
        box(0,cy+a*1.225,z,w,.14,.095,tint(ink,.85),'timber');
        box(x,cy,a*(d*.5-.071),.15,2.6,.15,steel,'grain');
        box(x,cy,a*.56,.09,2.34,1.065,tint(ink,.87),'plaster');
        for(const k of [.21,.91])rod([x+s*.081,cy-1.13,a*k],[x+s*.081,cy+1.13,a*k],.035,0xbdbcb0,.035,6);
        for(const k of [-.76,.76])box(x+s*.065,cy+k,a*.55,.052,.065,1.15,steel);
      }
      box(x+s*.098,cy+.51,.49,.03,.36,.44,0xe4c16b,'plaster');
      box(-w*.33,cy+.43,z+s*.045,1.3,.52,.032,ivory,'plaster');
      for(let k=-2;k<=2;k++)box(-w*.33+k*.2,cy+.43,z+s*.067,.083,k%2?.31:.18,.014,ink);
    }
  }
}
function pier(h){
  box(0,.61,0,2.4,1.22,2.4,0x82796d,'rock');
  box(0,h/2,0,1.97,h,1.97,0xa66b35,'plaster');
  for(const s of [-1,1]){
    for(const a of [-1,1])box(s*1.01,h/2,a*1.01,.31,h,.31,0xc98a39,'grain');
    for(let i=0;i<4;i++)box(0,i*.42+1.38,s*1.018,2,.21,.056,i%2?steel:0xdaa144);
  }
}
export function buildCover(p,index){
  const w=Math.max(p.w,p.d),d=Math.min(p.w,p.d),h=p.h;
  origin(p.x,p.y,p.z,p.d>p.w?half:0);
  switch(p.kind){
    case 'house':case 'hangar':house(w,h,d,index,p.kind==='hangar');break;
    case 'brick':
      box(0,h*.48,0,w,h*.96,d,0xc4937c,'brick');
      box(0,.29,0,w+.035,.58,d+.035,0x91857b,'rock');
      box(0,h-.19,0,w+.1,.155,d+.08,ivory,'slab');
      box(0,h-.056,0,w+.24,.13,d+.26,slate,'slateTile');
      for(const s of [-1,1]){
        const x=s*(w*.5-.16);
        box(x,h*.5,0,.31,h,d+.09,0xbeb3a3,'grain');
        box(x,h+.044,0,.47,.108,d+.26,slate,'rock');
      }
      break;
    case 'well':
      cut(0,h*.5,0,w-.18,h,d-.18,0x907e6a,'rock',.1);
      cut(0,h-.17,0,w,.34,d,0xb3ad9e,'slab',.04);
      cut(0,h,0,w-.4,.034,d-.4,0x2d4744,'rock',.012);break;
    case 'cargo':cargo(w,h,d,index);break;
    case 'pier':pier(h);break;
    case 'concrete':
      cut(0,.23,0,w,.46,d,0xaba397,'rock',.061);
      cut(0,.5*h+.1,0,w-.17,h-.2,d*.62,0x928d80,'plaster',.068);
      for(let i=.36;i<w-.18;i+=.77)box(i-w*.5,h-.19,0,.38,.23,d*.63,0xe2af4a,'grain');
      break;
  }
}

export function buildPlaza(x,y,z,plan){
  const wharf=plan.id==='wharf',w=plan.wide,d=plan.deep;
  origin(x,y,z);
  // A tiled terrace follows the retaining wall. The playable plane is y=0.
  box(0,-7.13,0,2*w+1.6,14,2*d+1.6,0x7f7a70,'rock');
  for(let u=-w;u<w;u+=4)for(let v=-d;v<d;v+=4){
    const a=Math.min(4,w-u),b=Math.min(4,d-v);
    const light=.82+.12*(Math.sin(u*44+v*26)*.5+.5);
    const lane=!wharf&&(Math.abs(u+2)<=3||Math.abs(v+2)<=3);
    box(u+a/2,-.093,v+b/2,a,.186,b,tint(wharf?0xaaa799:lane?0xbfb4a1:0xb6aa94,light),wharf?'road':lane?'slab':'pave');
  }
  for(const [u,v,l,angle] of [[0,d,2*w,0],[0,-d,2*w,0],[-w,0,2*d,half],[w,0,2*d,half]]){
    origin(x+u,y,z+v,angle);
    const rim=wharf?1.08:2.27;
    box(0,rim/2,0,l,.999*rim,.41,wharf?0x797773:0xb19a86,wharf?'plaster':'brick');
    box(0,rim,0,l+.21,.13,.59,slate,wharf?'grain':'slateTile');
    for(let a=-l*.5;a<l*.5;a+=4){
      box(a,rim*.51,0,.38,rim+.08,.55,wharf?steel:ivory,'grain');
      if(wharf){
        rod([a,rim,0],[a,rim+1.24,0],.068,steel,.065,6);
        for(const step of [.4,1.14])rod([a,rim+step,0],[a+4,rim+step,0],.044,0xcca44e,.044,6);
      }else if((a+l*.5)%12===0){
        rod([a,rim,0],[a,rim+2.65,0],.046,0x745039,.039,6);
        box(a,rim+1.76,0,.62,1.25,.046,0x9e4732,'plaster');
        for(const j of [-1,1])box(a,rim+1.76+j*.43,0,.62,.071,.055,0xd3ad69);
      }
    }
  }
  origin(x,y,z);
  if(wharf){
    for(const s of [-1,1]){
      for(const u of [4.8,21.8,28,44.8,50.8])for(let v=-48;v<48;v+=4)
        box(u*s,.006,v,.15,.012,2.45,0xe6c377,'grain');
      const v=16*s;
      box(0,8.57,v,64,.88,2.26,0xb57435,'plaster');
      for(const j of [-1,1]){
        box(0,10.93,v+j*1.06,64,.22,.22,0xa96935,'grain');
        for(let k=-32;k<32;k+=4){
          rod([k,9,v+j],[k+2,10.96,v+j],.092,0xc48438,.092,6);
          rod([k+2,10.96,v+j],[k+4,9,v+j],.092,0xc48438,.092,6);
        }
      }
      const c=s*12;
      box(c,9.99,v,3.2,1.82,3.9,0x485660,'plaster');
      box(c,10.17,v,3.24,.7,3.94,0x27343b);
      for(const k of [-1,1])rod([c+k*.67,8.2,v],[c+k*.45,6.4,v],.043,0x363634,.043,6);
      box(c,6.31,v,1.15,.24,.43,0xd8a437,'grain');
    }
  }else{
    for(const side of [-1,1]){
      for(let k=-d+1;k<d-1;k+=2)box(side*3.85,.009,k,.31,.018,1.98,0x887b66,'grain');
      for(let k=-w+1;k<w-1;k+=2)box(k,.01,side*3.9,1.98,.02,.32,0x94826d,'grain');
    }
  }
  origin();
}
