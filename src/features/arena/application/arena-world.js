import { vec3 } from '../../../engine/spatial/coordinates.js';
import { isBrook } from '../../../world/terrain/application/valley.js';
import { villageRadius } from '../../../world/terrain/domain/terrain-grid.js';
import { atField, coverDepth, inCover } from './arena-field.js';

const { ceil, cos, hypot, sin, sqrt, PI } = Math;

export function worldArenaTerrain(terrain) {
  function floor(x, z) {
    if (!atField(x, z, -1) || inCover(x, z, .52) || terrain.isBlocked(x, z) || isBrook(x, z)) return NaN;
    return terrain.ground(x, z);
  }

  function step(from, x, z) {
    const y = floor(x, z);
    return Math.abs(y - from.y) <= .12 + .78 * hypot(x - from.x, z - from.z) ? y : NaN;
  }

  const point = vec3();
  function openPath(from, to) {
    const dx = to.x - from.x, dz = to.z - from.z;
    const pieces = ceil(hypot(dx, dz) / .8);
    point.copy(from);
    for (let i = 1; i <= pieces; i++) {
      const x = from.x + dx * i / pieces, z = from.z + dz * i / pieces;
      const y = step(point, x, z);
      if (!Number.isFinite(y)) return false;
      point.set(x, y, z);
    }
    return true;
  }

  function origins(count, wave, player, rand) {
    const points = [], occupied = new Set();
    function add(x, z) {
      const cell = Math.floor(x / 4) * 65536 + Math.floor(z / 4);
      if (occupied.has(cell) || hypot(x - player.x, z - player.z) < 14) return;
      const y = floor(x, z);
      if (!Number.isFinite(y)) return;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!(Math.abs(floor(x + dx, z + dz) - y) < .72)) return;
      }
      occupied.add(cell);
      points.push(vec3(x, y, z));
    }

    // Start with nearby opponents, then spread the reinforcements across the surrounding terrain.
    if (wave === 1) add(player.x, player.z - 18.4);
    let previous = 14;
    for (const [quota, radius] of [[24, 60], [105, 160], [285, 360], [count, 660]]) {
      const filled = Math.min(quota, count);
      for (let i = 0; points.length < filled && i < count * 20; i++) {
        const a = rand() * 2 * PI, r = sqrt(previous ** 2 + rand() * (radius ** 2 - previous ** 2));
        add(player.x + cos(a) * r, player.z + sin(a) * r);
      }
      previous = radius;
      if (points.length === count) break;
    }
    // A later wave can start at a cliff or the outer boundary. Search beyond
    // the local rings if they do not contain enough walkable ground.
    for (let z = -villageRadius; z <= villageRadius && points.length < count; z += 23)
      for (let x = -villageRadius; x <= villageRadius && points.length < count; x += 23) add(x, z);
    return points;
  }

  function clearance(from, direction, distance) {
    const limit = coverDepth(from, direction, distance);
    const pieces = ceil(limit / 1.5);
    for (let i = 1; i <= pieces; i++) {
      const t = limit * i / pieces;
      const x = from.x + direction.x * t, y = from.y + direction.y * t, z = from.z + direction.z * t;
      if (terrain.ground(x, z) > y ||
          terrain.isBlocked(x, z) && (terrain.roofAt?.(x, z)?.y ?? -Infinity) > y) return t - limit / pieces * .5;
    }
    return limit;
  }

  return { origins, openPath, step, clearance };
}
