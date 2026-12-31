import {daqianFloor,daqianBlocked} from '../rendering/heritage-daqian.js';
import {heritageLot,heritagePlots} from '../rendering/heritage-ground.js';
import {specialBlocked,specialFloor} from '../rendering/heritage-special.js';
import {chengqiBlocked} from '../rendering/chengqi.js';
const {min,max,abs}=Math;
// Geometry, walking and guide framing all use the same compound plans.
// Porch width, open passage, courtyard and stones differ by building.
const design={
 // central frontage, attached annex, front eave, back eave, porch, tiles, stone skirt
 H01:[14.4,4.58,3.98,4.64,6.55,.67,1.23],
 H02:[11.5,0,3.8,4.49,4.86,.61,1.26],
 H03:[11.25,0,3.66,4.83,4.57,.62,1.32],
 H04:[13.2,2.7,3.84,4.63,5.64,.74,1.23],
 H05:[12.4,0,3.74,4.81,5.39,.64,1.27],
 H07:[13.7,2.8,3.62,4.07,4.6,.26,1.47],
 H08:[13.6,3.34,3.86,4.82,5.37,.61,1.42],
 H11:[13.75,0,3.87,4.76,5.83,.52,1.18],
 H12:[13.2,0,4.07,4.85,5.41,.79,1.61],
 H13:[12.6,0,3.83,4.65,4.33,.64,1.3],
 H14:[13.3,0,3.62,4.16,4.56,.4,1.22],
 H17:[11.9,0,3.66,4.48,4.66,.61,1.49],
 H20:[15.2,0,3.81,4.84,6.11,.47,1.06],
 H21:[11.81,0,3.62,4.09,4.86,.29,1.18],
 H22:[13.5,0,3.7,4.53,5.07,.52,1.6]
};
const layouts=new Map();
export function layout(h){
 if(layouts.has(h.id))return layouts.get(h.id);
 const [w,annex,eave,rear,porch,bow,stone]=design[h.id];
 const shift=-annex*.5,half=(h.w-annex)*.5,b=h.d*.5,wide=half-w*.5>5.4;
 const left=shift-half,right=shift+half,wing=half-w*.5;
 const f=b-.49,d0=min(6.78,h.d*.341),d1=min(7.3,h.d*.354);
 const front=b-d0,back=d1-b,pass=porch*.5,step=.495;
 const segs=[{x:shift,w,main:true,e:eave,entry:porch}];
 for(const side of [-1,1]){
   const x=shift+side*(w+wing)*.5;
   segs.push({x,w:wing,main:false,e:eave-(wide?.37:.44),entry:wide?min(2.41,wing*.34):0});
 }
 const p={w,annex,eave,rear,porch,bow,stone,shift,half,b,wide,left,right,wing,f,d0,d1,front,back,pass,step,segs};
 layouts.set(h.id,p);return p;
}
export const doorX=h=>h.id==='H06'?-.44:h.id==='H18'?4.42:h.id==='H15'?5.98:h.id==='H16'?1.22:h.special?0:layout(h).shift;
export function heritageBlocked(x,z,margin=.16,down){
 const q=heritageLot(x,z,margin);
 if(!q||down?.(q.h.id))return false;
 const {h,u,v}=q,m=margin;
 if(h.id==='H06')return chengqiBlocked(x,z,m);
 if(h.id==='H19')return daqianBlocked(h,u,v,m);
 if(h.special)return specialBlocked(h,u,v,m);
 const p=layout(h),{f,front,back,segs,shift,half}=p;
 const a=abs(u-shift);
 if(h.id==='H11'&&abs(v-h.fore+.24)<m+.095&&a>1.52-m&&abs(u)<h.right-.24+m)return true;
 if(h.id==='H12'&&abs(v-h.fore+1.29)<m+.135&&abs(a-1.08)<m+.14)return true;
 if(v>f+m||v< -p.b+.36-m||u<p.left+.29-m||u>h.w*.5-.29+m)return false;
 if(u>p.right-.22-m||a>half-.31-m)return true;
 if(v>front+.14-m){
  for(const s of segs){
   if(!s.entry)continue;
   const dx=abs(u-s.x);
   if(v>f-(s.main?1.67:.88)+m&&dx<s.entry*.5-.17-m)return false;
   if(dx<(s.main?.87:.57)-m)return false;
  }
  return true;
 }
 if(v<back+.07+m)return true;
 if(a>p.w*.5-.22-m){
   if(!p.wide)return true;
   return abs(a-(p.w+p.wing)*.5)>p.wing*.5-.66-m;
 }
 if(abs(a-(p.w*.5-1.63))<m+.12&&abs(v-(front+back)*.5)<m+.12)return true;
 if(abs(v-back-.61)<m+.135&&abs(a-1.82)<m+.135)return true;
 return false;
}
export function heritageFloor(x,z,y){
 const q=heritageLot(x,z);
 if(!q)return y;
 const {h,u,v}=q;
 if(h.id==='H19')return h.y+daqianFloor(h,u,v);
 if(h.special)return h.y+specialFloor(h,u,v);
 if(h.id==='H06'){
   if(v<=7.83&&v>=-8.15&&abs(u)<15.29)return h.y+.562;
   if(v<8.79&&v>7.83&&(abs(u)<1.03||abs(abs(u)-10.77)<.79))return h.y+.035+.163*min(3,1+Math.floor((8.79-v)/.303));
   return h.y+.037;
 }
 const p=layout(h);
 if(v<=p.f&&v>=-p.b+.32&&u>=p.left+.21&&u<=h.w/2-.21){
  if(v<=p.back+1.08)return h.y+p.step+.154;
  if(v<p.front+.06&&abs(u-p.shift)<p.w/2-1.54)return h.y+p.step-.083;
  return h.y+p.step;
 }
 if(v<p.f+.93&&v>p.f){
  for(const s of p.segs)if(s.entry&&abs(u-s.x)<(s.main?1.44:.89)){
    return h.y+.045+.15*min(3,1+Math.floor((p.f+.93-v)/.31));
  }
 }
 return h.y+.045;
}
export function heritageArrival(h){
 const u=doorX(h);
 return h.at(u,.046,h.fore-(h.id==='H11'?.88:.72));
}
