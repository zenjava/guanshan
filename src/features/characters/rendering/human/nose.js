import * as T from 'three';
import { V, surface, smooth, lerp, TAU, sin, cos, abs, max } from './sculpt.js';
import { unit, piece, skinMaterial, colors, skinmap, gauss as G, makeGrid, bindMorphs, warp } from './face-surface.js';
const low = 83,
  wide = 124,
  high = 167,
  edge = 17,
  mid = 7,
  step = 3;
export const noseCut = (i, j) => j >= low && j < high && i >= -(j >= wide ? mid : edge) && i < (j >= wide ? mid : edge);
const fu = 7 + 1 / 3,
  fv = 94,
  rx = 3,
  ry = 2 + 1 / 3;
export function nose(p, sample) {
  const main = unit(p, '鼻部'),
    bridge = unit(main, '鼻梁与鼻尖'),
    wings = unit(main, '两侧鼻翼'),
    depth = unit(main, '鼻孔和鼻小柱');
  // Refit a square ring around each aperture to an ellipse, then reuse its
  // boundary positions for the lining. The holes remain open in profile.
  function coord(u, v) {
    const x = abs(u),
      sign = u >= 0 ? 1 : -1;
    let dx = (x - fu) / rx,
      dy = (v - fv) / ry,
      d = max(abs(dx), abs(dy));
    let scale = lerp(d / (Math.hypot(dx, dy) || 1), 1, smooth(d, 1, 2.26));
    const hole = 1 - smooth(d, 0.9, 2.21);
    const col = sign * (fu + dx * scale * rx);
    const j = fv + dy * scale * ry + hole * dx * 0.69;
    const boundary = x >= edge - 0.00001 || v <= low + 0.001 || v >= high - 0.001 || (v >= wide && x >= mid - 0.001);
    let [px, py, pz, tx, ty] = (boundary ? sample.uv : sample.at)(col, j);
    let noseBulb = G(x, 5.8) * G(v - 105.4, 7.6),
      ala = G(x - 10, 3.01) * G(v - 99, 5.22);
    let alarGroove = G(x - 14.1, 1.6) * G(v - 98, 6.1);
    let weight = smooth(edge - x, 0, 3) * smooth(v - low, 0, 6) * smooth(125 - v, 0, 14);
    const crease = G(d - 1.17, 0.36);
    pz +=
      weight *
      (0.0009 * noseBulb +
        0.00118 * ala -
        0.00145 * alarGroove +
        0.00111 * crease +
        0.00133 * G(x, 2.2) * G(v - 91, 4.4));
    py -= weight * (0.00083 * G(x, 3.78) * G(v - 96, 6.2) + 0.00062 * G(x - 9, 2.97) * G(v - 94, 3.9));
    let flare = weight * (0.18 * G(x - 7, 5.4) * G(v - 94, 6) + 0.91 * G(x - 9, 4.36) * G(v - 98, 6.35));
    const shade = 1 - weight * (0.24 * alarGroove + 0.27 * G(d - 1, 0.35) + 0.115 * G(v - 91, 2.52) * G(x - 8, 5));
    return [px, py, pz, tx, ty, shade, shade - 0.04 * ala, shade - 0.032 * ala, [sign, flare, noseBulb]];
  }
  const loops = [[], []];
  const grid = makeGrid(
    edge * 2 * step,
    (high - low) * step,
    (_u, _v, i, j) => {
      const u = i / step - edge,
        v = j / step + low;
      let dx = (abs(u) - fu) / rx,
        dy = (v - fv) / ry;
      if (abs(max(abs(dx), abs(dy)) - 1) < 0.00001)
        loops[+(u > 0)].push({ az: Math.atan2(dy, dx), k: j * (edge * 2 * step + 1) + i });
      return coord(u, v);
    },
    (i, j) => {
      let u = (i + 0.5) / step - edge,
        v = (j + 0.5) / step + low;
      return (v >= wide && abs(u) > mid) || (abs(abs(u) - fu) < rx && abs(v - fv) < ry);
    }
  );
  const { geo, nx, positions } = grid;
  const sections = [[], [], []],
    parts = [];
  for (let n = 0; n < geo.index.count; n += 6) {
    let a = geo.index.array[n],
      i = ((a % (nx + 1)) + 0.5) / step - edge,
      j = (Math.floor(a / (nx + 1)) + 0.5) / step + low;
    let alar = abs(i) > 3.87 + 8.2 * smooth(j, 96, 111) + 7 * smooth(j, 104, 119) && j < 113;
    sections[alar ? (i > 0 ? 2 : 1) : 0].push(...geo.index.array.subarray(n, n + 6));
  }
  const mat = skinmap(0.55);
  sections.forEach((ids, j) => {
    let part = new T.BufferGeometry();
    for (const [key, attr] of Object.entries(geo.attributes)) part.setAttribute(key, attr);
    part.setIndex(ids);
    parts.push(piece(j ? wings : bridge, part, mat, ['鼻根 · 鼻梁 · 鼻尖', '右鼻翼', '左鼻翼'][j]));
  });
  const shafts = loops.map((steps, i) => {
    steps.sort((a, b) => a.az - b.az);
    const n = steps.length,
      h = 18;
    const canal = surface(n, h, () => [0, 0, 0], !i);
    colors(canal, j => {
      let v = canal.attributes.uv.getY(j),
        k = 0.038 + 0.71 * (1 - v) ** 3.3;
      return [k, 0.66 * k, 0.63 * k];
    });
    const lining = piece(
      depth,
      canal,
      new T.MeshLambertMaterial({ color: 0x9f5a48, vertexColors: true, side: T.DoubleSide }),
      i ? '左鼻前庭' : '右鼻前庭'
    );
    parts.push(lining);
    const v = V(),
      midpoint = V(),
      side = i ? 1 : -1;
    return () => {
      midpoint.set(0, 0, 0);
      for (let { k } of steps) midpoint.add(v.fromBufferAttribute(positions, k));
      midpoint.multiplyScalar(1 / n);
      const pos = canal.attributes.position;
      for (let j = 0; j <= h; j++) {
        const t = j / h;
        for (let z = 0; z <= n; z++) {
          v.fromBufferAttribute(positions, steps[z % n].k);
          v.lerp(midpoint, smooth(t, 0.08, 1) * 0.99);
          v.y += 0.0093 * t;
          v.z -= 0.0064 * t;
          v.x -= side * 0.0013 * t;
          pos.setXYZ(j * (n + 1) + z, v.x, v.y, v.z);
        }
      }
      pos.needsUpdate = true;
      canal.computeVertexNormals();
    };
  });
  const septum = surface(34, 12, (u, t) => {
    let a = u * TAU;
    return [0.00226 * sin(a), 0.068 + 0.016 * t, 0.0896 - 0.003 * t + cos(a) * 0.0031];
  });
  colors(septum, () => [0.66, 0.5, 0.39]);
  piece(depth, septum, skinMaterial(0x945241, 0.59), '鼻中隔');
  function deform(air) {
    warp(grid, (buf, k, [s, w, b], x, y, z) =>
      buf.setXYZ(k, x + s * 0.00165 * w * air, y + (0.00062 * w - 0.00018 * b) * air, z + 0.00085 * w * air)
    );
    for (const f of shafts) f();
  }
  deform(0);
  const weights = bindMorphs(parts, [[[1]]], deform);
  const act = air => {
    for (const w of weights) w[0] = air;
  };
  p.parts.nose = {
    root: main,
    groups: [bridge, wings, depth],
    center: V(0, 0.091, 0.097),
    layout: [
      [-0.064, 0, 0],
      [0.001, 0.012, 0],
      [0.062, 0.012, 0],
    ],
    turn: [0.52, -0.19, -0.44],
    size: 0.092,
    span: 0.202,
    names: ['鼻梁 · 鼻尖', '左右鼻翼', '鼻孔 · 鼻中隔'],
  };
  return act;
}
