import {vec3} from '../../../engine/spatial/coordinates.js';
import {landType} from '../../terrain/application/relief.js';
import {roadOccupied} from '../../terrain/rendering/village-roads.js';
import {reserveWater} from '../../water/domain/watershed.js';
import {tiltPlantPoint} from '../rendering/plant-fall.js';
import {vegetationFire} from '../rendering/vegetation-fire.js';

const worlds=new WeakMap(), width=12;
const cell=(x,w)=>Math.floor(x/w), key=(x,z)=>x*65536+z;
const {hypot,min,max,sin,cos,atan2}=Math;
export const fallSeconds=1.08;
export const fallAngle=(fall,time)=>fall.angle*Math.min(1,max(0,(time-fall.start)/fallSeconds))**2;

// Offset trees and tall crowns can enter a query from a neighbouring cell.
function bin(map,x,z,value,w=width){
  const id=key(cell(x,w),cell(z,w));
  if(!map.has(id))map.set(id,[]);
  map.get(id).push(value);
}
function scan(map,x0,z0,x1,z1,visit,w=width){
  for(let x=cell(x0,w);x<=cell(x1,w);x++)for(let z=cell(z0,w);z<=cell(z1,w);z++){
    const row=map.get(key(x,z));
    if(row)for(const item of row)visit(item);
  }
}

// The trunk and crown use separate ellipsoids so low shots can travel
// between trunks without hitting the full width of the foliage above.
function intersection(a,b,p,height,rx,ry){
  const dx=(b.x-a.x)/rx,dy=(b.y-a.y)/ry,dz=(b.z-a.z)/rx;
  const x=(a.x-p.x)/rx,y=(a.y-p.y-height)/ry,z=(a.z-p.z)/rx;
  const outside=x*x+y*y+z*z-1;
  if(outside<=0)return 0;
  const d=dx*dx+dy*dy+dz*dz, dot=x*dx+y*dy+z*dz, root=dot*dot-d*outside;
  if(!d||dot>=0||root<0)return Infinity;
  const t=(-dot-Math.sqrt(root))/d;
  return t<=1?t:Infinity;
}

export function vegetationDamage(scene){
  if(worlds.has(scene))return worlds.get(scene);
  const trees=new Map(),sources=[],lowPlants=new Map(),falls=[];
  let plantReach=1.5,fallReach=8;
  const clock={value:0},point=vec3(),pivot=vec3(),start=vec3(),end=vec3();
  let fx,revision=0,floor,wet;
  function add(plant){
    if(plant.kind&&plant.kind!=='tree'&&plant.kind!=='bamboo'){
      plantReach=max(plantReach,plant.crown??plant.h*.55);
      bin(lowPlants,plant.x,plant.z,plant,2);
    }else bin(trees,plant.x,plant.z,plant);
    return plant;
  }
  function addLow(kind,x,y,z,h,crown,enabled){
    if(h>0&&Number.isFinite(x+y+z+h))add({kind,x,y,z,h,crown,enabled});
  }
  function addSource(source){sources.push(source)}
  function visit(x0,z0,x1,z1,callback,low=-Infinity,high=Infinity){
    scan(trees,x0,z0,x1,z1,callback);
    for(const source of sources)source(x0,z0,x1,z1,callback,low,high);
  }
  function trace(a,b,limit=1){
    const reach=fallReach;
    const x0=min(a.x,b.x)-reach,x1=max(a.x,b.x)+reach;
    const z0=min(a.z,b.z)-reach,z1=max(a.z,b.z)+reach;
    let t=limit,plant=null;
    visit(x0,z0,x1,z1,p=>{
      if(p.enabled?.()===false)return;
      let from=a,to=b;
      const fall=p.fall||p.getFall?.(),h=p.h;
      if(fall){
        pivot.set(p.x,p.y,p.z);
        const angle=-fallAngle(fall,clock.value);
        tiltPlantPoint(start,a,pivot,angle,fall);
        tiltPlantPoint(end,b,pivot,angle,fall);
        from=start;to=end;
      }
      const trunk=intersection(from,to,p,h*.44,p.trunk??max(.12,h*.047),h*.49);
      const crown=intersection(from,to,p,h*.70,p.crown??h*.31,h*.31);
      const first=min(trunk,crown);
      if(first<=t&&Number.isFinite(first)){t=first;plant=p}
    },min(a.y,b.y)-22,max(a.y,b.y));
    scan(lowPlants,min(a.x,b.x)-plantReach,min(a.z,b.z)-plantReach,max(a.x,b.x)+plantReach,max(a.z,b.z)+plantReach,p=>{
      if(p.enabled?.()===false)return;
      const first=intersection(a,b,p,p.h*.46,max(.078,p.crown??p.h*.55),max(.07,p.h*.59));
      if(first<=t&&Number.isFinite(first)){t=first;plant=p}
    },2);
    return plant?{t,plant}:null;
  }
  function topple(p,dx,dz){
    let length=hypot(dx,dz);
    if(length<.01){dx=1;dz=0;length=1}
    dx/=length;dz/=length;
    let angle=1.49;
    for(const fraction of [.36,.68,.93]){
      const d=p.h*fraction;
      const rise=floor(p.x+dx*d,p.z+dz*d)-p.y;
      if(rise>0)angle=min(angle,max(.36,atan2(d,rise+.16)));
    }
    const fall={dx,dz,angle,start:clock.value};
    p.fall=fall;
    fallReach=max(fallReach,p.h*1.1);
    p.setFall?.(fall);
    if(p.pose)falls.push(p);
    revision++;
  }
  function crush(from,to,oldHeading,heading,spec){
    if(!floor)return;
    const dx=to.x-from.x,dz=to.z-from.z,d=hypot(dx,dz);
    const turn=atan2(sin(heading-oldHeading),cos(heading-oldHeading));
    if(d<1e-4&&Math.abs(turn)<1e-4)return;
    const reach=hypot(spec.length,spec.width)+4.3;
    const count=Math.ceil(max(d,Math.abs(turn)*spec.length)/.65);
    const low=min(from.y,to.y)-3,high=max(from.y,to.y)+3;
    visit(min(from.x,to.x)-reach,min(from.z,to.z)-reach,max(from.x,to.x)+reach,max(from.z,to.z)+reach,p=>{
      if((!p.setFall&&!p.pose)||p.fall||p.y<low||p.y>high||p.enabled?.()===false)return;
      for(let i=0;i<=count;i++){
        const t=i/count,x=from.x+t*dx,z=from.z+t*dz,a=oldHeading+t*turn;
        const rx=p.x-x,rz=p.z-z,sy=sin(a),cy=cos(a);
        const side=max(0,Math.abs(rx*cy-rz*sy)-spec.width);
        const end=max(0,Math.abs(rx*sy+rz*cy)-spec.length);
        if(side*side+end*end>3.6**2)continue;
        // The nearby stems also lean away from the tracks, including while reversing.
        topple(p,rx+(d>.01?dx/d:sy)*1.2,rz+(d>.01?dz/d:cy)*1.2);
        break;
      }
    },low,high);
  }
  function fallenAt(x,z){
    let down=false;
    scan(trees,x-1,z-1,x+1,z+1,p=>{
      if(p.fall&&(p.x-x)**2+(p.z-z)**2<.85**2)down=true;
    });
    return down;
  }
  function ignite(impact,plant,groundGrass=false){
    if(!floor)return;
    const {x,z}=impact,y=floor(x,z);
    const land=Number.isFinite(y)&&!reserveWater(x,z);
    if(plant&&(plant.kind!=='grass'||!land||impact.y-y>.65)){
      const size=plant.kind==='bamboo'?.83:Math.min(1.65,.84+plant.h*.09);
      const origin=impact.clone();
      const base=vec3(plant.x,plant.y,plant.z);
      const existing=plant.fall||plant.getFall?.();
      if(existing)tiltPlantPoint(origin,impact,base,-fallAngle(existing,clock.value),existing);
      (fx??=vegetationFire(scene,floor,wet)).ignite(impact,size,false,point=>{
        const fall=plant.fall||plant.getFall?.();
        if(fall)tiltPlantPoint(point,origin,base,fallAngle(fall,clock.value),fall);
      });
      return;
    }
    if(!land||impact.y-y>.65)return;
    const cover=landType(x,z);
    if(!plant&&!groundGrass&&(roadOccupied(x,z)||![10,20,30,40].includes(cover)))return;
    point.set(x,y+.095,z);
    (fx??=vegetationFire(scene,floor,wet)).ignite(point,1.22,true);
  }
  function structureFire(impact,size,follow){
    (fx??=vegetationFire(scene,floor,wet)).ignite(impact,size,false,follow,35);
  }
  function update(dt){
    clock.value+=dt;
    let live=0;
    for(const p of falls){
      p.pose(fallAngle(p.fall,clock.value),p.fall);
      if(clock.value<p.fall.start+fallSeconds)falls[live++]=p;
    }
    falls.length=live;
    fx?.update(dt);
  }
  const api={add,addLow,addSource,trace,crush,fallenAt,ignite,structureFire,update,clock,
    get floor(){return floor},
    get revision(){return revision},
    configure(ground,weather){floor=ground;wet=weather}};
  worlds.set(scene,api);
  return api;
}

// Index woodland buffers lazily, reusing the packed root data rather than
// allocating a permanent simulation object for every distant tree.
export function packedPlants(roots,count){
  const bins=new Map();
  for(let i=0;i<count;i++)bin(bins,roots[i*4],roots[i*4+2],i);
  return (x0,z0,x1,z1,visit)=>scan(bins,x0,z0,x1,z1,visit);
}

// Return the first heightfield contact on this flight segment.
export function groundContact(a,b,height){
  const steps=max(1,Math.ceil(hypot(b.x-a.x,b.z-a.z)/.85));
  const above=t=>{
    const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
    return a.y+(b.y-a.y)*t>height(x,z);
  };
  for(let i=1;i<=steps;i++){
    let high=i/steps;
    if(above(high))continue;
    let low=(i-1)/steps;
    for(let n=0;n<7;n++){
      const t=(low+high)*.5;
      if(above(t))low=t;
      else high=t;
    }
    return high;
  }
  return Infinity;
}
