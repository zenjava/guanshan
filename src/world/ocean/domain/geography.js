import {createIslandTerrain} from './island-terrain.js';
import {eastX,eastZ,northX,northZ} from '../../village/domain/site.js';
import {villageRadius} from '../../terrain/domain/terrain-grid.js';

const {PI,hypot,sin,cos,sqrt,atan2,max,min,exp}=Math;
export const TAU=2*PI, shore=4000;
export const clamp=(v,a=0,b=1)=>max(a,min(b,v));
export function mix(a,b,u){return a+(b-a)*u}
export function smooth(t){let x=clamp(t);return x*x*(3-2*x)}
export const local=(x,z)=>({e:x*eastX+z*eastZ,s:-x*northX-z*northZ});
export const globalPoint=(e,s)=>({x:e*eastX-s*northX,z:e*eastZ-s*northZ});
export const radial=(r,a=PI/4)=>globalPoint(r*cos(a),r*sin(a));
export const bearing=a=>{const p=radial(1,a);return atan2(p.x,p.z)};
export function random(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
// Stratified shoreline sample. Each radial outline is normalized by integral of r²/2.
export function archipelago(seed=38){
  const rng=random(seed),list=[];
  const names='青屿 白鹭洲 月牙岛 赤礁 云岬 双帆屿 金螺岛 雾岛 海棠洲 星沙屿 飞鱼岛 望潮礁 回音岛 风铃屿 溪岛 暮帆洲'.split(' ');
  for(let i=0;i<16;i++){
    const area=1e6*(i?(.042**-.62+rng()*(.96**-.62-.042**-.62))**(-1/.62):2+rng()*3);
    const phase=rng()*TAU;
    const scale=sqrt(area/(PI*1.15*.83*(1+(.13**2+.09**2+.05**2)/2)));
    let e,s,attempts=0;
    do{
      if(++attempts>5000)throw Error('No free island site');
      const j=i%3;
      e=1000*([12,20,6][j]+(i?(rng()-.5)*8:0));
      s=1000*([9,5,20][j]+(i?(rng()-.5)*7:0));
    }while(list.some(o=>hypot(e-o.e,s-o.s)<2*(scale+o.scale)+500)||min(e,s)<scale*2+500||hypot(e,s)<shore+scale*2+500);
    list.push({e,s,area,phase,scale,name:names[i],...globalPoint(e,s)});
  }
  return list;
}
export const islands=archipelago();
export const landArea=islands.reduce((a,i)=>a+i.area,0);
export const outer=sqrt(shore**2+4*(1e9+landArea)/PI);
export function seaSector(x,z){
  return x*eastX+z*eastZ>=0&&x*northX+z*northZ<=0;
}
export const extension=(x,z)=>x*x+z*z>villageRadius**2&&seaSector(x,z);
export const reach=(x,z)=>seaSector(x,z)?outer:villageRadius;
export function islandRadius(o,a){
  return o.scale*(1+.13*sin(3*a+o.phase)+.09*sin(7*a)+.05*cos(11*a-o.phase));
}
export function islandPoint(o,a,u=1){
  const r=islandRadius(o,a)*u;
  return globalPoint(o.e+1.15*r*cos(a),o.s+.83*r*sin(a));
}
export function islandHeight(o,u,a){
  const d=(1-u)*islandRadius(o,a);
  if(d<0)return -shelf(-d);
  const ridge=(.18+.05*sin(5*a+u*7)*sin(PI*u)+.04*cos(8*a)*sin(PI*u));
  const creek=exp(-(((a-.18*sin(11*u))/.09)**2));
  // All polar samples at u=0 must share one height or the summit tears.
  return mix(o.scale*.285,d*(.105+smooth(d/70)*(ridge-.09*creek)),smooth(u/.33));
}
function shelf(d){return .105*d+.00142*d*d}
export function abyss(r,a){
  const x=(r-shore)/1000,h=r/1000;
  if(x<3)return 200*(.72*x/3+.28*(x/3)**2);
  const v=sin(4*h+9*a)*.23+sin(18*a+1.7*h)*.45+cos(27*a)*.33;
  const u=smooth((x-3)/6);
  const d=200+(4070+320*v+170*sin(8*a+h*.44))*u;
  const trench=exp(-(((h-30-1.6*sin(8*a))/.92)**2)-((a-PI/4)/.36)**4);
  return min(8000,d+(8000-d)*trench);
}
export function geography(terrain,{relief=()=>120}={}){
  const profiles=new Map(islands.map(o=>[o,createIslandTerrain(o,a=>islandRadius(o,a),relief)]));
  const islandTerrain=o=>profiles.get(o);
  const original=terrain.ground,blocked=terrain.isBlocked;
  // Sample the actual triangle edge. Taper the last mountain ring beneath the new apron.
  const N=1024;
  const edge=Array.from({length:N+1},(_,j)=>{
    const {x,z}=radial(villageRadius,PI*.5*j/N);return original(x,z);
  });
  const seaLevel=edge[N/2]-14;
  function coast(r,a){
    const t=clamp(a*2/PI)*N,i=min(N-1,Math.floor(t)),h=mix(edge[i],edge[i+1],t-i);
    const u=(r-villageRadius)/(shore-74-villageRadius);
    if(u<1)return mix(h,seaLevel+7.4,smooth(u))+3*sin(37*a)*sin(PI*u)**2;
    return seaLevel+(shore-r)*.1;
  }
  function bed(x,z){
    const {e,s}=local(x,z),r=hypot(e,s),a=atan2(s,e);
    if(r<shore)return coast(r,a);
    let depth=abyss(r,a);
    for(const o of islands){
      const u=(e-o.e)/1.15,v=(s-o.s)/.83;
      if(Math.abs(u)>4800||Math.abs(v)>4800)continue;
      const b=atan2(v,u),radius=islandRadius(o,b),d=hypot(u,v)-radius;
      if(d<=0)return seaLevel+islandTerrain(o).ground(e-o.e,s-o.s);
      depth=min(depth,d<340?shelf(d):shelf(340)+2.42*(d-340));
    }
    return seaLevel-depth;
  }
  terrain.isVillagePoint=(x,z)=>x*x+z*z<=villageRadius**2;
  terrain.reach=reach;
  terrain.outside=(x,z)=>hypot(x,z)>reach(x,z);
  terrain.isBlocked=(x,z)=>extension(x,z)?terrain.outside(x,z):blocked(x,z);
  terrain.ground=(x,z)=>extension(x,z)?max(seaLevel,bed(x,z)):original(x,z);
  return {bed,coast,seaLevel,islandTerrain};
}
