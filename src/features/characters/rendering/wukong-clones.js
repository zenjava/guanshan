import * as T from 'three';
import { cloneCount } from '../domain/characters.js';
import { characterMaterial, characterParts } from './character-models.js';

export function wukongCloneMeshes(scene) {
  const root = new T.Group(), rig = new T.Group(), joints = {};
  root.name = '毫毛分身';
  function joint(part, parent, x, y, z = 0) {
    const node = new T.Object3D();
    parent.add(node);
    node.position.set(x, y, z);
    joints[part] = node;
    return node;
  }
  const hips = joint('hips', rig, 0, .927);
  const torso = joint('torso', hips, 0, .078);
  const chest = joint('chest', torso, 0, .211);
  const neck = joint('neck', chest, 0, .222);
  joint('head', neck, 0, .089);
  for (const s of [-1, 1]) {
    const leg = joint('leg' + s, hips, .092 * s, 0);
    const shin = joint('shin' + s, leg, 0, -.426);
    joint('foot' + s, shin, 0, -.418);
    const arm = joint('arm' + s, chest, .188 * s, .166);
    const elbow = joint('elbow' + s, arm, .047 * s, -.284);
    joint('hand' + s, elbow, .011 * s, -.248);
  }
  const weapon = joint('staff', joints['hand-1'], 0, -.058, .036);
  const tint = new T.Color();
  const meshes = Object.entries(characterParts('wukong', true)).map(([part, geometry]) => {
    const mesh = new T.InstancedMesh(geometry, characterMaterial, cloneCount);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    for (let i = 0; i < cloneCount; i++) mesh.setColorAt(i, tint.setRGB(.84, .92 + .016 * (i % 5), .99));
    root.add(mesh);
    return [joints[part], mesh];
  });
  scene.add(root);
  return {
    dispose() {
      root.removeFromParent();
      for (const [, mesh] of meshes) mesh.dispose();
    },
    update(clones, age) {
      root.visible = clones.length > 0;
      clones.forEach(({ p, yaw, stride, moving, swing }, i) => {
        const strike = Math.max(0, 1 - Math.abs(swing - .17) / .28);
        const scale = Math.min(1, .60 + age * 2.25) * (.865 + .027 * (i % 4));
        rig.position.copy(p);
        rig.rotation.y = yaw;
        rig.scale.setScalar(scale);
        hips.position.y = .927 + moving * .038 * Math.abs(Math.sin(stride));
        chest.rotation.set(.08 * moving + .28 * strike, -.56 * strike, .07 * Math.sin(stride) * moving);
        for (const s of [-1, 1]) {
          const step = s * Math.sin(stride) * moving;
          joints['leg' + s].rotation.x = .64 * step;
          joints['shin' + s].rotation.x = .46 * Math.max(0, -step);
          joints['foot' + s].rotation.x = -.26 * step;
          joints['arm' + s].rotation.set(-.12 - .41 * step - (s < 0 ? 1.57 : .52) * strike, 0, s * .116);
          joints['elbow' + s].rotation.x = -.25 - .37 * strike;
        }
        weapon.rotation.set(1.26 - .39 * strike, 0, -.22 - 1.24 * strike);
        rig.updateMatrixWorld(true);
        for (const [joint, mesh] of meshes) mesh.setMatrixAt(i, joint.matrixWorld);
      });
      for (const [, mesh] of meshes) {
        mesh.count = clones.length;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
