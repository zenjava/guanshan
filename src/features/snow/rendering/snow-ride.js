import {rideModels} from '../../rides/rendering/ride-models.js';
import {createRider} from '../../rides/rendering/rides-rider.js';

export function createSnowRide(){
 const garage=new Map();
 const animation={};
 let model,rider;
 function hide(){
   rider?.fit(null);
   model?.group.removeFromParent();
   model=null;
 }
 function select(scene,id){
   hide();
   if(!id)return;
   if(!garage.has(id))garage.set(id,rideModels[id]());
   model=garage.get(id);
   if(model.seat)rider??=createRider();
   rider?.fit(model,id);
   scene.add(model.group);
 }
 function update(dt,pose,visible){
   const {group}=model;
   group.visible=visible;
   group.position.set(pose.x,pose.y,pose.z);
   group.rotation.set(-pose.ridePitch,Math.PI-pose.yaw,pose.rideRoll,'YXZ');
   Object.assign(animation,{
     time:pose.rideTime,speed:pose.speed,distance:pose.rideDistance,steer:-pose.steer,
     pitch:pose.ridePitch,roll:pose.rideRoll,accel:pose.rideAccel,climb:pose.vy,
     grounded:pose.grounded,flying:!pose.grounded,altitude:pose.clearance,
   });
   model.update(dt,animation);
   rider?.update(animation);
 }
 return {select,hide,update};
}
