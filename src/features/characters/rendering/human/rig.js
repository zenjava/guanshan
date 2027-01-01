import { inhale } from './expressions.js';
import { silverHarness } from './silver.js';
import { court, guardKit } from './court.js';
import * as T from 'three';
import { group, loft, batch, V, Q, abs, sin, cos, smooth, clamp, min, max, D, up, down } from './sculpt.js';
import { portrait } from './portrait.js';
import { kit, dress } from './outfit.js';
import { tactical } from './field/tactical.js';
import { dollHead, villageDress } from './field/village-dress.js';
import { hand } from './digits.js';
import { yaw, angle, forward } from './motion.js';
export const NECK = ['C7', 'C6', 'C5', 'C4', 'C3', 'C2', 'C1', '枕骨'];
export const neckTurns = [0.072, 0.082, 0.09, 0.103, 0.133, 0.22, 0.212, 0.088];
function align(a, b, q) {
  let y = a.clone().sub(b).normalize(),
    base = up.clone().applyQuaternion(q);
  return Q().setFromUnitVectors(base, y).multiply(q);
}
function solve(a, b, guide, r, s, maxBend = 153) {
  let dir = b.clone().sub(a),
    d = clamp(dir.length(), Math.sqrt(r * r + s * s + 2 * r * s * cos(maxBend * D)), r + s - 0.0002);
  dir.normalize();
  let reach = (r * r - s * s + d * d) / (2 * d),
    bend = Math.sqrt(max(0, r * r - reach * reach));
  let joint = a.clone().addScaledVector(dir, reach).addScaledVector(guide.projectOnPlane(dir).normalize(), bend);
  return [joint, a.clone().addScaledVector(dir, d)];
}
function fitGrips(r, weap, local) {
  const gun = weap.type === 'gun',
    bow = weap.type === 'bow';
  const rp = r.weapon.position;
  const one = weap.type === 'one';
  const hands = one ? [r.sides[0]] : r.sides;
  if (one) {
    r.sides[1].clavicle.rotation.y = -0.04;
    r.sides[1].clavicle.updateMatrixWorld(true);
    r.sides[1].target = null;
  }
  const turn = v => v.applyQuaternion(weap.q);
  for (let l of hands) {
    let { s } = l,
      left = s > 0;
    l.clavicle.rotation.y = -s * (gun ? 0.14 : bow ? 0.105 : 0.18);
    l.clavicle.updateMatrixWorld(true);
    const contact = turn(
      gun
        ? left
          ? V(0, 0.027, 0.281)
          : V(0, -0.031, 0.002)
        : bow
          ? left
            ? V(0, 0, 0)
            : V(-0.026, 0.06, -0.14 - 0.48 * weap.draw)
          : V(0, 0, s * weap.span * 0.5)
    );
    const shaft = turn(gun ? (left ? V(0, 0, 1) : V(0, 1, 0.16)) : bow ? V(0, 1, 0) : V(0, 0, 1)).normalize();
    const pole =
      bow && !left
        ? V(-1.6, -0.81 + 0.89 * weap.draw, -0.24)
        : gun
          ? V(0.78 * s, -1.05, -0.33)
          : V(0.71 * s, -1, -0.68);
    l.fit = { shoulder: local(l.upper), left, contact, shaft, pole };
  }
  function fit(l) {
    const {
      s,
      fit: { shoulder, left, contact, shaft, pole },
    } = l;
    let grip = rp.clone().add(contact),
      wrist = grip.clone();
    if (weap.roll || one) {
      const degrees = one ? -145 : weap.roll[left ? 1 : 0];
      const right = up.clone().cross(shaft).normalize();
      const y = right
        .clone()
        .multiplyScalar(sin(D * degrees))
        .addScaledVector(shaft.clone().cross(right), -cos(D * degrees));
      const q = Q()
        .setFromRotationMatrix(new T.Matrix4().makeBasis(y.clone().cross(shaft), y, shaft))
        .multiply(angle(0, -15));
      const correction = V(s * 0.038, 0.066, 0);
      const offset = correction.clone().applyQuaternion(q).add(contact);
      l.target = { offset, q, pole: up.clone().applyQuaternion(q), contact, correction };
      return wrist.copy(rp).add(offset).sub(shoulder);
    }
    const support = gun && left;
    let correction = V(s * 0.029, 0.068, 0),
      q = Q(),
      fore = grip.clone().sub(shoulder).normalize();
    for (let i = 0; i < 8; i++) {
      let projected = fore.clone().projectOnPlane(shaft);
      let angle = fore.angleTo(projected);
      let turn = Q().setFromUnitVectors(fore, projected.normalize());
      let f = fore.clone().applyQuaternion(Q().slerp(turn, support ? 0.12 : min(0.73, (21 * D) / max(0.01, angle))));
      const y = f.clone().negate();
      let x, z;
      if (support) {
        x = down.clone().projectOnPlane(y).normalize();
        z = x.clone().cross(y);
      } else {
        z = shaft.clone().projectOnPlane(y).normalize();
        x = y.clone().cross(z);
      }
      q.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
      let next = correction.clone().applyQuaternion(q).add(grip);
      wrist.lerp(next, i === 0 ? 1 : 0.74);
      let [joint, end] = solve(shoulder, wrist, pole.clone(), 0.32, 0.289, 151);
      fore.subVectors(end, joint).normalize();
    }
    l.target = { offset: wrist.clone().sub(rp), q, pole, contact, correction };
    return wrist.sub(shoulder);
  }
  const clearance = weap.roll
    ? [
        [V(0, 0.114, 0.014).applyMatrix4(r.face.matrixWorld), 0.161],
        [V(0, 0.419, 0).applyMatrix4(r.body.matrixWorld), 0.226],
        [V(0, 0.226, 0).applyMatrix4(r.body.matrixWorld), 0.208],
      ]
    : [];
  for (let step = 0; step < (weap.roll ? 16 : 9); step++) {
    let change = 0;
    for (const [center, radius] of clearance) {
      const x = rp.clone().sub(center),
        axis = weap.dir;
      x.addScaledVector(axis, clamp(-x.dot(axis), -0.69, 1.94));
      if (x.lengthSq() >= radius * radius) continue;
      const guide = V(-1, 0, 0).projectOnPlane(axis).normalize(),
        side = x.dot(guide);
      const shift = Math.sqrt(max(0, side * side + radius * radius - x.lengthSq())) - side;
      rp.addScaledVector(guide, shift);
      change += shift;
    }
    for (let l of hands) {
      let d = fit(l),
        reach = d.length();
      let offset = clamp(reach, 0.168, 0.594) - reach;
      if (abs(offset) > 1e-6) {
        rp.addScaledVector(d.normalize(), offset);
        change += abs(offset);
      }
    }
    if (change < 0.0001) break;
  }
  for (let l of hands) fit(l);
}

const loc = o => V().setFromMatrixPosition(o.matrixWorld);
// The studio and the player build on selection. A crowded arena can advance
// the same assembly one section at a time during the opening countdown.
export function makeActor(key) {
  const build = assembleActor(key);
  let part = build.next();
  while (!part.done) part = build.next();
  return part.value;
}
export function* assembleActor(key, field = false) {
  const rank = key >= 9 && key <= 11 ? key - 8 : 0,
    id = rank ? 0 : key;
  const k = rank ? guardKit(kit(0), rank) : kit(id),
    root = group(),
    bones = [],
    sides = [];
  root.name =
    '数字人 · ' +
    ({ 0: '杨戬', 1: '林地突击手', 2: '灰蓝侦察员', 3: '山行访客', 4: '孙悟空', 5: '雷神', 6: '三刀游侠', 7: '蒙面黑衣人', 8: '竹篓山民', 12: '训练木偶', 9: '持枪天兵', 10: '持弓天兵', 11: '镇门天将' }[key] ??
      key);
  let side = '';
  function bone(parent, name, x = 0, y = 0, z = 0) {
    let o = new T.Bone();
    o.name = side + name;
    o.position.set(x, y, z);
    parent.add(o);
    bones.push(o);
    return o;
  }
  const hips = bone(root, '骨盆'),
    waist = bone(hips, '腰椎'),
    spine = bone(waist, '脊柱', 0, 0.175, 0),
    chest = bone(spine, '胸椎', 0, 0.192, 0),
    shoulder = bone(chest, '肩带', 0, 0.155, 0);
  const body = group(waist);
  let prev = shoulder,
    neck = [];
  for (let j = 0; j < 7; j++) {
    let o = bone(prev, NECK[j], 0, j ? 0.014 : 0.036, j ? 0 : -0.012);
    if (id !== 12) loft(
      o,
      k.id === 4 ? 0x95552e : 0xb67753,
      [
        [-0.017, 0.062 - j * 0.0009, 0.06],
        [0.008, 0.063 - j * 0.001, 0.062],
        [0.033, 0.061 - j * 0.001, 0.06],
      ],
      'skin',
      0,
      22
    );
    batch(o);
    neck.push(o);
    prev = o;
  }
  const head = bone(prev, '枕骨', 0, 0.011, 0.012),
    face = group(head, 0, -0.044, 0.017);
  if (id === 12) dollHead(face);
  else portrait(face, rank ? [0, 1, 2, 7][rank] : id, rank, field);
  yield;
  for (let s of [-1, 1]) {
    side = s === 1 ? '左' : '右';
    const thigh = bone(hips, '髋', s * 0.102, 0, 0),
      calf = bone(thigh, '膝', 0, -0.446),
      foot = bone(calf, '踝', 0, -0.436),
      toe = bone(foot, '趾', 0, -0.058, 0.139);
    const clavicle = bone(shoulder, '锁骨', s * 0.048, 0.009, 0),
      upper = bone(clavicle, '肩', s * (0.193 * k.bulk - 0.048), -0.012, 0),
      lower = bone(upper, '肘', 0, -0.32),
      twist = bone(lower, '前臂', 0, -0.143),
      wrist = bone(twist, '腕', 0, -0.146);
    const l = { s, thigh, calf, foot, toe, clavicle, upper, lower, twist, wrist };
    hand(bone, l, k);
    sides.push(l);
  }
  const r = {
    root,
    id: key,
    rank,
    hips,
    waist,
    spine,
    chest,
    shoulder,
    body,
    bones,
    head,
    face,
    neck,
    sides,
    k,
    weapon: group(root),
    markers: {},
    stats: {},
  };
  yield;
  if (k.cs) yield* tactical(r);
  else if (id === 7 || id === 8 || id === 12) yield* villageDress(r);
  else yield* dress(r);
  if (rank) yield* court(r);
  else if (key === 0) silverHarness(r);
  function pose(p, frame, settings = {}) {
    const hturn = p.hipTurn ?? p.yaw * 0.41,
      bodyQ = angle(p.yaw, p.pitch, p.roll),
      hipQ = yaw(hturn);
    const p0 = p.root.clone();
    root.position.copy(p.path || V());
    root.rotation.y = p.heading || 0;
    hips.quaternion.copy(hipQ);
    const ankles = p.foot.map((f, j) => {
      let s = sides[j].s,
        ang = p.toe[j] * D;
      // A terrain contact can supply its own heel pivot and ground orientation.
      let ank = (p.ankles?.[j] ?? f).clone();
      if (!p.ankles) ank.y += 0.085 * cos(ang) + (ang >= 0 ? 0.186 : -0.063) * sin(ang);
      let start = V(0.102 * s, 0, 0)
        .applyQuaternion(hipQ)
        .add(p0);
      let height = ank.y + Math.sqrt(max(0.01, 0.881 ** 2 - (start.x - ank.x) ** 2 - (start.z - ank.z) ** 2));
      p0.y = min(p0.y, height);
      return ank;
    });
    hips.position.copy(p0);
    let bodyTurn = hipQ.clone().invert().multiply(bodyQ);
    waist.quaternion.identity().slerp(bodyTurn, 0.61);
    spine.quaternion.identity().slerp(bodyTurn, 0.25);
    chest.quaternion.identity().slerp(bodyTurn, 0.14);
    body.quaternion.identity().slerp(bodyTurn, 0.24);
    let ry = clamp(p.look - p.yaw, -74, 74),
      rx = clamp(p.nod - p.pitch, -41, 48),
      rz = clamp(p.tilt - p.roll, -31, 31);
    let sum = 0;
    for (let i = 0; i < 8; i++) {
      let node = i === 7 ? head : neck[i],
        wt = neckTurns[i];
      let add = settings.neck === i ? settings.bend || 0 : 0;
      node.quaternion.copy(angle(wt * ry + add, rx * (i === 7 ? 0.21 : 0.79 / 7), rz * 0.125));
      sum += wt * ry + add;
    }
    r.stats.neck = sum;
    const blinkSeconds = frame / 60;
    let u = (blinkSeconds + 1.98) % 2.93;
    let blink = smooth(u, 2.55, 2.625) * (1 - smooth(u, 2.661, 2.795));
    face.emote?.(settings.expression ?? { air: inhale(blinkSeconds) });
    face.earLight?.(settings.sun);
    face.gaze(
      settings.x ?? 0,
      settings.y ?? 0,
      settings.blink ?? blink,
      settings.sun,
      settings.reflect ?? 1,
      settings.expression
    );
    r.blink = settings.blink ?? blink;
    root.updateMatrixWorld(true);
    let inv = root.matrixWorld.clone().invert(),
      local = o => loc(o).applyMatrix4(inv);
    const shoulderCenter = local(shoulder);
    const weap = p.weapon;
    r.weapon.visible = !!weap;
    if (weap) {
      r.weapon.position
        .copy(weap.pos)
        .add(shoulderCenter)
        .sub(forward(p, 0, 0.523, 0));
      r.weapon.quaternion.copy(weap.q);
      fitGrips(r, weap, local);
    } else
      for (let l of sides) {
        l.clavicle.rotation.y = 0;
        l.clavicle.updateMatrixWorld(true);
        l.target = null;
      }
    let error = 0;
    for (let j = 0; j < 2; j++) {
      const l = sides[j],
        { s, thigh, calf, foot, toe, clavicle, upper, lower, twist, wrist, target } = l;
      let a = local(thigh),
        footQ = p.footQ?.[j] ?? angle(p.footYaw[j], p.toe[j]);
      let [knee, end] = solve(a, ankles[j], V(s * 0.16, 0, 1).applyQuaternion(yaw(p.footYaw[j])), 0.446, 0.436);
      let u = align(a, knee, yaw(p.footYaw[j])),
        v = align(knee, end, yaw(p.footYaw[j]));
      thigh.quaternion.copy(hipQ).invert().multiply(u);
      calf.quaternion.copy(u).invert().multiply(v);
      foot.quaternion.copy(v).invert().multiply(footQ);
      toe.rotation.x = p.flex?.[j] ?? -D * max(0, p.toe[j]) * (1 - smooth(p.foot[j].y, 0, 0.09));
      let b = local(upper),
        grip = target ? r.weapon.position.clone().add(target.offset) : p.hand[j].clone();
      const pole = p.evade
        ? V(0.89 * s, -1, 0.26)
        : target
          ? target.pole.clone()
          : p.palms
            ? V(s * 0.58, -0.93, -0.19)
            : V(s * 0.41, -0.33, -0.97);
      const [elbow, handPos] = solve(b, grip, pole, 0.32, 0.289, 151);
      let t = elbow.clone().sub(b).normalize(),
        fore = handPos.clone().sub(elbow).normalize();
      let axis = t.clone().cross(fore).normalize();
      const armAxis = dir => {
        const y = dir.clone().negate(),
          x = axis.clone().negate();
        let z = x.clone().cross(y).normalize();
        return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
      };
      let m = armAxis(t),
        n = armAxis(fore);
      if (p.running) {
        m.copy(p.running[j].upper);
        n.copy(p.running[j].lower);
      }
      upper.quaternion.copy(clavicle.quaternion).invert().multiply(bodyQ.clone().invert()).multiply(m);
      lower.quaternion.copy(m).invert().multiply(n);
      const h = p.running?.[j].hand ?? target?.q ?? n.clone().multiply(angle(-s * 7, 5, -s * 6));
      if (p.palms || (p.palmStrike && s === 1)) {
        const x = V(0, 0.793 * s, -0.608 * s).normalize(),
          y = V(0, -0.608, -0.793).normalize();
        const open = Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y)));
        h.slerp(open, p.palms ? 1 : p.palmStrike);
      }
      const wq = n.clone().invert().multiply(h);
      // Keep the bend at the wrist while pronation travels down the forearm.
      twist.quaternion.set(0, wq.y, 0, wq.w).normalize();
      wrist.quaternion.copy(twist.quaternion).invert().multiply(wq);
      const staff = target && (weap.type === 'pole' || weap.type === 'one');
      l.rodCenter = staff && weap.type === 'pole' && !rank && id === 0 && s === -1 ? -weap.span * 0.5 : 0;
      if (!settings.sample) l.curl(settings.curl ?? (target ? 0.98 : p.curl), staff ? 'staff' : !!target);
      if (target) {
        error = max(error, handPos.distanceTo(grip));
        if (target.correction)
          error = max(
            error,
            handPos
              .clone()
              .sub(target.correction.clone().applyQuaternion(h))
              .distanceTo(r.weapon.position.clone().add(target.contact))
          );
      }
      l.flex = {
        knee: calf.quaternion.angleTo(Q()) / D,
        elbow: down.clone().applyQuaternion(m).angleTo(down.clone().applyQuaternion(n)) / D,
        wrist: down.clone().applyQuaternion(n).angleTo(down.clone().applyQuaternion(h)) / D,
      };
    }
    root.updateMatrixWorld(true);
    if (!settings.sample) r.fabric?.(frame / 60, p);
    r.stats.handError = error;
    r.stats.footError = max(...sides.map((l, i) => local(l.foot).distanceTo(ankles[i])));
    r.frame = frame;
    r.state = p;
  }
  r.pose = pose;
  r.at = loc;
  return r;
}
export function xray(scene) {
  const parent = group(scene),
    cap = 120;
  let pos = new T.BufferAttribute(new Float32Array(cap * 6), 3);
  let line = new T.BufferGeometry();
  line.setAttribute('position', pos);
  let lines = new T.LineSegments(
    line,
    new T.LineBasicMaterial({
      color: 0x59fce0,
      transparent: true,
      opacity: 0.94,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    })
  );
  let dots = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial({ depthTest: false, depthWrite: false, transparent: true, toneMapped: false }),
    cap
  );
  lines.frustumCulled = dots.frustumCulled = false;
  lines.renderOrder = 124;
  dots.renderOrder = 125;
  parent.add(lines, dots);
  return (r, flag, focus) => {
    parent.visible = flag;
    if (!flag) return;
    let i = 0,
      j = 0;
    for (let b of r.bones) {
      let o = loc(b),
        tiny = /MCP|DIP|PIP|CMC|IP|尖/.test(b.name),
        neck = /^C/.test(b.name);
      if (focus === 'neck' && !neck && b.name !== '枕骨' && b.name !== '肩带') continue;
      if (focus === 'hand' && !tiny && !b.name.includes('腕')) continue;
      let d = tiny ? 0.0034 : neck ? 0.0038 : 0.013;
      let m = new T.Matrix4().makeScale(d, d, d);
      m.setPosition(o);
      dots.setMatrixAt(i, m);
      dots.setColorAt(i, new T.Color(neck ? 0xff956a : tiny ? 0xffdc80 : 0xe1fff4));
      if (b.parent.isBone) {
        let start = loc(b.parent);
        pos.setXYZ(j++, o.x, o.y, o.z);
        pos.setXYZ(j++, start.x, start.y, start.z);
      }
      i++;
    }
    line.setDrawRange(0, j);
    pos.needsUpdate = true;
    dots.count = i;
    dots.instanceMatrix.needsUpdate = dots.instanceColor.needsUpdate = true;
  };
}
