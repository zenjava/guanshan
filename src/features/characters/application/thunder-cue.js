import {clamp} from '../../../engine/core/scalars.js';

// Freeze the listener's bearing and range at emission. A travelling camera
// must not relocate a source while the thunder is on its way to the listener.
export function thunderAt(thor, point, camera, speed = 343) {
  const {x,y,z} = point;
  const eye = camera.position;
  const dx = x-eye.x, dz = z-eye.z;
  const m = camera.matrixWorld.elements;
  const distance = Math.hypot(dx, y-eye.y, dz);
  return {
    thor, x, y, z, distance, delay:distance/speed,
    pan:clamp((m[0]*dx + m[2]*dz) / Math.max(3,Math.hypot(dx,dz)), -.92,.92),
    hostile:true, intensity:.92,
  };
}
