import * as T from 'three';
import {altitudes,altitudeLabel} from '../application/snow-course.js';
import { AXIS, GRIP, PLATFORM, RADIUS } from '../domain/snow-lift-path.js';
import { alloy, blue, dark, ice, ink, orange, red, rubber, steel } from './snow-lift-mesh.js';

const { PI, sin, cos, abs } = Math;
const both = [-1, 1], wood = 0xac6339, pine = 0x79462d;

function signage(kit, station, cabin) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#102e40';
  ctx.fillRect(0, 0, 1024, 160);
  ctx.fillStyle = cabin ? '#e3412a' : '#007b89';
  ctx.fillRect(0, 0, 173, 160);
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 103px system-ui';
  ctx.fillText(cabin ? 'B' : 'A', 50, 82);
  ctx.font = 'bold 82px system-ui, sans-serif';
  ctx.fillText(['峰顶站', '林线中站', '山谷站'][station], 216, 86);
  ctx.textAlign = 'right';
  ctx.font = '600 65px system-ui';
  ctx.fillStyle = '#ffda8e';
  ctx.fillText(altitudeLabel(altitudes[station])+' m', 985, 84);
  const tex = kit.own(new T.CanvasTexture(canvas));
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = kit.own(new T.MeshBasicMaterial({ map: tex }));
  return { geo: kit.own(new T.PlaneGeometry(6.4, 1)), mat };
}

function turnWheel(kit) {
  const b = kit.batch();
  b.torus(ink, 0, 0, 0, RADIUS - .095, .105, PI / 2, 0, 56);
  for (const side of both)
    b.torus(alloy, 0, side * .094, 0, RADIUS - .062, .034, PI / 2, 0, 56);
  b.rod(dark, [0, -.185, 0], [0, .274, 0], .68, 24);
  for (let i = 0; i < 10; i++) {
    const theta = i * PI / 5;
    b.box(i % 5 === 0 ? orange : steel, 2 * sin(theta), 0, 2 * cos(theta), .139, .18, 3.09, 0, theta);
    b.rod(steel, [.497 * sin(theta), -.16, .497 * cos(theta)],
      [.497 * sin(theta), -.232, .497 * cos(theta)], .064);
  }
  return b.finish();
}

function terminal(kit, line, end, dir, wheelGeo) {
  const b = kit.batch(), base = end.y - GRIP, accent = line.cabin ? red : blue;
  const deck = line.cabin ? .38 : .095;
  // Both station decks face the boarding lane. A roof supported along the
  // centreline keeps the view of the rider open throughout the handoff.
  b.box(0x84919a, 0, -.107, .66 * dir, 16.14, .302, 12.77);
  b.box(dark, 0, .051, .62 * dir, 16.04, .023, 12.6);
  b.box(steel, 6.684, deck * .5, 2.92 * dir, 2.982, deck, 7.19);
  b.box(orange, 5.321, deck + .014, 2.92 * dir, .169, .021, 7.19);
  for (let i = 0; i < 20; i++)
    b.box(ink, 6.827, deck + .008, (.362 * i - .506) * dir, 2.62, .022, .168);
  if (!line.cabin) {
    b.box(ice, RADIUS, .08, 2.83 * dir, 2.98, .039, 7.39);
    b.box(orange, RADIUS, .102, .12 * dir, 2.94, .009, .135);
    for (const x of [-.954, -.318, .318, .954]) {
      b.box(0x395266, RADIUS + x, .102, 3.268 * dir, .052, .006, 5.16);
    }
  }
  // Split drive tower, motor and two rows of conveyor tyres.
  b.rod(ink, [0, .013, 0], [0, 3.953, 0], .679, 18, .87);
  b.rod(steel, [0, 3.13, 0], [0, 4.826, 0], .492, 18);
  b.rod(accent, [0, .106, 0], [0, 1.24, 0], .728, 18);
  b.box(dark, 0, 2.43, 4.752 * dir, 1.09, 4.841, 1.24);
  b.box(steel, 0, 3.62, 2.477 * dir, .823, .316, 4.129);
  b.box(accent, 0, 1.43, 4.752 * dir, 1.116, .24, 1.285);
  for (const s of both) {
    b.box(dark, 0, 4.851, s * 3.55, 14.07, .287, .43);
    b.box(steel, s * RADIUS, 4.65, 3.211 * dir, .246, .133, 6.725);
    b.rod(ink, [s * RADIUS, GRIP, 0], [s * RADIUS, GRIP, PLATFORM * dir], .044);
    for (let i = 0; i < 13; i++) {
      const z = (.24 + .486 * i) * dir;
      b.rod(rubber, [s * 3.304, 4.578, z], [s * 3.509, 4.578, z], .215, 12);
      b.rod(alloy, [s * 3.299, 4.578, z], [s * 3.279, 4.578, z], .107);
    }
    b.tube(steel, [[0, 2.967, 4.752 * dir], [2.131 * s, 4.666, 4.752 * dir],
      [2.695 * s, 4.666, 4.752 * dir]], .126);
  }
  // Dark recessed soffit, painted fascia and a soft overhanging snow lip.
  b.soft(dark, 0, 5.074, .68 * dir, 16.713, .322, 13.09, .149);
  b.soft(accent, 0, 5.708, .68 * dir, 16.555, 1.23, 12.947, .392);
  b.soft(ice, 0, 6.37, .68 * dir, 16.795, .36, 13.218, .177);
  b.soft(0xd3e2eb, 0, 6.559, 1.152 * dir, 14.659, .158, 10.316, .075);
  b.box(ink, 0, 5.696, 7.17 * dir, 12.349, .79, .027);
  for (let i = -14; i <= 14; i++)
    b.box(steel, .408 * i, 5.696, 7.184 * dir, .079, .773, .054, 0, 0, .21);
  for (const s of both) {
    b.box(0xffecbb, 6.179 * s, 4.898, .65 * dir, .088, .045, 11.89);
    b.box(ink, 8.272 * s, 5.714, .621 * dir, .067, 1.022, 6.541);
    b.box(alloy, 8.285 * s, 5.191, .65 * dir, .066, .047, 11.812);
    b.box(steel, 7.832 * s, 2.447, -4.792 * dir, .31, 4.914, .487);
    b.box(pine, 7.832 * s, 1.38, -4.792 * dir, .376, 2.697, .519);
    for (let j = 0; j < 6; j++) {
      const z = (4.18 + j * .271) * s + .612 * dir;
      b.box(ink, -8.28, 5.723, z, .061, .761, .111);
    }
  }
  // Timber-clad lift operator's hut and the queue rail on the piste side.
  b.box(pine, -6.58, 1.65, 3.872 * dir, 2.466, 3.23, 3.72);
  b.box(0x345566, -6.58, 2.232, 3.872 * dir, 2.52, 1.497, 3.78);
  b.box(ink, -6.58, 3.233, 3.872 * dir, 2.791, .216, 4.095);
  for (let i = 0; i < 19; i++) {
    const z = (2.091 + .197 * i) * dir;
    b.box(i % 2 ? 0xb3724b : wood, -7.833, .774, z, .078, 1.369, .176);
    if (i % 6 === 0) b.box(alloy, -7.853, 2.212, z, .071, 1.517, .057);
  }
  for (const z of [-3.303, -2.05, -.791, .481, 1.737])
    b.rod(steel, [-7.333, .04, z * dir], [-7.333, 1.123, z * dir], .039);
  for (const y of [.568, 1.104])
    b.rod(y > 1 ? accent : alloy, [-7.333, y, -3.303 * dir], [-7.333, y, 1.737 * dir], .049);
  kit.fixed('霁雪岭 · 索道站', b.finish(), AXIS, base, end.z);
  const sign = signage(kit, end.station, line.cabin);
  for (const side of both) {
    const panel = kit.fixed('站名与海拔', sign.geo, AXIS + side * 8.315, base + 5.714,
      end.z + .621 * dir, false, sign.mat);
    panel.rotation.y = side * PI * .5;
  }
  return kit.fixed('回转轮', wheelGeo, AXIS, end.y, end.z);
}

function towerHeads(kit) {
  const cap = kit.batch(), bank = kit.batch(), hub = kit.batch();
  cap.box(steel, 0, -.845, 0, 6.437, .294, .576);
  cap.box(alloy, 0, -.69, 0, 6.46, .059, .559);
  cap.box(dark, 0, -1, 0, 6.493, .08, .61);
  cap.box(steel, 0, .096, 0, .24, 1.803, .232);
  cap.box(alloy, 0, .952, 0, .71, .071, .138);
  for (const s of both) {
    cap.rod(steel, [.18 * s, -2.373, 0], [2.79 * s, -.965, 0], .097);
    cap.box(dark, 3.067 * s, -.566, 0, .311, .554, .302);
    cap.box(alloy, 3.221 * s, -.395, 0, .416, .176, 1.603);
    cap.box(orange, 3.046 * s, -.515, 0, .336, .114, .333);
    cap.box(ice, 1.431 * s, -.63, 0, 2.44, .073, .536);
    bank.box(steel, 3.427 * s, -.28, .78, .119, .199, 1.479);
    bank.box(orange, 3.437 * s, -.28, .78, .143, .221, .242);
    for (const z of [.32, .94, 1.56]) {
      bank.rod(ink, [3.547 * s, -.292, z], [3.751 * s, -.292, z], .252, 16);
      bank.rod(steel, [3.747 * s, -.292, z], [3.766 * s, -.292, z], .215, 14);
      bank.rod(dark, [3.351 * s, -.292, z], [3.797 * s, -.292, z], .092, 10);
      bank.rod(alloy, [3.797 * s, -.292, z], [3.818 * s, -.292, z], .056);
    }
  }
  // The machined faces are rotationally symmetric. Only the spokes and the
  // small inspection marks need a dynamic transform on the nearest sheaves.
  for (let i = 0; i < 6; i++) {
    const a = PI * i / 3;
    hub.box(i ? dark : orange, 0, .148 * cos(a), .148 * sin(a), .012, .09, .037, a);
  }
  return { cap: cap.finish(), bank: bank.finish(), hub: hub.finish() };
}

function support(kit, heads, p) {
  const b = kit.batch(), h = p.y - p.base;
  b.rod(0x737e85, [0, -1.83, 0], [0, .489, 0], .989, 12, .8);
  b.rod(dark, [0, .42, 0], [0, .608, 0], .68, 12);
  b.rod(steel, [0, .514, 0], [0, h - .682, 0], .461, 12, .71);
  b.rod(orange, [0, .558, 0], [0, 2.047, 0], .59, 12);
  b.rod(red, [0, .813, 0], [0, 1.127, 0], .595, 12);
  for (let y = 4; y < h - 2; y += 5.9) {
    const radius = .508 - .128 * y / h;
    b.rod(dark, [0, y, 0], [0, y + .107, 0], radius, 12);
  }
  b.box(orange, -.395, h - 3.366, 0, .072, .634, .682);
  kit.fixed('索塔 · 塔身', b.finish(), AXIS, p.base, p.z);
  const cap = kit.fixed('索塔 · 横担', heads.cap, AXIS, p.y, p.z);
  cap.rotation.x = -.5 * (p.prevPitch + p.pitch);
  const detail = kit.batch();
  for (const s of both)
    detail.rod(alloy, [-.537, 2.142, s * .22], [-.537, h - .779, s * .22], .027, 6);
  for (let y = 2.33; y < h - 1; y += .382)
    detail.rod(dark, [-.537, y, -.221], [-.537, y, .221], .021, 5);
  const ladder = kit.fixed('索塔 · 爬梯', detail.finish(), AXIS, p.base, p.z, false);
  const front = kit.fixed('索塔 · 托索轮', heads.bank, AXIS, p.y, p.z);
  const rear = kit.fixed('索塔 · 托索轮', heads.bank, AXIS, p.y, p.z);
  front.rotation.x = -p.pitch;
  rear.rotation.order = 'YXZ';
  rear.rotation.y = PI;
  rear.rotation.x = p.prevPitch;
  p.detail = [ladder, front, rear];
  p.sheaves = [];
  for (const frame of [front, rear]) {
    frame.updateMatrix();
    for (const side of both) {
      for (const z of [.32, .94, 1.56]) {
        const offset = new T.Matrix4().makeTranslation(side * 3.771, -.292, z);
        p.sheaves.push({ side, matrix: offset.premultiply(frame.matrix) });
      }
    }
  }
}

function ropes(kit, path) {
  // A fine line along each steel cable preserves a continuous silhouette
  // at ranges where the cable diameter projects to less than one pixel.
  const core = kit.own(new T.LineBasicMaterial({ color: 0x374550 }));
  for (let i = 1; i < path.length - 2; i += 48) {
    const b = kit.batch(), points = [];
    const z0 = path[i].z, y0 = path[i].y;
    for (let j = i; j < Math.min(path.length - 2, i + 48); j++) {
      const a = path[j], c = path[j + 1];
      for (const side of both) {
        const start = [RADIUS * side, a.y - y0, a.z - z0];
        const end = [RADIUS * side, c.y - y0, c.z - z0];
        b.rod(ink, start, end, .039, 6);
        points.push(...start, ...end);
      }
    }
    const mesh = kit.fixed('运载索', b.finish(), AXIS, y0, z0, false);
    const g = kit.own(new T.BufferGeometry());
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    mesh.add(new T.LineSegments(g, core));
  }
}

export function infrastructure(kit, lines) {
  const wheelGeo = turnWheel(kit), heads = towerHeads(kit);
  for (const line of lines) {
    line.wheels = [terminal(kit, line, line.low, 1, wheelGeo),
      terminal(kit, line, line.high, -1, wheelGeo)];
    ropes(kit, line.path);
    for (const p of line.pylons) support(kit, heads, p);
    line.hubs = kit.pool('托索轮 · 转动轮面', heads.hub, line.pylons.length * 12, false, false);
    line.hubMatrix = new T.Matrix4();
    line.hubRotation = new T.Matrix4();
  }
}

export function updateStructures(line, eye, time) {
  for (const wheel of line.wheels) wheel.rotation.y = -time * line.cruise / RADIUS;
  line.hubs.reset();
  for (const p of line.pylons) {
    const visible = abs(eye.z - p.z) < 212;
    for (const mesh of p.detail) mesh.visible = visible;
    if ((eye.z - p.z) ** 2 + (eye.x - AXIS) ** 2 + (eye.y - p.y) ** 2 > 78 * 78) continue;
    for (const hub of p.sheaves) {
      line.hubRotation.makeRotationX(hub.side * time * line.cruise / .252);
      line.hubs.put(line.hubMatrix.multiplyMatrices(hub.matrix, line.hubRotation));
    }
  }
  line.hubs.flush();
}
