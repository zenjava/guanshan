import * as T from 'three';
import { V, group, loft, batch, ring, colors } from '../../rendering/human/sculpt.js';
import { hand } from '../../rendering/human/digits.js';
export function macro(scene) {
  let wrist = new T.Bone(),
    bones = [wrist];
  wrist.name = '右腕';
  scene.add(wrist);
  function bone(p, name, ...coords) {
    let o = new T.Bone();
    o.name = name;
    o.position.set(...coords);
    p.add(o);
    bones.push(o);
    return o;
  }
  let l = { s: -1, wrist };
  hand(bone, l, { id: 3 });
  let cuff = group(wrist);
  loft(
    cuff,
    0x323b40,
    [
      [0.032, 0.02, 0.031],
      [0.04, 0.033, 0.043],
      [0.065, 0.034, 0.046],
      [0.117, 0.04, 0.054],
      [0.2, 0.046, 0.059],
    ],
    'woven',
    0.0018
  );
  for (let j = 0; j < 2; j++)
    ring(cuff, j ? 0x74553c : colors.brass, 0, 0.044 + 0.012 * j, 0, 0.034, 0.044, 0.0019, 'leather');
  batch(cuff);
  wrist.rotation.set(0, -Math.PI * 0.5, Math.PI, 'YXZ');
  wrist.position.y = 1;
  wrist.updateMatrixWorld(true);
  return { ...l, root: wrist, bones, at: o => o.getWorldPosition(V()), l };
}
