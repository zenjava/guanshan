import { Vector3 } from 'three';

// Local axes follow the existing painted surface. Keep the 11 mm difference
// between the top of the green paint and the datum of the steel supports.
const center = [-175.62, -5.47];
const yaw = Math.PI / 10;
const c = Math.cos(yaw), s = Math.sin(yaw);
const deck = -23.14, floorY = deck + 0.171;

function hoop(id, sign) {
  return {
    id, sign,
    center: new Vector3(sign * 12.425, 3.039, 0),
    boardCenter: new Vector3(sign * 12.862, 3.464, 0),
    boardSize: new Vector3(0.08, 1.05, 1.8),
  };
}

export const courtLayout = {
  center, yaw, deck, floorY,
  halfLength: 14, halfWidth: 7.5, outerHalfLength: 17.61, outerHalfWidth: 9.41,
  hoops: { plusX: hoop('plusX', 1), minusX: hoop('minusX', -1) },
  rimRadius: 0.231, tubeRadius: 0.012, ballRadius: 0.12, playerRadius: 0.35,
};

export function confinePlayer(p) {
  const {playerRadius: r, halfLength, halfWidth} = courtLayout;
  p.x = Math.max(r, Math.min(halfLength - r, p.x));
  p.z = Math.max(r - halfWidth, Math.min(halfWidth - r, p.z));
}

export function courtToWorld(x, y, z, out) {
  if (typeof x === 'object') return courtToWorld(x.x, x.y, x.z, y);
  return (out || new Vector3()).set(center[0] + c * x + s * z, floorY + y, center[1] - s * x + c * z);
}

export function worldToCourt(x, y, z, out) {
  if (typeof x === 'object') return worldToCourt(x.x, x.y, x.z, y);
  const u = x - center[0], v = z - center[1];
  return (out || new Vector3()).set(c * u - s * v, y - floorY, s * u + c * v);
}
