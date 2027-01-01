import {decompose} from '../../../world/ecology/domain/life.js';
import { clamp, smoothstep } from '../../../engine/core/scalars.js';
import { vec3, unitRotation, angles } from '../../../engine/spatial/coordinates.js';
import {createHarvestEffects,relaxLimbs} from '../rendering/harvest-effects.js';
// 野兽和飞鸟共用同一套重力、地面接触、痕迹和拾取规则。
// 用独立的短时刚体世界，避免从数百米外的猎场唤醒村中的树叶和道具。
import * as C from 'cannon-es';

const { cos, sin, hypot, min, max, PI, abs, atan2 } = Math;
const V = vec3;
const fixed = 1 / 120,
  ttl = 150,
  reach = 2.3;
const up = V(0, 1, 0),
  planeNormal = new C.Vec3(0, 0, 1);
export function createHarvest({ scene, terrain, walker }) {
  const drops = [],
    bodies = [],
    axis = V(),
    q = unitRotation();
  const restAngle = unitRotation(),
    roll = angles();
  let serial = 0,
    meat = 0;
  const support = (x, z, ceiling) => {
    const raw = terrain.ground(x, z);
    const deck = walker.supportAt?.(x, z);
    const roof = terrain.roofAt?.(x, z)?.y;
    return max(raw, deck <= ceiling ? deck : -Infinity, roof <= ceiling ? roof : -Infinity);
  };
  const fx=createHarvestEffects(scene,support,ttl);
  const {addMark,splash,makePivot}=fx;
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
    const pivot = makePivot(object, center, name);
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
      decay:{decay:0},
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
    fx.update(dt);
    for (let i = bodies.length - 1; i >= 0; i--) {
      const d = bodies[i];
      if (d.data.landed) {
        const duration=d.data.amount>0?ttl:11;
        const fraction=decompose(d.decay,dt,duration);
        d.data.remaining=(1-fraction)*duration;
        if(fraction>=1)remove(i);
        else if(fraction>.9)d.pivot.scale.setScalar((1-fraction)*10);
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
        splashes: fx.splashes,
        stains: fx.stains,
        falling: drops.filter((d) => !d.landed).length,
      };
    },
  };
}
