// 野兽和飞鸟共用同一套重力、地面接触、痕迹和拾取规则。
// 用独立的短时刚体世界，避免从数百米外的猎场唤醒村中的树叶和道具。
import * as C from 'cannon-es';
import * as T from 'three';

const { cos, sin, hypot, min, max, PI, abs, atan2 } = Math;
const { clamp, smoothstep } = T.MathUtils;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const fixed = 1 / 120,
  ttl = 150,
  reach = 2.3;
const up = V(0, 1, 0),
  planeNormal = new C.Vec3(0, 0, 1);
function stainMap() {
  const side = 192,
    pixels = new Uint8Array(side * side * 4);
  let seed = 98473;
  const rnd = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const spots = [];
  for (let i = 0; i < 87; i++) {
    const angle = rnd() * PI * 2,
      d = 0.31 + 0.57 * rnd();
    spots.push([cos(angle) * d, sin(angle) * d, (0.011 + 0.092 * rnd() ** 2) * (1.21 - d)]);
  }
  for (let i = 0; i < side * side; i++) {
    const x = (((i % side) + 0.5) * 2) / side - 1,
      z = ((Math.floor(i / side) + 0.5) * 2) / side - 1;
    const a = Math.atan2(z, x),
      grain = rnd(),
      r = 0.42 + 0.04 * sin(a * 7) + 0.055 * sin(a * 5.2) + 0.03 * sin(a * 17) + 0.065 * grain;
    let shade = r - hypot(x, z * 1.18);
    for (const [ox, oz, s] of spots) if (abs(x - ox) < s) shade = max(shade, s - hypot(x - ox, z - oz));
    const j = i * 4,
      l = 0.76 + grain * 0.24;
    pixels[j] = 255 * l;
    pixels[j + 1] = pixels[j + 2] = 174 * l;
    pixels[j + 3] = (149 + 96 * grain) * smoothstep(shade, -0.005, 0.015);
  }
  const map = new T.DataTexture(pixels, side, side);
  map.needsUpdate = true;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  return map;
}

export function createHarvest({ scene, terrain, walker }) {
  const root = new T.Group();
  root.name = '狩猎 · 落体与地面痕迹';
  scene.add(root);
  const drops = [],
    bodies = [],
    marks = [],
    splashes = [];
  const particle = new T.IcosahedronGeometry(1, 1),
    pose = new T.Object3D(),
    axis = V(),
    q = new T.Quaternion();
  const restAngle = new T.Quaternion(),
    roll = new T.Euler();
  let stain,
    serial = 0,
    meat = 0;
  const support = (x, z, ceiling) => {
    const raw = terrain.ground(x, z);
    const deck = walker.supportAt?.(x, z);
    const roof = terrain.roofAt?.(x, z)?.y;
    return max(raw, deck <= ceiling ? deck : -Infinity, roof <= ceiling ? roof : -Infinity);
  };
  // 地面贴花的顶点重新采样人能踩到的表面。坡边和屋沿处限制倾斜，避免拉成长条。
  function addMark(d) {
    const { x, y, z } = d.pivot.position,
      size = d.size,
      a = Math.random() * PI;
    const cx = x + size * 0.26 * cos(a),
      cz = z + size * 0.26 * sin(a);
    const geometry = new T.PlaneGeometry(size * 1.95, size * 1.95, 7, 7);
    geometry.rotateX(-PI / 2);
    geometry.rotateY(a);
    const pos = geometry.attributes.position,
      ground = y - d.radius;
    for (let i = 0; i < pos.count; i++) {
      const px = cx + pos.getX(i),
        pz = cz + pos.getZ(i);
      pos.setY(i, clamp(support(px, pz, ground + size * 0.45) - ground, -size * 0.4, size * 0.4));
    }
    if (!stain) stain = stainMap();
    const mat = new T.MeshBasicMaterial({
      color: 0x78120e,
      map: stain,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mark = new T.Mesh(geometry, mat);
    mark.position.set(cx, ground + 0.006, cz);
    mark.name = d.data.name + ' · 地面痕迹';
    mark.renderOrder = 5;
    mark.raycast = () => {};
    root.add(mark);
    const record = { mark, life: ttl, age: 0 };
    marks.push(record);
    return record;
  }
  function splash(point, direction, size) {
    const count = size > 0.33 ? 26 : 14;
    const mat = new T.MeshStandardMaterial({
      color: 0x990e09,
      roughness: 0.43,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    });
    const mesh = new T.InstancedMesh(particle, mat, count);
    mesh.name = '击中 · 飞沫';
    mesh.position.copy(point);
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const info = [];
    for (let i = 0; i < count; i++) {
      const r = Math.random,
        t = r() * 2 * PI;
      const vel = V(cos(t), 0.25 + 1.8 * r(), sin(t))
        .multiplyScalar(0.46 + r() * 1.24)
        .addScaledVector(direction, r() * 1.64 - 0.95)
        .multiplyScalar(0.48 + size);
      info.push({
        v: vel,
        r: (0.004 + 0.013 * r()) * (0.47 + size),
        life: 0.18 + 0.29 * r(),
        stretch: 1.05 + 2.1 * r(),
      });
      mesh.setColorAt(i, new T.Color(i % 3 ? 0xffdfdf : 0x9e8787));
    }
    const s = { mesh, info, t: 0 };
    splashes.push(s);
    root.add(mesh);
    scatter(s, 0);
  }
  function scatter(s, dt) {
    const t = (s.t += dt);
    let count = 0;
    for (const { v, r, life, stretch } of s.info) {
      if (t >= life) continue;
      pose.position.copy(v).multiplyScalar(t);
      pose.position.y -= 4.905 * t * t;
      axis.copy(v);
      axis.y -= 9.81 * t;
      axis.normalize();
      pose.quaternion.setFromUnitVectors(up, axis);
      const radius = r * (1 - smoothstep(t, life * 0.4, life));
      pose.scale.set(radius, radius * stretch, radius);
      pose.updateMatrix();
      s.mesh.setMatrixAt(count++, pose.matrix);
    }
    s.mesh.instanceMatrix.needsUpdate = true;
    s.mesh.count = count;
    return count > 0;
  }
  function drop({
    id,
    name,
    object,
    point,
    center,
    direction,
    velocity,
    mass = 0.018,
    radius = 0.025,
    amount = 1,
    half = null,
    onRest,
    release,
  }) {
    const pivot = new T.Group();
    object.updateWorldMatrix(true, false);
    pivot.position.copy(center || object.getWorldPosition(V()));
    object.getWorldQuaternion(pivot.quaternion);
    pivot.name = '落体 · ' + name;
    root.add(pivot);
    pivot.attach(object);
    const position = pivot.position,
      bodyShape = half ? new C.Box(new C.Vec3(...half)) : new C.Sphere(radius);
    const world = new C.World({ gravity: new C.Vec3(0, -9.81, 0) });
    world.defaultContactMaterial.friction = 0.78;
    world.defaultContactMaterial.restitution = 0.081;
    const body = new C.Body({
      mass,
      shape: bodyShape,
      linearDamping: half ? 0.34 : 0.71,
      angularDamping: half ? 0.63 : 0.59,
    });
    body.position.copy(position);
    body.quaternion.copy(pivot.quaternion);
    const forward = (direction || V(0, 0, -1)).clone().normalize();
    if (velocity) body.velocity.copy(velocity);
    const impact = forward.clone().multiplyScalar(clamp(0.96 / Math.sqrt(mass), 0.22, 1.16));
    body.velocity.vadd(impact, body.velocity);
    body.velocity.y += 0.18;
    const sign = forward.dot(axis.set(0, 0, 1).applyQuaternion(pivot.quaternion)) > 0 ? -1 : 1;
    axis
      .set(half ? sign * (mass > 5 ? 5.8 : 11.3) : 6.7, half ? 0.13 : 2.73, half ? -0.28 : -3.1)
      .applyQuaternion(pivot.quaternion);
    body.angularVelocity.copy(axis);
    const floor = new C.Body({ shape: new C.Plane(), mass: 0 });
    world.addBody(body);
    world.addBody(floor);
    const size = half ? half[0] * 1.31 : 0.134;
    const data = {
      id: 'loot-' + ++serial,
      actorId: id,
      name,
      amount,
      point: position.toArray(),
      landed: false,
      remaining: amount>0?ttl:11,
    };
    const d = {
      data,
      world,
      body,
      floor,
      object,
      pivot,
      radius,
      size,
      half,
      sign,
      onRest,
      release,
      normal: V(),
      elapsed: 0,
      contact: 0,
      time: 0,
    };
    if (half) d.relax = relaxLimbs(object, sign, mass > 5);
    bodies.push(d);
    drops.push(data);
    splash(point || position, forward, size);
    return data;
  }
  // 命中时保持原来的关节姿态，倒下时逐渐松开腿、颈和耳朵。
  function relaxLimbs(object, side, large) {
    const keys = [];
    function target(bone, x, y, z) {
      const goal = new T.Quaternion().setFromEuler(new T.Euler(x, y, z));
      keys.push([bone.quaternion, bone.quaternion.clone(), goal]);
    }
    for (const bone of object.skeleton.bones) {
      const n = bone.name,
        near = n.endsWith('-1') ? side < 0 : side > 0;
      const fore = n.includes('1:') && !n.includes('-1:');
      if (n === 'head') target(bone, 0, -side * (large ? 0.151 : 0.116), large ? -0.109 : -0.32);
      if (n.startsWith('wing') || n.startsWith('wrist')) target(bone,0,0,0);
      if (n === 'tail') target(bone, side * 0.13, side * 0.38, -0.61);
      if (n.startsWith('ear')) target(bone, -side * 0.214, 0, large ? 0.49 : 0.92);
      if (n.startsWith('leg'))
        target(
          bone,
          -side * (near ? (large ? 0.078 : -0.014) : 0.34),
          0,
          (fore ? 1 : -1) * (near ? 0.26 : 0.035),
        );
      if (n.startsWith('shin')) target(bone, -side * 0.1, 0, fore ? (near ? -0.38 : -0.61) : 0.34);
      if (n.startsWith('foot')) target(bone, 0, 0, fore ? -0.3 : 0.41);
    }
    return (t) => {
      for (const [bone, initial, end] of keys) bone.slerpQuaternions(initial, end, t);
    };
  }
  function settle(d, height) {
    const { pivot, radius, data } = d;
    pivot.position.y = height + radius;
    d.onRest?.(d.object);
    d.mark = addMark(d);
    data.landed = true;
    d.world = d.floor = d.body = d.onRest = null;
  }
  function advance(d, dt) {
    const { body, floor, pivot, radius } = d;
    const p = body.position,
      span = d.half?.[0] * 0.6 || 0.055;
    d.elapsed += dt;
    while (d.elapsed >= fixed) {
      d.elapsed -= fixed;
      d.time += fixed;
      const cap = p.y + 0.065,
        height = support(p.x, p.z, cap);
      const eps = 0.06 + span * 0.5;
      const sample = (x, z) => clamp(support(x, z, height + eps), height - eps, height + eps);
      if (p.y - height < radius + 0.43) {
        d.normal
          .set(
            sample(p.x - span, p.z) - sample(p.x + span, p.z),
            2 * span,
            sample(p.x, p.z - span) - sample(p.x, p.z + span),
          )
          .normalize();
      } else d.normal.copy(up);
      floor.position.set(p.x, height, p.z);
      floor.quaternion.setFromVectors(planeNormal, d.normal);
      floor.aabbNeedsUpdate = true;
      d.world.step(fixed);
      // 飞鸟的体积小，单步下落可能大于自身半径。限制穿地并保留微弱弹跳。
      if (p.y < height + radius * 0.97) {
        p.y = height + radius * 0.97;
        if (body.velocity.y < 0) body.velocity.y *= -0.08;
      }
      if (d.world.contacts.length || p.y - height < radius * 1.13) {
        d.contact += fixed;
        body.angularDamping = 0.999;
        body.linearDamping = 0.996;
      }
      pivot.position.copy(p);
      pivot.quaternion.copy(body.quaternion);
      if (d.relax) {
        d.relax(smoothstep(d.time, 0.054, 0.414));
        // 刚体接触地面后，沿斜坡法线缓慢侧卧，避免停止时突然翻转。
        const blend = smoothstep(d.contact, 0.015, 0.24);
        if (blend > 0) {
          const f = axis.set(1, 0, 0).applyQuaternion(pivot.quaternion);
          q.setFromUnitVectors(up, d.normal);
          roll.set(d.sign * PI * 0.5, atan2(-f.z, f.x), 0, 'YXZ');
          restAngle.setFromEuler(roll).premultiply(q);
          pivot.quaternion.slerp(restAngle, blend);
          pivot.position.y += (height + radius - pivot.position.y) * blend;
        }
      }
      if (
        ((d.contact > 0.24 && body.velocity.length() < 0.21) || d.contact > 0.67) &&
        p.y - height < radius * 1.6
      ) {
        d.relax?.(1);
        d.relax = null;
        settle(d, height);
        break;
      }
    }
    pivot.position.toArray(d.data.point);
  }
  function remove(index) {
    const d = bodies[index];
    d.pivot.removeFromParent();
    d.object.removeFromParent();
    d.release?.(d.object);
    if (d.mark) d.mark.life = min(19, d.mark.life);
    bodies.splice(index, 1);
    drops.splice(index, 1);
  }
  function update(dt) {
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i];
      if (scatter(s, dt)) continue;
      s.mesh.removeFromParent();
      s.mesh.dispose();
      s.mesh.material.dispose();
      splashes.splice(i, 1);
    }
    for (let i = marks.length - 1; i >= 0; i--) {
      const m = marks[i];
      m.age += dt;
      m.life -= dt;
      m.mark.scale.setScalar(0.68 + 0.32 * smoothstep(m.age, 0, 1.2));
      m.mark.material.opacity = (0.95 - 0.24 * smoothstep(m.age, 3, 28)) * smoothstep(m.life, 0, 12);
      if (m.life > 0) continue;
      m.mark.removeFromParent();
      m.mark.material.dispose();
      m.mark.geometry.dispose();
      marks.splice(i, 1);
    }
    for (let i = bodies.length - 1; i >= 0; i--) {
      const d = bodies[i];
      if (d.data.landed) {
        if ((d.data.remaining -= dt) <= 0) remove(i);
      } else advance(d, dt);
    }
  }
  function nearestLoot(id, mount) {
    if (walker.active === false) return null;
    // The walker is flagged as flying on every mount. Only permit a dragon
    // close to the ground, and always measure from its actual position.
    if (mount) {
      if (mount.id !== 'dragon' || !mount.position || !(mount.grounded || mount.altitude <= 1.1)) return null;
    } else if (walker.flying) return null;
    const p = mount ? mount.position : walker.position;
    let found = null;
    for (const data of drops) {
      if (!data.landed || data.amount<=0 || (id != null && data.id !== id)) continue;
      const [x, y, z] = data.point;
      const distance = hypot(x - p.x, y - p.y, z - p.z);
      if (distance <= (mount ? 3.6 : reach) && abs(y - p.y) < 1.45 && (!found || distance < found.distance))
        found = { ...data, distance };
    }
    return found;
  }
  function collect(id, mount) {
    const item = nearestLoot(id, mount);
    if (!item) return { ok: false, total: meat };
    const index = drops.findIndex((d) => d.id === item.id);
    remove(index);
    meat += item.amount;
    return { ok: true, name: item.name, amount: item.amount, total: meat };
  }
  return {
    drops,
    drop,
    update,
    nearestLoot,
    collect,
    pending: (id) => drops.some((d) => d.actorId === id || d.id === id),
    get meat() {
      return meat;
    },
    get status() {
      return {
        meat,
        drops,
        splashes: splashes.length,
        stains: marks.length,
        falling: drops.filter((d) => !d.landed).length,
      };
    },
  };
}
