import { thrustFrame, sampleThrust } from '../../equipment/domain/erlang-sequence.js';

// Root travel is consumed once per fixed simulation step. Walls can absorb
// part of the step: never add the blocked remainder to a later update.
export function thrustStep() {
  const row = new Float64Array(22);
  return function delta(from, to, heading, out) {
    sampleThrust(thrustFrame(from), row);
    const x = row[1], z = row[3], s = Math.sin(heading), c = Math.cos(heading);
    sampleThrust(thrustFrame(to), row);
    out.x = (row[1] - x) * c + (row[3] - z) * s;
    out.z = (row[3] - z) * c - (row[1] - x) * s;
    return out;
  };
}
