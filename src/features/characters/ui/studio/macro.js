import * as T from 'three';
import { V, D, group, loft, batch, ring, colors } from '../../rendering/human/sculpt.js';
import { hand } from '../../rendering/human/digits.js';
import erlang from '../../../equipment/rendering/armoury/erlang.js';
import { sculpt } from '../../../equipment/rendering/equipment-models.js';
import { measureWeb } from './commissure.js';

function attachStaff(l) {
  // The wrist-local shaft passes through (38, -66, 0) mm at 15 degrees.
  // This is the actual right-hand grip on the playable weapon.
  const pole = erlang(sculpt());
  pole.rotation.x = 15 * D;
  pole.position.copy(V(0.038, -0.066, 0).add(V(0, 0, -l.rodCenter).applyQuaternion(pole.quaternion)));
  for (const mesh of pole.children) mesh.material = mesh.material.clone();
  l.wrist.add(pole);
  return pole;
}

export function macro(app) {
  const wrist = new T.Bone(),
    bones = [wrist];
  wrist.name = '右腕';
  app.scene.add(wrist);
  function bone(p, name, ...coords) {
    let o = new T.Bone();
    o.name = name;
    o.position.set(...coords);
    p.add(o);
    bones.push(o);
    return o;
  }
  const l = { s: -1, wrist, rodCenter: -0.169 };
  hand(bone, l, { id: 3 });
  const cuff = group(wrist);
  cuff.name = '右手袖口';
  loft(
    cuff,
    0x3b3130,
    [
      [0.003, 0.02, 0.026],
      [0.008, 0.028, 0.036],
      [0.025, 0.029, 0.037],
      [0.07, 0.031, 0.042],
      [0.127, 0.045, 0.044],
      [0.28, 0.055, 0.05],
    ],
    'leather',
    0.0004
  );
  for (let j = 0; j < 2; j++)
    ring(cuff, j ? 0x648192 : colors.brass, 0, 0.011 + 0.011 * j, 0, 0.029, 0.0365, 0.0017, 'steel');
  loft(
    cuff,
    0x183654,
    [
      [0.029, 0.028, 0.039],
      [0.039, 0.03, 0.041],
      [0.078, 0.034, 0.045],
      [0.186, 0.046, 0.055],
      [0.35, 0.064, 0.068],
    ],
    'silk',
    0.00086
  );
  batch(cuff);
  wrist.rotation.set(0, Math.PI * 0.5, Math.PI, 'YXZ');
  wrist.position.y = 1;
  wrist.updateMatrixWorld(true);

  const material = l.skin.material;
  const cut = [new T.Plane(V(-1, 0, 0), 0.054)];
  let web, pole, neutral;
  function display(plain, section, shaft) {
    if (plain) neutral ??= new T.MeshStandardMaterial({ color: 0xceac91, roughness: 0.64, metalness: 0.035 });
    const mat = plain ? neutral : material;
    l.skin.material = mat;
    app.render.localClippingEnabled = section;
    if (section) web ??= measureWeb(l);
    if (web) web.section.visible = section;
    if (!!mat.clippingPlanes !== section) {
      mat.clippingPlanes = section ? cut : null;
      mat.clipShadows = section;
      mat.side = section ? T.DoubleSide : T.FrontSide;
      mat.needsUpdate = true;
    }
    if (shaft !== 2) pole ??= attachStaff(l);
    if (!pole) return;
    pole.visible = shaft !== 2;
    const translucent = shaft === 1;
    for (const mesh of pole.children) {
      const m = mesh.material;
      if (m.transparent === translucent) continue;
      m.transparent = translucent;
      m.opacity = translucent ? 0.224 : 1;
      m.depthWrite = mesh.castShadow = !translucent;
      m.needsUpdate = true;
    }
  }
  return {
    ...l,
    root: wrist,
    bones,
    at: o => o.getWorldPosition(V()),
    l,
    display,
    get web() {
      return web;
    },
    get pole() {
      return pole;
    },
    release() {
      display(false, false, 2);
    },
  };
}
