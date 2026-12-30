import {heritageSites} from '../domain/heritage-sites.js';
const {abs,cos,sin,max,min}=Math;
// These are local platform levels. The four NE benches meet the existing
// village lane rather than the later, coarser tree-top height grid.
const levels={H01:8.7,H02:17.4,H03:18.5,H04:15.8,H05:32.5,H06:14.1,H07:-20.2,H08:-14.1,H10:21.6,
 H11:-5.25,H12:11.25,H13:4.65,H14:2.45,H15:-12.3,H16:36.7,H17:35,H18:70.1,H19:26.4,H20:88.3,H21:35.6,H22:36.5};
const names={H01:'下新厝',H04:'中新厝',H05:'顶新厝',H06:'成器厝',H08:'丰墘大厝',H10:'石印厝',H11:'西金大厝',H12:'建南居',
 H13:'西庚大厝',H15:'八角楼',H16:'雨伞厝',H17:'石碣大厝',H18:'永胜居',H19:'大墘居'};
export const heritagePlots=heritageSites.map(p=>{
 const h={...p,y:levels[p.id],title:names[p.id]||p.name,named:!!names[p.id],cos:cos(p.yaw),sin:sin(p.yaw),
  left:-p.w/2-.8,right:p.w/2+.8,rear:p.id==='H10'?-20:-p.d/2-.8,fore:p.d/2+3.6,
  special:['H10','H15','H16','H18','H19'].includes(p.id),wing:p.w>24,
  estimated:!['H01','H10'].includes(p.id)};
 if(h.id==='H03'||h.id==='H04'){h.left=-p.w/2-.46;h.right=p.w/2+.46;}
 h.at=(u,y,v)=>[h.x+h.cos*u+h.sin*v,h.y+y,h.z-h.sin*u+h.cos*v];
 h.local=(x,z)=>[h.cos*(x-h.x)-h.sin*(z-h.z),h.sin*(x-h.x)+h.cos*(z-h.z)];
 return h;
});
const cells=new Map(),key=(x,z)=>Math.floor(x/32)*4096+Math.floor(z/32);
for(const p of heritagePlots){
 const rad=Math.hypot(p.right,max(p.fore,-p.rear))+16;
 for(let i=Math.floor((p.x-rad)/32);i<=Math.floor((p.x+rad)/32);i++)
 for(let j=Math.floor((p.z-rad)/32);j<=Math.floor((p.z+rad)/32);j++){
   const id=i*4096+j;if(!cells.has(id))cells.set(id,[]);cells.get(id).push(p);
 }
}
const near=(x,z)=>cells.get(key(x,z));
export function heritageLot(x,z,margin=0){
 const group=near(x,z);if(!group)return null;
 let choice=null,best=margin+.0000001;
 for(const h of group){
  const dx=x-h.x,dz=z-h.z,u=dx*h.cos-dz*h.sin,v=dx*h.sin+dz*h.cos;
  const edge=max(abs(u)-h.right,h.rear-v,v-h.fore);
  if(edge<best){best=edge;choice={h,u,v,edge}}
 }
 return choice;
}
export function heritageOccupied(x,z,m=0){return !!heritageLot(x,z,m)}
export function heritageTerrain(x,z,y){
 const list=near(x,z);if(!list)return y;
 // Use the nearest retaining face in narrow alleys. The actual stone treads
 // and foundations are independent of these one-to-three metre terrain facets.
 let best=0,flat=y;
 for(const h of list){
  if(h.id==='H06')continue;
  const dx=x-h.x,dz=z-h.z,u=dx*h.cos-dz*h.sin,v=dx*h.sin+dz*h.cos;
  const side=abs(u)-h.right,back=h.rear-v,front=v-h.fore;
  const edge=max(side,back,front);
  if(edge<=0)return h.y-.038;
  const reach=h.id==='H14'?10.5:h.id==='H11'?4.2:6.2;
  if(edge>reach)continue;
  const apron=back>0||y>h.y?min(2.45,reach*.4):.33;
  const t=max(0,(edge-apron)/(reach-apron)),weight=1-t*t*(3-2*t);
  if(weight>best){best=weight;flat=h.y-.038}
 }
 return y+(flat-y)*best;
}
