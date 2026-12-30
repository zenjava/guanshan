import {Group} from 'three';

export function fallenSwallow(a) {
  const object = new Group(),
    shell = a.root.clone(true);
  // Centre the group on the torso rather than the feet. Keep the live
  // bird's material/shader and mesh data, with independent joint angles.
  object.name = '家燕 · 落体';
  object.position.copy(a.body);
  shell.position.sub(a.body);
  object.add(shell);
  const joints = [],
    feathers = [];
  object.traverse((m) => {
    if (m.name === '左翼' || m.name === '右翼') joints.push(m);
    if (m.morphTargetInfluences) feathers.push(m);
  });
  return {object,
    onRest() {
      for (const j of joints) j.rotation.set(0, 0, 0);
      for (const f of feathers) f.morphTargetInfluences.fill(0);
    },
  };
}
