import * as T from 'three';

const { abs, min, max, round, sin, cos, sqrt } = Math;
const clamp = v => min(1, max(0, v));
export const apronBounds = { left:-740, right:860, back:540, front:-4740 };

// Corduroy is described in piste coordinates, so the ridges go around
// corners with the snowcat. Attenuate the fine component before aliasing.
function groomedSnow(surface, noise) {
  const snow = new T.MeshStandardMaterial({
    color:0xffffff, vertexColors:true, metalness:0, roughness:.81, envMapIntensity:.58,
  });
  snow.name = '霁雪岭 · 风蚀雪纹与压雪机履带';
  snow.customProgramCacheKey = () => 'snow-rake-1';
  snow.onBeforeCompile = shader => {
    shader.uniforms.firn = { value:noise };
    shader.vertexShader = 'attribute vec3 pista; varying vec3 vRun; varying vec2 vMountain;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vRun = pista;
        vMountain = position.xz;`);
    shader.fragmentShader = 'uniform sampler2D firn; varying vec3 vRun; varying vec2 vMountain;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec3 frost = texture2D(firn, vMountain * .0053).rgb;
        vec3 dust = texture2D(firn, vMountain * vec2(.018, .041)).bgr;
        float lee = frost.r * .65 + dust.r * .35 - .5;
        float groomed = smoothstep(.42, .79, vRun.z);
        float iceSheet = smoothstep(.884, .971, vRun.z);
        float band = vRun.x / 4.28 + .006 * sin(.62 * vRun.y);
        float groove = band * 75.;
        float comb = cos(6.2831853 * groove);
        float fine = 1. - smoothstep(.16, .66, fwidth(groove));
        float wide = 1. - smoothstep(.05, .38, fwidth(band));
        float seam = 1. - smoothstep(.002, .032, abs(fract(band) - .5));
        float compress = .027 * cos(6.2831853 * band) - .083 * seam;
        float grain = (dust.b - .5) * .047 + (frost.g - .5) * .082;
        diffuseColor.rgb *= 1. + groomed * (.072 * comb * fine + wide * compress) +
          grain + lee * (.12 - .06 * groomed);
        diffuseColor.rgb *= mix(vec3(1.), vec3(.755,.891,.986), iceSheet);
      `).replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor = .92 - .17 * groomed - .38 * iceSheet + .105 * lee;
      `);
  };
  surface.decorate(snow);
  return snow;
}

// All rings use the same world lattice. At a border pairs of small cells
// share a coarse endpoint. The empty centre of the next ring follows that
// exact rectangle; no skirts, depth offsets, or overlapping snow layers.
const stride = 12;
function grid(parent, material, dx, dz, step, outer) {
  const geo = new T.BufferGeometry();
  const nx = dx + 1, nz = dz + 1;
  const data = new Float32Array(nx * nz * stride);
  const attrs = new T.InterleavedBuffer(data, stride);
  if (!outer) attrs.setUsage(T.DynamicDrawUsage);
  for (const [name, start] of [['position',0], ['normal',3], ['color',6], ['pista',9]]) {
    geo.setAttribute(name, new T.InterleavedBufferAttribute(attrs, 3, start));
  }
  const Index = nx * nz > 65535 ? Uint32Array : Uint16Array;
  const faces = new Index(dx * dz * 6);
  geo.setIndex(new T.BufferAttribute(faces, 1).setUsage(T.DynamicDrawUsage));
  const mesh = new T.Mesh(geo, material);
  mesh.name = outer ? '雪谷 · 冰碛阶地' : '雪道 · ' + (step * 100).toFixed(1) + ' cm';
  mesh.receiveShadow = !outer;
  mesh.frustumCulled = false;
  parent.add(mesh);
  let x0 = Infinity, z0 = Infinity, oldHoleX = NaN, oldHoleZ = NaN;
  const limits = { x:0, z:0, size:step * dx, data, nx };
  let coarse = null;

  function index(i, j) {
    if (!outer) {
      if (i === 0 || i === dx) j &= ~1;
      if (j === 0 || j === dz) i &= ~1;
    }
    return i + nx * j;
  }
  // Build the regular lattice once, with its original stitched borders.
  // The missing inner square has constant area. When it moves, all face
  // indices before both top edges and after both bottom edges stay valid.
  const lattice = new Index(faces.length);
  for (let j = 0, k = 0; j < dz; j++) {
    for (let i = 0; i < dx; i++) {
      const a = index(i, j), b = index(i + 1, j);
      const c = index(i, j + 1), d = index(i + 1, j + 1);
      lattice[k++] = a; lattice[k++] = c; lattice[k++] = b;
      lattice[k++] = b; lattice[k++] = c; lattice[k++] = d;
    }
  }
  function cut(hole) {
    const left = hole ? round((hole.x - x0) / step) : -1;
    const top = hole ? round((hole.z - z0) / step) : -1;
    if (left === oldHoleX && top === oldHoleZ) return;
    const n = hole ? round(hole.size / step) : 0;
    const first = Number.isNaN(oldHoleZ);
    const start = first ? 0 : min(top, oldHoleZ);
    const end = first ? dz : max(top, oldHoleZ) + n;
    oldHoleX = left; oldHoleZ = top;
    const begin = start * dx * 6;
    let head = begin;
    let cursor = begin;
    for (let j = top; j < top + n; j++) {
      const stop = (j * dx + left) * 6;
      faces.set(lattice.subarray(cursor, stop), head);
      head += stop - cursor;
      cursor = stop + n * 6;
    }
    faces.set(lattice.subarray(cursor, end * dx * 6), head);
    geo.setDrawRange(0, (dx * dz - n * n) * 6);
    if (!first) geo.index.addUpdateRange(begin, ((end - start) * dx - n * n) * 6);
    geo.index.needsUpdate = true;
  }
  function fill(probe, i0, j0, i1, j1) {
    const ox = coarse ? round((x0 - coarse.x) / step) : 0;
    const oz = coarse ? round((z0 - coarse.z) / step) : 0;
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const slot = (nx * j + i) * stride;
      // All rings lie on one binary lattice. Every other vertex of every
      // other row is exactly shared; only the normals depend on resolution.
      if (coarse && !(((i + ox) | (j + oz)) & 1)) {
        const k = ((i + ox) / 2 + (j + oz) / 2 * coarse.nx) * stride;
        const src = coarse.data;
        data[slot] = src[k]; data[slot + 1] = src[k + 1]; data[slot + 2] = src[k + 2];
        for (let c = 6; c < stride; c++) data[slot + c] = src[k + c];
        continue;
      }
      const x = x0 + step * i, z = z0 + step * j, p = probe(x, z);
      const k = clamp((abs(p.d) - p.width * .5 + 3.5) / 8);
      const out = clamp((abs(p.d) - p.width * .5) / 39);
      const blue = .048 * out + .059 * k;
      const scale = .973 + .037 * sin(.075 * x + .017 * z) +
        .025 * cos(.049 * z - .026 * x) + .036 * sin(.027 * z + .009 * x);
      data[slot] = x; data[slot + 1] = p.y; data[slot + 2] = z;
      const dye=p.width?p.dye||0:0;
      data[slot + 6] = (.78 - 1.17 * blue) * scale * (1-.76*dye);
      data[slot + 7] = (.852 - .78 * blue) * scale * (1-.39*dye);
      data[slot + 8] = (.937 - .27 * blue) * scale * (1-.092*dye);
      data[slot + 9] = p.d; data[slot + 10] = p.s;
      data[slot + 11] = p.packed * (1 - k);
    }
  }
  function normals(i0, j0, i1, j1) {
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const k = (nx * j + i) * stride + 1;
      const x = (data[i ? k - stride : k] - data[i < dx ? k + stride : k]) *
        (i && i < dx ? .5 : 1);
      const z = (data[j ? k - nx * stride : k] - data[j < dz ? k + nx * stride : k]) *
        (j && j < dz ? .5 : 1);
      const r = 1 / sqrt(x * x + step * step + z * z);
      data[k + 2] = x * r; data[k + 3] = step * r; data[k + 4] = z * r;
    }
  }
  function update(x, z, parentGrid, probe) {
    coarse = parentGrid;
    const snap = step * 6;
    const left = outer ? apronBounds.left : round(x / snap) * snap - dx * step / 2;
    const top = outer ? apronBounds.front : round(z / snap) * snap - dz * step / 2;
    if (left !== x0 || top !== z0) {
      const a = round((left - x0) / step), b = round((top - z0) / step);
      x0 = left; z0 = top;
      limits.x = left; limits.z = top;
      if (abs(a) >= dx || abs(b) >= dz) {
        fill(probe, 0, 0, nx, nz);
        normals(0, 0, nx, nz);
      } else {
        // The old rectangle differs only by a pair of narrow strips. A
        // single typed-array move preserves all positions and face normals
        // in their overlap. Overwritten row ends are in the new strips.
        const shift = (b * nx + a) * stride;
        data.copyWithin(max(0, -shift), max(0, shift));
        if (b > 0) fill(probe, 0, nz - b, nx, nz);
        if (b < 0) fill(probe, 0, 0, nx, -b);
        if (a > 0) fill(probe, nx - a, max(0, -b), nx, nz - max(0, b));
        if (a < 0) fill(probe, 0, max(0, -b), -a, nz - max(0, b));
        if (a) {
          normals(0, 0, max(0, -a) + 1, nz);
          normals(dx - max(0, a), 0, nx, nz);
        }
        if (b) {
          normals(0, 0, nx, max(0, -b) + 1);
          normals(0, dz - max(0, b), nx, nz);
        }
      }
      attrs.needsUpdate = true;
    }
    return limits;
  }
  return { update, cut, limits };
}

export function snowCarpet(parent, route, surface, noise, env) {
  const compact = env.compact;
  const material = groomedSnow(surface, noise);
  env.forestGround = material;
  const layers = [];
  const cells = compact ? [0, 144, 112, 104, 92, 80, 80] : [192, 176, 136, 116, 104, 96, 96];
  for (let i = 0; i < cells.length; i++) {
    const n = cells[i];
    if (n) layers.push(grid(parent, material, n, n, 5 * 2 ** (i - 6), false));
  }
  const b = apronBounds;
  layers.push(grid(parent, material, (b.right - b.left) / 10, (b.back - b.front) / 10, 10, true));
  const vertex = {};
  const probe = (x, z) => route.ground(x, z, vertex, true);
  return (x, z) => {
    let coarse;
    for (let i = layers.length - 1; i >= 0; i--) {
      coarse = layers[i].update(x, z, coarse, probe);
    }
    for (let i = 0; i < layers.length; i++) layers[i].cut(layers[i - 1]?.limits);
  };
}
