import {origin,sides,box,cut,rod,quad,patch,tri,disk,ring,tint,pick,range,tau,pi,paint,mats,rnd} from '../../graphics/model.js';

const white=0xffffff, limestone=0xe2e1d7,z=6.25, iron=0x42382e;
// Corner granite dado and recessed openings. The continuous inner wall is 38 cm behind the face.
function wall(a,b,y,h){
 if(b-a<.002)return;
 box((b+a)/2,y+h/2,z-.176,b-a,h,.352,white,'smoked');
}
function windowBay(x,y,width,upper,open){
 const h=1.376,base=1.15,cy=y+base+h/2;
 const a=x-width/2,b=x+width/2;
 wall(a,b,y,base);
 wall(a,b,y+base+h,3.583-base-h);
 // Dark interior recess with wood backing and a glint in the glazing.
 box(x,cy,z-.358,width,h,.056,0x191918,'timber');
 for(let s of sides){
   cut(x+s*(width/2-.069),cy,z-.121,.138,h,.281,limestone,'grain',.005);
   box(x+s*(width/2-.169),cy,z-.227,.059,h,.056,0x755640,'timber');
 }
 for(let s of sides){
   cut(x,cy+s*(h/2-.064),z-.12,width+.023,.131,.305,limestone,'grain',.006);
   box(x,cy+s*(h/2-.164),z-.226,width-.26,.052,.056,0x755640,'timber');
 }
 const count=upper?9:7;
 for(let j=1;j<=count;j++){
   const u=a+.12+(width-.24)*j/(count+1);
   const rust=pick([0x5e4433,0x493526,0x72422e,0x514133]);
   rod([u,cy-h/2+.119,z-.069],[u,cy+h/2-.119,z-.069],.013,rust,.013,8,false);
   if(upper)rod([u,cy-.025,z-.069],[u,cy+.025,z-.069],.019,rust,.019,8,false);
 }
 box(x,cy,z-.077,width-.24,.032,.031,0x543f30);
 if(upper&&open){
   const W=(width-.21)*.5,H=h-.197;
   for(let s of sides){
     const u=x+s*(width/2-.111+W/2);
     // Each opened shutter folds back against a narrow stile.
     const d=z+.058+(s<0?.014:0);
     box(u,cy,d-.01,W-.004,H,.026,0x432915,'timber');
     for(let j=0;j<4;j++){
       const X=u+((j+.5)/4-.5)*W;
       cut(X,cy,d+.01,W/4-.004,H-.009,.028,tint(pick([0x956443,0x805139,0x976344,0x956847]),range(.89,1.15)),'timber',.002);
     }
     for(let v of [-1,1]){
       cut(u,cy+v*(H*.35),d+.03,W,.075,.042,0x975f41,'timber',.005);
       const axle=u-s*W*.5;
       rod([axle,cy+v*H*.35-.061,d+.044],[axle,cy+v*H*.35+.061,d+.044],.016,iron);
       box(axle+s*.067,cy+v*H*.35,d+.055,.158,.037,.014,iron);
       for(let k of [-1,1])rod([u+k*W*.327,cy+v*H*.35,d+.051],[u+k*W*.327,cy+v*H*.35,d+.061],.011,iron);
     }
     box(u+s*(W*.5-.084),cy,d+.033,.128,.074,.027,0x372a1b);
     ring(u+s*(W*.5-.087),cy-.048,d+.063,.045,.009,0x765d42,20);
   }
 }else if(upper){
   for(let s of sides){
    cut(x+s*(width*.5-.105),cy,z+.011,.037,h-.167,.058,0x624731,'timber',.004);
    for(let v of [-1,1])box(x+s*(width*.5-.106),cy+v*h*.327,z+.037,.074,.067,.033,iron);
   }
 }
}
export function prepareInscription(text,kind){
 const key='inscription'+text;
 if(!mats[key])mats[key]=paint(kind===2?160:1024,kind===2?1550:240,(c,W,H)=>{
  c.fillStyle=kind?'#aa2b1d':'#9e9a84';c.fillRect(0,0,W,H);
  c.textAlign='center';c.textBaseline='middle';
  if(!kind){
    c.strokeStyle='#747266';c.lineWidth=7;c.strokeRect(7,7,W-14,H-14);
    c.strokeStyle='#cdc0a1';c.lineWidth=3;c.strokeRect(14,14,W-28,H-28);
  }
  c.font=(kind===2?'120':kind?'183':'190')+'px brush,STKaiti,serif';
  const draw=(fill,dx,dy)=>{
    c.fillStyle=fill;
    [...text].forEach((ch,i)=>c.fillText(ch,dx+(kind===2?W*.5:W-(i+.5)*W/text.length),dy+(kind===2?44+(i+.5)*(H-88)/text.length:H*.48)));
  };
  if(!kind)draw('#d2c8b1',2,4);
  draw(kind?'#20120d':'#4d5146',0,0);
 },16);
 return key;
}
function inscription(text,x,y,depth,w,h,kind){
 const key=prepareInscription(text,kind);
 quad([x-w/2,y-h/2,depth],[x+w/2,y-h/2,depth],[x+w/2,y+h/2,depth],[x-w/2,y+h/2,depth],white,key);
}
function handRing(x,y,d){
 rod([x,y,d-.024],[x,y,d+.027],.069,0x493827,.069,24);
 rod([x,y,d+.026],[x,y,d+.041],.027,0x735e44,.016,16);
 for(let k=0;k<18;k++){
  const p=i=>[x+.054*Math.cos(tau*i/18),y-.054+.054*Math.sin(tau*i/18),d+.039];
  rod(p(k),p(k+1),.008,0x8d7651,.008,6,false);
 }
}
function door(y,upper,front){
 const w=front?2.4:1.67,h=front?2.63:2.52;
 const green=upper?0xb4b29f:0x81988b;
 wall(-w/2,w/2,y+h,3.58-h);
 for(let s of sides){
   const x=s*(w/2-.122);
   cut(x,y+h/2,z-.071,.243,h,.385,front?green:limestone,'grain',.01);
   if(front)cut(x-s*.122,y+h/2,z-.048,.064,h,.276,0x7c8371,'grain',.008);
 }
 cut(0,y+.071,z-.015,w+.083,.144,.416,0xb6b09e,'grain',.009);
 cut(0,y+h-.067,z-.05,w+.01,.164,.387,front?green:limestone,'grain',.008);
 // Leaves sit in a separate plane, behind the frame.
 const breadth=(w-.45)*.5;
 for(let s of sides){
   const x=s*breadth/2;
   let depth=z-.159;
   box(x,y+h*.5,depth-.048,breadth-.004,h-.16,.054,0x311c14,'timber');
   for(let i=0;i<6;i++){
     cut(x+((i+.5)/6-.5)*breadth,y+h*.5,depth,breadth/6-.004,h-.205,.042,tint(0x76402a,range(.7,1.2)),'timber',.004);
   }
   for(let t of [.12,.81]){
      cut(x,y+h*t,depth+.026,breadth-.028,.089,.048,0x6a3925,'timber',.006);
      for(let k=0;k<5;k++)rod([x+(k-2)*breadth*.19,y+h*t,depth+.05],[x+(k-2)*breadth*.19,y+h*t,depth+.064],.014,0x503b28,.012,9);
   }
   handRing(.128*s,y+1.349,depth+.032);
   box(.11*s,y+1.125,depth+.042,.22,.064,.038,iron);
   if(front&&upper){
     // Paper is seasonal. The verse is representative; the carved lintel is documented.
     inscription(s>0?'一帆風順年年好':'萬事如意步步高',s*(w/2-.102),y+1.337,z+.126,.178,2.19,2);
   }
 }
 if(!front)return;
 cut(0,y+h+.031,z-.024,w+.14,.137,.431,green,'grain');
 if(upper){
   cut(0,y+3.061,z+.021,w+.087,.672,.229,0xb2af9d,'grain');
   cut(0,y+3.426,z+.038,w+.166,.086,.277,0xcdc8ae,'grain');
   inscription('为高必因',0,y+3.059,z+.137,2.29,.533,0);
   inscription('四季平安',0,y+2.542,z+.16,.895,.152,1);
 }else{
   const cy=y+2.892,d=z+.062,R=.58;
   disk(0,cy,d,R,0x14241f,64);
   const c=0x879989;
   for(let r of [.128,.36,.505,.59])ring(0,cy,d+.01,r,.045,c,48);
   for(let i=0;i<12;i++){
    const a=i*tau/12;
    const p=r=>[r*Math.sin(a),cy+r*Math.cos(a),d+.025];
    rod(p(.117),p(.527),.014,c,.017,7);
    const [u,v]=p(.306);
    ring(u,v,d+.032,.078,.02,0xa7b5a1,20);
   }
   cut(0,y+2.556,z+.105,w+.113,.12,.134,0x93a18c,'grain');
 }
}
export function joinery(y,side,level){
 const front=side===0,doorway=side!==1;
 const w=front?2.4:1.67;
 // The opening is backed by a deep, dark reveal, so the bars remain visible in silhouette.
 box(0,y+1.753,z-.408,z*2-.562,3.48,.063,0x342618);
 let last=-z;
 for(let i=-2;i<=2;i++){
   const x=i*2.487,win=level?1.25:1.144;
   const width=i===0&&doorway?w:win;
   wall(last,x-width/2,y,3.586);
   if(i===0&&doorway)door(y,level,front);
   else windowBay(x,y,width,level,level&&(front?Math.abs(i)===2:side===1?i===0:side===2?i===-1:i===2));
   last=x+width/2;
 }
 wall(last,z,y,3.586);
 for(let s of sides){
   const left=doorway?w*.5:0;
   const n=doorway?4:5;
   for(let j=0;j<n;j++){
    let width=(z-left)/n,x=s*(left+(j+.5)*width),h=(j===n-1?1.315:1.069);
    cut(x,y+h*.5,z+.006,width-.001,h,.036,level?0xe7e8df:0xe6deca,'grain',.002);
   }
   cut(s*(left+z)/2,y+.075,z+.024,z-left,.155,.058,level?0xd4d1c4:0xc8a979,'grain',.003);
 }
}


const frame=0x282521;
function bench(x,y,d,len){
 for(let j=0;j<3;j++)cut(x,y+.415,d+.108*(j-1),len,.047,.104,0x966747,'timber',.005);
 for(let s of sides){
   const u=x+s*(len/2-.193);
   for(let k of sides)rod([u+s*.06,y,d+k*.161],[u,y+.387,d+k*.112],.032,0x503526,.027,7);
   cut(u,y+.368,d,.08,.05,.31,0x8f5736,'timber');
 }
 cut(x,y+.276,d,len-.411,.069,.051,0x7b5030,'timber');
}
function chair(x,y,d,ang){
 origin(x,y,d,ang);
 for(let s of sides){
   const u=s*.194;
   rod([u,0,.221],[u,.44,.16],.014,frame,.014,8);
   rod([u,0,-.193],[u,.43,-.194],.015,frame,.015,8);
   rod([u,.43,-.194],[u,.81,-.261],.015,frame,.015,8);
   rod([u,.404,-.196],[u,.404,.215],.015,frame,.015,8);
   rod([u,.213,-.185],[u,.213,.194],.009,frame,.009,7);
 }
 for(let i=0;i<5;i++)cut(0,.43,-.163+.084*i,.424,.027,.073,0xaf7141,'timber',.003);
 for(let i=0;i<2;i++)cut(0,.68+i*.097,-.22-i*.018,.42,.081,.026,0x9b6136,'timber',.003);
 for(let i=0;i<3;i++)rod([-.2,.18+.112*i,.203],[.2,.18+.112*i,.203],.009,frame,.009,7);
 for(let s of sides)for(let v of [.68,.777])rod([s*.193,v,-.18],[s*.193,v,-.253],.01,frame);
 origin();
}
function table(x,y,d){
 for(let i=0;i<6;i++)cut(x,y+.749,d-.286+i*.114,1.159,.039,.109,tint(0x98603a,range(.8,1.27)),'timber',.003);
 for(let s of sides){
   for(let j of sides)rod([x+s*.544,y,d+j*.329],[x+s*.504,y+.73,d+j*.278],.016,frame);
   rod([x+s*.504,y+.715,d-.302],[x+s*.504,y+.715,d+.302],.018,frame);
   rod([x-.52,y+.704,d+s*.256],[x+.52,y+.704,d+s*.256],.018,frame);
   rod([x+s*.528,y+.261,d-.302],[x+s*.528,y+.261,d+.302],.013,frame);
 }
}
function brazier(x,y,d,r){
 for(let j=0;j<3;j++){
   const a=j*tau/3;
   rod([x+r*.85*Math.cos(a),y,d+r*.85*Math.sin(a)],[x+r*.7*Math.cos(a),y+.21,d+r*.7*Math.sin(a)],.019,frame);
 }
 for(let [h,H,a,b,col] of [[.127,.15,.81,.86,0x5b5a51],[.15,.36,.86,.994,0x847e70],[.36,.379,1.036,1.036,0x716f65],[.38,.385,.884,.884,0x352a22]])
   rod([x,y+h,d],[x,y+H,d],r*a,col,r*b,28);
 for(let i=0;i<7;i++)rod([x-.12,y+.392,d+(i-3)*.04],[x+.12,y+.392,d+(i-3)*.04],.006,frame);
}
export function galleryLife(){
 origin();
 bench(4.27,.72,6.51,1.757);
 bench(-3.95,4.46,6.502,1.895);
 table(-7.542,4.46,8.078);
 chair(-6.684,4.46,7.981,-1.41);
 chair(-7.79,4.46,7.483,.12);
 brazier(-7.968,4.46,5.886,.19);
 brazier(-7.967,4.46,5.453,.171);
}

