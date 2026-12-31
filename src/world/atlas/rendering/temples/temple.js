import {craft} from './temple-material.js';
import {both,z0,board,bracket,canopy} from './temple-roof.js';
import {terrace,court} from './temple-court.js';
import {domeHall,treasureTower} from './temple-tower.js';

const {PI,abs,max,sqrt}=Math;
// The surveyed hall plans and roof forms are references. Stone transposition,
// courtyard orientation and siting relative to each statue belong to this map.
// Dimensions are half spans in metres. Y is local to the level summit.
// Puji: https://www.zimc.edu.cn/__local/F/7A/89/EF79C04408A3D98495798692927_74E99941_51631F.pdf#page=28
// Wannian: https://www.merit-times.com/news/462224
// Jiuhua: https://www.china-npa.org/info/1446.jspx
// Foguang: https://www.aab.gov.hk/filemanager/aab/common/122meeting/AAB_43_2005-06_b5.pdf#page=33
export const plans=[
  {title:'大圓通殿',w:19.60,d:12.30,bays:7,depth:5,wall:0xb96835,post:0x933720,
    deck:1.12,steps:7,step:.418,plinth:22.8,pad:15.16,stair:5.83,eave:6.84},
  {title:'聖壽萬年寺',w:7.895,d:8.03,deck:.8,steps:5,step:.418,plinth:11.86,pad:11.06,stair:3.55},
  {title:'肉身寶殿',w:8,d:8,bays:3,depth:3,wall:0xa03927,post:0x978d7d,
    deck:11.34,steps:81,step:.306,plinth:14.38,pad:13.6,stair:4.46,eave:5.93},
  {title:'佛光寺',w:17,d:8.83,bays:7,depth:4,wall:0xceaf89,post:0x713625,
    deck:1.98,steps:12,step:.36,plinth:22.8,pad:13.17,stair:6.22,eave:6.8}
];

// Puji's outermost bays are walls with circular windows. The centre and
// adjacent bays are wider, with separate doors and a patterned sill.
const pujiGrid=[-7,-5.3,-3.8,-1.4,1.4,3.8,5.3,7];
function moonWindow(B,x,y,z,r,side){
  const a=B.color;
  a.pole([x,y,z],[x,y,z+.13*side],r,0x39221a,B.detail?24:10);
  if(!B.detail)return;
  a.ring(x,y,z+.14*side,r,.12,0x8d3924,0,24,6);
  a.ring(x,y,z+.21*side,r+.03,.041,0xcc9356,0,24,5);
  for(let i=-4;i<=4;i++){
    const q=i*r*.2,L=sqrt(r*r-q*q);
    a.block(x+q,y,z+.141*side,.058,2*L,.066,0xa25a31);
    if(i%2===0)a.block(x,y+q,z+.143*side,2*L,.058,.054,0x8b4322);
  }
}
function hall(B,P,contacts,columns){
  const {color,stone,detail,kind}=B;
  const pu=kind===0,ji=kind===2,tang=kind===3;
  const {w,d,bays,depth,wall,post}=P,y=P.floor,H=P.eave;
  const w1=ji?w+2.13:w,d1=ji?d+2.13:d;
  const bodyW=pu?w-2.35:w,bodyD=pu?d-2.55:d;
  const eaveY=y+H;
  const C=ji?5:bays,D=ji?5:depth;
  const edge=(j,n)=>pu?pujiGrid[j]/7:2*j/n-1;
  const eaves=ji?stone:color;
  const rafter=tang?0x83422d:0x224d4d;
  stone.block(0,y+H*.4,z0,bodyW*2,H*.8,bodyD*2,wall);
  stone.block(0,y+.274,z0,bodyW*2+.15,.54,bodyD*2+.15,0x736551);
  if(!tang){
    // The lantern wall connects the two roof levels inside the upper eave.
    const upW=ji?7.47:16.79,upD=ji?7.47:9.48;
    const high=ji?9.31:10.57;
    stone.block(0,y+H-1.65+(high-H+1.65)/2,z0,upW*2,high-H+1.65,upD*2,wall);
    color.block(0,y+high-.88,z0,upW*2+.54,.49,upD*2+.54,rafter);
    if(detail){
      for(const side of both)for(let j=0;j<=bays;j++){
        const x=upW*edge(j,bays),z=z0+side*upD;
        color.pole([x,y+H+.42,z],[x,y+high-.34,z],.27,0x993019,8);
        bracket(B,x,y+high,z,side>0?0:PI,.73);
        if(j<bays){
          const span=upW*edge(j+1,bays)-x;
          B.panel('frieze',x+span/2,y+high-.91,z+.28*side,span-.39,.5,side>0?0:PI);
        }
      }
    }
    canopy(B,contacts,pu?
      {w:22.32,d:15.12,y:eaveY,h:2.36,r:15.43,s:8.41,lift:1.33}:
      {w:12.44,d:12.44,y:eaveY,h:1.67,r:6.78,s:6.78,lift:1.23});
    canopy(B,contacts,pu?
      {w:19.49,d:12.22,y:y+high,h:5.94,r:13.47,lift:1.42,gable:true}:
      {w:10.12,d:10.12,y:y+high,h:4.88,r:5.59,lift:1.49,gable:true});
  }else{
    stone.block(0,eaveY-.66,z0,2*w-.46,1.46,2*d-.42,0x553326);
    canopy(B,contacts,{w:20.9,d:12.83,y:eaveY,h:5.76,r:8.28,lift:.68});
  }
  function column(x,z,turn){
    const r=tang?.39:ji?.274:.34;
    eaves.pole([x,y+.26,z],[x,eaveY-.53,z],r,post,detail?12:6,r*.916);
    columns.push([x,z,r]);
    if(!detail)return;
    stone.block(x,y+.11,z,r*3,.22,r*3,0xafa792);
    stone.pole([x,y+.2,z],[x,y+.44,z],r*1.39,0xb6ab96,10,r*1.13);
    stone.pole([x,y+.44,z],[x,y+.52,z],r*1.13,0x736f62,10);
    color.pole([x,eaveY-1.67,z],[x,eaveY-1.56,z],r+.035,tang?0x5b2019:0xbd873c,10);
    bracket(B,x,eaveY,z,turn,tang?1.25:.93);
  }
  for(const side of both){
    const z=z0+side*d1,turn=side>0?0:PI;
    for(let j=0;j<=C;j++)column(edge(j,C)*w1,z,turn);
    for(let j=1;j<D;j++)column(w1*side,z0+(2*j/D-1)*d1,side*PI/2);
    color.block(0,eaveY-1.53,z,2*w1+.73,.43,.47,rafter);
    color.block(w1*side,eaveY-1.53,z0,.47,.43,2*d1+.73,rafter);
    if(detail)for(let j=0;j<C;j++){
      const x=w1*edge(j,C),span=w1*edge(j+1,C)-x;
      B.panel('frieze',x+span/2,eaveY-1.53,z+side*.24,span-.61,.41,turn);
    }
    if(detail)for(let j=0;j<D;j++)B.panel('frieze',side*(w1+.24),eaveY-1.53,z0+d1*((2*j+1)/D-1),d1*2/D-.61,.41,side*PI/2);
  }
  // Outdoor ambulatory. Recessed panels remain on the solid inner shell.
  for(const side of both){
    const z=z0+side*(bodyD+.042);
    if(tang&&side<0)continue;
    for(let j=0;j<bays;j++){
      const left=bodyW*edge(j,bays),bay=bodyW*edge(j+1,bays)-left,x=left+bay*.5;
      if(pu&&(j===0||j===bays-1)){
        moonWindow(B,x,y+2.93,z,1.27,side);continue;
      }
      const door=side===1&&(ji?j===1:tang?j>0&&j<6:j>=2&&j<=4);
      const h=door?H*.67:H*.5,wnd=bay-(door?.82:.96),Y=y+h/2+(door?.07:1.1);
      color.block(x,Y,z,wnd+.23,h+.19,.11,0x462a23);
      if(!detail)continue;
      const flip=side===1?0:PI;
      B.panel(door?'door':'window',x,Y,z+side*.062,wnd,h,flip);
      for(const s of both){
        color.block(x+s*(wnd*.5+.045),Y,z,wnd*.04,h+.23,.24,0x67291c);
        color.block(x,Y+s*(h*.5+.052),z,wnd+.24,.12,.26,0x873721);
      }
      if(door)for(const s of both){
        const X=x+s*wnd*.064;
        color.oval(X,Y-.14,z+.104,.101,.119,.079,0xb97d30,0,8);
        color.ring(X,Y-.244,z+.159,.109,.023,0xe2b964,.0,12,4);
      }
    }
    if(!detail||tang)continue;
    for(let j=0;j<depth;j++){
      const z1=z0+bodyD*((j*2+1)/depth-1),x=side*(bodyW+.03);
      const width=bodyD*2/depth-.89;
      color.block(x,y+2.59,z1,.21,3.06,width+.18,0x592b20);
      B.panel('window',x+side*.11,y+2.59,z1,width,2.86,PI*.5*side);
    }
  }
  if(tang||pu)board(B,tang?4.51:5.14,eaveY-1.83,z0+d1+.48);
  else {
    board(B,3.58,eaveY-1.42,z0+d1+.48);
    board(B,3.42,eaveY-2.65,z0+d1+.48,'motto');
  }
  return [bodyW,bodyD];
}

export function makeTemple(parent,p,detail=false,plant){
  const P={...plans[p.kind],floor:plans[p.kind].deck+.082};
  const B=craft(parent,detail,P.title,p.kind);
  const contacts=[],columns=[];
  const floor=terrace(B,P);
  let footprint;
  if(p.kind===1){domeHall(B,P,contacts);footprint=[P.w,P.d]}
  else footprint=hall(B,P,contacts,columns);
  if(p.kind===0)treasureTower(B,contacts);
  court(B,P,columns,plant);
  B.finish();
  function blocked(x,z){
    if(abs(x)>65||abs(z)>69)return false;
    const X=abs(x),Z=abs(z-z0);
    if(X<footprint[0]+.29&&Z<footprint[1]+.29)return true;
    if(X>P.plinth-.51&&X<P.plinth+.15&&Z<P.pad+.11)return true;
    if(Z>P.pad-.51&&Z<P.pad+.15&&X<P.plinth+.15&&(z<z0||X>P.stair-.22))return true;
    if(abs(X-P.stair)<.27&&z>=z0+P.pad-.51&&z<P.end+.28)return true;
    if(p.kind===0&&abs(x+31.7)<5.32&&abs(z-31.9)<5.32)return true;
    for(const [u,v,r] of columns)if((x-u)**2+(z-v)**2<(r+.26)**2)return true;
    return false;
  }
  function roof(x,z){
    let h=-Infinity;
    for(const contact of contacts)h=max(h,contact(x,z));
    return h;
  }
  return {ground:floor,blocked,roof};
}
