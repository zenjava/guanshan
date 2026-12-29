// All water coordinates follow the village's metre scale. The extension is a
// fictional basin, starting exactly at the ends of the photographed stream.
import {sourceX,joinX,highWater} from './hydro/highland.js';
import {upperJoin,lowerJoin,channel,width,brook} from './creek-course.js';
const {sin,cos,PI,atan2,hypot,abs,max,min}=Math;
const clamp=x=>min(1,max(0,x));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
export const TAU=2*PI, segments=384;
export const lake={x:312,z:181,y:-13.94,rx:150,area:100*2000/3,depth:5000};
function edge(a){
  return 1+.063*cos(3*a+.17)+.051*sin(5*a-1.3)+.033*cos(8*a+.4)+.012*sin(13*a-.35)+.009*cos(17*a);
}
// Normalize the shoelace area of the actual tessellated waterline.
let area=0;
for(let i=0;i<segments;i++){
  const a=i*TAU/segments,b=(i+1)*TAU/segments;
  area+=.5*edge(a)*edge(b)*sin(b-a);
}
lake.rz=lake.area/(area*lake.rx);
export const shore=(a,r=1)=>({x:lake.x+lake.rx*r*edge(a)*cos(a),z:lake.z+lake.rz*r*edge(a)*sin(a)});
export function lakePoint(x,z){
  const u=(x-lake.x)/lake.rx,v=(z-lake.z)/lake.rz,a=atan2(v,u);
  return {r:hypot(u,v)/edge(a),a};
}
export const lakeRadius=(x,z)=>lakePoint(x,z).r;
export const nearLake=(x,z)=>x>122&&x<498&&z> -15&&z<365;
export const isLake=(x,z,pad=0)=>nearLake(x,z)&&lakeRadius(x,z)<1+pad/139;
export const dockAngle=2.81;
export const dock=shore(dockAngle,1.01),pier=shore(dockAngle,.894);
export const mouth=shore(-2.89),inlet=shore(-2.89,.937);
export const falls={x:-216,z:105,y:-7.21,top:90.26,poolDepth:2.3};
// Feed the curtain from a separate, stepped headwater above the cliff.
// The upper and lower reaches overlap in plan at the overhanging lip.
export const springStart=falls.x-39,springLip=falls.x-1.35;
export function spring(x){
  const u=clamp((springLip-x)/(springLip-springStart));
  return {
    z:falls.z+sin(PI*u)*(3.8*sin(3*PI*u)-2.6),
    w:2.64+1.12*(1-ease(u/.24))+.24*sin(19*u)+.98*ease((u-.78)/.17),
    y:falls.top+.53+2.98*u+2.37*ease((u-.24)/.17)+3.31*ease((u-.62)/.23)
  };
}
export function depthAtRadius(r){
  // Wadeable margin, continental shelf, then a steep caldera wall. The
  // abyss flattens near its centre so a 15 m craft can reach the floor.
  const d=max(0,1-r);
  const shelf=32*d+310*max(0,d-.08)**2;
  return mix(shelf,lake.depth,ease((d-.265)/.542));
}
export const lakeDepth=(x,z)=>isLake(x,z)?depthAtRadius(lakeRadius(x,z)):0;
// The final riffle and the centre of the discharge fan are collinear.
// "s" measures metres along the outlet axis. The bank cut and all flow
// calculations share the same section even inside the overlapping meshes.
const length=hypot(inlet.x-mouth.x,inlet.z-mouth.z);
export const outlet={x:(inlet.x-mouth.x)/length,z:(inlet.z-mouth.z)/length,
  half:2.88,flare:.174,entrain:.019,lip:3.3};
const head={z:channel(upperJoin),w:width(upperJoin),y:brook(upperJoin)};
const tail={z:channel(lowerJoin),w:width(lowerJoin),y:brook(lowerJoin)};
export function waterway(x){
  if(x<upperJoin){
    const t=clamp((upperJoin-x)/(upperJoin-falls.x));
    return {z:mix(head.z,falls.z,ease(t*1.09))-2.74*sin(6*PI*t)+3.1*sin(4*PI*t),
      w:mix(head.w,2.19,ease(t/.062))+.71*sin(PI*t)+.34*sin(t*32)+10.82*ease((t-.765)/.17),y:mix(head.y,falls.y,t)};
  }
  if(x<=lowerJoin)return {z:channel(x),w:width(x),y:brook(x)};
  const t=clamp((x-lowerJoin)/(inlet.x-lowerJoin));
  const s=(x-mouth.x)/outlet.x,join=ease((s+29)/18);
  const z=mix(mix(tail.z,inlet.z,t)+4.35*sin(PI*3*t)-1.9*sin(PI*4*t),mouth.z+s*outlet.z,join);
  const w=mix(mix(tail.w,2.52,ease(t/.081))+1.74*t+.57*sin(PI*t*3),
    (outlet.half+outlet.flare*max(0,s)+.25*sin(s*1.71)*ease(-s/6))/outlet.x,join);
  // The original village grade remains fixed. Spend the extra head in
  // two irregular rock steps above a submerged hydraulic jump.
  const y=mix(tail.y,lake.y+outlet.lip,clamp((x-lowerJoin)/(mouth.x-lowerJoin)))-
    outlet.lip*(.55*ease((s+26)/25)+.18*ease((s+19)/6)+.27*ease((s+9)/6));
  return {z,w,y};
}
export function inCreek(x,z,m=0){
  if(x>=sourceX&&x<joinX){
    const upper=highWater(x);
    return abs(z-upper.z)<upper.w+m;
  }
  if(x>=springStart&&x<=springLip){
    const q=spring(x);
    return abs(z-q.z)<q.w+m;
  }
  if(!(x>=falls.x-2&&x<upperJoin||x>lowerJoin&&x<=inlet.x)||z<20||z>171)return false;
  const q=waterway(x);
  return abs(z-q.z)<q.w+m;
}
export function waterHeight(x,z){
  if(isLake(x,z))return lake.y;
  if(x>=sourceX&&x<joinX)return highWater(x).y;
  if(x<=springLip)return spring(x).y;
  if(x<upperJoin||x>lowerJoin)return waterway(x).y;
  return brook(x);
}
export function reserveWater(x,z,m=0){
  return isLake(x,z,m)||inCreek(x,z,m)||x<falls.x+14&&x>falls.x-19&&abs(z-falls.z)<12;
}
// Broad shoulders behind the scarp, with two eroded summits. Keep the
// valley floor and the registered village side of the stream intact.
function catchment(x,z,h){
  const u=x-falls.x,v=z-falls.z;
  if(u< -221||u>84||abs(v)>169)return h;
  const x1=u+65+13*sin(v*.059)+6*sin(v*.178);
  const w=v+22*cos(u*.024)-6*sin(u*.111);
  const r1=hypot(x1*.92,(w-29)*.87);
  const r2=hypot((u+93)*.82,w+48);
  const ridge=max(193-1.36*r1,165-1.31*r2);
  const rise=8*sin(x*.14+v*.041)*cos(v*.17)+3.3*sin(x*.31-v*.21)+17*cos(.071*x+.047*v);
  const fade=ease((36-u)/51)*ease((221+u)/59)*ease((169-abs(v))/49)*ease((z+3)/42);
  return mix(h,max(h,ridge+rise),fade*ease((ridge+1)/47));
}
export function basinTerrain(x,z,base){
  if(x< -130)base=catchment(x,z,base);
  if(x<upperJoin+5&&x> -285&&z>16&&z<193){
    const q=waterway(x),side=abs(z-q.z);
    const dx=x-falls.x;
    const path=(1-ease((side-q.w-2)/(dx<28?19:11)))*ease((upperJoin+5-x)/5);
    const bed=q.y+mix(-falls.poolDepth,1.82,ease((side-q.w+2.15)/4.78));
    if(dx>26)return mix(base,bed,path);
    // The height field ends behind the actual overhanging rock mesh. Open
    // a broad amphitheatre on the pool side, instead of extruding the
    // shoulders of the narrow old brook vertically with the new drop.
    const v=z-falls.z,flank=abs(v);
    const cut=1-ease((flank-11-max(0,dx)*.32)/32);
    const apron=mix(bed,mix(bed,base,ease((side-q.w+.5)/46)),ease((flank-8)/25));
    const lining=mix(mix(base,bed,path),apron,cut*ease((dx+9)/7)*(1-ease((dx-14)/12)));
    const crest=falls.top-.47+max(0,-dx-4)*.38+
       (5.6*sin(v*.24)+6.4*cos(.093*x+v*.11))*ease((flank-5)/18);
    const recess=-dx-3.4+ease((flank-8)/32)*(7.3+1.5*cos(z*.4));
    const ridge=ease(recess/5.8)*(1-ease((flank-32)/45))*(1-ease((-dx-26)/39));
    const hill=mix(lining,mix(crest,max(crest,base),ease((flank-8)/18)),ridge);
    if(dx>=-3.3||x<=springStart-22||side>30)return hill;
    const s=spring(x),d=abs(z-s.z)-s.w;
    const shoulder=(1.68+.89*cos(.37*x+.21*z)+.58*sin(z*.61))*ease((d-1.1)/9);
    const run=s.y+mix(-1.62,1.4,ease((d+1.5)/3.9))+2.48*ease((springStart-x+.5)/4)+shoulder;
    const bank=ease((-dx-3.3)/2.5)*(1-ease((springStart-x-4)/18))*(1-ease((d-1.6)/16));
    return mix(hill,run,bank);
  }
  if(x<lowerJoin-5||x>530||z< -42||z>375)return base;
  if(x>63&&x<144&&z>110&&z<216){
    // Roll the end of the village ridge into a wooded spur. Its toe bends
    // with the south bank rather than dropping at the rectangular DEM seam.
    const q=waterway(x),d=z-q.z-q.w;
    const crest=32.82-.132*max(0,z-146)+1.94*sin(.17*z+x*.14)+.84*sin(.43*x+z*.119);
    const skirt=ease((x-68-4.66*sin(z*.081)-2*cos(.2*z))/60);
    const slope=mix(q.y+1.1,mix(crest,-3,skirt),ease((d-.4)/32.5));
    const weight=ease((x-63)/13)*(1-ease((x-118)/26))*ease(d/7)*(1-ease((z-172)/44));
    base=mix(base,slope,weight);
  }
  if(x>112){
    const {r,a}=lakePoint(x,z),metres=(r-1)*139;
    if(metres<48){
      const k=ease((metres-5)/42);
      const bench=lake.y+max(-17,min(2,metres*.39))+.23*sin(a*61)*ease(metres/8);
      // The village mesh stops below the opaque surface. The submersible
      // scene uses the full-depth profile at the exact same x,z coordinates.
      base=mix(bench,base,k);
    }
  }
  if(x<inlet.x+4&&z>84&&z<171){
    const q=waterway(x),s=abs(z-q.z)-q.w;
    const cut=q.y+mix(-1.55,1.28,ease((s+2.08)/5.13));
    const t=ease((x-lowerJoin+5)/5)*(1-ease((s-1.1)/6.8))*(1-ease((x-inlet.x+1)/5));
    base=mix(base,isLake(x,z)?min(base,cut):cut,t);
  }
  return base;
}
