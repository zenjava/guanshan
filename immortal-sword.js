import * as T from 'three';
import { forge } from './jian.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const { sin, cos, PI, pow, abs, max, min, hypot } = Math,
  TAU = 2 * PI;
const ease = (n) => min(1, max(0, n));
const smooth = (n) => {
  const x = ease(n);
  return x * x * (3 - 2 * x);
};
const out = (n) => 1 - (1 - ease(n)) ** 3;
const random = (i) => {
  const x = sin(i * 157.79 + 8.01) * 2459.732;
  return x - Math.floor(x);
};
const mist = [0.067, 0.47, 1],
  jade = [0.064, 1, 0.75],
  gold = [1, 0.535, 0.117],
  white = [0.78, 1, 1];
const intervals = [null, [0.21, 0.74], [0.58, 1.15], [0.96, 1.98]];

// Use the original forged jian's actual facets, brass guard, incised fuller
// and jade fittings. Merge the decorative surfaces for one instanced draw.
function bladeBatch(count) {
  const source = forge(),
    positions = [],
    normals = [],
    tints = [];
  const colors = {
    c4d6d8: [0.22, 0.69, 0.79],
    334950: [0.055, 0.207, 0.25],
    f4f8f6: [1.23, 1.5, 1.63],
    '98fff0': [0.7, 2.55, 2.03],
    e5b35e: [1.56, 0.79, 0.18],
    '18574a': [0.048, 0.52, 0.46],
    '35190e': [0.12, 0.08, 0.052],
  };
  for (const part of source.children) {
    const g = part.geometry,
      p = g.getAttribute('position'),
      n = g.getAttribute('normal');
    const key = part.material.color.getHexString(),
      c = colors[key];
    // Omit the flexible silk tassel and small grip windings on these echoes.
    if (c)
      for (let i = 0; i < p.count; i += 3) {
        if (key === '18574a' && p.getZ(i) < -0.96 && p.getZ(i) > -1.445) continue;
        for (let k = i; k < i + 3; k++) {
          positions.push(p.getX(k), p.getY(k), p.getZ(k));
          normals.push(n.getX(k), n.getY(k), n.getZ(k));
          tints.push(c[0], c[1], c[2]);
        }
      }
    g.dispose();
    part.material.dispose();
  }
  const geometry = new T.BufferGeometry();
  for (const [name, array] of Object.entries({ position: positions, normal: normals, tint: tints }))
    geometry.setAttribute(name, new T.Float32BufferAttribute(array, 3));
  const material = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      attribute vec3 tint;
      uniform float clock;
      varying vec3 shade;
      void main(){
        mat4 view=modelViewMatrix*instanceMatrix;
        vec3 n=normalize(mat3(view)*normal);
        float rim=1.-abs(n.z);
        float shine=pow(max(.0,dot(n,normalize(vec3(-.24,.44,.82)))),18.);
        float glint=.5+.5*sin(position.z*2.78-clock*13.);
        shade=tint*(.68+.40*n.y+.19*n.z+rim*rim)+vec3(.58,.82,1.)*(shine*.8+.78*pow(glint,12.));
        gl_Position=projectionMatrix*view*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 shade;
      void main(){
        gl_FragColor=vec4(shade,.96);
        #include <colorspace_fragment>
      }`,
  });
  const batch = new T.InstancedMesh(geometry, material, count);
  batch.name = '青锋 · 分光剑影';
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.frustumCulled = false;
  batch.renderOrder = 18;
  batch.count = 0;
  batch.visible = false;
  return batch;
}

// Camera-facing ribbons, radial flares, sparks, and the ground formation
// share a single dynamic stream. The glow is local, independent of bloom.
function auraBatch(capacity) {
  const geometry = new T.BufferGeometry(),
    indices = new Uint16Array(capacity * 3);
  const attr = (name, n) => {
    const a = new T.BufferAttribute(new Float32Array(capacity * n), n).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  const xyz = attr('position', 3),
    uv = attr('uv', 2),
    tint = attr('tint', 3);
  const index = new T.BufferAttribute(indices, 1).setUsage(T.DynamicDrawUsage);
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const material = new T.ShaderMaterial({
    transparent: true,
    toneMapped: false,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `
     attribute vec3 tint;
     varying vec3 energy;
     varying vec2 disc;
     void main(){
       energy=tint;disc=uv;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
    fragmentShader: `
     varying vec3 energy;
     varying vec2 disc;
     void main(){
       float d2=dot(disc,disc);
       float soft=max(0.,1.-sqrt(d2));
       float glow=.41*soft*soft+exp(-d2*83.)*.33+exp(-d2*405.)*.85;
       gl_FragColor=vec4(energy*glow,1.);
       #include <colorspace_fragment>
     }`,
  });
  material.forceSinglePass = true;
  const mesh = new T.Mesh(geometry, material);
  mesh.name = '流光 · 剑气与星阵';
  mesh.frustumCulled = false;
  mesh.renderOrder = 19;
  mesh.visible = false;
  const side = V(),
    view = V(),
    right = V(),
    up = V(),
    eye = V();
  const points = Array.from({ length: 98 }, () => V());
  let vertices = 0,
    used = 0;
  function open(camera) {
    vertices = used = 0;
    eye.copy(camera.position);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  }
  function put(x, y, z, u, v, c, s) {
    xyz.setXYZ(vertices, x, y, z);
    uv.setXY(vertices, u, v);
    tint.setXYZ(vertices, c[0] * s, c[1] * s, c[2] * s);
    vertices++;
  }
  function link() {
    const n = vertices - 4;
    indices[used++] = n;
    indices[used++] = n + 1;
    indices[used++] = n + 2;
    indices[used++] = n + 2;
    indices[used++] = n + 1;
    indices[used++] = n + 3;
  }
  function pair(p, d, c, intensity) {
    put(p.x - d.x, p.y - d.y, p.z - d.z, -1, 0, c, intensity);
    put(p.x + d.x, p.y + d.y, p.z + d.z, 1, 0, c, intensity);
  }
  function disc(p, r, c, s) {
    if (s <= 0.001 || r <= 0.0001 || vertices + 4 > capacity) return;
    for (let i = 0; i < 4; i++) {
      const x = (i & 1) * 2 - 1,
        y = (i & 2) - 1;
      put(
        p.x + r * (right.x * x + up.x * y),
        p.y + r * (right.y * x + up.y * y),
        p.z + r * (right.z * x + up.z * y),
        x,
        y,
        c,
        s,
      );
    }
    link();
  }
  function offset(a, b, p, w) {
    side.subVectors(b, a);
    view.subVectors(eye, p);
    side.cross(view);
    if (side.lengthSq() < 1e-10) side.copy(right);
    return side.setLength(w);
  }
  function line(a, b, w, c, s, end = s) {
    if ((s <= 0.001 && end <= 0.001) || vertices + 4 > capacity) return;
    offset(a, b, a, w);
    pair(a, side, c, s);
    pair(b, side, c, end);
    link();
  }
  function stroke(n, sample, w, c, s, taper = 0) {
    if (s <= 0.001 || vertices + 2 * (n + 1) > capacity) return;
    for (let i = 0; i <= n; i++) sample(i / n, points[i]);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        p = points[i];
      const u = taper === 1 ? sin(t * PI) : taper === 2 ? t : 1;
      offset(points[max(i - 1, 0)], points[min(i + 1, n)], p, w * (0.22 + 0.78 * u));
      pair(p, side, c, s * u);
      if (i) link();
    }
  }
  function close() {
    mesh.visible = used > 0;
    geometry.setDrawRange(0, used);
    if (!used) return;
    for (const a of [xyz, uv, tint, index]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, a === index ? used : vertices * a.itemSize);
      a.needsUpdate = true;
    }
  }
  return { mesh, open, disc, line, stroke, close };
}

export function createSwordArts({ scene, camera }) {
  const root = new T.Group(),
    aura = auraBatch(24576),
    blades = bladeBatch(42);
  const { disc, stroke, line } = aura;
  root.name = '仙剑 · 剑法';
  root.visible = false;
  root.add(blades, aura.mesh);
  scene.add(root);
  const A = V(),
    B = V(),
    C = V(),
    D = V(),
    E = V(),
    F = V();
  const X = V(),
    Y = V(),
    Z = V(),
    handle = V(),
    scale = V(),
    matrix = new T.Matrix4();
  let casts = [],
    clock = 0,
    used = 0,
    current = null;
  function sword(tip, direction, size, roll, brightness = 1) {
    if (size < 0.001 || used >= blades.instanceMatrix.count || direction.lengthSq() < 1e-9) return;
    Z.copy(direction).normalize();
    Y.subVectors(camera.position, tip);
    X.crossVectors(Y, Z);
    if (X.lengthSq() < 1e-7) X.set(Z.z, 0, -Z.x);
    if (X.lengthSq() < 1e-7) X.set(1, 0, 0);
    X.normalize().applyAxisAngle(Z, roll);
    Y.crossVectors(Z, X);
    matrix.makeBasis(X, Y, Z).scale(scale.setScalar(size));
    matrix.setPosition(
      handle
        .copy(tip)
        .addScaledVector(Z, -1.842 * size)
        .addScaledVector(Y, 0.04 * size),
    );
    blades.setMatrixAt(used++, matrix);
    handle.copy(tip).addScaledVector(Z, -2.65 * size);
    line(handle, tip, 0.31 * size, jade, 0.21 * brightness, 0.97 * brightness);
    disc(handle, 0.23 * size, gold, 0.67 * brightness);
    disc(tip, 0.46 * size, white, brightness);
  }
  function local(out, x, y, z) {
    const c = current;
    return out.set(
      c.origin.x + c.fz * x + c.fx * z,
      c.origin.y + y + c.rise * ease(z / c.distance),
      c.origin.z - c.fx * x + c.fz * z,
    );
  }
  function ring(centre, r, y, w, col, power, angle = 0, arc = TAU, n = 64) {
    stroke(
      n,
      (t, v) => {
        const a = angle + arc * t;
        v.set(centre.x + cos(a) * r, centre.y + y, centre.z + sin(a) * r);
      },
      w,
      col,
      power,
      arc === TAU ? 0 : 1,
    );
  }
  function star(o, r, power) {
    disc(o, r, white, power * 1.8);
    disc(o, r * 2, jade, power * 0.7);
    for (let i = 0; i < 4; i++) {
      const dir = F.set(i < 2 ? 1 : 0, i < 2 ? 0 : 0.66, 0).applyQuaternion(camera.quaternion);
      E.copy(o).addScaledVector(dir, r * 1.65 * (i % 2 ? -1 : 1));
      line(o, E, 0.075 * r, gold, power * 2, 0);
    }
  }
  function scatter(o, t, size = 1) {
    if (t < 0 || t >= 1) return;
    const f = 1 - t,
      k = out(t);
    star(o, size * (0.4 + 0.21 * k), f ** 5 * 2.7);
    for (let i = 0; i < Math.round(38 * size); i++) {
      const a = i * 2.39996,
        b = random(i + 1),
        r = (0.33 + 0.98 * random(i + 31)) * size;
      const x = r * sin(a),
        z = r * cos(a),
        h = (b - 0.23) * size * 1.72;
      const at = (p, u) => p.set(o.x + x * out(u), o.y + h * out(u) - u * u * 0.6 * size, o.z + z * out(u));
      at(B, t);
      at(C, max(0, t - 0.057));
      const color = i % 3 === 0 ? jade : i % 2 === 0 ? gold : white;
      line(C, B, (0.013 + b * 0.025) * size, color, 0.04 * f, f * 1.72);
      if (i % 3 === 0) disc(B, 0.072 * size, color, f);
    }
  }
  function slash(t) {
    const len = current.distance,
      k = ease((t - 0.025) / 0.185),
      tail = ease((t - 0.21) / 0.32);
    const fade = smooth(t / 0.068) * (1 - smooth(tail));
    const front = len * (0.09 + 0.91 * k) + 0.91 * out(tail),
      angle = 1.08 - smooth(t / 0.235) * 1.45;
    const span = 1.58 + min(len * 0.26, 1.36);
    if (fade > 0.001) {
      // The leading silver edge rolls across a swept jade fan.
      const wave = (j, u, v) => {
        const a = (u - 0.5) * 2,
          lag = j * (0.04 + 0.095 * (1 - a * a));
        local(
          v,
          a * span,
          1.04 + a * angle + 0.16 * (1 - a * a) - 0.038 * j + 0.052 * sin(a * 3 + j * 0.39),
          front - a * a * span * 0.39 - lag,
        );
      };
      for (let j = 0; j < 6; j++) {
        stroke(
          56,
          (u, v) => wave(j, u, v),
          j === 0 ? 0.124 : 0.32,
          j === 0 ? white : j === 5 ? gold : j < 3 ? jade : mist,
          fade * (j === 0 ? 2.75 : j === 5 ? 0.79 : 1.05 / (j + 1)),
          1,
        );
      }
      // Loose, oblique flecks trail the cut, breaking up the smooth edge.
      for (let i = 0; i < 43; i++) {
        const phase = (random(i + 14) + t * 2.12) % 1;
        const u = 0.04 + 0.91 * ((random(i + 3) + 0.6 * t) % 1);
        const offset = random(i + 28) * 0.13;
        wave(0.6 + phase * 7, u, B);
        B.y += phase * (random(i + 49) - 0.27) * 0.74;
        C.copy(B);
        C.x += current.fz * offset;
        C.z -= current.fx * offset;
        C.y += 0.039;
        const light = fade * sin(u * PI) * sin(PI * phase);
        line(B, C, 0.041, i % 3 ? jade : gold, light * 2, 0);
        if (i % 2 === 0) disc(B, 0.088, gold, light);
      }
      for (let i = 0; i < 3; i++) {
        stroke(
          42,
          (u, v) => {
            wave(2 + i, u, v);
            v.y += sin(u * PI) * (sin(u * 4.6 - 8.7 * t + i * 0.62) * 0.33 + 0.12);
          },
          i ? 0.045 : 0.185,
          i === 1 ? gold : mist,
          fade * (i ? 0.9 : 0.44),
          1,
        );
      }
      const draw = smooth(t / 0.215),
        spin = (draw - 0.5) * 2.83;
      local(A, -sin(spin) * 1.56, 1.3 - 0.58 * draw + 0.28 * cos(spin), 0.38 + 1.4 * cos(spin));
      local(B, -0.28, 1.08, 0.23);
      sword(A, C.subVectors(A, B), 0.49 * fade * (1 - smooth((t - 0.17) / 0.11)), spin * 0.62, 1.5);
    }
    A.copy(current.target);
    A.y += 1.02;
    scatter(A, (t - 0.21) / 0.48, 1.14);
  }
  function volley(t) {
    const len = current.distance;
    const bloom = out(t / 0.19) * (1 - smooth((t - 0.23) / 0.29));
    if (bloom > 0.001) {
      for (let j = 0; j < 3; j++) {
        stroke(
          64,
          (u, p) => {
            const a = (u - 0.5) * 3.65,
              r = (1.48 + 0.69 * out(t / 0.14) + j * 0.14) * (1 + 0.073 * t);
            local(p, r * sin(a), 1.45 + 0.87 * r * cos(a), -0.42 * cos(a) + 0.38 + 0.27 * j);
          },
          j === 1 ? 0.058 : 0.18,
          j === 1 ? gold : mist,
          bloom * (j === 1 ? 1.16 : 0.51),
          1,
        );
      }
      for (let j = 0; j < 24; j++) {
        const a = (j / 23 - 0.5) * 3.56 + 0.27 * t,
          r = 2.49 + 0.16 * sin(4 * a + 3 * t);
        local(A, r * sin(a), 1.45 + 0.87 * r * cos(a), -0.42 * cos(a) + 0.52);
        disc(A, j % 4 ? 0.072 : 0.15, j % 4 ? white : gold, bloom * 1.24);
      }
    }
    for (let i = -3; i <= 3; i++) {
      const n = abs(i),
        a = i * 0.491,
        open = out((t - n * 0.014) / 0.147),
        delay = 0.172 + n * 0.018;
      const duration = 0.408 + 0.004 * i - n * 0.01,
        k = ease((t - delay) / duration);
      if (open <= 0 || k >= 1) continue;
      const x = sin(a) * 2.17 * open,
        y = 1.47 + cos(a) * 1.79 * open,
        z = -0.43 * cos(a) + 0.42;
      const path = (p, u) => {
        const h = sin(u * PI),
          dist = u * u * 0.54 + u * 0.46;
        return local(
          p,
          x * (1 - u) + h * (x * 0.84 + 0.22 * sin(i * 6.4)) + 0.063 * i * u,
          y * (1 - u) + (1.04 + 0.092 * sin(i * 4)) * u + h * (0.76 + 0.094 * min(len, 16) - 0.25 * n),
          z + (len - z) * dist,
        );
      };
      path(A, k);
      path(B, k + 0.002);
      C.subVectors(B, A).normalize();
      D.set(current.fz * sin(a) * 0.46, 0.95, -current.fx * sin(a) * 0.46);
      C.lerp(D, 1 - smooth((t - delay + 0.137) / 0.164)).normalize();
      const fade = 1 - smooth((k - 0.86) / 0.14),
        power = open * fade;
      sword(A, C, (0.456 + 0.074 * (n === 0)) * power, 0.31 * i + t * 4, 1.5);
      if (k <= 0) continue;
      const length = min(k, 0.56);
      const hue = i % 2 ? gold : jade;
      stroke(28, (u, p) => path(p, k - length * (1 - u)), 0.29, hue, 1.52 * power, 2);
      stroke(
        28,
        (u, p) => {
          path(p, k - length * (1 - u));
          const twist = 14 * u - 23 * t + 2 * i,
            r = 0.159 * sin(PI * u);
          p.x += current.fz * cos(twist) * r;
          p.z -= current.fx * cos(twist) * r;
          p.y += sin(twist) * r;
        },
        0.054,
        i % 2 ? jade : gold,
        0.91 * power,
        1,
      );
      stroke(20, (u, p) => path(p, k - length * (1 - u)), 0.056, white, 1.95 * power, 2);
      for (let j = 0; j < 5; j++) {
        const lag = (j + 0.5) / 6,
          phase = 31 * k + 7 * i + lag * 8;
        path(B, k - lag * length);
        B.y += 0.142 * sin(phase);
        B.x += 0.134 * cos(phase);
        B.z += 0.123 * sin(phase * 0.7);
        disc(B, 0.074, hue, (1 - lag) * power);
      }
    }
    const pulse = (t - 0.58) / 0.53;
    A.copy(current.target);
    A.y += 1.04;
    scatter(A, pulse, 1.45);
    if (pulse > 0 && pulse < 1) {
      for (let j = -1; j <= 1; j += 2) {
        const k = out(pulse),
          r = 1.86 * k;
        local(B, -r, 1.03 + j * 0.74 * r, len);
        local(C, r, 1.03 - j * 0.74 * r, len);
        line(A, B, 0.13, j === 1 ? gold : jade, 1.6 * (1 - pulse), 0);
        line(A, C, 0.13, white, 1.4 * (1 - pulse), 0);
      }
    }
  }

  function formation(o, t, fade) {
    const phase = t * 0.81,
      expand = 0.17 + 0.83 * out(t / 0.35);
    const r = 3.8 * expand,
      y = 0.162 + 0.046 * sin(5 * t);
    const mark = (p, a, u, h = 0) => p.set(o.x + cos(a) * r * u, o.y + y + h, o.z + sin(a) * r * u);
    ring(o, r, y, 0.105, jade, fade * 1.42);
    ring(o, r * 0.954, y, 0.036, white, fade * 1.4);
    ring(o, r * 0.72, y + 0.052, 0.057, gold, fade);
    ring(o, r * 0.322, y, 0.108, mist, fade);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4 + phase;
      // Inlaid open diamonds and a rotating silk-knot pattern.
      mark(B, a, 0.717);
      mark(C, a + 0.076, 0.84);
      mark(D, a, 0.952);
      mark(E, a - 0.076, 0.84);
      line(B, C, 0.039, gold, fade);
      line(C, D, 0.039, gold, fade);
      line(D, E, 0.039, gold, fade);
      line(E, B, 0.039, gold, fade);
      disc(D, 0.16, gold, fade * 1.3);
      mark(B, a - 0.71 * t, 0.691);
      mark(C, a + PI * 0.75 - 0.71 * t, 0.691);
      line(B, C, 0.038, jade, fade * 0.78);
      for (let k = 1; k <= 5; k++) {
        const b = a + ((PI / 4) * k) / 6;
        mark(B, b, k === 3 ? 0.78 : 0.85);
        mark(C, b, 0.909);
        line(B, C, 0.047, k === 3 ? gold : white, fade * 0.84);
      }
      ring(o, r * 0.795, y + 0.11, 0.105, jade, fade * 1.15, -phase + (i * PI) / 4, 0.56, 14);
    }
  }
  function heaven(t) {
    const o = current.target,
      d = t - 0.96,
      fade = 1 - smooth((d - 0.16) / 0.77);
    const glow = smooth(t / 0.19) * fade;
    if (glow > 0.001) formation(o, t, glow);
    const rain = smooth((t - 0.16) / 0.34),
      fall = ease((t - 0.64) / 0.32) ** 2;
    // Eight orbiting swords are staggered around the central falling blade.
    for (let i = 0; i < 8; i++) {
      const lag = (i % 2) * 0.058,
        k = ease((t - 0.63 - lag) / 0.347) ** 2;
      const a = (i * PI) / 4 + t * 0.41 + 0.76 * smooth(t / 0.84);
      const r = 2.49 + 0.43 * (1 - k) + 0.11 * sin(t * 3 + i);
      const h = 0.23 + (2.55 + 0.48 * cos(i * PI) + 0.34 * sin(4 * t + i)) * (1 - k);
      const power = rain * (1 - smooth((d - 0.14 - lag) / 0.42));
      if (power <= 0) continue;
      A.set(o.x + r * cos(a), o.y + h, o.z + r * sin(a));
      B.set(-cos(a) * 0.16, -1, -sin(a) * 0.16);
      sword(A, B, 0.5 * power, 0.12 * cos(a * 4 + t), 1.28);
      B.copy(A);
      B.y += 2.7 * power;
      line(A, B, 0.265, i % 2 ? jade : gold, power * 0.66, 0);
      if (k > 0.86) disc(A, 0.68, jade, power * 0.95);
    }
    const central = smooth((t - 0.22) / 0.36) * (1 - smooth((d - 0.23) / 0.49));
    const h = 0.113 + (3.64 + 0.21 * sin(6 * t)) * (1 - fall);
    A.set(o.x, o.y + h, o.z);
    sword(A, B.set(0, -1, 0), 1.81 * central, 0.25 * sin(t * 4), 2.6);
    for (let i = 0; i < 3; i++) {
      const s = (i * TAU) / 3;
      stroke(
        52,
        (u, p) => {
          const r = (0.36 + 0.88 * u + 0.24 * sin(PI * u)) * (0.4 + 0.6 * central);
          const a = s + u * TAU * 1.35 - 5 * t;
          p.set(o.x + r * cos(a), o.y + 0.19 + u * 7.48, o.z + r * sin(a));
        },
        i ? 0.128 : 0.084,
        i ? mist : gold,
        central * (i ? 0.81 : 1.46),
        1,
      );
    }
    // Upward motes precede the drop. Each keeps its own phase and altitude.
    for (let i = 0; i < 38; i++) {
      const a = i * 2.4 + t * 0.49,
        r = 0.56 + 2.57 * random(i * 29.31);
      const u = (random(i + 12) + t * 0.77) % 1;
      B.set(o.x + r * cos(a), o.y + 0.25 + u * (0.92 + 3.2 * random(i + 7)), o.z + r * sin(a));
      C.copy(B);
      C.y -= 0.22 + 0.19 * random(i + 61);
      line(C, B, 0.028 + random(i + 4) * 0.027, i % 2 ? jade : gold, 0, glow * sin(PI * u) * 1.61);
    }
    if (d < 0) return;
    const fx = ease(d / 0.73),
      spread = out(fx);
    A.copy(o);
    A.y += 0.36;
    scatter(A, d / 0.99, 2.9);
    if (fx < 1) {
      ring(o, 0.42 + 4.2 * spread, 0.23, 0.26, white, (1 - fx) * 1.65);
      ring(o, 0.11 + 3.71 * spread, 0.38, 0.44, jade, 1 - fx);
      A.copy(o);
      A.y += 0.34;
      B.copy(A);
      B.y += 8.67;
      line(A, B, 1.22, white, 2.13 * (1 - fx) ** 4, 0);
      for (let j = 0; j < 14; j++) {
        const a = (j * TAU) / 14 + 0.32;
        B.set(o.x + cos(a) * 3.55 * spread, o.y + 0.18, o.z + sin(a) * 3.55 * spread);
        C.copy(B);
        C.y += 1.98 + 1.08 * sin(a * 3) + 2.01 * random(j * 8);
        line(B, C, 0.152, j % 2 ? gold : jade, 1.2 * (1 - fx), 0);
      }
    }
  }
  // A short, fading brush flourish ties the three attacks to their hilt.
  // The slash makes one falling stroke, the seven blades form seven lobes
  // and the descending sword leaves an expanding twelve-point rose.
  function flourish(t){
    const {origin,target,index,hit,fx,fz}=current;
    const charge=t<hit;
    const p=charge?origin:target;
    const u=charge?t/hit:(t-hit)/(current.end-hit);
    const alpha=charge?sin(u*PI):1-u;
    const radius=charge?.48+.53*u:.51+out(u)*(index===3?3.34:1.72);
    const petals=index===1?1:index===2?7:12;
    const base=index===1?-.8:0;
    const width=index===1?1.62:TAU;
    const n=index===1?22:72;
    for(let i=0;i<=n;i++){
      const f=i/n,a=base+width*f;
      const rad=radius*(1-.11*sin(petals*a+u*3.8));
      const s=sin(a)*rad,z=cos(a)*rad;
      B.set(p.x+fz*s+fx*z,p.y+(charge?.78+.46*u:.09+.25*u)+.14*cos(a*petals),p.z-fx*s+fz*z);
      if(i)line(A,B,.031,index===3?gold:jade,alpha*(index===1?sin(PI*f):.86));
      if(i%6===1)disc(B,.086,white,alpha*1.22);
      A.copy(B);
    }
  }
  function cast(index, origin, forward, target, impact, anchor=null) {
    if (!intervals[index] || !origin || !forward || !target) return false;
    const [hit, end] = intervals[index];
    let fx = target.x - origin.x,
      fz = target.z - origin.z;
    const distance = max(0.001, hypot(fx, fz));
    if (distance <= 0.001) {
      fx = forward.x;
      fz = forward.z;
    }
    const n = hypot(fx, fz);
    const c = {
      index,
      origin: origin.clone(),
      target: target.clone(),
      fx: n > 0 ? fx / n : 0,
      fz: n > 0 ? fz / n : 1,
      rise: target.y - origin.y,
      distance,
      impact,
      t: 0,
      hit,
      end,
      fired: false,
      anchor,previous:anchor?.clone(),
    };
    casts.push(c);
    return true;
  }
  function update(dt) {
    if (!casts.length) {
      root.visible = false;
      return;
    }
    const step = Number.isFinite(dt) ? max(0, dt) : 0;
    clock += step;
    used = 0;
    aura.open(camera);
    const callbacks = [];
    for (let i = 0; i < casts.length;) {
      current = casts[i];
      if(current.anchor){
        A.subVectors(current.anchor,current.previous);
        current.origin.add(A);current.target.add(A);
        current.previous.copy(current.anchor);
      }
      current.t += step;
      if (!current.fired && current.t + 1e-8 >= current.hit) {
        current.fired = true;
        if (typeof current.impact === 'function') callbacks.push(current.impact);
      }
      if (current.t >= current.end) {
        casts.splice(i, 1);
        continue;
      }
      if (current.index === 1) slash(current.t);
      else if (current.index === 2) volley(current.t);
      else heaven(current.t);
      flourish(current.t);
      i++;
    }
    current = null;
    aura.close();
    blades.material.uniforms.clock.value = clock;
    blades.visible = used > 0;
    blades.count = used;
    if (used) {
      blades.instanceMatrix.clearUpdateRanges();
      blades.instanceMatrix.addUpdateRange(0, used * 16);
      blades.instanceMatrix.needsUpdate = true;
    }
    root.visible = blades.visible || aura.mesh.visible;
    // A hit may remove an opponent, clear the effects, or enqueue a new cast.
    for (const effect of callbacks) effect();
  }
  function clear() {
    casts.length = 0;
    root.visible = aura.mesh.visible = blades.visible = false;
    blades.count = 0;
    aura.mesh.geometry.setDrawRange(0, 0);
  }
  function dispose() {
    clear();
    root.removeFromParent();
    blades.dispose();
    for (const m of [blades, aura.mesh]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
  return { cast, update, clear, dispose,get active(){return casts.length>0} };
}
