import * as THREE from 'three';
import {flightTime} from '../../../world/water/domain/mechanics.js';
import { seeded } from './sky-palace-art.js';
import { add, mix } from './sky-palace-mesh.js';

const tau = Math.PI * 2;
const clamp = v => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const hermite = v => v * v * (3 - 2 * v);

// Periodic mineral grain, broad cleavage planes and narrow quartz veins.
// The matching tangent normals are baked once instead of sampling noise per
// screen pixel when the camera is close to a cliff.
function granite(anisotropy) {
  const n = 512, rng = seeded(29181);
  const grid = Float32Array.from({ length: n * n }, rng);
  const field = new Float32Array(n * n);
  const rgba = new Uint8Array(n * n * 4), normal = new Uint8Array(n * n * 4);
  function noise(u, v, bands, rows = bands) {
    const x = u * bands, y = v * rows, i = Math.floor(x), j = Math.floor(y);
    const left = i & (bands - 1), right = (i + 1) & (bands - 1);
    const a = (j & (rows - 1)) * n, b = ((j + 1) & (rows - 1)) * n;
    const dx = hermite(x - i);
    return lerp(lerp(grid[a + left], grid[a + right], dx),
      lerp(grid[b + left], grid[b + right], dx), hermite(y - j));
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, i = y * n + x;
    const m = noise(u, v, 4, 8), s = noise(u, v, 32), small = noise(u, v, 128);
    const a = u + 0.076 * m + 0.022 * s + 0.004 * small;
    const b = v + 0.087 * noise(u, v, 4) + 0.009 * s + 0.004 * small;
    const coarse = noise(a, b, 8, 4);
    const veins = noise(a, b + 0.25, 16, 32);
    const planes = noise(a, b, 8, 32);
    const seams = Math.abs(noise(a, b, 4, 8) + 0.1 * s - 0.541);
    const breaks = Math.abs(coarse - 0.512) + Math.max(0, 0.28 - m);
    const crack = clamp(1 - 30 * Math.min(seams, breaks));
    const vein = clamp(1 - 33 * Math.abs(veins - 0.472)) * (1 - crack);
    const strata = Math.abs(Math.sin(tau * (a + 12 * b + 0.11 * s)));
    const grain = 0.56 * small + 0.44 * rng() - 0.5;
    const relief = 0.31 * m + 0.2 * coarse + 0.16 * planes + 0.11 * s +
      0.08 * strata + 0.064 * grain - 0.17 * crack + 0.061 * vein;
    field[i] = relief;
    const color = 91 + 175 * relief + 45 * grain + 20 * vein - 31 * crack;
    const warm = 16 * (planes + 0.5 * m - 0.77);
    rgba[4 * i] = Math.min(255, Math.max(0, color + warm));
    rgba[4 * i + 1] = Math.min(255, Math.max(0, color + 4));
    rgba[4 * i + 2] = Math.min(255, Math.max(0, color + 6 - warm));
    rgba[4 * i + 3] = 255;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const row = y * n, index = (row + x) * 4;
    const dx = (field[row + ((x - 1) & 511)] - field[row + ((x + 1) & 511)]) * 4;
    const dy = (field[((y - 1) & 511) * n + x] - field[((y + 1) & 511) * n + x]) * 4;
    const inv = 127 / Math.hypot(dx, dy, 1);
    normal[index] = 127.5 + dx * inv;
    normal[index + 1] = 127.5 + dy * inv;
    normal[index + 2] = 127.5 + inv;
    normal[index + 3] = 255;
  }
  function map(data) {
    const texture = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = anisotropy;
    texture.needsUpdate = true;
    return texture;
  }
  const color = map(rgba);
  color.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map: color, normalMap: map(normal), normalScale: new THREE.Vector2(0.83, 0.83),
    side: THREE.DoubleSide, roughness: 0.96, metalness: 0, vertexColors: true,
  });
}

function pineAndIvy() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const c = canvas.getContext('2d'), rng = seeded(728891);
  function twig(x, y, u, v, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }
  for (let i = 0; i < 68; i++) {
    const a = rng() * tau, r = Math.sqrt(rng()) * 160;
    const x = 192 + Math.cos(a) * r, y = 207 + Math.sin(a) * r * 0.81;
    twig(192, 260, x, y, '#453f29', 3);
    for (let j = 0; j < 21; j++) {
      const u = x + (rng() - 0.5) * 41, v = y + (rng() - 0.5) * 44;
      const count = 7;
      const color = y > 218 ? ['#13392b', '#194336', '#28503d'] : ['#295539', '#47784c', '#548951'];
      for (let k = 0; k < count; k++) {
        const angle = (k / count - 0.5) * 2.89 + (rng() - 0.5) * 0.31;
        const len = 8 + rng() * 23;
        twig(u, v, u + Math.sin(angle) * len, v - Math.cos(angle) * len, color[j % 3], 2.8);
      }
    }
  }
  for (let j = 0; j < 15; j++) {
    let x = 411 + j * 22, y = -3;
    const length = Math.ceil(11 + rng() * 25);
    for (let i = 0; i < length; i++) {
      const next = x + Math.sin(i * 0.43 + j) * 4.8;
      twig(x, y, next, y + 10, '#574925', 2.3);
      x = next;
      y += 10;
      for (const sign of [-1, 1]) {
        const size = 0.5 + rng() * 0.95;
        c.fillStyle = ['#668547', '#476b32', '#2e5a36', '#8a9c51', '#537241'][Math.floor(rng() * 5)];
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + sign * size * 18, y - 6, x + sign * size * 16, y + 16 * size);
        c.quadraticCurveTo(x + sign * size * 3, y + 16 * size, x, y);
        c.fill();
      }
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, alphaTest: 0.36, side: THREE.DoubleSide, vertexColors: true });
}

function cascade() {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 } }]),
    side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: true, vertexColors:true,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 t;
      void main() {
        // The unused vertex colour holds the total flight time of this fall.
        t = vec3(uv, sqrt(max(0.,uv.y))*color.r);
        vec4 mvPosition = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float time;
      varying vec3 t;
      void main() {
        float release=t.z-time;
        float x=t.x+sin(release*3.7+t.x*2.5)*.011+.006*cos(release*8.4+t.x*1.9);
        float y=release*9.24;
        float stream = .56 + .18*sin(x*74.+sin(y)*.54) + .14*cos(x*137.-y*.47)
          + .11*sin(x*237.+y*1.1) + .08*sin(x*405.+y);
        float lip = 1.-smoothstep(.045,.29,t.y);
        float edge = smoothstep(.0,.16,min(x,1.-x));
        float opacity = edge*(1.-smoothstep(.43,1.,t.y))*(.39+.51*stream+.2*lip);
        vec3 tint = mix(vec3(.24,.61,.69),vec3(.97,1.,1.),clamp(stream+.23*lip,0.,1.));
        gl_FragColor = vec4(tint,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

// Compute the slope across rings so that adjacent triangles agree on a
// normal. Keep the UV seam independent of the geometric seam.
function slopes(rings) {
  for (let r = 0; r < rings.length; r++) {
    const row = rings[r], n = row.length;
    for (let i = 0; i < n; i++) {
      const a = row[(i + n - 1) % n], b = row[(i + 1) % n];
      const c = rings[Math.max(0, r - 1)][i], d = rings[Math.min(rings.length - 1, r + 1)][i];
      const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2];
      const x2 = d[0] - c[0], y2 = d[1] - c[1], z2 = d[2] - c[2];
      const nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
      const length = Math.hypot(nx, ny, nz) || 1;
      row[i].push(nx / length, ny / length, nz / length);
    }
  }
}

export function cliffBuilder(p, materials, renderer) {
  const { face, shaft, chain } = p;
  const rng = seeded(297905);
  materials.granite = granite(Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() ?? 2));
  materials.pine = pineAndIvy();
  materials.cascade = cascade();

  function boulder(x, y, z, w, h, d, moss = false) {
    const angle = rng() * tau;
    const rings = [];
    const contour = Array.from({ length: 8 }, (_, i) => {
      const a = tau * i / 8 + angle, r = 0.81 + rng() * 0.26;
      return [Math.sin(a) * r * w, Math.cos(a) * r * d, (rng() - 0.5) * h * 0.29];
    });
    for (const [r, v] of [[0.52, -0.74], [1, -0.14], [0.94, 0.22], [0.61, 0.51], [0.16, 0.63]]) {
      rings.push(contour.map(([u, a, jitter]) => [x + u * r + v * w * 0.29, y + h * v + jitter, z + a * r]));
    }
    slopes(rings);
    const stone = moss ? 0x93a481 : 0xc7c2b1;
    for (let j = 1; j < rings.length; j++) {
      for (let i = 0; i < 8; i++) {
        const k = (i + 1) % 8;
        const a = rings[j - 1][i], b = rings[j - 1][k], c = rings[j][k], e = rings[j][i];
        const u0 = i * w * 0.084, u1 = (i + 1) * w * 0.084;
        face(a, b, c, e, stone, 0.72 + j * 0.071, 'granite',
          [u0, a[1] / 6, u1, b[1] / 6, u1, c[1] / 6, u0, e[1] / 6]);
        if (j === 4) face(e, c, [x + w * 0.18, y + h * 0.65, z], null, stone, 0.67);
        if (j === 1) face(b, a, [x - w * 0.2, y - h * 0.81, z], null, stone, 0.34);
      }
    }
  }
  function canopy(pos, width, angle, shade) {
    for (let f = 0; f < 3; f++) {
      const axis = angle + f * 1.1;
      const nx = Math.cos(axis), nz = Math.sin(axis);
      const slope = f === 0 ? 0.12 : 0.51;
      const tip = (x, v) => add(pos, (x * nx - v * nz * 0.42) * width,
        (v * slope + x * 0.08) * width, (x * nz + v * nx * 0.42) * width);
      face(tip(-1, -1), tip(1, -1), tip(1, 1), tip(-1, 1), 0xffffff, shade,
        'pine', [0.006, 0.012, 0.49, 0.012, 0.49, 0.99, 0.006, 0.99]);
    }
  }
  function pine(x, y, z, height, angle) {
    const bark = 0x544233;
    const axis = (v, d, t) => [x + height * (Math.cos(angle) * d - Math.sin(angle) * t),
      y + height * v, z + height * (Math.sin(angle) * d + Math.cos(angle) * t)];
    const trunk = [axis(-0.12, 0, 0), axis(0.19, 0.09, -0.05), axis(0.33, 0.22, -0.09),
      axis(0.61, 0.19, 0.04), axis(0.84, 0.27, 0.04), axis(0.97, 0.38, 0.11)];
    chain(trunk, [0.064, 0.055, 0.043, 0.032, 0.021, 0.009].map(v => v * height), bark, 6);
    for (let i = 0; i < 6; i++) {
      const a = angle + i * 2.41;
      const origin = trunk[2 + Math.floor(i * 0.5)];
      const length = height * (0.5 - i * 0.045) * (0.86 + rng() * 0.28);
      const elbow = add(origin, Math.sin(a) * length * 0.62, height * 0.028, Math.cos(a) * length * 0.62);
      const end = add(origin, Math.sin(a) * length, (0.095 + rng() * 0.12) * height, Math.cos(a) * length);
      chain([origin, elbow, end], [height * 0.025, height * 0.016, height * 0.006], bark, 4);
      canopy(end, length * 0.92, a, 0.84 + i * 0.053);
      canopy(add(elbow, 0, 0.066 * height, 0), length * 0.55, -a, 0.83);
    }
    canopy(trunk[5], height * 0.36, angle, 1.21);
  }
  function ivy(v, nx, nz, w, h, reach) {
    const tip = (u, depth) => add(v, nx * depth * reach - nz * w * u, -depth * h,
      nz * depth * reach + nx * w * u);
    face(tip(-0.5, 1), tip(0.5, 1), tip(0.5, 0), tip(-0.5, 0), 0xffffff, 0.84 + rng() * 0.25,
      'pine', [0.508, 0.016, 0.997, 0.016, 0.997, 0.99, 0.508, 0.99]);
  }
  function waterfall(origin, nx, nz, width, length) {
    const duration=flightTime(length);
    const launch=width*2.92/duration;
    const course = (u, v) => {
      const offset = (u - 0.5) * width * (0.98 + 0.23 * v) + Math.sin(5 * v) * width * 0.085;
      const outward = flightTime(length*v)*launch*(1+.051*Math.sin(18*u));
      return add(origin, nx * outward - nz * offset, -length * v, nz * outward + nx * offset);
    };
    for (let j = 0; j < 12; j++) for (let i = 0; i < 8; i++) {
      const u = i / 8, u1 = (i + 1) / 8, v = (j / 12) ** 2, v1 = ((j + 1) / 12) ** 2;
      face(course(u, v), course(u1, v), course(u1, v1), course(u, v1), 0xffffff, duration, 'cascade',
        [u, v, u1, v, u1, v1, u, v1]);
    }
  }
  function summit(edge, scale) {
    const n = edge.length;
    let inner = edge.map(([x, , z]) => [x * 0.37, 0, z * 0.37]);
    const uv = q => [q[0] * 0.094, q[2] * 0.094];
    const center = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const a = inner[i], b = inner[(i + 1) % n];
      face(center, a, b, null, 0xbdb499, 0.91, 'granite', [0, 0, ...uv(a), ...uv(b)]);
    }
    for (const fraction of [0.56, 0.71, 0.86, 1]) {
      const ring = edge.map(([x, y, z], i) => {
        const lift = fraction < 0.6 ? 0 : (0.31 + 0.53 * Math.sin(i * 0.4) + rng() * 0.63) * scale;
        return [x * fraction, fraction === 1 ? y : y * fraction * 0.66 + lift, z * fraction];
      });
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = inner[i], b = inner[j], c = ring[j], d = ring[i];
        const color = fraction < 0.6 ? 0xb8b192 : fraction < 0.76 ? 0xa6b07e : 0x839557;
        face(a, b, c, d, color, 0.93 + rng() * 0.16, 'granite', [...uv(a), ...uv(b), ...uv(c), ...uv(d)]);
      }
      inner = ring;
    }
    // Stone foundation under the distant tower, with an octagonal apron.
    shaft(0, 0, -0.58 * scale, 0.045 * scale, 8.4 * scale, 8.21 * scale, 0xbdb6a4, 8);
    shaft(0, 0, 0.045 * scale, 0.19 * scale, 7.48 * scale, 7.38 * scale, 0xd9cbb2, 8);
    for (let i = 0; i < n; i += 3 + Math.floor(rng() * 3)) {
      const [x, y, z] = edge[i];
      const angle = Math.atan2(z, x), radius = scale * (1.15 + rng() * 1.54);
      const height = scale * (1.59 + rng() * 3.24);
      boulder(x * 0.91, y, z * 0.91, radius * 1.2, height, radius, rng() < 0.48);
      if (rng() < 0.65) {
        pine(x * 0.87, y + height * 0.31, z * 0.87, scale * (3.2 + rng() * 4.61), angle);
      } else canopy([x * 0.89, y + height * 0.35, z * 0.89], 2.3 * scale, angle, 1.25);
    }
  }

  return function crag(footprint, height, scale, main = false, water = true) {
    const points = [];
    let perimeter = 0;
    for (let i = 0; i < footprint.length; i++) {
      const a = footprint[i], b = footprint[(i + 1) % footprint.length];
      const len = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const count = Math.ceil(len / (main ? 1.61 : 1.64 * scale));
      for (let j = 0; j < count; j++) {
        const s = perimeter + j / count * len;
        const x = lerp(a[0], b[0], j / count), z = lerp(a[1], b[1], j / count);
        const ang = Math.atan2(z, x);
        const y = main ? -0.13 : scale * (0.18 + 0.69 * Math.sin(ang * 3.1) + 0.54 * Math.cos(ang * 6) + 0.44 * rng());
        const xz = Math.hypot(x, z) || 1;
        points.push({ x, y, z, s, nx: x / xz, nz: z / xz, a: ang, u: rng() - 0.5 });
      }
      perimeter += len;
    }
    const count = points.length;
    const bands = [[0, 1], [0.023, 1.011], [0.058, 1.034], [0.099, 1.046], [0.132, 1.037],
      [0.16, 1.045], [0.222, 1.009], [0.268, 0.978], [0.307, 0.972], [0.35, 0.933],
      [0.416, 0.902], [0.47, 0.83], [0.509, 0.814], [0.59, 0.73], [0.665, 0.632],
      [0.7, 0.61], [0.79, 0.492], [0.879, 0.357], [0.941, 0.215], [1, 0.069]];
    const layers = bands.map(([v, radius]) => points.map(({ x, y, z, nx, nz, s, u, a }) => {
      const wave = Math.sin(s * 0.46 / scale + v * 2.9) + Math.cos(0.21 * s / scale - v * 5.1);
      const cut = 0.7 * Math.sin(1.08 * s / scale + v * 1.1) + 1.81 * u;
      const lip = clamp(v * 18), foot = clamp(4 * (1.04 - v));
      const outward = ((wave * 1.23 + cut * 1.56) * (main ? 1.1 : 0.58) + (rng() - 0.58) * 0.83)
        * scale * lip * foot;
      const drop = v * height * (1 + Math.sin(a * 5 + v * 1.74) * 0.062 + Math.cos(a * 2) * 0.044);
      const py = y - drop + lip * scale * (0.48 * wave + 0.34 * u + (rng() - 0.5) * 0.54);
      const px = x * radius + nx * outward + Math.sin(v * Math.PI) * 1.64 * scale;
      let pz = z * radius + nz * outward;
      // The viewing balcony is cantilevered. Its foundation must recede below
      // the camera, including when looking straight down from its south edge.
      if (main && z > 50 && Math.abs(x) < 19) {
        const inset = hermite(clamp((19 - Math.abs(x)) / 8));
        pz = lerp(pz, Math.min(pz, z - drop * 0.94 - lip * 1.25), inset);
      }
      return [px, py, pz];
    }));
    slopes(layers);
    const repeats = Math.max(1, Math.round(perimeter / (9.24 * scale)));
    for (let j = 1; j < layers.length; j++) {
      for (let i = 0; i < count; i++) {
        const k = (i + 1) % count;
        const a = layers[j - 1][i], b = layers[j - 1][k], c = layers[j][k], d = layers[j][i];
        const s = points[i].s;
        const u = repeats * s / perimeter, u1 = k === 0 ? repeats : repeats * points[k].s / perimeter;
        const v = 1 / (9.24 * scale);
        const moss = Math.sin(s * 0.4 / scale + j * 0.17) + Math.cos(s * 0.67 / scale + j * 0.34) + rng() * 0.51;
        const color = j <= 6 && moss > 0.74 + j * 0.144 ? 0x829062 :
          j <= 4 ? 0xb8b6a4 : j < 10 ? 0xb3b4aa : 0x969fa0;
        const shade = 1.01 - 0.027 * j + points[i].u * 0.073;
        face(a, b, c, d, color, shade, 'granite', [u, a[1] * v, u1, b[1] * v, u1, c[1] * v, u, d[1] * v]);
        if (j === layers.length - 1) {
          face(d, c, [0, -height * 1.056, 0], null, 0x677572, 0.62, 'granite',
            [u, d[1] * v, u1, c[1] * v, u, -height * v]);
        }
      }
    }
    if (!main) summit(layers[0], scale);
    for (let i = 0; i < count; i += main ? 2 : 3) {
      const { x, z, nx, nz, a } = points[i];
      if (main && z > 48 && Math.abs(x) < 16) continue;
      const ledge = layers[2][i];
      const b = add(ledge, nx * 0.69 * scale, 0.07 * scale, nz * 0.69 * scale);
      if (rng() < 0.71) {
        ivy(b, nx, nz, scale * (1.91 + rng() * 3.84), scale * (1.97 + rng() * 7.5), 1.91 * scale);
        canopy(add(b, 0, 0.16 * scale, 0), scale * (1.3 + rng() * 1.87), a, 1.13);
      }
      if (rng() < (main ? 0.38 : 0.23)) {
        const h = (2.4 + rng() * 5.3) * scale;
        boulder(ledge[0], ledge[1], ledge[2], (1.85 + rng() * 1.36) * scale, h, scale * (1.67 + rng() * 1.1), true);
        if (main && rng() < 0.49) {
          pine(ledge[0], ledge[1] + h * 0.41, ledge[2], (3.11 + rng() * 4.55) * scale, a);
        }
      }
      if (rng() < 0.31) {
        const rock = layers[8 + Math.floor(rng() * 5)][i];
        boulder(rock[0], rock[1], rock[2], scale * (1.67 + rng() * 2.67), scale * (5.2 + rng() * 8.3), scale * (1.84 + rng() * 2.67));
      }
    }
    if (water) {
      const targets = main ? [[36, 49], [-52, 42], [65, -23], [-56, -42]] : [[10 * scale, 14 * scale]];
      for (const [x, z] of targets) {
        let index = 0, shortest = Infinity;
        for (let i = 0; i < count; i++) {
          const d = Math.hypot(x - points[i].x, z - points[i].z);
          if (d < shortest) { index = i; shortest = d; }
        }
        const { nx, nz } = points[index];
        const site = add(layers[1][index], -nx * 0.75, 0, -nz * 0.75);
        waterfall(site, nx, nz, (main ? 5.36 : 3.43) * scale, (main ? 61 : 36) * scale);
      }
    }
  };
}
