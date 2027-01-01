import { clamp } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { surfaceProbe } from '../../../engine/rendering/scene-queries.js';
import {makeShot} from '../rendering/training-shot.js';
import { makeRival } from '../rendering/arena-actors.js';
import { rivalDetail } from '../rendering/rival-detail.js';
import { createHitQuery } from '../rendering/arena-contact.js';
import { arenaSite, coverDepth, inCover, openPath, atField } from './arena-field.js';
import { sweepSphere } from '../../hunting/domain/bird-flight.js';
import { crowdRoutes, neighbours } from './arena-routes.js';
import { worldArenaTerrain } from './arena-world.js';
import { guardRank, guardTitles } from '../domain/heaven-guards.js';
import { HEAVEN_OPPONENTS } from '../domain/arena-layouts.js';
import { SKY_SKILLS } from '../../skills/storage/sky-skills.js';
import { skyRivalStyle } from '../../sky/application/sky-combat.js';
import { createHeavenGuards } from '../rendering/arena-heaven-guards.js';
import { arenaDeities } from './arena-deities.js';

const { sin, cos, abs, min, max, hypot, atan2, PI } = Math;
const V = vec3;
const { x: X, z: Z } = arenaSite;
const spots = [
  [0, -1.6],
  [-7, -2.4],
  [8.5, -2.8],
  [-11.1, -10.6],
  [12.7, -8.4],
  [-4.5, -14.6],
  [5, -9.8],
  [1, -18.7],
  [-14.7, 1.1],
  [13.6, 3.4],
  [-2.3, -7.1],
  [15.6, -17.4],
  [-16, -16.1],
  [9.5, -18.6],
  [4.3, -4.7],
  [-8.4, -18.2],
];
const roles = [
  '青石',
  '飞松',
  '竹影',
  '山鹰',
  '碎星',
  '枫叶',
  '猎风',
  '水杉',
  '赤狐',
  '云雀',
  '惊雷',
  '岩虎',
  '远峰',
  '鸿雁',
  '听雨',
  '鸣蝉',
];
const heavenlyRoster = new Map(SKY_SKILLS.map((skill,i)=>[2+Math.floor(i*HEAVEN_OPPONENTS/SKY_SKILLS.length),skill]));
const damage = { sniper: 110, bow: 80, knife: 108, rifle: 48 };
const vector = V(),
  eye = V(),
  aim = V(),
  chest = V(),
  before = V(),
  temp = V();
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
const pos = (x, z) => V(x, 0, z);
const clip = (a, b, step) => a + clamp(atan2(sin(b - a), cos(b - a)), -step, step);

function chestY(person) {
  return person.stance === 'prone' ? 0.29 : person.stance === 'crouch' ? 0.78 : 1.14;
}
// Plan routes on the same collision field as the visitor. Corner nodes are
// linked once. Each opponent checks its moving destination when changing tack.
function paths() {
  const nodes = [];
  for (let x = -17.6; x < 18; x += 2.2)
    for (let z = -19.3; z < 20; z += 2.45) {
      const p = pos(X + x, Z + z);
      if (!inCover(p.x, p.z, 0.56)) nodes.push(p);
    }
  for (const a of nodes) a.links = nodes.filter((b) => b !== a && dist(a, b) < 3.54 && openPath(a, b, 0.4));
  return (a, b) => {
    if (openPath(a, b)) return b;
    let start,
      end,
      l1 = Infinity,
      l2 = Infinity;
    for (const p of nodes) {
      const d1 = dist(a, p),
        d2 = dist(b, p);
      if (d1 < l1 && openPath(a, p, 0.32)) {
        start = p;
        l1 = d1;
      }
      if (d2 < l2 && openPath(b, p, 0.32)) {
        end = p;
        l2 = d2;
      }
    }
    if (!start || !end) return a;
    const queue = [end],
      visited = new Map([[end, null]]);
    for (let i = 0; i < queue.length && !visited.has(start); i++)
      for (const k of queue[i].links)
        if (!visited.has(k)) {
          queue.push(k);
          visited.set(k, queue[i]);
        }
    if (!visited.has(start)) return start;
    let next = start;
    while (visited.get(next) && openPath(a, visited.get(next), 0.36)) next = visited.get(next);
    return next;
  };
}
export function opponents({ scene, terrain, walker, camera, onDamage, onHit, onFire, onCast }) {
  const roster = [],
    pool = [],
    shots = [];
  const spawn = (x, z) => V(X + x, terrain.ground(X + x, Z + z), Z + z);
  let people = [],
    clock = 0,
    attempt = 0,
    nextFiring = 0,
    path,
    enemyCount = 0;
  let seed = 4273;
  const networks=new Map(),nearby=neighbours();
  const worldTerrain = worldArenaTerrain(terrain);
  let network=null, world=false, heaven=false, guards, rivals, gods=[];
  const deities=arenaDeities({scene,camera,terrain,onDamage,onCast});
  function clearance(from, direction, distance) {
    return world ? worldTerrain.clearance(from, direction, distance) : coverDepth(from, direction, distance);
  }
  function sight(a, b) {
    const axis = vector.subVectors(b, a), d = axis.length();
    return d < 0.01 || clearance(a, axis.multiplyScalar(1 / d), d) >= d - 0.01;
  }
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function reinforcementSpots() {
    // A survivor may be standing on one of the original spawn points.
    // Sample walkable positions with clearance for both sides.
    const choices = [];
    for (let u = -16; u <= 16; u += 4)
      for (let v = -18; v <= 18; v += 4) {
        const x = X + u, z = Z + v;
        if (inCover(x, z, 0.68) || hypot(x - walker.position.x, z - walker.position.z) < 12) continue;
        choices.push([u, v]);
      }
    for (let j = choices.length - 1; j > 0; j--) {
      const k = Math.floor(rand() * (j + 1));
      [choices[j], choices[k]] = [choices[k], choices[j]];
    }
    return choices;
  }
  function create(n, wave = 1) {
    clear();
    const map=arenaSite.plan.id;
    world=arenaSite.whole;
    heaven=arenaSite.heaven;
    if(heaven)guards??=createHeavenGuards(scene,HEAVEN_OPPONENTS);
    else rivals ??= rivalDetail();
    if(arenaSite.custom&&!networks.has(map))networks.set(map,crowdRoutes());
    network=networks.get(map);
    if (!world&&!network&&!path) path = paths();
    seed = 4273 + (wave - 1) * 859;
    const origins = world ? worldTerrain.origins(n,wave,walker.position,rand) :
      network?network.origins(n,wave,walker.position,rand):wave===1?spots:reinforcementSpots();
    clock = 0;
    if (wave === 1) attempt = 0;
    nextFiring = 0.7;
    for (let i = 0; i < n; i++) {
      const model = world||heaven ? null : showModel(i);
      const p = world ? origins[i] : spawn(...origins[i]);
      const deity=heaven?heavenlyRoster.get(i):null;
      const type=deity?'deity':heaven&&i%2?'bow':'rifle';
      const rank=heaven?guardRank(type,i):0;
      const style=deity?skyRivalStyle(deity.id):null;
      const a = {
        id: 'red-' + i,
        name: deity?deity.master:heaven?guardTitles[rank]+' · '+(i+1):
          i<roles.length?roles[i]:roles[i%roles.length]+'·'+(1+Math.floor(i/roles.length)),
        index: i,
        model,
        type, deity, style, rank,
        p,
        prev: p.clone(),
        gun: V(),
        destination: p.clone(),
        waypoint: p.clone(),
        hp: style?.hp ?? 100,
        maxHp: style?.hp ?? 100,
        yaw: atan2(walker.position.x - p.x, walker.position.z - p.z),
        pitch: 0,
        fire: 9,
        hit: 9,
        down: 0,
        speed: 0,
        low: 0,
        nextAim: Infinity,
        tracking: 0,
        ready: 0,
        fireAt: 0.71 + (i % 5) * 0.29 + rand() * 0.84,
        decide: i === 0 ? 3.38 : 0.55 + rand() * 1.55,
        replan: network?(i%17)*.018:0,
        poseTime:0,
        stationary: 0,
        retreat: false,
        visible: !world&&!heaven,
        ...((world||heaven) ? { moveTime: -(i % 18) * .01, showLabel: false } : {}),
      };
      people.push(a);
      if(deity){a.casts=a.actions=0;gods.push(a)}
      if (model) pose(a, 0);
    }
    enemyCount = n;
  }
  function showModel(index) {
    const model = roster[index] ??= makeRival({ scene, index });
    if (model.root.parent === null) scene.add(model.root);
    model.root.visible = true;
    return model;
  }
  function hideModel(a) {
    if (!a.model) return;
    a.model.root.visible = false;
    if (world) {
      a.model.root.removeFromParent();
      a.model = null;
    }
  }
  function clear() {
    for (const a of people) hideModel(a);
    for (const b of shots) b.root.visible = false;
    people = [];
    shots.length = 0;
    guards?.hide();
    rivals?.clear();
    if(gods.length)deities.clear();
    gods=[];
    enemyCount = 0;
  }
  function pose(a, dt) {
    a.model.pose(dt, {
      camera,
      position: a.p,
      yaw: a.yaw,
      pitch: a.pitch,
      speed: a.speed,
      fire: a.fire,
      hit: a.hit,
      defeat: a.down,
      crouch: a.low,
    });
  }
  function decide(a) {
    const p = walker.position,
      to = dist(a.p, p),
      way = a.destination;
    const flank = a.index % 4 === 1 || a.index % 4 === 3;
    const wanted=a.style?a.style.range*.73:a.type==='bow'?18:flank?9.5:15;
    const closer = to > wanted || !a.visible;
    let best = -Infinity;
    const w=arenaSite.wide-1.2,d=arenaSite.deep-1.3;
    for (let i = 0; i < (world||network?10:16); i++) {
      const theta = atan2(p.x - a.p.x, p.z - a.p.z) + (rand() - 0.5) * (closer ? 2.91 : 5.62);
      const move = 1.62 + rand() * ((world||heaven)&&to>(heaven?65:70) ? 12 : flank ? 6.4 : 4.2);
      const x = a.p.x + move * sin(theta), z = a.p.z + move * cos(theta);
      const dest = world ? temp.set(x,0,z) : temp.set(clamp(x,X-w,X+w),0,clamp(z,Z-d,Z+d));
      if (inCover(dest.x, dest.z, 0.63)) continue;
      if (world && !worldTerrain.openPath(a.p,dest)) continue;
      dest.y = terrain.ground(dest.x, dest.z) + 1.32;
      const gap = dist(dest, p);
      if (gap < 2.15) continue;
      const optimal=heaven?wanted:11;
      let score = (closer ? to - gap : -abs(gap - optimal) * 0.47) +
        ((!(world||heaven)||gap<65)&&sight(dest, aim) ? 3.41 : 0) + rand();
      if (!world && !openPath(a.p, dest, 0.37)) score -= 1.55;
      if(world||network){
        if(nearby.occupied(a,dest.x,dest.z,true))score-=10;
      }else for (const other of people)
        if (other !== a && other.hp > 0 && min(dist(dest, other.p), dist(dest, other.destination)) < 2.28)
          score -= 10;
      if (score > best) {
        best = score;
        way.copy(dest);
      }
    }
    a.replan = 0;
    a.decide = clock + ((world||heaven)&&to>(heaven?65:70) ? 1.7 + rand() * 1.2 : 2.68 + rand() * 2.83);
    a.retreat = a.visible && (a.hit < 1.9 || rand() < 0.22);
    a.stationary = clock + (a.retreat ? 0.78 + rand() * 0.58 : rand() * 0.39);
  }
  function move(a, dt) {
    const p = a.p,
      target = walker.position;
    a.prev.copy(p);
    chest.copy(p);
    chest.y += 1.42 - 0.45 * a.low;
    const range = p.distanceToSquared(aim);
    a.visible = (!(world||heaven) || range < 65 ** 2) && sight(chest, aim);
    // An opponent who lost sight behind a screen has to pick up motion
    // again after the player peeks out. A hit can interrupt that process.
    a.tracking = a.visible ? a.tracking + dt : 0;
    a.ready = !a.deity && a.tracking > 0.36 + 0.057 * (a.index % 5) && a.hit > 0.28 && a.fireAt <= clock &&
      (!network&&!world || range < (a.type==='bow'?46:56)**2);
    if (clock >= a.decide) decide(a);
    if (a.replan <= clock) {
      a.waypoint.copy(world?a.destination:network?network.route(a,target):path(p, a.destination));
      a.replan = clock + 0.48;
    }
    const remain = dist(a.waypoint, p),
      ux = (a.waypoint.x - p.x) / max(0.001, remain),
      uz = (a.waypoint.z - p.z) / max(0.001, remain);
    const run = remain > 0.19 && a.stationary <= clock;
    const crouched = !run && a.retreat;
    a.low += clamp(Number(crouched) - a.low, -dt * 3.6, dt * 3.6);
    const step = run ? min(((world||heaven)&&range>70**2 ? 4.8 : remainingSpeed(a)) * dt, remain) : 0;
    const x = p.x + ux * step,
      z = p.z + uz * step;
    let permitted = run && !inCover(x, z, 0.31) && hypot(target.x - x, target.z - z) > 1.31;
    if(world||network){
      if(permitted&&nearby.occupied(a,x,z))permitted=false;
    }else for (const b of people)
      if (
        b !== a &&
        b.hp > 0 &&
        hypot(x - b.p.x, z - b.p.z) < 0.85 &&
        dist(p, b.p) > hypot(x - b.p.x, z - b.p.z)
      )
        permitted = false;
    const y = permitted ? world ? worldTerrain.step(p,x,z) : terrain.ground(x,z) : NaN;
    if (Number.isFinite(y)) p.set(x,y,z);
    else if (run) a.decide = min(a.decide, clock + 0.25);
    a.speed += (dist(a.prev, p) / max(dt, 0.001) - a.speed) * (1 - Math.exp(-dt * 12));
    const dx = target.x - p.x,
      dz = target.z - p.z;
    a.yaw = clip(a.yaw, atan2(dx, dz), dt * 4.93);
    a.pitch = atan2(p.y + 1.28 - 0.46 * a.low - aim.y, hypot(dx, dz));
  }
  function remainingSpeed(a) {
    if (a.style) return a.style.speed;
    return 0.95 + 0.21 * (a.index % 4) + (a.visible ? 0 : network?1.93:0.72);
  }
  function shoot(a) {
    const bow=a.type==='bow';
    const start=a.model?a.model.muzzle(a.gun):a.gun.set(
      a.p.x+sin(a.yaw)*(bow?.63:.91),a.p.y+1.22-.23*a.low-sin(a.pitch)*.62,
      a.p.z+cos(a.yaw)*(bow?.63:.91),
    );
    chest.copy(a.p);
    chest.y += 1.31 - 0.45 * a.low;
    if (!sight(chest, start) || !sight(start, aim)) return false;
    const d = aim.distanceTo(start);
    if (d < 0.83) return false;
    const facing = (sin(a.yaw) * (aim.x - a.p.x) + cos(a.yaw) * (aim.z - a.p.z)) / max(0.001, dist(a.p, aim));
    if (facing < 0.9) return false;
    let shot=pool.find(p=>p.kind===a.type&&!p.root.visible);
    if(!shot){shot=makeShot(scene,a.type);pool.push(shot)}
    shot.root.position.copy(start);
    const spread = (attempt % 3 === 0 ? 0.008 : 0.028) * d + 0.046;
    shot.dir.copy(aim);
    // Some rivals follow a steady run. A late change of direction defeats
    // that estimate. Once launched the tracer never tracks its target.
    const follow = min(0.38, d / (bow?32:27.4)) * (0.22 + (a.index % 4) * 0.126);
    shot.dir.x += walker.velocity.x * follow;
    shot.dir.z += walker.velocity.z * follow;
    shot.dir.x += (2 * rand() - 1) * spread;
    shot.dir.z += (2 * rand() - 1) * spread;
    shot.dir.y += (2 * rand() - 1) * spread * 0.75;
    if(bow)shot.dir.y+=2.4*(d/32)**2;
    shot.root.lookAt(shot.dir);
    shot.dir.sub(start).normalize();
    if(bow)shot.velocity.copy(shot.dir).multiplyScalar(32);
    shot.root.visible = true;
    shot.age = 0;
    shot.shooter = a;
    a.fire = 0;
    if(heaven)a.fired=(a.fired||0)+1;
    a.fireAt = clock + (bow?2.8:1.9) + rand() * 2.25;
    // Scale pressure without a negative delay when 99 rivals see a rider.
    nextFiring = clock + 0.58 + rand() * 0.34 + 0.019 * (16 - min(26,people.length));
    shots.push(shot);
    attempt++;
    onFire(a);
    return true;
  }
  const lastCentre = V(),
    flight = V(),
    gap = V(),
    arrowEnd = V();
  function bolt(b, dt, mounted) {
    const p = b.root.position;
    let step=dt*27.4;
    if(b.kind==='bow'){
      b.dir.copy(b.velocity).y-=2.4*dt;
      step=b.dir.length()*dt;
      b.dir.normalize();
      b.velocity.y-=4.8*dt;
      b.root.lookAt(arrowEnd.copy(p).add(b.dir));
    }
    b.prev.copy(p);
    b.age += dt;
    const travel = clearance(p, b.dir, step);
    // Sweep player and projectile together. Only test the unobstructed
    // fraction of the frame. A low render rate must not give immunity.
    const from = b.age === dt ? aim : lastCentre;
    gap.subVectors(from, p);
    flight.copy(b.dir).multiplyScalar(step).add(from).sub(aim);
    const t = clamp(gap.dot(flight) / max(0.000001, flight.lengthSq()), 0, travel / max(0.000001, step));
    gap.addScaledVector(flight, -t);
    const r = mounted ? 0.48 : walker.stance === 'prone' ? 0.214 : 0.295;
    if (hypot(gap.x, gap.z) < r && abs(gap.y) < (mounted ? .83 : chestY(walker) * 0.6 + 0.105)) {
      onDamage((b.kind==='bow'?8:5) + (b.shooter.index % 3), b.shooter);
      return true;
    }
    p.addScaledVector(b.dir, travel);
    return travel < step - 0.001 || p.y < terrain.ground(p.x, p.z) || b.age > 2.28;
  }
  function update(dt, fight, rider) {
    if (fight) clock += dt;
    if (rider) aim.copy(rider);
    else {
      aim.copy(walker.position);
      aim.y += chestY(walker);
    }
    let candidate = null,
      best = Infinity;
    if(fight&&(world||network)){
      network?.flood(walker.position);
      nearby.rebuild(people);
    }
    for (const a of people) {
      a.fire += dt;
      a.hit += dt;
      if (a.hp <= 0) {
        a.down = min(1, a.down + dt / 0.86);
        a.speed = 0;
      } else if (fight) {
        if ((world||heaven) && a.p.distanceToSquared(aim) > (heaven?58:80) ** 2) {
          a.moveTime += dt;
          if (a.moveTime >= .18) {
            move(a, a.moveTime);
            a.moveTime = 0;
          } else a.prev.copy(a.p);
        } else {
          move(a, world||heaven ? dt + max(0,a.moveTime) : dt);
          if (world||heaven) a.moveTime = 0;
        }
        if (a.ready && clock >= nextFiring && a.fireAt < best) {
          candidate = a;
          best = a.fireAt;
        }
      } else a.prev.copy(a.p);
      if (world) {
        const limit = a.model ? 165 : 150;
        if (a.p.distanceToSquared(camera.position) < limit ** 2 && (a.hp || a.hit <= 3.2))
          a.model ??= showModel(a.index);
        else hideModel(a);
      }
      if (a.model && (a.down < 1 || a.model.root.visible)) pose(a, dt);
      if (a.down === 1 && a.hit > 3.2) hideModel(a);
    }
    if(heaven){
      deities.update(gods,dt,clock,fight,walker.position,rider,sight);
      guards.update(people,camera,clock);
    } else rivals?.update(people, camera, clock);
    if (!fight) {
      lastCentre.copy(aim);
      for (const b of shots) b.root.visible = false;
      shots.length = 0;
      return;
    }
    if (candidate && (candidate.model||heaven) && !shoot(candidate)) candidate.fireAt = clock + 0.28;
    for (let i = shots.length - 1; i >= 0; i--)
      if (bolt(shots[i], dt, !!rider)) {
        shots[i].root.visible = false;
        shots.splice(i, 1);
      }
    lastCentre.copy(aim);
  }
  const exact = surfaceProbe(),
    queryDir = V(),
    endpoint = V(),
    initialPoint = V(),
    relative = V(),
    queryHits = createHitQuery(exact);
  // The chest of a posed opponent can be behind its forward arm or rifle.
  // Resolve those surfaces with the animated meshes in the frame of the model.
  function gearContact(a, origin, direction, distance, start, end) {
    relative.subVectors(a.p, a.prev);
    initialPoint.copy(origin).addScaledVector(relative, 1 - start);
    endpoint
      .copy(origin)
      .addScaledVector(direction, distance)
      .addScaledVector(relative, 1 - end);
    queryDir.subVectors(endpoint, initialPoint);
    const length = queryDir.length();
    if (length < 0.00001) return Infinity;
    exact.set(initialPoint, queryDir.multiplyScalar(1 / length));
    exact.far = length + 0.006;
    chest.copy(a.p);
    chest.y += 0.93;
    if (
      exact.ray.distanceSqToPoint(chest) > 2.22 ||
      initialPoint.distanceToSquared(chest) > (length + 1.53) ** 2
    )
      return Infinity;
    const hits = queryHits(a.model.root);
    let first = Infinity;
    for (const hit of hits) first = min(first, (hit.distance * distance) / length);
    return first;
  }
  function trace({ kind, origin, direction, distance, previous = 0, progress = 1, reach = 1.93 }) {
    let closest = Infinity,
      chosen;
    const cover = clearance(origin, direction, distance);
    for (const a of people) {
      if (!a.hp || (!world&&!heaven&&!a.model.root.visible)) continue;
      if ((world||heaven) && a.p.distanceToSquared(origin) > (distance + 3) ** 2) continue;
      const surface = a.model ? gearContact(a, origin, direction, distance, previous, progress) : Infinity;
      if (surface < closest && surface <= cover + 0.002) {
        closest = surface;
        chosen = a;
      }
      for (const [h, r] of [
        [1.59, 0.171],
        [1.3, 0.234],
        [0.97, 0.249],
        [0.67, 0.214],
        [0.39, 0.199],
        [0.145, 0.158],
      ]) {
        const y = h * (1 - 0.29 * a.low);
        before.copy(a.prev);
        before.y += y;
        chest.copy(a.p);
        chest.y += y;
        const t = sweepSphere(origin, direction, distance, before, chest, previous, progress, r);
        if (t < closest && t <= cover + 0.002) {
          closest = t;
          chosen = a;
        }
      }
    }
    if (cover < distance - 0.001 && !chosen)
      return { id: 'screen', distance: cover, point: origin.clone().addScaledVector(direction, cover) };
    if (!chosen) return null;
    const point = origin.clone().addScaledVector(direction, closest);
    if (kind === 'knife' && dist(point, walker.position) > reach) return null;
    return { id: chosen.id, name: chosen.name, distance: closest, point };
  }
  function hurt(a, amount, cause) {
    if (!a || a.hp <= 0) return { hit: false };
    a.tracking = 0;
    a.hit = 0;
    a.hp = max(0, a.hp - amount);
    a.decide = min(a.decide, clock + 0.35);
    if (!a.hp) enemyCount--;
    onHit(a, amount, cause);
    return { duel: true, id: a.id, name: a.name, hit: true, damage: amount, hp: a.hp };
  }
  function hit({ kind, id }) {
    return hurt(
      people.find((a) => a.id === id),
      damage[kind] || 0,
    );
  }
  function exposed(a) {
    eye.copy(walker.position);
    eye.y += chestY(walker);
    chest.copy(a.p);
    chest.y += 1.3 - 0.36 * a.low;
    return sight(eye, chest);
  }
  return {
    create,
    clear,
    update,
    trace,
    hit,
    hurt,
    exposed,
    clearance,
    get people() {
      return people;
    },
    get rivals() { return rivals?.status; },
    get guards(){return heaven?guards?.status:undefined},
    get remaining() {
      return enemyCount;
    },
    get shots() {
      return shots;
    },
    get attempts() {
      return attempt;
    },
    get navigation(){
      return network?{reachable:network.connected,walkable:network.nodes}:null;
    },
  };
}
