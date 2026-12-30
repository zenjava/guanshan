import * as T from 'three';

const { PI, cos, sin, abs, sign } = Math;
const { smoothstep } = T.MathUtils;
const TAU = PI * 2;

// Metric UVs keep the ripstop fabric at the same scale on the sleeves and body.
// The taller warp and weft ribs run through an otherwise fine twill.
export function ripstop() {
  const size = 128, data = new Uint8Array(size * size);
  let seed = 9069;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[y * size + x] = 149 + 32 * sin(PI * (x + y) / 2) + 17 * cos(PI * y) +
      (x % 16 < 2 || y % 16 < 2 ? 38 : 0) + (seed >>> 26) * .36;
  }
  const map = new T.DataTexture(data, size, size, T.RedFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// A single indexed mesh per independently moving item. On the body, the
// transforms of the bones are absolute IK solutions in the same local space.
// Only the blend zones at joints need a second weight.
export function tailor() {
  const positions = [], colors = [], uvs = [], seams = [], indices = [];
  const bones = [], boneIds = [], weights = [];
  const tint = new T.Color();
  function bone(name, x, y, z = 0) {
    const part = new T.Bone();
    part.position.set(x, y, z);
    part.name = name;
    part.userData.index = bones.length;
    bones.push(part);
    return part;
  }
  function blend(a, b, min, max) {
    return (x, y) => [a, b, smoothstep(y, min, max)];
  }
  function vertex(bind, color, x, y, z, shade = 1, u = 0, v = 0) {
    positions.push(x, y, z);
    tint.set(color).multiplyScalar(shade);
    colors.push(tint.r, tint.g, tint.b);
    uvs.push(u * 8, v * 8);
    if (!bind) return;
    const joint = typeof bind === 'function' ? bind(x, y, z) : bind;
    if (Array.isArray(joint)) {
      boneIds.push(joint[0].userData.index, joint[1].userData.index, 0, 0);
      weights.push(1 - joint[2], joint[2], 0, 0);
    } else {
      boneIds.push(joint.userData.index, 0, 0, 0);
      weights.push(1, 0, 0, 0);
    }
  }
  function join(n, rows, mat = 0, reverse = false) {
    const start = positions.length / 3 - (n + 1) * rows;
    const batch = indices[mat] ||= [];
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < n; i++) {
      const a = start + (n + 1) * j + i, b = a + n + 1;
      if (reverse) batch.push(a, b, a + 1, b, b + 1, a + 1);
      else batch.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  // Rows are [height, horizontal and sagittal radii, forward offset,
  // lateral offset, occlusion]. The section exponent controls corner rounding.
  function shell(bind, color, rows, { x = 0, z = 0, n = 20, mat = 0, power = 1, folds = 0, warp } = {}) {
    let span = 0, length = 0;
    for (const row of rows) span = Math.max(span, row[1], row[2]);
    const curve = t => sign(t) * abs(t) ** power;
    for (let j = 0; j < rows.length; j++) {
      const [h, w, d, dz = 0, dx = 0, ao = 1] = rows[j];
      const first = positions.length / 3;
      seams.push(first, first + n);
      if (j) {
        const last = rows[j - 1];
        length += Math.hypot(h - last[0], w - last[1], d - last[2]);
      }
      for (let i = 0; i <= n; i++) {
        const a = i === n ? 0 : TAU * i / n, s = sin(a), f = cos(a);
        const crease = folds * (.58 * sin(7 * a + h * 34) + .28 * sin(11 * a - h * 29) + .14 * sin(4 * a + h * 89));
        const p = {
          x: x + dx + w * curve(s) * (1 + crease), y: h,
          z: z + dz + d * curve(f) * (1 + crease), shade: ao * (1 + 2 * crease),
          color,
        };
        if (warp) warp(p, s, f, a, j);
        vertex(bind, p.color, p.x, p.y, p.z, p.shade, span * TAU * i / n, length);
      }
    }
    join(n, rows.length, mat);
  }
  function oval(bind, color, x, y, z, w, h, d, mat = 0, n = 12, m = 7) {
    const rows = [];
    for (let j = 0; j <= m; j++) {
      const a = PI * (j / m - .5);
      rows.push([y + h * sin(a), w * cos(a), d * cos(a), 0, 0, .91 + .09 * sin(a)]);
    }
    shell(bind, color, rows, { x, z, n, mat });
  }
  function cord(bind, color, path, radius, mat = 0, sides = 6) {
    const curve = new T.CatmullRomCurve3(path.map(v => new T.Vector3(...v)));
    const count = (path.length - 1) * (path.length === 2 ? 1 : 3);
    const tube = new T.TubeGeometry(curve, count, radius, sides);
    const p = tube.attributes.position;
    for (let i = 0; i < p.count; i++) vertex(bind, color, p.getX(i), p.getY(i), p.getZ(i));
    join(sides, count + 1, mat);
    tube.dispose();
  }
  function ribbon(bind, color, rows, mat = 0, reverse = false) {
    for (const [x, y, z, dx, dy = 0, dz = 0] of rows) {
      vertex(bind, color, x - dx, y - dy, z - dz, .88, 0, y);
      vertex(bind, color, x + dx, y + dy, z + dz, 1, 2 * dx, y);
    }
    join(1, rows.length, mat, reverse);
  }
  function finish(name, material) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    if (bones.length) {
      g.setAttribute('skinIndex', new T.Uint16BufferAttribute(boneIds, 4));
      g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
    }
    const index = [];
    indices.forEach((batch, i) => {
      if (Array.isArray(material)) g.addGroup(index.length, batch.length, i);
      for (const a of batch) index.push(a);
    });
    g.setIndex(index);
    g.computeVertexNormals();
    const normal = g.attributes.normal, a = new T.Vector3(), b = new T.Vector3();
    for (let i = 0; i < seams.length; i += 2) {
      const u = seams[i], v = seams[i + 1];
      a.fromBufferAttribute(normal, u).add(b.fromBufferAttribute(normal, v)).normalize();
      normal.setXYZ(u, a.x, a.y, a.z);
      normal.setXYZ(v, a.x, a.y, a.z);
    }
    const mesh = bones.length ? new T.SkinnedMesh(g, material) : new T.Mesh(g, material);
    if (bones.length) {
      mesh.add(...bones);
      mesh.bind(new T.Skeleton(bones));
      mesh.frustumCulled = false;
    }
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  return { bone, blend, vertex, join, shell, oval, cord, ribbon, finish,
    get count() { return positions.length / 3; },
  };
}
