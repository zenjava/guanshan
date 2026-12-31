import {buildStructure} from '../../graphics/mesh-core.js';
import {origin,box,quad,rod,patch,ring,disk,sides,tint,mats,paint,markDeck} from '../../graphics/mesh-core.js';
import {heritagePlots} from './heritage-ground.js';
import {place,colour,hash,tileRoof} from './heritage-roof.js';
import {layout} from '../application/heritage-plan.js';
import {buildChengqi} from './chengqi.js';
import {buildPlatform} from './heritage-base.js';
import {buildDaqian} from './heritage-daqian.js';
import {buildSpecial} from './heritage-special.js';
const {PI,sin,cos,abs,min,max}=Math;
const bone=0xddd0b8, pale=0xe4decc, slate=0x818477, wood=0x503128,ink=0x211915;

function face(x,y,z,w,h,col,mat='',u=1,v=1){
 quad([x-w*.5,y-h*.5,z],[x+w*.5,y-h*.5,z],[x+w*.5,y+h*.5,z],[x-w*.5,y+h*.5,z],col,mat,u,v);
}
export function panels(){
 // Local relief patterns in a single atlas. Pigment, rosettes and hand-cut
 // lattice are procedural interpretations of the same village's ornament.
 mats['old-decoration']=paint(1536,384,(c,W,H)=>{
  c.fillStyle='#5e392c';c.fillRect(0,0,W,H);
  c.strokeStyle='#cba76f';c.lineWidth=5;
  c.strokeRect(7,7,W-14,H-14);c.strokeRect(19,19,W-38,H-38);
  for(let i=0;i<9;i++){
    c.save();c.translate((i+.5)*W/9,H*.5);c.scale(.93,1.58);
    c.fillStyle=i%2?'#675342':'#364844';c.beginPath();c.moveTo(0,-92);c.lineTo(89,0);c.lineTo(0,92);c.lineTo(-89,0);c.closePath();c.fill();c.stroke();
    c.lineWidth=2.65;
    for(let j=0;j<8;j++){
     c.rotate(PI/4);c.fillStyle=(i+j)%2?'#9d664c':'#9e885b';
     c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-28,-10,-13,-43,0,-58);c.bezierCurveTo(16,-41,22,-18,0,0);c.fill();c.stroke();
    }
    c.beginPath();c.arc(0,0,9,0,2*PI);c.fillStyle='#cdb484';c.fill();c.restore();
  }
 },29);
 const makeSign=(name,text,w,h,bg,fg,vert=false)=>{
   mats[name]=paint(w,h,(c,W,H)=>{
    c.fillStyle=bg;c.fillRect(0,0,W,H);
    c.strokeStyle=fg;c.lineWidth=2;c.strokeRect(5,5,W-10,H-10);
    c.textAlign='center';c.textBaseline='middle';
    c.font=Math.floor(vert?min(W*.79,H*.89/text.length):min(H*.79,W*.9/text.length))+'px brush,STKaiti,serif';
    [...text].forEach((a,i)=>{
      const X=vert?W*.5:W*(i+.5)/text.length,Y=vert?H*(.047+.89*(i+.5)/text.length):H*.5;
      c.fillStyle='#311811';c.fillText(a,X+2,Y+3);c.fillStyle=fg;c.fillText(a,X,Y);
    })
   },18)
 };
 makeSign('family-hall','眉山家风记忆馆',192,1152,'#722820','#dec7a1',true);
 makeSign('house-number','5',128,90,'#1f5380','#e6eee8');
}
function grille(x,y,z,w=.74,h=.96,round=false){
 if(round){
   const r=.52;
   disk(x,y,z+.012,r,0x2f2920,24);
   ring(x,y,z+.016,r,.083,bone,24);
   ring(x,y,z+.023,r-.075,.022,slate,24);
   for(let k=-2;k<=2;k++){const d=.155*k,H=Math.sqrt(.41*.41-d*d);box(x+d,y,z+.043,.053,H*2,.067,slate,'grain')}
   return;
 }
 box(x,y,z+.006,w+.18,h+.16,.083,0xbdb7a5,'grain');
 box(x,y,z+.048,w,h,.031,ink,'timber');
 for(const s of sides){
  box(x+s*(w*.5-.018),y,z+.077,.074,h+.036,.081,slate,'pillar');
  box(x,y+s*(h*.5-.022),z+.083,w,.06,.082,0x7d8478,'grain');
 }
 const n=w>.78?5:4;
 for(let i=1;i<n;i++)box(x+w*(i/n-.5),y,z+.075,.048,h,.083,0x7b887b,'grain');
 box(x,y-h*.5-.084,z+.088,w+.25,.06,.227,0xa9a698,'step');
}
function chamber(h,p,x,w,e,zc,depth,windows=1){
 const z=zc+depth/2;
 const heavy=h.id==='H11'||h.id==='H07'||h.id==='H14';
 const color=colour(heavy?0xeacdc3:0xffebe1,x+zc+h.z,.09);
 const tintStone=h.id==='H12'?0x79867e:heavy?0xa49f90:0xd1c4ac;
 box(x,p.stone/2+.18,zc,w,p.stone-.36,depth+.014,tintStone,'grain');
 box(x,(p.stone+e-.125)/2,zc,w,e-.125-p.stone,depth,color,'brick');
 box(x,p.stone+.036,z+.028,w,.07,.077,tintStone,'stone');
 box(x,e-.291,z+.048,w,.089,.11,bone,'plaster');
 box(x,e-.192,z+.062,w+.033,.09,.128,0xb8aa94,'step');
 box(x,.637,z+.052,w,.156,.138,tintStone,'stone');
 const n=Math.max(1,Math.round(w/1.41));
 for(let i=1;i<n;i++)face(x+w*(i/n-.5),.5*(p.stone+.728),z+.009,.012,p.stone-.728,0x9a9180,'stone');
 for(let j=0;j<windows;j++){
  const u=x+w*((j+1)/(windows+1)-.5);
  const round=h.id==='H11'&&abs(u-p.shift)>p.half-4.1;
  grille(u,p.stone+.48+(e-p.stone)*.192,z,.66+.11*hash(x),.86+.132*hash(x-.5),round);
 }
}
function lantern(x,y,z){
 rod([x,y+.18,z],[x,y+.55,z],.009,0x4c3128,.009,5);
 for(const s of sides){
   rod([x,y,z],[x,y+s*.205,z],.204,0xdcc8a9,.087,12);
   rod([x,y+s*.197,z],[x,y+s*.234,z],.087,0x564237,.084,10);
 }
 rod([x,y-.227,z],[x,y-.416,z],.014,0xb95337,.027,6);
}
function portal(h,p,s,entrance){
 const {e,main,x,entry}=s,f=p.f;
 const depth=main?1.67:.88,z=f-depth,dk=main?.93:.631,lint=e-.67;
 const top=main?2.92:2.56,bottom=.5;
 if(main)entrance(h,x,z);
 box(x,lint+.078,z+.11,entry+.08,.22,.38,0x60402e,'timber');
 box(x,top+.11,z,entry,.23,.33,pale,'pillar');
 if(e-.16>top+.225)box(x,(e+top+.059)/2,z,entry,e-top-.378,.163,0x563529,'timber');
 for(const sign of sides){
   const end=x+sign*(entry*.5-.142),edge=x+sign*(entry*.5+dk)/2;
   const panelW=entry*.5-dk;
   box(edge,(top+.47)*.5,z,panelW,top-.47,.206,0xbeb298,'grain');
   if(main){
    box(edge,1.9,z+.111,panelW*.66,1.63,.034,0x644f3c,'timber');
    for(let k=0;k<3;k++)face(edge,1.34+k*.54,z+.134,panelW*.58,.455,0xeed8b6,'old-decoration',.338,1);
   }
   const a=x+sign*dk;
   box(a,(top+.5)/2,z+.11,.223,top-.5,.32,0x859083,'pillar');
   if(!main){
     const lo=x+sign*(dk-.04);
     box(lo,(top+.51)/2,z-dk*.52,.116,top-.51,dk,0x3f2924,'timber');
     for(const hh of [.71,1.53,top-.21])box(lo,hh,z-dk*.48,.138,.087,dk,0x533833,'timber');
     ring(lo,1.538,z+.006,.078,.018,0x906e41,12);
     continue;
   }
   for(let j=0;j<3;j++){
    const Y=[.6,.82,1.16][j],S=.411-.067*j;
    box(end,Y,f-.269,S,.186,S,0x968e7c,'grain');
   }
   box(end,2.16,f-.269,.252,2.29,.268,0x7b7664,'pillar');
   for(let j=0;j<4;j++){
     const span=.34+j*.126;
     box(end,e-.742+j*.151,f-.28,span,.134,.33+.15*j,j%2?0xa08662:0x744529,'timber');
     face(end,e-.738+j*.151,f-.108+.075*j,span-.066,.107,0xf8e4c2,'old-decoration',.27,1);
   }
   const back=sign*(entry/2-.016)+x;
   box(back,(e+.34)/2,f-depth*.5,.124,e-.69,depth,.0+0xb38c6c,'brick');
   box(back,.847,f-depth*.5,.144,.784,depth,0xb8b098,'stone');
   if(h.id==='H12'||h.id==='H04')lantern(x+sign*(entry*.277),e-1.135,f-.74);
 }
 box(x,e-.428,f-.26,entry+.2,.293,.321,0x54392a,'timber');
 face(x,e-.426,f-.097,entry-.33,.243,0xffead1,'old-decoration',entry/2.91,1);
 box(x,top+.097,z+.179,dk*2+.488,.219,.153,0x888972,'grain');
 face(x,top+.097,z+.256,dk*2-.026,.164,0xeee0c7,'old-decoration',.778,1);
 if(main&&h.id==='H01'){
   box(x+entry*.5-.138,1.903,f-.084,.369,2.09,.116,0x762e22,'timber');
   face(x+entry*.5-.138,1.903,f-.024,.349,2.046,0xffffff,'family-hall');
   face(x-entry*.5+.147,2.972,f-.121,.205,.143,0xffffff,'house-number');
 }
 const w=main?2.86:1.77;
 for(let i=0;i<3;i++){
   const Z=f+.155+i*.31,Y=.495-i*.15;
   box(x,(Y+.045)/2,Z,w+.04*i,Y-.045,.311,0xb3a68e,'stone');
   box(x,Y-.028,Z+.009,w+.048*i+.022,.057,.32,colour(0xc7baa4,h.x+i),'step');
 }
}
function wings(h,p){
 const mid=(p.front+p.back)*.5,length=p.front-p.back;
 box(p.shift,.219,mid,p.w-3.09,.384,length+.174,0x998f7c,'pave');
 for(const side of sides){
   const X=p.shift+side*(p.w/2-.195);
   const outer=p.shift+side*(p.half-.362);
   box(outer,.92,mid,.253,1.67,length+.052,0x9a9484,'rock');
   box(outer,2.536,mid,.238,1.59,length+.046,0xeed8c5,'brick');
   box(X,1.93,mid,.286,2.861,length+.104,0xf8e4d8,'brick');
   box(X,1.007,mid,.298,1.078,length+.129,0xb5ae9f,'stone');
   box(X-side*.73,.281,mid,1.457,.431,length+.12,0xb5ad98,'step');
   const col=p.shift+side*(p.w/2-1.63);
   box(col,1.942,mid,.164,2.93,.172,0x634032,'timber');
   box(col,.656,mid,.31,.337,.306,slate,'pillar');
   box(col,3.294,mid,.23,.19,length+.18,0x68432a,'timber');
   if(p.wide){
    const lane=p.shift+side*(p.w+p.wing)*.5;
    box(lane,.28,mid,p.wing-.34,.426,length+.26,0xb5ab98,'pave');
   }else box(p.shift+side*(p.half-p.wing*.5),1.875,mid,p.wing-.46,2.98,length+.16,0xe2c6ad,'brick');
   const depth=p.wide?2.34:p.wing+1.74;
   tileRoof(h,'沿廊'+side,X+side*(depth*.5-1.821),mid,length+1.37,depth,3.48,.274*depth,.108,PI*.5);
   if(p.wide)tileRoof(h,'边巷'+side,outer-side*.673,mid,length+.92,2.047,3.331,.74,.138,PI*.5);
 }
}
function rails(h,p){
 if(h.id==='H11'){
  for(const sign of sides){
   const length=h.right-1.826,x=sign*(1.52+length*.5),z=h.fore-.24;
   box(x,.153,z,length,.21,.197,0xbbac96,'step');
   box(x,.807,z,length,.097,.216,0xcbbaa1,'grain');
   const n=Math.round(length/.46);
   for(let i=0;i<=n;i++){
     const u=x+length*(i/n-.5);
     if(!(i%7)||i===n)box(u,.469,z,.175,.879,.179,0xbeb7a7,'pillar');
     else{
      rod([u,.243,z],[u,.47,z],.066,0xb2a991,.086,6,false);
      rod([u,.47,z],[u,.777,z],.086,0xb2a991,.041,6,false);
     }
   }
  }
 }
 if(h.id==='H12'){
   for(const sign of sides){
    const x=sign*1.08,z=h.fore-1.29;
    box(x,.136,z,.38,.18,.375,0xd8d0bf,'grain');
    box(x,.674,z,.235,.912,.234,0xc5bfb1,'pillar');
    box(x,1.174,z,.282,.085,.284,pale,'grain');
    rod([x,1.215,z],[x,1.323,z],.145,0xc5baa7,.082,4);
   }
 }
}
function courtyard(h,entrance){
 const p=layout(h),{f,b,d0,d1,front,back,shift,annex}=p;
 place(h);
 const width=h.w-.54;
 box(0,.237,(f-b+.32)*.5,width,.348,f+b-.32,0x958671,'stone');
 box(0,.35,(f+front)*.5,width,.29,f-front,0xcabca6,'pave');
 box(shift,.526,back+.49,p.w-1.12,.244,1.18,0xb5a994,'step');
 for(const s of p.segs){
  const {e,main,x,entry,w}=s,m=main?.002:.04;
  const dep=f-front-.16;
  if(entry){
    const dw=(w-entry)*.5;
    for(const side of sides){
      const dx=x+side*(w+entry)*.25;
      chamber(h,p,dx,dw-m,e,f-dep*.5,dep,main&&(!p.wide||h.id==='H11')?2:1);
      box(x+side*(entry*.5-.1),1.84,front+dep*.37,.15,2.741,dep*.742,0xa18c75,'stone');
    }
    portal(h,p,s,entrance);
  }else chamber(h,p,x,w-.1,e,f-dep*.5,dep,1);
  const backHeight=p.rear-(main?0:.539),backDepth=d1-.414;
  chamber(h,p,x,w-2*m,backHeight,back-backDepth*.5,backDepth,main?0:2);
  if(main){
   box(x,1.898,back+.025,3.272,2.651,.237,0x50342a,'timber');
   for(let i=0;i<6;i++){
     const X=x-1.35+i*.54;
     box(X,1.911,back+.174,.484,2.372,.083,0x6c4131,'timber');
     face(X,2.328,back+.217,.396,1.268,0x231916);
     for(let j=-2;j<=2;j++)box(X+j*.077,2.334,back+.237,.029,1.26,.047,0x916144,'timber');
     face(X,1.222,back+.217,.39,.693,0xeadbc6,'old-decoration',.117,1);
   }
   for(const sign of sides){
    const u=x+sign*1.82;
    box(u,2.134,back+.61,.217,3.323,.23,wood,'timber');
    box(u,.79,back+.61,.34,.311,.373,slate,'grain');
    grille(x+sign*(w*.31),2.243,back+.013,.96,1.35);
   }
   box(x,3.735,back+.62,w-.66,.242,.23,0x674029,'timber');
   face(x,3.735,back+.737,w-.91,.203,0xe9dbbf,'old-decoration',3.338,1);
  }
  tileRoof(h,(main?'前厅':'护厝前')+x,x,b-d0*.5,w+.118,d0+.05,e,main?1.54:1.28,main?p.bow:p.bow*.78);
  tileRoof(h,(main?'后厅':'护厝后')+x,x,-b+d1*.5,w+.166,d1+.138,backHeight,main?1.791:1.377,main?p.bow*1.1:p.bow*.691);
 }
 wings(h,p);
 // Attached gable-ended range on the east side of the lower court.
 if(annex>0){
  const x=h.w*.5-annex*.5;
  box(x,.931,-.042,annex-.39,1.62,h.d-.83,0xa39682,'rock');
  box(x,2.564,-.054,annex-.458,1.67,h.d-.896,0xf2d7c9,'brick');
  if(h.id==='H04'||h.id==='H01'){
    box(x,1.536,p.f-.061,1.449,2.161,.152,0xd9cdb9,'grain');
    box(x,1.454,p.f+.038,1.198,2.047,.12,0x523028,'timber');
    face(x,2.687,p.f+.036,1.302,.151,0xeee2cc,'old-decoration',.48,1);
  }
  tileRoof(h,'长边房',x,0,h.d-.131,annex,3.478,.34*annex,.133,PI/2);
  place(h,h.w*.5-.22,0,PI/2);
  for(let i=0;i<4;i++)grille((i-1.5)*h.d*.206,2.523,.01,.67,.686);
  place(h);
 }
 for(const sign of sides){
   place(h,sign*(h.w/2-.331),0,sign*PI/2);
   const span=sign===1&&annex?h.d-.775:d0-.66,centre=sign===1&&annex?0:-sign*(p.b-d0*.5);
   box(centre,.794,.02,span,1.41,.112,0x9b978c,'rock');
   if(!annex||sign!==1)grille(centre,2.22,.106,.709,.832);
 }
 place(h,0,-b+.408,PI);
 for(let j=0;j<7;j++)grille((j-3)*(h.w-annex-2.3)/7-shift,2.31,.027,.57,.726);
 place(h);rails(h,p);
}
export function* buildHeritage({ground,entrance,flush}){
 // Spatial batches let the shadow frustum cull distant villages as a unit.
 for(const group of [['H06'],['H01','H02','H10'],['H03','H04','H05','H19'],['H07','H08','H15'],
                      ['H11','H12'],['H13','H14'],['H16','H17','H18'],['H20','H21','H22']]){
  for(const id of group){
    const h=heritagePlots.find(v=>v.id===id);
    if(!h)continue;
    if(id!=='H06')buildPlatform(h);
    buildStructure(id,()=>{
      if(id==='H06')buildChengqi({ground});
      else if(id==='H19'){
        buildDaqian(h);entrance(h,0,h.d/2-1.2,1.84,.361,2.277);
      }else if(h.special)buildSpecial(h);else courtyard(h,entrance);
    });
    origin();markDeck();
  }
  flush();
  yield ['court-'+group[0]];
 }
}
