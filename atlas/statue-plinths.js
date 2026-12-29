import {PI,TAU,sin,cos,sides,metal as g,stroke,span,petals} from './gold-craft.js';
import {lotus} from './guanyin.js';
import {dais} from './dizang-lotus.js';
import {staff} from './dizang-staff.js';
import {tablet,gates} from './putuo-terrace.js';

const stone=0xc5bdb1,chalk=0xebe2cc,wall=0xb8ada0,slate=0x887e71,gap=0x473731;
// H004/006/007. The post capitals, framed panels and curled stone
// brackets are repeated around the square deck. Hidden bays are inferred.
function parapet(k,detail,y,z,n,half=z){
  const pitch=2*half/n;
  k.block(0,y+.241,z,2*half+.45,.482,.57,stone);
  k.block(0,y+2.21,z,2*half+.5,.27,.38,chalk);
  for(let j=0;j<=n;j++){
    const x=-half+j*pitch;
    k.block(x,y+1.294,z,.42,2.53,.493,chalk);
    if(detail){
      k.block(x,y+2.49,z,.58,.16,.58,stone);
      k.oval(x,y+2.779,z,.271,.329,.27,chalk,0,11);
      k.oval(x,y+3.051,z,.147,.117,.148,stone,0,8);
      k.block(x,y+.354,z,.714,.52,.738,stone);
    }
    if(j===n)continue;
    const cx=x+pitch*.5;
    k.block(cx,y+.898,z,pitch-.24,1.32,.326,stone);
    if(!detail)continue;
    k.block(cx,y+1.582,z,pitch-.28,.14,.392,chalk);
    for(const s of sides){
      k.block(cx,y+.958,z+s*.167,pitch-.679,.827,.061,wall);
      const d=pitch*.406;
      const band=span(10,t=>[cx+d*(2*t-1),y+2.067-.36*sin(PI*t)**2,z+.02]);
      if(s===1)stroke(k,band,.116,stone,5,11);
      k.oval(cx,y+.944,z+s*.199,.327,.209,.064,stone,0,8);
      for(const o of sides)k.oval(cx+.539*o,y+.961,z+s*.2,.407,.101,.057,stone,[0,0,o*.269],8);
    }
  }
}

function bay(k,detail,x,y,z,door=false){
  const w=door?5.07:3.84, h=door?9.91:6.72;
  k.block(x,y+.5*h,z,w,h,.206,gap);
  for(const side of sides){
    k.block(x+side*(w/2+.37),y+h*.5,z+.247,.767,h+.14,.76,stone);
    k.block(x+side*(w/2+.37),y+.427,z+.323,.958,.84,1.112,chalk);
    k.block(x+side*(w/2+.37),y+h-.191,z+.327,1.062,.76,1.1,chalk);
  }
  k.block(x,y+h+.341,z+.297,w+1.98,.852,1.347,stone);
  k.block(x,y-.09,z+.251,w+1.83,.48,1.124,stone);
  const hue=door?0x743f2c:slate;
  for(let j=-2;j<=2;j++)k.block(x+j*w/5,y+h*.505,z+.14,.108,h,.118,hue);
  if(detail)for(let j=0;j<9;j++)k.block(x,y+h*(j+.5)/9,z+.153,w,.101,.116,hue);
  if(door){
    k.block(x,y+2.06,z+.221,w-.08,4.02,.104,0x793c25);
    for(const s of sides){
      k.block(x+s*w*.248,y+2.16,z+.303,w*.423,3.24,.114,0x9a5034);
      k.ring(x+s*.41,y+3.82,z+.437,.249,.058,g.silk,0,11,4);
    }
  }
}

export function putuoBase(k,detail){
  const deck=32.68; // the circular drums take the remaining height to 13 m
  k.part('普陀 · 石砌台基与围栏',()=>{
    // A lower court with three arched openings and a setback upper
    // hall. The inscription runs right-to-left across uninterrupted stone.
    for(const [y,h,w,d,z,c] of [[0,1.29,87.94,73.44,5.29,slate],[1.29,11.43,86.06,71.2,5.21,wall],
      [12.72,.395,86.84,71.87,5.31,slate],[13.115,.985,87.27,72.91,5.48,stone],
      [14.1,.388,87.26,72.86,5.51,chalk],[14.488,.787,56.1,52,-2,wall],[15.275,14.38,53.28,50.44,-2,stone],
      [29.655,1.026,54.12,51.19,-2,wall],[30.681,.534,55.23,52.12,-2,slate],
      [31.215,.96,56.01,53.23,-2,stone],[32.175,.505,56.21,53.51,-2,chalk]]){
      k.block(0,y+h/2,z,w,h,d,c);
    }
    k.block(0,6.587,44.3,36.4,13.174,7.7,wall);
    k.block(0,13.82,44.3,37.4,1.334,8.27,stone);
    gates(k,detail,48.31);
    tablet(k,detail,23.83,23.32);
    k.place([0,0,47.94],1,()=>parapet(k,detail,14.488,0.01,9,18.17));
    for(const s of sides){
      k.place([39.45*s,0,41.49],1,()=>parapet(k,detail,14.488,0,2,3.85));
      k.place([42.85*s,0,5.45],1,()=>parapet(k,detail,14.488,0,18,35.41),s*PI*.5);
    }
    k.place([0,0,-30.41],1,()=>parapet(k,detail,14.488,0,21,42.72),PI);
    if(detail){
      for(let j=1;j<11;j++){
        const y=15.275+1.303*j;
        k.block(0,y,23.226,53.21,.033,.029,0xada69b);
        for(let b=-4;b<=4;b++)k.block(b*5.72+(j%2?2:0),y-.647,23.226,.031,1.281,.026,0xada69b);
      }
    }
    for(let q=0;q<4;q++)k.place([0,0,-2],[1,1,1],()=>{
      const side=q%2!==0,w=side?26.64:25.22;
      parapet(k,detail,deck,side?27.54:26.26,14,side?26.22:27.51);
      if(q)for(let b=-3;b<=3;b++)bay(k,detail,b*6.17,19.07,w+.04);
      for(const s of sides){
        const x=s*(side?23.12:24.46);
        k.block(x,22.45,w+.155,1.681,14.347,.371,chalk);
        if(detail)for(let j=0;j<9;j++)k.block(x,16.052+1.593*j,w+.361,1.721,1.562,.124,stone);
      }
      if(detail)for(let j=-13;j<=13;j++)k.block(j*1.82,29.381,w+.316,.856,.745,1.037,stone);
    },q*PI*.5);
    k.revolve([[32.53,13.28],[33.32,13.29],[33.59,12.65],[34.22,12.54],[34.74,12.05],
      [38.17,12.03],[38.56,12.51],[39.38,12.54],[39.411,.01]],(u,v)=>v<.35?wall:chalk,detail?80:23);
    if(detail)for(const h of [33.38,34.66,38.21])k.ring(0,h,0,h===33.38?12.95:12.21,.084,slate,[PI/2,0,0],80,6);
  });
  k.part('普陀 · 仰莲',()=>k.place([0,1300/33,0],[.687,200/(33*12),.687],()=>lotus(k,detail)));
}

export function dayuanBase(k,detail,scale,foot){
  // H052 shows a broad inverted rank beneath two belts of convex petals.
  k.part('地藏 · 仰覆莲与束腰',()=>{
    const y=foot*.321;
    k.revolve([[0,17.17],[.35,17.29],[.48,16.95],[1.64,16.52],[3.12,15.06],[4.31,14.09],[5.31,13.92],[5.38,.018]],g.brass,detail?82:22);
    petals(k,detail,0,y+.43,0,13.923,2.184,4.72,detail?27:16,0,true);
    k.place([0,y,0],[.872,(foot-y)/12,.872],()=>dais(k,detail));
    if(detail)for(const [h,r] of [[.34,17.14],[4.94,15.32],[5.31,15.27]]){
      k.ring(0,h,0,r,.127,g.raised,[PI/2,0,0],91,7);
    }
  });
  k.part('地藏 · 锡杖',()=>k.place([0,foot-12*scale,0],scale,()=>staff(k,detail)));
}
