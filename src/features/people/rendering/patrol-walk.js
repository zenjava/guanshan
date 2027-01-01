import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { motion } from '../../characters/rendering/human/motion.js';

const { sin, cos, PI, max, atan2 } = Math;
const { lerp, smoothstep, clamp } = MathUtils;
const TAU = 2 * PI,
  D = PI / 180;
const Y = new Vector3(0, 1, 0),
  X = new Vector3(1, 0, 0);
const wrap = a => atan2(sin(a), cos(a));
const V = (...a) => new Vector3(...a);

// Each footprint is in map space. It stays fixed from heel contact through
// toe-off even while the hips advance and turn. Only probe terrain at new
// plants. Raycasting every sub-frame against the world is needlessly costly.
function plant(person, at, side, longitudinal) {
  const { position: p, patrol: s } = person;
  const yaw = s.yaw,
    dx = sin(yaw),
    dz = cos(yaw);
  const x = p.x + side * 0.098 * dz + longitudinal * dx;
  const z = p.z - side * 0.098 * dx + longitudinal * dz;
  const support = at(x, z, p);
  const y = support && Math.abs(support.y - p.y) < 0.5 ? support.y : p.y + longitudinal * s.grade;
  const height = (u, v) => {
    const q = at(u, v, p);
    return q && Math.abs(q.y - y) < 0.105 ? q.y : y;
  };
  const up = V(
    height(x - 0.09, z) - height(x + 0.09, z),
    0.18,
    height(x, z - 0.09) - height(x, z + 0.09)
  ).normalize();
  return { point: V(x, y, z), yaw: yaw + side * 4 * D, up };
}

function stepPose(person, at, contacts, p, moving) {
  const { position: center, patrol: s } = person;
  const inverse = new Quaternion().setFromAxisAngle(Y, -s.yaw);
  p.ankles = [];
  p.footQ = [];
  p.flex = [];
  for (let j = 0; j < 2; j++) {
    const side = j ? 1 : -1;
    const q = s.phase + j * 0.5,
      n = Math.floor(q),
      u = q - n;
    const v = clamp((u - 0.59) / 0.41, 0, 1);
    const foot = contacts[j];
    if (!foot.cur || foot.cycle !== n) {
      // Recompute contact on touchdown after a turn. A prediction from the
      // old heading may be on the far side of the opposite hip by now.
      foot.cur = plant(person, at, side, (0.29 - u) * s.stride);
      foot.cycle = n;
      foot.next = null;
    }
    if (v > 0 && (!foot.next || Math.abs(wrap(foot.next.yaw - s.yaw - side * 4 * D)) > 0.085))
      foot.next = plant(person, at, side, (1.29 - u) * s.stride);
    const a = foot.cur,
      b = foot.next ?? a;
    const fraction = smoothstep(v, 0, 1);
    const locked = a.point.clone().lerp(b.point, fraction);
    const normal = a.up.clone().lerp(b.up, fraction).normalize();
    const az = a.yaw + wrap(b.yaw - a.yaw) * fraction;
    const forward = V(sin(az), 0, cos(az)).projectOnPlane(normal).normalize();
    const right = normal.clone().cross(forward);
    const basis = new Matrix4().makeBasis(right, normal, forward);
    const rotation = new Quaternion().setFromRotationMatrix(basis);
    const tilt = p.toe[j] * D;
    const pivot = V(0, -0.085, tilt > 0 ? 0.139 : -0.06);
    const world = rotation.clone().multiply(new Quaternion().setFromAxisAngle(X, tilt));
    const ankle = locked
      .clone()
      .add(V(0, 0, pivot.z).applyQuaternion(rotation))
      .addScaledVector(normal, p.foot[j].y)
      .sub(pivot.applyQuaternion(world))
      .sub(center)
      .applyQuaternion(inverse);
    const rest = V(side * 0.12, 0.085, side * 0.047);
    p.ankles[j] = rest.lerp(ankle, moving);
    p.footQ[j] = new Quaternion().setFromAxisAngle(Y, side * 4 * D).slerp(world.premultiply(inverse), moving);
    p.flex[j] = -max(0, tilt) * (1 - smoothstep(v, 0, 0.27));
    p.footYaw[j] = lerp(side * 4, wrap(az - s.yaw) / D, moving);
    if (moving < 0.03) foot.cur = foot.next = null;
  }
}

export function patrolWalk(person, id, time, contacts, at, detailed, down) {
  const s = person.patrol,
    moving = smoothstep(s.speed, 0, s.pace * 0.76) * (1 - down);
  const phase = s.phase % 1,
    a = TAU * phase;
  const p = motion('walk', 72 * phase, id);
  const breath = sin(time * 2.38 + s.offset),
    glance = sin(time * 1.04 + s.offset * 2);
  const anticipation = clamp(wrap(s.heading - s.yaw) / D, -39, 39);
  p.root.set(
    -0.028 * sin(a - 0.23) * moving,
    lerp(0.935, 0.917 - 0.023 * cos(2 * a - 0.43), moving) + 0.003 * breath,
    0
  );
  p.hipTurn *= moving;
  p.yaw = p.yaw * moving + anticipation * 0.18;
  p.pitch = (id === 8 ? 7 : id === 7 ? 5 : 3) + 0.75 * breath + s.grade * 8 * moving;
  p.roll = p.roll * moving + 1.1 * glance;
  p.look = anticipation + (id === 7 ? 24 : 12) * glance + 7 * sin(time * 2.21 + s.offset);
  p.tilt = 0.63 * sin(a) + 1.2 * glance;
  p.nod = 2 + breath * 2 + 1.2 * sin(a * 2 - 0.38) - s.grade * 12 * moving;
  p.curl = id === 8 ? 0.21 : id === 7 ? 0.395 : 0.28;
  for (let j = 0; j < 2; j++) {
    const side = j ? 1 : -1;
    const u = (phase + 0.5 * j) % 1;
    const swing = cos(TAU * (u - 0.044)) * moving;
    const reach = id === 7 ? 0.248 : 0.219;
    p.hand[j].set(
      side * (0.272 + 0.019 * sin(PI * u) ** 2 + 0.074 * down),
      p.root.y - 0.016 + 0.05 * swing ** 2 - 0.023 * swing,
      0.066 - swing * reach + 0.071 * down
    );
    p.foot[j].z = lerp(side * 0.047, (p.foot[j].z * s.stride) / 1.26, moving);
    p.foot[j].x = side * (0.102 + 0.087 * down);
    p.foot[j].y *= moving;
    p.toe[j] *= moving;
  }
  if (detailed && down === 0 && moving > 0.03) stepPose(person, at, contacts, p, moving);
  else for (const foot of contacts) foot.cur = foot.next = null;
  return p;
}
