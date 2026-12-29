import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const steel = 0x85959f, alloy = 0xced8dc, ink = 0x192d3d, rubber = 0x16232e,
  dark = 0x31495a, ice = 0xedf6ff, orange = 0xffab32, red = 0xe63d28, blue = 0x008593;

// Bake vertex colours and normals once per prototype. Even the closest
// vehicle uses one draw for its body, with separate moving parts and glass.
export function liftWorkshop(root) {
  const temps = new Map(), colors = new Map(), resources = new Set();
  const own = resource => { resources.add(resource); return resource; };
  const paint = own(new T.MeshStandardMaterial({
    vertexColors: true, roughness: .48, metalness: .23, side: T.DoubleSide,
  }));
  const window = own(new T.MeshStandardMaterial({
    vertexColors: true, transparent: true, depthWrite: false, opacity: .29,
    roughness: .13, metalness: .08, side: T.DoubleSide,
  }));
  window.forceSinglePass = true;
  const src = new T.Vector3(), dst = new T.Vector3(), axis = new T.Vector3(0, 1, 0);
  const position = new T.Vector3(), scale = new T.Vector3(), rot = new T.Quaternion();
  const euler = new T.Euler(), transform = new T.Matrix4(), normal = new T.Matrix3();
  const unit = new T.Vector3();
  function prototype(key, spawn) {
    if (!temps.has(key)) temps.set(key, spawn());
    return temps.get(key);
  }
  function batch() {
    const pos = [], normals = [], rgb = [], index = [];
    function append(geo, tone) {
      if (!colors.has(tone)) colors.set(tone, new T.Color(tone));
      const color = colors.get(tone), base = pos.length / 3;
      const attr = geo.attributes;
      transform.compose(position, rot, scale);
      normal.getNormalMatrix(transform);
      for (let i = 0; i < attr.position.count; i++) {
        unit.fromBufferAttribute(attr.position, i).applyMatrix4(transform);
        pos.push(unit.x, unit.y, unit.z);
        unit.fromBufferAttribute(attr.normal, i).applyNormalMatrix(normal);
        normals.push(unit.x, unit.y, unit.z);
        rgb.push(color.r, color.g, color.b);
      }
      if (geo.index) {
        const array = geo.index.array;
        for (let i = 0; i < array.length; i++) index.push(base + array[i]);
      } else {
        for (let i = 0; i < attr.position.count; i++) index.push(base + i);
      }
    }
    function place(x, y, z, rx, ry, rz) {
      position.set(x, y, z);
      rot.setFromEuler(euler.set(rx, ry, rz, 'YXZ'));
    }
    function box(c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
      place(x, y, z, rx, ry, rz);
      scale.set(w, h, d);
      append(prototype('box', () => new T.BoxGeometry()), c);
    }
    function soft(c, x, y, z, w, h, d, radius, rx = 0, ry = 0, rz = 0) {
      place(x, y, z, rx, ry, rz);
      scale.set(1, 1, 1);
      append(prototype([w, h, d, radius].join(':'), () =>
        new RoundedBoxGeometry(w, h, d, 1, radius)), c);
    }
    function rod(c, a, b, radius, n = 8, taper = 1) {
      src.fromArray(a);
      dst.fromArray(b);
      position.lerpVectors(src, dst, .5);
      dst.sub(src);
      const len = dst.length();
      if (len < 1e-6) return;
      scale.set(radius, len, radius);
      rot.setFromUnitVectors(axis, dst.multiplyScalar(1 / len));
      append(prototype('r' + n + ':' + taper, () => new T.CylinderGeometry(taper, 1, 1, n)), c);
    }
    function tube(c, points, r, n) {
      for (let i = 1; i < points.length; i++) rod(c, points[i - 1], points[i], r, n);
    }
    function torus(c, x, y, z, r, thickness, rx = 0, ry = 0, n = 28) {
      place(x, y, z, rx, ry, 0);
      scale.set(1, 1, 1);
      append(prototype('t' + [r, thickness, n].join(':'), () =>
        new T.TorusGeometry(r, thickness, 6, n)), c);
    }
    // Closed loops of varying widths let the shell and the wrap-around glass
    // share an octagonal corner, without alpha blending over the door opening.
    function belt(c, rings, open = false) {
      const vertices = [], indices = [];
      for (const [y, x, z, r] of rings) {
        vertices.push(x, y, .56, x, y, z - r);
        for (let j = 0; j < 4; j++) {
          const cx = (j === 0 || j === 3 ? 1 : -1) * (x - r);
          const cz = (j < 2 ? 1 : -1) * (z - r);
          for (let i = j === 0 ? 1 : 0; i <= 3; i++) {
            const angle = (j + i / 3) * Math.PI * .5;
            vertices.push(cx + r * Math.cos(angle), y, cz + r * Math.sin(angle));
          }
        }
        vertices.push(x, y, -.56);
      }
      const n = vertices.length / (3 * rings.length);
      for (let j = 0; j < rings.length - 1; j++) {
        for (let i = 0; i < n - (open ? 1 : 0); i++) {
          const k = j * n + i, m = j * n + (i + 1) % n;
          indices.push(k, k + n, m, m, k + n, m + n);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      place(0, 0, 0, 0, 0, 0);
      scale.set(1, 1, 1);
      append(g, c);
      g.dispose();
    }
    function finish() {
      const g = own(new T.BufferGeometry());
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
      g.setIndex(index);
      g.computeBoundingSphere();
      return g;
    }
    return { box, soft, rod, tube, torus, belt, finish };
  }
  function fixed(name, geometry, x, y, z, cast = true, mat = paint) {
    const mesh = new T.Mesh(geometry, mat);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  }
  function pool(name, geometry, count, glass = false, cast = true) {
    const mesh = own(new T.InstancedMesh(geometry, glass ? window : paint, count));
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.castShadow = !glass && cast;
    mesh.receiveShadow = !glass;
    mesh.count = 0;
    root.add(mesh);
    return {
      reset() { mesh.count = 0; },
      put(matrix) { mesh.setMatrixAt(mesh.count++, matrix); },
      flush() {
        mesh.visible = mesh.count > 0;
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
      },
    };
  }
  function finish() {
    for (const geometry of temps.values()) geometry.dispose();
    temps.clear();
    colors.clear();
  }
  function dispose() {
    for (const resource of resources) resource.dispose();
    resources.clear();
    root.clear();
  }
  return { batch, fixed, pool, own, finish, dispose };
}
