import { vec3 } from '../../../engine/spatial/coordinates.js';
import { huntingSpot } from '../../hunting/application/wildlife.js';
import { rideGround, rideTypes } from './rides-drive.js';

// The dragon's energy orb can follow a moving target. The lock only assists
// aim; scoring, falling bodies, timers and meat all belong to the original
// hunting systems. No village pets or ornamental birds are included.
export function createRideHunt({ wildlife, birds, terrain, camera, walker }) {
  const ground = rideGround(terrain, walker);
  const muzzle = vec3(), projected = vec3(), ray = vec3();
  const mark = { point: vec3() };
  let best = Infinity, last = null, visit = 0;

  function enter() {
    const spawn = ground.spawn(rideTypes.dragon, huntingSpot, Math.PI);
    // rideGround.spawn can fall back to the village lane. Do not move the
    // player out of the clearing if a future map leaves no landing space.
    if (!spawn || spawn.offset > 42) return null;
    visit++;
    last = null;
    const animal = wildlife.prepareHunt();
    const swallow = birds.prepare();
    const point = animal || swallow || vec3(spawn.x, spawn.y + 1, spawn.z - 16);
    const heading = Math.atan2(point.x - spawn.x, point.z - spawn.z);
    if (ground.room(rideTypes.dragon, spawn.x, spawn.z, heading)) spawn.heading = heading;
    return { ...spawn, point };
  }

  function clear(from, to) {
    ray.subVectors(to, from);
    const length = ray.length();
    if (!(length > 0)) return false;
    ray.divideScalar(length);
    // The walker's detailed village mesh catches walls close to the eaves.
    if (Math.abs(to.x) < 51 && Math.abs(to.z) < 69 &&
        walker.clearance(from, ray, length) < length - .1) return false;
    const steps = Math.ceil(length / .55);
    for (let i = 1; i < steps; i++) {
      const t = length * i / steps;
      const x = from.x + t * ray.x, z = from.z + t * ray.z, y = from.y + t * ray.y;
      if (terrain.ground(x, z) > y || terrain.roofAt(x, z)?.y > y) return false;
    }
    return true;
  }

  function consider(id, name, point, bird, flying) {
    const distanceSq = muzzle.distanceToSquared(point);
    if (distanceSq < .01 || distanceSq > 126 * 126) return;
    projected.copy(point).project(camera);
    if (Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1 || Math.abs(projected.z) > 1) return;
    // Compare angular offsets, not raw NDC distance: keep a circular lock
    // area on wide screens too. Slight hysteresis prevents flapping between
    // overlapping targets while a bird crosses the clearing.
    const offset = (projected.x * camera.aspect) ** 2 + projected.y ** 2;
    if (offset > .46 ** 2) return;
    const weight = offset * (last === id ? .8 : 1) + distanceSq * .0000003;
    if (weight >= best || !clear(muzzle, point) || !clear(camera.position, point)) return;
    best = weight;
    mark.id = id;
    mark.name = name;
    mark.bird = bird;
    mark.flying = flying;
    mark.distance = Math.sqrt(distanceSq);
    mark.point.copy(point);
    mark.trackingPoint = point;
    mark.visit = visit;
  }

  // Reuse one result for HUD updates. At launch, copy the mark and its
  // point but keep trackingPoint by reference for the in-flight effect.
  function aim(from) {
    muzzle.copy(from);
    best = Infinity;
    for (const a of wildlife.animals) {
      if (a.huntable && a.alive && a.root.visible) consider(a.id, a.name, a.point, false, false);
    }
    birds.forEachPrey(consider);
    last = best < Infinity ? mark.id : null;
    return last ? mark : null;
  }

  let wantedBird, birdPoint;
  function locateBird(id, name, point) {
    if (id === wantedBird) birdPoint = point;
  }
  function hit(target, from, impact) {
    const miss = { hit: false, id: target?.id, name: target?.name, score: wildlife.score };
    if (!target || !impact || !from || target.visit !== visit) return miss;
    let center;
    if (target.bird) {
      wantedBird = target.id;
      birdPoint = null;
      birds.forEachPrey(locateBird);
      center = birdPoint;
    } else {
      const a = wildlife.animals.find(a => a.id === target.id);
      if (a?.huntable && a.alive && a.root.visible) center = a.point;
    }
    // Do not hit an already downed animal, one that slipped out of the
    // impact, or one that moved behind cover during the flight.
    if (!center || center.distanceToSquared(impact) > .6 ** 2 || !clear(from, center)) return miss;
    const query = { kind: 'qi', id: target.id, origin: from,
      point: center.clone(), direction: ray.clone() };
    const result = (target.bird ? birds : wildlife).hit(query);
    if (!result.hit) return miss;
    wildlife.alarm(query);
    birds.alarm(query);
    return result;
  }

  return {
    enter, aim, hit,
    get visit() { return visit },
    nearest: state => state && wildlife.nearestLoot(null, state),
    take: state => state ? wildlife.collect(null, state) : { ok: false, total: wildlife.meat },
    get score() { return wildlife.score },
    get meat() { return wildlife.meat },
  };
}
