import { sceneLayer } from '../../../engine/rendering/scene-queries.js';
import { makePersonTrace, makeVillagePerson } from '../rendering/village-person.js';

const kinds = { masked: '蒙面黑衣人', civilian: '普通人' };
const disappearAfter = 30;
const refreshInterval = 0.75;
const keepWithin = 125;
const perKind = 4;

export function createVillagePeople({ scene, walker }) {
  const group = sceneLayer('村庄地图人物');
  scene.add(group);
  const people = new Map();
  const intersect = makePersonTrace();
  let serial = 0;
  let time = 0;
  let nextSpawn = 0;

  function spawn(kind, nearby) {
    const { x, z } = walker.position;
    for (let i = 0; i < 18; i++) {
      const ahead = nearby && i < 6;
      const angle = ahead ? walker.viewYaw + (Math.random() - 0.5) * 1.8 : Math.random() * 2 * Math.PI;
      const distance = (nearby ? 12 : 26) + Math.random() * (nearby ? 18 : 62);
      const p = walker.landingAt(x + Math.sin(angle) * distance, z + Math.cos(angle) * distance);
      if (!p || p.distanceToSquared(walker.position) > 110 ** 2) continue;
      if ([...people.values()].some(person => person.position.distanceToSquared(p) < 5 ** 2)) continue;
      const id = `village-person-${++serial}`;
      const model = makeVillagePerson(kind, Math.floor(Math.random() * 3), p, Math.random() * 2 * Math.PI);
      model.root.name = kinds[kind];
      group.add(model.root);
      model.pose(time);
      people.set(id, { id, kind, model, position: p, downAt: null, settled: false });
      return;
    }
  }

  function update(elapsed, visible, populate) {
    time = elapsed;
    group.visible = visible;
    const refresh = populate && time >= nextSpawn;
    const count = { masked: 0, civilian: 0 };
    for (const [id, person] of people) {
      const downFor = person.downAt === null ? -1 : time - person.downAt;
      const far = person.position.distanceToSquared(walker.position) > keepWithin ** 2;
      if (downFor >= disappearAfter || (refresh && far && person.downAt === null)) {
        group.remove(person.model.root);
        people.delete(id);
        continue;
      }
      if (!far) count[person.kind]++;
      if (visible && !person.settled) {
        person.model.pose(time, downFor);
        person.settled = downFor >= person.model.fallDuration;
      }
    }
    if (!refresh) return;
    nextSpawn = time + refreshInterval;
    for (const kind of Object.keys(kinds)) {
      for (let i = count[kind]; i < perKind; i++) spawn(kind, i === 0);
    }
  }

  function trace({ kind, origin, direction, distance }) {
    if (kind !== 'sniper' || !group.visible || distance <= 0) return null;
    let first = null;
    for (const person of people.values()) {
      if (person.downAt !== null) continue;
      const hit = intersect(person.model, origin, direction, first ? first.distance : distance);
      if (hit) first = { id: person.id, point: hit.point, distance: hit.distance };
    }
    return first;
  }

  function hit({ kind, id, point, direction }) {
    const person = people.get(id);
    if (kind !== 'sniper' || !group.visible || !person || person.downAt !== null) return null;
    person.downAt = time;
    person.model.fell(direction);
    return { id, point, hit: true, name: kinds[person.kind], fallen: true };
  }

  return {
    update, trace, hit,
    get status() {
      return [...people.values()].map(({ id, kind, position, downAt }) => ({
        id, kind, position: position.toArray(), downAt,
      }));
    },
  };
}
