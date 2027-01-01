import * as T from 'three';
import { sculpt } from './character-sculpt.js';
import { wukong } from './wukong.js';
import { thor } from './thor.js';
import { zoro } from './zoro.js';

const models = new Map();
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .64, metalness: .11 });

export function characterParts(id, distant = false) {
  const key = distant ? id + '-distant' : id;
  if (!models.has(key)) {
    const tools = sculpt({distant});
    ({ wukong, thor, zoro })[id](tools);
    const parts = tools.finish();
    parts.head.translate(0, -.031, 0);
    models.set(key, parts);
  }
  return models.get(key);
}

const armPart = /^(arm|elbow|hand)/;
export function attachCharacter(id, rig) {
  const joints = { hips: rig.hips, torso: rig.torso, chest: rig.chest, neck: rig.neck, head: rig.head };
  for (const limb of rig.limbs) {
    for (const part of ['leg', 'shin', 'foot', 'arm', 'elbow', 'hand']) joints[part + limb.s] = limb[part];
  }
  const accessories = {
    staff: rig.chest, hammer: rig.chest,
    scabbards: rig.hips, mainHilt: rig.hips, spareHilts: rig.hips,
    mouthBlade: rig.head, offBlade: joints.hand1,
  };
  const meshes = Object.entries(characterParts(id)).map(([part, geometry]) => {
    const mesh = new T.Mesh(geometry, material);
    const accessory = part === 'staff' || part === 'hammer';
    const blade = part === 'mouthBlade' || part === 'offBlade';
    const joint = accessories[part] ?? joints[part];
    mesh.castShadow = mesh.receiveShadow = true;
    joint.add(mesh);
    if (part === 'hammer') mesh.name = '雷神 · 背锤';
    if (accessory) {
      mesh.position.set(-.13, -.22, -.196);
      mesh.rotation.z = part === 'staff' ? -.48 : .75;
    }
    if (part === 'mouthBlade') {
      mesh.position.set(.109, .009, .111);
      mesh.rotation.z = -Math.PI / 2;
    } else if (part === 'offBlade') {
      mesh.position.set(-.014, -.067, .024);
      mesh.rotation.x = -1.13;
    }
    return { part, mesh, arm: armPart.test(part) || part === 'offBlade', accessory, blade };
  });
  function setVisible(show, first, unarmed, casting, swordDrawn, dressed = false) {
    for (const { part, mesh, arm, accessory, blade } of meshes) {
      mesh.visible = show && (!dressed || accessory || blade) && (!first || arm) && (!accessory || unarmed) && (!blade || casting) &&
        (part !== 'mainHilt' || (!casting && !swordDrawn)) && (part !== 'spareHilts' || !casting);
    }
  }
  let charged;
  setVisible.stormGlow = power => {
    if (power && !charged) {
      charged = material.clone();
      charged.emissive.setHex(0x187eff);
    }
    if (charged) charged.emissiveIntensity = power;
    for (const {mesh} of meshes) mesh.material = power ? charged : material;
  };
  return setVisible;
}

export { material as characterMaterial };
