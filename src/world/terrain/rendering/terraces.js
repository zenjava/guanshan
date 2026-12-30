import {V,origin,cut,box,rod,tint,quad,tri,patch,pick,range,pi,rnd,sides,flush,paint,mats} from '../../graphics/model.js';
import {wallGarden} from '../../village/rendering/wall-garden.js';
import {lampBase,lampFace} from '../../village/rendering/street-light.js';
import {spray,turf,blade} from '../../flora/rendering/plants.js';
import * as T from 'three';
// Descending from the forecourt. Follow the last turn under the parapet and the two
// landings in the approach footage. Heights and counts are interpolated estimates.
const route=[
 [11.724,0,12.746,6],
 [11.724,-1.107,14.762,0],
 [12.47,-1.107,15.72,15],
 [17.06,-3.856,17.609,0],
 [18.917,-3.856,18.373,24],
 [25.89,-8.54,21.38,0],
].map(([x,y,z,n])=>({p:V(x,y,z),n}));
let running=0;
for(let i=1;i<route.length;i++){
  const from=route[i-1],to=route[i];
  from.length=to.p.distanceTo(from.p);
  from.offset=running;
  running+=from.length;
}
export const ascent=running;
export function stairPoint(t){
 const d=T.MathUtils.clamp(t,0,1)*running;
 for(let j=0;j<route.length-1;j++){
   const from=route[j];
   if(d<=from.offset+from.length+.00001)return from.p.clone().lerp(route[j+1].p,(d-from.offset)/from.length);
 }
 return route.at(-1).p.clone();
}
const pale=0xe4e0d8,stone=0xcac4b4,slate=0x92958d;
function stairRun(a,b,n,side=false){
 const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz),rise=(a.y-b.y)/n,step=l/n;
 const ang=Math.atan2(dx,dz);
 origin(a.x,a.y,a.z,ang);
 const width=side?2.012:1.55;
 if(n===0){
    box(0,-.906,l/2,width,1.785,l+.019,0xa6a196,'rock');
    for(let k=0;k<4;k++)cut(0,-.071,l*(k+.5)/4,width,.137,l/4-.004,0xd7d3c3,'step',.008);
 }else{
   for(let i=0;i<n;i++){
     let y=-i*rise-.009,d=(i+.5)*step;
     const make=rnd();
     const split=make<.41?range(-.435,.32):width/2;
     box(0,y-1.49,d,width,2.692,step+.008,0xa9a69e,'stone');
     for(let [start,end] of [[-width/2,split],[split,width/2]]){
       if(end-start<.01)continue;
       let color=tint(pick([0xb5ada0,0x9e978f,0x939694,0xaaa993,0xa9a89c,0xc6c3b5]),range(.77,1.07));
       cut((start+end)/2,y-.108+range(-.004,.004),d,end-start-.002,.215,step+range(.035,.066),color,'step',range(.009,.023));
     }
     if(split<width/2&&rnd()<.48)turf(split,y,d+.05,range(.036,.124),7);
     for(let s of sides)if(rnd()<.92)turf(s*(width*.5-range(.015,.16)),y+.003,d-.034,range(.071,.231),range(7,16));
   }
 }
 if(!side){
   for(let s of sides){
     const wallX=s*.921;
     const level=t=>(b.y-a.y)*t;
     for(let sign of sides){
       const x=wallX+sign*.142;
       quad([x,-2.51,0],[x,level(1)-2.51,l],[x,level(1)+.51,l],[x,.51,0],0xc9c6b8,'stone',l/2.028,1.24,.61,.47);
     }
     const pieces=Math.max(1,Math.round(l/.785));
     for(let j=0;j<pieces;j++){
       let i=j/pieces,k=(j+1)/pieces-.00068;
       const c=tint(pick([0xb9b3a4,0xa5a196,0xaca79e,0xb5b3ae]),range(.78,1.16));
       const w=range(.151,.168),h=range(.592,.606);
       const P=(t,s,y)=>[wallX+w*s,level(t)+y,t*l];
       quad(P(i,-1,h),P(i,1,h),P(k,1,h),P(k,-1,h),c,'step',.263,.484,range(0,1),j*.57);
       for(let v of sides)quad(P(i,v,.472),P(k,v,.472),P(k,v,h),P(i,v,h),tint(c,.74),'step',.451,.097,j*.68,.37);
       for(let t of [i,k])quad(P(t,-1,.472),P(t,1,.472),P(t,1,h),P(t,-1,h),0xb1ac9c,'step',.2,.092);
     }
     for(let t of [0,1])quad([wallX-.141,level(t)-2.48,l*t],[wallX+.141,level(t)-2.48,l*t],
        [wallX+.141,level(t)+.5,l*t],[wallX-.141,level(t)+.5,l*t],0xb8b19d,'stone',.13,1);
     rod([s*.76,.117,0],[s*.76,level(1)+.119,l],.019,0x9da6a8,.019,8,false);
   }
 }
 origin();
}
function stairway(){
 for(let k=0;k<route.length-1;k++){
   const {p,n}=route[k];
   if(k===1){
     box(11.777,-2.878,15.614,2.227,3.443,1.905,0xb1a69b,'stone');
     cut(11.777,-1.188,15.614,2.208,.155,1.893,0xb4b5a8,'step');
     box(10.78,-1.837,15.586,.271,2.475,1.867,0xd3cec1,'stone');
     cut(10.78,-.573,15.586,.335,.162,1.891,0xbeb8ae,'step');
     box(11.720,-1.827,16.494,1.944,2.487,.278,0xd1cdbe,'stone');
     cut(11.723,-.567,16.501,2.04,.16,.312,0xc0bbac,'step');
     turf(11.02,-1.101,16.174,.286,23);
   }else stairRun(p,route[k+1].p,n);
 }
 stairRun(V(11.922,2.085,7.976),V(11.922,0,11.665),12,true);
}
// On-site photographs show variable run lengths, weathered corners and grass in joints.
function slabPath(x1,z1,x2,z2,y,w,size,flag=false){
 const len=Math.hypot(x2-x1,z2-z1),angle=Math.atan2(x2-x1,z2-z1);
 origin(x1,y,z1,angle);
 let run=0;
 for(let i=0;run<len-.005;i++){
   let L=range(.69,1.35)*size;
   if(len-run<L+size*.42)L=len-run;
   const c=tint(pick(flag?[0xd6d1c8,0xc7c5b7,0xe3ded0,0xdad6c6]:[0xc6c1b5,0xb7b1a5,0xc5bfaa,0xa29f97,0x9c9b92,0xacaea7]),range(.81,1.12));
   cut(0,-.064+range(-.003,.003),run+L/2,w-.004,.124,L-range(.004,.013),c,flag?'grain':'step',flag?.005:.012);
   if(!flag&&rnd()<.263)turf((rnd()<.5?-1:1)*w*.4,.002,run,range(.028,.153),5);
   run+=L;
 }
 origin();
}
function ledge(x1,z1,x2,z2,h,w){
 const len=Math.hypot(x2-x1,z2-z1),angle=Math.atan2(x2-x1,z2-z1);
 origin(x1,0,z1,angle);
 box(0,h/2-1,len/2,w,h+1.81,len,0xe0dacf,'rock');
 for(let j=0;j<len;j+=range(1.2,2.6)){
    if(rnd()<.77)turf((rnd()<.5?1:-1)*.484*w,h-.013,j,range(.036,.244),range(9,21));
 }
 origin();
 for(let i=0;i<3;i++){
    const dist=w*((i+.5)/3-.5),dx=dist*Math.cos(angle),dz=-dist*Math.sin(angle);
    slabPath(x1+dx,z1+dz,x2+dx,z2+dz,h,w/3,.94);
 }
}
function signboard(){
 const key='signboard';
 mats[key]=paint(880,438,(c,W,H)=>{
   c.fillStyle='#5d2216';c.fillRect(0,0,W,H);
   c.strokeStyle='#c9a673';c.lineWidth=4;c.strokeRect(14,14,W-28,H-28);
   c.font='52px brush,STKaiti,serif';c.textAlign='center';c.fillStyle='#e1c68e';
   c.fillText('观 山 李 氏 民 居',W/2,91);
   c.font='30px serif';c.fillText('池塘湖番仔楼',W/2,153);
   c.font='23px serif';
   for(let [j,line] of ['番仔楼坐落于南安市眉山乡观山村，依山而建。','主楼上下两层，各有环廊。红砖拱券与石柱相接，','形成五十六道拱。主屋与副楼之间设有连廊。','保护历史建筑，请爱护古厝。'].entries())c.fillText(line,W*.5,226+42*j);
 },10);
 // Mounted on the outside wall parallel to the upper landing. Keep the
 // stair width clear; the board is visible from the photographed corner.
 origin(13.83,2.314,6.166,-.026);
 for(const s of sides)for(const h of [.12,1.11])
   cut(s*.764,h,-.104,.078,.068,.221,0x4f453b,'timber',.004);
 for(let s of sides)cut(s*.764,.736,0,.137,1.466,.152,0x883720,'timber');
 cut(0,.901,0,1.576,.879,.068,0x652410,'timber');
 quad([-.699,.551,.04],[.699,.551,.04],[.699,1.264,.04],[-.699,1.264,.04],0xffffff,'signboard');
 cut(0,1.397,0,1.752,.088,.179,0x722818,'timber');origin();
}
function crossing(fence){
 const x=-7.62,y=4.465;
 cut(x,y-.153,-10.804,1.37,.268,4.203,0xc6c6b7,'grain',.013);
 for(let s of sides){
   const u=x+s*.607;
   cut(u,2.107,-10.656,.217,4.227,.248,0xb3ad9f,'grain',.017);
   cut(u,4.05,-10.656,.28,.202,.336,0xc4c0b0,'step');
   fence(u,-8.889,u,-12.708,y,.864);
 }
 cut(x,4.112,-10.656,1.487,.214,.306,stone,'grain');
 for(let j=0;j<17;j++)box(x,y-.011,-8.949-j*.223,1.345,.036,.22,tint(0xac8055,range(.81,1.22)),'timber');
 for(let i=0;i<10;i++){
    const h=2.079+.235*i;
    cut(-8.263-.309*i,h-.094,-11.68,.323,.19,1.54,0xbdb7a5,'step');
 }
}
function forewall(){
 // Low masonry parapet. The entry for the dogleg is open to the right.
 box(-3.51,.223,12.771,23.78,.474,.251,0xc3a991,'brick');
 for(let k=0;k<24;k++)cut(-14.924+k*.992,.513,12.765,.989,.121,.34,0xbeb8ac,'step');
 wallGarden();
 for(let i=0;i<117;i++)turf(range(-17.01,10.37),0,12.945,.16*range(.34,1.5),9);
 for(let i=0;i<9;i++)turf(range(-15.3,8.05),.015,12.619,range(.041,.165),10);
}
// The blue foot, angled module and lamp arm face the photographed stair.
function streetLight(){
 origin(...lampBase);
 const enamel=0xe4e4d9,bolt=0x7d8380,blue=0x285279;
 cut(0,-.126,0,.40,.277,.409,0xa89b81,'rock',.017);
 box(0,.027,0,.249,.028,.249,blue);
 for(const s of [-.093,.093])for(const z of [-.093,.093])rod([s,.039,z],[s,.066,z],.013,bolt,.012,6);
 rod([0,.03,0],[0,1.33,0],.081,blue,.073,14);
 rod([0,1.33,0],[0,5.12,0],.073,enamel,.041,14);
 for(const [h,r,col] of [[.064,.095,blue],[1.315,.076,blue],[1.362,.075,bolt],[4.48,.051,bolt],[4.89,.051,bolt],[5.14,.052,enamel]]){
  rod([0,h-.021,0],[0,h+.021,0],r,col,r,14);
 }
 for(let k=0;k<7;k++){
  const loc=i=>[i*.143,4.496+.457*Math.sin(i*.198),0];
  rod(loc(k),loc(k+1),.026,enamel,.026,9);
 }
 rod([0,4.86,0],[.63,4.848,0],.015,enamel,.014,8);
 cut(1.075,4.953,0,.43,.068,.211,0xc8cac1,'',.027);
 box(...lampFace,.267,.013,.184,0xf8f2da);
 for(let x=0;x<6;x++)box(.995+.029*x,4.991,0,.011,.012,.155,bolt);
 const panel=(x,z,h=0)=>[x,5.253+x*.31-z*.23+h,z];
 for(const s of [-1,1])rod([0,5.041,0],panel(.22*s,0,-.027),.018,bolt,.018,6);
 const corner=[panel(-.44,-.299),panel(-.44,.299),panel(.44,.299),panel(.44,-.299)];
 quad(...corner,0x193351);
 quad(...corner.map(([x,y,z])=>[x,y-.024,z]).reverse(),0xbfc1b8);
 for(let j=0;j<4;j++){
   const a=corner[j],b=corner[(j+1)%4],lower=([x,y,z])=>[x,y-.024,z];
   quad(a,b,lower(b),lower(a),0xa8b1b6);
   rod(a,b,.009,enamel,.009,4);
 }
 for(let k=1;k<6;k++)rod(panel(-.44+.88*k/6,-.299,.003),panel(-.44+.88*k/6,.299,.003),.0025,0x9ab7c4,.0025,4,false);
 for(let k=1;k<4;k++)rod(panel(-.44,-.299+.598*k/4,.003),panel(.44,-.299+.598*k/4,.003),.0028,0x8dabbc,.0028,4,false);
 // Municipal wheeled bin, set against the low outside wall.
 origin(25.155,-8.569,22.841,1.07);
 const green=0x3e7556;
 cut(0,.411,0,.484,.702,.458,green,'',.044);
 cut(0,.782,-.008,.534,.064,.51,0x2d5a40,'',.017);
 cut(0,.833,-.008,.535,.047,.52,0x4f8160,'',.017);
 for(const s of [-1,1]){
   box(s*.197,.471,.226,.015,.563,.012,0x3a6644);
   rod([s*.214,.082,-.164],[s*.266,.082,-.164],.085,0x33332f,.085,11);
   rod([s*.261,.082,-.164],[s*.269,.082,-.164],.034,0x75716d,.034,9);
 }
 box(0,.855,.204,.162,.034,.045,0x447454);
 origin();
}
export function terraces(fence){
 streetLight();
 // Court extends 4 m to the edge of the retaining bank.
 box(-2.212,-2.817,1.015,29.96,5.537,23.914,0xd4c8ae,'rock');
 box(-2.212,-.111,1.021,29.939,.161,23.911,0x9a9889,'grain');
 for(let j=0;j<6;j++)slabPath(-17.18,9.074+j*.702,12.759,9.074+j*.702,.0,.704,1.18,true);
 for(let j=0;j<3;j++)slabPath(9.165+j*.734,8.749,9.165+j*.734,-10.939,0,.734,.978);
 for(let j=0;j<3;j++)slabPath(-17.16,-9.144-j*.718,11.358,-9.144-j*.718,0,.718,.93);
 slabPath(-9.374,-9.161,-9.374,8.808,0,1.233,.731);
 for(let i=0;i<3;i++)slabPath(-16.752+.774*i,-10.82,-16.752+.774*i,8.82,.009,.775,.93);
 for(let i=0;i<3;i++)slabPath(-15.03,-8.559+i*.749,-9.589,-8.559+i*.749,0,.751,1.208);
 for(let j=0;j<4;j++){
   let z=-11.608-j*1.644,h=[2.082,4.379,6.258,7.855][j];
   ledge(-17.24,z,12.91+j*1.41,z,h,1.646);
 }
 ledge(11.927,-10.826,11.927,8.043,2.086,2.01);
 ledge(13.893,-12.344,13.893,5.998,4.062,1.949);
 ledge(15.628,-13.995,15.628,2.04,5.864,1.635);
 for(let [x,z,X,Z,y] of [[11.036,-10.745,11.036,5.907,2.087],[-17.026,-10.849,-8.429,-10.849,2.087],[-6.853,-10.849,10.767,-10.849,2.087],[-17.083,-10.821,-17.083,8.832,.01]])fence(x,z,X,Z,y,.857);
 stairway();
 crossing(fence);
 signboard();
 // Channel and recessed water pipe around the granite plinth.
 for(let i=0;i<4;i++){
   origin(0,0,0,i*pi/2);
   for(let s of sides){
    const x1=s*(i===0?1.897:0),x2=s*8.901;
    box((x1+x2)/2,.003,8.938,Math.abs(x2-x1),.009,.191,0x655d4f,'step');
    rod([x1,.038,8.921],[x2,.038,8.921],.029,0xb2b6b6,.029,9,false);
   }
 }
 origin();
 forewall();flush();
}
