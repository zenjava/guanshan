import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh,
  MeshBasicMaterial, RingGeometry, Quaternion, Vector3,
} from 'three';
import { clamp, lerp, smoothstep } from '../../../engine/core/scalars.js';
import { staffEnds } from '../../equipment/rendering/armoury/jingubang.js';

const { sin, cos, atan2, hypot } = Math;
const [heel, tip] = staffEnds;
const rodAxis = new Vector3(0, 0, 1);
export const staffAftermath = 1.48;

export function arenaStaffEffect(scene, camera, model, start, fieldRadius, heading, floorAt, cinematic = true) {
  const radius = fieldRadius + .25;
  const length = clamp(radius * .76, 13, 24);
  const scale = length / (tip - heel);
  const staff = model.clone();
  staff.name = '擎天镇山 · 巨棒';
  staff.visible = true;
  staff.traverse(object => { object.castShadow = false; });

  const material = (color, opacity) => new MeshBasicMaterial({
    color, opacity, side:DoubleSide, transparent:true, blending:AdditiveBlending,
    depthWrite:false, toneMapped:false,
  });
  const trailMaterial = material(0xffa32e, .56);
  const trailGeometry = new BufferGeometry();
  const samples = 23;
  const trailPosition = new BufferAttribute(new Float32Array(samples*6), 3).setUsage(DynamicDrawUsage);
  trailGeometry.setAttribute('position', trailPosition);
  const indices = [];
  for (let i = 0; i < samples-1; i++) {
    const v = i*2;
    indices.push(v, v+1, v+2, v+1, v+3, v+2);
  }
  trailGeometry.setIndex(indices);
  const trail = new Mesh(trailGeometry, trailMaterial);
  trail.name = '擎天镇山 · 挥棒弧光';
  const rings = [0xffc468, 0xff8133].map((color, i) => {
    const geometry = new RingGeometry(i ? .9 : .97, 1, 96).rotateX(-Math.PI/2);
    const surface = new Mesh(geometry, material(color, 0));
    const position = geometry.attributes.position.setUsage(DynamicDrawUsage);
    surface.name = '擎天镇山 · 地面震波';
    return { surface, position, unit:position.array.slice() };
  });
  const effects = [trail, ...rings.map(ring => ring.surface)];
  for (const effect of effects) {
    effect.visible = false;
    effect.frustumCulled = false;
  }
  scene.add(staff, ...effects);

  const grip = new Vector3(), contact = new Vector3(), impact = new Vector3(), axis = new Vector3();
  const eye = new Vector3(), focus = new Vector3(), baseRotation = new Quaternion();
  const overhead = new Vector3(sin(heading+.99), 0, cos(heading+.99));
  const forward = new Vector3(sin(heading), 0, cos(heading));
  const landingHeading = heading+.31;
  let hasImpact = false;

  function direction(out, yaw, elevation) {
    const level = cos(elevation);
    return out.set(sin(yaw)*level, sin(elevation), cos(yaw)*level);
  }
  function swingAxis(out, swing, backswing, elevation) {
    return direction(out, heading + lerp(-.7*backswing, .31, swing),
      lerp(.12 + 1.34*backswing, elevation, swing));
  }
  function shockwave(ring, time, lag) {
    const progress = clamp((time-lag)/1.03, 0, 1);
    ring.surface.visible = time >= lag && progress < 1;
    if (!ring.surface.visible) return;
    const reach = lerp(1.4, Math.min(43, radius), progress ** .73);
    ring.surface.position.copy(impact);
    for (let i = 0; i < ring.position.count; i++) {
      const x = ring.unit[i*3] * reach, z = ring.unit[i*3+2] * reach;
      const y = floorAt(impact.x+x, impact.z+z);
      ring.position.setXYZ(i, x, (Number.isFinite(y) ? y-impact.y : 0)+.22, z);
    }
    ring.position.needsUpdate = true;
    ring.surface.material.opacity = (lag ? .64 : 1) * (1-progress) ** .71;
  }
  function overheadView(age, player, landTime) {
    const widening = smoothstep(landTime, 0, .8);
    const focusPoint = hasImpact ? impact : contact;
    focus.copy(player).lerp(focusPoint, lerp(.38, .72, widening));
    focus.y = lerp(start.y+4.7, focusPoint.y+1, widening);
    eye.copy(focus).addScaledVector(overhead, length*.98);
    eye.y += length * lerp(1.49, 1.93, widening);
    const influence = smoothstep(age, 0, .39) * (1-smoothstep(landTime, .92, staffAftermath));
    baseRotation.copy(camera.quaternion);
    camera.position.lerp(eye, influence);
    camera.lookAt(focus);
    camera.quaternion.slerp(baseRotation, 1-influence);
    camera.updateMatrixWorld();
  }
  function update(age, player, flightProgress, landedFor) {
    const airborne = landedFor === null;
    const landTime = landedFor ?? 0;
    const backswing = smoothstep(flightProgress, .025, .53);
    const swing = airborne ? smoothstep(flightProgress, .55, 1) : 1;
    const growth = smoothstep(flightProgress, .07, .58);
    const long = lerp(1, scale, growth);
    const thickness = lerp(1, 9.8, growth);
    grip.copy(player).addScaledVector(forward, .42);
    grip.y += 1.45;
    contact.set(grip.x + sin(landingHeading)*tip*long, grip.y,
      grip.z + cos(landingHeading)*tip*long);
    const ground = floorAt(contact.x, contact.z);
    contact.y = (Number.isFinite(ground) ? ground : start.y)+.34;
    if (!airborne && !hasImpact) {
      impact.copy(contact);
      hasImpact = true;
    }
    if (hasImpact) contact.copy(impact);
    const pitch = atan2(contact.y-grip.y, hypot(contact.x-grip.x, contact.z-grip.z));
    swingAxis(axis, swing, backswing, pitch);
    if (hasImpact) axis.subVectors(impact, grip).normalize();
    const shrink = 1-smoothstep(landTime, .56, 1);
    staff.visible = shrink > 0;
    staff.scale.set(thickness*shrink, thickness*shrink, long*shrink);
    staff.position.copy(grip);
    staff.quaternion.setFromUnitVectors(rodAxis, axis);

    trail.visible = swing > .035 && landTime < .3;
    if (trail.visible) {
      const first = Math.max(0, swing-.34);
      for (let i = 0; i < samples; i++) {
        const part = i/(samples-1);
        swingAxis(axis, lerp(first, swing, part), backswing, pitch);
        const end = tip*long;
        const inner = end*(1-.29*part);
        trailPosition.setXYZ(i*2, grip.x+axis.x*inner, grip.y+axis.y*inner, grip.z+axis.z*inner);
        trailPosition.setXYZ(i*2+1, grip.x+axis.x*end, grip.y+axis.y*end, grip.z+axis.z*end);
      }
      trailPosition.needsUpdate = true;
      trailMaterial.opacity = .61*(1-smoothstep(landTime, .02, .3));
    }
    if (!airborne) rings.forEach((ring, i) => shockwave(ring, landTime, i*.15));
    if (cinematic) overheadView(age, player, landTime);
  }
  function dispose() {
    staff.removeFromParent();
    for (const effect of effects) {
      effect.removeFromParent();
      effect.geometry.dispose();
      effect.material.dispose();
    }
  }
  return { update, dispose, radius, length };
}
