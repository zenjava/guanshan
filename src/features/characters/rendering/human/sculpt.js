import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const V = (...a) => new T.Vector3(...a),
  Q = () => new T.Quaternion(),
  up = V(0, 1, 0),
  down = V(0, -1, 0),
  front = V(0, 0, 1);
export const { sin, cos, PI, abs, sqrt, max, min, exp } = Math,
  TAU = 2 * PI,
  D = PI / 180,
  { lerp, clamp, smoothstep: smooth } = T.MathUtils;
export const colors = {
  gold: 0xcb944e,
  brass: 0x997042,
  light: 0xf7d597,
  iron: 0x425063,
  silver: 0xc0ccdc,
  edge: 0xeaf1ff,
  dark: 0x18212d,
  leather: 0x4b2b20,
  black: 0x15181a,
  red: 0x942921,
  jade: 0x2caca5,
};
export const group = (p, x = 0, y = 0, z = 0) => {
  let g = new T.Group();
  g.position.set(x, y, z);
  p?.add(g);
  return g;
};
import { humanAssets } from './resources.js';
function cloth() {
  const rand = seed(834);
  let n = 256,
    data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    let x = i % n,
      y = i >> 8,
      g = 191 + 18 * sin(TAU * x * 0.25) * cos(TAU * y * 0.25) + 14 * sin(TAU * y * 0.5 + 0.81) + 45 * rand();
    data.set([g, g, g, 255], i * 4);
  }
  let a = new T.DataTexture(data, n, n);
  a.wrapS = a.wrapT = T.RepeatWrapping;
  a.magFilter = T.LinearFilter;
  a.minFilter = T.LinearMipmapLinearFilter;
  a.generateMipmaps = true;
  a.needsUpdate = true;
  return a;
}
let linen;
const styles = {
  steel: [0.64, 0.34],
  silk: [0.13, 0.54],
  woven: [0.02, 0.91],
  leather: [0.07, 0.56],
  hair: [0.03, 0.69],
  skin: [0, 0.76],
  stone: [0.12, 0.78],
  glint: [0.76, 0.23],
  face: [0.01, 0.77],
};
const mats = {};
export function material(type) {
  if (!mats[type]) {
    const [metalness, roughness] = styles[type] || styles.woven;
    let m = new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: T.DoubleSide });
    if (['woven', 'silk', 'leather'].includes(type)) {
      m.map = linen ??= cloth();
      m.bumpMap = linen;
      m.bumpScale = 0.00013;
    }
    if (type === 'face') m.map = humanAssets.face;
    mats[type] = m;
  }
  return mats[type];
}
export function mesh(p, geo, col, type = 'woven', x = 0, y = 0, z = 0, rot) {
  let o = new T.Mesh(geo, material(type));
  o.userData.col = col;
  o.position.set(x, y, z);
  if (rot) o.rotation.set(...rot);
  p.add(o);
  return o;
}
export function batch(p) {
  let src = new Map();
  for (let o of [...p.children]) {
    if (!o.isMesh || o.userData.col == null) continue;
    o.updateMatrix();
    let g = o.geometry;
    g.applyMatrix4(o.matrix);
    const pos = g.attributes.position,
      col = new T.Color(o.userData.col),
      c = [];
    if (!g.attributes.color) {
      for (let j = 0; j < pos.count; j++) {
        let x = pos.getX(j),
          y = pos.getY(j),
          z = pos.getZ(j);
        let shade = 1 + 0.034 * cos(x * 76 - y * 43 + z * 52) + 0.019 * sin(x * 121 + y * 187 + z * 109);
        c.push(col.r * shade, col.g * shade, col.b * shade);
      }
      g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    }
    if (!g.index) {
      const idx = Array.from({ length: pos.count }, (_, j) => j);
      g.setIndex(idx);
    }
    if (!src.has(o.material)) src.set(o.material, []);
    src.get(o.material).push(g);
    p.remove(o);
  }
  for (let [m, a] of src) {
    let o = new T.Mesh(mergeGeometries(a), m);
    o.castShadow = o.receiveShadow = true;
    p.add(o);
    for (let g of a) g.dispose();
  }
  return p;
}
export function box(p, c, x, y, z, w, h, d, r = 0.005, type = 'leather', rot) {
  return mesh(
    p,
    r ? new RoundedBoxGeometry(w, h, d, 1, min(w * 0.49, h * 0.49, d * 0.49, r)) : new T.BoxGeometry(w, h, d),
    c,
    type,
    x,
    y,
    z,
    rot
  );
}
export function bulb(p, c, x, y, z, w, h, d, type = 'leather', rot, n = 16) {
  let g = new T.SphereGeometry(1, n, max(6, (n * 0.65) | 0)).scale(w, h, d);
  return mesh(p, g, c, type, x, y, z, rot);
}
export function rod(p, c, a, b, r = 0.01, R = r, type = 'steel', n = 12) {
  const x = V(...a),
    y = V(...b),
    d = y.clone().sub(x);
  let o = mesh(p, new T.CylinderGeometry(R, r, d.length(), n), c, type, ...x.lerp(y, 0.5).toArray());
  o.quaternion.setFromUnitVectors(up, d.normalize());
  return o;
}
export function cord(p, c, pts, r = 0.003, type = 'steel', n = 6, k = 2) {
  return mesh(
    p,
    new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a => V(...a))), max(4, pts.length * k), r, n),
    c,
    type
  );
}
export function ring(p, c, x, y, z, rx, rz, r, type = 'steel', rot = [0, 0, 0], n = 36) {
  let g = new T.TorusGeometry(rx, r, 6, n).rotateX(-PI / 2).scale(1, 1, rz / rx);
  return mesh(p, g, c, type, x, y, z, rot);
}
export function surface(nx, ny, point, flip = false) {
  const pos = [],
    uv = [],
    ids = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      let a = point(i / nx, j / ny, i, j);
      pos.push(a[0], a[1], a[2]);
      uv.push(a[3] ?? i / nx, a[4] ?? j / ny);
      if (i < nx && j < ny) {
        let l = j * (nx + 1) + i,
          r = l + 1,
          b = l + nx + 1;
        if (flip) ids.push(l, b, r, b, b + 1, r);
        else ids.push(l, r, b, b, r, b + 1);
      }
    }
  let g = new T.BufferGeometry();
  for (let [key, d, n] of [
    ['position', pos, 3],
    ['uv', uv, 2],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(d, n));
  g.setIndex(ids);
  g.computeVertexNormals();
  return g;
}
// Cross sections in ascending or descending order. Ridges soften into the restraints at a cuff.
export function loft(p, c, rows, type = 'woven', folds = 0, n = 32, warp) {
  let k = rows.length - 1,
    sub = folds ? 4 : 1;
  let g = surface(
    n,
    k * sub,
    (u, t, i, j) => {
      let a = u * TAU,
        h = j / sub,
        m = min(k - 1, h | 0),
        s = h - m;
      let row = (q, v) => rows[clamp(q, 0, k)][v] || 0;
      let val = v => {
        let B = row(m, v),
          C = row(m + 1, v);
        return (
          lerp(B, C, s) +
          (v && folds
            ? 0.5 * s * (1 - s) * ((1 - s) * (2 * B - row(m - 1, v) - C) + s * (2 * C - B - row(m + 2, v)))
            : 0)
        );
      };
      let y = val(0),
        rx = val(1),
        rz = val(2),
        dz = val(3),
        dx = val(4);
      let ripple =
        folds *
        min(1, 4 * t, 4 - 4 * t) *
        (0.33 * sin(8 * a + 6 * t) +
          0.23 * cos(12 * a - 3 * t) +
          0.23 * sin(5 * a + sin(11 * t)) +
          0.69 * sin(85 * y + 3 * sin(2 * a + 5 * t) + 1.6 * sin(4 * a + t)) +
          0.25 * cos(169 * y - 3 * a + sin(t * 15) * 3));
      let b = [dx + sin(a) * (rx + ripple), y, dz + cos(a) * (rz + ripple), 2 * u, 5 * y];
      warp?.(b, a, t);
      return b;
    },
    rows[0][0] > rows[k][0]
  );
  return mesh(p, g, c, type);
}
export function fan(p, c, outline, z, d = 0.002, type = 'steel', bevel = 0.001) {
  let g = new T.ExtrudeGeometry(new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y))), {
    depth: d,
    bevelEnabled: !!bevel,
    bevelSegments: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  return mesh(p, g, c, type, 0, 0, z);
}
export function seed(x) {
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
}
