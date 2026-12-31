import {findSite} from '../../tour/application/tour-places.js';
import {lake,shore,lakePoint,isLake,dockAngle,falls,waterway,spring,mouth} from '../../../world/water/domain/watershed.js';
import {jettyFloor} from '../../../world/water/domain/jetty.js';
import {flights} from '../../../world/water/domain/highland.js';
import {cavern,hydroSites} from '../../../world/atlas/application/sites.js';

const {cos,sin,hypot,atan2,PI}=Math;
const aimed=(spot,look,name,pitch=.14)=>({...spot,look,name,pitch});

// A callout can be a pond, a waterfall or even a subterranean scene. Use
// its walkable approach in village coordinates, never the camera's target.
export function approach(site){
  const {id,x,z,name}=site;
  if(id==='lake'||!id&&isLake(x,z,1.5)&&!Number.isFinite(jettyFloor(x,z))){
    const a=id?dockAngle+.045:lakePoint(x,z).a;
    return aimed(shore(a,1.023),lake,id?'青潭码头岸边':'青潭岸边');
  }
  if(id==='inlet'){
    const u=mouth.x-9,q=waterway(u);
    return aimed({x:u,z:q.z-q.w-3.4},mouth,'入潭口溪岸',.23);
  }
  if(id==='high-fall'){
    const first=flights[0];
    return aimed({x:first.x-7,z:first.z+7.8},first,'第一叠瀑顶',.25);
  }
  if(id==='headwater'){
    const run=spring(x);
    return aimed({x,z:run.z+run.w+2.9},{x:x+8,z:run.z},name,.24);
  }
  if(id==='falls'||id==='plunge'){
    const cascade=id==='falls',u=falls.x+(cascade?52:17),run=waterway(u);
    return aimed({x:u,z:run.z+run.w+3.9},falls,cascade?'溪源瀑布岸边':'冲击潭岸边',cascade?-.37:-.097);
  }
  if(id==='brook'){
    // The waterway's centre is offset from the top of the bridge.
    const span=hydroSites.find(p=>p.id===id);
    return {x:span.x,z:span.z,name:'村口石桥',yaw:-PI*.5,pitch:.16};
  }
  const at=id==='fanzai'?findSite(id):id==='cave'?cavern:site;
  if(at.arrival){
    const [X,,Z]=at.arrival;
    return {x:X,z:Z,yaw:at.orientation,pitch:at.saint?-.14:.14,name:at===cavern?'岩洞石门':name};
  }
  return {x,z};
}

// Probe support through the same collision world as walking. Keep a failed
// pick local: in a gorge there may simply be no flat ground on this bank.
// Radius is bounded and all these samples are user-initiated, never per frame.
export function findLanding(site,terrain,walker){
  if(!Number.isFinite(site.x+site.z)||terrain.outside(site.x,site.z))return null;
  const target=approach(site);
  const at=(x,z)=>{
    if(terrain.outside(x,z)||isLake(x,z,1.1)&&!Number.isFinite(jettyFloor(x,z)))return null;
    const roof=!!terrain.roofAt(x,z);
    if(roof&&site.id)return null;
    const spot=walker.landingAt(x,z,roof);
    if(!spot||!Number.isFinite(spot.x+spot.y+spot.z)||terrain.outside(spot.x,spot.z))return null;
    const {look,yaw,pitch,name}=target;
    return {x:spot.x,y:spot.y,z:spot.z,roof,name,pitch,
      yaw:look?atan2(look.x-spot.x,look.z-spot.z):yaw,
      offset:hypot(spot.x-target.x,spot.z-target.z)};
  };
  const first=at(target.x,target.z);
  if(first)return first;
  for(const radius of [.67,1.4,2.7,4.4,7,11,16,23,32,45,62]){
    const count=radius<5?8:16;
    for(let j=0;j<count;j++){
      const angle=2*PI*j/count;
      const p=at(target.x+radius*cos(angle),target.z+radius*sin(angle));
      if(p)return p;
    }
  }
  return null;
}
