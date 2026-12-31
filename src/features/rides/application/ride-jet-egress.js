import {vec3} from '../../../engine/spatial/coordinates.js';
import {isLake} from '../../../world/water/domain/watershed.js';

export function jetEgressLanding(wreck,walker,ground){
  const target=vec3(),rim=vec3(),ray=vec3();
  const cabinZ=1.05;
  for(const width of [2.15,2.85,3.7,4.9,6.2]){
    for(const z of [cabinZ,2.4,-.6]){
      for(const side of [1,-1]){
        wreck.point(target,side*width,0,z);
        if(isLake(target.x,target.z))continue;
        const roof=walker.landingAt(target.x,target.z,true);
        const point=roof&&Math.abs(roof.y-wreck.position.y)<1.2?roof:walker.landingAt(target.x,target.z);
        if(!point||point.y<wreck.position.y-2.6||point.y>wreck.position.y+1)continue;
        wreck.point(rim,side*.78,.6,cabinZ);
        ray.set(point.x-rim.x,point.y+.63-rim.y,point.z-rim.z);
        const distance=ray.length();
        if(walker.clearance(rim,ray.multiplyScalar(1/distance),distance,true)<distance-.12)continue;
        return {point,side,heading:Math.atan2(ray.x,ray.z),safe:true};
      }
    }
  }
  wreck.point(target,2.15,0,cabinZ);
  target.y=ground.at(target.x,target.z);
  return {point:target,side:1,heading:wreck.heading+Math.PI*.5,safe:false};
}
