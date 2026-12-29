// Survey convention for the reconstruction: metres, x across the façade, y up,
// +z towards the forecourt. The Pipe source is Z-up; Sculta's GLB export is Y-up.
// The column line and the two sill heights are also anchors in the walking routes.
export const floor=.72, storey=3.74, half=8.5;
export const grid=[-8.5,-6.75,-4.05,-1.35,1.35,4.05,6.75,8.5];
export const roof={eave:8.32,rise:2.45,extent:9.034,capX:2.72,capZ:1.22};
export const wing={x:-12.43,z:1.1,width:4.83,length:14.84};
const {PI,sin,cos,abs}=Math;
const row=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const round=x=>Number(x.toFixed(6));
const point=a=>'('+a.map(round).join(',')+')';
const list=a=>'['+a.map(point).join(',')+']';
const rect=(x,y,w,h)=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]];
const plate=(poly,d,holes=[])=>'extrude2d('+list(poly)+',plane="xz",d0='+round(-d/2)+',d1='+round(d/2)+
  (holes.length?',holes=['+holes.map(list).join(',')+']':'')+')';
const box=(w,h,d,r=0)=>'box('+[w,d,h].map(round).join(',')+')'+(r?' | bevel(all,'+r+')':'');
const srgb=c=>[(c>>16)/255,((c>>8)&255)/255,(c&255)/255];
export function design(){
 const parts=new Map(),sides=[-1,1];
 const define=(id,shape,material,finish,group,tint=0xffffff)=>{
   if(parts.has(id))throw Error('Duplicate '+id);
   const spec={id,shape:shape+' | mat("'+id+'",color='+point(srgb(finish))+',roughness=0.89)',material,tint,group,positions:[],rotations:[]};
   parts.set(id,spec);return id;
 };
 // Quarter turns keep all occurrences of a prototype on one shared GLB mesh.
 const put=(id,x,y,z,s=0,ox=0,oz=0)=>{
   const part=parts.get(id),a=s*PI/2;
   part.positions.push([ox+cos(a)*x+sin(a)*z,-oz-cos(a)*z+sin(a)*x,y]);
   part.rotations.push([0,0,s*90]);
 };
 const cut=(id,w,h,d,r,mat,col,group,tint)=>define(id,box(w,h,d,r),mat,col,group,tint);
 const main='FanZaiLou/',porch=main+'Arcades',stone=main+'Granite',join=main+'Balcony',eaves=main+'Eaves';
 // Raised two-course plinth, gallery plates and jointed approach steps.
 cut('foundation',17.6,.572,17.6,0,'grain',0x8e877c,stone,0xaca79a);put('foundation',0,.28,0);
 cut('plinth',17.626/13-.004,.276,.227,.007,'step',0x938975,stone,0xd2cfc3);
 cut('landing',3.637,.183,.371,.012,'step',0xb4aa98,stone,0xc4bfb5);
 cut('tread',3.508,.021,.339,.004,'grain',0xb5aea3,stone,0xc2bdb3);
 cut('deck',17.66,.166,17.66,.006,'grain',0xb7ab93,stone,0xc4bdaf);
 for(let i=0;i<4;i++){
  put('landing',0,.09+i*.18,9.861-i*.301);
  if(i<3)put('tread',0,.175+i*.18,9.872-i*.301);
  for(let j=-6;j<=6;j++)for(let level=0;level<2;level++)put('plinth',j*17.626/13,.135+level*.277,8.704,i);
 }
 // Separate cap profiles appear in the close-up looking along the corridor.
 // Mating arch webs meet on the column axis. Complete the exposed quarter
 // at the outer corner without doubling either of the large brick faces.
 cut('corner',.226,storey-.143-1.936,.226,0,'fanBond',0xb66048,porch);
 for(let level=0;level<2;level++)for(let s=0;s<4;s++)
   put('corner',-half-.113,floor+level*storey+(storey-.143+1.936)/2,half+.113,s);
 cut('pier',.507,1.757,.507,.012,'fanPillar',0xbab2a1,stone);
 cut('shoe',.508,.655,.508,.007,'grain',0xd4cbb6,stone,0xe4e3de);
 // The upper gallery close-up shows the same alternating kiln marks on the
 // short shafts as the interior wall. The spandrels retain their own bond.
 cut('brickPost',.489,1.108,.489,.003,'smoked',0xbb6048,porch);
 const caps=[[1.758,.531,.042,.006,0xb6ae99],[1.799,.562,.04,.006,0xe1d7c6],
   [1.832,.586,.026,.005,0xb3a692],[1.867,.623,.046,.007,0xdecfbb],[1.919,.666,.058,.008,0xeee8dc]];
 for(const [k,[,w,h,r,c]] of caps.entries())cut('abacus'+k,w,h,w,r,'grain',c,stone,c);
 // The upper stone rail is open below and has only short end supports.
 cut('railPost',.125,.798,.276,.007,'grain',0xc2bcad,join,0xe0ded7);
 for(const [key,w,n] of [['end',1.75,27],['middle',2.7,37]]){
   cut(key+'Rail',w-.473,.141,.293,.012,'grain',0xc7bdab,join,0xe5dfd1);
   cut(key+'Lip',w-.477,.027,.298,.006,'grain',0xb4ac9e,join,0xc5bdaf);
   const r=w/2-.245,rise=key==='end'?1.173:1.192,spring=1.936,top=storey-.143;
   const pt=(i,e)=>[(r+e)*cos(i*PI/n),spring+(rise+e)*sin(i*PI/n)];
   // A solid spandrel with an elliptical intrados. The voussoirs bed against the
   // outer arch. The thin reveal remains visible in the open mortar joints.
   const surround=key==='end'?.192:.221;
   const arch=[[-w/2,spring],[-w/2,top],[w/2,top],[w/2,spring],...row(n+1,i=>pt(i,0))];
   define(key+'Arch',plate(arch,.452),'fanBond',0xb66149,porch);
   for(let level=0;level<2;level++){
     const ids=[key+'Arch'];
     for(let i=0;i<n;i++){
       const crown=i===(n-1)/2, courses=crown||level?1:2;
       for(let c=0;c<courses;c++){
         const margin=crown?.019:.039;
         const a=i+margin,b=i+1-margin,lo=c===0?-.006:c*surround/courses+.003;
         const hi=(c+1)*surround/courses+(crown?.028:-.002);
         const poly=[pt(a,lo),pt(a,hi),pt(b,hi),pt(b,lo)];
         const id=key+(level?'Upper':'Lower')+'Ring'+i+'c'+c;
         const clay=(level?[0xbb5c42,0xb15a45,0x9a4836,0xc6694a,0xa7523d]:
            [0x9f624e,0xb6765a,0x905545,0xaa5941,0xb05c46,0x9d6252])[(i*7+c*3+level)% (level?5:6)];
         const tint=crown?0xe1d7c6:clay;
         ids.push(define(id,plate(poly,crown?.5:.477+.004*sin(i*12.31+c*3.7)),crown?'grain':'fanClay',tint,porch,tint));
       }
     }
     const y=floor+level*storey;
     for(let side=0;side<4;side++)for(let i=0;i<7;i++){
       if((key==='end')!==(i===0||i===6))continue;
       const x=(grid[i]+grid[i+1])/2;
       for(const id of ids)put(id,x,y,half,side);
       if(!level||(side===3&&i===3)||(side===2&&i===6)||(side===0&&i===0))continue;
       put(key+'Rail',x,y+.862,half,side);put(key+'Lip',x,y+.787,half,side);
       for(const s of sides)put('railPost',x+s*(w/2-.304),y+.399,half,side);
     }
   }
 }
 for(let level=0;level<2;level++){
   const y=floor+level*storey;
   put('deck',0,y-.104,0);
   for(let side=0;side<4;side++)for(let i=0;i<7;i++){
     const x=grid[i];
     if(level){put('shoe',x,y+.3275,half,side);put('brickPost',x,y+1.209,half,side)}
     else put('pier',x,y+.8785,half,side);
     for(const [k,[h]] of caps.entries())put('abacus'+k,x,y+h,half,side);
   }
 }
 // Infilled left bay, seen in the telephoto view from across the valley.
 const shutX=(grid[0]+grid[1])/2,shutY=floor+storey;
 define('closedBay',plate(rect(0,1.606,1.271,3.212),.399,[rect(0,1.775,.607,.886)]),'fanBond',0xb95a44,join);
 put('closedBay',shutX,shutY,half);
 // Perimeter stone drip and overhanging brick courses. End mitres meet on the corner bisector.
 const band=(id,h,y,z,d,mat,c,tint)=>{
   const a=z+d/2,b=z-d/2;
   const poly=[[-a,-a],[a,-a],[b,-b],[-b,-b]];
   define(id,'extrude2d('+list(poly)+',d0='+round(-h/2)+',d1='+round(h/2)+')',mat,c,eaves,tint);
   for(let k=0;k<4;k++)put(id,0,y,0,k);
 };
 band('drip',.092,4.303,8.555,.49,'grain',0x797365,0x958e82);
 band('balconyEdge',.118,4.389,8.573,.55,'grain',0xb2a895,0xc5bbac);
 for(const [i,[h,t,d]] of [[-.34,.085,.031],[-.265,.065,.058],[-.211,.041,.071],[-.083,.091,.12],[.006,.075,.151]].entries())
   band('cornice'+i,t,8.2+h,8.57+d*.5,.34+d,'fanBond',0x994a35,0xecc6b5);
 cut('dentil',.078,.062,.073,0,'fanClay',0x994d37,eaves,0xad5439);
 for(let k=0;k<4;k++)for(let j=-59;j<=59;j++)put('dentil',j*.148,8.042,8.798,k);
 const {eave,rise,extent:W,capX,capZ}=roof;
 const cover=main+'HipRoof';
 cut('joistPlate',W*2-.672,.172,W*2-.672,0,'timber',0x552e1f,cover,0x603323);
 put('joistPlate',0,eave-.118,0);
 // Curved tapered beds under all four slopes. In Pipe a sheet has a real thickness.
 for(let k=0;k<=1;k++){
   const m=W-(k?capX:capZ),cross=W-(k?capZ:capX);
   const ribs=row(13,i=>{
      const t=i/12,v=W-cross*t,depth=-W+m*t,h=rise*t*(.81+.19*t)-.046;
      return list([[-v,depth,h],[v,depth,h]]);
   });
   const id=define('hipBed'+k,'sheet(['+ribs.join(',')+'],t=0.052)','timber',0x514432,cover,0x5b4937);
   for(const side of [k,k+2])put(id,0,eave,0,side);
 }
 // The small saddle has two real vent openings through each gable.
 const crest=[[-1.255,-.14],[1.255,-.14],...row(23,i=>[(11-i)*1.255/11,.55*(1-abs(i-11)/11)**1.37])];
 define('gable',plate(crest,.108,sides.map(s=>rect(.165*s,.143,.106,.154))),'fanBond',0xad5138,cover);
 for(const side of [1,3])put('gable',0,eave+rise,capX-.011,side);
 cut('apex',2*capX+.034,.246,2.46,0,'fanBond',0x94513a,cover,0xd3c5a3);put('apex',0,eave+rise-.126,0);
 const aux='SideHouse/',{x:X,z:Z,width:B,length:L}=wing;
 const wput=(id,x,y,z,s)=>put(id,x,y,z,s,X,Z);
 // Pierced brick elevations and recessed wooden grilles on the twin-ridge wing.
 const crestAt=x=>7.068+.58*(1-abs(x)/2.637)**1.63;
 const endWall=[[-B/2,0],[B/2,0],...row(33,i=>{const x=B/2-i*B/32;return [x,crestAt(x)]})];
 const windows=[];
 for(let j=0;j<4;j++){
   const holes=[],depth=(j%2?B:L)/2;
   const window=(x,y,w,h,closed)=>{
     holes.push(rect(x,y,w,h));windows.push([j,x,y,depth,w,h,closed]);
   };
   if(j%2){
     for(let i=-2;i<=2;i++)for(let k=0;k<2;k++){
       if(j===1&&i===0)continue;
       window(i*2.84,2.123+k*3.419,.767,1.024,(i+k)%3===1);
     }
     if(j===1)for(const h of [.68,4.46])holes.push(rect(0,h+1.172,1.35,2.26));
   }else{
     window(-.437,2.241,.723,.969,true);window(-.437,5.605,.774,1.125,j===0);
     if(!j)window(1.381,5.59,.789,1.108,false);
   }
   const id=define('annex'+j,plate(j%2?rect(0,3.49,L-.458,6.98):endWall,.23,holes),'fanBond',0xb8563b,aux+'Walls',0xffe5d8);
   wput(id,0,0,depth-.115,j);
 }
 cut('dado',B+.048,.916,L+.02,.006,'grain',0xd4c8b2,aux+'Walls',0xe0e1df);
 wput('dado',0,.458,0,0);
 cut('annexBelt',B+.054,.082,L+.055,.004,'fanClay',0x944c36,aux+'Walls',0xad6750);
 wput('annexBelt',0,3.855,0,0);
 cut('annexBacking',B-.58,6.11,L-.56,0,'timber',0x291a13,aux+'Walls',0x281d16);
 wput('annexBacking',0,3.827,0,0);
 cut('linkSlab',1.66,.222,1.585,.007,'grain',0xc5baaa,aux+'Link',0xe0e1df);
 cut('linkParapet',1.56,.781,.124,.009,'grain',0xc5baaa,aux+'Link',0xe0e1df);
 put('linkSlab',-9.33,4.346,0);
 for(const s of sides)put('linkParapet',-9.33,4.825,s*.684);
 const prototypes=[],assembly=[];
 for(const p of parts.values()){
   if(!p.positions.length)throw Error('Unused '+p.id);
   prototypes.push(p.id+' = '+p.shape);
   assembly.push('_'+p.id+' = '+p.shape,
     'inst(_'+p.id+', at='+list(p.positions)+', rot='+list(p.rotations)+', name="'+p.id+'", group="'+p.group+'")');
 }
 return {parts,prototypes:prototypes.join('\n'),assembly:assembly.join('\n')+'\n',windows};
}
