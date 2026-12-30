import * as THREE from 'three';
import { palaceMaterials, seeded, PANEL } from './sky-palace-art.js';
import { workshop, mix, add } from './sky-palace-mesh.js';
import { makeGround, rim as palaceRim } from './sky-palace-land.js';
import { cliffBuilder } from './sky-palace-crags.js';
import { createHalls } from './sky-palace-halls.js';

const tau = Math.PI * 2;
const gold = 0xf4be53, bronze = 0xb67432, teal = 0x205f5a, white = 0xe8e0cf;

function gardens(p, ground, halls, root, materials) {
  const { shaft, rod, chain, place, face, finish } = p;
  const rng = seeded(46517);
  const trees = [];
  function peach(x, z, scale) {
    trees.push([x, z, scale]);
    ground.block(x, z, 2.45 * scale, 2.45 * scale);
    place(x, 0, z, rng() * tau, () => {
      const k = scale, trunk = 0x624737;
      shaft(0, 0, 0, 0.36 * k, 1.39 * k, 1.52 * k, white, 8);
      shaft(0, 0, 0.36 * k, 0.4 * k, 1.27 * k, 1.27 * k, 0x4f7754, 8);
      const origin = [0, 0.38 * k, 0], crotch = [0.29 * k, 2.58 * k, 0.22 * k];
      chain([origin, [-0.23 * k, 1.81 * k, 0], crotch], [0.5 * k, 0.34 * k, 0.27 * k], trunk, 9);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + rng() * 0.45, len = (1.36 + rng() * 1.58) * k;
        const base = mix(origin, crotch, 0.72 + rng() * 0.28);
        const b = add(base, Math.cos(a) * len * 0.53, (0.73 + rng() * 0.72) * k, Math.sin(a) * len * 0.53);
        const c = add(b, Math.cos(a) * len * 0.47, (0.21 + rng() * 1.19) * k, Math.sin(a) * len * 0.47);
        chain([base, b, c], [0.2 * k, 0.12 * k, 0.051 * k], trunk, 6);
        for (let j = 0; j < 4; j++) {
          const start = mix(b, c, 0.26 + rng() * 0.74), angle = a + (rng() - 0.5) * 3.9;
          const end = add(start, Math.sin(angle) * 0.84 * k, rng() * 1.38 * k, Math.cos(angle) * 0.84 * k);
          rod(start, end, 0.07 * k, 0.021 * k, 0x76503c, 4);
          for (let f = 0; f < 3; f++) {
            const r = (0.74 + rng() * 0.67) * k;
            const axis = tau * rng(), tilt = 0.23 + rng() * 1.27;
            const corner = (u, v) => add(end,
              r * (u * Math.cos(axis) - v * Math.sin(axis) * Math.cos(tilt)),
              r * v * Math.sin(tilt),
              r * (u * Math.sin(axis) + v * Math.cos(axis) * Math.cos(tilt)));
            face(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1),
              0xffffff, 0.83 + rng() * 0.32, 'flowers');
          }
        }
      }
    });
  }
  function stoneLantern(x, z) {
    ground.block(x, z, 0.99, 0.99);
    place(x, 0, z, Math.PI * 0.25, () => {
      shaft(0, 0, 0, 0.36, 0.78, 0.63, white, 8);
      shaft(0, 0, 0.36, 0.57, 0.58, 0.32, bronze, 8);
      shaft(0, 0, 0.57, 2.53, 0.29, 0.22, teal, 8);
      for (const y of [0.63, 2.17, 2.5]) shaft(0, 0, y, y + 0.095, 0.33, 0.33, gold, 8);
      shaft(0, 0, 2.62, 2.9, 0.35, 0.69, bronze, 6);
      shaft(0, 0, 2.9, 3.82, 0.55, 0.55, 0xffcf7a, 6, true, 'light');
      for (let j = 0; j < 6; j++) {
        const a = tau * (j + 0.5) / 6;
        shaft(0.56 * Math.sin(a), 0.56 * Math.cos(a), 2.88, 3.9, 0.045, 0.045, bronze, 4, false);
      }
      shaft(0, 0, 3.81, 3.93, 0.78, 0.82, gold, 6);
      shaft(0, 0, 3.93, 4.39, 0.84, 0.16, teal, 6);
      halls.finial(0, 4.36, 0, 0.34, false);
    });
  }
  for (const s of [-1, 1]) {
    for (const [x, z, k] of [[13.8, 44.1, 1.14], [29.4, 43.4, 1.28], [32.4, 26.4, 1.32],
      [20.2, 12.2, 1.23], [20.1, -4.7, 1.12], [30.1, -22.7, 1.6], [23.6, -29.4, 1.21],
      [31.2, -47.5, 1.38], [52, 9.9, 1.67], [53.5, 29.8, 1.52], [51.7, -25.2, 1.31]]) peach(x * s, z, k);
    for (const [x, z] of [[8.8, 50.4], [9.32, 38.4], [9.32, 26.6], [13.5, 13.6],
      [13.6, -8.8], [9.4, -24.8], [28.1, -16.5], [28.1, -7.6], [29.4, 15.7], [29.4, 24.5]]) {
      stoneLantern(x * s, z);
    }
    finish(s < 0 ? '西苑桃林' : '东苑桃林');
  }
  const count = 330;
  const coords = new Float32Array(count * 3), base = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [x, z, k] = trees[i % trees.length];
    base[i * 3] = x + (rng() - 0.5) * k * 6;
    base[i * 3 + 1] = rng() * 6.85;
    base[i * 3 + 2] = z + (rng() - 0.5) * k * 6;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(coords, 3).setUsage(THREE.DynamicDrawUsage));
  materials.petals = new THREE.PointsMaterial({ color: 0xffb6b7, size: 0.079, transparent: true,
    opacity: 0.89, depthWrite: false, sizeAttenuation: true });
  const petals = new THREE.Points(g, materials.petals);
  petals.name = '桃花飞絮';
  petals.frustumCulled = false;
  root.add(petals);
  return time => {
    for (let i = 0; i < count; i++) {
      const offset = i * 3, angle = time * 0.92 + i;
      const phase = (base[offset + 1] + time * (0.35 + i % 7 * 0.04)) % 6.85;
      coords[offset] = base[offset] + 0.5 * Math.sin(angle) + phase * 0.36;
      coords[offset + 1] = 6.85 - phase;
      coords[offset + 2] = base[offset + 2] + 0.51 * Math.cos(angle * 0.8);
    }
    g.attributes.position.needsUpdate = true;
  };
}

export const skyIsles = [[-113, -103, -5, 1.12, true], [117, -72, 11, 0.91, true], [-163, 39, 6, 1.26, false],
  [116, 69, -19, 1.03, true], [26, -163, 11, 1.27, false], [-82, 116, -37, 0.85, false]];
function islands(p, halls, materials, renderer) {
  const { place, finish } = p;
  const rng = seeded(78807);
  const crag = cliffBuilder(p, materials, renderer);
  crag(palaceRim, 54, 1, true);
  finish('天宫浮岩', false);
  for (const [x, z, y, k, hasFalls] of skyIsles) {
    place(x, y, z, rng() * tau, () => {
      const rim = [];
      // Reuse the old fourteen silhouette samples, keeping the tower orientations
      // and storey counts stable when the cliff tessellation changes.
      const knots = Array.from({ length: 14 }, rng), phase = tau * rng();
      for (let j = 0; j < 23; j++) {
        const a = tau * j / 23, t = j * knots.length / 23, index = Math.floor(t);
        const noise = knots[index] + (knots[(index + 1) % knots.length] - knots[index]) * (t - index);
        const r = (15.21 + 1.71 * Math.sin(3 * a) + 1.45 * Math.cos(5 * a + phase) + noise * 2.45) * k;
        rim.push([Math.cos(a) * r * 1.13, Math.sin(a) * r * 0.94]);
      }
      crag(rim, k * 34, k, false, hasFalls);
      halls.tower(PANEL.MOON, 3 + Math.floor(rng() * 3), k * 1.32, true);
    });
  }
  finish('云海外的仙山', false, false);
}

export function createSkyPalace({ scene, renderer }) {
  const root = new THREE.Group();
  root.name = '万仞天阙';
  const materials = palaceMaterials(renderer);
  const p = workshop(root, materials);
  const ground = makeGround(p);
  const halls = createHalls(p, ground);
  const wind = gardens(p, ground, halls, root, materials);
  islands(p, halls, materials, renderer);
  scene.add(root);
  wind(0);
  let time = 0;
  let disposed = false;
  return {
    floorAt: ground.floorAt,
    walkable: ground.walkable,
    update(dt, elapsed) {
      if (disposed) return;
      time = Number.isFinite(elapsed) ? elapsed : time + (dt || 0);
      materials.water.uniforms.time.value = time;
      materials.cascade.uniforms.time.value = time;
      wind(time);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      root.traverse(node => node.geometry?.dispose());
      for (const mat of Object.values(materials)) {
        mat.map?.dispose();
        mat.normalMap?.dispose();
        mat.dispose();
      }
      root.clear();
    },
  };
}
