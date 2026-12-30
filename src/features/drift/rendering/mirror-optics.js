import * as T from 'three';
import {HALF} from '../domain/course.js';

// Dimensions in metres, in the car's frame (+Z rearwards). This is called
// once per lens, so the glass and capture camera use exactly the same axes.
export function mirrorOptics(side,seat){
  const center=new T.Vector3(side*.935,seat.y-.135,-.36);
  const vertical=new T.Vector3(0,1,0);
  const incident=center.clone().sub(seat);
  // For a centred car, the inboard edge looks at the centre stripe 9 m
  // behind the lens. The outer edge picks up the guardrail at about 8 m.
  const inside=-Math.atan2(Math.abs(center.x),9);
  const outside=Math.atan2(HALF+.03-Math.abs(center.x),8);
  const yaw=(inside+outside)*.5;
  const direction=new T.Vector3(side*Math.sin(yaw),-center.y/22,Math.cos(yaw)).normalize();
  const normal=direction.clone().sub(incident.clone().normalize()).normalize();
  const out=vertical.clone().cross(normal).normalize().multiplyScalar(side);
  const up=normal.clone().cross(out).multiplyScalar(side);

  // A flat mirror already spans an angle at the eye. The passenger-side
  // lens is farther away, so it needs slightly more curvature. A change in
  // surface normal turns a specular ray by twice the angle.
  const halfWidth=.115;
  const bearing=u=>Math.atan2(side*(incident.x+out.x*u),-(incident.z+out.z*u));
  const flatSpan=bearing(halfWidth)-bearing(-halfWidth);
  const curve=Math.tan((outside-inside-flatSpan)*.25)/halfWidth;
  const cameraRotation=new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().lookAt(new T.Vector3(),direction,vertical));
  // Include the off-axis corners and a margin for filtering. These are
  // tangents, not angles. Camera-space X already accounts for handedness.
  const halfView=new T.Vector2(.44,.22);
  return {center,normal,out,up,direction,cameraRotation,halfView,curve};
}
