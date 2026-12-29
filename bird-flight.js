// Swallows share the same anatomical model as the ones on the cable.
// This extra flight path is part of the fictional clearing, not a field record.
import * as T from 'three';
const V = (x, y, z) => new T.Vector3(x, y, z);
const { min, max, sin, cos } = Math;
import {meadow as glade} from './wildlife-range.js';
export {glade};
export function meadowRoute(i, ground, site) {
  const shapes = [
    [
      [-0.12, 2.9, 7],
      [-0.06, 3.39, 3.8],
      [0, 4.07, -0.5],
      [0.2, 5.1, -6],
      [4.6, 6.3, -9],
      [12, 4.7, -4],
      [12, 4.1, 3],
      [8, 4.86, 11],
      [2.9, 4.1, 13.2],
    ],
    [
      [-12, 6.5, 6],
      [-10, 4, 3],
      [-4, 2.5, -2],
      [3, 2.9, -4],
      [8, 4.2, -7],
      [6, 6.5, -11],
      [-1, 7, -13],
      [-10, 9, -9],
    ],
    [
      [-7, 4.5, 6],
      [0.6, 6, 2],
      [10, 7.6, 1],
      [13, 5.1, 6],
      [9, 3.7, 11],
      [-3, 5, 10],
      [-12, 6, 4],
      [-14, 6.7, -6],
      [-7, 6, -9],
      [-2, 5, -4],
    ],
    [
      [-5, 9, 4],
      [-1, 8, 0],
      [4, 5.8, 2],
      [8, 4, 5],
      [6, 3.1, 11],
      [-0.5, 2.8, 13],
      [-8, 3.1, 10],
      [-12, 6.1, 2],
      [-9, 8.7, -5],
    ],
  ];
  const { x, z } = glade;
  const base = ground(x, z);
  const route = shapes[i].map(([u, h, v]) => V(x + u, max(base + h, ground(x + u, z + v) + 2.5), z + v));
  if (site) {
    // 起飞与着陆共享同一足底位置，末端切线和鸟在枝上所朝方向一致。
    const F = V(cos(site.yaw), 0, -sin(site.yaw)),
      side = V(sin(site.yaw), 0, cos(site.yaw));
    const at = (forward, height, bend = 0) => {
      const pt = site.position.clone().addScaledVector(F, forward).addScaledVector(side, bend);
      pt.y += height;
      return pt;
    };
    route.unshift(at(0, 0), at(0.097, 0.173), at(0.57, 0.67), at(1.55, 1.47, 0.28), at(2.47, 2.07, 0.81));
    route.push(at(-2.42, 1.97, -0.63), at(-1.41, 1.06, -0.19), at(-0.47, 0.278), at(-0.083, 0.047), at(0, 0));
  }
  const curve = new T.CatmullRomCurve3(route, !site);
  curve.arcLengthDivisions = 680;
  return { curve, site, slot: i, start: [0.24, 0.33, 0.52, 0.76][i], speed: [5.8, 7.2, 8.2, 6.5][i] };
}

// Swept tests in relative coordinates. Endpoints span *part* of one displayed
// frame, so a fast crossing bird cannot tunnel through a short shot segment.
const start = V(),
  span = V(),
  motion = V();
export function sweepSphere(origin, direction, distance, before, after, previous, progress, r) {
  motion.subVectors(after, before);
  start.subVectors(origin, before).addScaledVector(motion, -previous);
  span
    .copy(direction)
    .multiplyScalar(distance)
    .addScaledVector(motion, previous - progress);
  const c = start.lengthSq() - r * r;
  if (c <= 0) return 0;
  const b = span.dot(start),
    a = span.lengthSq();
  if (b >= 0 || a < 1e-14) return Infinity;
  const disc = b * b - a * c;
  if (disc < 0) return Infinity;
  const t = c / (-b + Math.sqrt(disc));
  return t <= 1 ? distance * t : Infinity;
}

export function flockGame(swallows, create, makeHabitat) {
  let habitat, ground;
  let wildlife,
    last = 0,
    clock = 0,
    watching = false,
    spawned = false;
  const targets = [],
    home = V(glade.x, 0, glade.z);
  const add = (bird, id) => {
    const a = bird.actor,
      body = V();
    const points = [
      [a.body, V(0.006, 0, 0), 0.044],
      [a.body, V(-0.033, 0, 0), 0.029],
      [a.body, V(0.043, 0.01, 0), 0.026],
      ...a.wings.flatMap((w) => [
        [w.joint, V(-0.012, 0, w.s * 0.043), 0.034],
        [w.joint, V(-0.036, 0, w.s * 0.091), 0.029],
        [w.joint, V(-0.061, 0, w.s * 0.121), 0.02],
      ]),
    ].map(([node, local, radius]) => ({ node, local, radius, prev: V(), pos: V() }));
    targets.push({ ...a, id, bird, points, body, speed: V(), deadUntil: 0, valid: false });
  };
  swallows.forEach((s, i) => add(s, 'porch-' + (i + 1)));
  function build() {
    if (spawned) return;
    spawned = true;
    habitat = makeHabitat?.(ground);
    for (let i = 0; i < 4; i++) add(create(i, habitat?.sites[i], ground), 'glade-' + (i + 1));
  }
  function updatePose(a, dt) {
    a.root.updateMatrixWorld(true);
    for (const p of a.points) {
      p.prev.copy(p.pos);
      p.pos.copy(p.local).applyMatrix4(p.node.matrixWorld);
      if (!a.valid || dt === 0 || p.pos.distanceToSquared(p.prev) > 9) p.prev.copy(p.pos);
    }
    const chest = a.points[0];
    a.body.copy(chest.pos);
    if (dt > 0)
      a.speed
        .subVectors(chest.pos, chest.prev)
        .multiplyScalar(1 / dt)
        .clampLength(0, 14);
    else a.speed.setScalar(0);
    a.valid = true;
  }
  function step(time, camera, air) {
    const dt = max(0, min(0.25, time - last));
    last = time;
    clock += dt;
    const far = camera ? Math.hypot(camera.position.x - home.x, camera.position.z - home.z) : 0;
    if (camera && far < 107) build();
    if (habitat) habitat.group.visible = far < 116;
    let inAir = 0,
      ready = null,
      live = 0;
    for (const a of targets) {
      const preview = watching && a.bird === swallows[0];
      if (a.deadUntil && !preview) {
        if (clock < a.deadUntil || wildlife?.pending(a.id)) {
          a.root.visible = false;
          continue;
        }
        a.deadUntil = 0;
        a.reset(time);
        a.valid = false;
      }
      if (a.circuit && far > 116) {
        a.valid = false;
        a.root.visible = false;
        continue;
      }
      a.bird(time, camera, air);
      if (!a.root.visible) {
        a.valid = false;
        continue;
      }
      updatePose(a, dt);
      if (a.circuit) {
        a.restElapsed = a.bird.actor.airborne ? 0 : (a.restElapsed || 0) + dt;
        live++;
        if (a.bird.actor.airborne) inAir++;
        else if (a.bird.actor.mayLaunch && (!ready || a.restElapsed > ready.restElapsed)) ready = a;
      }
    }
    if (live > 1 && !inAir && ready) ready.bird.actor.launch();
  }
  function prepare() {
    build();
    const rows = targets.filter((a) => a.circuit && !a.deadUntil);
    if (habitat) habitat.group.visible = true;
    for (const [i, a] of rows.entries()) {
      const rest = i === 0 ? 17.6 : i === 1 && rows.length > 2 ? 14.8 : 0;
      a.restElapsed = 0;
      a.reset(last, rest);
      updatePose(a, 0);
    }
    return rows[0]?.body.clone();
  }
  function trace({ kind, origin, direction, distance, previous = 0, progress = 1 }) {
    if (kind === 'knife' || !(distance > 0) || !Number.isFinite(distance)) return null;
    let best = Infinity,
      actor = null;
    for (const a of targets) {
      if (!a.valid || a.deadUntil || !a.root.visible || watching) continue;
      const p = a.points[0];
      if (sweepSphere(origin, direction, distance, p.prev, p.pos, previous, progress, 0.239) === Infinity)
        continue;
      const opening = a.wings[0].wing.morphTargetInfluences;
      const spread = opening[0] + opening[1];
      for (const [i, q] of a.points.entries()) {
        if (i >= 3 && (spread < 0.28 || !a.bird.actor.airborne)) continue;
        const r = q.radius + (a.bird.actor.airborne ? 0.013 : 0.002);
        const d = sweepSphere(origin, direction, distance, q.prev, q.pos, previous, progress, r);
        if (d < best) {
          best = d;
          actor = a;
        }
      }
    }
    if (!actor) return null;
    return {
      id: actor.id,
      name: '家燕',
      point: origin.clone().addScaledVector(direction, best),
      distance: best,
      protected: false,
    };
  }
  function hit({ id, point, direction }) {
    const a = targets.find((x) => x.id === id);
    if (!a || !wildlife || a.deadUntil || !a.valid) return { hit: false, id };
    const object = new T.Group(),
      shell = a.root.clone(true);
    // Centre the group on the torso rather than the feet. Keep the live
    // bird's material/shader and mesh data, with independent joint angles.
    object.name = '家燕 · 落体';
    object.position.copy(a.body);
    shell.position.sub(a.body);
    object.add(shell);
    const joints = [],
      feathers = [];
    object.traverse((m) => {
      if (m.name === '左翼' || m.name === '右翼') joints.push(m);
      if (m.morphTargetInfluences) feathers.push(m);
    });
    const result = wildlife.recordBird({
      id,
      name: '家燕',
      point,
      direction,
      velocity: a.speed.clone(),
      object,
      mass: 0.018,
      radius: 0.025,
      amount: 1,
      onRest() {
        for (const j of joints) j.rotation.set(0, 0, 0);
        for (const f of feathers) f.morphTargetInfluences.fill(0);
      },
    });
    if (result.hit) {
      a.deadUntil = clock + 28;
      a.root.visible = false;
      a.valid = false;
    }
    return result;
  }
  function alarm({ kind, origin }) {
    if (kind === 'bow' || kind === 'knife') return;
    for (const a of targets)
      if (!a.deadUntil && a.valid && a.body.distanceToSquared(origin) < 35 * 35) a.flush();
  }
  return {
    step,
    prepare,
    // The chest vector is updated in place. A locked energy orb can follow
    // the visible bird between launch and impact without a snapshot per tick.
    forEachPrey(visit) {
      if (watching) return;
      for (const a of targets) {
        if (!a.valid || a.deadUntil || !a.root.visible) continue;
        visit(a.id, '家燕', a.body, true, a.bird.actor.airborne);
      }
    },
    trace,
    hit,
    alarm,
    connect(game, exactGround) {
      wildlife = game;
      if (typeof exactGround === 'function') ground = exactGround;
    },
    watchSwallow(on) {
      watching = !!on;
      swallows[0].watch(on);
    },
    swallowTarget: swallows[0].target,
    inspect() {
      return targets.map((a) => {
        const alive = !a.deadUntil,
          actor = a.bird.actor;
        return {
          id: a.id,
          name: '家燕',
          flying: alive && actor.airborne,
          perched: alive && !actor.airborne,
          support: alive && !actor.airborne ? a.circuit?.site?.support || 'wire' : null,
          feet: a.root.position.toArray(),
          position: a.body.toArray(),
          velocity: a.speed.toArray(),
          visible: a.root.visible,
          alive,
        };
      });
    },
  };
}
