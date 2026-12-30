import {createFences} from '../../../engine/rendering/fences.js';

export function arenaPacing(gl) {
  const fences = createFences(gl);
  return {
    busy(interval, equipment) {
      // Defer at most one high-refresh interval. A shot must sample the
      // newest depth buffer, even if the preceding frame is complete.
      if (!fences.pending || interval >= 11) return false;
      return fences.busy(equipment.needsSightSample(interval));
    },
    submit:fences.submit, clear:fences.clear,
  };
}
