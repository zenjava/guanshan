import { stormDistanceSquared } from '../../characters/domain/storm-domain.js';
import { buildingDamage } from '../../../world/village/application/building-damage.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { sceneLayer } from '../../../engine/rendering/scene-queries.js';
import { inRange, openGlade, waterDistance } from '../../hunting/domain/wildlife-range.js';
import { courtLayout, worldToCourt } from '../../basketball/domain/court-layout.js';
import { formZoneContains } from '../../equipment/domain/form-skills.js';
import { makePersonTrace, makeVillagePerson } from '../rendering/village-person.js';
import { villageDetail } from '../rendering/village-detail.js';
import { advancePatrol, createPatrol } from '../domain/patrol.js';

const kinds = { masked: '蒙面黑衣人', civilian: '普通人', dummy: '训练木偶' };
const disappearAfter = 30;
const refreshInterval = 0.75;
const keepWithin = 125;
const scenePeople = new WeakMap();

export function nearestMaskedTarget(scene, from, excluded, range = Infinity) {
  let nearest,
    distance = range ** 2;
  for (const system of scenePeople.get(scene) ?? []) {
    const candidate = system.lightningTarget(from, excluded);
    if (candidate && candidate.distance <= distance) {
      nearest = candidate;
      distance = candidate.distance;
    }
  }
  return nearest;
}

export function forEachSceneEnemy(scene, visit) {
  for (const system of scenePeople.get(scene) ?? []) {
    system.forEachMasked(person =>
      visit({
        id: person.id,
        p: person.position,
        get hp() {
          return person.downAt === null ? 1 : 0;
        },
        exposed: from => system.exposed(from, person.point),
        hurt: from =>
          system.hit({
            kind: 'skill',
            id: person.id,
            point: person.point,
            direction: vec3().subVectors(person.point, from),
          }),
      })
    );
  }
}

export function createMapPeople({
  scene,
  camera,
  landingAt,
  clear,
  damageClear = clear,
  preferred,
  playerPosition,
  id = 'village',
  perKind = 4,
  training = false,
}) {
  const group = sceneLayer('地图人物');
  const detail = villageDetail(camera);
  const shadowPositions = [];
  const roles = training ? Object.keys(kinds) : ['masked', 'civilian'];
  const here = vec3(),
    ahead = vec3(),
    line = vec3();
  function passage(p, q) {
    if (!clear) return true;
    here.copy(p).y += 1.05;
    ahead.copy(q).y += 1.05;
    return clear(here, ahead, line);
  }
  scene.add(group);
  const people = new Map();
  const intersect = makePersonTrace();
  const anchor = vec3();
  const target = vec3(),
    ray = vec3(),
    screen = vec3(),
    directionOfHit = vec3();
  let serial = 0,
    time = 0,
    animationTime = 0,
    nextSpawn = 0,
    activeMap,
    arrival,
    pendingArrival = false;

  function inView(position) {
    target.copy(position).y += 1.25;
    if (camera.fov >= 22) {
      screen.copy(target).project(camera);
      if (Math.abs(screen.x) > 0.9 || Math.abs(screen.y) > 0.92 || Math.abs(screen.z) >= 1) return false;
    }
    return !clear || clear(camera.position, target, ray);
  }

  function spawn(kind, position, heading, close, replacing = false) {
    const side = kind === 'masked' ? -1 : kind === 'dummy' ? -1.8 : 1;
    for (let i = 0; i < (close ? 58 : 22); i++) {
      const angle = !close
        ? Math.random() * 2 * Math.PI
        : i < 18
          ? heading + side * (0.075 + Math.random() * 0.19)
          : i >= 32 && i < 44
            ? heading + Math.sign(side) * (0.53 + Math.random() * 1.24)
            : heading + (Math.random() - 0.5) * 1.25;
      // A close pass favours the player's current view. If a bank or a
      // wall occupies the normal distance, try its near and far sides.
      const radius = Math.random();
      const distance = !close
        ? 24 + radius * 58
        : i < 32
          ? 7 + radius * 8
          : i < 44
            ? 2.6 + radius * 3.4
            : 16 + radius * (replacing ? 6 : 19);
      const spot = landingAt(
        position.x + Math.sin(angle) * distance,
        position.z + Math.cos(angle) * distance,
        position
      );
      if (!spot || !Number.isFinite(spot.y) || Math.abs(spot.y - position.y) > (close ? 9 : 30)) continue;
      if (close && ((i < 18 && preferred && !preferred(spot, position)) || !inView(spot))) continue;
      if (
        [...people.values()].some(
          person => person.map === activeMap && person.position.distanceToSquared(spot) < 2.6 ** 2
        )
      )
        continue;
      const key = `${id}-person-${++serial}`;
      const yaw = heading + Math.PI + (Math.random() - 0.5) * 2;
      const model = makeVillagePerson(kind, Math.floor(Math.random() * 3));
      model.root.name = kinds[kind];
      group.add(model.root);
      const point = spot.clone();
      point.y += 0.93;
      people.set(key, {
        id: key,
        kind,
        name: kinds[kind],
        model,
        position: spot,
        previous: spot.clone(),
        point,
        map: activeMap,
        downAt: null,
        settled: false,
        patrol: createPatrol(spot, yaw, kind, serial),
      });
      return true;
    }
    return false;
  }

  function remove(person) {
    group.remove(person.model.root);
    people.delete(person.id);
  }

  function populate(residents, position, heading) {
    nextSpawn = time + refreshInterval;
    for (const kind of roles) {
      const limit = kind === 'dummy' ? 1 : perKind;
      const local = residents[kind];
      let count = local.length;
      const standing = local.filter(person => person.downAt === null);
      const near = person => person.position.distanceToSquared(position) < 23 ** 2;
      const wantsNear = arrival.has(kind) || !standing.some(near);
      if (wantsNear && !standing.some(person => near(person) && inView(person.position))) {
        const old = count >= limit && standing.find(person => !near(person) || !inView(person.position));
        if ((count < limit || old) && spawn(kind, position, heading, true, !!old)) {
          if (old) remove(old);
          else count++;
          arrival.delete(kind);
        }
      } else arrival.delete(kind);
      for (let i = count; i < limit; i++) spawn(kind, position, heading, false);
    }
  }

  function update(elapsed, map, position, heading, delta) {
    const changed = pendingArrival || map !== activeMap;
    const dt = changed ? 0 : Math.min(0.12, Math.max(0, delta ?? elapsed - time));
    animationTime += dt;
    time = elapsed;
    group.visible = !!map;
    if (changed || (position && anchor.distanceToSquared(position) > 27 ** 2)) {
      pendingArrival = false;
      if (position) anchor.copy(position);
      activeMap = map;
      arrival = new Set(roles);
      nextSpawn = time;
    }
    const refresh = map && position && time >= nextSpawn;
    const residents = { masked: [], civilian: [], dummy: [] };
    for (const person of people.values()) {
      const downFor = person.downAt === null ? -1 : time - person.downAt;
      const far = position && person.position.distanceToSquared(position) > keepWithin ** 2;
      if (downFor >= disappearAfter || (refresh && (far || person.map !== map) && person.downAt === null)) {
        remove(person);
        continue;
      }
      person.model.root.visible = person.map === map;
      if (refresh && !far && person.map === map) residents[person.kind].push(person);
      person.previous.copy(person.position);
      if (dt > 0 && map && person.map === map && !far && person.downAt === null) {
        advancePatrol(person, dt, people, position, landingAt, passage);
        person.point.copy(person.position).y += 0.93;
      }
    }
    if (refresh) populate(residents, position, heading);
    detail.update(people, map);
    shadowPositions.length = 0;
    for (const person of people.values()) {
      if (person.map !== map || person.settled) continue;
      const downFor = person.downAt === null ? -1 : Math.max(0, time - person.downAt);
      person.model.pose(person, animationTime, downFor, landingAt);
      if (person.model.actor && person.position.distanceToSquared(camera.position) < 20 ** 2)
        shadowPositions.push(person.position);
      person.settled = downFor >= person.model.fallDuration;
    }
  }

  function trace({ kind, origin, direction, distance, reach = 1.81, previous = 1, progress = 1 }) {
    if (!group.visible || !(distance > 0)) return null;
    const player = kind === 'knife' ? playerPosition?.() : null;
    let first = null;
    for (const person of people.values()) {
      if (person.map !== activeMap || person.downAt !== null || (person.kind !== 'masked' && kind !== 'sniper'))
        continue;
      const hit = intersect(person, origin, direction, distance, previous, progress);
      if (!hit || (first && first.distance <= hit.distance)) continue;
      if (
        player &&
        Math.hypot(hit.point.x - player.x, hit.point.y - player.y - 0.79, hit.point.z - player.z) > reach
      )
        continue;
      first = { id: person.id, name: person.name, point: hit.point, distance: hit.distance };
    }
    return first;
  }
  function hit({ kind, id, point, direction }) {
    const person = people.get(id);
    if (
      !group.visible ||
      !person ||
      person.map !== activeMap ||
      person.downAt !== null ||
      (person.kind !== 'masked' && kind !== 'sniper')
    )
      return null;
    person.downAt = time;
    person.model.fell(direction);
    return { id, point, hit: true, name: kinds[person.kind], fallen: true };
  }

  function forEachMasked(visit) {
    if (!group.visible) return;
    for (const person of people.values()) {
      if (person.map === activeMap && person.kind === 'masked' && person.downAt === null) visit(person);
    }
  }

  function lightningTarget(from, excluded) {
    let nearest,
      distance = Infinity;
    forEachMasked(person => {
      if (excluded?.has(person)) return;
      const d = stormDistanceSquared(person.point, from);
      if (d < distance) {
        nearest = person;
        distance = d;
      }
    });
    if (!nearest) return null;
    const { id, point } = nearest;
    return {
      id: nearest,
      distance,
      strike: () =>
        hit({ kind: 'lightning', id, point, direction: directionOfHit.subVectors(point, from) })?.point,
    };
  }

  const systems = scenePeople.get(scene) ?? new Set();
  scenePeople.set(scene, systems);
  const exposed = (from, point) => !damageClear || damageClear(from, point, ray);
  const system = { lightningTarget, forEachMasked, exposed, hit };
  systems.add(system);

  function blast(kind, from, radius) {
    let count = 0;
    forEachMasked(({ id, point }) => {
      if (point.distanceToSquared(from) > radius ** 2 || !exposed(from, point)) return;
      if (hit({ kind, id, point, direction: directionOfHit.subVectors(point, from) })) count++;
    });
    return count;
  }

  function strikeForm(cast, pulse) {
    const from = cast.origin.clone(),
      hits = [];
    from.y += 0.95;
    forEachMasked(({ id, point, position }) => {
      if (
        Math.abs(position.y - cast.origin.y) > 1.65 ||
        !pulse.zones.some(zone => formZoneContains(cast, zone, position)) ||
        !exposed(from, point)
      )
        return;
      const result = hit({ kind: 'knife', id, point, direction: directionOfHit.subVectors(point, from) });
      if (result) hits.push(result);
    });
    return hits;
  }

  function blade(index, start, facing, centre) {
    const from = start.clone();
    from.y += 0.93;
    forEachMasked(({ id, point, position }) => {
      directionOfHit.subVectors(position, start);
      const within =
        index === 1
          ? directionOfHit.lengthSq() < 4.05 ** 2 && directionOfHit.dot(facing) > -0.15
          : position.distanceToSquared(centre) < (index === 2 ? 2.06 : 3.85) ** 2;
      if (within && exposed(from, point)) hit({ kind: 'sword', id, point, direction: facing });
    });
  }

  return {
    update,
    shadowPositions,
    trace,
    hit,
    forEachMasked,
    exposed,
    blast,
    blade,
    strikeForm,
    arrive() {
      pendingArrival = true;
    },
    dispose() {
      detail.clear();
      systems.delete(system);
      group.removeFromParent();
      people.clear();
    },
    get status() {
      return [...people.values()]
        .filter(person => person.map === activeMap)
        .map(({ id, kind, position, downAt, model, patrol }) => ({
          id,
          kind,
          position: position.toArray(),
          downAt,
          style: model.id,
          joints: model.actor?.bones.length ?? 0,
          heading: patrol.yaw,
          walked: patrol.distance,
          speed: downAt === null ? patrol.speed : 0,
        }));
    },
  };
}

export function createVillagePeople({ scene, camera, walker, terrain }) {
  const buildings = buildingDamage(scene),
    court = vec3();
  return createMapPeople({
    scene,
    camera,
    training: true,
    playerPosition: () => walker.position,
    damageClear(from, to, ray) {
      const length = ray.subVectors(to, from).length();
      if (length < 0.04) return true;
      ray.divideScalar(length);
      if (walker.clearance(from, ray, length) < length - 0.04 || buildings.trace(from, to, 1 - 0.04 / length))
        return false;
      for (let d = 0.35; d < length - 0.04; d += 0.5) {
        const x = from.x + d * ray.x,
          z = from.z + d * ray.z,
          y = from.y + d * ray.y;
        if (terrain.ground(x, z) > y || terrain.roofAt(x, z)?.y > y) return false;
      }
      return true;
    },
    landingAt(x, z, from) {
      if (terrain.isVillagePoint && !terrain.isVillagePoint(x, z)) return null;
      // Keep spectators on the sidelines, also when walking past the court.
      if (Math.abs(x - courtLayout.center[0]) < 21 && Math.abs(z - courtLayout.center[1]) < 17) {
        worldToCourt(x, 0, z, court);
        if (
          Math.abs(court.x) < courtLayout.halfLength + 0.87 &&
          Math.abs(court.z) < courtLayout.halfWidth + 0.72
        )
          return null;
      }
      if (inRange(from.x, from.z) && (!inRange(x, z, 1) || waterDistance(x, z) < 1.08)) return null;
      return walker.landingAt(x, z);
    },
    preferred: (spot, from) => !inRange(from.x, from.z) || openGlade(spot.x, spot.z),
    clear(from, to, ray) {
      const length = ray.subVectors(to, from).length();
      if (walker.clearance(from, ray.normalize(), length) < length - 0.2) return false;
      for (let t = 1; t < length - 0.5; t += 0.7) {
        const x = from.x + ray.x * t,
          z = from.z + ray.z * t;
        if (terrain.ground(x, z) > from.y + ray.y * t - 0.15) return false;
      }
      return true;
    },
  });
}
