import {Color} from 'three';
import {silk,metal} from './palace-sculpt.js';

const {PI,sin,cos,abs,pow}=Math,tau=2*PI,sides=[-1,1];
const gold=0xe1a452,brass=0xa16731,rose=0xe2ac92,pearl=0xf6dab3;
const range=(n,fn)=>Array.from({length:n+1},(_,j)=>fn(j/n));

// Place each cuff along its actual forearm. The hem and the woven borders
// below all come from the same pleat function, including the shadowed folds.
function sleeve({tube,oval,surface},s,[x,y,z],cloth,trim,skin,grip){
  const elbow=[.381*s,1.11,.048];
  const cuff=[x+.034*s,y-.027,z-.067];
  const seam=[.281*s,1.427,.018];
  tube(cloth,[[.179*s,1.485,0],seam,elbow,cuff],[.105,.141,.124,.132,.128],silk,18,18);
  const edge=(u,v)=>{
    const a=u*tau,fall=(.5-.5*cos(a))**1.9;
    const r=.127+.019*sin(v*PI)+.005*sin(6*a);
    return [
      cuff[0]+s*(r*sin(a)+(.31-abs(x))*(1-v)*.45),
      cuff[1]+r*cos(a)-.244*fall-.084*(1-v),
      cuff[2]+v*.052-.128*(1-v)-fall*.057+.013*sin(5*a)
    ];
  };
  surface((u,v)=>v<.708?cloth:trim,32,7,edge,silk);
  for(const v of [.75,1])tube(v===1?gold:brass,range(24,u=>edge(u,v)),v===1?.007:.005,metal,5,33);
  // Dark turned-in lining and a separate under-sleeve at the wrist.
  surface(0x172e38,32,3,(u,v)=>{
    const q=edge(u,1);
    return [q[0]+v*(x-q[0]),q[1]+v*(y-q[1]),q[2]+v*(z-.148-q[2])];
  },silk);
  tube(pearl,[cuff,[x,y,z]],[.083,.071],silk,13);
  oval(skin,x,y,z,.058,.049,.078,-s*.33,0,14);
  if(grip==='upright'){
    for(let j=0;j<4;j++){
      const dy=.041-.025*j;
      tube(skin,[[x+s*.03,y+dy,z+.012],[x+s*.046,y+dy,z+.045],
        [x+s*.015,y+dy-.008,z+.066],[x-s*.021,y+dy-.013,z+.052]],
        [.013,.013,.012,.004],0,7,8);
    }
    tube(skin,[[x-s*.021,y-.014,z+.018],[x-s*.04,y+.014,z+.039],[x-s*.017,y+.055,z+.043]],
      [.021,.016,.007],0,7,9);
  }else{
    const dir=grip==='support'?-1:1;
    for(let j=0;j<4;j++){
      const dx=(.036-j*.023)*s,span=.05-.018*abs(j-1.35);
      tube(skin,[[x+dx,y,z+.034],[x+dx-.007*s,y+.035*dir,z+.065],
        [x+dx-.018*s,y+.045*dir,z+.085+span*.34],
        [x+dx-.024*s,y+.009*dir,z+.081+span*.58]],
        [.012,.011,.01,.006,.003],0,7,8);
    }
    tube(skin,[[x-s*.039,y,z+.011],[x-s*.068,y+.01*dir,z+.046],
      [x-s*.082,y+.026*dir,z+.074]],[.019,.016,.007],0,7,8);
  }
}

export function robe(g,id,colour,arms){
  const {form,tube,oval,band,surface}=g,elder=id==='turtle',flute=id==='flute';
  const trim=elder?0x194151:flute?0x712942:id==='lady'?0x2b416f:0x265758;
  const skin=elder?0x74875a:rose,cloth=new Color(colour),sheen=new Color();
  const highlight=new Color(elder?0x93b279:flute?0xd78862:0x7cd9d0);
  const skirt=(a,v,d=.0)=>{
    const pleat=.048*cos(14*a+.74*v)+.009*sin(28*a+.76*v);
    const r=1+pleat*(1-v*.864);
    const f=pow(1-v,1.29);
    const w=.233+.199*f+(elder?.049:.0)*v;
    return [(w*r+d)*sin(a),.051+1.075*v+.021*f*cos(6*a),((.174+.183*f)*r+d)*cos(a)];
  };
  surface((u,v)=>sheen.copy(cloth).lerp(highlight,.17*(1-v)).multiplyScalar(.9+.11*cos(14*u*tau+.74*v)),
    84,17,(u,v)=>skirt(u*tau,v),silk);
  for(const v of [.048,.083])surface(v>.05?brass:gold,84,2,(u,t)=>skirt(u*tau,v+t*.011,.004),metal);
  form(colour,[[.99,elder?.307:.269,.221],[1.115,elder?.282:.24,.181],[1.31,.277,.196],
    [1.397,.291,.194],[1.51,.311,.158],[1.55,.254,.133],[1.596,.133,.12],[1.642,.103,.097]],48,silk,.031);
  form(skin,[[1.535,.116,.093],[1.646,.096,.084],[1.727,.116,.088]],22);
  form(trim,[[1.047,.294,.218],[1.096,.284,.206],[1.153,.281,.197]],48,silk);
  for(const s of sides){
    const hem=(u,v)=>skirt(s*(.07+.57*u+.047*sin(v*5)),.035+v*.958,.007);
    surface((u,v)=>u>.91||u<.063?brass:trim,18,13,hem,silk,0,true);
    for(const edge of [0,1])tube(gold,range(20,u=>hem(edge,u)),.006,metal,5,25);
    const vine=range(34,v=>hem(.478+.25*sin(v*PI*6),v*.826+.058));
    tube(brass,vine,.0042,metal,5,37);
    for(let i=0;i<5;i++){
      const v=.13+.139*i;
      const p=hem(.49+.234*sin(v*PI*6),v);
      oval(i%2?pearl:gold,...p,.013,.037,.012,s*(i%2?.52:-.51),metal,7);
    }
    const collar=[[s*.118,1.606,.023],[s*.122,1.537,.127],
      [s*.056,1.429,.186],[-s*.067,1.317,.208],[-s*.189,1.176,.144]];
    tube(pearl,collar,[.026,.041,.036,.034,.019],silk,11,15);
    tube(trim,collar.map(([x,y,z])=>[x+s*.037,y,z+.007]),[.035,.043,.04,.038,.021],silk,10,15);
    tube(gold,collar.map(([x,y,z])=>[x+s*.048,y,z+.048]),.006,metal,5,15);
    sleeve(g,s,arms[s>0?1:0],colour,trim,skin,
      id==='lady'?'support':s>0&&elder||s<0&&id==='fan'?'upright':'hold');
  }
  for(const [y,w,d] of [[1.049,.295,.219],[1.152,.283,.198]])band(gold,0,y,0,w,d,.007);
  oval(brass,0,1.102,.216,.084,.078,.023,0,metal,16);
  oval(0x207568,0,1.106,.237,.053,.056,.023,0,metal,16);
  oval(0x97d8bb,-.012,1.121,.257,.009,.012,.006,0,metal,10);
  for(let i=0;i<14;i++){
    const a=tau*i/14;
    oval(i%2?gold:pearl,.07*cos(a),1.105+.064*sin(a),.228,.011,.012,.012,0,metal,7);
  }
}
