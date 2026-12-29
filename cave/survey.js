import * as T from 'three';

const {PI,hypot,min,max,abs,sin,cos,atan2,floor}=Math;
const {smoothstep:S,lerp:L}=T.MathUtils;
export const TAU=PI*2, SHAFT=6.5, SEGMENTS=192;
const ANGLE=TAU/SEGMENTS;
const raw=Array.from({length:SEGMENTS},(_,i)=>{
  const a=i*ANGLE;
  return 1+.109*sin(3*a+.65)+.102*cos(5*a)+.057*sin(9*a-.3)+.032*cos(14*a+1)+.018*sin(19*a);
});
const polygonArea=arr=>.5*sin(ANGLE)*arr.reduce((a,r,i)=>a+r*arr[(i+1)%arr.length],0);
// All five vaults share one survey boundary. Measure the actual polygon
// of the footprint, never the sum of overlapping passage floors.
const adjust=Math.sqrt((800*2000/3)/polygonArea(raw));
const boundary=raw.map(r=>r*adjust);
export const area=polygonArea(boundary);
export const halls=[
  {name:'滴翠厅',depth:0,item:'石花',tone:0x72ffe1,fog:0x103239,wall:0xb4c2ac,walk:29,kind:'flower',
   note:'水沿着岩缝向外渗，石花一瓣一瓣地结在石灰岩上。'},
  {name:'丹霞廊',depth:640,item:'红方解石',tone:0xffab5e,fog:0x351814,wall:0xf9a476,walk:34,kind:'iron',
   note:'赤褐色的铁质细带，留在一层层半透明的方解石之间。'},
  {name:'垂帘宫',depth:1410,item:'石幔',tone:0xbbe1ff,fog:0x1b2d45,wall:0xdcd8b5,walk:32,kind:'drape',
   note:'薄薄的水膜沿着倾斜的洞顶流动，在边缘留下了起伏的岩帘。'},
  {name:'紫晶窟',depth:2200,item:'紫水晶',tone:0xce92ff,fog:0x281e43,wall:0xb095cd,walk:39,kind:'crystal',
   note:'向洞隙中生长的紫色石英晶簇，有棱角分明的六方柱面。'},
  {name:'星海泉',depth:3000,item:'洞穴珍珠',tone:0x59d8fa,fog:0x071f39,wall:0x87a4b4,walk:36,kind:'pearl',
   note:'池底有圆润的石珠，水流让矿物绕着一粒沙一圈圈地沉积。'},
];
export function extent(x,z){
  const a=(atan2(x,z)+TAU)%TAU,i=min(SEGMENTS-1,floor(a/ANGLE)),f=a-i*ANGLE;
  const p=boundary[i],q=boundary[(i+1)%SEGMENTS];
  return p*q*sin(ANGLE)/(p*sin(f)+q*sin(ANGLE-f));
}
export const trailX=(l,s)=>Math.max(0,Math.min(1,(s-SHAFT)/4))*
  (.63+.24*l)*sin((s-SHAFT)*.225)*(1+.35*sin(l*7+.08*s));
export function trailY(s){
  // Lift the crossing before it meets the first spring ring at s = 7.9 m.
  // The dry end lies in the platform, and the lowest wet tread clears
  // water (including its thickness) by the time it crosses the pool.
  return .565*S(s,SHAFT-1,SHAFT+1.74)+.085*S(s,SHAFT+1.74,SHAFT+7)
    +.046*sin(s*.35)*S(s,SHAFT+3,SHAFT+8);
}
export const ledge=(l,s)=>s>SHAFT-.9&&s<halls[l].walk+2.1;
export const sideStep=(l,s)=>{
  if(s<SHAFT+3.93||s>halls[l].walk-.78)return false;
  const span=(s-SHAFT-4.08)%12;
  return span>.02&&span<1.98;
};
export const waterY=.31;
export const springDrops=[[3.75,-12.5,0],[-4.2,-15.8,1.13],[-2.9,-10.2,2.22],[2.66,-20,3.1]];
export const descentTime=1.67;

function stratum(x,z,l){
  const a=.071*x+.041*z+.832*l,b=.061*z-.031*x+.42*l;
  return .37*sin(a)*cos(1.4*b)+.35*cos(.65*a+b*1.15)
    +.136*sin(3.43*a+.22)*cos(3.1*b)+.069*sin(.612*x+.43*z)+.016*sin(2.41*x-1.8*z);
}
function bottom(l,x,z,r,d){
  const v=stratum(x,z,l);
  // A shallow pool under the timber crossing, with pebble beaches and
  // two long, eroded channels. The lift collar has a level safety apron.
  const shore=halls[l].walk-3.8+.8*sin(x*.62+l)+v*4;
  const cut=1-S(Math.abs(x)+v*2,6,15+l*.72);
  const pool=cut*(1-S(-z,shore-3,shore+4))*S(-z,4,10);
  const rim=16*S(r/d,.85,1);
  const ridges=(1.8+1.97*v+sin(.112*z)*.47)*S(r,22,103)*4;
  const land=.56+.29*v+.18*sin(.42*z)+ridges+rim;
  let h=L(land,.043+.036*v,pool);
  const path=L(.16,.49,S(-z,SHAFT+2,shore));
  h=L(h,min(h,path),1-S(abs(x-trailX(l,-z)),1.9,3.4));
  return max(0,h)*S(r,SHAFT,SHAFT+1.95);
}
function top(l,x,z,r,d){
  const v=stratum(x*.61,z*.61,l);
  const vault=26+11*v+18*S(r,11,99)+7*sin(.038*z+1.8*l);
  return L(22,vault,S(r,SHAFT,17)) + 14*S(r/d,.74,1);
}
const rings=[SHAFT,7.1,7.7];
for(let r=8;r<=32;r+=.68)rings.push(r);
for(let r=33;r<60;r+=1.49)rings.push(r);
for(let r=61;r<119;r+=3.2)rings.push(r);
for(let i=0;i<=27;i++)rings.push(120+280*i/27);
const pointAt=(r,d)=>r<120?r:120+(d-120)*(r-120)/280;

export function survey(l){
  const n=SEGMENTS,N=rings.length*n;
  const floorXYZ=new Float32Array(3*N),ceilingXYZ=new Float32Array(3*N);
  const floorIndices=[],ceilingIndices=[],walls=[],wallIndices=[];
  for(let i=0;i<n;i++){
    const a=i*ANGLE,d=boundary[i],dx=sin(a),dz=cos(a);
    for(let j=0;j<rings.length;j++){
      const r=pointAt(rings[j],d),x=dx*r,z=dz*r,k=i+j*n;
      const lo=bottom(l,x,z,r,d),hi=top(l,x,z,r,d);
      floorXYZ.set([x,lo,z],3*k);
      ceilingXYZ.set([x,hi,z],3*k);
      if(j){
        const b=k-n,c=(i+1)%n+(j-1)*n,f=c+n;
        floorIndices.push(b,k,c,k,f,c);ceilingIndices.push(b,c,k,k,c,f);
      }
      if(j===rings.length-1){
        const b=i*2,c=(b+2)%(n*2);
        walls.push(x,lo,z,x,hi,z);wallIndices.push(b,c,b+1,b+1,c,c+1);
      }
    }
  }
  const mesh=(xyz,indices)=>{
    const g=new T.BufferGeometry();
    g.setIndex(indices);
    g.setAttribute('position',new T.BufferAttribute(xyz,3));
    g.computeVertexNormals();
    return g;
  };
  // Elevation follows the rendered triangles, including the outer
  // transition where successive survey rays have unequal lengths.
  function sample(x,z,a){
    const r=hypot(x,z);
    if(r<SHAFT)return a===floorXYZ?0:22;
    const angle=(atan2(x,z)+TAU)%TAU,i=min(n-1,floor(angle/ANGLE)),j=(i+1)%n;
    const offset=angle-ANGLE*i;
    const u=r*sin(ANGLE-offset)/sin(ANGLE),v=r*sin(offset)/sin(ANGLE);
    const di=boundary[i],dj=boundary[j];
    let left=0,right=rings.length-1;
    while(right-left>1){
      const k=(left+right)>>1;
      if(u/pointAt(rings[k],di)+v/pointAt(rings[k],dj)>1)left=k;
      else right=k;
    }
    const b=i+n*left,c=j+n*left;
    const ri=pointAt(rings[left],di),rj=pointAt(rings[left],dj);
    const si=pointAt(rings[right],di),sj=pointAt(rings[right],dj);
    let vj=v/rj;
    if(u/si+vj<=1){
      const t=(u-(1-vj)*ri)/(si-ri);
      return a[3*b+1]*(1-vj-t)+a[3*(b+n)+1]*t+a[3*c+1]*vj;
    }
    const ui=u/si,t=(v-(1-ui)*rj)/(sj-rj);
    return a[3*(b+n)+1]*ui+a[3*(c+n)+1]*t+a[3*c+1]*(1-ui-t);
  }
  const rock=(x,z)=>sample(x,z,floorXYZ);
  const vault=(x,z)=>sample(x,z,ceilingXYZ);
  const floorAt=(x,z)=>{
    const y=rock(x,z),s=-z;
    if(!ledge(l,s))return y;
    const d=abs(x-trailX(l,s));
    if(d<=1.72)return max(y,trailY(s));
    if(d<=2.71&&sideStep(l,s)){
      const k=Math.ceil((d-1.72)/.33);
      return max(y,trailY(s)*(1-k*.25));
    }
    return y;
  };
  return {floor:mesh(floorXYZ,floorIndices),ceiling:mesh(ceilingXYZ,ceilingIndices),
    walls:mesh(new Float32Array(walls),wallIndices),rock,vault,floorAt};
}
