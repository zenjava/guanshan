import {contour,ridge,stoneTone} from './temple-carving.js';
import {lionSupport,votive} from './temple-relief.js';

const {PI,cos,sin}=Math;
const {root,cut,shade,face,edge}=stoneTone;

// The two Tang dharani pillars have different plinths, canopy ornaments
// and crowns. Dimensions and clearances remain those of the game court.
// https://m.thepaper.cn/newsDetail_forward_13478440 (六 经幢)
function lotusCourse(a,r,y,h,reverse=false){
  const tints=[cut,face,edge,shade];
  a.sheet(32,3,(u,v,j,i)=>{
    const angle=2*PI*u;
    const radius=r*([.773,.96,1,.83][i]-(j%2?0:.086));
    const offset=(j%2&&i===2?.116:0)+v;
    return [sin(angle)*radius,y+h*(reverse?1-offset:offset),cos(angle)*radius];
  },(u,v)=>Math.round(u*32)%2?tints[Math.round(v*3)]:shade,reverse,[r*2,.06]);
}

function musician(a,i){
  // A small recessed niche, a seated player and alternating flute / lute.
  a.sheet(8,1,(u,v)=>{
    const t=2*PI*u;
    return [.176*sin(t)*v,.195*cos(t)*v,-.007+.032*v];
  },cut);
  a.sheet(4,5,(u,v,j,k)=>{
    const [w,y,d]=[[.114,-.164,.05],[.151,-.104,.104],[.082,-.054,.091],
      [.112,.03,.075],[.047,.055,.062],[.052,.103,.047]][k];
    return [w*sin((u-.5)*PI),y,d*cos((u-.5)*PI)];
  },face);
  a.oval(0,.105,.055,.058,.076,.053,face,0,6);
  if(i%2){
    ridge(a,[[-.084,-.125,.091],[-.046,-.083,.121],[.019,-.024,.119],
      [.109,.127,.078]],.032,edge,.036);
  }else{
    ridge(a,[[-.12,.014,.071],[-.064,.048,.097],[.012,.076,.114],
      [.084,.087,.105]],.017,edge);
  }
  for(const s of [-1,1])ridge(a,[
    [s*.073,.021,.058],[s*.102,-.037,.049],[s*.032,-.018,.109]
  ],.022,face);
}

function pendant(a,r,h,i,complete){
  const q=PI/4*i,mid=q+PI/8;
  a.place([0,.776*h,0],1,()=>{
    const z=r*.501;
    ridge(a,[[-.217*r,.022,z],[-.116*r,-.089,z],[0,-.118,z],
      [.116*r,-.089,z],[.217*r,.022,z]],.019,face,.022);
    ridge(a,[[0,-.096,z],[0,-.16,z],[0,-.231,z]],.032,edge,.025);
  },mid);
  if(complete){
    a.place([sin(q)*r*.513,.783*h,cos(q)*r*.513],.611,()=>lionSupport(a),q);
  }else if(i%2===0){
    a.place([sin(mid)*r*.385,.833*h,cos(mid)*r*.385],[r*.257,h*.043,r*.218],
      ()=>votive(a,false,true),mid);
  }
}

export function pillar(B,x,y,z,h,complete){
  const {stone,detail}=B,r=.193*h;
  stone.block(x,y+.037*h,z,r*2,.074*h,r*2,root);
  const rows=[[.074,1,shade],[.124,.91,face],[.125,.742,cut],[.181,.613,shade],
    [.207,.706,face],[.235,.628,cut],[.245,.592,shade],[.296,.572,shade],
    [.34,.558,shade],[.367,.563,face],[.373,.371,cut],[.767,.338,face],
    [.78,.542,shade],[.794,.534,edge],[.807,.41,cut],[.83,.411,face]];
  if(complete)rows.push([.844,.72,shade],[.856,.715,face],[.902,.328,edge],[.93,.216,shade],
    [.955,.28,edge],[.97,.216,face],[1,.012,cut]);
  else rows.push([.919,.39,shade],[.93,.472,edge],[.944,.47,face],[.947,0,cut]);
  stone.part(complete?'乾符经幢 · 伎乐座':'大中经幢 · 承莲狮座',()=>stone.place([x,y,z],1,()=>{
    contour(stone,rows.map(([v,w,c])=>[v*h,w*r,w*r,0,0,c]),8);
    if(!detail)return;
    lotusCourse(stone,.846*r,.129*h,.075*h,true);
    const count=complete?2:3;
    for(let j=0;j<count;j++)lotusCourse(stone,(.667+j*.031)*r,(.305+.061*j/count)*h,.061*h/count);
    for(let i=0;i<8;i++){
      const t=i*PI/4+(complete?PI/8:0),radius=r*(complete?.54:.591);
      stone.place([sin(t)*radius,.258*h,cos(t)*radius],h/4.48,
        ()=>complete?musician(stone,i):lionSupport(stone),t);
      pendant(stone,r,h,i,complete);
      const turn=(i+.5)*PI/4;
      if(i===0||i===7){
        // Exactly follow the taper of the stone faces to keep the engraving
        // flush on oblique views. Atlas panels already share the door batch.
        const radius=.3545*r*cos(PI/8)+.0029;
        const lean=-.0165*r*cos(PI/8)*(.363/.394);
        const type=complete?'qianfu':'dazhong';
        B.panel(type,x+sin(turn)*radius,y+h*.57,z+cos(turn)*radius,r*.239,h*.363,turn,lean);
      }else{
        stone.place([0,h*.57,0],1,()=>{
          const at=(k,v)=>[k*r*.081,v*h,(.3545-v*.033/.394)*r*cos(PI/8)];
          for(const j of [-1,0,1]){
            ridge(stone,[at(j,-.17),at(j,-.153),at(j,.157),at(j,.173)],.005,cut,.003);
          }
        },turn);
      }
      if(complete){
        const a=i*PI/4,s=sin(a),c=cos(a);
        stone.place([s*r*.287,.898*h,c*r*.287],1,()=>{
          const length=h*(i%2?.042:.062);
          ridge(stone,[[0,-.022,.047],[0,.048,.062],[0,length*.55,.075],
            [0,length,.093]],.091,edge,.048);
        },a);
      }
    }
  }));
}
