import { Group, Matrix4, Vector3 } from 'three';
import { createSkyEffects } from '../../sky/rendering/sky-combat-effects.js';
import { sourceHeight, targetHeight } from './accents.js';

// The island effects use a standing actor's feet as their origin. Here the
// caller supplies an actual world-space hand, dragon muzzle or launch rail.
function lower(p, amount) {
  const result = p.clone();
  result.y -= amount;
  return result;
}

// Each in-flight spell owns a coordinate frame. Stretch this frame along the
// original trajectory to follow a bird or target drone while preserving the
// launch point. Only transverse light trails widen at long viewing distances.
function follow(frame, shot) {
  const { origin, initial, centre } = shot;
  const { group, axis, shift, scale } = frame;
  const len2 = axis.subVectors(initial, origin).lengthSq();
  if (len2 < .0001 || shot.links?.length > 1) return;
  shift.subVectors(centre, initial);
  // A swallow can pass right across the hand at short range. Avoid turning
  // the effect inside out (or inverting a singular matrix) on that frame.
  if (shift.dot(axis) < -.86 * len2) {
    group.matrix.makeTranslation(shift.x, shift.y, shift.z);
    group.matrixWorldNeedsUpdate = true;
    return;
  }
  shift.addScaledVector(axis, 1 - scale);
  axis.multiplyScalar(1 / len2);
  const k = axis.dot(origin), dx = shift.x, dy = shift.y, dz = shift.z;
  group.matrix.set(
    scale + dx*axis.x, dx*axis.y, dx*axis.z, (1-scale)*origin.x - k*dx,
    dy*axis.x, scale + dy*axis.y, dy*axis.z, (1-scale)*origin.y - k*dy,
    dz*axis.x, dz*axis.y, scale + dz*axis.z, (1-scale)*origin.z - k*dz,
    0, 0, 0, 1,
  );
  group.matrixWorldNeedsUpdate = true;
}

export function outdoorEffects(scene, camera) {
  let spare = null;
  function launch(shot) {
    const group = spare?.group || new Group();
    const view = spare?.view || {position:new Vector3(),matrixWorld:new Matrix4()};
    const fx = spare?.fx || createSkyEffects(group, view);
    spare = null;
    const { skill, origin, initial, links } = shot;
    const { id } = skill;
    const scale = Math.min(4.5, Math.max(1, camera.position.distanceTo(initial) / 66));
    const frame = { group, fx, view, scale, axis:new Vector3(), shift:new Vector3(), inverse:new Matrix4() };
    group.name = '野外法术 · ' + skill.name;
    group.matrixAutoUpdate = false;
    group.matrix.identity();
    group.matrixWorldNeedsUpdate = true;
    if(shot.anchor){
      // Some carriers move hundreds of metres per second after the skill
      // tick. Sample their final interpolated position during matrix update
      // to avoid trailing one whole frame behind the camera.
      group.updateMatrixWorld=function(force){
        const m=this.matrix.elements,x=m[12],y=m[13],z=m[14];
        const delta=frame.shift.subVectors(shot.anchor,shot.startAnchor);
        m[12]+=delta.x;m[13]+=delta.y;m[14]+=delta.z;
        this.matrixWorldNeedsUpdate=true;
        Group.prototype.updateMatrixWorld.call(this,force);
        m[12]=x;m[13]=y;m[14]=z;
      };
    }
    scene.add(group);
    const from = lower(origin, sourceHeight[id] ?? .9);
    const to = lower(shot.end || initial, targetHeight[id] ?? shot.foot);
    const arcs = links?.slice(1).map(a => lower(a.point, targetHeight.lei)) || [];
    fx.spell(id, from, to, skill.delay, arcs);
    shot.frame = frame;
    if (!skill.shield) follow(frame, shot);
  }
  function impact(shot, at, strength) {
    const { fx, group, inverse } = shot.frame;
    follow(shot.frame, shot);
    const p = at.clone().applyMatrix4(inverse.copy(group.matrix).invert());
    fx.burst(lower(p, .72), shot.skill.color, strength);
  }
  function update(shot, dt, shield) {
    const frame = shot.frame;
    if (!shot.skill.shield) follow(frame, shot);
    frame.view.position.copy(camera.position);
    if(shot.anchor){
      const delta=frame.shift.subVectors(shot.anchor,shot.startAnchor);
      frame.view.position.sub(delta);
    }
    // The effect can stretch and shear while following a moving bird. Both
    // its viewpoint and billboard axes must be in that same local frame.
    frame.view.matrixWorld.copy(camera.matrixWorld).setPosition(frame.view.position)
      .premultiply(frame.inverse.copy(frame.group.matrix).invert());
    frame.view.position.setFromMatrixPosition(frame.view.matrixWorld);
    frame.fx.update(dt, null, shot.skill.shield ? shot.centre : null, shield);
  }
  function finish(shot) {
    const { group, fx } = shot.frame;
    group.removeFromParent();
    if(shot.anchor)delete group.updateMatrixWorld;
    // One suspended pair of buffers can serve another cast in this mode.
    // It is detached from both rendering and picking while idle.
    if (spare) fx.dispose();
    else {
      fx.clear();
      spare = { group, fx,view:shot.frame.view };
    }
  }
  function dispose() {
    spare?.fx.dispose();
    spare = null;
  }
  return { launch, update, impact, finish, dispose };
}
