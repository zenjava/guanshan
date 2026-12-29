import {both,board,z0} from './temple-roof.js';
const {sin,cos,PI,abs,hypot,sqrt}=Math;
const ivory=0xdcd6c2,stoneGray=0xaca797,basalt=0x666458,bronze=0xa56324,umber=0x78472b;
function spire(B,x,y,z,h){
  const a=.195*h;
  B.stone.block(x,y+.08*h,z,a*2,.16*h,a*2,ivory);
  const profile=B.detail?
    [[.15,1],[.22,.8],[.27,.84],[.29,.57],[.41,.85],[.5,.69],[.56,.42],[.58,.67],[.61,.67],[.68,.51],[.75,.43],[.81,.36],[.87,.28],[.91,.36],[1,.01]]:
    [[.15,1],[.21,.7],[.42,.85],[.57,.48],[.86,.25],[1,.01]];
  B.stone.revolve(profile.map(([v,r])=>[y+v*h,a*r,a*r,x,z]),ivory,B.detail?12:6);
  if(B.detail)for(let i=0;i<4;i++){
    const r=a*(.68-.104*i),Y=y+(.62+.065*i)*h;
    B.color.pole([x,Y,z],[x,Y+.037*h,z],r,bronze,12,r*.93);
  }
}
function arch(B,turn,offset,rise,r,w,material){
  const {stone,color,detail}=B,[cx,y,cz]=offset;
  const c=cos(turn),s=sin(turn);
  const pos=(x,h,f)=>[cx+x*c+f*s,y+h,cz+f*c-x*s];
  const mould=(t,width,depth,tone)=>{
    stone.sheet(detail?18:8,1,(u,v)=>{
      const a=PI*(1-u),R=r+t+width*v;
      return pos(R*cos(a),rise+R*sin(a),depth);
    },tone);
    for(const side of both)stone.block(...pos(side*(r+t+.5*width),rise*.5,depth*.5),width,rise,depth,tone,turn);
  };
  color.block(...pos(0,rise*.5,.016),2*r,rise,.065,material,turn);
  color.sheet(detail?18:8,1,(u,v)=>{
    const a=PI*(1-u);return pos(v*r*cos(a),rise+v*r*sin(a),.049);
  },material);
  mould(0,w,.137,stoneGray);
  if(!detail)return;
  mould(w*.15,w*.23,.16,ivory);
  mould(w*.68,w*.19,.16,basalt);
  for(let j=1;j<12;j++){
    const a=j*PI/12,pt=(R)=>pos(R*cos(a),rise+R*sin(a),.143);
    color.pole(pt(r),pt(r+w),.009,basalt,4);
  }
  if(r>.91)B.panel('door',...pos(0,rise*.5,.062),2*r-.036,rise,turn);
  else B.panel('window',...pos(0,rise*.5,.062),2*r-.035,rise,turn);
}

// Square beamless hall with a circular vault, four cardinal miniature
// stupas and a fifth directly over the crown. Summit is 17.12 m above deck.
export function domeHall(B,P,contacts){
  const {detail,stone,color}=B,{w,d,floor:y}=P;
  const base=8.53,rad=6.31;
  stone.block(0,y+4.05,z0,w*2,8.1,d*2,0xb8783f);
  for(const [Y,r,h,c] of [[.198,.2,.4,basalt],[.55,.13,.34,stoneGray],[.786,.21,.128,ivory],
    [6.89,.08,.13,umber],[7.39,.18,.28,bronze],[7.61,.31,.15,umber],
    [7.86,.43,.36,basalt],[8.12,.29,.17,stoneGray],[8.35,.47,.36,ivory]]){
    stone.block(0,y+Y,z0,(w+r)*2,h,(d+r)*2,c);
  }
  stone.sheet(detail?56:18,detail?20:7,(u,v)=>{
    const a=u*2*PI,b=v*PI*.5;
    return [rad*sin(a)*cos(b),y+base+rad*sin(b),z0+rad*cos(a)*cos(b)];
  },0x96927f,false,[13,5]);
  if(detail){
    for(let i=1;i<=7;i++){
      const b=i*PI/16,r=rad*cos(b),Y=y+base+rad*sin(b);
      stone.ring(0,Y,z0,r,.043,basalt,[PI*.5,0,0],48,4);
    }
    // Edged panels and circumferential masonry joints mark the dome.
    for(let i=0;i<16;i++){
      const a=PI*i/8,list=[];
      for(let j=0;j<=11;j++){
        const b=j*PI/24,r=(rad+.016)*cos(b);
        list.push([r*sin(a),y+base+(rad+.016)*sin(b),z0+r*cos(a)]);
      }
      stone.path(list,.034,0xc8b496,5,14);
    }
  }
  for(let f=0;f<4;f++){
    const a=f*PI*.5,s=sin(a),c=cos(a),length=f%2?w:d;
    const coord=(u,v,m=0)=>[s*(length+m)+c*u,y+v,z0+c*(length+m)-s*u];
    arch(B,a,coord(0,.076),3.03,1.57,.49,0x48231d);
    for(const side of both){
      arch(B,a,coord(side*4.83,1.603),2.31,.83,.31,0x452e22);
      for(const j of [2.48,7.136]){
        stone.block(...coord(j*side,3.946,.114),.63,6.56,.445,0xcc904a,a);
        if(detail){
          stone.block(...coord(j*side,1.03,.185),.94,.41,.52,stoneGray,a);
          color.block(...coord(j*side,6.71,.22),.98,.46,.605,bronze,a);
          color.block(...coord(j*side,6.98,.26),1.24,.28,.7,umber,a);
        }
      }
    }
    if(detail){
      for(let i=0;i<19;i++)color.block(...coord(i*.82-7.38,7.181,.2),.43,.35,.48,0x9c602e,a);
      B.panel('frieze',...coord(0,7.41,.203),14.87,.28,a);
      for(const side of both)for(let j=1;j<=3;j++){
        stone.block(...coord(side*(2.94+j*.91),5.97,.077),.87,.741,.263,0xba7841,a);
        color.rock(...coord(side*(2.94+j*.91),5.97,.247),.23,.23,.23,bronze,a);
      }
    }
    spire(B,...coord(0,base,-.65),3.21);
    if(detail){
      const [x,Y,z]=coord(6.99,base,-.76);
      stone.oval(x,Y+.41,z,.71,.43,.38,stoneGray,a,8);
      stone.oval(x+.48*c,Y+.82,z-.48*s,.38,.36,.37,ivory,a,8);
    }
  }
  spire(B,0,y+base+rad-.076,z0,17.12-base-rad+.076);
  board(B,4.13,y+5.96,z0+d+.37);
  contacts.push((x,z)=>{
    const u=abs(x),v=abs(z-z0),r=hypot(u,v);
    if(u>w+.47||v>d+.47)return -Infinity;
    if(r<.31)return y+17.12;
    if(r<=rad)return y+base+sqrt(rad*rad-r*r);
    if(hypot(u,v-d+.65)<.35||hypot(u-w+.65,v)<.35)return y+base+3.21;
    return y+base;
  });
}

// Puji's Duobao stone tower has two broad bases and three square shrines,
// not a stack of tiled pagoda roofs. https://lingyinsi.org/detail_6797.html
export function treasureTower(B,contacts){
  const {stone,detail}=B,x=-31.7,z=31.9;
  const tiers=[.082,2.21,4.41,7.86,11.18,14.61];
  const half=[4.71,3.83,2.975,2.51,2.094];
  for(let i=0;i<5;i++){
    const y=tiers[i],h=tiers[i+1]-y,w=half[i];
    stone.block(x,y+h*.5,z,w*2,h,w*2,stoneGray);
    stone.block(x,y+h-.138,z,w*2+.75,.276,w*2+.75,ivory);
    if(!detail)continue;
    stone.block(x,y+h-.43,z,w*2+.39,.35,w*2+.39,basalt);
    stone.block(x,y+.21,z,w*2+.28,.42,w*2+.28,0xb9b5a2);
    for(let j=0;j<4;j++){
      const turn=j*PI*.5,s=sin(turn),c=cos(turn);
      const at=(u,v,f)=>[x+u*c+(w+f)*s,y+v,z-u*s+(w+f)*c];
      if(i<2){
        for(let k=-4;k<=4;k++){
          const u=w*k*.24;
          stone.block(...at(u,h-.03,.254),.137,1.41,.187,ivory,turn);
          stone.rock(...at(u,h+.76,.254),.147,.227,.154,stoneGray);
          stone.block(...at(u,h*.43,.052),w*.193,.69,.263,0xbfb8a7,turn);
        }
        stone.block(...at(0,h+.381,.235),w*2,.12,.11,stoneGray,turn);
        continue;
      }
      stone.block(...at(0,h*.448,.035),1.492,1.757,.131,0x726e60,turn);
      stone.oval(...at(0,h*.432,.234),.391,.614,.279,ivory,turn,9);
      stone.oval(...at(0,h*.629,.217),.233,.25,.217,ivory,turn,9);
      stone.oval(...at(0,h*.295,.243),.553,.197,.294,stoneGray,turn,9);
      for(const side of both){
        stone.block(...at(side*(w-.17),h*.45,.14),.3,h*.7,.26,ivory,turn);
        for(let k=1;k<=3;k++)stone.block(...at(side*(.8+(w-1)*k*.238),h*.422,.129),.143,.883,.19,basalt,turn);
      }
    }
  }
  spire(B,x,tiers[5],z,18.082-tiers[5]);
  contacts.push((u,v)=>{
    const r=Math.max(abs(u-x),abs(v-z));
    if(r<.45)return 18.082;
    for(let i=4;i>=0;i--)if(r<half[i]+.375)return tiers[i+1];
    return -Infinity;
  });
}
