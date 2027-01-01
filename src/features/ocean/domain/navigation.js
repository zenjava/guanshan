import {local,outer,shore,islands,clamp} from '../../../world/ocean/domain/geography.js';
import {placeFormation} from '../../../world/ocean/domain/berths.js';

const {sin,cos,atan2,hypot,abs,min}=Math;
// Metres. A rotating formation fits inside 350 m. Leave room for shallow shelves.
const clearance=450;
function crosses(x,z,dx,dz,cx,cz,r){
  const t=clamp(((cx-x)*dx+(cz-z)*dz)/(dx*dx+dz*dz||1));
  return hypot(x+dx*t-cx,z+dz*t-cz)<r;
}
export function clearRoute(from,to){
  const {e,s}=local(to.x,to.z);
  if(!Number.isFinite(e+s)||min(e,s)<clearance||hypot(e,s)>outer-clearance)return false;
  const dx=to.x-from.x,dz=to.z-from.z;
  if(crosses(from.x,from.z,dx,dz,0,0,shore+clearance))return false;
  for(const o of islands){
    // Maximum radial perturbation 1.27, east-west stretch 1.15.
    if(crosses(from.x,from.z,dx,dz,o.x,o.z,1.47*o.scale+clearance))return false;
  }
  return true;
}
export function navigation(ships){
  const lead=ships[0],nav={gear:0,target:null,turn:0};
  let previous=0;
  function halt(){nav.gear=0;nav.target=null;nav.turn=0}
  function adjust(delta){nav.target=null;nav.gear=clamp(nav.gear+delta,0,3)}
  function sail(p){
    if(!clearRoute(lead,p))return false;
    nav.target={x:p.x,z:p.z};nav.gear=0;return true;
  }
  function step(dt,input){
    const magnitude=hypot(input.x,input.y);
    const throttle=abs(input.y)>.5*magnitude?Math.sign(input.y):0;
    const turn=nav.turn||(abs(input.x)>.35*magnitude?Math.sign(input.x):0);
    if(throttle&&throttle!==previous)adjust(throttle);
    previous=throttle;
    if(turn)nav.target=null;
    let {x,z,yaw}=lead;
    const p=nav.target;
    if(p){
      const angle=atan2(p.x-x,p.z-z)-yaw;
      const diff=atan2(sin(angle),cos(angle));
      const change=clamp(diff,-dt*.16,dt*.16);
      yaw+=change;
      nav.gear=abs(diff-change)<1e-7?3:0;
    }else yaw-=turn*dt*.16;
    const distance=nav.gear*6*dt;
    const reached=p&&hypot(p.x-x,p.z-z)<=distance;
    if(reached){x=p.x;z=p.z}
    else if(distance){
      x+=distance*sin(yaw);z+=distance*cos(yaw);
      if(!p&&!clearRoute(lead,{x,z})){halt();return '前方浅滩或航区边界，全队停船'}
    }
    if(distance||yaw!==lead.yaw)placeFormation(ships,x,z,yaw);
    if(reached){halt();return '已抵达目的地，全队停船'}
  }
  function status(){
    const {x,z,yaw}=lead,{e,s}=local(sin(yaw),cos(yaw));
    return {x,z,yaw,heading:Math.round(atan2(e,-s)*180/Math.PI+360)%360,gear:nav.gear,
      target:nav.target,remaining:nav.target?hypot(nav.target.x-x,nav.target.z-z):0};
  }
  return Object.assign(nav,{halt,adjust,sail,step,status});
}
