import {buildingDamage} from '../application/building-damage.js';
// This entrance animation is an interpretation. H01 follows the photographed
// black doors with paired red papers. Other gates use local wood colours.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint, scene } from '../../graphics/model.js';

const { abs, sin, cos, min, max, PI } = Math;
const { clamp, smoothstep } = T.MathUtils;
const woods = new Map(),
  doors = new Map();
const metal = new T.MeshStandardMaterial({ color: 0xa78351, roughness: 0.45, metalness: 0.74 });
const hash = (n) => {
  const x = sin(n * 137.118) * 14765.238;
  return x - Math.floor(x);
};
function plank(style, sign) {
  const k = style + ' ' + sign;
  if (woods.has(k)) return woods.get(k);
  const map = paint(
    384,
    1024,
    (c, W, H) => {
      const base = ['#473529', '#843c2d', '#262425', '#713522', '#553728'][style];
      c.fillStyle = base;
      c.fillRect(0, 0, W, H);
      for (let i = 0; i < 6; i++) {
        const x = i * 64;
        c.fillStyle = 'rgba(255,200,147,' + hash(i + style) * 0.1 + ')';
        c.fillRect(x, 0, 64, H);
        for (let j = 0; j < 55; j++) {
          c.strokeStyle = j % 2 ? '#f2c69f16' : '#0b10131c';
          c.lineWidth = hash(j) * 2 + 0.3;
          const u = x + hash(i * 2587 + sign + j) * 64;
          c.beginPath();
          c.moveTo(u, 0);
          for (let m = 1; m <= 24; m++)
            c.lineTo(
              u + sin(m * 0.9 + j) * 1.31 + cos(j + i * 0.43 + m * 0.18) * 3.84 + hash(m + j) * 1.16,
              (m * H) / 24,
            );
          c.stroke();
        }
        c.fillStyle = '#110f0c9c';
        c.fillRect(x, 0, 2, H);
        c.fillStyle = '#eab89538';
        c.fillRect(x + 2, 0, 1, H);
      }
      for (const y of [0, 51, 492, 909, 968]) {
        c.fillStyle = '#100909b0';
        c.fillRect(0, y + 6, W, 56);
        c.fillStyle = base;
        c.fillRect(0, y, W, 55);
        c.fillStyle = '#feddae42';
        c.fillRect(0, y, W, 4);
        c.fillStyle = '#160d0e66';
        c.fillRect(0, y + 50, W, 3);
        for (let j = 0; j < 34; j++) {
          c.fillStyle = j % 3 ? '#1f100d28' : '#c17f6125';
          c.fillRect(0, y + hash(j * 7 + y) * 49, hash(j * 5) * W, 0.8);
        }
      }
      const grad = c.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#090608a1');
      grad.addColorStop(0.45, '#0000');
      grad.addColorStop(0.8, '#0000');
      grad.addColorStop(1, '#c7a28242');
      c.fillStyle = grad;
      c.fillRect(0, 0, W, H);
      for (let j = 0; j < 1950; j++) {
        const r = hash(j * 721 + sign);
        c.fillStyle = j % 2 ? '#be985a40' : '#2414064e';
        c.fillRect(hash(j * 0.67) * W, H * (1 - r ** 2.21), hash(j + 40) * 3.2, 1 + hash(j + 28) * 4.1);
      }
      if (style === 2) {
        // Characters are on separate pieces of red paper, as on the family hall.
        for (let j = 0; j < 2; j++) {
          c.save();
          c.translate(W * 0.49, 188 + j * 170);
          c.rotate((j === 0 ? 0.017 : -0.011) * sign);
          c.fillStyle = '#8c231a';
          c.fillRect(-68, -68, 136, 136);
          c.fillStyle = '#b32d22';
          c.fillRect(-63, -64, 125, 127);
          c.strokeStyle = '#c8814c';
          c.lineWidth = 2;
          c.strokeRect(-60, -60, 120, 120);
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.font = '103px brush,STKaiti,serif';
          c.fillStyle = '#f1dfab';
          c.fillText((sign < 0 ? '宗功' : '祖德')[j], 0, 4);
          c.restore();
        }
      }
    },
    18,
  );
  const material = new T.MeshStandardMaterial({ map, roughness: 0.843, bumpMap: map, bumpScale: 0.0024 });
  woods.set(k, material);
  return material;
}
function leaf(gate, s, span, height, style) {
  const pivot = new T.Group();
  gate.add(pivot);
  pivot.position.set(span * s, 0, 0);
  const board = new T.Mesh(new T.BoxGeometry(span - 0.009, height, 0.067), plank(style, s));
  board.position.set(-s * 0.5 * span, height * 0.5, 0);
  board.castShadow = board.receiveShadow = true;
  pivot.add(board);
  const parts = [],
    add = (geom, x, y, z) => {
      if (geom.index) geom = geom.toNonIndexed();
      parts.push(geom.translate(x, y, z));
    };
  const cx = (span - 0.131) * -s,
    cy = height * 0.475;
  add(new T.CylinderGeometry(0.079, 0.079, 0.016, 18).rotateX(PI * 0.5), cx, cy, 0.038);
  add(new T.TorusGeometry(0.058, 0.009, 7, 24), cx, cy, 0.059);
  add(new T.SphereGeometry(0.026, 9, 6), cx, cy, 0.066);
  add(new T.TorusGeometry(0.066, 0.009, 7, 21).rotateX(-0.13), cx, cy - 0.07, 0.081);
  for (const y of [0.026, 0.5, 0.917])
    for (const u of [0.068, 0.32, 0.67, 0.92]) {
      if (y === 0.5 && u > 0.65) continue;
      add(new T.SphereGeometry(0.014, 6, 4), -s * span * u, height * y, 0.032);
    }
  for (const y of [0.16, 0.83]) {
    add(new T.CylinderGeometry(0.025, 0.025, 0.164, 7), 0, height * y, 0.002);
    add(new T.BoxGeometry(0.203, 0.053, 0.01), -s * 0.106, height * y, -0.034);
  }
  const hardware = new T.Mesh(mergeGeometries(parts, false), metal);
  pivot.add(hardware);
  parts.forEach((g) => g.dispose());
  return pivot;
}
export function entrance(h, u, v, width = 1.652, bottom = 0.505, height = 2.397) {
  if (doors.has(h.id)) return;
  const gate = new T.Group();
  gate.name = h.title + ' · 双扇木门';
  gate.position.set(...h.at(u, bottom, v));
  gate.rotation.y = h.yaw;
  const style =
    h.id === 'H01'
      ? 2
      : h.id === 'H19'
        ? 1
        : h.id === 'H05' || h.id === 'H13'
          ? 3
          : h.id === 'H11' || h.id === 'H12'
            ? 4
            : 0;
  gate.visible = false;
  scene.add(gate);
  doors.set(h.id, { u, v, width, gate, height, style, h, t: 0, open: false });
}
export function updateDoors(dt, camera, walker) {
  const walking = walker?.active && !walker.flying;
  const houses=buildingDamage(scene);
  for (const d of doors.values()) {
    const { h, gate } = d;
    gate.visible = !houses.down(h.id) && camera.position.distanceToSquared(gate.position) < 148 ** 2;
    if (!gate.visible) {
      d.t = 0;
      d.open = false;
      continue;
    }
    // Keep the original 148 m visibility rule. Only generate the
    // hinges, ironwork and hand-painted wood for a visible pair.
    const halves=d.halves??=[-1,1].map(s=>leaf(gate,s,d.width/2,d.height,d.style));
    let reserve = 0;
    if (walking) {
      const p = walker.position,
        [x, z] = h.local(p.x, p.z);
      const lateral = abs(x - d.u),
        along = abs(z - d.v);
      const threshold = d.open ? 4.5 : min(5.45, 3.31 + walker.velocity.length() * 0.26);
      d.open = lateral < 1.86 && along < threshold && abs(p.y - h.y) < 2.22;
      if (d.open) reserve = 1 - smoothstep(along, 0.89, 2.18);
    } else d.open = false;
    d.t = max(reserve, clamp(d.t + dt * (d.open ? 1.92 : -1.14), 0, 1));
    const angle = 1.56 * smoothstep(d.t, 0, 1);
    halves[0].rotation.y = angle;
    halves[1].rotation.y = -angle;
  }
}
export function gateState() {
  return [...doors].filter(([id, d]) => d.gate.visible).map(([id, d]) => ({ id, open: d.open, t: d.t }));
}
