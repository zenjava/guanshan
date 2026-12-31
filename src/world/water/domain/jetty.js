import {dock, lake, pier} from './watershed.js';

const dx = pier.x - dock.x, dz = pier.z - dock.z;
export const jettyLength = Math.hypot(dx, dz);
export const jettyYaw = Math.atan2(-dz, dx);
export const jettyY = lake.y + 0.92;
const ax = dx / jettyLength, az = dz / jettyLength;

export const firstPlank = -1.34, plankSpacing = 0.296, plankWidth = 0.283;
export const plankCount = 1 + Math.floor((jettyLength + 1.37 - firstPlank) / plankSpacing);
const start = firstPlank - plankWidth * 0.5;
const end = firstPlank + (plankCount - 1) * plankSpacing + plankWidth * 0.5;
const wideStart = firstPlank + (1 + Math.floor((jettyLength - 2 - firstPlank) / plankSpacing)) * plankSpacing;
export const plankDepth = x => x >= wideStart ? 8.4 : 2.57;

export function jettyFloor(x, z) {
  const u = (x - dock.x) * ax + (z - dock.z) * az;
  if (u < start || u > end) return -Infinity;
  const v = Math.abs((z - dock.z) * ax - (x - dock.x) * az);
  // Span the narrow seams between boards without extending past the deck.
  return v <= plankDepth(u + plankWidth * 0.5) * 0.5 ? jettyY : -Infinity;
}
