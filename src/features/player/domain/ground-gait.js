import { clamp, lerp, smoothstep } from '../../../engine/core/scalars.js';

export function runBlend(speed, sprint, grade = 0) {
  return sprint ? smoothstep(speed, 1.72 - grade * .62, 3.13 - grade * .95) : 0;
}

export function strideLength(speed, run, low, prone = 0, grade = 0, stair = 0) {
  const walkRate = 1.52 + .49 * smoothstep(speed, .17, 1.57) + .48 * smoothstep(speed, 1.57, 2.18);
  const runRate = 2.52 + .37 * smoothstep(speed, 1.64, 3.46) + 1.63 * smoothstep(speed, 3.46, 11.95);
  const jog = run * (1 - smoothstep(speed, 3.46, 12.28));
  const cadence = lerp(walkRate, runRate, run) + .28 * jog + grade * .095 - .18 * low;
  const stride = lerp(clamp(2 * speed / cadence, .53, lerp(1.51, 5.68, run)), .69 + .47 * run, stair);
  return lerp(stride, clamp(speed * .94, .34, .74), prone);
}

// The support hand moves back as the body passes it. The other hand
// lifts through recovery, with the opposite knee driving the next stroke.
export function crawlStroke(phase, side) {
  const t = (phase + (side > 0 ? 0 : .5)) % 1;
  const support = .61;
  const recovery = clamp((t - support) / (1 - support), 0, 1);
  const reach = t < support ? .5 - t / support : smoothstep(recovery, 0, 1) - .5;
  return { reach, lift: Math.sin(Math.PI * recovery), push: smoothstep(-reach, -.5, .5) };
}
