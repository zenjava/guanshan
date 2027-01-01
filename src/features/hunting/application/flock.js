import {life,advanceLife,perish} from '../../../world/ecology/domain/life.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import {glade,sweepSphere} from '../domain/bird-flight.js';
import {fallenSwallow} from '../rendering/fallen-swallow.js';

const V=(x,y,z)=>vec3(x,y,z);
const {min,max}=Math;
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
    targets.push({ ...a, id, bird, points, body, speed: V(), health:life(1600+targets.length*97), deadUntil: 0, valid: false });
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
      if(!a.deadUntil&&!preview){
        advanceLife(a.health,dt,.013,0);
        if(a.health.dead){
          if(a.valid&&a.root.visible&&wildlife){
            const {object,onRest}=fallenSwallow(a);
            wildlife.recordBird({id:a.id,name:'家燕',point:a.body.clone(),velocity:a.speed.clone(),object,amount:0,onRest});
          }
          a.deadUntil=clock+28;a.valid=false;
        }
      }
      if (a.deadUntil && !preview) {
        if (clock < a.deadUntil || wildlife?.pending(a.id)) {
          a.root.visible = false;
          continue;
        }
        a.deadUntil = 0;a.health=life(a.health.span);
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
    const {object,onRest}=fallenSwallow(a);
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
      onRest,
    });
    if (result.hit) {
      perish(a.health,"捕猎");a.deadUntil = clock + 28;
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
