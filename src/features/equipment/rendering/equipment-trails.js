import * as T from 'three';
import { makeArrow } from './equipment-models.js';

const V = (...a) => new T.Vector3(...a);
const axis = V(0, 0, 1),
  up = V(0, 1, 0);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

function radial() {
  const size = 64,
    pixels = new Uint8Array(size * size * 4);
  for (let x = 0; x < size; x++)
    for (let y = 0; y < size; y++) {
      const r = Math.hypot(x - 31.5, y - 31.5) / 32;
      pixels.set([255, 245, 228, Math.round(255 * Math.max(0, 1 - r) ** 2.8)], 4 * (x + y * size));
    }
  const map = new T.DataTexture(pixels, size, size);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}
const clear = { transparent: true, depthWrite: false, toneMapped: false };
const brighten = { ...clear, blending: T.AdditiveBlending };
const luminous = (color, additive = false) =>
  new T.MeshBasicMaterial({ ...(additive ? brighten : clear), color });
const axes = V(),
  scratch = V();

function gradient() {
  const g = new T.CylinderGeometry(1, 0.015, 1, 8, 10, true);
  const uv = g.getAttribute('uv'),
    rgba = [];
  for (let i = 0; i < uv.count; i++) {
    const t = uv.getY(i);
    rgba.push(1, 0.54 + 0.33 * t, 0.21 + 0.36 * t, 0.08 + 0.92 * t * t);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(rgba, 4));
  return g;
}

// A pooled 3D body, two tapered motion trails, and a brief pressure puff.
// Alpha-only meshes never overwrite the depth texture used by the sight.
export function makeTrails(scene, camera) {
  const world = new T.Group();
  world.name = '林间 · 在途箭矢和曳光';
  scene.add(world);
  const pool = [],
    gradientTube = gradient(),
    spriteMap = radial();
  const copper = new T.CapsuleGeometry(1, 2.52, 4, 10).rotateX(Math.PI / 2);
  const fleck = new T.IcosahedronGeometry(1, 0);
  const muzzle = new T.OctahedronGeometry(1, 0);
  function sprite(col) {
    return new T.Sprite(new T.SpriteMaterial({ ...brighten, map: spriteMap, color: col }));
  }
  function newSlot(bow) {
    const root = new T.Group(),
      body = bow ? makeArrow() : new T.Mesh(copper, luminous(0xffd37a));
    const glow = sprite(0xffbf68),
      flash = sprite(0xffbb5f);
    const flame = new T.Mesh(muzzle, luminous(0xffdf94, true));
    const wake = new T.Mesh(gradientTube, new T.MeshBasicMaterial({ ...brighten, vertexColors: true }));
    const core = new T.Mesh(gradientTube, new T.MeshBasicMaterial({ ...clear, vertexColors: true }));
    const dust = new T.Group(),
      dustMat = luminous(0xeecda2);
    for (let i = 0; i < 8; i++) {
      const s = new T.Mesh(fleck, dustMat);
      s.userData.offset = V(Math.sin(i * 1.92), 0.163 + Math.cos(i * 2.62), Math.cos(i * 4.21));
      dust.add(s);
    }
    root.name = bow ? '竹羽箭 · 飞行' : '曳光 · 飞行';
    body.name = bow ? '箭矢' : '可见弹体';
    core.name = '弹迹';
    wake.name = '光晕';
    body.renderOrder = 14;
    core.renderOrder = 13;
    wake.renderOrder = 12;
    glow.renderOrder = 15;
    if (bow)
      body.traverse((o) => {
        if (o.isMesh) o.castShadow = false;
      });
    root.add(body, wake, core, glow, flash, flame, dust);
    world.add(root);
    const slot = { root, body, bow, flash, flame, glow, core, wake, dust, dustMat, busy: false, fade: 0 };
    pool.push(slot);
    return slot;
  }
  function begin(p) {
    const bow = p.kind === 'bow';
    const slot = pool.find((s) => s.bow === bow && !s.busy) || newSlot(bow);
    slot.busy = slot.root.visible = slot.body.visible = true;
    slot.dust.visible = false;
    slot.fade = -1;
    slot.flash.visible = slot.flame.visible = !bow;
    slot.flash.position.copy(p.start);
    slot.flame.position.copy(p.start).addScaledVector(p.dir, 0.079);
    slot.flame.quaternion.setFromUnitVectors(axis, p.dir);
    slot.body.visible = bow;
    slot.core.visible = slot.wake.visible = slot.glow.visible = false;
    p.visual = slot;
    pose(p);
  }
  function pose(p) {
    const { body, glow, core, wake, flame, flash, bow } = p.visual;
    const a = p.position;
    const d = a.distanceTo(camera.position),
      f = (Math.max(2, camera.fov) * Math.PI) / 360;
    // Preserve a legible specular glint in the distance without inflating collisions.
    const metre = (2 * d * Math.tan(f)) / (typeof innerHeight === 'number' ? innerHeight : 720);
    const r = clamp(
      metre * (bow ? 1.22 : 1.98),
      bow ? 0.0058 : p.kind === 'sniper' ? 0.0032 : 0.013,
      bow ? 0.042 : 0.076,
    );
    if (!bow) {
      const flare = clamp(1 - p.elapsed / 0.091, 0, 1);
      flash.visible = flame.visible = flare > 0;
      if (flare) {
        const lens = Math.tan(f) * 2 * camera.position.distanceTo(p.start);
        const size = Math.min(
          (0.48 + 0.42 * flare) * clamp(camera.fov / 37, 0.16, 1),
          lens * (p.kind === 'sniper' ? 0.115 : 0.26),
        );
        flash.scale.setScalar(size);
        flash.material.opacity = (camera.fov < 27 ? 0.47 : 0.91) * flare;
        flame.material.opacity = 0.79 * flare;
        flame.scale.set(0.064 * flare, 0.052 * flare, 0.164 * flare);
        if (p.kind === 'sniper') flame.scale.multiplyScalar(Math.min(1, lens * 0.95));
      }
    }
    const active = p.distance > 0.035;
    body.visible = bow || active;
    body.quaternion.setFromUnitVectors(axis, p.tangent);
    body.position.copy(a);
    if (bow) body.position.addScaledVector(p.tangent, -0.786);
    else {
      body.position.addScaledVector(p.tangent, -1.7 * r);
      body.scale.setScalar(r);
    }
    glow.visible = core.visible = wake.visible = active;
    if (!active) return;
    glow.position.copy(a).addScaledVector(p.tangent, bow ? -0.025 : -r);
    glow.scale.setScalar(r * (bow ? 12 : 15));
    glow.material.opacity = bow ? 0.53 : 0.94;
    const tail = Math.min(p.distance, bow ? 1.13 : p.kind === 'sniper' ? 3.44 : 2.87);
    p.at(p.distance - tail, scratch);
    const length = axes.subVectors(a, scratch).length();
    axes.normalize();
    for (const part of [core, wake]) {
      part.position.lerpVectors(a, scratch, 0.5);
      part.quaternion.setFromUnitVectors(up, axes);
      const radius = part === core ? r * 0.86 : r * (bow ? 2.3 : 3.9);
      part.scale.set(radius, length, radius);
      part.material.opacity = (bow ? 0.47 : 0.97) * (part === core ? 1 : 0.32);
    }
  }
  function finish(p, showDust) {
    const s = p.visual;
    s.body.visible = s.glow.visible = s.flash.visible = s.flame.visible = false;
    if (!showDust && !s.wake.visible) {
      s.root.visible = s.busy = false;
      return;
    }
    s.fade = 0;
    s.dust.visible = showDust;
    if (showDust) {
      s.dust.position.copy(p.position);
      for (const elem of s.dust.children) {
        elem.position.set(0, 0, 0);
        elem.scale.setScalar(0.011);
      }
    }
  }
  function update(dt) {
    for (const s of pool) {
      if (!s.busy || s.fade < 0) continue;
      s.fade += dt;
      const q = Math.max(0, 1 - s.fade / 0.088);
      s.core.material.opacity = (s.bow ? 0.35 : 0.83) * q;
      s.wake.material.opacity = 0.28 * q;
      const t = s.fade / 0.254;
      if (t >= 1 || (!s.dust.visible && !q)) {
        s.root.visible = s.busy = false;
        continue;
      }
      s.dustMat.opacity = 0.88 * (1 - t);
      for (const o of s.dust.children) {
        o.position.copy(o.userData.offset).multiplyScalar(t * 0.21);
        o.position.y += 0.097 * t - 0.149 * t * t;
        o.scale.setScalar(0.015 * (1 - t * 0.59));
      }
    }
  }
  function reset() {
    for (const s of pool) s.root.visible = s.busy = false;
  }
  function dispose() {
    reset();
    world.removeFromParent();
    spriteMap.dispose();
    const geometry = new Set([gradientTube, copper, fleck, muzzle]);
    for (const s of pool) {
      if (s.bow)
        s.body.traverse((o) => {
          if (o.isMesh) geometry.add(o.geometry);
        });
      else s.body.material.dispose();
      for (const p of [s.glow, s.flash, s.flame, s.wake, s.core]) p.material.dispose();
      s.dustMat.dispose();
    }
    for (const g of geometry) g.dispose();
  }
  return { begin, pose, finish, update, reset, dispose };
}
