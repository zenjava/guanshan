import * as THREE from 'three';

const TAU = 2 * Math.PI;
const white = 0xffffff;
const painted = new Set([0xf4be53, 0xd99939, 0xffdf8a, 0xb67432, 0x99702f]);
const unitUV = [0, 0, 1, 0, 1, 1, 0, 1];
const panels = Array.from({ length: 16 }, (_, tile) => {
  const u = (tile % 4) * 0.25 + 0.0035;
  const v = 0.75 - Math.floor(tile / 4) * 0.25 + 0.0035;
  return [u, v, u + 0.243, v, u + 0.243, v + 0.243, u, v + 0.243];
});

export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const add = (a, x, y, z) => [a[0] + x, a[1] + y, a[2] + z];

// Append each face once to a growing packed buffer. This avoids thousands of
// temporary Three geometries for rail posts, bracket sets and curved roof bays.
class Batch {
  constructor() {
    this.data = new Float32Array(11 * 512);
    this.indices = new Uint32Array(768);
    this.count = 0;
    this.used = 0;
  }

  face(t, a, b, c, d, color, shade, uv) {
    const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2];
    const x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2];
    const nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
    const inv = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    const size = d ? 4 : 3;
    let buffer = this.data, indices = this.indices;
    if ((this.count + size) * 11 > buffer.length) {
      this.data = new Float32Array(buffer.length * 2);
      this.data.set(buffer);
      buffer = this.data;
    }
    if (this.used + 6 > indices.length) {
      this.indices = new Uint32Array(indices.length * 2);
      this.indices.set(indices);
      indices = this.indices;
    }
    const vertex = this.count;
    const worldX = (t.c * nx + t.s * nz) * inv;
    const worldZ = (-t.s * nx + t.c * nz) * inv;
    const red = color.r * shade, green = color.g * shade, blue = color.b * shade;
    let offset = vertex * 11;
    for (let k = 0; k < size; k++) {
      const p = k === 0 ? a : k === 1 ? b : k === 2 ? c : d;
      buffer[offset++] = t.x + p[0] * t.c + p[2] * t.s;
      buffer[offset++] = p[1] + t.y;
      buffer[offset++] = t.z - p[0] * t.s + p[2] * t.c;
      // Continuous rock strata carry a shared slope across neighbouring faces.
      // A small contribution from the face keeps each broken edge visible.
      if (p.length === 6) {
        buffer[offset++] = (p[3] * t.c + p[5] * t.s) * 0.84 + worldX * 0.16;
        buffer[offset++] = p[4] * 0.84 + ny * inv * 0.16;
        buffer[offset++] = (-p[3] * t.s + p[5] * t.c) * 0.84 + worldZ * 0.16;
      } else {
        buffer[offset++] = worldX;
        buffer[offset++] = ny * inv;
        buffer[offset++] = worldZ;
      }
      buffer[offset++] = red;
      buffer[offset++] = green;
      buffer[offset++] = blue;
      buffer[offset++] = uv[k * 2];
      buffer[offset++] = uv[k * 2 + 1];
    }
    indices[this.used++] = vertex;
    indices[this.used++] = vertex + 1;
    indices[this.used++] = vertex + 2;
    if (d) {
      indices[this.used++] = vertex;
      indices[this.used++] = vertex + 2;
      indices[this.used++] = vertex + 3;
    }
    this.count += size;
  }

  finish() {
    const g = new THREE.BufferGeometry();
    const buffer = new THREE.InterleavedBuffer(this.data.slice(0, this.count * 11), 11);
    const attr = (name, size, offset) => g.setAttribute(name,
      new THREE.InterleavedBufferAttribute(buffer, size, offset));
    attr('position', 3, 0);
    attr('normal', 3, 3);
    attr('color', 3, 6);
    attr('uv', 2, 9);
    const idx = this.indices.subarray(0, this.used);
    g.setIndex(new THREE.BufferAttribute(this.count > 65535 ? idx.slice() : new Uint16Array(idx), 1));
    g.computeBoundingSphere();
    return g;
  }
}

export function workshop(root, materials) {
  let t = { x: 0, y: 0, z: 0, c: 1, s: 0 };
  const layers = new Map(), colors = new Map();
  const world = (x, y, z) => [t.x + x * t.c + z * t.s, t.y + y, t.z - x * t.s + z * t.c];
  function place(x, y, z, turn, make) {
    const parent = t;
    const [wx, wy, wz] = world(x, y, z);
    const c = Math.cos(turn), s = Math.sin(turn);
    t = { x: wx, y: wy, z: wz, c: t.c * c - t.s * s, s: t.s * c + t.c * s };
    make();
    t = parent;
  }
  function finish(name, cast = true, receive = true) {
    for (const [key, batch] of layers) {
      const mesh = new THREE.Mesh(batch.finish(), materials[key]);
      mesh.name = name + ' · ' + key;
      mesh.castShadow = cast && key !== 'light' && key !== 'water' && key !== 'bagua';
      mesh.receiveShadow = receive;
      root.add(mesh);
    }
    layers.clear();
  }

  function face(a, b, c, d, tone, shade = 1, key, uv = unitUV) {
    const mat = key || (painted.has(tone) ? 'gilt' : 'solid');
    if (!layers.has(mat)) layers.set(mat, new Batch());
    if (!colors.has(tone)) colors.set(tone, new THREE.Color(tone));
    layers.get(mat).face(t, a, b, c, d, colors.get(tone), shade, uv);
  }
  const art = (a, b, c, d, id, shade = 1, tone = white) =>
    face(a, b, c, d, tone, shade, 'art', panels[id]);
  const panel = (x, y, z, w, h, id, shade = 1, tone = white) =>
    art([x - w / 2, y, z], [x + w / 2, y, z],
      [x + w / 2, y + h, z], [x - w / 2, y + h, z], id, shade, tone);

  function prism(bottom, top, tone, shade = 1, caps = true, key) {
    for (let j = 0, i = bottom.length - 1; j < bottom.length; i = j++) {
      face(bottom[i], bottom[j], top[j], top[i], tone, shade, key);
    }
    if (!caps) return;
    if (top.length === 4) {
      face(top[0], top[1], top[2], top[3], tone, shade, key);
      face(bottom[3], bottom[2], bottom[1], bottom[0], tone, shade * 0.67, key);
    } else {
      for (let i = 1; i < top.length - 1; i++) {
        face(top[0], top[i], top[i + 1], null, tone, shade, key);
        face(bottom[0], bottom[i + 1], bottom[i], null, tone, shade * 0.65, key);
      }
    }
  }
  function box(x, y, z, w, h, d, color, shade = 1, key) {
    const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2;
    const u = y - h / 2, v = y + h / 2;
    prism([[a, u, e], [b, u, e], [b, u, c], [a, u, c]],
      [[a, v, e], [b, v, e], [b, v, c], [a, v, c]], color, shade, true, key);
  }

  function shaft(x, z, y1, y2, r1, r2, tone, count = 12, caps = true, key) {
    const b = [], e = [];
    for (let j = 0; j < count; j++) {
      const c = Math.cos((j + 0.5) * TAU / count), s = Math.sin((j + 0.5) * TAU / count);
      b.push([x + s * r1, y1, z + c * r1]);
      e.push([x + s * r2, y2, z + c * r2]);
    }
    prism(b, e, tone, 1, caps, key);
  }
  function rod(a, b, r1, r2, col, count = 6, caps = false, key) {
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
    const horizontal = Math.sqrt(x * x + z * z);
    const length = Math.sqrt(x * x + y * y + z * z);
    if (length < 0.0001) return;
    const tx = horizontal > 0.0001 ? z / horizontal : 1;
    const tz = horizontal > 0.0001 ? -x / horizontal : 0;
    const ux = -tz * y / length, uy = (tz * x - tx * z) / length, uz = tx * y / length;
    const start = [], end = [];
    for (let j = 0; j < count; j++) {
      const angle = ((j + 0.5) * TAU) / count;
      const c = Math.cos(angle), s = Math.sin(angle);
      const dx = tx * c + ux * s, dy = uy * s, dz = tz * c + uz * s;
      start.push(add(a, dx * r1, dy * r1, dz * r1));
      end.push(add(b, dx * r2, dy * r2, dz * r2));
    }
    prism(start, end, col, 1, caps, key);
  }
  function chain(points, radius, color, count = 6) {
    for (let i = 1; i < points.length; i++) {
      const r1 = Array.isArray(radius) ? radius[i - 1] : radius;
      const r2 = Array.isArray(radius) ? radius[i] : radius;
      rod(points[i - 1], points[i], r1, r2, color, count);
    }
  }
  return { face, art, panel, rod, chain, shaft, box, place, world, finish };
}
