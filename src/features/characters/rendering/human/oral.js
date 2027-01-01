import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, surface, smooth, lerp, clamp, PI, TAU, sin, cos, abs, max, min } from './sculpt.js';
import {
  unit,
  piece,
  skinMaterial,
  colors,
  skinmap,
  gauss as G,
  makeGrid,
  bindMorphs,
  warp,
  ellipse,
} from './face-surface.js';
const wing = 29,
  low = 30,
  mid = 60,
  high = 83;
export const mouthCut = (i, j) => i >= -wing && i < wing && j >= low && j < high;
function enamel(parent, top) {
  const sign = top ? 1 : -1;
  const shade = new T.MeshPhysicalMaterial({
    roughness: 0.35,
    clearcoat: 0.13,
    color: 0xe2d5bf,
    side: T.DoubleSide,
    vertexColors: true,
  });
  const gumMat = skinMaterial(0x663437, 0.53, true),
    crowns = [];
  for (let s of [-1, 1]) {
    let arc = 0;
    const widths = top
      ? [0.0081, 0.00645, 0.00687, 0.00696, 0.00742, 0.0092, 0.0096]
      : [0.0055, 0.0058, 0.00645, 0.0062, 0.00671, 0.0084, 0.00887];
    const rx = top ? 0.029 : 0.026,
      rz = top ? 0.046 : 0.042;
    for (const [idx, w] of widths.entries()) {
      const a = arc + w / (2 * Math.hypot(rx * cos(arc), rz * sin(arc)));
      arc += w / Math.hypot(rx * cos(a), rz * sin(a));
      const size = idx < 3 ? 0.0108 - idx * 0.00043 : 0.00853;
      const shape = surface(
        32,
        20,
        (u, t) => {
          const f = u * TAU,
            round = (x, n) => Math.sign(x) * Math.pow(Math.abs(x), n);
          const spread =
            (0.84 + 0.145 * sin(PI * t) + 0.052 * t) * (0.22 + 0.78 * Math.pow(max(0, sin(PI * t)), 0.092));
          const x = round(sin(f), 0.55) * w * 0.535 * spread;
          const z = round(cos(f), 0.67) * (idx < 3 ? 0.00263 : 0.0037) * spread;
          let y = sign * size * t + 0.00018 * Math.cos(idx * 3);
          if (idx === 2) y -= sign * 0.00104 * G(x, w * 0.267) * (1 - t);
          y += sign * (0.00048 * G(x, w * 0.9) * G(t - 0.89, 0.11));
          return [x, y, z + sign * 0.00043 * sin(PI * t)];
        },
        !top
      );
      colors(shape, i => {
        const t = shape.attributes.uv.getY(i),
          k = (0.91 + 0.07 * sin(t * PI)) * (1 - 0.42 * smooth(t, 0.42, 1)) * (1 - 0.105 * idx);
        return [k, k * 0.965, k * 0.93];
      });
      const crown = new T.Object3D();
      crown.position.set(
        s * rx * sin(a),
        (idx === 1 ? 0.00066 : 0) * sign,
        (top ? 0.0875 : 0.0857) - rz * (1 - cos(a))
      );
      crown.rotation.y = s * Math.atan2(rz * sin(a), rx * cos(a));
      crown.rotation.x = top ? -0.108 : 0.114;
      crown.updateMatrix();
      crowns.push(shape.applyMatrix4(crown.matrix));
    }
  }
  // The fourteen crowns move as one arch. Render each arch in one draw.
  piece(parent, mergeGeometries(crowns), shade, top ? '上牙冠' : '下牙冠', false);
  for (const shape of crowns) shape.dispose();
  let gum = surface(74, 20, (u, t) => {
    let a = (u - 0.5) * 3.215,
      r = cos(t * TAU);
    return [
      (top ? 0.029 : 0.026) * sin(a) + sin(a) * r * 0.0032,
      sign * (0.0111 + 0.00513 * sin(t * TAU) - 0.00055 * cos(a * 22)),
      (top ? 0.0875 : 0.0857) - (top ? 0.046 : 0.042) * (1 - cos(a)) + 0.0031 * r * cos(a),
    ];
  });
  colors(gum, () => [0.9, 0.7, 0.68]);
  piece(parent, gum, gumMat, top ? '上牙龈' : '下牙龈', false);
}
function oralCavity(main, depth) {
  const cavity = unit(main, '口腔与舌体'),
    teeth = unit(main, '上下牙弓'),
    upper = unit(teeth, '上颌'),
    lower = unit(teeth, '下颌');
  const groupM = unit(cavity, '口腔后壁');
  const lining = skinMaterial(0x4e1b20, 0.71);
  const oral = surface(
    86,
    30,
    (u, t) => {
      const a = (u - 0.5) * PI * 2,
        scale = 1 - t ** 1.8;
      return [0.036 * sin(a) * scale, 0.025 * cos(a) * scale, 0.085 - 0.032 * t - 0.012 * sin(a) ** 2];
    },
    true
  );
  colors(oral, i => {
    let c = 0.034 + 0.32 * (1 - oral.attributes.uv.getY(i)) ** 4;
    return [c, 0.46 * c, 0.36 * c];
  });
  piece(groupM, oral, lining, '口腔内壁', false);
  const tongue = unit(cavity, '舌体');
  const top = surface(
    90,
    46,
    (u, t) => {
      const a = u * TAU;
      let x = 0.02 * cos(a) * t,
        z = 0.023 * sin(a) * t;
      let y =
        0.0049 +
        0.0039 * sin(min(PI / 2.0, (1 - t) * 2.65)) -
        0.00086 * G(x, 0.0036) +
        0.0013 * G(abs(x) - 0.009, 0.0057);
      return [x, y - 0.0049 * t ** 5 - 0.0025 * sin(a) * t, 0.057 + z];
    },
    true
  );
  colors(top, (i, x, y, z) => {
    let k = 0.76 + 0.072 * sin(x * 1100 + cos(z * 300)) + 0.075 * cos(1960 * z);
    return [k, k * 0.767, k * 0.72];
  });
  piece(tongue, top, skinMaterial(0xab5656, 0.51, true), '舌背', false);
  ellipse(tongue, skinMaterial(0x7d3435, 0.62), 0, 0, 0.057, 0.0196, 0.0053, 0.0228, '舌缘').castShadow = false;
  enamel(upper, true);
  enamel(lower, false);
  return {
    cavity,
    teeth,
    update(open, smile, round, talk) {
      let origin = 0.04453;
      groupM.position.y = origin - open * 0.0046;
      groupM.position.z = depth;
      upper.position.set(0, origin - 0.00036, depth);
      lower.position.set(0, origin - 0.00056, depth);
      // Lower jaw rotates about a transverse axis close to the ear, carrying the lower teeth and tongue.
      let theta = 0.115 * open;
      lower.rotation.x = theta;
      lower.position.y -= 0.0011 * open;
      lower.position.z -= 0.0031 * open;
      tongue.position.set(0, origin - 0.0146 - 0.007 * open + 0.0032 * talk, depth + 0.0027 * talk);
      tongue.rotation.x = 0.046 * open - 0.081 * talk;
    },
  };
}
export function mouth(p, sample) {
  const main = unit(p, '唇颌');
  const lips = unit(main, '上唇与下唇');
  const depth = sample.at(0, 60)[2] - 0.0999;
  const { cavity, teeth, update } = oralCavity(main, depth);
  const patches = [];
  for (const sign of [1, -1]) {
    const top = sign === 1,
      H = top ? high - mid : mid - low,
      nx = wing * 6,
      ny = H * 2;
    const grid = makeGrid(
      nx,
      ny,
      (u, t, i, j) => {
        let col = wing * (2 * u - 1);
        let x0 = abs(col),
          fraction = x0 / 19.96;
        let a = clamp(fraction, 0, 1),
          blend = 1 - smooth(x0, 18, 26.5);
        let target = 60.32 + (0.84 * Math.sin(a * PI * 1.21) + 0.41 * a - 0.91 * G(a, 0.15)) * blend;
        const j0 = lerp(target, top ? high : low, t);
        const pt = (j === ny || i === 0 || i === nx ? sample.uv : sample.at)(col, j0);
        let [x, y, z, tx, ty] = pt;
        let f = 1 - smooth(t, 0.02, 0.84),
          mouthLine = Math.pow(max(0, 1 - a * a), 0.94);
        let gap = mouthLine * f;
        let lipHeight = top ? 0.18 + 0.097 * G(a - 0.3, 0.245) : 0.24;
        const lipMass = G(t - lipHeight * 0.43, lipHeight * 0.57) * blend;
        const seam = mouthLine * G(t, 0.057);
        const border = blend * G(t - lipHeight * 1.25, 0.119);
        y += sign * 0.00041 * lipMass * smooth(t, 0, 0.096);
        z += (0.00037 * lipMass + 0.00024 * border) * smooth(t, 0, 0.082) - 0.00017 * seam;
        // Stretch texture around the oral slit, never across it.
        ty += sign * mouthLine * G(t, 0.17) * 0.00165;
        const shade = 1 - 0.415 * seam - 0.043 * border;
        let corner = G(a - 0.9, 0.28) * f * blend;
        let pout = mouthLine * f;
        return [
          x,
          y,
          z,
          tx,
          ty,
          shade,
          shade * (1 - 0.04 * lipMass),
          shade * (1 - 0.017 * lipMass),
          [gap, corner, pout, lipMass],
        ];
      },
      null,
      !top
    );
    const mat = skinmap(0.52);
    mat.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor+=.10-.27*smoothstep(.015,.12,diffuseColor.r-diffuseColor.g)*smoothstep(.003,.07,diffuseColor.b-diffuseColor.g*.74);'
      );
    };
    const lip = piece(lips, grid.geo, mat, top ? '上唇 · 唇峰' : '下唇 · 唇珠');
    const inner = surface(nx, 12, () => [0, 0, 0], top);
    colors(inner, i => {
      let t = inner.attributes.uv.getY(i),
        v = 0.077 + 0.67 * (1 - t) ** 1.78;
      return [v, 0.89 * v, 0.86 * v];
    });
    const surfaceInside = piece(lips, inner, skinMaterial(0x813738, 0.39, true), top ? '上唇湿缘' : '下唇湿缘', false);
    function deform(open, smile, round) {
      warp(grid, (pos, i, [gap, corner, pout, lipMass], x, y, z) => {
        const down = top ? 0.0032 : -0.01012;
        const widen = Math.sign(x) * smile * corner * 0.0042;
        const purse = round * (pout * 0.6 + corner);
        const jaw = smooth(-y, -0.0459, -0.011) * smooth(z, 0.012, 0.084);
        const nod = open * 0.122 * jaw;
        const xx = x + widen - Math.tanh(x / 0.0123) * round * (pout * 0.73 + corner * 0.73) * 0.0086;
        const width = 1 - round * 0.93 * smooth(abs(x), 0.0026, 0.021);
        const yy =
          y +
          gap * width * (open * down + sign * round * 0.00304) +
          smile * (0.005 * corner + (top ? 0.00133 : -0.00028) * pout) -
          nod * z * (1 - gap);
        const zz =
          z +
          0.0072 * purse -
          0.0021 * smile * corner -
          0.0015 * open * gap +
          nod * (y - 0.079) * (1 - gap) -
          0.0005 * smile * lipMass * smooth(gap, 0, 0.004);
        pos.setXYZ(i, xx, yy, zz);
      });
      let pos = grid.positions,
        attr = inner.attributes.position;
      for (let i = 0; i <= nx; i++) {
        const x = pos.getX(i),
          y = pos.getY(i),
          z = pos.getZ(i);
        for (let j = 0; j <= 12; j++) {
          let q = j / 12,
            inside = 0.00051 * sin(q * PI);
          const w = 1 - smooth(abs(x), 0.026, 0.038),
            roll = sign * (0.00345 * q ** 1.82 - 0.00008 * sin(q * PI));
          attr.setXYZ(
            j * (nx + 1) + i,
            x * (1 - 0.115 * q),
            y + roll * w + sign * inside,
            z - 0.0102 * q - 0.006 * q * (1 - w)
          );
        }
      }
      attr.needsUpdate = true;
      inner.computeVertexNormals();
    }
    deform(0, 0, 0);
    // Opening and pursing jointly change the gap. The fourth influence is
    // the residual for their product, so the oral slit never fills with skin.
    patches.push(
      ...bindMorphs(
        [lip, surfaceInside],
        [
          [[1, 0, 0]],
          [[0, 1, 0]],
          [[0, 0, 1]],
          [
            [1, 0, 1],
            [0, 2],
          ],
        ],
        deform
      )
    );
  }
  function pose(open = 0, smile = 0, round = 0, talk = 0) {
    for (const weights of patches) {
      weights[0] = open;
      weights[1] = smile;
      weights[2] = round;
      weights[3] = open * round;
    }
    update(open, smile, round, talk);
    // Avoid submitting the hidden cavity and teeth for closed mouths.
    cavity.visible = teeth.visible = open > 0.008 || smile > 0.03 || round > 0.02;
  }
  p.parts.mouth = {
    root: main,
    groups: [lips, teeth, cavity],
    center: V(0, 0.042, 0.08 + depth),
    layout: [
      [-0.104, 0, 0],
      [0.01, 0, 0],
      [0.102, 0, 0],
    ],
    turn: [0.15, -0.27, -0.48],
    size: 0.102,
    span: 0.345,
    names: ['上唇 · 下唇', '上颌 · 下颌', '口腔 · 舌体'],
  };
  pose();
  return pose;
}
