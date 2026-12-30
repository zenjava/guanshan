import * as T from 'three';
import {ridge,sanctuaries,cavern} from '../application/sites.js';
import {createSnowRoute} from '../../../features/snow/domain/snow-route.js';
import {AXIS,stationSites} from '../../../features/snow/domain/snow-lift-path.js';
// Smooth vertex normals alone wash out the long windward face. Measure
// convergence over two neighbouring triangles for each crest and couloir.
function surveySpurs(g,nx,nz){
  const xyz=g.attributes.position.array,spine=new Float32Array(nx*nz);
  for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){
    const k=3*(j*nx+i);
    const west=(xyz[k+1]-xyz[k-2])/(xyz[k]-xyz[k-3]);
    const east=(xyz[k+1]-xyz[k+4])/(xyz[k+3]-xyz[k]);
    const south=(xyz[k+1]-xyz[k+1-3*nx])/(xyz[k+2]-xyz[k+2-3*nx]);
    const north=(xyz[k+1]-xyz[k+1+3*nx])/(xyz[k+2+3*nx]-xyz[k+2]);
    spine[k/3]=Math.max(-1,Math.min(1,.76*(west+east+south+north)));
  }
  g.setAttribute('ridgeLine',new T.BufferAttribute(spine,1));
}

const {cos,sin,abs,hypot,min,max,floor,imul}=Math;
const {smoothstep:S,lerp:L}=T.MathUtils;
const hash=(x,y)=>{
  let q=imul(x,0x7f4a7c15)^imul(y,0x632be59b);
  q=imul(q^(q>>>14),0x85ebca6b);
  return ((q^(q>>>13))>>>0)/2147483648-1;
};
export function noise(x,z){
  const a=floor(x),b=floor(z),i=x-a,j=z-b;
  const u=i*i*(3-2*i),v=j*j*(3-2*j);
  return L(L(hash(a,b),hash(a+1,b),u),L(hash(a,b+1),hash(a+1,b+1),u),v);
}
function crag(u,v){
  const a=.014*u-.0067*v,b=.0067*u+.014*v;
  return .46*(1-abs(noise(.43*a,.43*b)))*2-.37+
    .41*noise(a,b)+.18*noise(2.31*a,2.31*b)+.085*noise(4.91*a,4.91*b);
}
function sampleMount(p,u,v,rock){
  const r=hypot(u,v),a=Math.atan2(v,u);
  if(p===cavern){
    // A descending wooded spur, open toward the trail. The arch itself
    // is hollow and backed by the transition into the excavated space.
    const inner=S(max(abs(u)-8,-v-4,v-14),1,17);
    const escarpment=S(-v+min(19,abs(u)*.6),4,44);
    const trail=-.19*max(0,v-14);
    return p.y+inner*(escarpment*(48+35*rock)+trail+5.9*rock-abs(u)*.14);
  }
  const t=max(0,r-77);
  let crown=0;
  if(p.kind===0){ // Low wooded headlands and two fingers of bare granite
    crown=154*crag(.42*u,.52*v)+43*sin(4*a+r*.017)+70*max(0,-sin(a))-.57*t;
  }else if(p.kind===1){ // Steep Emei escarpment and layered shoulders
    crown=89*rock+82*cos(3*a+.008*r)-.87*t+131*S(-v,105,362);
  }else if(p.kind===2){ // Nine offset peaks around a valley
    crown=196*max(0,cos(a*9+.47+.35*sin(.035*r)))**2*S(r,112,278)+132*rock-.94*t;
  }else{ // Flat central terrace and four satellite table mountains
    const mesas=max(0,cos(4*a-.27));
    crown=29*rock-122*S(t,32,121)+mesas*149*S(r,150,268)-.36*t;
  }
  const stones=.36*(1-S(max(abs(u)-34,abs(v-7)-47),0,7));
  const apron=.59+.41*S(-v,23,156);
  const forest=.53*rock+.47*noise(u*.012,v*.013);
  const spur=48*forest+33*cos(5*a+r*.0031+3*forest);
  // Leave a clear view from the temple forecourt and a broad, eroded
  // transition to the real terrain outside the ring of peaks.
  const point=S(r,78,225)*min(0,crown)*.83+S(r,86,218)*max(0,crown)*apron;
  return p.y+point+S(t,110,323)*spur-32*S(r,75,173)-stones;
}
let run;
export function snowSurvey(){return run??=createSnowRoute()}
const temp={};
function snowy(u,v,rock,out,end,spine){
  const survey=snowSurvey();
  const ground=survey.ground(u,v,temp,true);
  const back=max(0,v-21,end-v-57);
  const off=max(0,abs(ground.d)-.5*ground.width,back);
  // The two lift spans cut across empty portions of the upper mountain.
  // Raising that valley under a rope would bury towers and even the cars.
  // Match the ski survey through the full width of the apron and the cuts.
  const reserve=min(off,max(abs(u-AXIS)-18,back));
  const periphery=S(reserve,16,93);
  // The centreline is just the head of a valley. Give the upper flanks a
  // much wider spread, with eroded elongated spurs running out to the foot.
  // The old constant-width rim made the entire 4.6 km run a raised slab.
  const high=S(spine,0,1350);
  const folded=abs(u)-48+51*sin(v*.0046)+27*cos(v*.0084);
  const across=max(0,folded);
  const width=1220+796*high;
  const t=hypot(across/width,back/(974+542*high));
  const warp=102*noise(u*.00184,v*.00275)+49*noise(v*.00477,u*.00314);
  const vein=v+warp+.22*across+.000072*across*across;
  const fan=noise(.00173*u+.00092*v,.00382*vein);
  const spur=1-abs(noise(.00267*across,.0053*vein));
  const blade=max(0,1-abs(noise(.00559*across-.00018*v,.0101*vein+.15*fan)));
  const peak=.53*fan+.52*(spur-.5)+.26*(blade-.62)+.17*rock;
  // Remove the continuation of the ski valley's straight grade above the
  // starting gate. Only the actual start platform stays level.
  const ret=S(back,18,204);
  const reference=L(ground.y,spine,ret+(1-ret)*S(abs(u),170,685));
  const spineRise=142*S(back,9,246)*(1-S(back,381,1040))*high;
  const strength=(126+234*high)*S(t,.04,.31);
  const height=L(ground.y,reference+spineRise+peak*strength+29*rock,periphery);
  let skirt=min(1,max(0,t-.1*peak-.081*fan));
  skirt=skirt*(1.17-.17*skirt);
  // Preserve the registered village and the nearby sanctuary plateaux.
  const village=1-S(hypot(u-1830,v+2000),655,1365);
  const north=1-S(hypot(u+1300,v+2000),337,763);
  const west=1-S(hypot(u-1830,v-910),284,817);
  const east=1-S(hypot(u-1830,v+4890),281,791);
  const shell=max(S(abs(u),1780,2190),S(v,1200,1690),S(end-v,690,1100));
  out.edge=max(skirt*periphery,shell,village,north,west,east);
  out.piste=ground.s> -22&&ground.s<4710?1-S(off,.5,6.5):0;
  out.ice=1-S(off,2,20);
  return ridge.y+height;
}
function axis(left,right,step,centre=0,limit=0){
  const a=[centre];
  for(const side of [-1,1]){
    let u=centre;
    while(u>left&&u<right){
      u=T.MathUtils.clamp(u+side*step*(1+min(5,max(0,abs(u-centre)-limit)/Math.max(24,step*12))),left,right);
      side<0?a.unshift(u):a.push(u);
    }
  }
  return a;
}
function find(nodes,value){
  let a=0,b=nodes.length-1;
  while(b-a>1){const c=(a+b)>>1;if(nodes[c]>value)b=c;else a=c}
  return a;
}
function snowRows(end){
  // Keep the sampling budget on the runs. Add rows through the three
  // platforms so an interpolated floor cannot cover the boarding lane.
  // Keep the tight run spacing downhill only. The untracked northern
  // apron can start coarsening 128 m behind the upper station.
  const z=axis(end-1100,9,9,0,-end+70).slice(0,-1);
  z.push(...axis(-9,1690,9,0,128).slice(2));
  for(const site of stationSites(snowSurvey()))for(const dz of [-17,0,17]){
    const v=site.z+dz,i=find(z,v);
    if(v-z[i]<2)z[i]=v;
    else if(z[i+1]-v<2)z[i+1]=v;
    else z.splice(i+1,0,v);
  }
  return z;
}
async function sampleTile(p,step,reliefHeight){
  const snow=p===ridge,gate=p===cavern;
  const limit=gate?358:p.kind===3?904:p.kind===1?1190:1034;
  const x=snow?axis(-2190,2190,6.25,0,158):axis(-limit,limit,gate?2:5,0,gate?27:118);
  const end=snow?snowSurvey().at(4650).z:0;
  const z=snow?snowRows(end):x;
  const nx=x.length,N=nx*z.length,xyz=new Float32Array(3*N),bio=new Float32Array(3*N);
  const Index=N>65535?Uint32Array:Uint16Array;
  const id=new Index(6*(nx-1)*(z.length-1)),detail={},covered=snow?new Uint8Array(N):null;
  let count=0,spine=0;
  for(let i=0;i<z.length;i++)for(let j=0;j<nx;j++){
    if(!j){
      if(i&&(i&31)===0)await step();
      if(snow)spine=snowSurvey().valley(0,min(0,max(end,z[i])));
    }
    const k=i*nx+j,u=x[j],v=z[i],r=hypot(u,v);
    const rock=crag(u,v);
    const local=snow?snowy(u,v,rock,detail,end,spine):sampleMount(p,u,v,rock);
    const edge=snow?detail.edge:
      S(r+(37*rock+26*sin(7.3*Math.atan2(v,u)))*S(r,114,300),limit*(gate?.28:.42),limit*.92);
    let h=local;
    if(edge){
      const [gx,,gz]=p.at(u,0,v);
      h=L(h,reliefHeight(gx,gz)-24,edge);
    }
    if(snow&&edge===1){h-=164;covered[k]=1}
    xyz[3*k]=u;xyz[3*k+1]=h-p.y;xyz[3*k+2]=v;
    if(snow){
      bio[3*k]=max(detail.ice*.57,(.105+.092*rock+.647*S(h,331,1580))*(1-S(edge,.58,.95)));
      bio[3*k+1]=detail.ice*(1-S(edge,0,.35));bio[3*k+2]=detail.piste;
    }
    if(i&&j&&(!snow||!(covered[k]&&covered[k-1]&&covered[k-nx]&&covered[k-nx-1]))){
      id[count++]=k-nx-1;id[count++]=k-1;id[count++]=k-nx;
      id[count++]=k-1;id[count++]=k;id[count++]=k-nx;
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(xyz,3));
  g.setAttribute('biome',new T.BufferAttribute(bio,3));
  g.setIndex(new T.BufferAttribute(count===id.length?id:id.slice(0,count),1));g.computeVertexNormals();
  g.computeBoundingSphere();
  if(snow)surveySpurs(g,nx,z.length);
  return {geometry:g,x,z,covered,end};
}
const peaks=[...sanctuaries,ridge,cavern];
export function mountSample({geometry:g,x,z,covered,end},index){
  const p=peaks[index],snow=p===ridge,nx=x.length,xyz=g.attributes.position.array;
  // Use the visible triangle, including along the adaptive outer lattice.
  function height(u,v){
    if(u<x[0]||u>x[nx-1]||v<z[0]||v>z[z.length-1])return -Infinity;
    const j=find(x,u),i=find(z,v),k=3*(i*nx+j)+1;
    if(snow){
      const a=i*nx+j;
      if(covered[a]&&covered[a+1]&&covered[a+nx]&&covered[a+nx+1])return -Infinity;
    }
    const a=(u-x[j])/(x[j+1]-x[j]),b=(v-z[i])/(z[i+1]-z[i]);
    const lhs=xyz[k+3],rhs=xyz[k+nx*3];
    return p.y+(a+b<1?xyz[k]*(1-a-b)+lhs*a+rhs*b:
      xyz[k+3+nx*3]*(a+b-1)+lhs*(1-b)+rhs*(1-a));
  }
  return {geometry:g,height,origin:p,end};
}
// Geography depends only on the elevation grid. While WebP decoders run,
// prepare the same vertex/index arrays, with no scene or material mutation.
export async function sampleLand(step,reliefHeight){
  const samples=[];
  for(const p of peaks){
    samples.push(await sampleTile(p,step,reliefHeight));
    await step('range-'+p.id);
  }
  return samples;
}
