export const craterRadius = 5;
export const craterLimit = 18;
export const craterLife = 12;
export const craterDepthAt = distance => {
  const edge = Math.max(0, 1 - (distance / craterRadius) ** 2);
  return 1.35 * edge ** 2;
};

// The active arena shares these ground cuts with movement, projectiles and
// opponents. Match reset removes them before any other scene uses the ground.
export const arenaCraters = [];
export function arenaCraterDepth(x, z) {
  let nearest = craterRadius;
  for (const { center } of arenaCraters) {
    const dx = x - center.x, dz = z - center.z;
    if (Math.abs(dx) >= nearest || Math.abs(dz) >= nearest) continue;
    nearest = Math.min(nearest, Math.hypot(dx, dz));
  }
  return craterDepthAt(nearest);
}
