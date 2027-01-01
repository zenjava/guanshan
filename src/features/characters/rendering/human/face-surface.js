import * as T from 'three';
import { group, lerp, seed } from './sculpt.js';
import { humanAssets } from './resources.js';
export const gauss = (x, size) => Math.exp(-Math.pow(x / size, 2));
let noise;
function grain() {
  if (noise) return noise;
  let n = 512,
    data = new Uint8Array(n * n * 4),
    rand = seed(3748);
  for (let i = 0; i < n * n; i++) {
    let x = i % n,
      y = (i / n) | 0;
    let b = 161 + (rand() - 0.5) * 63 + (rand() > 0.92 ? -28 : 0) + 8 * Math.sin(x * 0.147 + Math.cos(y * 0.283));
    data.set([b, b, b, 255], i * 4);
  }
  noise = new T.DataTexture(data, n, n);
  noise.minFilter = T.LinearMipmapLinearFilter;
  noise.magFilter = T.LinearFilter;
  noise.generateMipmaps = true;
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.needsUpdate = true;
  return noise;
}
export function skinMaterial(tint, rough = 0.58, coated = false) {
  const m = new T.MeshPhysicalMaterial({
    color: tint,
    roughness: rough,
    vertexColors: true,
    side: T.DoubleSide,
    bumpMap: grain(),
    bumpScale: 0.000061,
    clearcoat: coated ? 0.11 : 0,
    clearcoatRoughness: 0.32,
  });
  return m;
}
export function colors(g, fn) {
  const a = g.attributes.position,
    c = new T.Float32BufferAttribute(new Float32Array(a.count * 3), 3);
  for (let i = 0; i < a.count; i++) c.setXYZ(i, ...fn(i, a.getX(i), a.getY(i), a.getZ(i)));
  g.setAttribute('color', c);
  return g;
}
export function piece(p, g, m, name, shadows = true) {
  const o = new T.Mesh(g, m);
  o.name = name;
  o.castShadow = o.receiveShadow = shadows;
  p.add(o);
  return o;
}
export function unit(p, name) {
  const u = group(p);
  u.name = name;
  return u;
}
export function skinmap(gloss = 0.65) {
  const m = new T.MeshStandardMaterial({
    color: 0xfff6f0,
    roughness: gloss,
    vertexColors: true,
    side: T.DoubleSide,
    map: humanAssets.face,
  });
  return m;
}
export function makeGrid(nx, ny, fn, skip, flip = false) {
  const pos = [],
    uv = [],
    rgb = [],
    index = [],
    params = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const [x, y, z, u, v, r = 1, g = 1, b = 1, state] = fn(i / nx, j / ny, i, j);
      pos.push(x, y, z);
      uv.push(u, v);
      rgb.push(r, g, b);
      params.push(state);
      if (i === nx || j === ny || skip?.(i, j)) continue;
      const a = j * (nx + 1) + i,
        b0 = a + 1,
        c = a + nx + 1,
        d = c + 1;
      if (flip) index.push(a, c, b0, b0, c, d);
      else index.push(a, b0, c, c, b0, d);
    }
  const geo = new T.BufferGeometry();
  for (const [k, a, n] of [
    ['position', pos, 3],
    ['uv', uv, 2],
    ['color', rgb, 3],
  ])
    geo.setAttribute(k, new T.Float32BufferAttribute(a, n));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return { geo, params, nx, ny, positions: geo.attributes.position, rest: geo.attributes.position.array.slice() };
}
export function capBounds(geo) {
  geo.computeBoundingSphere();
  geo.boundingSphere.radius += 0.034;
}
export function warp(grid, logic) {
  const { positions, rest, params } = grid;
  for (let i = 0; i < params.length; i++) {
    let k = i * 3;
    logic(positions, i, params[i], rest[k], rest[k + 1], rest[k + 2]);
  }
  positions.needsUpdate = true;
  grid.geo.computeVertexNormals();
}
export function region(point, nx, ny) {
  const at = (i, j) => point(0.5 + i / nx, j / ny);
  function uv(i, j) {
    if (Math.abs(i - Math.round(i)) < 0.000001 && Math.abs(j - Math.round(j)) < 0.000001)
      return at(Math.round(i), Math.round(j));
    const a = Math.floor(i),
      b = Math.floor(j),
      rows = [at(a, b), at(a + 1, b), at(a, b + 1), at(a + 1, b + 1)];
    return rows[0].map((x, k) => lerp(lerp(x, rows[1][k], i - a), lerp(rows[2][k], rows[3][k], i - a), j - b));
  }
  return { at, uv };
}
export function ellipse(p, mat, x, y, z, w, h, d, name) {
  const o = piece(p, new T.SphereGeometry(1, 36, 22), mat, name);
  if (mat.vertexColors) colors(o.geometry, () => [1, 1, 1]);
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  return o;
}

// Only solve the dense skin at assembly time. Three interpolates the
// displacement and normal fields on the GPU; the per-frame work is scalar.
// Several anatomical sections can share one position and normal buffer.
export function bindMorphs(parts, poses, solve) {
  const attributes = new Map();
  for (const part of parts) {
    const geo = part.geometry;
    let target = attributes.get(geo.attributes.position);
    if (!target) {
      target = { position: [], normal: [] };
      attributes.set(geo.attributes.position, target);
    }
    geo.morphTargetsRelative = true;
    geo.morphAttributes = target;
  }
  const originals = new Map();
  for (const part of parts) {
    for (const key of ['position', 'normal']) {
      const attr = part.geometry.attributes[key];
      if (!originals.has(attr)) originals.set(attr, attr.array.slice());
    }
  }
  for (const [pose, subtract] of poses) {
    solve(...pose);
    for (const [position, target] of attributes) {
      const g = parts.find(o => o.geometry.attributes.position === position).geometry;
      for (const key of ['position', 'normal']) {
        const attr = g.attributes[key],
          base = originals.get(attr);
        const delta = attr.array.slice();
        for (let i = 0; i < delta.length; i++) {
          delta[i] -= base[i];
          // Mixed deformation terms use the residual after the linear terms.
          if (subtract) for (const j of subtract) delta[i] -= target[key][j].array[i];
        }
        target[key].push(new T.BufferAttribute(delta, 3));
      }
    }
  }
  for (const [attr, rest] of originals) attr.array.set(rest);
  for (const part of parts) {
    part.updateMorphTargets();
    capBounds(part.geometry);
  }
  return parts.map(o => o.morphTargetInfluences);
}
