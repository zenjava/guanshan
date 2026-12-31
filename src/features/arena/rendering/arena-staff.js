import { AdditiveBlending, DynamicDrawUsage, Mesh, MeshBasicMaterial, RingGeometry, Vector3 } from 'three';
import { smoothstep } from '../../../engine/core/scalars.js';
import { staffEnds } from '../../equipment/rendering/armoury/jingubang.js';

const [heel, tip] = staffEnds;
const middle = (heel + tip) / 2;

export function arenaStaffEffect(scene, model, centre, fieldRadius, heading, floorAt) {
  const radius = fieldRadius + .25;
  const staff = model.clone();
  staff.name = '擎天镇山 · 巨棒';
  staff.visible = true;
  staff.traverse(object => { object.castShadow = false; });
  const material = new MeshBasicMaterial({ color: 0xffc46b, transparent: true,
    blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const ring = new Mesh(new RingGeometry(.92, 1, 96).rotateX(-Math.PI / 2), material);
  const ringPosition = ring.geometry.attributes.position.setUsage(DynamicDrawUsage);
  const unitRing = ringPosition.array.slice();
  ring.name = '擎天镇山 · 全场震波';
  ring.visible = false;
  ring.frustumCulled = false;
  ring.position.copy(centre);
  scene.add(staff, ring);
  const axis = new Vector3(), target = new Vector3(), floor = centre.y;
  const length = radius * 2.12 / (tip - heel);
  const thickness = 1 + Math.min(82, radius * .83);
  function update(age, player, landedFor) {
    const airborne = landedFor === null;
    const growth = airborne ? smoothstep(age, .06, 1.08) : 1;
    const swing = airborne ? smoothstep(age, 1.38, 2.6) : 1;
    const fade = airborne ? 1 : 1 - smoothstep(landedFor, .13, .65);
    const long = (1 + (length - 1) * growth) * fade;
    const thick = (1 + (thickness - 1) * growth) * fade;
    staff.scale.set(thick, thick, long);
    staff.rotation.set(-.93 * (1 - swing), heading, 0, 'YXZ');
    axis.set(0, 0, 1).applyQuaternion(staff.quaternion);
    target.copy(player);
    target.y += 1.9;
    target.lerp(centre, swing);
    target.y = Math.max(target.y, floor + 1.1 + thick * .045);
    staff.position.copy(target).addScaledVector(axis, -middle * long);
    if (!airborne) {
      const wave = Math.min(1, landedFor / .51);
      const reach = radius * (.085 + .915 * wave);
      for (let i = 0; i < ringPosition.count; i++) {
        const x = unitRing[i * 3] * reach, z = unitRing[i * 3 + 2] * reach;
        const ground = floorAt(centre.x + x, centre.z + z);
        ringPosition.setXYZ(i, x, (Number.isFinite(ground) ? ground - floor : 0) + .18, z);
      }
      ringPosition.needsUpdate = true;
      ring.visible = true;
      material.opacity = .94 * (1 - wave * .83);
    }
  }
  function dispose() {
    staff.removeFromParent();
    ring.removeFromParent();
    ring.geometry.dispose();
    material.dispose();
  }
  return { update, dispose, radius, length: length * (tip - heel) };
}
