import {tint} from '../statues/mesh.js';
import {both,z0} from './temple-roof.js';

const {abs,sin,cos,PI,ceil,hypot,max,min}=Math;
const slab=0xbeb7a6,cut=0xa69d8b,moss=0x787d64,pale=0xd1cabc;
const floorY=.082;
function stonePost(B,x,y,z,w=.246,h=1.17){
  const a=B.stone;
  a.block(x,y+h*.5,z,w,h,w,slab);
  if(!B.detail)return;
  a.block(x,y+.102,z,w+.135,.204,w+.135,cut);
  a.block(x,y+h-.062,z,w+.084,.124,w+.084,pale);
  a.rock(x,y+h+.083,z,w*.58,w*.77,w*.58,slab);
}
function rail(B,x1,y1,z1,x2,y2,z2,span=2.4){
  const dx=x2-x1,dy=y2-y1,dz=z2-z1;
  const L=hypot(dx,dz),steps=ceil(L/span);
  const a=B.stone,turn=Math.atan2(-dz,dx);
  const chain=B.kind===2&&dy!==0;
  for(let i=0;i<=steps;i++){
    const u=i/steps,x=x1+dx*u,y=y1+dy*u,z=z1+dz*u;
    if(B.detail)stonePost(B,x,y,z,chain?.202:.246);
    if(!i)continue;
    const x0=x-dx/steps,y0=y-dy/steps,z0=z-dz/steps;
    if(chain&&B.detail){
      for(const Y of [.63,1.01]){
        B.color.path([[x0,y0+Y,z0],[(x+x0)/2,(y+y0)/2+Y-.206,(z+z0)/2],[x,y+Y,z]],.033,0x352619,5,6);
      }
      continue;
    }
    a.pole([x0,y0+.82,z0],[x,y+.82,z],.092,pale,4);
    a.pole([x0,y0+.187,z0],[x,y+.187,z],.166,cut,4);
    if(!B.detail)continue;
    for(let j=1;j<=5;j++){
      const k=j/6;
      a.block(x0+dx*k/steps,y0+dy*k/steps+.472,z0+dz*k/steps,.105,.611,.117,j%2?slab:pale,turn);
    }
  }
}

export function terrace(B,P){
  const {stone,pave,detail,kind}=B;
  const {plinth:w,pad:d,stair:s,deck:h,steps:n,step:t,floor:Y}=P;
  const edge=z0+d,back=z0-d,rise=h/n;
  // Carved court with a dark contact fringe at the bases of the ashlar walls.
  const W=38,L=59;
  for(const side of both){
    stone.block(side*(W-.046),-.227,7,.092,.611,2*L-14,0x918878);
    stone.block(0,-.227,7+side*(L-7-.046),2*W,.611,.092,0x918878);
  }
  pave.sheet(detail?55:2,detail?68:2,(u,v)=>[(u*2-1)*W,floorY,59-(2*L-14)*v],
   (u,v,p)=>{
     const gap=max(abs(p[0])-w,abs(p[2]-z0)-d);
     const foot=hypot(p[0],p[2]+26)-18;
     const shade=.72+.28*min(1,max(0,min(gap,foot))*.267);
     const axis=abs(p[0])<s+.18&&p[2]>edge;
     const grain=1+.053*sin(p[0]*.81-p[2]*.55)*cos(p[0]*.43+p[2]*.79);
     return tint(axis?0xc8c0a7:0xb5ae9c,shade*grain);
   },false,[18,24]);
  if(detail)for(const side of both){
    stone.block(side*(s+.51),floorY+.009,(59+edge)/2,.38,.023,59-edge,pale);
    stone.block(side*37.62,floorY+.012,7,.678,.033,104,cut);
  }
  stone.block(0,Y*.5,z0,2*w-.07,Y-.044,2*d-.07,0x968c77);
  stone.block(0,Y-.127,z0,w*2,.254,d*2,slab);
  stone.block(0,Y-.358,z0,w*2-.029,.205,d*2-.029,0x756652);
  if(detail){
    // Orthogonal joints in the high retaining courses of Shen'guang Ridge.
    if(kind===2){
      for(let j=1;j<=17;j++){
        const y=Y-.76-j*.568;
        for(const sign of both){
          stone.block(0,y,z0+sign*(d-.023),w*2-.099,.035,.043,0x675f4e);
          stone.block(sign*(w-.023),y,z0,.043,.035,d*2-.099,0x675f4e);
        }
      }
      for(let j=0;j<5;j++)for(const sign of both){
        const x=(s+1.08)+j*1.93;
        stone.block(sign*x,.49*Y,edge+.191,.481,Y*.96,.492,0xbab29e);
      }
    }
    rail(B,-w+.22,Y,back+.22,w-.22,Y,back+.22);
    for(const side of both){
      rail(B,side*(w-.22),Y,back+.22,side*(w-.22),Y,edge-.22);
      rail(B,side*(w-.22),Y,edge-.22,side*s,Y,edge-.22);
    }
  }
  const flights=kind===2?3:1,per=n/flights,landing=kind===2?1.13:0;
  let z=edge;
  const rows=[];
  for(let flight=0;flight<flights;flight++){
    const top=Y-flight*per*rise,end=z+per*t;
    for(const side of both)rail(B,side*s,top,z,side*s,top-per*rise,end,2.2);
    for(let j=0;j<per;j++){
      const y=top-rise*j;
      stone.block(0,y*.5,z+t*.5,s*2,y,t,j%2===0?cut:slab);
      if(detail)stone.block(0,y-.034,z+t,s*2+.025,.068,.051,pale);
      z+=t;
      rows.push([z,y]);
    }
    if(flight+1<flights){
      const y=top-per*rise;
      stone.block(0,y*.5,z+landing*.5,s*2,y,landing,slab);
      z+=landing;rows.push([z,y]);
    }
  }
  P.end=z;
  const beds=kind===2?gardenSteps(B,P,edge):[];
  return (x,v)=>{
    // No floor beyond the paving. The atlas keeps its actual sloping rock
    // height there instead of extending the platform into empty space.
    if(abs(x)>W||v< -45||v>59)return x*x+v*v<74*74?0:-Infinity;
    if(abs(x)<=w&&abs(v-z0)<=d)return Y;
    if(abs(x)<=s&&v>edge&&v<=P.end){
      let lo=0,hi=rows.length-1;
      while(lo<hi){
        const k=(lo+hi)>>1;
        if(rows[k][0]>=v)hi=k;else lo=k+1;
      }
      return rows[lo][1];
    }
    for(const bed of beds){
      if(v>=bed.minZ&&v<bed.maxZ&&abs(x)>=bed.inner&&abs(x)<=bed.outer)return bed.y+.059;
    }
    return floorY;
  };
}

function lion(B,x,y,z,mirror){
  const a=B.stone;
  a.block(x,y+.29,z,1.74,.58,1.96,cut);
  a.block(x,y+.742,z,1.89,.322,2.13,pale);
  y+=.903;
  const ball=(X,Y,Z,w,h,d,c=slab)=>a.oval(x+X*mirror,y+Y,z+Z,w,h,d,c,0,8);
  ball(0,.67,-.28,.637,.698,.685);
  ball(0,1.301,-.063,.551,.82,.524);
  ball(0,1.962,.177,.608,.61,.574);
  ball(0,1.832,.641,.396,.28,.231);
  ball(0,1.724,.824,.204,.131,.077,0x655f51);
  ball(0,1.991,.854,.148,.111,.131,cut);
  for(const s of both){
    ball(s*.255,2.124,.679,.099,.092,.073,0x57564b);
    ball(s*.26,2.211,.701,.163,.074,.079,pale);
    ball(s*.513,2.295,.232,.149,.204,.166);
    ball(s*.356,.55,.221,.172,.55,.164);
    ball(s*.374,.175,.437,.191,.169,.268);
    ball(s*.492,.537,-.321,.245,.426,.446);
  }
  for(let j=0;j<17;j++){
    const q=j*.32-.93;
    ball(.61*cos(q),1.916+.63*sin(q),.205,.145,.145,.146,cut);
  }
  ball(.308,.303,.782,.244,.249,.236,cut);
  a.path([[x,y+.56,z-.73],[x+mirror*.742,y+.83,z-.97],
    [x+mirror*.851,y+1.184,z-.774],[x+mirror*.709,y+1.337,z-.713]],.078,cut,5,9);
}
function lantern(B,x,y,z){
  const a=B.stone;
  a.block(x,y+.12,z,.94,.24,.94,cut);
  a.pole([x,y+.24,z],[x,y+1.69,z],.226,slab,8,.165);
  a.block(x,y+1.74,z,.83,.185,.83,pale);
  B.color.block(x,y+2.181,z,.527,.71,.527,0xe59e47);
  for(const s of both)for(const t of both)a.block(x+s*.291,y+2.183,z+t*.291,.092,.715,.092,cut);
  a.block(x,y+2.573,z,1.086,.155,1.086,cut);
  a.pole([x,y+2.61,z],[x,y+2.947,z],.765,moss,4,.207);
  a.rock(x,y+3.046,z,.145,.191,.145,slab);
}
function pine(B,x,z,h){
  const {color,needles,rng}=B;
  const lean=(rng()-.5)*.19;
  const trunk=t=>[x+h*(lean*t+.053*sin(7*t)),t*h,z+h*.04*sin(5*t)];
  for(let j=0;j<6;j++){
    const a=2.4*j;
    color.pole([x,.64,z],[x+cos(a)*1.46,.136,z+sin(a)*1.46],.145,0x634433,6,.045);
  }
  for(let j=1;j<=7;j++)color.pole(trunk((j-1)/7),trunk(j/7),h*(.031-.0037*j),0x58402e,7,h*(.031-.0037*(j+1)));
  for(let j=0;j<17;j++){
    const t=.31+.68*(j+rng()*.5)/17,a=j*2.4+rng()*.48;
    const [X,Y,Z]=trunk(t),c=cos(a),s=sin(a),l=h*(.087+.31*(1-t))*(.93+.35*rng());
    const tip=[X+c*l,Y+.049*h,Z+s*l];
    color.pole([X,Y,Z],tip,.126,0x574431,5,.026);
    for(let k=0;k<32;k++){
      const q=rng(),b=a+(rng()-.5)*2.88,dx=cos(b),dz=sin(b);
      const size=h*(.098+rng()*.084),M=(rng()-.5)*.85,up=rng()*.82-.14;
      const shade=.78+.57*t+.174*rng();
      needles.sheet(1,2,(u,v)=>{
        const spread=(u*2-1)*(.095+.164*min(1,v*2));
        return [X+c*l*q+size*(dx*v-dz*spread),Y+.049*h*q+size*(up*v+M*spread+.094*v*v),
          Z+s*l*q+size*(dz*v+dx*spread)];
      },tint(0xe6f0dd,shade));
    }
  }
}

function treeRing(B,x,z){
  const {stone,needles,rng}=B;
  // Low weathered stones retain a planted bed, so the roots are never
  // seen emerging straight through the dressed paving.
  stone.pole([x,floorY,z],[x,.219,z],2.27,0x584733,18,2.29);
  for(let j=0;j<15;j++){
    const a=j*PI*2/15,dist=2.12+.236*rng();
    stone.rock(x+sin(a)*dist,.231,z+cos(a)*dist,.61+rng()*.19,.223+rng()*.18,
      .32+rng()*.13,j%3===0?moss:cut,[rng()*.24,a,rng()*.17],0);
  }
  for(let j=0;j<78;j++){
    const a=j*2.4,b=a+(rng()-.5)*2.19,dist=.73+.99*rng();
    const s=sin(b),c=cos(b),X=x+sin(a)*dist,Z=z+cos(a)*dist;
    const h=.22+rng()*.26,r=.59+rng()*.42;
    needles.sheet(1,2,(u,t)=>{
      const w=(2*u-1)*(.081+.237*t);
      return [X+r*c*t+s*w,.19+h*t*(1.7-t),Z+r*s*t-c*w];
    },tint(0xc4dd86,.8+rng()*.72));
  }
}

export function court(B,P,columns){
  const {detail,kind}=B;
  if(kind===3){
    pillar(B,-6.89,P.floor,29.02,4.33,false);
    pillar(B,8.43,floorY,42.54,4.9,true);
    columns.push([-6.89,29.02,.94],[8.43,42.54,1.08]);
  }
  for(const side of both){
    const x=side*(P.stair+1.76),z=P.end-.913;
    columns.push([x,z,1.012]);
    if(detail)lion(B,x,floorY,z,side);
    for(const v of [38.5,46.56,54.62]){
      const u=side*(kind===2?15.38:10.95);
      if(detail)lantern(B,u,floorY,v);
      columns.push([u,v,.41]);
    }
    // Leave the central axis and the path to the lotus pedestal open.
    for(const [u,v,h] of [[26.3,46,13],[34.8,1.4,19],[24.7,-19,14],[18,-39.7,12],[32,36,11.8]]){
      if(kind===0&&side===-1&&v===36)continue;
      columns.push([u*side,v,2.36]);
      if(!detail)continue;
      pine(B,u*side,v,h);
      treeRing(B,u*side,v);
    }
  }
}

// Seven stepped flower beds border the iron-chain ascent to the Jiuhua
// hall. Their plan and height are also used for the stone-edged landings.
// https://fo.sina.com.cn/2012-08-24/1334286.shtml
function gardenSteps(B,P,start){
  const {stone,color,detail,rng,needles}=B;
  const span=(P.end-start-2.43)/7;
  const beds=[];
  for(let j=0;j<7;j++){
    const z=start+j*span,Y=floorY+(6.7-j)*(P.deck/7);
    const inner=P.stair+.31,outer=13.78-.423*j;
    beds.push({minZ:z,maxZ:z+span,y:Y,inner,outer});
    for(const side of both){
      const x=side*(outer+inner)/2,D=outer-inner;
      stone.block(x,Y/2,z+span/2,D,Y,span,0x8b826f);
      stone.block(x,Y-.116,z+span/2,D+.146,.232,span+.055,cut);
      if(!detail)continue;
      color.block(x,Y+.026,z+span/2,D-.36,.067,span-.38,0x645736);
      for(let i=0;i<7;i++){
        const X=x+(i/6-.5)*(D-1.12),Z=z+.71+rng()*(span-1.5);
        const h=.39+rng()*.54,spread=.47+rng()*.19;
        stone.rock(X,Y+h*.53,Z,spread,h*.73,spread,.5>rng()?0x405c29:0x4e6829,[.12,rng()*3,.11],1);
        for(let k=0;k<16;k++){
          const a=k*2.4,dx=cos(a),dz=sin(a),out=.36+.31*rng(),H=.27+.84*rng();
          needles.sheet(1,2,(u,t)=>{
            const q=(u*2-1)*(.08+t*.162),s=t*(1.94-t)*out;
            return [X+dx*s-dz*q,Y+h*(.45+H*t),Z+dz*s+dx*q];
          },tint(0xe4e599,.81+rng()*.43));
          if((k+j)%4===0)color.rock(X+dx*out,Y+h*(.47+H),Z+dz*out,.082,.055,.075,j%2?0xffbe37:0xe8a460);
        }
      }
    }
  }
  return beds;
}

// Octagonal carved stone sutra pillars, after the two Tang examples on
// the terraces at Foguang. Keep the central pedestrian route unobstructed.
// https://icomoschina.org.cn/Upload/File/202108/20210804181048_6645.pdf#page=33
function pillar(B,x,y,z,h,complete){
  const {stone,detail}=B;
  const a=.193*h;
  stone.block(x,y+.037*h,z,a*2,.074*h,a*2,cut);
  const rows=[[.074,1],[.124,.91],[.125,.742],[.181,.613],[.207,.841],[.239,.841],
    [.257,.63],[.311,.581],[.344,.736],[.367,.563],[.373,.371],[.767,.338],
    [.789,.542],[.802,.47],[.844,.72],[.856,.715],[.902,.407],[.93,.216]];
  if(complete)rows.push([.955,.28],[.97,.216],[1,.016]);
  else rows.push([.946,.22],[.947,0]);
  stone.revolve(rows.map(([v,r])=>[y+h*v,a*r,a*r,x,z]),0xaaa28d,8);
  if(!detail)return;
  for(let i=0;i<8;i++){
    const turn=PI*(i+.5)/4,s=sin(turn),c=cos(turn);
    stone.oval(x+s*a*.551,y+h*.289,z+c*a*.551,.152,.213,.121,pale,turn,8);
    stone.oval(x+s*a*.373,y+h*.344,z+c*a*.373,.161,.121,.239,cut,turn,8);
    stone.rock(x+s*a*.47,y+h*.866,z+c*a*.47,.141,.179,.111,slab,turn,1);
    for(let j=0;j<=2;j++){
      const dx=(j-1)*a*.065;
      stone.block(x+s*a*.339+c*dx,y+h*.558,z+c*a*.339-s*dx,.027,h*.317,.022,0x736d5f,turn);
    }
  }
}
