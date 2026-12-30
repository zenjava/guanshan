import * as T from 'three';
import {roadOccupied} from '../../terrain/rendering/village-roads.js';
import {randomStream,edgeDistance} from '../domain/spring-blossom-plots.js';

const {abs,cos,sin,min,max,hypot}=Math;
const blocked=(terrain,x,z,pad=1.1)=>terrain.isBlocked(x,z)||roadOccupied(x,z,pad);
const bend=(cherry,s)=>cherry?1.65*sin(s*.067)+.75*cos(s*.038):4.26*sin(s*.087)+1.7*cos(.143*s+.5);

function lane(plot,angle,shift) {
  const cherry=plot.id==='sakura',dx=cos(angle),dz=sin(angle);
  const at=(s,d=0)=>{
    const u=shift+d+bend(cherry,s);
    return [plot.x+s*dx+u*dz,plot.z+s*dz-u*dx];
  };
  const local=(x,z)=>{
    const u=x-plot.x,v=z-plot.z,s=u*dx+v*dz;
    return [s,u*dz-v*dx-shift-bend(cherry,s)];
  };
  return {at,local,dx,dz,cherry,half:cherry?1.93:1.02};
}

// Look for a continuous contour, not a fixed chord through the mountain.
// Keep the centre and both shoulders on walkable ground, and penalise both
// steep grades and the cross slope that would bury a downhill tree crown.
function findLane(plot,terrain) {
  let best=-Infinity, winner;
  for(const shift of [0,-7,7,-14,14,-20,20]){
    for(const turn of [0,.14,-.14,.28,-.28,.42,-.42]){
      const route=lane(plot,(plot.id==='peach'?Math.PI/2:0)+turn,shift);
      const {at,half}=route;
      let start=-62,cost=0,lastY;
      for(let s=-62;s<=62;s+=2){
        const [x,z]=at(s),[a,b]=at(s,-half),[c,d]=at(s,half);
        if(edgeDistance(plot,x,z)>.88||blocked(terrain,x,z,half+.6)||blocked(terrain,a,b)||blocked(terrain,c,d)){
          start=s+2;cost=0;lastY=undefined;continue;
        }
        const y=terrain.ground(x,z),tilt=abs(terrain.ground(a,b)-terrain.ground(c,d))/(2*half);
        const slope=lastY===undefined?0:abs(y-lastY)*.5;
        lastY=y;
        if(slope>.69||tilt>.98){start=s+2;cost=0;lastY=undefined;continue}
        cost+=slope*slope*6+tilt*tilt*1.38+max(0,slope-.23)*2;
        const score=s-start-cost-.35*abs(shift)-.13*abs(start+s);
        if(!winner||score>best){
          best=score;winner={...route,start,end:s};
        }
      }
    }
  }
  if(!winner || winner.end-winner.start<12)return null;
  const {start,end,at}=winner;
  const point=(s,d=0,h=0)=>{
    const [x,z]=at(s,d);
    return [x,terrain.ground(x,z)+h,z];
  };
  const sign=point(start)[1]<point(end)[1]?1:-1;
  const path=[];
  for(let s=0;s<=end-start;s++)path.push(point(sign>0?start+s:end-s));
  return {...winner,sign,path,point};
}

function sightline(plot,route,terrain) {
  const {cherry,point,sign,start,end,path,dx,dz}=route,len=end-start;
  const along=(s,d,h)=>point((sign>0?start:end)+sign*s,d,h);
  // Prioritise a long view under the first arch, with a bend just beyond it.
  let best=-Infinity, mark=0;
  for(let j=3;j<=min(len-9,len*.4);j+=2){
    const p=path[j], q=path[min(j+13,len)], n=path[j+5];
    const grade=(q[1]-p[1])/13;
    const angle=abs(Math.atan2(q[0]-p[0],q[2]-p[2])-Math.atan2(n[0]-p[0],n[2]-p[2]));
    const score= -abs(grade-.065)-.48*abs(sin(angle))-.004*abs(j-10);
    if(score>best){best=score;mark=j}
  }
  const entry=path[mark], eye=along(mark,cherry?.14:-.21,cherry?1.54:1.48);
  const target=along(min(len,mark+(cherry?11:7.2)),0,cherry?2.76:2.02);
  const [x,y,z]=point((start+end)*.5);
  const ax=x-sign*dx*56+dz*32, az=z-sign*dz*56-dx*32;
  const height=max(terrain.ground(ax,az)+21,y+(cherry?48:42));
  const aerial={eye:[ax,height,az],target:[x,y+(cherry?4.5:3.1),z],fov:50};
  return {id:plot.id,name:plot.name,entry,eye,target,heading:Math.atan2(target[0]-entry[0],target[2]-entry[2]),
    fov:cherry?61:57,aerial,path};
}

export function planGarden(plot,terrain){
  const route=findLane(plot,terrain);
  if(!route)return null;
  const {at,local,start,end,cherry,dx,dz}=route;
  const r=randomStream(plot.seed), trees=[], bins=new Map();
  const key=(i,j)=>i*1024+j, spacing=cherry?7.15:5.35;
  function plant(x,z,d,avenue=false) {
    if(blocked(terrain,x,z,1.9)) return;
    for(const [X,Z] of [[1.6,0],[0,1.6],[-1.6,0],[0,-1.6]])
      if(terrain.isBlocked(x+X,z+Z))return;
    const u=Math.floor(x/spacing),w=Math.floor(z/spacing);
    for(let i=u-1;i<=u+1;i++)for(let j=w-1;j<=w+1;j++){
      const cell=bins.get(key(i,j));
      if(cell)for(const other of cell){
        if(hypot(other.x-x,other.z-z)<spacing*(avenue?.54:.69))return;
      }
    }
    const y=terrain.ground(x,z);
    const side=d>0?-1:1;
    const angle=avenue?Math.atan2(-side*dx,side*dz)+r(-.27,.27):r(0,Math.PI*2);
    const [s]=local(x,z), [px,pz]=at(s);
    const rise=avenue?T.MathUtils.clamp((terrain.ground(px,pz)-y)*.19,-.105,.37):0;
    const size=avenue?r(.97,1.13):r(.87,1.39);
    const reach=avenue?1:1.115+.103*sin(.131*x+.077*z)+.059*cos(.155*z-.09*x);
    const matrix=new T.Matrix4().makeRotationY(-angle);
    matrix.scale(new T.Vector3(size*r(.94,1.07)*reach,size*r(.94,1.07)+rise,size*r(.89,1.09)*reach));
    matrix.setPosition(x,y-.055,z);
    const wash= .45+.22*sin(.134*x-.052*z)+.33*r();
    const tint=cherry?new T.Color(1,.746+.264*wash,.825+.187*wash)
      :new T.Color(1,.49+.65*wash,.62+.49*wash);
    tint.multiplyScalar(r(.85,1.13));
    const tree={x,y,z,matrix,tint,variant:(r()*3)|0,phase:r(-1,1),avenue,size};
    trees.push(tree);
    const addr=key(u,w);
    if(!bins.has(addr))bins.set(addr,[]);
    bins.get(addr).push(tree);
  }
  for(const side of [-1,1]){
    for(let s=start+1.5+(side>0?2.15:0);s<end;s+=spacing*r(.88,1.06)){
      const d=side*(cherry?r(2.65,3.21):r(1.96,2.72));
      const [x,z]=at(s,d);
      plant(x,z,d,true);
    }
  }
  // Stagger the outside stands and break up their edges. Keep a few natural
  // clearings between groves so the lower trunks are legible from the valley.
  for(let i=-plot.rx-4;i<plot.rx+4;i+=spacing*.88){
    for(let j=-plot.rz-4;j<plot.rz+4;j+=spacing*.86){
      const x=plot.x+i+r(-.31,.31)*spacing, z=plot.z+j+r(-.38,.38)*spacing;
      const edge=edgeDistance(plot,x,z);
      if(edge>1.005||r()<.044+.39*T.MathUtils.smoothstep(edge,.85,1))continue;
      const [s,d]=local(x,z);
      if(s>=start-3&&s<=end+3&&abs(d)<(cherry?5.1:3.7))continue;
      plant(x,z,d);
    }
  }
  return {plot,route,trees,place:sightline(plot,route,terrain)};
}
