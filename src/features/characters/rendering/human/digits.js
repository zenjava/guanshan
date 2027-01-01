import { flesh } from './dermis.js';
import { box, ring, loft, batch } from './sculpt.js';
export function hand(bone, l, k) {
  const { s, wrist } = l;
  const gloves = !!(k.cs || k.rank || k.id === 7);
  flesh(bone, l, k, gloves);
  if ((k.id === 0 && !k.rank) || k.id === 4 || k.id === 5) {
    loft(
      wrist,
      0x2e2c2b,
      [
        [0.024, 0.034, 0.037],
        [0.004, 0.034, 0.038],
        [-0.013, 0.031, 0.041],
      ],
      'leather',
      0.0006
    );
    ring(wrist, k.metal, 0, -0.01, 0, 0.031, 0.041, 0.0027, 'glint');
    ring(wrist, k.metal, 0, 0.004, 0, 0.033, 0.039, 0.003, 'steel');
  }
  if (gloves) {
    ring(wrist, k.trim, 0, -0.002, 0, 0.031, 0.038, 0.005, 'leather');
    box(wrist, k.trim, s * 0.02, -0.046, 0, 0.012, 0.039, 0.069, 0.006);
    for (let j = -1; j <= 1; j++) box(wrist, 0x24201e, s * 0.026, -0.051, j * 0.02, 0.006, 0.025, 0.014, 0.003);
  }
  batch(wrist);
}
