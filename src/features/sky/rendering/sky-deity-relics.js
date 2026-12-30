import { gilt, pearl, satin, sides, tau } from './sky-deity-craft.js';

const { PI, sin, cos }=Math;

// The local shaft runs along +Y through the closed palm. Its orientation is
// solved after both wrist joints, independently on the two sides.
function grip(p,kit,s,name) {
  const { bone,limbs,profile,egg,ring }=p;
  const { dark,metal,lining,gem,trim }=kit;
  const x=s*.218,y=.772;
  const node=bone(limbs[s<0?0:1].hand,name,x,y);
  if(s<0)p.weapon=node;
  else p.second=node;
  function at(u,h,z=0){return [x+u,y+h,z]}
  function turned(color,sections,n=10) {
    profile(node,color,sections.map(([h,r])=>[y+h,r,r]),{x,n,mat:gilt});
  }
  function collar(h,r=.023,color=metal) {
    turned(color,[[h-.014,r*.71],[h-.009,r],[h+.008,r],[h+.014,r*.78]]);
  }
  turned(dark,[[-.146,.015],[.139,.015]]);
  for(let j=-5;j<=5;j++)ring(node,j%3?lining:trim,at(0,.022*j),.0153,.00196,{b:[0,0,1],n:4,steps:10});
  collar(-.131);
  collar(.136);
  egg(node,gem,...at(0,-.152),.019,.029,.019,satin,9,6);
  return {node,at,turned,collar};
}

function sword(p,kit,s,pair) {
  const { metal,trim,gem,id }=kit;
  const { node,at,turned,collar }=grip(p,kit,s,pair?'霜华双剑 '+s:'佩剑');
  const h=pair?.814:id==='deng'?.887:1.022;
  turned(metal,[[.106,.018],[.137,.027],[.141,.038],[.159,.036],[.214,.019]]);
  for(const dir of sides) {
    p.leaf(node,metal,at(0,.129),at(dir*.136,.198),.027,
      {bend:.029*dir,depth:.012,rise:.006,border:trim});
    p.leaf(node,trim,at(0,.139,.012),at(dir*.069,.222,.018),.016,
      {bend:-dir*.012,depth:.01});
  }
  const shape=t=>Math.max(0,1-.39*t-.61*Math.pow(t,11));
  p.leaf(node,0xc4dce7,at(0,.175),at(0,h),.032,
    {depth:.009,steps:19,border:trim,shape});
  p.leaf(node,pair?0x2d7b99:0x6f6a61,at(0,.181,.009),at(0,h-.102,.004),
    .007,{depth:.0015,steps:16,shape});
  p.jewel(node,gem,at(0,.151,.039),.014,metal,.019);
  collar(-.158,.022,trim);
  p.sash(node,'剑穗 '+s,[at(0,-.164),at(-s*.032,-.197),at(-s*.066,-.258,.031),
    at(-s*.08,-.367,.074)],.012,kit.lining,metal,{strength:1.45,steps:14});
}

function whip(p,kit,s) {
  const { metal,trim,dark,gem }=kit, twin=kit.id==='wenzhong';
  const {node,at,turned,collar}=grip(p,kit,s,twin?'雌雄金鞭 '+s:'神鞭');
  turned(dark,[[.121,.028],[.168,.051],[.211,.038],[.24,.026]]);
  for(let j=0;j<8;j++){
    const a=j*tau/8;
    p.leaf(node,metal,at(.026*sin(a),.127,.026*cos(a)),
      at(.064*sin(a),.231,.064*cos(a)),.024,{axis:[sin(a),0,cos(a)],rise:.014});
  }
  const count=twin?11:14;
  for(let j=0;j<count;j++){
    const h=.213+j*.05,r=.033-.00112*j;
    turned(j%2?metal:0xb77730,[[h,r],[h+.017,r*.912],[h+.05,r*.699]],8);
    collar(h+.006,r*1.032,j%3?metal:trim);
  }
  const end=.213+count*.05;
  turned(trim,[[end,.013],[end+.077,.003]],8);
  p.jewel(node,gem,at(0,.177,.049),.018,metal,.023);
}

function staff(p,kit) {
  const { metal,trim,lining,dark,gem }=kit;
  const spear=kit.id==='huang';
  const {node,at,turned,collar}=grip(p,kit,-1,spear?'蘸金枪':'镔铁棍');
  const low=spear?-.789:-.646,high=spear?.984:.831;
  turned(spear?0x834327:dark,[[low,.018],[-.135,.015]]);
  turned(spear?0x854423:dark,[[.129,.016],[high,.018]]);
  for(const v of [low,low+.044,low+.105,.266,high-.103,high-.044,high])collar(v,.024);
  turned(metal,[[low-.089,.002],[low-.013,.019],[low,.022]],8);
  if(!spear){
    turned(metal,[[high-.108,.032],[high-.096,.048],[high+.025,.042],[high+.051,.001]],8);
    const coil=p.bone(p.limbs[1].hand,'捆仙绳',.218,.772);
    p.rope=coil;
    for(let i=0;i<5;i++)p.ring(coil,i%2?metal:trim,[.218,.617,.012*i],.089+.004*sin(i),.008,
      {ry:.155,steps:24,wave:.003,count:5});
    p.sash(coil,'绳梢',[[.218,.474,.025],[.292,.423,.024],[.228,.367,-.073],
      [.171,.208,-.078]],.009,lining,metal,{strength:.94,steps:12});
    return;
  }
  for(let i=0;i<13;i++){
    const a=tau*i/13;
    p.stroke(node,i%3?lining:0xd54921,[at(.015*sin(a),high,.015*cos(a)),
      at(.051*sin(a),high-.083,.05*cos(a)),at(.063*sin(a),high-.186,.063*cos(a)-.015),
      at(.066*sin(a)-.03,high-.267+.04*sin(3*a),.056*cos(a)-.088)],.0096,
    {start:.23,end:.023,depth:.007,steps:11});
  }
  p.leaf(node,trim,at(0,high-.033),at(0,high+.529),.051,
    {shape:t=>Math.pow(sin(PI*t),.68)*(1.694-t*1.62),border:metal,vein:true,depth:.018,steps:17});
  for(const s of sides)p.leaf(node,metal,at(0,high),at(s*.109,high+.207),.034,
    {bend:-s*.042,rise:.012,depth:.014,border:trim,steps:10});
  p.jewel(node,gem,at(0,high+.056,.027),.013,metal,.029);
}

// Floating relics are animated bones in the same mesh. Home offsets are
// relative to the chest so a turn or kneeling animation never loses them.
function charm(p,name,x,y,z,speed=.83) {
  const node=p.bone(p.chest,name,x,y,z);
  p.charm={node,origin:node.position.clone(),speed};
  return node;
}

function pagoda(p,kit) {
  const {metal,trim,gem}=kit;
  const x=.382,y=1.255,z=.342;
  const root=charm(p,'玲珑宝塔',x,y,z,.348);
  const rows=(color,sections,warp)=>p.profile(root,color,sections.map(([h,r])=>[y+h,r,r]),{x,z,n:16,mat:gilt,warp});
  rows(metal,[[-.026,0],[-.021,.128],[-.004,.13],[.013,.116]]);
  for(let i=0;i<7;i++){
    const h=i*.065,r=.116-i*.0094;
    rows(0x8d3625,[[h,r*.66],[h+.044,r*.641]]);
    rows(i%2?metal:0xd99e43,[[h+.038,r*.692],[h+.041,r],[h+.048,r],[h+.071,r*.601]],
      (q,s,c,t,j)=>{if(j===1||j===2)q.y+=.0045*(1+cos(t*8))});
    for(let j=0;j<8;j++){
      const a=tau*j/8;
      const at=(k,f)=>[x+r*k*sin(a),y+h+f,z+r*k*cos(a)];
      p.stroke(root,trim,[at(.659,.001),at(.659,.044)],.0052,{steps:1,n:5,mat:gilt});
      p.egg(root,trim,...at(.986,.045),.0044,.009,.0044,gilt,6,4);
    }
  }
  rows(metal,[[.456,.043],[.498,.014],[.53,.003]]);
  p.egg(root,gem,x,y+.529,z,.018,.022,.018,satin,12,8);
}

function fireBell(p,kit) {
  const {metal,gem,trim}=kit;
  const x=.378,y=1.291,z=.339,node=charm(p,'九龙神火罩',x,y,z);
  const rows=[[-.041,.168],[-.036,.184],[-.015,.18],[.006,.148],[.146,.108],[.192,.072],[.212,.01]];
  p.profile(node,0x8d361c,rows.map(([a,r])=>[y+a,r,r]),{x,z,n:36,mat:gilt});
  for(const [h,r] of [[-.032,.184],[.002,.153],[.152,.108],[.194,.075]])
    p.ring(node,metal,[x,y+h,z],r,.0061,{b:[0,0,1],steps:36});
  for(let i=0;i<9;i++){
    const a=i*tau/9;
    const at=(t,h,r)=>[x+r*sin(a+t),y+h,z+r*cos(a+t)];
    p.stroke(node,metal,[at(0,.174,.094),at(.182,.132,.122),at(-.087,.089,.139),
      at(.046,.031,.162),at(.216,.031,.178),at(.223,.074,.164)],
    .0116,{mat:gilt,n:7,steps:16,start:.01,ridges:.14});
    p.egg(node,i%2?gem:trim,...at(.223,.077,.164),.016,.017,.017,gilt,9,6);
    p.leaf(node,trim,at(.223,.08,.164),at(.201,.104,.19),.006,
      {axis:[sin(a),0,cos(a)],steps:5});
  }
  p.ring(node,metal,[x,y+.221,z],.043,.0073,{steps:26});
  p.jewel(node,gem,[x,y+.219,z],.02,metal,.027);
}

function shears(p,kit) {
  const {metal,gem,trim}=kit;
  const x=.405,y=1.473,z=.333,node=charm(p,'金蛟剪',x,y,z,.32);
  p.shears=[];
  for(const s of sides){
    const blade=p.bone(node,'蛟 '+s,x,y,z);
    p.shears.push({s,blade});
    const at=(w,h,d=0)=>[x+s*w,y+h,z+d];
    p.ring(blade,metal,at(-.066,-.147,.012*s),.054,.011,{ry:.072,steps:24});
    p.stroke(blade,metal,[at(-.081,-.078),at(-.019,-.067),at(.005,.004),at(.041,.066)],.016,
      {mat:gilt,steps:11});
    p.leaf(blade,trim,at(-.018,-.023,.012*s),at(.106,.343,.012*s),.031,
      {bend:.027*s,depth:.009,border:metal,vein:true,steps:16});
    p.leaf(blade,metal,at(.039,.038),at(.129,.167),.021,{bend:-.016*s,steps:8});
  }
  p.jewel(node,gem,[x,y,z+.026],.024,metal);
}

function pearls(p,kit){
  const {metal,gem}=kit;
  const stone=kit.id==='deng',dragon=kit.id==='longji';
  const x=.384,y=dragon?1.407:stone?1.421:1.434,z=.336;
  const node=charm(p,stone?'五色神石':dragon?'四海瓶':'定海神珠',x,y,z,0);
  const colors=[0x62dcc8,0xe95e55,0xf2c257,0xebeff5,0x33579c];
  const count=stone?5:dragon?3:24,orbits=stone?1:dragon?1:3;
  p.orbits=[];
  for(let j=0;j<orbits;j++){
    const spin=p.bone(node,'星轨 '+j,x,y,z),r=stone?.147:dragon?.171:.172-.022*j;
    p.orbits.push({spin,j});
    for(let i=0;i<count/orbits;i++){
      const a=i*orbits*tau/count,u=x+r*sin(a),v=y+r*cos(a);
      const color=stone?colors[i]:dragon?0xc3f7ff:[gem,0xabf5dc,0x77bbe3][j];
      const d=stone?.039:dragon?.016:.023;
      p.egg(spin,color,u,v,z,d,d*1.09,d,satin,12,7);
      p.egg(spin,pearl,u-.33*d,v+.39*d,z+.856*d,.161*d,.161*d,.12*d,satin,7,4);
      if(stone)p.ring(spin,metal,[u,v,z],d*1.08,.0031,{b:[0,0,1],steps:18});
    }
  }
  if(dragon){
    const rows=[[-.12,.008],[-.108,.061],[-.095,.069],[-.066,.089],[0,.081],[.042,.038],
      [.084,.024],[.108,.043],[.126,.039],[.129,0]];
    p.profile(node,0xc5e5f3,rows.map(([h,r])=>[y+h,r,r]),{x,z,n:24,mat:satin});
    for(const [h,r] of [[-.102,.069],[.063,.034],[.103,.042]])p.ring(node,metal,[x,y+h,z],r,.005,{b:[0,0,1],steps:24});
    for(let j=0;j<8;j++){
      const a=tau*j/8;
      p.leaf(node,j%2?gem:kit.lining,[x+.069*sin(a),y-.102,z+.069*cos(a)],
        [x+.044*sin(a),y+.044,z+.044*cos(a)],.015,
        {axis:[sin(a),0,cos(a)],rise:.037,depth:.0018,bend:.012,steps:9});
    }
  }else p.jewel(node,kit.gem,[x,y,z],stone?.021:.036,metal);
}

export function treasures(p,kit){
  switch(kit.id){
    case 'taiyi':fireBell(p,kit);break;
    case 'jing':sword(p,kit,-1,false);pagoda(p,kit);break;
    case 'wenzhong':for(const s of sides)whip(p,kit,s);break;
    case 'gongming':whip(p,kit,-1);pearls(p,kit);break;
    case 'qiong':for(const s of sides)sword(p,kit,s,true);break;
    case 'bi':shears(p,kit);break;
    case 'longji':pearls(p,kit);break;
    case 'tuxing':case 'huang':staff(p,kit);break;
    case 'deng':sword(p,kit,-1,false);pearls(p,kit);break;
  }
}
