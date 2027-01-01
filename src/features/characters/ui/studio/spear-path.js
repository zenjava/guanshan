import * as T from 'three';
import { V, group, PI, clamp, sin, cos, smooth, min, max } from '../../rendering/human/sculpt.js';
import { chain } from '../../rendering/human/action-clips.js';
import { thrusts as beats } from '../../../equipment/domain/erlang-sequence.js';
import { erlangSpear } from '../../../equipment/domain/forms.js';

const tint = beats.map(b => b.color);
function ring(parent, r, w, color) {
  const mat = new T.MeshBasicMaterial({
    color,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide,
  });
  const g = new T.Mesh(new T.RingGeometry(r, r + w, 72), mat);
  parent.add(g);
  return g;
}
function strip(parent, length, color) {
  const p = new T.BufferAttribute(new Float32Array(length * 6), 3);
  const a = new T.BufferAttribute(new Float32Array(length * 8), 4);
  const g = new T.BufferGeometry();
  g.setAttribute('position', p);
  g.setAttribute('color', a);
  let idx = [];
  for (let i = 0; i < length - 1; i++) {
    let k = i * 2;
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  g.setIndex(idx);
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const o = new T.Mesh(g, mat);
  o.frustumCulled = false;
  o.renderOrder = 10;
  parent.add(o);
  const palette = tint.map(c => new T.Color(c)),
    pt = V();
  return (samples, progress, flag, start) => {
    o.visible = flag;
    if (!flag) return;
    for (let i = 0; i < length; i++) {
      const u = i / (length - 1),
        f = max(start, progress - u * 9),
        frame = Math.floor(f),
        frac = f - frame;
      const lead = samples[frame],
        tail = samples[min(frame + 1, 144)];
      const weight = 1 - u,
        alpha = weight * weight * smooth(progress - start, 0, 2);
      const c = palette[lead.beat];
      for (let j = 0; j < 2; j++) {
        pt.lerpVectors(lead[color[j]], tail[color[j]], frac);
        p.setXYZ(i * 2 + j, pt.x, pt.y, pt.z);
        a.setXYZW(i * 2 + j, c.r, c.g, c.b, alpha * (j ? 0.024 : 0.44));
      }
    }
    p.needsUpdate = true;
    a.needsUpdate = true;
  };
}
function star(parent, color) {
  const g = group(parent),
    v = [];
  for (let i = 0; i < 8; i++) {
    let a = (i * PI) / 4;
    for (let r of [0.044, i % 2 ? 0.081 : 0.116]) v.push(cos(a) * r, sin(a) * r, 0);
  }
  let mat = new T.LineBasicMaterial({
    color,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  let o = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(v, 3)), mat);
  g.add(o);
  g.renderOrder = 10;
  let b = ring(g, 0.043, 0.006, color),
    accent = ring(g, 0.069, 0.0017, color);
  let dot = new T.Mesh(
    new T.SphereGeometry(0.014, 10, 8),
    new T.MeshBasicMaterial({ color, toneMapped: false, depthWrite: false, depthTest: false })
  );
  g.add(dot);
  return (p, camera, delta) => {
    g.position.copy(p);
    g.quaternion.copy(camera.quaternion);
    const u = clamp(delta / 8, 0, 1),
      flash = delta < 0 ? 0 : 1 - u;
    g.scale.setScalar(1 + 0.62 * u);
    mat.opacity = flash;
    accent.material.opacity = flash * 0.65;
    b.material.opacity = (delta < 0 ? 0.29 : 0.87) * (1 - u);
  };
}
export function trajectory(scene) {
  const all = group(scene),
    paths = group(all),
    boots = group(scene);
  let samples = [],
    dots = [],
    lines = [];
  const ribbon = [strip(all, 38, ['tip', 'base']), strip(all, 38, ['left', 'hub']), strip(all, 38, ['right', 'hub'])];
  const feet = [0, 1].map(j => {
    let o = group(boots);
    for (let r of [0.086, 0.112]) {
      const el = ring(o, r, 0.004, j ? 0x8bdfcf : 0xeec383);
      el.rotation.x = -PI / 2;
    }
    o.scale.z = 1.4;
    return o;
  });
  function initialize(actor) {
    if (samples.length) return;
    for (let f = 0; f <= 144; f++) {
      const p = chain(f);
      actor.pose(p, f, { sample: true });
      const point = (x, y, z) => V(x, y, z).applyMatrix4(actor.weapon.matrixWorld);
      samples.push({
        tip: point(0, 0, erlangSpear.tip),
        base: point(0, 0, 1.334),
        hub: point(0, 0, 1.575),
        left: point(0, 0.144, 1.79),
        right: point(0, -0.144, 1.79),
        beat: beats.findIndex((b, j) => f < b.end || j === 3),
      });
    }
    for (let [j, b] of beats.entries()) {
      let mark = group(paths),
        draw = star(mark, tint[j]);
      let material = new T.LineBasicMaterial({
        color: tint[j],
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        toneMapped: false,
      });
      let geometry = new T.BufferGeometry().setFromPoints(samples.slice(b.start, b.end + 1).map(p => p.tip));
      let line = new T.Line(geometry, material);
      paths.add(line);
      dots.push({ mark, draw });
      lines.push(line);
    }
  }
  function update(actor, camera, f, combo, trail, steps, segment) {
    all.visible = combo && trail;
    boots.visible = steps;
    if (all.visible) {
      const j = beats.findIndex((b, i) => f < b.end || i === 3 || (f === segment.end && f === b.end));
      for (let [i, b] of beats.entries()) {
        let recent = f >= b.end && f - b.end < 6 && segment.start < b.end;
        let active = i === j;
        let op = recent ? 1 - (f - b.end) / 6 : active ? 1 : 0;
        const line = lines[i];
        line.visible = op > 0;
        const start = max(b.start, segment.start);
        line.geometry.setDrawRange(start - b.start, max(min(Math.floor(f), b.end) - start + 1, 0));
        line.material.opacity = op * 0.7;
        dots[i].mark.visible = active && f - b.contact < 8 && f - b.contact >= -12;
        dots[i].draw(samples[b.contact].tip, camera, f - b.contact);
      }
      for (const fn of ribbon) fn(samples, f, trail, segment.start);
    }
    if (steps) {
      feet.forEach((o, j) => {
        const val = actor.state.foot[j].y;
        o.position.copy(actor.at(actor.sides[j].foot));
        o.position.y = 0.003;
        o.rotation.y = (actor.state.heading || 0) + (actor.state.footYaw[j] * PI) / 180;
        for (let i = 0; i < 2; i++) o.children[i].material.opacity = (i ? 0.54 : 0.99) * (1 - smooth(val, 0.005, 0.06));
      });
    }
  }
  return { initialize, update, samples };
}
