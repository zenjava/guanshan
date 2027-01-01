import * as T from 'three';
import { V, Q, D, smooth, abs, max, lerp, clamp, sin, cos, exp } from './sculpt.js';
import { humanAssets } from './resources.js';
import { skinSurface, projectSkin } from './epidermis.js';
// The generator, skin weights, and anatomical UV charts use millimetres.
// U runs toward the thumb, A toward the fingertips and H toward the dorsum.
const names = ['拇指', '食指', '中指', '无名指', '小指'];
const data = [
  [38, 20, 35.5, 29.5, 20.5, 14.55],
  [33, 80, 42, 26, 21, 10.3],
  [11, 84, 47, 29, 22, 10.7],
  [-11, 81, 44, 27, 21, 10.14],
  [-33, 73, 35, 21, 19, 9.05],
];
const angle = 1.01;
const gaussian = (x, w) => exp((-x * x) / (w * w));
const thumbRadius = v =>
  14.55 -
  2.55 * smooth(v, 6, 40) -
  1.1 * smooth(v, 31, 67) -
  0.84 * smooth(v, 67, 91) +
  1.14 * gaussian(v - 35.5, 6.3) +
  0.875 * gaussian(v - 65, 4.72) -
  0.158 * gaussian(v - 52, 6.29) +
  0.44 * gaussian(v - 80, 6.6);
const vein = (u, a, start, tilt, phase, width = 1.38) =>
  gaussian(u - start - tilt * a - 1.85 * sin(0.18 * a + phase) - 0.74 * cos(0.14 * a + phase * 2), width);
let base;
function shape() {
  if (base) return base;
  const A = angle,
    C = cos(A),
    S = sin(A);
  const raw = new Uint8Array(humanAssets.palm),
    [N, ni] = new Uint32Array(raw.buffer, 0, 2);
  let xyz = Float32Array.from(new Int16Array(raw.buffer, 8, N * 3), q => q * 0.01),
    idx = new (N >= 65536 ? Uint32Array : Uint16Array)(raw.buffer, 8 + 6 * N, ni);
  let radial = new Float32Array(N),
    thenarUV = new Float32Array(N * 4),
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
    let th = (u - 38) * C - (a - 20) * S;
    let thumbT = (u - 38) * S + (a - 20) * C;
    // Index and thumb share a thin mobile rim. A broad transition along
    // the saddle keeps folding within that rim rather than under the index.
    const chord = u - 35 - 0.182 * (a - 41) + 0.122 * (-h - 8);
    let thumbAlpha = smooth(chord, -6, 31) * smooth(a, -2, 20);
    thumbAlpha = max(thumbAlpha, smooth(u, 49, 64) * smooth(thumbT, 9, 28));
    thumbAlpha *= 1 - smooth(a, 61, 74) * (1 - smooth(u, 44, 62));
    const thumb = thumbAlpha > 0.00001;
    let i = thumb ? 0 : clamp(1 + Math.round((33 - u) / 22), 1, 4);
    const [cx, base, l0, l1, l2, R] = data[i];
    let x = thumb ? th : u - cx,
      v = thumb ? thumbT : a - base,
      depth = thumb ? h + 13 : h;
    let end = l0 + l1 + l2,
      dist = clamp(v / end, 0, 1),
      radius = thumb ? thumbRadius(v) : R * (1.034 - 0.225 * dist);
    let dp = depth / radius;
    let flatten = gaussian(v - l0, 3.1) + gaussian(v - l0 - l1, 2.5);
    let roots = thumb ? smooth(v, 0, 35) * smooth(u, 36, 50) : smooth(v, -1, 18);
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
    if (u > 62 && v > 27 && thumb) {
      j = v >= l0 + l1 - 9 ? 2 : 1;
      k = j + 1;
      w1 = j === 2 ? smooth(v, l0 + l1 - 9, l0 + l1 + 8) : smooth(v, l0 - 13, l0 + 12);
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
    {
      let saddle = gaussian(u - 48, 15) * gaussian(a - 48, 15);
      let valley =
        gaussian(a - 42.5 + 0.0132 * (u - 22) ** 2 - 0.54 * (u - 44), 2.1) * gaussian(u - 39, 16) * innerBias;
      let root = gaussian(u - 6.1 - 0.0143 * (a - 24) ** 2, 2.04) * gaussian(a - 34, 18) * innerBias;
      let fold =
        gaussian(a - 53 + 0.58 * (u - 44) + 0.007 * (u - 44) ** 2, 2.3) * gaussian(u - 44, 13) * smooth(h, -12, 1);
      let occlusion = 1 - 0.079 * valley - 0.054 * root - 0.081 * fold;
      col[n * 3] *= occlusion * (1 + 0.037 * saddle);
      col[n * 3 + 1] *= occlusion * (1 - 0.042 * saddle);
      col[n * 3 + 2] *= occlusion * (1 - 0.041 * saddle);
      xyz[n * 3 + 2] += 0.18 * veins + 0.27 * dorsalBias * extensor;
      // Opposing folds move in different directions on the palmar and dorsal sides.
      const mound = gaussian(u - 25 - 0.47 * (a - 30), 11.9) * gaussian(a - 29, 21) * innerBias;
      const tendon = gaussian(u - 35 - 0.57 * (a - 21), 2.4) * gaussian(a - 22, 17) * smooth(h, -8, 2);
      radial[n] = 0.55 * valley + 0.57 * root - 0.94 * mound + 0.83 * tendon - 0.44 * fold;
      thenar *= 0.8;
      ridge *= 0.71;
    }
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
    if ((u > 7 && u < 89 && a > -11 && a < 121) || (a > 53 && a < 118 && u < 47)) web.push(n);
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
  // Diffuse all 16 bone weights on the connected web once, before posing.
  for (let rep = 0; rep < 30; rep++) {
    for (const i of web) {
      const adjacent = neighbors[i];
      for (let k = 0; k < 16; k++) {
        let v = 0;
        for (const j of adjacent) v += weights[j * 16 + k];
        tmp[i * 16 + k] = 0.25 * weights[i * 16 + k] + (0.75 * v) / adjacent.length;
      }
    }
    for (const i of web) for (let k = 0; k < 16; k++) weights[i * 16 + k] = tmp[i * 16 + k];
  }
  const patch = new Uint8Array(N);
  for (let n of web) patch[n] = 1;
  const fillet = web.filter(n => xyz[n * 3 + 1] > 6 && xyz[n * 3 + 1] < 109);
  const { rest, lateral } = projectSkin({ N, xyz, idx, uv, pm, thenarUV, thenarMix, layout: data, A });
  // UVs and winding are immutable, even between characters. Only positions
  // and normals belong to one particular hand. Never share those two buffers.
  const staticAttributes = {
    handSide: new T.BufferAttribute(lateral, 4),
    handRest: new T.BufferAttribute(rest, 3),
    thenarUV: new T.BufferAttribute(thenarUV, 4),
    thenarMix: new T.BufferAttribute(thenarMix, 2),
    uv: new T.BufferAttribute(uv, 2),
    palmUV: new T.BufferAttribute(pm, 4),
    color: new T.BufferAttribute(col, 3),
  };
  const reversed = idx.slice();
  for (let i = 0; i < idx.length; i += 3) {
    reversed[i] = idx[i + 1];
    reversed[i + 1] = idx[i];
  }
  const order = { left: new T.BufferAttribute(idx, 1), right: new T.BufferAttribute(reversed, 1) };
  // No update yields to another hand during the four smoothing passes.
  const scratch = new Float32Array(N * 3);
  base = { staticAttributes, order, scratch, xyz, N, weight, bind, morph, radial, patch, weights, fillet, neighbors };
  return base;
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
      if (i === 0 && j === 0) node.rotation.x = -angle;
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
export function flesh(bone, l, k, gloves = false) {
  const { s, wrist } = l;
  const {
    staticAttributes,
    order,
    scratch: tmp,
    xyz,
    N,
    weight,
    bind,
    morph,
    radial,
    patch,
    weights,
    fillet,
    neighbors,
  } = shape();
  const { frames, fingers } = digits(bone, l);
  const rest = frames.map(o => o.matrixWorld.clone().invert().multiply(wrist.matrixWorld));
  const pose = frames.map(() => new T.Matrix4());
  const geom = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(N * 3), 3),
    arr = points.array;
  geom.setAttribute('position', points);
  for (const [key, attr] of Object.entries(staticAttributes)) geom.setAttribute(key, attr);
  geom.setIndex(s === -1 ? order.right : order.left);
  const skin = new T.Mesh(
    geom,
    gloves
      ? new T.MeshStandardMaterial({ color: k.glove, roughness: 0.74, vertexColors: true })
      : skinSurface(humanAssets.hand)
  );
  skin.castShadow = skin.receiveShadow = true;
  skin.frustumCulled = false;
  skin.name = '手部连续皮肤';
  l.skin = skin;
  wrist.add(skin);
  const inv = new T.Matrix4();
  const val = [0, 0, 0, 0, 0];
  let lastHold = null,
    lastRelief,
    lastOpposition,
    lastAmount,
    lastBand;
  l.curl = (input, hold = false, opposition = 0, amount = hold === 'staff' ? 1 : 0) => {
    // A change in shaft spacing only affects skin that can reach the collar.
    const band = hold === 'staff' && l.rodCenter < -0.208 ? l.rodCenter : 0;
    let changed =
      hold !== lastHold ||
      l.relief !== lastRelief ||
      opposition !== lastOpposition ||
      amount !== lastAmount ||
      band !== lastBand;
    for (let i = 0; i < 5; i++) {
      const next = clamp(typeof input === 'number' ? input : input[i], 0, 1);
      if (next !== val[i]) changed = true;
      val[i] = next;
    }
    if (!changed) return;
    l.handPose = hold === 'staff' ? 'staff' : hold ? 'grip' : 'free';
    lastHold = hold;
    lastRelief = l.relief;
    lastOpposition = opposition;
    lastAmount = amount;
    lastBand = band;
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
        const pinch = [
          [
            [0.377, 0.769, -0.506],
            [0.86, -0.32, 0.46],
          ],
          [
            [-0.094, 0.813, -0.577],
            [0.832, -0.3, -0.46],
          ],
          [
            [-0.422, 0.844, -0.332],
            [0.55, -0.15, -0.822],
          ],
        ];
        const lock = [
          [
            [0.241, 0.394, -0.886],
            [0.26, -0.81, -0.52],
          ],
          [
            [-0.242, 0.536, -0.808],
            [0.26, -0.71, -0.87],
          ],
          [
            [-0.21, 0.911, -0.348],
            [-0.16, -0.23, -0.94],
          ],
        ];
        // A loose C shape sits below the pole. The thumb passes around the
        // lower tangent before the distal pad closes toward the index.
        const restGrip = [
          [
            [0.765, 0.322, -0.551],
            [0.611, -0.52, 0.379],
          ],
          [
            [0.609, 0.266, -0.75],
            [0.787, -0.533, -0.086],
          ],
          [
            [0.393, 0.39, -0.842],
            [0.801, -0.41, -0.282],
          ],
        ];
        const wrapGrip = [
          [
            [0.481, 0.245, -0.842],
            [0.485, -0.683, -0.15],
          ],
          [
            [0.14, 0.35, -0.922],
            [0.586, -0.637, -0.55],
          ],
          [
            [-0.11, 0.675, -0.731],
            [0.344, -0.367, -0.814],
          ],
        ];
        const move = (node, i, dir, nml) => {
          const steerVec = (q, j) =>
            q.map((x, k) => {
              if (hold !== 'staff') return lerp(x, pinch[i][j][k], opposition);
              const a = restGrip[i][j][k],
                b = wrapGrip[i][j][k],
                c = lock[i][j][k];
              return lerp(lerp(a, b, amount), lerp(b, c, amount), amount);
            });
          steer(node, steerVec(dir, 0), steerVec(nml, 1));
        };
        const mix = (a, b, c) => a.map((n, j) => (v < 0.5 ? lerp(n, b[j], 2 * v) : lerp(b[j], c[j], v * 2 - 1)));
        move(
          a,
          0,
          mix([0.735, 0.651, -0.213], [0.38, 0.7, -0.61], [0.226, 0.588, -0.783]),
          mix([0.23, -0.08, 0.93], [0.85, -0.25, 0.38], [0.91, -0.2, -0.32])
        );
        move(
          b,
          1,
          mix([0.554, 0.804, -0.215], [-0.23, 0.62, -0.74], [-0.601, 0.316, -0.743]),
          mix([0.023, -0.026, 0.999], [0.91, -0.31, -0.21], [0.61, -0.24, -0.77])
        );
        move(
          d,
          2,
          mix([0.401, 0.909, -0.1], [-0.66, 0.53, -0.532], [-0.972, 0.183, -0.113]),
          mix([0.023, -0.026, 0.999], [0.78, -0.21, -0.51], [0.21, -0.24, -0.96])
        );
      } else {
        let turnStaff = [];
        if (amount > 0) {
          // Wrap each phalanx tangent to the oblique shaft, allowing room for its pad.
          const [z, base, ...lengths] = data[i],
            R = lengths[3];
          let u = 0,
            h = base,
            prev = 0;
          for (let j = 0; j < 3; j++) {
            let dx = 38 - u,
              dy = 66 + z * Math.tan(15 * D) - h;
            let radius = 24 + R * (0.965 - 0.093 * j);
            let turn = Math.atan2(dx, dy) - Math.asin(clamp(radius / Math.hypot(dx, dy), 0.001, 0.998));
            if (turn < -0.05) turn += Math.PI * 2;
            turn = clamp(turn, prev + 0.04, prev + [1.15, 1.79, 1.28][j]);
            turnStaff[j] = turn - prev;
            u += lengths[j] * sin(turn);
            h += lengths[j] * cos(turn);
            prev = turn;
          }
        }
        let spread = (i - 2.43) * 0.092 * (1 - v);
        const p = i === 1 ? opposition : 0;
        const bend = (v, j) => -s * lerp(lerp(v, [0.468, 1.016, 0.867][j], p), turnStaff[j] ?? 0, amount);
        a.rotation.set(
          lerp(spread, -0.053, p) * (1 - amount),
          0.045 * s * (i - 2) * v * (1 - amount),
          bend(0.015 + v * (hold ? 0.85 : 1.33), 0)
        );
        b.rotation.z = bend(0.015 + v * (hold ? 1.035 : 1.68), 1);
        d.rotation.z = bend(0.012 + v * (hold ? 0.93 : 1.04), 2);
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
      let lift =
        (morph[rr] * (0.46 * t + 0.54 * g) +
          morph[rr + 1] * muscle +
          morph[rr + 2] * g +
          radial[n] * max(opposition, muscle, amount)) *
        relief;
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
    for (let repeat = 0; repeat < 4; repeat++) {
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
    // Tuck the hand mesh into the cuff before the wrist rotates.
    for (let i = 0; i < arr.length; i += 3) {
      let y = arr[i + 1];
      if (y < 0) continue;
      const t = 1 - 0.33 * smooth(y, 0, 0.031);
      arr[i] *= t;
      arr[i + 2] *= t;
      arr[i + 1] = 0.019 * Math.tanh(y / 0.019);
    }
    if (hold === 'staff') {
      const sn = sin(15 * D),
        cs = cos(15 * D);
      for (let i = 0; i < arr.length; i += 3) {
        const x = arr[i] + s * 0.038,
          v = (arr[i + 1] + 0.066) * cs + arr[i + 2] * sn;
        const d = Math.hypot(x, v);
        const z = band - (arr[i + 1] + 0.066) * sn + arr[i + 2] * cs;
        const collar = band < -0.208 && z < -0.266 ? smooth(-z, 0.266, 0.277) : 0;
        const shift = max(0, 0.02438 + 0.00576 * collar - d) / max(d, 0.00001);
        arr[i] += x * shift;
        arr[i + 1] += v * cs * shift;
        arr[i + 2] += v * sn * shift;
      }
    }
    points.needsUpdate = true;
    geom.computeVertexNormals();
  };
  l.curl(0);
}
