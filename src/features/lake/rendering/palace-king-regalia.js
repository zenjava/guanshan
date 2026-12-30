import * as T from 'three';
import {metal,silk,light,fiber} from './palace-sculpt.js';

const {PI,sin,cos,min,max,exp,abs}=Math,TAU=PI*2,S=[-1,1];
const gold=0xe9b95d,brass=0xc38338,teal=0x187577,jade=0x6eaa96,peacock=0x185d70,
  sapphire=0x11455d,navy=0x102d42,silkRed=0x9f302d,ivory=0xd3ce9b;
const points=(n,get)=>Array.from({length:n+1},(_,i)=>get(i/n));
const bell=x=>exp(-x*x);
const ease=x=>{const t=min(1,max(0,x));return t*t*(3-2*t)};

// The hem, embroidered waves and hanging panels are sampled from the actual
// drape. The cloth gathers around the belt and stretches over two knees.
function drape(a,v,r=0){
  const x=sin(a),z=cos(a),front=max(0,z),fold=ease((v-.729)/.271);
  const knee=bell((abs(x)-.507)/.333)*bell((v-.819)/.152)*front;
  const crease=.046*sin(11*a+1.73*v+.81*sin(v*PI*2))+.027*sin(17*a-2.19*v);
  const pleat=crease*(1-.79*v)+.035*sin(a*5+3*v)*front;
  const width=1.063-.105*v-.214*fold,depth=.965-.073*v-.347*fold;
  const y=1.253+1.855*v+(.031*sin(a*7)+.019*sin(a*11))*(1-v)+.091*knee;
  return [x*(width+pleat+r),y,.616-.054*v-.506*fold+z*(depth+pleat+r+.171*knee)];
}
function train(g){
  const dark=new T.Color(0x0d324e),cyan=new T.Color(0x1b6175),tint=new T.Color();
  g.surface((u,v)=>tint.copy(dark).lerp(cyan,.484+.28*cos(11*TAU*u+1.91*v)+.163*sin(17*TAU*u-2.17*v)),
    84,26,(u,v)=>drape(TAU*u,v),silk);
  for(const s of S){
    g.oval(navy,s*.561,1.271,1.426,.251,.164,.424,-s*.047,0,15);
    g.oval(brass,s*.565,1.229,1.684,.244,.071,.209,0,metal,13);
    const panel=(u,v,r=0)=>drape(s*(.265+.059*sin(v*PI)+.16*(u-.5)),.229+.73*v,.026+r);
    g.surface((u,v)=>u<.19||u>.81||v<.1?gold:silkRed,8,16,(u,v)=>panel(u,v),silk,0,true);
    for(let j=1;j<5;j++){
      const v=j/5;
      g.tube(gold,points(11,u=>panel(.5+.26*cos(u*TAU),v+.042*sin(TAU*u),.009)),.009,metal,5,12);
    }
    const [x,y,z]=panel(.5,0);
    g.oval(gold,x,y,z,.099,.122,.043,0,metal,11);
    g.oval(jade,x,y,z+.032,.073,.102,.03,0,metal,11);
    for(let i=-2;i<=2;i++)g.tube(i%2?gold:silkRed,[[x+i*.023,y-.062,z],[x+i*.027,y-.157,z+.04],
      [x+.036+i*.026,y-.274-.012*cos(i),z+.057]],[.009,.014,.003],silk,5,5,(a,b)=>.024*b);
  }
  for(const v of [.036,.073,.199])g.surface(v===.073?brass:gold,84,1,
    (u,t)=>drape(u*TAU,v+.013*t,.016),metal);
  for(let i=-7;i<=7;i++){
    const a=i*.206;
    g.surface((u,v)=>v===0?gold:teal,8,3,(u,v)=>{
      const wave=.086+.104*sin(PI*u)*(1-.571*v);
      return drape(a+(u-.5)*.205,wave,.014);
    },metal,0,true);
    g.tube(gold,points(8,u=>drape(a+(u-.5)*.205,.096+.079*sin(PI*u),.023)),.01,metal,5,8);
  }
}

function fingers(g,s,h){
  const x=1.101*s;
  const palm=(u,v)=>{
    const a=u*TAU,w=.144+.083*sin(v*PI*.837);
    return [x+sin(a)*w,h+.013*v*s+cos(a)*(.112+.027*sin(v*PI)),.977+.47*v];
  };
  g.surface((u,v)=>v<.157?0x367374:jade,20,8,palm);
  g.oval(jade,x,h+s*.014,1.407,.211,.117,.087,0,0,14);
  // Each finger curls around its own two phalangeal joints. The lifted
  // palm cradles the pearl, the other rests over the throne's arm.
  for(let j=0;j<4;j++){
    const a=(j-1.5)*.103,q=x+s*a,k=[.316,.362,.345,.283][j];
    const path=[[q,h,1.352],[q+s*.18*a,h+s*.026,1.48],
      [q+s*.33*a,h+s*.094,1.462+k*.641],[q+s*.43*a,h+s*.177,1.465+k*.86],
      [q+s*.38*a,h+s*(.231-.023*abs(j-1)),1.463+k*.864]];
    g.tube(j%2?0x70ac9d:jade,path,[.072,.062,.054,.039,.022],0,9,12);
    const [X,Y,Z]=path[4];
    g.tube(ivory,[[X,Y-.033*s,Z+.016],[X,Y+.012*s,Z+.017],[X-.01*s,Y+.049*s,Z]],
      [.024,.021,.003],fiber,7,7);
    if(j===2){
      g.oval(gold,q+s*.24*a,h+.047*s,1.576,.065,.062,.034,0,metal,10);
      g.oval(teal,q+s*.24*a,h+.091*s,1.601,.03,.03,.027,0,metal,8);
    }
  }
  g.tube(jade,[[x-s*.114,h,1.123],[x-s*.226,h+.03,1.22],
    [x-s*.288,h+(s>0?.162:-.076),1.34],[x-s*.261,h+(s>0?.264:-.104),1.443]],
    [.099,.081,.061,.028],0,11,12);
  for(let j=-1;j<=1;j++){
    g.tube(0x418b80,points(6,u=>palm((j*.16+u*.17+.413),.547-.053*sin(PI*u))),
      .006,0,5,6);
  }
}
function sleeve(g,s,raised){
  const h=s>0?3.258:3.073;
  const line=new T.CatmullRomCurve3([[s*.61,4.031,0],[s*.944,3.741,.069],[s*1.141,3.366,.203],
    [s*1.167,h,.47],[s*1.116,h,.793],[s*1.101,h,1.093]].map(p=>new T.Vector3(...p)));
  const path=line.getPoints(26),xAxis=new T.Vector3(1,0,0);
  const frames=path.map((p,i)=>{
    const t=path[min(i+1,26)].clone().sub(path[max(0,i-1)]).normalize();
    const n=t.clone().cross(xAxis).normalize();
    return [n.clone().cross(t),n];
  });
  // The rim is the turned-in end of the sleeve. It follows the very
  // same section as the elbow so that no opening can show at the wrist.
  const at=(u,j,shrink=0)=>{
    const a=TAU*u,p=path[j],[q,n]=frames[j],v=j/26;
    const pleat=.029*sin(a*7+v*3)*sin(v*PI)+.011*sin(a*12-v*2)*sin(v*PI);
    const r=.364+.038*sin(PI*v)+pleat-.078*ease((v-.52)*3)+.034*ease((v-.89)*11)-shrink;
    const x=r*sin(a),y=r*cos(a)*(1+.097*sin(v*PI));
    return [p.x+q.x*x+n.x*y,p.y+q.y*x+n.y*y,p.z+q.z*x+n.z*y];
  };
  g.surface((u,v,j)=>j===20||j===24||j===26?brass:j===25?silkRed:j>20?teal:
    sin(u*TAU*7+v*3)>.66?peacock:sapphire,26,26,(u,v,j)=>at(u,j),silk);
  g.surface((u,v)=>v<.573?brass:navy,26,3,(u,v)=>at(u,26,v*.251),metal);
  for(const j of [20,24,26])g.tube(gold,points(26,u=>at(u,j,-.008)),.014,metal,5,26);
  for(let i=0;i<9;i++){
    const a=(i+.5)/9;
    g.tube(gold,[at(a-.049,22,-.008),at(a,23,-.012),at(a+.049,22,-.008)],.009,metal,5,5);
  }
  fingers(s>0?raised:g,s,h);
}
function shoulder(g,s){
  // Overlapping lacquer lamellae turn from the raised collar over the
  // deltoid. Scalloped lips, notches and inlays describe their thickness.
  for(let j=0;j<3;j++){
    const plate=(u,v)=>{
      const a=u*TAU,r=.334+.144*v-.023*j;
      return [s*(.874+j*.073+sin(a)*r),4.347-j*.155-v*.174-.137*sin(a)
        +.102*sin(PI*v)+.039*cos(6*a)*v-.029*j*v,.011+r*cos(a)*1.059];
    };
    if(j===0)g.surface(peacock,24,3,(u,v)=>{
      const [x,y,z]=plate(u,0);
      return [s*.874*(1-v)+x*v,4.393*(1-v)+y*v,z*v];
    },metal);
    g.surface((u,v)=>v===1?brass:j%2?sapphire:teal,32,5,plate,metal);
    g.tube(j===1?brass:gold,points(32,u=>plate(u,1)),.023,metal,6,32);
    for(let i=-1;i<=2;i++){
      const u=i/8;
      g.tube(brass,points(6,v=>plate(u,v)),.011,metal,5,6);
      g.oval(j===0?gold:jade,...plate(u,.887),.036,.03,.034,0,metal,8);
    }
  }
}
function collar(g,s){
  const at=(u,v)=>{
    const k=sin(v*PI);
    return [s*(.379+.201*u)*(1-v**1.77)+s*.046*k,
      4.443-.687*v-.143*u*v,.133+.541*(1-(1-v)**2)-.082*u*k];
  };
  g.surface(u=>u<.16||u>.84?brass:u<.471?silkRed:teal,12,17,at,silk,0,true);
  for(const u of [0,.47,1])g.tube(gold,points(17,v=>at(u,v)),u===.47?.012:.019,metal,6,17);
  for(let j=1;j<7;j++){
    const v=j*.109;
    g.tube(gold,[at(.516,v),at(.716,v+.039),at(.813,v)],.009,metal,5,6);
  }
}
export function royalRobes(body,lower,raised){
  const {form,oval,band,tube}=body;
  train(lower);
  form(sapphire,[[2.752,.799,.511,.131],[2.991,.763,.526,.084],[3.256,.708,.461,.051],
    [3.57,.778,.514,.035],[3.916,.926,.564,.014],[4.15,.933,.521,-.034],[4.315,.693,.463,-.041],
    [4.444,.463,.326,-.047],[4.631,.319,.291]],52,silk,.046);
  oval(jade,0,4.474,0,.344,.338,.309,0,0,16);
  band(silkRed,0,3.082,.073,.769,.553,.084,silk);
  for(const y of [3.001,3.162])band(brass,0,y,.073,.772,.553,.019);
  for(let i=-5;i<=5;i++){
    const a=i*.279;
    oval(i?gold:0x4be1cd,.764*sin(a),3.086,.084+.56*cos(a),.069,.075,.042,0,i?metal:light,9);
  }
  oval(navy,0,3.521,.593,.324,.318,.079,0,silk,18);
  for(const s of S){
    sleeve(body,s,raised);shoulder(body,s);collar(body,s);
    const spiral=points(22,u=>{
      const a=u*5.148,r=.307-u*.243;
      return [s*(r*cos(a)+.052*u),3.521+s*r*sin(a),.674];
    });
    tube(gold,spiral,[.012,.028,.009],metal,6,22);
  }
  oval(0x43cfb7,0,3.521,.677,.065,.065,.032,0,metal);
}
