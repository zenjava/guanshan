import { add } from './sky-palace-mesh.js';
import { PANEL } from './sky-palace-art.js';

const vermilion = 0xab3223, red = 0x92261c, dark = 0x50291f, eaves = 0x713827;
const teal = 0x166060, blue = 0x28506a, gold = 0xf4be53, aged = 0xb67432;
const roofGold = 0xfcc15f, jade = 0x338c89, white = 0xeee3cd;
const half = Math.PI / 2, tau = Math.PI * 2;
const signs = [-1, 1];

export function createHalls(p, ground, layout = {
  gate:46.5,throne:-45.3,throneY:3.2,hallX:42,hallZ:-12,towerX:41,towerZ:20,
}) {
  const { face, panel, box, shaft, rod, chain, place, finish } = p;
  const { block } = ground;
  function lamp(x, y, z, size = 1) {
    const section = (u, v, r, s, col, light = false) => shaft(x, z, y + u * size, y + v * size,
      r * size, s * size, col, 10, true, light ? 'light' : undefined);
    section(-0.21, 0, 0.05, 0.034, aged);
    section(-0.3, -0.21, 0.34, 0.17, gold);
    section(-0.47, -0.3, 0.47, 0.3, 0xff9943, true);
    section(-1.02, -0.47, 0.47, 0.47, 0xff6c2e, true);
    section(-1.21, -1.02, 0.31, 0.47, 0xfd8d40, true);
    section(-1.29, -1.21, 0.2, 0.33, gold);
    section(-1.8, -1.26, 0.084, 0.023, vermilion);
    for (let i = 0; i < 6; i++) {
      const a = i * tau / 6;
      const dx = 0.46 * size * Math.sin(a), dz = 0.46 * size * Math.cos(a);
      rod([x + dx, y - size * 0.5, z + dz], [x + dx, y - size, z + dz], 0.019, 0.019, aged, 4);
    }
  }
  function finial(x, y, z, scale, detail = true) {
    const profile = detail ? [[0, 0.56], [0.32, 0.37], [0.45, 0.51], [0.57, 0.25],
      [0.87, 0.45], [1.18, 0.28], [1.32, 0.08], [1.55, 0.24], [1.73, 0.085], [2.55, 0.015]] :
      [[0, 0.4], [0.42, 0.28], [0.53, 0.47], [0.78, 0.18], [2, 0.008]];
    for (let i = 1; i < profile.length; i++) {
      const [y0, r0] = profile[i - 1], [y1, r1] = profile[i];
      shaft(x, z, y0 * scale + y, y1 * scale + y, r0 * scale, r1 * scale, gold, detail ? 10 : 6, false);
    }
  }
  function roof(y, w, d, h, ridge, glaze = roofGold, detail = 1) {
    const scale = Math.min(1.45, Math.max(0.37, w / 12));
    const lift = Math.min(h * 0.52, 1.7 * scale);
    const stroke = 0.185 * scale;
    const ribs = detail > 1;
    function project(side, u, v) {
      const sideWidth = (1 - v) * w + ridge * v;
      const depth = d * (1 - v);
      const f = 0.29 * v + 0.71 * v * v;
      const height = y + h * f + lift * Math.pow(u, 4) * Math.pow(1 - v, 1.8);
      if (side === 0) return [u * sideWidth, height, depth];
      if (side === 1) return [sideWidth, height, -u * depth];
      if (side === 2) return [-u * sideWidth, height, -depth];
      return [-sideWidth, height, u * depth];
    }
    for (let side = 0; side < 4; side++) {
      const span = side % 2 ? d : w;
      const count = detail === 0 ? 6 : Math.max(8, Math.ceil(span / (ribs ? 0.79 : 1.1)) * 2);
      const rows = detail === 0 ? 3 : ribs ? 7 : 5;
      const tileCount = Math.ceil(span * 2 / (detail > 0 ? 0.39 : 0.65));
      const strip = Math.max(1, Math.ceil((side % 2 ? w - ridge : d) / 0.4) / 8);
      for (let i = 0; i < count; i++) {
        const u = (i * 2) / count - 1, u1 = ((i + 1) * 2) / count - 1;
        const U = i / count * tileCount / 8, U1 = (i + 1) / count * tileCount / 8;
        const lip = project(side, u, 0), lip1 = project(side, u1, 0);
        const outset = p0 => [p0[0] * (1 + 0.05 / w), p0[1] - 0.04, p0[2] * (1 + 0.05 / d)];
        let a = lip, b = lip1;
        for (let j = 0; j < rows; j++) {
          const v = j / rows, next = (j + 1) / rows;
          const c = project(side, u1, next), e = project(side, u, next);
          const finalTriangle = (side % 2 || !ridge) && j + 1 === rows;
          face(a, b, c, finalTriangle ? null : e, glaze,
            0.91 + 0.09 * (1 - v), 'tile', [U, v * strip, U1, v * strip, U1, next * strip, U, next * strip]);
          if (ribs) {
            const liftRib = q => add(q, 0, 0.055 * scale, 0);
            const offset = v0 => project(side, u + Math.min(0.009, 0.084 / span), v0);
            const base = offset(v), top = offset(next);
            face(a, liftRib(base), liftRib(top), e, glaze, 1.12, 'solid');
          }
          a = e;
          b = c;
        }
        const edge = (q, t) => add(q, 0, -t * scale, 0);
        face(lip, lip1, edge(lip1, 0.39), edge(lip, 0.39), eaves);
        const soffit = a => [a[0] * 0.6, y - 0.59 * scale, a[2] * 0.6];
        face(edge(lip, 0.39), edge(lip1, 0.39), soffit(lip1), soffit(lip), dark);
        rod(outset(lip), outset(lip1), stroke * 0.63, stroke * 0.63, gold, 5);
        if (detail > 0) {
          rod(edge(lip, 0.34), edge(lip1, 0.34), stroke * 0.43, stroke * 0.43, teal, 4);
          rod(edge(lip, 0.38), soffit(lip), stroke * 0.33, stroke * 0.43, aged, 4);
          if (ribs) {
            const bead = edge(lip, 0.19);
            const outer = [bead[0] * (1 + 0.085 / w), bead[1], bead[2] * (1 + 0.085 / d)];
            rod(bead, outer, stroke * 0.54, stroke * 0.43, gold, 7, true);
          }
        }
      }
      const hip = [];
      for (let j = 0; j <= rows; j++) hip.push(add(project(side, 1, j / rows), 0, stroke * 0.85, 0));
      chain(hip, stroke, gold, 7);
      const tip = hip[0], dx = Math.sign(tip[0]), dz = Math.sign(tip[2]);
      const move = (s, u, q = 0) => add(tip, scale * (dx * s + dz * q), scale * u, scale * (dz * s - dx * q));
      chain([hip[1], tip, move(0.47, 0.32), move(0.86, 0.93), move(1.08, 1.74)],
        [stroke, stroke * 1.31, stroke, stroke * 0.63, 0.008], gold, 6);
      if (detail > 0) {
        chain([tip, move(0.28, 0.58), move(0.18, 0.91), move(0.05, 0.81)],
          [stroke, stroke * 0.69, stroke * 0.4, 0.013], gold, 6);
        const [x, y0, z] = tip;
        shaft(x, z, y0 - 1.14 * scale, y0 - 0.12, 0.02, 0.032, aged, 4, false);
        shaft(x, z, y0 - 1.44 * scale, y0 - 1.07 * scale, 0.23 * scale, 0.087 * scale, gold, 7);
        shaft(x, z, y0 - 1.87 * scale, y0 - 1.42 * scale, 0.05 * scale, 0.025 * scale, red, 4);
        if (ribs) {
          for (let n = 0; n < 6; n++) {
            const animal = add(project(side, 1, 0.10 + n * 0.056), 0, 0.37 * scale, 0);
            const snout = add(animal, dx * 0.18 * scale, scale * 0.33, dz * 0.18 * scale);
            rod(animal, snout, 0.14 * scale, 0.085 * scale, gold, 6, true);
            rod(snout, add(snout, dx * 0.15, 0.06, dz * 0.15), 0.12, 0.06, gold, 5, true);
          }
        }
      }
    }
    if (ridge > 0) {
      box(0, y + h + 0.16 * scale, 0, 2 * ridge, 0.39 * scale, 0.36 * scale, aged);
      box(0, y + h + 0.39 * scale, 0, 2 * ridge + 0.32, 0.12 * scale, 0.48 * scale, gold);
      for (const sign of signs) {
        const end = (x, v, a = 0) => [(ridge + x * scale) * sign, y + h + v * scale, a * scale];
        chain([end(-1.4, 0.37), end(-0.36, 0.42), end(0.15, 0.89), end(0.48, 1.78), end(0.3, 2.52)],
          [0.21 * scale, 0.43 * scale, 0.34 * scale, 0.19 * scale, 0.01], gold, 8);
        if (detail) {
          chain([end(0.11, 0.82), end(-0.37, 1.65), end(-0.82, 1.58), end(-0.64, 1.16)],
            [stroke * 1.8, stroke, stroke * 0.71, stroke * 0.28], gold, 7);
          chain([end(-0.51, 0.53), end(-1.15, 0.98), end(-1.4, 0.79)],
            [stroke, stroke * 0.65, 0.02], gold, 6);
        }
      }
      finial(0, y + h + 0.42 * scale, 0, scale * 0.7, detail);
    } else finial(0, y + h, 0, scale * 1.75, detail);
  }

  function pillar(x, z, height, r, ornate = true, obstacle = true) {
    if (obstacle) block(x, z, r * 2.7, r * 2.7);
    shaft(x, z, 0.5 * r, height, r, r * 0.91, vermilion, ornate ? 16 : 10, false);
    shaft(x, z, 0, r * 0.56, r * 1.53, r * 1.53, white, 8);
    shaft(x, z, r * 0.56, r * 1.07, r * 1.36, r * 1.05, 0xc6c5b8, 10);
    shaft(x, z, r * 1.04, r * 1.24, r * 1.09, r * 1.09, gold, 12);
    shaft(x, z, height - r * 0.8, height, r * 1.06, r * 1.11, gold, 10);
    if (ornate) {
      for (const h of [1.43 * r, height - 1.1 * r, height - 1.94 * r]) {
        shaft(x, z, h, h + r * 0.12, r * 1.025, r * 1.025, gold, 14, false);
      }
      shaft(x, z, height - 1.83 * r, height - 1.05 * r, r * 1.007, r * 1.007, teal, 14, false);
      for (let i = 0; i < 8; i++) {
        const a = i * tau / 8;
        const head = (v, y) => [x + Math.sin(a + v) * r * 1.03, height - r * y, z + Math.cos(a + v) * r * 1.03];
        face(head(-0.24, 1.48), head(0, 1.78), head(0.24, 1.48), head(0, 1.16), gold);
      }
    }
  }
  function bracket(x, y, z, size, depth = 2) {
    const piece = (x0, y0, z0, w, h, d, tone) => box(x + x0 * size, y + y0 * size, z + z0 * size,
      w * size, h * size, d * size, tone);
    piece(0, 0, 0, 0.84, 0.39, 0.81, teal);
    for (let i = 0; i < depth; i++) {
      const h = 0.31 + i * 0.42, span = 1.65 + i * 0.91;
      piece(0, h, i * 0.2, span, 0.21, 0.47, i % 2 ? teal : eaves);
      piece(0, h + 0.1, i * 0.27, 0.4, 0.21, 1.3 + i * 0.72, blue);
      piece(0, h + 0.12, 0.65 + i * 0.63, 0.39, 0.18, 0.09, gold);
      for (const s of signs) {
        piece(s * (span / 2 - 0.17), h + 0.18, i * 0.23, 0.42, 0.18, 0.6, gold);
      }
    }
  }
  function frieze(w, y, z, h, count, detailed) {
    box(0, y + h / 2, z, w * 2, h, 0.37, teal);
    const step = w * 2 / count;
    for (let j = 0; j < count; j++) {
      const x = -w + (j + 0.5) * step;
      panel(x, y, z + 0.193, step, h, PANEL.BEAM);
      if (detailed) box(x - step / 2, y + h / 2, z + 0.19, 0.08, h, 0.08, gold);
    }
    for (const v of [y - 0.05, y + h + 0.05]) box(0, v, z, 2 * w + 0.19, 0.09, 0.49, gold);
  }
  function walls(w, d, y, h, bays, open, collision) {
    for (let side = 0; side < 4; side++) {
      const span = side % 2 ? d : w, z = side % 2 ? w : d;
      const n = side % 2 ? Math.max(3, Math.round(bays * d / w)) : bays;
      const step = span * 2 / n;
      place(0, 0, 0, side * half, () => {
        for (let i = 0; i < n; i++) {
          const x = -span + step * (i + 0.5);
          if (side === 0 && open && Math.abs(x) < 3.45) continue;
          if (collision) block(x, z, step, 0.39);
          box(x, y + h / 2, z, step, h, 0.3, dark);
          panel(x, y + 0.18, z + 0.162, step * 0.953, h - 0.31, open ? PANEL.LATTICE :
            Math.abs(x) < 1.69 && side === 0 ? PANEL.LACQUER : PANEL.WINDOW);
          box(x - step / 2, y + h / 2, z + 0.14, 0.16, h, 0.16, red);
        }
        box(0, y + h, z, span * 2 + 0.3, 0.23, 0.45, aged);
      });
    }
  }
  function signboard(id, y, z, width, height) {
    box(0, y, z, width + 0.28, height + 0.24, 0.34, dark);
    box(0, y, z + 0.14, width + 0.13, height + 0.13, 0.13, gold);
    panel(0, y - height / 2, z + 0.213, width, height, id);
  }
  function throne() {
    box(0, 0.14, -2.3, 8.7, 0.28, 3.8, aged);
    box(0, 0.33, -2.58, 7.8, 0.19, 3.2, gold);
    box(0, 0.83, -2.82, 4.9, 0.85, 1.8, red);
    box(0, 1.28, -2.83, 5.1, 0.16, 1.86, gold);
    box(0, 2.28, -3.59, 5.1, 2.87, 0.24, aged);
    panel(0, 1.32, -3.45, 4.9, 2.3, PANEL.BRONZE);
    for (const s of signs) {
      box(s * 2.27, 1.62, -2.86, 0.29, 0.75, 1.66, gold);
      finial(s * 2.37, 3.74, -3.6, 0.63);
    }
    panel(0, 0.25, -5.37, 9.6, 7.82, PANEL.COFFER);
    block(0, -2.64, 8.8, 4.64);
  }
  function hall(main, id) {
    const w = main ? 17.7 : 9.6, d = main ? 8.1 : 5.25;
    const height = main ? 8.7 : 6.1, bays = main ? 8 : 4;
    const k = main ? 1 : 0.71;
    const eaveY = height + 1.91 * k;
    if (!main) block(0, 0, (w - 1.79) * 2, (d - 1.33) * 2);
    walls(w - 1.83, d - (main ? 2.55 : 1.33), 0, height - 0.1, main ? 14 : 8, main, main);
    if (main) throne();
    box(0, height + 0.31, 0, w * 2 + 1.6, 0.52, 2 * d + 1.6, dark);
    for (let side = 0; side < 4; side++) {
      const width = side % 2 ? d : w, z = side % 2 ? w : d;
      const count = side % 2 ? (main ? 4 : 2) : bays;
      place(0, 0, 0, side * half, () => {
        frieze(width + 0.47, height - 0.85 * k, z, 0.89 * k, count, main);
        for (let i = 0; i < count; i++) {
          const x = width * (2 * i / count - 1);
          if (side % 2 || Math.abs(x) > 0.01 || side === 2) {
            pillar(x, z, height - 0.51 * k, 0.545 * k, main);
            bracket(x, height + 0.03, z, k, main ? 3 : 2);
          }
          if (!side && Math.abs(x) > 0.02 && i !== 0) lamp(x, height - k, z + 1.21 * k, k);
        }
        if (!side) signboard(id, height - 0.79 * k, z + 0.63 * k, main ? 8.34 : 5.6, main ? 2.33 : 1.56);
      });
    }
    const lowerW = w + 3.65 * k, lowerD = d + 3.21 * k;
    roof(eaveY, lowerW, lowerD, 4.5 * k, w * 0.66, main ? roofGold : jade, main ? 2 : 1);
    const upperW = w * 0.84, upperD = d * 0.72;
    const base = eaveY + 1.02 * k;
    walls(upperW, upperD, base, 3.25 * k, main ? 12 : 8, false, false);
    for (const s of signs) place(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
      frieze(upperW + 0.28, base + 2.56 * k, upperD + 0.34, 0.78 * k, bays, false);
      for (let i = 0; i <= bays; i++) {
        const x = upperW * (2 * i / bays - 1);
        shaft(x, upperD + 0.21, base, base + 3.62 * k, 0.32 * k, 0.29 * k, red, 8, false);
        bracket(x, base + 3.48 * k, upperD, 0.71 * k, 2);
      }
    });
    box(0, base + 3.68 * k, 0, 2 * upperW + 2 * k, 1 * k, 2 * upperD + 1.2 * k, dark);
    roof(base + 4.65 * k, upperW + 3.58 * k, upperD + 2.8 * k,
      6.2 * k, upperW * 0.71, main ? roofGold : 0x4eaba3, main ? 2 : 1);
    finish(main ? '凌霄宝殿' : id === PANEL.WEST ? '瑶池仙阙' : '玉虚宫');
  }
  function tower(id, floors = 3, scale = 1, far = false) {
    let y = 0;
    for (let i = 0; i < floors; i++) {
      const k = scale * (1 - i * 0.116), radius = 4.48 * k;
      const h = (i ? 3.58 : 5.85) * k;
      const inner = 3.68 * k;
      const cape = i + 1 === floors;
      if (!far && i === 0) block(0, 0, inner * 2, inner * 2);
      if (!far) walls(inner, inner, y, h, 4, false, false);
      else box(0, y + h / 2, 0, 2 * inner, h, 2 * inner, red);
      for (let f = 0; f < 4; f++) {
        place(0, y, 0, f * half, () => {
          if (!far) {
            frieze(radius, h - 0.64 * k, radius, 0.62 * k, 3, false);
            for (let j = 0; j < 3; j++) {
              const x = radius * (j * 2 / 3 - 1);
              pillar(x, radius, h - 0.4 * k, 0.33 * k, false, !i);
              bracket(x, h, radius, 0.52 * k, 1);
            }
            if (i === 0 && f === 0) {
              signboard(id, h - k, radius + 0.43, 4.5 * k, k * 1.34);
              for (const s of signs) lamp(3 * s * k, h - 0.59, radius + 0.55, k * 0.81);
            }
          } else {
            for (let j = -1; j <= 1; j++) panel(j * k * 2.05, 0.6 * k, inner + 0.02, 1.7 * k, h - k, PANEL.WINDOW);
          }
        });
      }
      box(0, y + h + 0.18 * k, 0, 2 * radius + k, 0.61 * k, 2 * radius + k, dark);
      const rw = 6.65 * k;
      roof(y + h + 0.82 * k, rw, rw, (cape ? 5.97 : 3.85) * k, 0,
        far ? 0xb89357 : i % 2 ? 0x37a49f : roofGold, far ? 0 : 1);
      y += h + 2.39 * k;
    }
    if (!far) finish(id === PANEL.MOON ? '望月楼' : '莲华阁');
  }
  function gate() {
    for (const s of signs) {
      for (const x of [8.1, 15.8]) {
        pillar(s * x, 0, x < 10 ? 11.2 : 7.6, x < 10 ? 0.77 : 0.59, true);
        bracket(s * x, x < 10 ? 11.03 : 7.6, 0, 1.08, 3);
      }
      place(s * 12.13, 0, 0, 0, () => {
        frieze(3.87, 6.68, 0, 0.83, 2);
        roof(8.8, 5.43, 3.08, 2.28, 3.41, jade);
        lamp(0, 6.45, 0, 1.16);
      });
      lamp(6.8 * s, 9.3, 0.21, 1.27);
    }
    for (const a of [0, Math.PI]) place(0, 0, 0, a, () => {
      frieze(8.58, 9.92, 0.31, 1.13, 4, true);
      signboard(PANEL.GATE, 10.02, 0.86, 6.1, 2.23);
    });
    box(0, 11.9, 0, 16.55, 1.31, 2.61, dark);
    roof(12.79, 11.68, 4.16, 3.44, 8.14, roofGold, 2);
    finish('南天门');
  }
  place(0, layout.throneY ?? 0, layout.throne, 0, () => hall(true, PANEL.THRONE));
  for (const side of signs) {
    const facing = side > 0 ? -half : half;
    place(layout.hallX * side, 0, layout.hallZ, facing, () => hall(false, side < 0 ? PANEL.WEST : PANEL.EAST));
    place(layout.towerX * side, 0, layout.towerZ, facing, () => tower(side < 0 ? PANEL.MOON : PANEL.LOTUS, 4, 1.12));
  }
  place(0, 0, layout.gate, 0, gate);
  return { lamp, roof, finial, tower };
}
