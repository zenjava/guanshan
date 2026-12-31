import * as T from 'three';
import {createLookout} from '../domain/snow-lookout.js';

const {clamp}=T.MathUtils;
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const mix=(a,b,k)=>a+(b-a)*k;

// Work in the local frame of the board. Only angles & suspension lag behind:
// interpolating the world position itself would lengthen the boom at speed.
export function createSnowCamera({camera,route,forest}){
  const lookout=createLookout({camera,route,forest});
  const look={},spot=new T.Vector3(),aim=new T.Vector3(),eye=new T.Vector3();
  let heading=0,tilt=0,roll=0,height=0,range=1,zoom=1,side=0;
  let yaw=0,pitch=0,held=false,release=0,mode='follow',prime=true;
  let lastSeat=false,clearance=0;
  const reset=()=>{
    held=false;release=0;prime=true;pitch=yaw=0;clearance=0;
  };
  function update(dt,state,seat){
    if(lookout.active)return lookout.update(state);
    const speed=state.speed,ready=state.pose==='ready'||state.pose==='arrive';
    const airborne=!state.grounded;
    if(!!seat!==lastSeat){reset();lastSeat=!!seat}
    const k=rate=>prime?1:1-Math.exp(-dt*rate);
    if(!held&&release>0)release-=dt;
    if(!held&&!seat&&!ready&&release<=0){yaw*=1-k(3.4);pitch*=1-k(3.2)}
    const aspect=camera.aspect;
    const compact=aspect<.93;
    const wide=mode==='high',helmet=mode==='helmet';
    const flow=clamp(speed/23,0,1);
    const fast=seat||ready?0:T.MathUtils.smoothstep(speed,22,35);
    const viewAngle=helmet?76+fast*4:wide?55+fast*4:seat?46:ready?43:48+flow*10+fast*7;
    camera.fov=mix(camera.fov,viewAngle+(compact?9:0),k(5));
    camera.updateProjectionMatrix();
    if(seat){
      const {position,camera:platform,target}=seat;
      const origin=position;
      if(helmet){
        eye.copy(position).addScaledVector(seat.up,.66).addScaledVector(seat.forward,.13);
        aim.copy(seat.forward).multiplyScalar(Math.cos(yaw)).addScaledVector(seat.right,Math.sin(yaw));
        const a=clamp(pitch+(seat.kind==='cabin'?.31:-.06),-1.1,1.38);
        aim.multiplyScalar(Math.cos(a)).addScaledVector(seat.up,-Math.sin(a)).add(eye);
        camera.position.copy(eye);camera.lookAt(aim);prime=false;
        return;
      }
      if(platform&&target){eye.copy(platform);aim.copy(target)}
      else{
        eye.copy(origin).add(spot.set(5.4,2,3.4));
        aim.copy(origin).sub(spot.set(1.4,.7,1.6));
      }
      spot.copy(eye).sub(aim);
      const radius=spot.length()*zoom*(wide?1.8:1);
      const a=Math.atan2(spot.x,spot.z)-yaw;
      const b=clamp(Math.asin(spot.y/spot.length())+pitch+(wide?.22:0),-.55,1.3);
      eye.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(radius).add(aim);
      eye.y=Math.max(route.height(eye.x,eye.z)+.65,eye.y);
      camera.position.copy(eye);camera.lookAt(aim);prime=false;
      return;
    }
    const {x,y,z,s,d,plan}=state;
    route.at(s+clamp(speed*.93,6,22+fast*8),d*.22,plan,look);
    const lane=state.routeYaw??state.yaw;
    const travel=speed>1?Math.atan2(state.vx,-state.vz):lane;
    const steering=clamp(delta(lane,travel),-.94,.94);
    const angle=lane+(ready&&!helmet?(s>=4650?2.63:compact?-.10:-.205):
      steering*(helmet?.75:.51)+delta(lane,look.yaw)*.34);
    heading+=delta(heading,angle)*k(ready?2.8:7.2);
    const slope=clamp(state.slope*.54+look.slope*.46,-.13,.91);
    const steep=T.MathUtils.smoothstep(state.slope,.53,.86);
    tilt=mix(tilt,wide?.44+slope*.63:helmet?.055+slope*.68+.16*steep:ready?.044:.202+slope*.70+.11*steep,k(7.3));
    roll=mix(roll,ready||state.fallen?0:clamp(-state.lean*.068,-.059,.059),k(6.2));
    height=mix(height,state.vehicle?state.vehicle.look+(helmet?.45:0):
      state.fallen?.45:helmet?1.63-.42*state.crouch:ready?.88:.84-.16*state.crouch,k(9.5));
    const dist=state.vehicle?state.vehicle.range*(wide?1.55:1):
      wide?10.6+1.75*flow:ready?(aspect>2?6.6:5.65):4.55+flow*1.73+fast*.68;
    range=mix(range,dist*zoom*(compact?1.095:1),k(5));
    side=mix(side,ready&&!compact&&!helmet?1.03:0,k(4.2));
    const a=heading+yaw,b=clamp(tilt+pitch,-.26,1.30);
    const sn=Math.sin(a),cs=Math.cos(a);
    aim.set(x+cs*side,y+height,z+sn*side);
    if(helmet){
      camera.position.copy(aim);
      camera.position.y=Math.max(y+.52,camera.position.y);
      eye.set(sn*Math.cos(b),-Math.sin(b),-cs*Math.cos(b)).add(aim);
      camera.lookAt(eye);
    }else{
      const run=range*Math.cos(b);
      eye.set(aim.x-sn*run,aim.y+range*Math.sin(b)+.51,aim.z+cs*run);
      // A narrow obstacle can come between the lens and the skier even if the
      // end of the boom is clear. Shorten first, then solve for ground clearance.
      const hit=forest?.sweep(x,z,eye.x,eye.z,.26,Math.min(eye.y,y+.7));
      if(hit&&hit.t>.16&&hit.t<1)eye.lerp(aim,clamp(1.04-hit.t,0,.76));
      let extra=0;
      for(let i=1;i<=4;i++){
        spot.copy(aim).lerp(eye,i*.25);
        const min=route.height(spot.x,spot.z)+.56;
        extra=Math.max(extra,(min-spot.y)*4/i);
      }
      clearance=extra>clearance?extra:mix(clearance,extra,k(6));
      eye.y+=clearance;
      camera.position.copy(eye);
      // Raise the optical axis so that the rider sits below the vanishing point.
      const lift=ready?.044:wide?.19:.135;
      aim.y+=Math.tan(camera.fov*Math.PI/360)*eye.distanceTo(aim)*2*lift*(airborne?.70:1);
      camera.lookAt(aim);
    }
    camera.rotateZ(roll);
    prime=false;
  }
  return {update,reset,lookout,
    get mode(){return mode},
    cycle(){mode=mode==='follow'?'high':mode==='high'?'helmet':'follow';reset();return mode},
    drag(dx,dy){if(lookout.active)return lookout.drag(dx,dy);held=true;yaw=delta(0,yaw-dx*.005);pitch=clamp(pitch+dy*.004,-.71,1.15)},
    release(){held=false;release=1.45},
    center(){if(lookout.active)return lookout.home();yaw=pitch=release=0;zoom=1},
    zoom(delta){if(lookout.active)return lookout.zoom(delta);zoom=clamp(zoom*Math.exp(delta*.001),.58,2.45)},
  };
}
