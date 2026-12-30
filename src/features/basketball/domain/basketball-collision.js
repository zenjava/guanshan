// Narrow-phase primitives mirror court.js. No mesh traversal, raycaster or
// dependence on the rest of the village's collision/atmosphere clocks.
import { Box3, Vector3 } from 'three';
import { GRAVITY } from './basketball-shot.js';

export const floorMaterial = Object.freeze({ e: .80, mu: .35 });
const rimMaterial = { e: .62, mu: .24 };
const boardMaterial = { e: .72, mu: .18 };
const supportMaterial = { e: .45, mu: .35 };
const plane = { id: 'floor', type: 'floorHit', hoopId: null, material: floorMaterial };
const tolerance = 1e-6;
const simultaneous = 1e-7;
const up = new Vector3(0, 1, 0);

export function createCollisionGeometry(layout) {
  const radius = layout.ballRadius;
  const groups = Object.values(layout.hoops).map(hoop => {
    const shapes = [], bounds = new Box3();
    const s = hoop.sign, b = hoop.center;
    const at = (x, y, z) => new Vector3(b.x + s * x, b.y + y - 3.05, b.z + s * z);
    function add(id, type, material, shape) {
      bounds.union(shape.bounds);
      shapes.push({ id: hoop.id + '/' + id, type, material, hoopId: hoop.id, ...shape });
    }
    function box(id, center, w, h, d, material = supportMaterial, type = 'supportHit') {
      const extents = new Box3().setFromCenterAndSize(center, new Vector3(w, h, d));
      add(id, type, material, { box: extents, bounds: extents.clone().expandByScalar(radius) });
    }
    function rod(id, a, b, thickness, rim = false) {
      const axis = b.clone().sub(a);
      add(id, rim ? 'rimHit' : 'supportHit', rim ? rimMaterial : supportMaterial, {
        a, axis, inverseLength2: 1 / axis.lengthSq(), thickness,
        bounds: new Box3().setFromPoints([a, b]).expandByScalar(thickness + radius),
      });
    }
    const rim = i => at(layout.rimRadius * Math.cos(i * Math.PI / 12), 3.05,
      layout.rimRadius * Math.sin(i * Math.PI / 12));
    for (let i = 0; i < 24; i++) rod('rim' + i, rim(i), rim(i + 1), layout.tubeRadius, true);
    const size = hoop.boardSize;
    box('board', hoop.boardCenter, size.x, size.y, size.z, boardMaterial, 'boardHit');
    box('bracket', at(.309, 3.042, 0), .225, .053, .134, rimMaterial, 'rimHit');
    box('post', at(3.01, 1.709, 0), .245, 3.08, .241);
    box('arm', at(1.74, 3.161, 0), 2.598, .172, .191);
    box('base', at(3.245, .128, 0), 1.46, .256, 1.039);
    for (const side of [-1, 1]) {
      rod('brace' + side, at(3.6, .239, .368 * side), at(2.98, 2.72, 0), .053);
      rod('diagonal' + side, at(3.013, 1.91, 0), at(1.224, 3.123, .052 * side), .059);
      rod('tie' + side, at(2.762, 3.144, 0), at(.53, 3.838, .64 * side), .035);
    }
    return { shapes, bounds };
  });
  return { groups, radius, path: new Box3(), point: new Vector3(), normal: new Vector3() };
}

// First downward zero of d + vn*t - g*t²/2. The conjugate form prevents
// cancellation near contact. Negative g occurs under a rim or backboard.
function crossing(d, vn, g) {
  if (vn >= 0 && g <= 0) return Infinity;
  const discriminant = vn * vn + 2 * g * d;
  if (discriminant < 0) return Infinity;
  const speed = Math.sqrt(discriminant);
  if (vn >= 0) return (vn + speed) / g;
  return 2 * d / (speed - vn);
}

function separation(point, shape, n, radius) {
  if (shape.box) {
    shape.box.clampPoint(point, n);
    n.subVectors(point, n);
  } else {
    n.subVectors(point, shape.a);
    const fraction = Math.min(1, Math.max(0, n.dot(shape.axis) * shape.inverseLength2));
    n.addScaledVector(shape.axis, -fraction);
  }
  const length = n.length();
  if (length > 1e-10) n.divideScalar(length);
  else n.copy(up);
  return length - radius - (shape.thickness || 0);
}

// The closest point on each convex primitive supplies a separating plane.
// A ballistic trajectory cannot touch the primitive before it reaches that
// plane. Repeating with the new normal also handles grazing an edge or cap.
function sweepPrimitive(p, v, dt, g, shape, geometry) {
  const { point, normal, radius } = geometry;
  let time = 0;
  for (let i = 0; i < 24 && time <= dt + 1e-10; i++) {
    point.copy(p).addScaledVector(v, time);
    point.y -= .5 * g * time * time;
    const gap = separation(point, shape, normal, radius);
    const speed = normal.dot(v) - g * time * normal.y;
    if (gap <= tolerance && (speed < -1e-8 || gap < -tolerance ||
        (speed <= 0 && normal.y * g > 0))) {
      return { time: Math.min(time, dt), shape, normal: normal.clone(), gap };
    }
    const step = crossing(Math.max(0, gap), speed, g * normal.y);
    if (!Number.isFinite(step) || step < 1e-12) break;
    time += step;
  }
  return null;
}

// Ballistic path for free motion. Use g=0 and v=(goal-p)/dt when moving
// a constrained ball in the hand, so it cannot be pushed through the board.
export function sweep(state, dt, geometry, g = GRAVITY) {
  const { p, v } = state, { path, point, radius } = geometry;
  let earliest = dt, hits = null;
  const height = p.y - radius;
  const floorTime = height < -tolerance ? 0 : crossing(Math.max(0, height), v.y, g);
  if (floorTime <= dt + 1e-10) {
    earliest = Math.min(floorTime, dt);
    hits = [{ time: earliest, shape: plane, normal: up, gap: Math.min(height, 0) }];
  }
  point.copy(p).addScaledVector(v, dt);
  point.y -= .5 * g * dt * dt;
  path.makeEmpty().expandByPoint(p).expandByPoint(point);
  if (g && v.y > 0 && v.y < g * dt) path.max.y = p.y + v.y * v.y / (2 * g);
  path.expandByScalar(tolerance);
  for (const group of geometry.groups) {
    if (!group.bounds.intersectsBox(path)) continue;
    for (const shape of group.shapes) {
      if (!shape.bounds.intersectsBox(path)) continue;
      const hit = sweepPrimitive(p, v, Math.min(dt, earliest + simultaneous), g, shape, geometry);
      if (!hit) continue;
      if (!hits || hit.time < earliest - simultaneous) hits = [hit];
      else if (!hits.some(a => a.shape.type === shape.type && a.normal.dot(hit.normal) > .9999)) hits.push(hit);
      earliest = Math.min(earliest, hit.time);
    }
  }
  return hits ? { time: earliest, hits } : null;
}

// Apply one normal and a Coulomb-limited tangential impulse. For simultaneous
// surfaces, subsequent solver passes remove only residual inward velocity.
export function resolve(state, hit, radius, mass, restitution = true) {
  const { normal: n, shape } = hit, { v, omega } = state;
  const vn = v.dot(n);
  if (vn >= 0) return null;
  const inertia = 2 * mass * radius * radius / 3;
  const arm = n.clone().multiplyScalar(-radius);
  const tangent = new Vector3().crossVectors(omega, arm).add(v).addScaledVector(n, -vn);
  const speed = tangent.length();
  const e = restitution && vn < -.25 ? shape.material.e : 0;
  const strength = -mass * (1 + e) * vn;
  const friction = Math.min(shape.material.mu * strength, speed / (1 / mass + radius * radius / inertia));
  const impulse = tangent.multiplyScalar(speed ? -friction / speed : 0).addScaledVector(n, strength);
  v.addScaledVector(impulse, 1 / mass);
  omega.addScaledVector(arm.cross(impulse), 1 / inertia);
  return { strength, impulse };
}
