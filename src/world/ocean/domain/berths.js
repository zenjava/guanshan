import {globalPoint} from './geography.js';
export const station=globalPoint(25000,9000);
export const flightDeck=[[60,275],[143,274],[165,230],[408,228],[570,227],[660,211],[753,210],[792,280],[1020,290],[1020,373],[810,390],[766,431],[690,433],[685,450],[165,452],[143,426],[110,412],[75,410]].map(([u,v])=>[(v-331)/3,(u-540)/3]);
export const berths=[
 ['福建舰',0,0,19.76,-104,320,23,[[19,40,-52,-5],[-32,-13,-146,-52],[14,35,-144,-65],[8,34,4,29],[-22,-6,68,88],[0,16,28,48]]],
 ['延安舰',-210,190,7.35,-72,178,10,[[-9,9,-58,34],[-4,4,50,66]]],
 ['通辽舰',255,130,6.3,-54,134,7.3,[[-6.5,6.5,-43,26],[-3.6,3.6,39,51]]],
 ['095 概念艇',-220,-114,3.62,-12,118,1.24,[[-3,3,7,23]]],
 ['查干湖舰',210,-160,12.4,-101,240,15,[[-14,14,-82,79]]],
 ['扫雷舰',0,-310,3.65,-12,68,5.1,[[-4.4,4.4,-7,15],[-5,5,-35,-17]]]
].map(([name,dx,dz,h,pad,length,b,blocks],i)=>({name,dx,dz,yaw:0,x:station.x+dx,z:station.z+dz,h,pad,length,b,blocks,i}));
export function placeFormation(ships,x,z,yaw){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 for(const v of ships){
  v.x=x+c*v.dx+s*v.dz;v.z=z-s*v.dx+c*v.dz;v.yaw=yaw;
 }
}
export function deckPoint(v,u,w){
 const c=Math.cos(v.yaw),s=Math.sin(v.yaw);
 return {x:v.x+c*u+s*w,z:v.z-s*u+c*w};
}
function inside(x,z){let hit=false;for(let j=0,k=flightDeck.length-1;j<flightDeck.length;k=j++){
 const [a,b]=flightDeck[j],[c,d]=flightDeck[k];if((b>z)!=(d>z)&&x<a+(z-b)*(c-a)/(d-b))hit=!hit;
}return hit}
export function mooring(terrain){
 const floor=terrain.ground,blocked=terrain.isBlocked;
 function at(x,z){
  if(Math.abs(x-berths[0].x)>420||Math.abs(z-berths[0].z)>420)return;
  for(const v of berths){
   const c=Math.cos(v.yaw),s=Math.sin(v.yaw);
   const u=c*(x-v.x)-s*(z-v.z),w=s*(x-v.x)+c*(z-v.z);
   if(!(v.i===0?inside(u,w):Math.abs(w)<(v.i===3?29:v.length*.49)&&Math.abs(u)<v.b*(w<0?1-.17*(-2*w/v.length)**6:1-(2*w/v.length)**3)))continue;
   const obstructed=v.blocks.some(([a,b,c,d])=>u>a&&u<b&&w>c&&w<d);
   return {v,u,w,y:v.y+v.h,obstructed};
  }
 }
 terrain.deckAt=at;
 terrain.ground=(x,z)=>at(x,z)?.y??floor(x,z);
 terrain.ground.deckAt=at;
 terrain.isBlocked=(x,z)=>at(x,z)?.obstructed||blocked(x,z);
 terrain.berths=berths;
 terrain.pointFor=i=>{const v=berths[i];return {name:v.name,...deckPoint(v,0,v.pad),y:v.y+v.h,yaw:v.yaw,pitch:.16,ship:i}};
}
export function buoyancy(waves,dt){
 for(const v of berths){
  if(!dt){v.y=waves.state.mean;continue}
  if(waves.state.wmo<=3){
   if(!Number.isFinite(v.y))v.y=waves.state.mean;
   v.y+=(waves.state.mean-v.y)*(1-Math.exp(-dt*.32));continue;
  }
  let y=0;const c=Math.cos(v.yaw),s=Math.sin(v.yaw);
  for(let j=-4;j<=4;j++)for(let k=-1;k<=1;k++)y+=waves.sample(v.x+c*k*v.b*.72+s*j*v.length*.107,v.z-s*k*v.b*.72+c*j*v.length*.107,-10000).y/27;
  const mean=waves.state.mean,target=mean+(y-mean)*Math.min(.55,26/v.length);
  if(!Number.isFinite(v.y))v.y=mean;
  v.y+=(target-v.y)*(1-Math.exp(-dt/(1.1+v.length/75)));
 }
}
