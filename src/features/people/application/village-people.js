import { vec3 } from '../../../engine/spatial/coordinates.js';
import { sceneLayer } from '../../../engine/rendering/scene-queries.js';
import { inRange, openGlade, waterDistance } from '../../hunting/domain/wildlife-range.js';
import { makePersonTrace, makeVillagePerson } from '../rendering/village-person.js';

const kinds = { masked: '蒙面黑衣人', civilian: '普通人' };
const disappearAfter = 30;
const refreshInterval = 0.75;
const keepWithin = 125;

export function createMapPeople({ scene, camera, landingAt, clear, preferred, id = 'village', perKind = 4 }) {
  const group = sceneLayer('地图人物');
  scene.add(group);
  const people = new Map();
  const intersect = makePersonTrace();
  const anchor = vec3();
  const target = vec3(), ray = vec3(), screen = vec3();
  let serial = 0, time = 0, nextSpawn = 0, activeMap, arrival, pendingArrival = false;

  function inView(position) {
    target.copy(position).y += 1.25;
    if (camera.fov >= 22) {
      screen.copy(target).project(camera);
      if (Math.abs(screen.x) > 0.9 || Math.abs(screen.y) > 0.92 || Math.abs(screen.z) >= 1) return false;
    }
    return !clear || clear(camera.position, target, ray);
  }

  function spawn(kind, position, heading, close) {
    const side = kind === 'masked' ? -1 : 1;
    for (let i = 0; i < (close ? 58 : 22); i++) {
      const angle = !close ? Math.random() * 2 * Math.PI
        : i < 18 ? heading + side * (0.075 + Math.random() * 0.19)
        : heading + (Math.random() - 0.5) * 1.25;
      // A close pass favours the player's current view. If a bank or a
      // wall occupies the normal distance, try its near and far sides.
      const radius = Math.random();
      const distance = !close ? 24 + radius * 58
        : i < 32 ? 7 + radius * 8 : i < 44 ? 3.2 + radius * 4 : 23 + radius * 26;
      const spot = landingAt(position.x + Math.sin(angle) * distance, position.z + Math.cos(angle) * distance, position);
      if (!spot || !Number.isFinite(spot.y) || Math.abs(spot.y - position.y) > (close ? 9 : 30)) continue;
      if (close && ((i < 18 && preferred && !preferred(spot, position)) || !inView(spot))) continue;
      if ([...people.values()].some(person => person.map === activeMap && person.position.distanceToSquared(spot) < 2.6 ** 2)) continue;
      const key = `${id}-person-${++serial}`;
      const model = makeVillagePerson(kind, Math.floor(Math.random() * 3), spot, heading + Math.PI + (Math.random() - 0.5) * 2);
      model.root.name = kinds[kind];
      group.add(model.root);
      model.pose(time);
      people.set(key, { id: key, kind, model, position: spot, map: activeMap, downAt: null, settled: false });
      return true;
    }
    return false;
  }

  function remove(person) {
    group.remove(person.model.root);
    people.delete(person.id);
  }

  function update(elapsed, map, position, heading) {
    time = elapsed;
    group.visible = !!map;
    if (pendingArrival || map !== activeMap || (position && anchor.distanceToSquared(position) > 27 ** 2)) {
      pendingArrival = false;
      if (position) anchor.copy(position);
      activeMap = map;
      arrival = new Set(Object.keys(kinds));
      nextSpawn = time;
    }
    const refresh = map && position && time >= nextSpawn;
    const residents = { masked: [], civilian: [] };
    for (const person of people.values()) {
      const downFor = person.downAt === null ? -1 : time - person.downAt;
      const far = position && person.position.distanceToSquared(position) > keepWithin ** 2;
      if (downFor >= disappearAfter || (refresh && (far || person.map !== map) && person.downAt === null)) {
        remove(person);
        continue;
      }
      person.model.root.visible = person.map === map;
      if (!far && person.map === map) residents[person.kind].push(person);
      if (person.model.root.visible && !person.settled) {
        person.model.pose(time, downFor);
        person.settled = downFor >= person.model.fallDuration;
      }
    }
    if (!refresh) return;
    nextSpawn = time + refreshInterval;
    for (const kind of Object.keys(kinds)) {
      const local = residents[kind];
      let count = local.length;
      const standing = local.filter(person => person.downAt === null);
      const wantsNear = arrival?.has(kind) || !standing.some(person => person.position.distanceToSquared(position) < 23 ** 2);
      if (wantsNear && !standing.some(person =>
        person.position.distanceToSquared(position) < 23 ** 2 && inView(person.position))) {
        const old = count >= perKind && standing.find(person =>
          person.position.distanceToSquared(position) >= 23 ** 2 || !inView(person.position));
        if ((count < perKind || old) && spawn(kind, position, heading, true)) {
          if (old) remove(old);
          else count++;
          arrival?.delete(kind);
        }
      } else arrival?.delete(kind);
      for (let i = count; i < perKind; i++) spawn(kind, position, heading, false);
    }
  }

  function trace({ kind, origin, direction, distance }) {
    if (kind !== 'sniper' || !group.visible || distance <= 0) return null;
    let first = null;
    for (const person of people.values()) {
      if (person.map !== activeMap || person.downAt !== null) continue;
      const hit = intersect(person.model, origin, direction, first ? first.distance : distance);
      if (hit) first = { id: person.id, point: hit.point, distance: hit.distance };
    }
    return first;
  }

  function hit({ kind, id, point, direction }) {
    const person = people.get(id);
    if (kind !== 'sniper' || !group.visible || !person || person.map !== activeMap || person.downAt !== null) return null;
    person.downAt = time;
    person.model.fell(direction);
    return { id, point, hit: true, name: kinds[person.kind], fallen: true };
  }

  return {
    update, trace, hit,
    arrive() { pendingArrival = true; },
    dispose() { group.removeFromParent(); people.clear(); },
    get status() {
      return [...people.values()].filter(person => person.map === activeMap)
        .map(({ id, kind, position, downAt }) => ({ id, kind, position: position.toArray(), downAt }));
    },
  };
}

export function createVillagePeople({ scene, camera, walker, terrain }) {
  return createMapPeople({
    scene, camera,
    landingAt(x, z, from) {
      if (inRange(from.x, from.z) && (!inRange(x, z, 1) || waterDistance(x, z) < 1.08)) return null;
      return walker.landingAt(x, z);
    },
    preferred: (spot, from) => !inRange(from.x, from.z) || openGlade(spot.x, spot.z),
    clear(from, to, ray) {
      const length = ray.subVectors(to, from).length();
      if (walker.clearance(from, ray.normalize(), length) < length - 0.2) return false;
      for (let t = 1; t < length - 0.5; t += 0.7) {
        const x = from.x + ray.x * t, z = from.z + ray.z * t;
        if (terrain.ground(x, z) > from.y + ray.y * t - 0.15) return false;
      }
      return true;
    },
  });
}
