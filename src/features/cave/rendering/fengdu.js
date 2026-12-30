import * as T from 'three';
import {kit,painted,tint,randFor} from '../../../world/atlas/rendering/statues/mesh.js';
import {courtRetinue} from './fengdu-court.js';
import {underworld} from './fengdu-river.js';
import {buildOrdeals} from './fengdu-halls.js';
import {floorY,wardens,courtLimit} from '../domain/fengdu.js';

const {PI,sin,cos,abs,min,max,hypot}=Math;
const sides=[-1,1],iron=0x262736,red=0x782622,stone=0x504752,slate=0x373142,jade=0x275052,gold=0xd3954d,fire=0xffb64e;
const clip=(x,a,b)=>max(a,min(x,b));

// Curved tiled pitches sharing a single trim strip along each swept eave.
function canopy(a,x,y,z,W,D,H,detail){
  const edge=(s,t)=>H*.43*(abs(s)**4)*(abs(t)**2);
  const roof=(s,t)=>[x+W*s,y+H*((1-abs(t))**1.64)+edge(s,t),z+D*t];
  a.sheet(detail?24:8,detail?20:8,(u,v)=>roof(2*u-1,2*v-1),
    (u,v)=>tint(jade,.61+.35*(abs(.5-v)*2)**2),true);
  if(detail){
    for(let i=-17;i<=17;i++){
      const pts=[];
      for(let j=-6;j<=6;j++)pts.push(roof(i/17,j/6));
      a.path(pts,.059,0x41555a,5,15);
    }
  }
  for(const s of sides){
    const front=[],side=[];
    for(let j=-9;j<=9;j++){front.push(roof(j/9,s));side.push(roof(s,j/9))}
    a.path(front,.126,iron,5,18);a.path(side,.126,iron,5,18);
    if(detail){
      for(const line of [front,side])a.path(line.map(([u,h,v])=>[u,h+.124,v]),.041,gold,5,18);
      a.path([[x+s*(W-.8),y+H*.93,z],[x+s*W,y+H+.125,z],[x+s*(W+.44),y+H+.78,z]],
        .117,gold,6,8);
    }
  }
  a.block(x,y+H,z,2*W,.34,.37,iron);a.block(x,y+H+.184,z,2*W,.056,.382,gold);
  for(const s of sides){
    a.block(x,y-.273,z+s*D*.7,1.76*W,.53,.343,red);
    if(detail){
      a.block(x,y-.506,z+s*(D*.7+.13),W*1.79,.06,.231,gold);
      for(let i=-6;i<=6;i++){
        a.block(x+W*i*.139,y-.359,z+s*D*.784,.184,.23,D*.452,0x70291f,[s*-.24,0,0]);
        a.block(x+W*i*.139,y-.48,z+s*D*.772,.466,.125,.407,jade);
      }
    }
  }
}

function tablet(parent,tag,x,y,z,width,height){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=192;
  const g=canvas.getContext('2d');
  g.fillStyle='#1a1221';g.fillRect(0,0,768,192);
  for(const n of [5,15]){g.strokeStyle=n===5?'#9e4b21':'#ffce7e';g.lineWidth=n===5?8:3;g.strokeRect(n,n,768-2*n,192-2*n)}
  g.fillStyle='#ffd988';g.font='bold 134px "STKaiti","Kaiti SC","KaiTi",serif';
  g.textBaseline='middle';g.textAlign='center';
  Array.from(tag).forEach((ch,i)=>g.fillText(ch,384+((tag.length-1)*.5-i)*min(174,655/tag.length),106,141));
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const plaque=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map}));
  parent.add(plaque);plaque.position.set(x,y,z);
  return map;
}

function lantern(a,light,x,y,z,r,c=fire){
  a.pole([x,y+r,z],[x,y+r*2.52,z],.023,iron,6);
  light.oval(x,y,z,r,r*1.31,r,c,0,12);
  for(const s of sides){
    a.pole([x,y+s*r*1.11,z],[x,y+s*r*1.34,z],r*.56,gold,12);
    a.ring(x,y+s*r*.33,z,r*.966,.014,red,[PI*.5,0,0],12,4);
  }
  for(let j=0;j<8;j++){
    const t=j*PI/4;
    a.path([-1,-.5,0,.5,1].map(v=>[x+r*cos(t)*Math.sqrt(1-v*v*.73),y+r*v*1.13,z+r*sin(t)*Math.sqrt(1-v*v*.73)]),.012,red,4,6);
  }
  a.pole([x,y-1.35*r,z],[x,y-r*2.48,z],r*.15,red,7,.023);
}
function pillar(a,x,y,z,h,r){
  a.pole([x,y,z],[x,y+h,z],r,red,14);
  for(const [s,f,t,c] of [[0,1.6,.21,stone],[.21,1.24,.18,iron],[.39,1.2,.09,gold],[h-.76,1.09,.107,gold],[h-.52,1.56,.29,jade]]){
    a.pole([x,y+s,z],[x,y+s+t,z],r*f,c,14);
  }
  for(const s of sides)a.block(x+s*r,y+h-.315,z,2*r,.22,.7,gold,[0,0,s*.57]);
}
function gate(a,light,z,text,placards,parent){
  const w=3.59;
  for(const s of sides){
    pillar(a,s*w,0,z,6.11,.398);
    pillar(a,s*6.31,-.3,z,5.04,.319);
    canopy(a,s*5.46,4.7,z,2.06,1.81,.93,false);
    lantern(a,light,s*2.64,3.922,z+.46,.389);
    lantern(a,light,s*4.978,3.38,z+.46,.299);
    for(let i=0;i<8;i++){
      const h=3.53+i*.16;
      a.block(s*(6.87+i*1.445),h*.5-1,z,1.4,h+2,.72,slate);
      a.block(s*(6.87+i*1.445),h,z,1.42,.22,1.019,iron);
    }
  }
  a.block(0,5.29,z,7.49,.994,.83,red);
  a.block(0,4.79,z,8.03,.131,.94,gold);
  canopy(a,0,5.97,z,4.64,2.31,1.315,true);
  placards.push(tablet(parent,text,0,5.342,z+.523,4.17,1.136));
}
function street(a,light,random){
  for(const s of sides){
    for(let i=0;i<9;i++){
      const z=9-i*9.24,x=s*(16+8*random()),h=5+random()*11;
      const n=i===2||i===5?4:1+Math.floor(random()*3);
      a.rock(x,-5,z,7,10,8,iron,[.33,0,s*.21],1);
      a.block(x,(h-6)/2,z,6.64,h+6,6.59,slate);
      for(let j=0;j<n;j++){
        const y=h+j*3.44,b=4.14-j*.423;
        a.block(x,y,z,b*1.54,2.98,b*1.55,iron);
        for(let k=-2;k<=2;k++){
          light.block(x+k*b*.24,y,z+b*.78,.366,1,.026,random()>.5?0xe86531:0xa33921);
          light.block(x-s*b*.776,y,z+b*k*.24,.029,1,.352,random()>.5?0xe86531:0xa33921);
        }
        canopy(a,x,y+1.3,z,b,b,1.65,false);
      }
    }
  }
}

function bench(a,light,plaques,parent){
  a.block(0,1.01,-48.5,20,.38,13,slate);
  a.block(0,5.5,-54,20,10,.49,red);
  for(let j=1;j<=8;j++){
    a.block(0,j*.15-.077,-38-j*.5-.25,17,.154,.5,stone);
    a.block(0,j*.15-.014,-38-j*.5,17,.03,.066,0xc19159);
  }
  for(const s of sides){
    for(const j of [0,1,2]){
      pillar(a,s*8.49,1.2,-42.34-5.5*j,7.8,.455);
      if(!j)pillar(a,s*4.79,1.2,-42.34,7.8,.412);
      lantern(a,light,s*6.64,6.66,-42.17-5.31*j,.527);
    }
    for(let i=0;i<7;i++){
      a.block(s*(3.24+i*.894),4.8,-53.68,.82,5.89,.13,blackHue(i));
      for(let k=-1;k<=1;k++)
        light.block(s*(3.24+i*.894)+k*.24,5.7,-53.57,.182,2.226,.026,0xb24526);
    }
    for(let i=0;i<5;i++)a.block(s*6.07,4.786+i*.488,-53.51,6.31,.038,.071,gold);
    a.block(8.89*s,5.3,-48.91,.2,8.2,12,0x532026);
    a.pole([s*1.23,1.2,-51.63],[s*1.23,5.16,-51.63],.143,gold);
    a.oval(s*1.23,5.21,-51.64,.215,.354,.207,fire);
    for(const z of [-50.85,-49.38,-48.107]){
      a.block(2.184*s,1.958,z,.231,1.511,.254,red);
    }
    a.block(2.18*s,1.686,-48.03,.447,.12,.329,gold);
    // Fire braziers flank the approach.
    for(const z of [-26.6,-35.7,-45.1]){
      const x=(z< -40?6.07:7.1)*s,Y=floorY(x,z);
      a.pole([x,Y,z],[x,Y+1.14,z],.379,iron,8,.217);
      a.pole([x,Y+1.14,z],[x,Y+1.66,z],.266,gold,12,.684);
      a.ring(x,Y+1.61,z,.672,.062,iron,[PI/2,0,0],14);
      light.oval(x,Y+1.68,z,.59,.131,.59,0xffb139);
      for(let j=0;j<7;j++){
        const p=.37*cos(j*7),q=.37*sin(j*7);
        light.pole([x+p,Y+1.68,z+q],[x+p*.2,Y+2.09+.37*sin(j*5),z+q],.172,j%2?fire:0xea5728,7,.006);
      }
    }
  }
  function blackHue(i){return i%2?0x3d1b2a:0x291723}
  for(let j=0;j<12;j++)a.block(0,8.9,-42.67-j,17.67,.31,.333,j%2?red:iron);
  canopy(a,0,9.01,-48,11.11,8.39,3.555,true);
  gateSeal(a,light,0,5.066,-53.33,2.503);
  a.block(0,2.36,-51.7,2.74,2.31,.34,iron);
  a.block(0,2.11,-48.1,4.39,1.279,.245,red);
  a.block(0,2.799,-48.6,5.26,.176,1.41,0x4b2020);
  for(const y of [1.495,2.551,2.814])a.block(0,y,-47.89,4.61,.06,.032,gold);
  for(let j=-5;j<=5;j++)a.ring(j*.351,2,-47.93,.222,.026,gold,0,4,4);
  for(let i=0;i<10;i++){
    const x=i&1?1.59:-1.606;
    a.block(x,2.93+.095*(i>>1),-48.438,.594,.077,.63,i%3?0xb89a71:jade,.023*i);
  }
  a.block(0,2.905,-48.45,1.11,.037,.731,0xe3c68b);
  for(let j=0;j<18;j++)a.block(-.509+j*.06,2.926,-48.45,.016,.011,.49-.126*cos(j*53),iron);
  plaques.push(tablet(parent,'酆都審判庭',0,8.21,-41.799,5.98,1.44));
  a.block(0,8.246,-42.315,16,1,.391,red);
}
function gateSeal(a,light,x,y,z,r){
  a.pole([x,y,z-.242],[x,y,z],r,0x56222a,48);
  for(const s of [.84,.92,1])a.ring(x,y,z+.036,r*s,.061,gold);
  for(let j=0;j<32;j++){
    const t=j*PI/16;
    light.block(x+r*.887*sin(t),y+r*.887*cos(t),z+.063,.074,.314,.059,fire,[0,0,-t]);
  }
  for(let i=0;i<8;i++){
    const t=i*PI/4;
    a.path([0,1,2,3,4].map(k=>[x+r*(.143*k+.17)*sin(t+k*.17),y+r*(.143*k+.17)*cos(t+k*.17),z+.056]),
      .077,gold,5,8);
  }
}

function bridge(a,light,city,rng,accent){
  const length=city?20:54;
  a.block(0,-.666,(5-length)*.5,5.51,1.16,length+5,iron);
  for(let j=0;j<length+5;j++){
    const z=4.5-j;
    for(let i=-2;i<=2;i++)a.block(i*1.089,-.071,z,1.081,.141,.987,tint(stone,.84+.23*rng()));
    for(const s of sides){
      a.block(s*2.29,.003,z,.044,.009,.975,gold);
      if(j%2)continue;
      a.block(s*2.764,.423,z,.242,1.119,.242,stone);
      a.block(s*2.764,.961,z,.364,.152,.364,0x8f7060);
      a.rock(s*2.764,1.162,z,.161,.207,.161,j%4?gold:slate);
      if(j%6===0&&(!city||j!==12)){
        a.pole([s*2.811,1.104,z],[s*2.811,3.17,z],.044,iron,8);
        a.block(s*2.639,3.011,z,.775,.061,.073,gold);
        lantern(a,light,s*2.405,2.433,z,.244,accent);
      }
      if(j+2<length+5)for(const h of [.288,.746])a.block(s*2.764,h,z-1,.15,.151,2,stone);
    }
  }
  if(!city)return;
  a.block(0,-2.076,-37.8,23,4.02,35.6,iron);
  for(let j=0;j<15;j++){
    for(let i=-7;i<=7;i++)a.block(1.465*i,-.066,-20.74-j*1.463,1.449,.128,1.451,tint(stone,.69+.41*rng()));
  }
  for(const s of sides){
    a.block(s*11,.34,-30,.434,.711,20,slate);
    a.block(s*11,.73,-30,.525,.127,20,gold);
    for(const z of [-24.4,-32,-37.97]){
      a.pole([9.42*s,0,z],[9.42*s,6.69,z],.077,0xa75634);
      a.block(9.42*s,6.436,z,2.04,.068,.053,gold);
      a.sheet(7,14,(u,v)=>[s*9.42+(u-.5)*1.576,6.39-v*(4.433-.62*abs(u-.5)),
        z+.138*sin(v*7+u*PI)],(u,v)=>u<.15||u>.85||abs(.5-v)*2+abs(u-.5)<.173?gold:red);
    }
  }
  a.block(0,.002,-28.999,4.18,.021,17.987,0x68212a);
  for(const s of sides)for(const x of [1.87,1.979])a.block(s*x,.015,-28.999,.03,.009,18,gold);
  for(let j=0;j<5;j++){
    const z=-22.4-j*3.293;
    a.ring(0,.024,z,1.36,.019,gold,[PI/2,0,0],8,4);
    for(let n=0;n<8;n++)a.ring(.713*sin(n*PI/4),.021,z+.713*cos(n*PI/4),.443,.018,0xba7346,[PI/2,0,0],8,4);
  }
}

function resolve(xz,city){
  xz.z=clip(xz.z,city?-52.54:-51.3,3.56);
  let r=city?courtLimit(xz.z):2.39;
  if(city&&xz.z< -47.58&&abs(xz.x)<2.91)xz.z=-47.58;
  xz.x=clip(xz.x,-r,r);
  if(!city)return;
  for(const c of wardens){
    const dx=xz.x-c.x,dz=xz.z-c.z,d=hypot(dx,dz),radius=c.kind==='imp'?.78:1.17;
    if(d<radius){
      xz.x=clip(xz.x+dx*(radius-d)/(d||1),-r,r);
      xz.z+=dz*(radius-d)/(d||1);
    }
  }
  for(const [x,z,radius] of [[4.79,-42.34,.84],[6.07,-45.1,1.03],[7.1,-26.6,1.03],[7.1,-35.7,1.03],
    [9.42,-24.4,.47],[9.42,-32,.47],[9.42,-37.97,.47]]){
    const s=xz.x<0?-1:1,dx=xz.x-s*x,dz=xz.z-z,d=hypot(dx,dz);
    if(d<radius){xz.x+=dx*(radius-d)/(d||1);xz.z+=dz*(radius-d)/(d||1)}
  }
}
function blocked(x,y,z,city){
  if(y<(city?floorY(x,z):0)+.16||z< -53.2)return true;
  const X=abs(x);
  if(abs(z+(city?18:48))<.72&&(X>3.062||y>4.62))return true;
  return city&&((z< -41.86&&(X>8.28||y>8.33))||
    (z<-47.82&&X<2.74&&y<3.13)||(abs(z+42.34)<.6&&abs(X-4.79)<.62));
}
export function makeFengdu(room,depth){
  const group=new T.Group(),a=kit(),light=kit(),rng=randFor(7065+room.index);
  group.name=room.name+' · '+room.place;
  group.position.y=-depth;
  const city=room.index===0,placards=[];
  bridge(a,light,city,rng,city?fire:room.tone);
  gate(a,light,city?-18:-48,city?'酆都城':room.name,placards,group);
  const base=painted({roughness:.76}),glow=new T.MeshBasicMaterial({vertexColors:true});
  let motion;
  if(city){
    street(a,light,rng);bench(a,light,placards,group);
    motion=courtRetinue(group);
  }else{
    motion=buildOrdeals(a,light,room,group,base,rng,canopy);
  }
  // A vaulted canopy silhouetted against the far mist, pierced by soul lights.
  for(let i=0;i<67;i++){
    const x=(rng()-.5)*77,z=11-rng()*86,y=28+rng()*13;
    a.rock(x,y,z,5.7+rng()*7,4.3+rng()*9,5.8+rng()*6,0x21192c,[.19,.29,.11],1);
    if(abs(x)>8&&i%3===0){
      const h=y*.48;
      a.pole([x,h,z],[x,y,z],.052,iron,5);
      lantern(a,light,x,h-1.07,z,.526,room.index?room.tone:0xff7e39);
    }
  }
  for(const s of sides)for(let i=0;i<42;i++){
    const h=7+rng()*30,x=32+rng()*14,z=21-i*2.95;
    a.rock(x*s,-8,z,6+rng()*4,h,5+rng()*3,tint(slate,.62+rng()*.46),[.07,.13,s*.27*rng()],1);
  }
  if(city){
    for(const s of sides){
      for(let j=0;j<9;j++){
        const x=s*(6.6+j*1.4);
        a.pole([x,-2,-17.54],[x,4.7,-17.54],.091,0x74402c);
        a.rock(x,4.77,-17.54,.23,.54,.23,gold,0,1);
      }
    }
  }
  a.make(base,'石道、城楼与檐廊',group);
  light.make(glow,'鱼灯与烛火',group);
  const water=underworld(group,room,rng);
  return {group,world:{floorAt:city?floorY:()=>0},blocked:(x,y,z)=>blocked(x,y,z,city),resolve:p=>resolve(p,city),
    animate(t){motion?.(t);water(t)},
    dispose(){for(const map of placards)map.dispose()}};
}
