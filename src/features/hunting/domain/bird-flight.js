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
