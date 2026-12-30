import {tint} from '../statues/mesh.js';
const {abs,max,min,PI,ceil}=Math;
export const both=[-1,1],z0=18;
const dark=0x41251b,wood=0x702e20,copper=0xb36f34,jade=0x255450;
const clay=[0xde9b36,0x8b725b,0x565858,0x54585a];
const ridge=[0xb57021,0x89603c,0x787670,0x78766c];

// Each roof is a family of shrinking rectangles. Hip ridges stop at a
// standing gable for the upper storey of the xieshan roofs. Fall-through
// queries invert exactly the same family to find a landing height.
export function canopy(B,contacts,{w,d,y,h,r,s=0,lift=.9,gable=false}){
  const {detail,kind,color,roof}=B,upper=s===0,hip=gable?.5:1;
  const glaze=clay[kind],spine=ridge[kind],tang=kind===3;
  const deck=t=>y+h*(t*.324+.676*t*t);
  const extent=t=>w+(r-w)*min(t/hip,1),depth=t=>d+(s-d)*t;
  const tip=(u,t)=>lift*(u**4)*(1-t)**2.4;
  function point(face,u,t){
    const x=extent(t),z=depth(t),height=deck(t)+tip(u,t);
    if(face===0)return [x*u,height,z0+z];
    if(face===1)return [x,height,z0-z*u];
    if(face===2)return [-x*u,height,z0-z];
    return [-x,height,z0+z*u];
  }
  contacts.push((u,v)=>{
    const x=abs(u),z=abs(v-z0);
    if(x>w||z>d)return -Infinity;
    const t=min(1,(x>r?hip:1.01)*(w-x)/(w-r)||0,(d-z)/(d-s));
    const liftAt=tip(min(x/extent(t),z/max(.001,depth(t))),t);
    return deck(t)+liftAt+(upper&&z<.26?.47:.035);
  });
  const n=detail?36:10,rows=detail?8:4;
  for(let f=0;f<4;f++){
    const side=f%2!==0,span=side?d:w,limit=side?hip:1;
    const tiles=ceil(span/.168);
    const col=(u,t)=>tint(glaze,.92+.11*Math.cos(u*18+f)*Math.sin(11*t)+.16*(1-t));
    roof.sheet(n,rows,(u,t)=>point(f,2*u-1,t*limit),col);
    if(detail){
      const uv=[],run=side?extent:depth,wide=side?depth:extent;
      let dist=0;
      for(let j=0;j<=rows;j++){
        const a=j*limit/rows,b=(j-1)*limit/rows;
        if(j)dist+=Math.hypot(run(a)-run(b),deck(a)-deck(b));
        uv.push([2*wide(a),dist]);
      }
      B.courses.push({cols:n,rows:uv});
    }
    color.sheet(n,1,(u,t)=>{
      const p=point(f,2*u-1,0);p[1]-=.43*(1-t);return p;
    },wood);
    color.sheet(n,1,(u,t)=>{
      const p=point(f,2*u-1,0);
      return [p[0]*(1-.36*t),p[1]-.43+.51*t,z0+(p[2]-z0)*(1-.36*t)];
    },dark,true);
    const line=(t,offset=0)=>{
      const p=point(f,1,t);p[1]+=offset;return p;
    };
    const rim=[];
    for(let i=0;i<=rows;i++)rim.push(line(hip*i/rows,.108));
    const edge=point(f,1,0);
    if(detail){
      color.path(rim,.195,spine,7,11);
      color.path([0,.018,.047,.11,.19].map(t=>line(t,.13+.63*(1-t/.19)**4)),.13,spine,6,8);
      const lip=Array.from({length:17},(_,i)=>point(f,i/8-1,0));
      color.path(lip,.093,spine,6,32);
      const drip=lip.map(([x,Y,z])=>[x,Y-.345,z]);
      color.path(drip,.055,tang?copper:jade,5,32);
      // End-discs and exposed underside rafters are localized to the eave;
      // the curved surface itself uses a repeating cover/pan relief map.
      const outX=[0,1,0,-1][f],outZ=[1,0,-1,0][f];
      for(let i=0;i<tiles;i++){
        const [x,Y,z]=point(f,(2*i+1)/tiles-1,0);
        const a=[x+outX*.045,Y-.073,z+outZ*.045],b=[x+outX*.175,Y-.073,z+outZ*.175];
        color.pole(a,b,.106,glaze,5);
        if(i%3===0)color.pole([x,Y-.37,z],[x*.76,Y-.16,z0+(z-z0)*.76],.076,copper,5);
      }
      if(!tang){
        for(let i=0;i<(upper?5:3);i++){
          const [x,Y,z]=line(.043+i*.031,.316);
          color.rock(x,Y,z,.154,.231,.145,spine);
          color.rock(x,Y+.19,z,.091,.097,.09,copper);
        }
      }
      color.pole([edge[0],edge[1]-.4,edge[2]],[edge[0],edge[1]-.99,edge[2]],.022,dark,5);
      color.pole([edge[0],edge[1]-1.12,edge[2]],[edge[0],edge[1]-.87,edge[2]],.14,copper,7,.071);
    }else{
      for(let i=1;i<rim.length;i++)color.pole(rim[i-1],rim[i],.165,spine,4);
    }
  }
  if(!upper)return;
  if(gable)for(const side of both){
    color.sheet(10,5,(u,t)=>{
      const a=hip+t*(1-hip);
      return [r*side,deck(a)+tip(u*2-1,a),z0+depth(a)*(2*u-1)];
    },kind===2?0x9b3922:0xa55624,side<0);
    color.block(side*r,deck(hip),z0,.46,.4,2*depth(hip),wood);
    if(detail){
      for(const sign of both){
        const line=[];
        for(let j=0;j<9;j++){
          const t=hip+(1-hip)*j/8;
          line.push([r*side,deck(t)+tip(1,t),z0+depth(t)*sign]);
        }
        color.path(line,.22,spine,6,8);
      }
      for(let k=-3;k<=3;k++){
        const v=depth(hip)*k/4,t=1-abs(v)/d,b=deck(hip),H=deck(t)-b;
        color.block((r+.04)*side,b+.5*H,z0+v,.184,H,.16,wood);
      }
      color.oval((r+.18)*side,deck(hip)+.79,z0,.13,.52,.52,copper,0,8);
    }
  }
  color.block(0,y+h+.232,z0,r*2+.38,.52,.54,spine);
  color.block(0,y+h+.53,z0,r*2+.56,.126,.68,glaze);
  for(const side of both){
    const x=side*r,Y=y+h+.43;
    color.block(x,Y+.18,z0,.58,.81,.76,spine,[0,0,.28*side]);
    if(detail){
      // Paired inward-facing ridge-end ornaments, taller on the Tang hall.
      const H=tang?1.62:1.32;
      color.path([[x-side*.71,Y-.21,z0],[x,Y+.31,z0],[x+side*.11,Y+.54*H,z0],
        [x-side*.33,Y+H*.86,z0],[x-side*.72,Y+H,z0]],.26,spine,8,10);
      color.oval(x-side*.28,Y+.31,z0,.42,.31,.48,spine,0,8);
      for(const end of both)color.oval(x-side*.36,Y+.35,z0+.45*end,.11,.11,.076,copper,0,6);
    }
  }
}

// Bracket sets are built at the column heads rather than painted across
// the fascia. Projecting arms change span and rotate at the corners.
export function bracket(B,x,y,z,turn,k=1){
  const {color,kind}=B,tang=kind===3;
  const tone=tang?0x81432b:0x246259;
  const sn=Math.sin(turn),cs=Math.cos(turn);
  const cube=(a,b,c,w,h,d,col)=>color.block(x+k*(a*cs+c*sn),y+k*b,z+k*(c*cs-a*sn),w*k,h*k,d*k,col,turn);
  cube(0,-1.34,0,.87,.32,.86,wood);
  for(let j=0;j<3;j++){
    const a=.49+j*.284,Y=-1.06+j*.315;
    cube(0,Y,.18*j,1.98*a,.18,.28,j===1?wood:tone);
    cube(0,Y+.087,.069+j*.23,.29,.24,.91+.46*j,j===2?dark:wood);
    for(const u of both)cube(a*u,Y+.146,.19*j,.234,.18,.31,tang?copper:0xc69246);
    cube(0,Y+.07,.55+j*.456,.32,.16,.13,tang?0x5c281b:0xe3b25a);
  }
}

export function board(B,titleWidth,y,z,region='board'){
  const w=titleWidth,h=w*.247;
  B.color.block(0,y,z,w+.24,h+.21,.21,0x7f3f19);
  if(B.detail){
    B.panel(region,0,y,z+.114,w,h);
    for(const side of both){
      B.color.block(0,y+side*(h*.5+.051),z+.077,w+.21,.073,.16,0xca8a37);
      B.color.block(side*(w*.5+.05),y,z+.08,.07,h+.05,.159,0xca8a37);
    }
  }
}
