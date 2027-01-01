import { Matrix4, SkinnedMesh } from 'three';
import { buildVisitor } from '../../player/rendering/walker-visitor.js';
import { createBodyView } from '../../player/rendering/first-person.js';
import { loom, brocade } from '../../sky/rendering/sky-deity-craft.js';
import { dress } from '../../sky/rendering/sky-deity-robes.js';
import { regalia } from '../../sky/rendering/sky-deity-regalia.js';
import { fitPortrait, portrait } from '../../sky/rendering/sky-deity-portrait.js';
import { regent } from '../../sky/rendering/sky-deity-palette.js';

export function attachYangJian(rig) {
  const kit = regent('yang');
  const { mesh: source } = buildVisitor(bind => {
    const parts = loom(bind);
    dress(parts, kit);
    regalia(parts, kit, false);
    return portrait(parts, kit);
  });
  fitPortrait(source, kit);
  const fabric = source.material[0];
  brocade(fabric.map, kit);
  fabric.roughness = .821;
  const armour = source.material[2];
  armour.roughness = .545;
  armour.bumpMap = fabric.map;
  armour.bumpScale = .00042;

  // Both outfits use the same standing bind pose in metres. Remap the
  // ornaments to their nearest walking joint and the finger chains to the
  // walking grip, then let the existing gait and weapon IK move the mesh.
  const skeleton = rig.mesh.skeleton;
  const joints = new Map(skeleton.bones.map((bone, index) => [bone.name, index]));
  const remap = source.skeleton.bones.map(bone => {
    const digit = /^(指节|指) (-?1) /.exec(bone.name);
    if (digit) return joints.get((digit[1] === '指节' ? 'Fingertips ' : 'Knuckles ') + digit[2]);
    while (bone && !joints.has(bone.name)) bone = bone.parent;
    return joints.get(bone?.name) ?? 0;
  });
  const indices = source.geometry.attributes.skinIndex;
  for (let i = 0; i < indices.array.length; i++) indices.array[i] = remap[indices.array[i]];
  const mesh = new SkinnedMesh(source.geometry, source.material);
  mesh.name = '封神 · 杨戬 · 可操控角色';
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.bind(skeleton, new Matrix4());
  rig.mesh.add(mesh);
  source.skeleton.dispose();
  const bodyView = createBodyView();
  return (visible, firstPerson, unarmed, casting, drawn, dressed) => {
    mesh.visible = visible && !dressed;
    if (mesh.visible) bodyView(mesh, firstPerson);
  };
}
