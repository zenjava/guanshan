import { MathUtils } from 'three';
import { treasures } from './sky-deity-relics.js';
import { gilt, pearl, satin, sides, tau } from './sky-deity-craft.js';

const { PI, sin, cos, abs }=Math;
const { smoothstep }=MathUtils;

function weapon(p, kit) {
  const { bone, limbs, stroke, profile, egg, leaf, jewel, ring, sash }=p;
  const { id, metal, trim, dark, lining, gem }=kit;
  const x=-.218, y=.772;
  const h=p.weapon=bone(limbs[0].hand,'法器',x,y,0);
  const at=(a,b,c=0)=>[x+a,y+b,c];
  const sleeve=(lo,hi,r,color,r2=r,n=12)=>{
    profile(h,color,[[y+lo,r,r],[y+hi,r2,r2]],{x,n,mat:gilt});
  };
  function ferrule(k,r,c=metal) {
    profile(h,c,[[y+k-.013,r*.79,r*.79],[y+k-.007,r,r],
      [y+k+.007,r,r],[y+k+.013,r*.77,r*.77]],{x,n:12,mat:gilt});
  }
  function fringe(k, length, color) {
    for(let i=0;i<12;i++) {
      const a=tau*i/12;
      stroke(h,color,[at(.021*sin(a),k,.021*cos(a)),
        at(.042*sin(a),k-.057,.042*cos(a)),at(.05*sin(a),k-.109,.048*cos(a)-.018),
        at(.039*sin(a)+.018,k-length+.027*sin(3*a),.054*cos(a)-.066)],
      .008,{n:6,steps:7,depth:.006,start:.53,end:.09,ridges:.21});
    }
  }
  // The thumb side is local +Z in the bind pose. During a swing the
  // weapon turns about the centre of the palm, not the wrist joint.
  sleeve(-.133,.142,.016,dark);
  for(let i=-6;i<=6;i++) sleeve(i*.019-.003,i*.019+.003,.0166,i%3===0?metal:lining);
  for(const k of [-.139,.143]) ferrule(k,.024);
  if(id==='ziya') {
    sleeve(-.205,-.12,.018,metal);
    egg(h,gem,...at(0,-.21),.026,.036,.026,satin,12,8);
    sleeve(.143,.226,.036,metal,.028,8);
    ring(h,metal,at(0,.16),.057,.007,{ry:.034,steps:20});
    jewel(h,gem,at(0,.185,.032),.013,metal,.019);
    // Twenty-one stepped segments of the staff, squared at the tip.
    for(let j=0;j<21;j++) {
      const t=.224+j*.044, r=.029-.00073*j;
      sleeve(t,t+.044,r,j%2?0xbd7432:metal,.72*r,8);
      sleeve(t+.036,t+.043,r*.84,trim,.93*r,8);
    }
    sleeve(1.147,1.225,.019,trim,.0001,6);
    sash(h,'鞭穗',[at(0,-.224),at(-.061,-.289),at(-.091,-.426,-.037),at(-.082,-.535,-.07)],
      .012,lining,metal,{strength:1.6});
    return;
  }
  const spear=id==='nezha', glaive=id==='yang';
  const base=glaive?-.83:spear?-.744:-.652;
  const top=glaive?1.14:spear?1.17:.914;
  const pole=glaive?0x274464:spear?0x8b2527:metal;
  const gauge=glaive?.017:spear?.015:.022;
  sleeve(base,-.132,gauge,pole);
  sleeve(.132,top,gauge,pole);
  for (const k of [base,base+.038,-.317,.308,top-.142,top-.082,top]) ferrule(k,gauge*1.34);
  sleeve(base-.112,base,gauge*.06,trim,gauge*1.29,8);
  if(glaive || spear) {
    fringe(top-.049,spear?.293:.231,spear?0xe72d22:lining);
    sleeve(top-.069,top+.037,.025,metal,.039);
    for(let i=0;i<8;i++) {
      const a=i*tau/8;
      leaf(h,i%2?metal:trim,at(.027*sin(a),top-.068,.027*cos(a)),
        at(.066*sin(a),top+.097,.066*cos(a)),.017,
        {axis:[sin(a),0,cos(a)],rise:.013,depth:.005});
    }
    if(glaive) {
      for(const s of sides) {
        // Backswept lateral tines and a single long, raised central ridge.
        leaf(h,0xc1dbe0,at(0,top),at(.175*s,top+.374),.063,
          {bend:-.076*s,depth:.018,border:trim,vein:true,steps:18});
        leaf(h,metal,at(0,top+.023,.011),at(.17*s,top+.105,.009),.025,
          {bend:.03*s,depth:.009,border:trim});
        stroke(h,0x26465e,[at(.016*s,top+.022,.017),at(.115*s,top+.149,.018),
          at(.162*s,top+.275,.013),at(.171*s,top+.352,.003)],.0044,
        {mat:gilt,start:.09,end:.01,steps:12});
      }
      leaf(h,0xc8e4e7,at(0,top+.017),at(0,top+.658),.063,{
        border:trim,vein:true,depth:.027,steps:22,shape:t=>Math.pow(sin(PI*t),.69)*(1.66-1.37*t),
      });
      leaf(h,0x486a80,at(0,top+.039,.018),at(0,top+.512,.011),.017,
        {depth:.011,rise:.012,steps:15,border:metal,vein:true});
      jewel(h,gem,at(0,top+.087,.036),.015,metal,.032);
    } else {
      for(const s of sides) {
        leaf(h,0xdd4a21,at(.015*s,top+.031),at(.069*s,top+.271),.031,
          {bend:-s*.044,rise:.006,depth:.013,border:metal,steps:12});
        leaf(h,metal,at(.016*s,top+.047),at(.012*s,top+.381),.026,
          {bend:-s*.029,depth:.016,steps:13});
      }
      leaf(h,0xffdd91,at(0,top),at(0,top+.513),.038,
        {border:trim,vein:true,depth:.026,steps:18,shape:t=>Math.pow(sin(PI*t),.77)*(1.71-1.6*t)});
      jewel(h,gem,at(0,top+.103,.026),.017,metal,.037);
    }
  } else {
    // Heavy gold thunder rod with a pierced spool at each end.
    for(const [k,r] of [[base+.122,.055],[top-.047,.088]]) {
      sleeve(k-.103,k+.103,r*.6,0x80512b,r*.6,8);
      for (const f of [-1,1]) ferrule(k+f*.11,r*.89);
      for(let i=0;i<8;i++) {
        const a=i*tau/8;
        stroke(h,metal,[at(r*.47*sin(a),k-.119,r*.47*cos(a)),
          at(r*sin(a),k,r*cos(a)),at(r*.47*sin(a),k+.119,r*.47*cos(a))],
        .011,{mat:gilt,n:7,steps:7});
      }
      jewel(h,gem,at(0,k,r),r*.25,metal,r*.41);
    }
    sleeve(top+.057,top+.279,.056,metal,.008,8);
  }
}

function wings(p,kit) {
  const { bone, stroke, leaf, chest, grid, point }=p;
  const { metal, trim, gem }=kit;
  p.wings=[];
  for(const s of sides) {
    const root=bone(chest,'风雷翼 '+s,s*.122,1.347,-.095);
    const outer=bone(root,'列羽 '+s,s*.546,1.635,-.21);
    p.wings.push({s,root,outer});
    const bind=x=>[root,outer,smoothstep(abs(x),.34,.689)];
    stroke(bind,0x26343d,[[s*.105,1.318,-.094],[s*.273,1.436,-.162],
      [s*.519,1.693,-.237],[s*.803,1.769,-.272],[s*1.108,1.829,-.39]],
    .061,{mat:satin,depth:.041,steps:19,n:10,start:.4,end:.008});
    // Each primary has a convex shaft and two separately shaded vanes.
    // The trailing edge has a shallower barb angle than the leading side.
    const shades=[[0x1e3849,0x254b5a,0x376f79],[0x2f6e72,0x397d7c,0x539188],[0x8eb7a0,0x488177,0x80a588]];
    for(let row=0;row<3;row++) {
      const count=14-row*2;
      for(let i=0;i<count;i++) {
        const t=i/(count-1);
        const x0=.162+.574*t, y0=1.318+.416*t;
        const length=1-.279*row;
        const dx=(.24+.467*t)*length, dy=(-.674+.896*t)*length;
        const scale=.085*(1-.11*row);
        const start=-.234-.095*t+.028*row;
        const color=shades[row][i%3];
        grid(6,12,satin,(u,k,col,j)=>{
          const a=2*u-1;
          const w=scale*Math.pow(sin(PI*k),.64)*(1.38-.79*k);
          const barb=col===0 || col===6 ? .014*sin(j*4.1) : 0;
          const x=x0+k*dx+.052*sin(PI*k)+a*w*dy+.011*i/count;
          const y=y0+k*dy+.053*sin(PI*k)-a*w*dx-.056*row-barb;
          const z=start-.281*k+.011*k*i/count+.034*(1-a*a)*sin(PI*k);
          point(x*s,y,z,bind,color,(.82-.17*a+.12*sin(j*2.9)+.46*(1-k)),k*.63,u*.15);
        });
        const track=[];
        for (let j=0;j<=4;j++) {
          const k=j/4;
          track.push([(x0+k*dx+.052*sin(PI*k)+.011*i/count)*s,
            y0+k*dy+.053*sin(PI*k)-.056*row,start-.281*k+.011*k*i/count+.034*sin(PI*k)+.001]);
        }
        stroke(bind,row===2?metal:0x89b6a6,track,row===2?.0046:.0027,
          {mat:row===2?gilt:satin,start:.56,end:.03,steps:10,n:5});
      }
    }
    for(let j=0;j<7;j++) {
      const t=j/6;
      leaf(bind,j%2?metal:trim,[(.145+t*.373)*s,1.316+.318*t,-.128],
        [(.282+.571*t)*s,1.575+.296*t,-.206],.033,{bend:.027*s,rise:.013,border:metal});
    }
    p.jewel(root,gem,[.314*s,1.535,-.121],.018,metal,.032);
  }
}

function fire(p,kit) {
  const { chest, sash, ring, leaf, bone, limbs, egg }=p;
  const { metal, lining, trim, gem }=kit;
  p.wheels=[];
  for (const l of limbs) {
    const s=l.s, x=.094*s, y=.028, z=.029;
    // The wheels run flat beneath the boot. A small levitation offset of
    // the whole rig keeps the lower hub and the trailing flames airborne.
    const wheel=bone(l.foot,'风火轮 '+s,x,y,z);
    p.wheels.push(wheel);
    for(const r of [.117,.141]) ring(wheel,r>.12?metal:lining,[x,y,z],r,.011,
      {b:[0,0,1],steps:32});
    for(let i=0;i<9;i++) {
      const a=i*tau/9;
      leaf(wheel,i%2?trim:0xe3441c,[x+.102*sin(a),y,z+.102*cos(a)],
        [x+.197*sin(a+.39),y+.028,z+.197*cos(a+.39)],.024,
        {axis:[0,1,0],depth:.008,bend:-.023,steps:6});
    }
    sash(chest,'混天绫 '+s,[[s*.045,1.443,-.052],[s*.221,1.514,-.094],[s*.388,1.558,-.159],
      [s*.529,1.405,-.232],[s*.619,1.126,-.202],[s*.607,.894,-.162],
      [s*.488,.792,-.236],[s*.407,.918,-.401],[s*.562,1.064,-.575],[s*.796,.977,-.728]],
    .044,lining,metal,{steps:60,twist:1.15,phase:1.7*s,strength:1.28,taper:.37});
  }
  const hoop=p.hoop=bone(limbs[1].hand,'乾坤圈',.218,.772,0);
  for(const r of [.229,.251]) ring(hoop,metal,[.218,.532,0],r,.01,{steps:48});
  for(let i=0;i<8;i++) {
    const a=i*tau/8;
    egg(hoop,i%2?gem:trim,.218+.24*sin(a),.532+.24*cos(a),0,.016,.016,.013,gilt,9,6);
  }
}

function vessel(p,kit) {
  const { chest, bone, profile, ring, leaf, egg, sash }=p;
  const { metal, trim, gem, lining }=kit;
  const x=.362, y=1.42, z=.374;
  const bowl=p.bowl=bone(chest,'混元金斗',x,y,z);
  const rows=[[-.068,0],[-.065,.062],[-.051,.073],[-.038,.063],[-.019,.096],
    [.018,.126],[.053,.148],[.061,.14],[.044,.122],[.001,.078],[-.022,0]];
  profile(bowl,metal,rows.map(([h,r])=>[y+h,r,r]),{x,z,n:8,mat:gilt});
  for(const [h,r] of [[-.051,.069],[.018,.122],[.056,.145]]) {
    ring(bowl,trim,[x,y+h,z],r,.007,{b:[0,0,1],steps:8});
  }
  for(let i=0;i<8;i++) {
    const a=i*tau/8;
    leaf(bowl,trim,[x+.061*sin(a),y-.044,z+.061*cos(a)],
      [x+.163*sin(a),y+.089,z+.163*cos(a)],.019,
      {axis:[sin(a),0,cos(a)],rise:.011,steps:8});
    egg(bowl,gem,x+.126*sin(a),y+.024,z+.126*cos(a),.014,.017,.014,satin,10,6);
  }
  egg(bowl,gem,x,y+.095,z,.036,.036,.036,satin,16,10);
  for(const s of sides) {
    sash(chest,'披帛 '+s,[[.064*s,1.447,-.048],[.214*s,1.464,-.082],
      [.365*s,1.443,-.136],[.478*s,1.291,-.167],[.519*s,1.003,-.129],
      [.43*s,.812,-.10],[.381*s,.599,-.181],[.487*s,.408,-.253],[.643*s,.438,-.431]],
    .044,lining,trim,{phase:s*.89,twist:1.29,strength:.89,taper:.32,steps:48});
  }
}

export function regalia(p,kit,withWeapon=true) {
  const { id, metal, trim, gem, lining }=kit;
  if(['ziya','yang','nezha','lei'].includes(id)){
    if(withWeapon)weapon(p,kit);
  }
  else treasures(p,kit);
  if (id==='lei') wings(p,kit);
  if (id==='nezha') fire(p,kit);
  if (id==='yun') vessel(p,kit);
  if(kit.lady&&kit.robe&&id!=='yun'){
    const long=id==='longji', blades=id==='qiong';
    for(const s of sides) {
      const far=s*(blades?.417:long?.592:.511);
      const h=(blades?.45:long?.221:.376)+.063*s;
      p.sash(p.chest,'云纱 '+s,[[s*.052,1.42,-.085],[s*.203,1.473,-.149],
        [far*.731,1.544+s*.044,-.214],[far*.94,1.478+s*.035,-.336],
        [far*1.019,1.308,-.401],[far,.999,-.373],[far*.842,.709,-.356],
        [far*.923,h+.108,-.416],[far*1.104,h,-.524],
        [far*1.231,h+.087,-.671],[far*1.359,h+.185,-.718],[far*1.473,h+.168,-.783]],
      long?.058:blades?.032:.044,lining,trim,{steps:58,twist:1.518,strength:.92,phase:1.14*s,taper:.233});
    }
  }
  if (['yang','jing','wenzhong','huang','deng'].includes(id)) for(const s of sides) {
    p.sash(p.chest,'将旗 '+s,[[.129*s,1.392,-.064],[.149*s,1.31,-.136],
      [.183*s,1.19,-.196],[.221*s,.882,-.253],[.201*s,.622,-.346],
      [.237*s,.417,-.485],[.258*s,.289,-.716]],.132,lining,metal,
    {phase:s*.92,twist:.215,fold:.47,strength:.58,taper:.845});
  }
  if (kit.robe&&id!=='qiong') {
    const lady=kit.lady;
    const halo=p.halo=p.bone(p.chest,'背光',0,1.574,-.27);
    const r=lady?(id==='longji'?.379:.337):.292;
    for (const [offset,gauge] of [[0,.004],[-.023,.0022],[.025,.0018]])
      p.ring(halo,offset?trim:metal,[0,1.574,-.27],r+offset,gauge,{steps:72});
    for(let i=0;i<8;i++) {
      const a=tau*i/8;
      if (lady) {
        p.leaf(halo,metal,[r*sin(a),1.574+r*cos(a),-.268],
          [(r+.069)*sin(a),1.574+(r+.069)*cos(a),-.269],.012,{rise:.009});
        p.egg(halo,i%2?pearl:gem,r*sin(a),1.574+r*cos(a),-.265,.008,.008,.008,satin,8,5);
      } else {
        // Solid and divided bars of the eight trigrams.
        for (let j=0;j<3;j++) {
          const divided=(i & (1<<j))!==0;
          for(const s of sides) {
            const b=a+s*(divided?.018:0), d=a+s*.096, radius=r+.012*(j-1);
            p.stroke(halo,metal,[[radius*sin(b),1.574+radius*cos(b),-.265],
              [radius*sin(d),1.574+radius*cos(d),-.265]],.0031,{steps:1,n:5,mat:gilt});
          }
        }
      }
    }
  }
}
