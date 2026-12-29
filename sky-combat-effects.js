import * as T from 'three';
import { getSkySkill } from './sky-skills.js';
import { treasures } from './sky-treasures.js';
import { goldenPalm } from './martial/golden-palm.js';
import { jadeDragon } from './martial/jade-dragon.js';
import { treasureStrokes } from './martial/treasure-strokes.js';

const { sin, cos, min, max, PI } = Math;
const TAU = 2 * PI;
const V = () => new T.Vector3();
const white = new T.Color('#fffde2');
const gold = new T.Color('#ffb947');
const red = new T.Color('#f24336');
const jade = new T.Color('#5be8d0');
const ink = new T.Color('#952f20');
const colour = (id) => new T.Color(getSkySkill(id)?.color || '#5be8d0');

// Both scenes use the same world-space effects. Alpha varies along a blade
// or a spark. The solid tint survives daylight, the additive fringe glows
// against dark roofs. All active effects share these two draw calls.
function surface(scene, glow) {
  const capacity = 18432;
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(T.DynamicDrawUsage);
  const rgba = new T.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', pos);
  geo.setAttribute('color', rgba);
  const mat = new T.MeshBasicMaterial({
    transparent: true, side: T.DoubleSide, depthWrite: false, vertexColors: true,
    blending: glow ? T.AdditiveBlending : T.NormalBlending, toneMapped: false, fog: false,
  });
  mat.forceSinglePass = true;
  const mesh = new T.Mesh(geo, mat);
  mesh.name = glow ? '法术 · 灵光' : '法术 · 招式';
  mesh.renderOrder = glow ? 12 : 11;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.raycast = () => {};
  scene.add(mesh);
  let used = 0;
  function put(p, c, a) {
    pos.setXYZ(used, p.x, p.y, p.z);
    rgba.setXYZW(used++, c.r, c.g, c.b, a);
  }
  function quad(a, b, c, d, tint, start, end = start) {
    if (used + 6 > capacity) return;
    put(a, tint, start); put(b, tint, start); put(c, tint, end);
    put(c, tint, end); put(d, tint, end); put(a, tint, start);
  }
  function flush() {
    mesh.visible = used > 0;
    geo.setDrawRange(0, used);
    if (used) for (const attr of [pos, rgba]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, used * attr.itemSize);
      attr.needsUpdate = true;
    }
    used = 0;
  }
  return {
    quad, flush,
    get vertices(){return mesh.visible?geo.drawRange.count:0},
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

export function createSkyEffects(scene, camera) {
  const tint = surface(scene, false), glow = surface(scene, true);
  const events = [];
  let time = 0;
  function add(duration, draw) { events.push({ duration, draw, age: 0 }); }
  const edge = V(), eye = V(), right = V(), q0 = V(), q1 = V(), q2 = V(), q3 = V();
  function beam(a, b, width, c, alpha, tail = alpha, halo = true) {
    edge.subVectors(b, a).cross(eye.subVectors(camera.position, a));
    if (edge.lengthSq() < 0.000001) edge.copy(right);
    edge.setLength(width * 0.5);
    function strip(layer, v, w) {
      layer.quad(q0.copy(a).sub(edge), q1.copy(a).add(edge), q2.copy(b).add(edge), q3.copy(b).sub(edge), c, v, w);
    }
    strip(tint, alpha, tail);
    if (halo) {
      edge.multiplyScalar(3.7);
      strip(glow, alpha * 0.4, tail * 0.4);
    }
  }
  const r0 = V(), r1 = V(), r2 = V(), r3 = V();
  function polar(out, p, angle, radius, h) {
    return out.set(p.x + sin(angle) * radius, p.y + h, p.z + cos(angle) * radius);
  }
  function ring(p, r, width, y, c, alpha, start = 0, sweep = TAU, layer = tint) {
    const inner = max(0, r - width);
    const n = max(3, Math.ceil(56 * Math.abs(sweep) / TAU));
    polar(r0, p, start, inner, y);
    polar(r1, p, start, r, y);
    for (let i = 1; i <= n; i++) {
      const a = start + (i / n) * sweep;
      polar(r2, p, a, r, y);
      polar(r3, p, a, inner, y);
      layer.quad(r0, r1, r2, r3, c, alpha);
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
        z0.set(p.x + nx * w, 0.044, p.z + nz * w);
        z1.set(p.x - nx * w, 0.044, p.z - nz * w);
        z2.set(finish.x - nx * w, 0.044, finish.z - nz * w);
        z3.set(finish.x + nx * w, 0.044, finish.z + nz * w);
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
          beam(z0.copy(p).setY(0.047), polar(z1, p, a, r, 0.047), 0.095, red, 1);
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
    add(0.42, (t) => sparks(p, c, t, size));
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
  function bolt(from, to, c, t, alpha) {
    a.copy(from);
    for (let i = 1; i <= 14; i++) {
      b.copy(from).lerp(to, i / 14);
      if (i < 14) {
        const k = Math.floor(t * 26) * 19 + i * 17;
        b.x += sin(k * 6.64) * 0.38;
        b.y += cos(k * 4.2) * 0.19;
        b.z += sin(k * 1.4) * 0.31;
      }
      beam(a, b, 0.17, c, alpha * 0.8);
      beam(a, b, 0.052, white, alpha, alpha, false);
      a.copy(b);
    }
  }
  function wheels(from, to, t, c, alpha) {
    const yaw = Math.atan2(to.x - from.x, to.z - from.z);
    for (const s of [-1, 1]) {
      const u = max(0, min(1, t - (s > 0 ? 0.4 : 0)));
      tip.copy(from).lerp(to, u);
      const offset = s * (0.3 + 1.14 * sin(u * PI));
      tip.x += cos(yaw) * offset;
      tip.z -= sin(yaw) * offset;
      tip.y += 0.83 + 0.28 * sin(u * PI);
      for (let i = 0; i <= 24; i++) {
        const angle = (i / 24 + t * s) * TAU;
        const h = 0.55 * sin(angle), x = 0.55 * cos(angle);
        b.set(tip.x + x * cos(yaw) + h * 0.23 * s, tip.y + h, tip.z - x * sin(yaw));
        if (i) beam(a, b, 0.12, i % 4 ? c : gold, alpha);
        if (i % 3 === 0) {
          tail.copy(b);
          tail.x -= sin(yaw) * 1.25;
          tail.y += 0.56 + 0.18 * sin(i * 7);
          tail.z -= cos(yaw) * 1.25;
          beam(b, tail, 0.1, c, alpha, 0);
        }
        a.copy(b);
      }
    }
  }
  // Delay is measured by the same simulation clock as the impact. Links
  // are strike positions, never references into a mutable opponent roster.
  const special = treasures({add,beam,ring,polar,seal,bolt,sparks});
  let palm,dragon,details;
  const strokes={add,beam,ring,polar,tint,glow};
  function spell(id, from, to, delay, links = [], zones = null) {
    const p = from.clone(), q = to.clone(), c = colour(id);
    if(id==='rulai')return (palm??=goldenPalm(strokes))(getSkySkill(id),p,q);
    if(id==='xianglong')return (dragon??=jadeDragon(strokes))(getSkySkill(id),p,q);
    if(!zones)(details??=treasureStrokes(strokes)).cast(getSkySkill(id),p,q,delay,c);
    if(!['ziya','yang','palm','nezha','lei','yun'].includes(id)){
      special(id,p,q,delay,zones);
      return;
    }
    const targets = [q, ...links.map((v) => v.clone())];
    const duration = delay + 0.62;
    add(duration, (f) => {
      const age = f * duration, u = min(1, age / max(0.001, delay));
      const t = max(0, (age - delay) / 0.62);
      const fade = 1 - t;
      if (id === 'ziya') {
        const h = (1 - u * u) * 6 + 0.1;
        seal(q, 1.55 + u * 0.65, h, f * 1.3, c, fade);
        for (let i = 0; i < 8; i++) {
          polar(a, q, i * PI / 4 + f, 1.59, h);
          b.copy(a).y += 2.9;
          beam(a, b, 0.14, i % 2 ? white : c, fade, 0);
        }
      } else if (id === 'yang' || id === 'palm') {
        tail.copy(p).y += 1.38;
        tip.copy(q).y += 1.07;
        tip.lerp(tail, 1 - u);
        beam(tail, tip, id === 'yang' ? 0.28 : 0.16, c, fade * fade);
        beam(tail, tip, 0.072, white, fade * fade);
        for (let i = -1; i <= 1; i += 2) {
          a.copy(tail);
          for (let j = 1; j <= 18; j++) {
            const r = j / 18, v = sin(r * PI) * 0.36 * i;
            b.copy(tail).lerp(tip, r);
            b.y += v * cos(14 * (r - f));
            b.addScaledVector(right, v * sin(14 * (r - f)));
            beam(a, b, 0.061, c, fade * fade);
            a.copy(b);
          }
        }
      } else if (id === 'nezha') {
        wheels(p, q, age / max(0.14, delay), c, fade);
      } else if (id === 'lei') {
        for (let j = 0; j < targets.length; j++) {
          const at = targets[j];
          tip.copy(at).y += 0.96;
          if (j) tail.copy(targets[j - 1]).y += 1.06;
          else tail.copy(at).y += 10.2;
          tip.lerp(tail, 1 - u);
          bolt(tail, tip, c, age, fade * fade);
        }
      } else if (id === 'yun') {
        seal(q, 1.55 + t * 1.48, 0.08, -f * 2, gold, fade);
      }
      if (u === 1) {
        for (const at of targets) {
          ring(at, 0.46 + t * 2.68, 0.18 * fade, 0.07, c, fade);
          ring(at, 0.58 + t * 2.68, 0.39, 0.09, c, fade * 0.5, 0, TAU, glow);
          sparks(at, c, t, 1.8);
        }
      }
    });
  }
  function ward(p, remaining) {
    const alpha = min(1, remaining * 3.6);
    details?.ward(p,time,alpha);
    ring(p, 1.03, 0.068, 0.055, gold, 0.9 * alpha);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i <= 23; i++) {
        const t = i / 23, angle = j * PI / 2 - time * 2.8 + 3.2 * t;
        polar(b, p, angle, 0.73 + 0.41 * sin(PI * t), 0.14 + t * 1.72);
        if (i) beam(a, b, 0.068, j % 2 ? jade : gold, sin(PI * t) * 0.84 * alpha);
        a.copy(b);
      }
    }
  }
  // Yun's hostile effect rises from both rims of the annulus that was
  // marked. Its centre remains open so the safe area stays readable.
  function vortex({ origin, inner, radius }, delay) {
    const duration = delay + 0.58;
    add(duration, (f) => {
      const lift = min(1, f * duration / max(0.001, delay));
      const fade = 1 - max(0, (f * duration - delay) / 0.58);
      for (let i = 0; i < 8; i++) {
        const outside = i % 2 === 0;
        const sign = outside ? -1 : 1;
        const start = i * PI / 4 + sign * f * PI;
        for (let j = 0; j <= 26; j++) {
          const t = j / 26, h = (0.18 + 1.89 * t) * lift;
          const r = (outside ? radius : inner) + sign * 0.71 * t;
          polar(b, origin, start + t * 1.68, r, h);
          if (j) beam(a, b, 0.14, outside ? gold : jade, sin(t * PI) * fade);
          a.copy(b);
        }
      }
      ring(origin, radius, 0.19, 0.1, gold, fade);
      ring(origin, inner + 0.1, 0.1, 0.1, jade, fade);
    });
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
    time += dt;
    right.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    if (mark) warning(mark);
    if (shieldAt && remaining > 0) ward(shieldAt, remaining);
    for (let i = events.length - 1; i >= 0; i--) {
      const event = events[i];
      event.age += dt;
      if (event.age >= event.duration) events.splice(i, 1);
      else event.draw(event.age / event.duration);
    }
    tint.flush();
    glow.flush();
  }
  function clear() {
    events.length = 0;
    time = 0;
    tint.flush();
    glow.flush();
  }
  function dispose() {
    events.length = 0;
    tint.dispose();
    glow.dispose();
  }
  return { spell, burst, slash, dash, loot, vortex, update, clear, dispose,
    get status(){return {time,events:events.length,tint:tint.vertices,glow:glow.vertices}} };
}
