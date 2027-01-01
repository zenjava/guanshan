import * as T from 'three';
import { V, Q, smooth, abs, max, min, lerp, clamp, sin, cos, exp } from './sculpt.js';
import { humanAssets } from './resources.js';
const names = ['拇指', '食指', '中指', '无名指', '小指'];
const data = [
  [38, 20, 39, 34, 26, 12],
  [33, 80, 42, 26, 21, 10.3],
  [11, 84, 47, 29, 22, 10.7],
  [-11, 81, 44, 27, 21, 10.14],
  [-33, 73, 35, 21, 19, 9.05],
];
const A = 0.46,
  C = cos(A),
  S = sin(A);
const gaussian = (x, w) => exp((-x * x) / (w * w));
const atlas = [
  [
    [105, 649, 1137, 643],
    [77, 539, 1161, 533],
    [41, 401, 1202, 400],
  ],
  [
    [219, 308, 1032, 299],
    [214, 198, 1033, 191],
    [214, 75, 1035, 75],
  ],
  [
    [326, 288, 920, 273],
    [326, 145, 924, 145],
    [326, 20, 924, 21],
  ],
  [
    [430, 321, 820, 292],
    [438, 197, 815, 184],
    [437, 67, 813, 68],
  ],
  [
    [539, 408, 717, 392],
    [548, 319, 703, 315],
    [558, 201, 694, 201],
  ],
];
const ramp = (a, t) => {
  let x = clamp(t, 0, a.length - 1),
    i = min(a.length - 2, x | 0);
  return a[i].map((n, k) => lerp(n, a[i + 1][k], x - i));
};
function material() {
  let m = new T.MeshStandardMaterial({
    color: 0xfff3f1,
    map: humanAssets.hand,
    roughness: 0.59,
    vertexColors: true,
    side: T.FrontSide,
  });
  m.onBeforeCompile = sh => {
    sh.vertexShader =
      'attribute vec4 palmUV; attribute vec4 thenarUV;attribute vec2 thenarMix;varying vec4 thuv;varying vec2 thmix; varying vec4 uv2hand;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nuv2hand=palmUV;thuv=thenarUV;thmix=thenarMix;'
      );
    sh.fragmentShader =
      'varying vec4 uv2hand; varying vec4 thuv; varying vec2 thmix;\n' +
      sh.fragmentShader
        .replace(
          '#include <map_fragment>',
          [
            'vec3 palmar=texture2D(map,uv2hand.xy).rgb;',
            'vec3 dorsal=texture2D(map,vMapUv).rgb;',
            'vec3 sampled=mix(dorsal,palmar,uv2hand.z);',
            'vec3 skinThumb=mix(texture2D(map,thuv.xy).rgb,texture2D(map,thuv.zw).rgb,thmix.y);',
            'sampled=mix(sampled,skinThumb,thmix.x);',
            'float fade=smoothstep(.025,.12,sampled.r-sampled.g);',
            'sampled=mix(vec3(.553,.26,.171),sampled,fade);',
            'float pigm=dot(sampled,vec3(.32,.57,.11));',
            'diffuseColor.rgb*=sampled;',
          ].join('\n')
        )
        .replace(
          '#include <normal_fragment_maps>',
          [
            '#include <normal_fragment_maps>',
            'vec3 tx=dFdx(-vViewPosition), ty=dFdy(-vViewPosition);',
            'vec3 a=cross(ty,normal), b=cross(normal,tx);',
            'float sdet=dot(tx,a);',
            'vec3 slope=(dFdx(pigm)*a+dFdy(pigm)*b)*(sign(sdet)/max(abs(sdet),1e-12));',
            'normal=normalize(normal-slope*.00029);',
          ].join('\n')
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor-=.31*uv2hand.w;'
        );
  };
  return m;
}
const vein = (u, a, start, tilt, phase, width = 1.38) =>
  gaussian(u - start - tilt * a - 1.85 * sin(0.18 * a + phase) - 0.74 * cos(0.14 * a + phase * 2), width);
let base;
function shape() {
  if (base) return base;
  const raw = new Uint8Array(humanAssets.palm),
    [N, ni] = new Uint32Array(raw.buffer, 0, 2);
  let xyz = Float32Array.from(new Int16Array(raw.buffer, 8, N * 3), q => q * 0.01),
    idx = new (N >= 65536 ? Uint32Array : Uint16Array)(raw.buffer, 8 + 6 * N, ni);
  let thenarUV = new Float32Array(N * 4),
    thenarMix = new Float32Array(N * 2),
    uv = new Float32Array(N * 2),
    pm = new Float32Array(N * 4),
    col = new Float32Array(N * 3),
    weight = new Float32Array(N * 2),
    bind = new Uint8Array(N * 2),
    morph = new Float32Array(N * 4);
  for (let n = 0; n < N; n++) {
    let u = xyz[n * 3],
      a = xyz[n * 3 + 1],
      h = xyz[n * 3 + 2];
    let width = clamp(34 + 11 * smooth(a, -5, 52), 33, 45);
    let uc = clamp(u / width, -1.04, 1.06);
    let dorsal = 352 - uc * lerp(133, 195, smooth(a, -2, 44)) + 12 * smooth(a, 0, 48);
    let palm = 896 + uc * lerp(134, 194, smooth(a, -2, 44)) - 18 * smooth(a, 0, 48);
    let f = clamp(936 - 5.13 * a, 422, 1197);
    let image = [dorsal, f, palm, f];
    let th = (u - 38) * C - (a - 20) * S;
    let thumbT = (u - 38) * S + (a - 20) * C;

    let thumbAlpha = smooth(u, 26, 53) * smooth(thumbT, -17, 35) * smooth(th, -23, -7) * smooth(-h, -6, 9);
    thumbAlpha = max(thumbAlpha, smooth(u, 44, 52) * smooth(thumbT, 4, 33));
    if (a > 71) thumbAlpha = smooth(u, 44, 48);
    const thumb = thumbAlpha > 0.0001 && !(a > 65 && u < 45);
    if (!thumb) thumbAlpha = 0;
    if (thumbT > 36 && u > 46) thumbAlpha = max(thumbAlpha, smooth(u, 46, 53));
    const thumbMap = smooth(thumbT, -12, 41) * smooth(u, 27, 52) * max(smooth(th, -22, -7), smooth(u, 45, 53));
    const thumbLong = thumbT <= 39 ? thumbT / 39 : thumbT <= 73 ? 1 + (thumbT - 39) / 34 : 2 + (thumbT - 73) / 34;
    let [td, tdv, pp, ppv] = ramp(
      [
        [179, 777, 1069, 788],
        [110, 660, 1136, 655],
        [82, 532, 1165, 533],
        [48, 414, 1200, 416],
      ],
      thumbLong
    );
    let off = clamp(th / 12, -1.08, 1.08) * sqrtEnd(thumbT, 99, 10);
    let delta = (39 - 13 * smooth(thumbT, 65, 98)) * off;
    thenarUV.set(
      [(td - delta) / 1254, 1 - (tdv + delta * 0.38) / 1254, (pp + delta) / 1254, 1 - (ppv + delta * 0.42) / 1254],
      4 * n
    );
    thenarMix.set([thumbMap, 1 - smooth(h + 13, -5, 6)], 2 * n);
    let i = thumb ? 0 : clamp(1 + Math.round((33 - u) / 22), 1, 4);
    const [cx, base, l0, l1, l2, R] = data[i];
    let x = thumb ? th : u - cx,
      v = thumb ? thumbT : a - base,
      depth = thumb ? h + 13 : h;
    let end = l0 + l1 + l2,
      dist = clamp(v / end, 0, 1),
      radius = R * (1.034 - 0.225 * dist);
    let t = v <= l0 ? v / l0 : v <= l0 + l1 ? 1 + (v - l0) / l1 : 2 + (v - l0 - l1) / (l2 + R * 0.75);
    let scale = clamp(x / radius, -0.955, 0.955);
    let sd = scale * sqrtEnd(v, end, radius);
    let dp = depth / radius;
    let flatten = gaussian(v - l0, 3.1) + gaussian(v - l0 - l1, 2.5);
    let roots = thumb ? smooth(v, 0, 35) * smooth(u, 36, 50) : smooth(v, -1, 18);
    const palmW = 1 - smooth(lerp(h / 13, dp, roots), -0.56, 0.59);
    let [xz, yz, xp, yp] = ramp(
      [
        [
          thumb ? 150 : cx > 0 ? 362 - cx * 4.08 : 364 - cx * 4.24,
          thumb ? 805 : 930 - base * 5.09,
          thumb ? 1092 : 890 + cx * 4.3,
          thumb ? 779 : 930 - base * 5.19,
        ],
        ...atlas[i],
      ],
      t
    );
    if (!thumb) {
      let rw = [0, 42, 42, 40, 34][i] * (1 - 0.12 * dist);
      xz -= sd * rw;
      xp += sd * rw;
    } else {
      xz -= sd * 35;
      xp += sd * 38;
      yz += sd * 14;
      yp += sd * 15;
      if (v < 22) {
        xp = max(xp, 1075);
        xz = min(xz, 173);
      }
    }
    let con = [xz, yz, xp, yp];
    let q = thumb ? 0 : smooth(v, -5, 18);
    for (let j = 0; j < 4; j++) image[j] = lerp(image[j], con[j], q);
    let nail =
      smooth(dp, 0.54, 0.86) * smooth(v, end - l2 * 0.56, end - l2 * 0.34) * (1 - smooth(abs(scale), 0.6, 0.82));
    uv.set([image[0] / 1254, 1 - image[1] / 1254], n * 2);
    pm.set([image[2] / 1254, 1 - image[3] / 1254, palmW, nail], n * 4);
    // The transition from thenar to thumb shares a longer influence span than the other fingers.
    let w0 = 0,
      w1 = 0,
      j = 0,
      k = 0;
    if (thumb) {
      w0 = thumbAlpha;
    } else {
      let center = smooth(11 - abs(x), 0.05, 6);
      let localWeight = smooth(v, -11, 17);
      w0 = localWeight * lerp(0.6 + 0.4 * center, 1, smooth(v, 10, 22));
    }
    if (thumb && thumbAlpha < 0.989) {
      j = 0;
      k = 1;
      w1 = thumbAlpha;
    } else if (v < l0 - 13) {
      j = 0;
      k = 1 + 3 * i;
      w1 = w0;
    } else if (v < l0 + l1 - 9) {
      j = 1 + 3 * i;
      k = j + 1;
      w1 = smooth(v, l0 - 13, l0 + 12);
    } else {
      j = 2 + 3 * i;
      k = j + 1;
      w1 = smooth(v, l0 + l1 - 9, l0 + l1 + 8);
    }
    bind.set([j, k], n * 2);
    weight.set([w1, i], n * 2);
    const dorsalBias = smooth(h, 1.4, 10),
      innerBias = smooth(-h, 5, 14);
    let extensor = 0;
    for (let m = 1; m <= 4; m++) {
      let [cx, cy] = data[m],
        d = u - cx * (0.51 + 0.49 * clamp((a + 12) / (cy + 12), 0, 1));
      extensor += gaussian(d, 2.62) * gaussian(a - 40, 39) + 0.27 * gaussian(d, 5.3) * gaussian(a - 48, 19);
    }
    let veins =
      (0.8 * vein(u, a, 8, 0.15, 0.1) +
        0.54 * vein(u, a, -2, -0.34, 2.4) +
        0.56 * vein(u, a, -17, 0.4, 2.15) * gaussian(a - 25, 15)) *
      gaussian(a - 15, 43) *
      dorsalBias;
    let thenar = gaussian(u - 23 - 0.28 * (a - 30), 16) * gaussian(a - 32, 26) * innerBias;
    let little = gaussian(u + 26, 12.5) * gaussian(a - 26, 28) * innerBias;
    let pad = smooth(-dp, 0.25, 0.8) * roots;
    let knuckle = gaussian(v, 8) * gaussian(x, 7) * dorsalBias * (i ? 1 : 0);
    let ridge = gaussian(a - 58 - 0.24 * u, 2.36) * innerBias * gaussian(u, 26);
    let tips = gaussian(v - end, 8) * pad;
    let wrinkle = gaussian(v - l0, 2.5) + gaussian(v - l0 - l1, 1.9);
    let vascular = 0.072 * tips + 0.026 * flatten + 0.041 * knuckle + 0.067 * thenar;
    col.set(
      [1.016 + vascular - 0.091 * veins, 0.983 - vascular - 0.047 * veins, 0.988 - 0.53 * vascular + 0.032 * veins],
      n * 3
    );
    xyz[n * 3 + 2] += 0.41 * veins + 0.21 * dorsalBias * extensor;
    morph.set(
      [
        (1.51 * extensor + 0.95 * veins) * dorsalBias + knuckle * 2.39 + 2.04 * ridge,
        -3.16 * thenar - 1.87 * little,
        1.42 * pad * wrinkle + 0.48 * tips,
        0.84 * thenar + 0.54 * little,
      ],
      n * 4
    );
  }
  // Diffuse skin weights on the actual web surface, including the thumb saddle.
  const neighbors = Array.from({ length: N }, () => []);
  for (let f = 0; f < idx.length; f += 3)
    for (let j = 0; j < 3; j++) neighbors[idx[f + j]].push(idx[f + ((j + 1) % 3)]);
  const web = [];
  for (let n = 0; n < N; n++) {
    const u = xyz[3 * n],
      a = xyz[n * 3 + 1];
    if (u > 15 && a > -8 && a < 106 && u < 76) web.push(n);
  }
  const weights = new Float32Array(N * 16),
    tmp = weights.slice();
  for (let n = 0; n < N; n++) {
    let i = bind[n * 2],
      j = bind[n * 2 + 1],
      w = weight[n * 2];
    weights[16 * n + i] += 1 - w;
    weights[16 * n + j] += w;
  }
  const run = (arr, tmp, dim, first, last, steps) => {
    for (let rep = 0; rep < steps; rep++) {
      for (let i of web) {
        for (let k = first; k < last; k++) {
          let v = 0;
          for (let j of neighbors[i]) v += arr[j * dim + k];
          tmp[i * dim + k] = 0.25 * arr[i * dim + k] + (0.75 * v) / neighbors[i].length;
        }
      }
      for (let i of web) for (let q = first; q < last; q++) arr[i * dim + q] = tmp[i * dim + q];
    }
  };
  run(weights, tmp, 16, 0, 16, 42);
  run(thenarMix, new Float32Array(N * 2), 2, 0, 2, 23);
  run(pm, new Float32Array(N * 4), 4, 2, 3, 22);
  const patch = new Uint8Array(N);
  for (let n of web) if (xyz[n * 3 + 1] < 95 && xyz[n * 3 + 1] > 1 && xyz[n * 3] > 20 && xyz[n * 3] < 74) patch[n] = 1;
  const fillet = web.filter(n => patch[n] && xyz[n * 3 + 1] > 6 && xyz[n * 3 + 1] < 87);
  base = { xyz, idx, N, uv, pm, col, weight, bind, morph, thenarUV, thenarMix, patch, weights, fillet, neighbors };
  return base;
}
function sqrtEnd(v, end, r) {
  return Math.sqrt(max(0.084, 1 - (max(0, v - end) / (r * 0.97)) ** 2));
}
function digits(bone, l) {
  let { wrist, s } = l;
  let fingers = [],
    frames = [wrist];
  for (let i = 0; i < 5; i++) {
    let digit = [],
      last = wrist;
    let [cx, y, ...L] = data[i];
    let pos = [i ? 0 : -s * 0.013, -y * 0.001, cx * 0.001];
    for (let j = 0; j < 3; j++) {
      let node = bone(last, names[i] + (i ? [' MCP', ' PIP', ' DIP'] : [' CMC', ' MCP', ' IP'])[j], ...pos);
      if (i === 0 && j === 0) node.rotation.x = -A;
      digit.push(node);
      frames.push(node);
      last = node;
      pos = [0, -L[j] * 0.001, 0];
    }
    bone(last, names[i] + '尖', ...pos);
    fingers.push(digit);
  }
  l.fingers = fingers;
  wrist.updateWorldMatrix(true, true);
  return { fingers, frames };
}
export function flesh(bone, l) {
  const { s, wrist } = l;
  const { xyz, idx, N, uv, pm, col, weight, bind, morph, thenarUV, thenarMix, patch, weights, fillet, neighbors } =
    shape();
  const { frames, fingers } = digits(bone, l);
  const rest = frames.map(o => o.matrixWorld.clone().invert().multiply(wrist.matrixWorld));
  const pose = frames.map(() => new T.Matrix4());
  const geom = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(N * 3), 3),
    arr = points.array;
  geom.setAttribute('position', points);
  geom.setAttribute('thenarUV', new T.BufferAttribute(thenarUV, 4));
  geom.setAttribute('thenarMix', new T.BufferAttribute(thenarMix, 2));
  geom.setAttribute('uv', new T.BufferAttribute(uv, 2));
  geom.setAttribute('palmUV', new T.BufferAttribute(pm, 4));
  geom.setAttribute('color', new T.BufferAttribute(col, 3));
  let order = idx;
  if (s === -1) {
    order = idx.slice();
    for (let i = 0; i < idx.length; i += 3) {
      order[i] = idx[i + 1];
      order[i + 1] = idx[i];
    }
  }
  geom.setIndex(new T.BufferAttribute(order, 1));
  const skin = new T.Mesh(geom, material());
  skin.castShadow = skin.receiveShadow = true;
  skin.frustumCulled = false;
  skin.name = '手部连续皮肤';
  l.skin = skin;
  wrist.add(skin);
  const inv = new T.Matrix4();
  let old = '',
    tmp = new Float32Array(N * 3);
  l.curl = (input, hold = false) => {
    let val = Array.from({ length: 5 }, (_, i) => clamp(typeof input === 'number' ? input : input[i], 0, 1));
    let key = val.join('|') + hold + l.relief;
    if (key === old) return;
    old = key;
    fingers.forEach(([a, b, d], i) => {
      let v = val[i];
      if (!i) {
        // The thumb rolls across the palm, with the distal pad landing on the folded index.
        let old;
        const steer = (joint, dir, back) => {
          let [u, y, h] = dir,
            [bu, by, bh] = back;
          let qy = V(-s * h, y, -u).normalize();
          let qx = V(bh, -by * s, bu * s)
            .projectOnPlane(qy)
            .normalize();
          let qz = qx.clone().cross(qy);
          let q = Q().setFromRotationMatrix(new T.Matrix4().makeBasis(qx, qy, qz));
          joint.quaternion.copy(old ? old.clone().invert().multiply(q) : q);
          old = q;
        };
        const mix = (a, b, c) => a.map((n, j) => (v < 0.5 ? lerp(n, b[j], 2 * v) : lerp(b[j], c[j], v * 2 - 1)));
        steer(
          a,
          mix([0.57, 0.81, -0.15], [0.38, 0.7, -0.61], [0.126, 0.632, -0.765]),
          mix([0.23, -0.08, 0.93], [0.85, -0.25, 0.38], [0.91, -0.2, -0.32])
        );
        steer(
          b,
          mix([0.485, 0.86, -0.18], [-0.23, 0.62, -0.74], [-0.71, 0.31, -0.655]),
          mix([0.25, -0.09, 0.97], [0.91, -0.31, -0.21], [0.61, -0.24, -0.77])
        );
        steer(
          d,
          mix([0.4, 0.91, -0.13], [-0.66, 0.53, -0.532], [-0.989, 0.099, 0.053]),
          mix([0.25, -0.09, 0.97], [0.78, -0.21, -0.51], [0.21, -0.24, -0.96])
        );
      } else {
        let spread = (i - 2.43) * 0.092 * (1 - v);
        a.rotation.set(spread, 0.045 * s * (i - 2) * v, -s * (0.015 + v * (hold ? 0.85 : 1.33)));
        b.rotation.z = -s * (0.015 + v * (hold ? 1.035 : 1.68));
        d.rotation.z = -s * (0.012 + v * (hold ? 0.93 : 1.04));
      }
    });
    wrist.updateWorldMatrix(true, true);
    inv.copy(wrist.matrixWorld).invert();
    for (let i = 0; i < 16; i++) pose[i].multiplyMatrices(inv, frames[i].matrixWorld).multiply(rest[i]);
    let t = (val[1] + val[2] + val[3] + val[4]) * 0.25,
      muscle = (val[0] + 0.6 * t) / 1.6;
    let relief = l.relief === false ? 0 : 1;
    for (let n = 0, v = 0; n < N; n++, v += 3) {
      let ci = n * 2,
        j = bind[ci],
        k = bind[ci + 1],
        w = weight[ci],
        finger = weight[ci + 1];
      let a = pose[j].elements,
        b = pose[k].elements;
      let g = val[finger],
        rr = 4 * n;
      let lift = (morph[rr] * (0.46 * t + 0.54 * g) + morph[rr + 1] * muscle + morph[rr + 2] * g) * relief;
      let x = s * (xyz[v + 2] + lift) * 0.001,
        y = -0.001 * (xyz[v + 1] + morph[rr + 3] * muscle * relief),
        z = xyz[v] * 0.001;
      if (patch[n]) {
        let X = 0,
          Y = 0,
          Z = 0;
        for (let qq = 0; qq <= 15; qq++) {
          const ww = weights[n * 16 + qq];
          if (!ww) continue;
          let c = pose[qq].elements;
          X += (c[0] * x + c[4] * y + c[8] * z + c[12]) * ww;
          Y += (c[1] * x + c[5] * y + c[9] * z + c[13]) * ww;
          Z += (c[2] * x + c[6] * y + c[10] * z + c[14]) * ww;
        }
        arr[v] = X;
        arr[v + 1] = Y;
        arr[v + 2] = Z;
        continue;
      }
      let xa = a[0] * x + a[4] * y + a[8] * z + a[12],
        ya = a[1] * x + a[5] * y + a[9] * z + a[13],
        za = a[2] * x + a[6] * y + a[10] * z + a[14];
      let xb = b[0] * x + b[4] * y + b[8] * z + b[12],
        yb = b[1] * x + b[5] * y + b[9] * z + b[13],
        zb = b[2] * x + b[6] * y + b[10] * z + b[14];
      arr[v] = xa + (xb - xa) * w;
      arr[v + 1] = ya + (yb - ya) * w;
      arr[v + 2] = za + (zb - za) * w;
    }
    for (let repeat = 0; repeat < 5; repeat++) {
      for (let n of fillet) {
        let x = 0,
          y = 0,
          z = 0;
        for (let j of neighbors[n]) {
          x += arr[j * 3];
          y += arr[j * 3 + 1];
          z += arr[j * 3 + 2];
        }
        let f = 1 / neighbors[n].length;
        tmp[3 * n] = x * f;
        tmp[3 * n + 1] = y * f;
        tmp[3 * n + 2] = z * f;
      }
      for (let n of fillet) for (let j = n * 3; j < n * 3 + 3; j++) arr[j] += 0.56 * (tmp[j] - arr[j]);
    }
    points.needsUpdate = true;
    geom.computeVertexNormals();
  };
  l.curl(0);
}
