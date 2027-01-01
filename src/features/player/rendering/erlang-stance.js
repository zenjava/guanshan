// Fit the four thrusts to the visitor's actual bind pose. The weapon socket,
// shoulders and boot contacts are all expressed in the player's heading frame.
import { Euler, Matrix4, MathUtils, Quaternion, Vector3 } from 'three';
import { sampleThrust, thrustFrame } from '../../equipment/domain/erlang-sequence.js';

const { clamp, lerp, smoothstep, DEG2RAD: rad } = MathUtils;
const { sin, cos, sqrt, min, max, abs } = Math;
const vec = () => new Vector3(), quat = () => new Quaternion();
const up = new Vector3(0, 1, 0), forward = new Vector3(0, 0, 1);
const shaftTilt = quat().setFromAxisAngle(new Vector3(1, 0, 0), -15 * rad);

// Both palms close over a 48 mm shaft. The contact is 38 mm in front of
// the palm, 66 mm below the wrist, tilted 15 degrees to clear the thumb.
export function erlangStance(rig, socket, group, world) {
  const { hips, torso, chest, neck, head, limbs } = rig;
  const row = new Float64Array(22), rotation = new Euler(0, 0, 0, 'YXZ');
  const body = quat(), rel = quat(), q = quat(), axis = vec(), torsoOrigin = vec(), shoulder = vec();
  const guide = vec(), x = vec(), y = vec(), right = vec(), top = vec(), basis = new Matrix4();
  const avoid = [vec(), vec(), vec()], radii = [.188, .213, .162];
  const mid = socket.position, direction = vec(), bend = vec(), temp = vec();
  const arm = quat(), fore = quat(), inverse = quat(), end = quat(), start = vec();
  const sides = limbs.map(limb => ({
    limb, ankle: vec(), hip: vec(), boot: quat(), shoulder: vec(), palm: quat(), offset: vec(),
    kneeGuide: vec(), elbowGuide: vec(), length: limb.elbow.position.length() + limb.hand.position.length(),
  }));

  function solve(parent, root, joint, tip, origin, goal, pole, orientation, blend) {
    const u = joint.position.length(), v = tip.position.length();
    direction.subVectors(goal, origin);
    const d = clamp(direction.length(), abs(u-v) + .002, u+v-.0004);
    direction.normalize();
    const along = (u*u + d*d - v*v) / (2*d);
    bend.copy(pole).projectOnPlane(direction).normalize().multiplyScalar(sqrt(max(0, u*u-along*along)));
    bend.addScaledVector(direction, along);
    arm.setFromUnitVectors(x.copy(joint.position).normalize(), y.copy(bend).normalize());
    fore.setFromUnitVectors(x.copy(tip.position).normalize(), y.copy(direction).multiplyScalar(d).sub(bend).normalize());
    root.quaternion.slerp(inverse.copy(parent).invert().multiply(arm), blend);
    joint.quaternion.slerp(inverse.copy(arm).invert().multiply(fore), blend);
    tip.quaternion.slerp(inverse.copy(fore).invert().multiply(orientation), blend);
  }

  function plant(blend) {
    if (!blend) return;
    const p = group.position, c = cos(group.rotation.y), s = sin(group.rotation.y);
    hips.quaternion.slerp(q.setFromAxisAngle(up, row[10] * .41 * rad), blend);
    let height = row[2];
    for (const side of sides) {
      const { limb, ankle, kneeGuide, hip, boot } = side;
      const left = limb.s > 0, i = left ? 4 : 7, lift = row[i+1];
      const toe = rad * (left ? min(35, 67 * lift) : min(46, 98 * lift));
      const yaw = (left ? 7 : -37) * rad;
      ankle.set(row[i] - row[1], 0, row[i+2] - row[3]);
      // A rigid sole needs both toe and heel samples on a riser. Never query
      // past a missing support surface or let IK move the collision capsule.
      let floor = -Infinity, raise = -Infinity;
      for (let j = 0; j < 3; j++) {
        const contact = j === 0 ? -.079 : j === 1 ? .06 : .193;
        const z = contact * cos(toe) - .083 * sin(toe);
        const u = ankle.x + sin(yaw) * z, v = ankle.z + cos(yaw) * z;
        const hit = world.floorAt(p.x + c*u + s*v, p.z - s*u + c*v, p.y, .48, .48);
        if (!Number.isFinite(hit)) continue;
        const base = clamp(hit - p.y, -.48, .48);
        floor = max(floor, base);
        raise = max(raise, base + .083*cos(toe) + contact*sin(toe));
      }
      ankle.y = (Number.isFinite(raise) ? raise : .083) + lift;
      hip.copy(limb.leg.position).applyQuaternion(hips.quaternion);
      const reach = limb.shin.position.length() + limb.foot.position.length() - .001;
      const span = reach*reach - (hip.x-ankle.x)**2 - (hip.z-ankle.z)**2;
      height = min(height, ankle.y + sqrt(max(.01, span)));
      kneeGuide.set(limb.s*.16, 0, 1).applyAxisAngle(up, yaw);
      boot.setFromEuler(rotation.set(toe, yaw, 0, 'YXZ'));
      const shadow = limb.shadow;
      if (Number.isFinite(floor)) {
        temp.set(ankle.x, floor+.007, ankle.z+.045);
        shadow.position.lerp(temp, blend);
      }
      shadow.material.opacity = lerp(shadow.material.opacity, Number.isFinite(floor) ?
        .36 * (1 - smoothstep(lift, 0, .21)) : 0, blend);
      limb.planted = false;
    }
    hips.position.lerp(temp.set(0, height, 0), blend);
    for (const { limb, hip, ankle, kneeGuide, boot } of sides) {
      solve(hips.quaternion, limb.leg, limb.shin, limb.foot, hip.add(hips.position), ankle, kneeGuide, boot, blend);
    }
  }

  function carry(pose) {
    body.copy(hips.quaternion);
    torsoOrigin.copy(torso.position).applyQuaternion(body).add(hips.position);
    body.multiply(torso.quaternion);
    shoulder.copy(chest.position).applyQuaternion(body).add(torsoOrigin);
    body.multiply(chest.quaternion);
    const prone = pose.prone || 0;
    const elevation = -row[17]*rad*(1-.53*prone) + (pose.pitch || 0) * (pose.firstPerson ? .62 : .18*(pose.aim||0));
    socket.rotation.set(elevation, row[16]*rad, row[18]*rad, 'YXZ');
    mid.set(0,.166,0).applyQuaternion(body).add(shoulder);
    mid.add(temp.set(row[13], row[14]*(1-.82*prone), row[15]+.07*prone));
    if (pose.firstPerson) mid.y = lerp(mid.y, (pose.eye || 1.6) - .28 - .25*(pose.pitch||0), .45);
    axis.copy(forward).applyQuaternion(socket.quaternion);
    right.crossVectors(up, axis).normalize();
    top.crossVectors(axis, right);
    guide.set(-1,0,0).projectOnPlane(axis).normalize();
    avoid[0].copy(torsoOrigin).lerp(shoulder, .68);
    avoid[1].set(0,.128,0).applyQuaternion(body).add(shoulder);
    avoid[2].copy(neck.position).applyQuaternion(body).add(shoulder);
    end.copy(body).multiply(neck.quaternion);
    avoid[2].add(temp.copy(head.position).applyQuaternion(end)).add(temp.set(0,.075,.015).applyQuaternion(end.multiply(head.quaternion)));
    for (let j = 0; j < 2; j++) {
      const a = sides[j], phi = row[20+j]*rad;
      a.shoulder.copy(a.limb.arm.position).applyQuaternion(body).add(shoulder);
      y.copy(right).multiplyScalar(sin(phi)).addScaledVector(top, -cos(phi));
      x.crossVectors(y, axis);
      a.palm.setFromRotationMatrix(basis.makeBasis(x,y,axis)).multiply(shaftTilt);
      a.elbowGuide.copy(up).applyQuaternion(a.palm);
      a.limb.staffCenter = a.limb.s * row[19] * .5;
      a.offset.set(a.limb.s*.038,.066,0).applyQuaternion(a.palm).addScaledVector(axis, a.limb.staffCenter);
    }

    // Project the single rigid shaft, never the wrists independently. A
    // smaller visitor can shorten the reach without detaching either palm.
    for (let pass = 0; pass < 24; pass++) {
      let residual = 0;
      for (let i = 0; i < avoid.length; i++) {
        temp.subVectors(mid, avoid[i]);
        temp.addScaledVector(axis, clamp(-temp.dot(axis), -.69, 1.94));
        const d = temp.lengthSq(), r = radii[i];
        if (d >= r*r) continue;
        const side = temp.dot(guide), move = sqrt(max(0, side*side + r*r-d)) - side;
        mid.addScaledVector(guide, move);
        residual += move;
      }
      for (const a of sides) {
        temp.copy(mid).add(a.offset).sub(a.shoulder);
        const distance = temp.length(), delta = clamp(distance, .149, a.length-.008) - distance;
        mid.addScaledVector(temp, delta / max(.00001, distance));
        residual += abs(delta);
      }
      if (residual < .000005) break;
    }
    for (const a of sides) {
      const { limb } = a;
      solve(body, limb.arm, limb.elbow, limb.hand, a.shoulder, start.copy(mid).add(a.offset), a.elbowGuide, a.palm, 1);
    }
  }

  return (pose, movement, airborne) => {
    const phase = pose.phase ?? -1;
    const f = thrustFrame(phase);
    sampleThrust(f, row);
    const action = smoothstep(f, 0, 7) * (1 - smoothstep(f, 132, 144));
    const stance = 1 - max(pose.prone || 0, pose.low || 0);
    const weight = stance * (1 - movement * (1 - action));
    if (!airborne) plant(weight);
    body.setFromEuler(rotation.set(row[11]*rad, row[10]*rad, row[12]*rad, 'YXZ'));
    rel.copy(hips.quaternion).invert().multiply(body);
    torso.quaternion.slerp(q.identity().slerp(rel, .61), stance);
    chest.quaternion.slerp(q.identity().slerp(rel, .39), stance);
    q.setFromEuler(rotation.set((-row[17]*.51+3-row[11])*rad, (row[16]*.72-row[10])*rad, -.7*row[12]*rad, 'YXZ'));
    neck.quaternion.slerp(rel.identity().slerp(q, .79), stance);
    head.quaternion.slerp(rel.identity().slerp(q, .21), stance);
    carry(pose);
  };
}
