import * as T from 'three';
// The ordinary walk and flight controllers remain authoritative. Only the
// presentation pose is eased, so switching modes never moves the player.
export function cameraHandoff(camera){
 const position=new T.Vector3(),rotation=new T.Quaternion();
 const rawPosition=new T.Vector3(),rawRotation=new T.Quaternion();
 let fromFov=0,rawFov=0,elapsed=0,span=0,pending=false,phase=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function start(duration=.47){
   position.copy(camera.position);rotation.copy(camera.quaternion);fromFov=camera.fov;
   span=reduced?Math.min(duration,.25):duration;elapsed=0;phase=0;pending=false;
 }
 function restore(){
   if(!pending)return;
   camera.position.copy(rawPosition);camera.quaternion.copy(rawRotation);camera.fov=rawFov;pending=false;
 }
 function finish(dt){
   if(span<=0)return;
   rawPosition.copy(camera.position);rawRotation.copy(camera.quaternion);rawFov=camera.fov;
   elapsed+=Math.min(.047,dt);const f=Math.min(1,elapsed/span);
   // Quintic smoothstep for continuous velocity and acceleration at the join.
   phase=f*f*f*(10+f*(-15+6*f));
   if(f>=1){cancel();return;}
   camera.position.lerpVectors(position,rawPosition,phase);
   camera.quaternion.slerpQuaternions(rotation,rawRotation,phase);
   camera.fov=fromFov+(rawFov-fromFov)*phase;
   pending=true;
 }
 function cancel(){span=0;pending=false}
 return {start,restore,finish,cancel,get active(){return span>0}};
}
