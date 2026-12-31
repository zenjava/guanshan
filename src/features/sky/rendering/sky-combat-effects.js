import * as T from 'three';
import { BREEZE_PALM, getSkySkill } from '../../skills/storage/sky-skills.js';
import { treasures } from './sky-treasures.js';
import { createTimeline, spellCue } from '../../skills/application/timeline.js';
import { profile, surface } from '../../skills/rendering/strokes.js';
import { createAccents } from '../../skills/rendering/accents.js';

const { sin, cos, min, max, PI } = Math;
const TAU = 2 * PI;
const V = () => new T.Vector3();
const white = new T.Color('#fffde2');
const gold = new T.Color('#ffb947');
const red = new T.Color('#f24336');
const jade = new T.Color('#5be8d0');
const ink = new T.Color('#952f20');

export function createSkyEffects(scene, camera) {
  const tint = surface(scene, false), glow = surface(scene, true);
  const timeline = createTimeline(), { add } = timeline;
  let time = 0;
  const edge = V(), eye = V(), right = V(), up = V(), q0 = V(), q1 = V(), q2 = V(), q3 = V();
  function beam(a, b, width, c, alpha, tail = alpha, halo = true) {
    if (width <= 0 || (alpha <= .0001 && tail <= .0001)) return;
    edge.subVectors(b, a).cross(eye.subVectors(camera.position, a));
    if (edge.lengthSq() < 0.000001) edge.copy(right);
    edge.setLength(width * 0.5);
    tint.quad(q0.copy(a).sub(edge), q1.copy(a).add(edge), q2.copy(b).add(edge), q3.copy(b).sub(edge), c, alpha, tail, profile.ribbon);
    if (halo) {
      edge.multiplyScalar(5.1);
      glow.quad(q0.copy(a).sub(edge), q1.copy(a).add(edge), q2.copy(b).add(edge), q3.copy(b).sub(edge), c, alpha * .48, tail * .48, profile.fringe);
    }
  }
  const r0 = V(), r1 = V(), r2 = V(), r3 = V();
  function polar(out, p, angle, radius, h) {
    return out.set(p.x + sin(angle) * radius, p.y + h, p.z + cos(angle) * radius);
  }
  function ring(p, r, width, y, c, alpha, start = 0, sweep = TAU, layer = tint) {
    if (alpha <= .0001 || width <= 0 || r <= 0 || !sweep) return;
    const inner = max(0, r - width);
    const n = max(3, Math.ceil(56 * Math.abs(sweep) / TAU));
    polar(r0, p, start, inner, y);
    polar(r1, p, start, r, y);
    for (let i = 1; i <= n; i++) {
      const a = start + (i / n) * sweep;
      polar(r2, p, a, r, y);
      polar(r3, p, a, inner, y);
      layer.quad(r0, r1, r2, r3, c, alpha, alpha, layer === glow ? profile.fringe : profile.solid);
      r0.copy(r3);
      r1.copy(r2);
    }
  }
  function seal(p, r, h, angle, c, alpha) {
    ring(p, r, r * 0.036, h, c, alpha);
    ring(p, r * 0.69, r * 0.02, h, c, alpha);
    for (let i = 0; i < 8; i++) {
      const a = angle + i * PI / 4;
      for (let j = 0; j < 3; j++) {
        const radius = r * (0.765 + j * 0.073);
        const split = (i >> j) & 1;
        ring(p, radius, r * 0.038, h, c, alpha, a - 0.185, split ? 0.146 : 0.37);
        if (split) ring(p, radius, r * 0.038, h, c, alpha, a + 0.039, 0.146);
      }
    }
  }
  // Geometry here and hit tests in sky-combat consume the exact same zones.
  // Filled area shows the whole risk. The moving edge counts down to impact.
  const z0 = V(), z1 = V(), z2 = V(), z3 = V();
  function warning({ zones, progress: f, color, from, melee }) {
    const pulse = 0.68 + 0.31 * sin(f * PI * 5) ** 2;
    if (!melee) {
      for (let i = 0; i < 3; i++) {
        const angle = i * TAU / 3 + f * 4.2;
        ring(from, 0.98 - 0.32 * f, 0.065, 0.15 + f * 1.62, color, 0.83, angle, 1.67);
        ring(from, 1.08 - 0.32 * f, 0.18, 0.15 + f * 1.62, color, 0.46, angle, 1.67, glow);
      }
    }
    for (const z of zones) {
      const p = z.origin;
      if (z.kind === 'line') {
        const finish = z.end;
        const nx = (finish.z - p.z) / z.length, nz = -(finish.x - p.x) / z.length;
        const w = z.width;
        z0.set(p.x + nx * w, p.y + 0.044, p.z + nz * w);
        z1.set(p.x - nx * w, p.y + 0.044, p.z - nz * w);
        z2.set(finish.x - nx * w, finish.y + 0.044, finish.z - nz * w);
        z3.set(finish.x + nx * w, finish.y + 0.044, finish.z + nz * w);
        tint.quad(z0, z1, z2, z3, red, 0.21 + f * 0.16);
        beam(z0, z3, 0.105, red, 1);
        beam(z1, z2, 0.105, red, 1);
        beam(z2, z3, 0.07, red, 1);
        beam(z0.lerp(z3, f), z1.lerp(z2, f), 0.14, white, pulse);
        continue;
      }
      const start = z.start || 0, sweep = z.sweep || TAU;
      const r = z.radius, inner = z.inner || 0;
      ring(p, r, r - inner, 0.035, red, 0.19 + 0.15 * f, start, sweep);
      ring(p, r, 0.115, 0.047, red, 1, start, sweep);
      if (inner) ring(p, inner + 0.115, 0.115, 0.047, red, 1);
      ring(p, inner + (r - inner) * f, 0.086, 0.055, white, pulse, start, sweep);
      ring(p, r - 0.14, 0.052, 0.058, color, 0.96, start, sweep * f);
      if (z.kind === 'fan') {
        for (const a of [start, start + sweep]) {
          beam(polar(z0,p,a,0,.047), polar(z1,p,a,r,.047), 0.095, red, 1);
        }
      }
    }
  }
  const a = V(), b = V(), tip = V(), tail = V();
  function sparks(p, c, t, strength) {
    for (let i = 0; i < 18; i++) {
      const angle = i * 2.399 + p.x;
      const dist = (0.68 + 0.56 * sin(i * 37)) * strength;
      const lift = (2.7 + 1.7 * cos(i * 13)) * strength;
      const u = max(0, t - 0.11);
      polar(a, p, angle, dist * u, 0.75 + lift * u - 3.6 * u * u);
      polar(b, p, angle, dist * t, 0.75 + lift * t - 3.6 * t * t);
      if (b.y >= p.y) beam(a, b, 0.036 * strength, i % 3 ? c : white, 0, 1 - t);
    }
  }
  function burst(at, color, size = 1) {
    const p = at.clone(), c = new T.Color(color);
    add(0.42, (t) => {
      accents.contact(p, c, t, size);
      sparks(p, c, t, size);
    });
  }
  function slash(at, heading, radius, color, side = 1) {
    const p = at.clone(), c = new T.Color(color);
    add(0.28, (t) => {
      const lead = heading + side * (t * 1.85 - 0.24);
      for (let i = 0; i <= 27; i++) {
        const f = i / 27;
        const angle = lead - side * (1.95 * (1 - f));
        const width = sin(f * PI) * 0.42;
        const h = 1.03 + side * (0.5 - f) * 0.86;
        polar(a, p, angle, radius - width, h);
        polar(b, p, angle, radius, h);
        if (i) {
          tint.quad(tail, tip, b, a, c, (1 - t) * 0.73);
          beam(tip, b, 0.052, white, (1 - t) * sin(f * PI));
        }
        tail.copy(a);
        tip.copy(b);
      }
    });
  }
  function dash(from, to) {
    const p = from.clone(), q = to.clone();
    add(0.42, (t) => {
      ring(p, 0.5 + t, 0.073, 0.05, jade, 1 - t);
      for (let i = 0; i < 7; i++) {
        const angle = i * 2.4;
        polar(a, p, angle, 0.38, 0.35 + 0.16 * i).lerp(q, t * t);
        polar(b, p, angle, 0.28, 0.3).lerp(q, min(1, t * 1.9));
        b.y += 0.24 + 0.16 * i;
        beam(a, b, 0.072, i % 2 ? white : jade, 0, (1 - t) * 0.77);
      }
    });
  }
  const models = [];
  const strokes = { add, beam, ring, polar, tint, glow, camera, right, up, scene, models };
  const accents = createAccents(strokes);
  const special = treasures(strokes);
  // Keep one immutable set of source/target points for all layers of the
  // cast. Moving rides and outdoor targets transform the whole frame.
  function spell(id, from, to, delay, links = [], zones = null) {
    const skill = id === 'palm' ? BREEZE_PALM : getSkySkill(id);
    if (!skill) return;
    const p = from.clone(), q = to.clone(), arcs = links.map(v => v.clone());
    const cue = spellCue(skill, delay, !!zones);
    timeline.stage(cue, () => special.cast(skill, p, q, cue, zones, arcs),
      accents.compose(skill, p, q, arcs, zones));
  }
  function ward(p, remaining) {
    special.ward(p, time, remaining);
  }
  function loot(at, color) {
    const p = at.clone(), c = new T.Color(color);
    add(1.14, (t) => {
      const w = 0.12 + 0.37 * min(1, t * 3.4);
      const h = 0.65 + 1.56 * (1 - (1 - t) ** 3);
      const alpha = min(1, t * 9);
      const point = (out, x, y) => out.copy(p).setY(h + y).addScaledVector(right, x);
      seal(p, 1.15, 0.1, t * PI, c, alpha);
      tint.quad(point(z0, -w, -0.36), point(z1, w, -0.36), point(z2, w, 0.36), point(z3, -w, 0.36), white, alpha);
      for (const sign of [-1, 1]) {
        beam(point(a, w * sign, -0.47), point(b, w * sign, 0.47), 0.105, gold, alpha);
        beam(point(a, w * sign, -0.35), point(b, w * sign, 0.35), 0.073, ink, alpha, alpha, false);
      }
      for (let i = -2; i <= 2; i++) {
        const x = i * w * 0.27;
        beam(point(a, x, 0.24), point(b, x, -0.19 + 0.06 * sin(8 * i)), 0.034, ink, alpha, alpha, false);
      }
    });
  }
  function update(dt, mark, shieldAt, remaining) {
    for (const model of models) model.reset();
    time += dt;
    right.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    up.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    if (mark) warning(mark);
    if (shieldAt && remaining > 0) ward(shieldAt, remaining);
    timeline.update(dt);
    tint.flush();
    glow.flush();
  }
  function clear() {
    for (const model of models) model.reset();
    timeline.clear();
    time = 0;
    tint.flush();
    glow.flush();
  }
  function dispose() {
    for (const model of models) model.dispose();
    models.length=0;
    special.dispose();
    timeline.clear();
    tint.dispose();
    glow.dispose();
  }
  return { spell, burst, slash, dash, loot, update, clear, dispose,
    vortex(zone, delay) { spell('yun', zone.origin, zone.origin, delay, [], [zone]); },
    substep: timeline.substep,
    get status() {
      return {
        time, events: timeline.count, cue: timeline.current, dragon: models.find(m=>m.id==='xianglong')?.snapshot(),
        tint: tint.vertices, glow: glow.vertices,
        droppedQuads: tint.droppedQuads + glow.droppedQuads,
      };
    },
  };
}
