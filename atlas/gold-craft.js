// The gold figure is made in a common sculpting frame. All incision paths,
// folds and fingers are converted into the same indexed mesh as the torso.
import * as T from 'three';
import {V,tint} from './mesh.js';

export const {cos,sin,PI,exp,sqrt,abs,hypot,min,max}=Math;
export const {lerp:L,smoothstep:S,clamp}=T.MathUtils;
export const TAU=2*PI,sides=[-1,1];
export const metal={
  sun:0xffe9a2,raised:0xffda7b,skin:0xffd47e,silk:0xf4b951,hem:0xffd477,
  robe:0xe9a239,shade:0xa95815,shadow:0x6b3710,inlay:0x402313,
  brass:0xc67f28,old:0x8c4916, pearl:0xffecb5
};
export const jewel=[0x2b7965,0x9c3c20,0xad221e,0x25607c];
export const span=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));
export const mix=(a,b,t)=>[L(a[0],b[0],t),L(a[1],b[1],t),L(a[2],b[2],t)];
export const move=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
export const smooth=(x,y,s)=>exp(-(((x-y)/s)**2));

// Cubic meridian through non-uniformly spaced horizontal sections. Keep
// the first and last radius fixed to meet the adjacent piece of sculpture.
export function profile(rows){
  const end=rows.length-1;
  const tangents=rows.map((r,i)=>{
    const a=rows[max(i-1,0)],b=rows[min(i+1,end)];
    return r.map((_,j)=>(b[j]-a[j])/(b[0]-a[0]));
  });
  return y=>{
    if(y<=rows[0][0])return rows[0];
    if(y>=rows[end][0])return rows[end];
    let i=0;while(rows[i+1][0]<y)i++;
    const a=rows[i],b=rows[i+1],d=b[0]-a[0],t=(y-a[0])/d;
    const v=t*t*(3-2*t),k=d*t*(1-t);
    const p=[y];
    for(let j=1;j<a.length;j++)
      p[j]=L(a[j],b[j],v)+k*((1-t)*tangents[i][j]-t*tangents[i+1][j]);
    return p;
  };
}

// Variable-radius extrusion with parallel-transported cross-sections.
// The same technique handles bent fingers, cuff trims and willow twigs.
export function stroke(kit,pts,radii,color,n=7,steps=0,aspect=1){
  const axis=new T.CatmullRomCurve3(pts.map(p=>V(...p)));
  const count=steps||pts.length*2;
  // Keep short details proportional to their actual tessellation. Three's
  // default 200-sample length table is wasteful for every 5-point finger.
  axis.arcLengthDivisions=max(12,count*2);
  const f=axis.computeFrenetFrames(count,false);
  const positions=axis.getSpacedPoints(count);
  const r=typeof radii==='number'?()=>radii:typeof radii==='function'?radii:
    v=>{
      const a=(radii.length-1)*v,j=min(radii.length-2,a|0);
      return L(radii[j],radii[j+1],a-j);
    };
  kit.sheet(n,count,(u,v,j,i)=>{
    const a=u*TAU,w=r(v),x=w*cos(a),y=w*sin(a)*aspect;
    const p=positions[i],b=f.normals[i],c=f.binormals[i];
    return [p.x+x*b.x+y*c.x,p.y+x*b.y+y*c.y,p.z+x*b.z+y*c.z];
  },color);
}

// A lotus petal has a ridged keel and rolled shoulders. The overlapping
// whorls vary in inclination, length and colour toward the centre.
export function petals(k,detail,cx,y,cz,radial,flare,h,count,shift=0,down=false){
  for(let j=0;j<count;j++){
    const a=TAU*(j+shift)/count;
    k.sheet(detail?8:3,detail?8:3,(u,v)=>{
      const w=u*2-1;
      const width=(.51+.94*sin(PI*v))*(1-.975*v**5)*PI/count;
      const b=a+w*width;
      const ridge=.21*exp(-w*w*25)-.47*w*w;
      const r=radial+flare*(.86*v+.59*sin(v*PI*.89)+.24*ridge*sin(PI*v));
      const yp=h*(v-.09*w*w*sin(PI*v));
      return [cx+r*sin(b),y+(down?-yp:yp),cz+r*cos(b)];
    },detail?(u,v)=>tint(metal.raised,.51+.41*v+.14*abs(cos(PI*(u-.5)*2))-.15*abs(2*u-1)):
      j%2?metal.hem:metal.silk,down);
  }
}

