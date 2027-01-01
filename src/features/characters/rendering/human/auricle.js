import * as T from 'three';
import { V, lerp, clamp, smooth, sin, cos, PI } from './sculpt.js';
import { humanAssets } from './resources.js';
const gauss = (x, y = 0) => Math.exp(-x * x - y * y);
let speckle;
function noiseTexture() {
  if (speckle) return speckle;
  const w = 256,
    a = new Uint8Array(w * w * 4);
  let state = 0x99236;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
  for (let j = 0; j < w; j++)
    for (let i = 0; i < w; i++) {
      let pit = rand() < 0.076;
      const n = rand() + 0.72 * rand() + 0.34 * rand() - 1.03 - 0.24 * pit;
      a.set(
        [clamp(128 + n * 93 - 55 * pit, 0, 255), 123 + 68 * (rand() - 0.5) + n * 40, 125 + n * 59, 255],
        (i + j * w) * 4
      );
    }
  speckle = new T.DataTexture(a, w, w);
  speckle.wrapS = speckle.wrapT = T.RepeatWrapping;
  speckle.minFilter = T.LinearMipmapLinearFilter;
  speckle.magFilter = T.LinearFilter;
  speckle.generateMipmaps = true;
  speckle.needsUpdate = true;
  return speckle;
}
function pinnaSkin() {
  const tex = humanAssets.face;
  const m = new T.MeshStandardMaterial({
    color: 0xfffcfa,
    map: tex,
    transparent: true,
    side: T.FrontSide,
    roughness: 0.605,
    vertexColors: true,
  });
  const show = { value: 0 },
    light = { value: V(4, 4, 5).normalize() };
  m.userData.show = show;
  m.userData.light = light;
  m.onBeforeCompile = sh => {
    sh.uniforms.earDetail = { value: noiseTexture() };
    sh.uniforms.earKey = light;
    sh.uniforms.earTag = show;
    sh.vertexShader =
      'attribute vec4 anatomy;attribute float attachment; varying float skinJoin;varying vec4 vArea; varying vec3 vEar; varying vec3 earWorldN;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nskinJoin=attachment;vEar=position;vArea=anatomy;earWorldN=normalize(mat3(modelMatrix)*normal);'
      );
    sh.fragmentShader =
      'varying float skinJoin;uniform sampler2D earDetail;uniform float earTag;uniform vec3 earKey;varying vec4 vArea;varying vec3 vEar;varying vec3 earWorldN;\n' +
      sh.fragmentShader
        .replace(
          '#include <map_fragment>',
          [
            'diffuseColor.rgb*=textureLod(map,vMapUv,2.62).rgb;',
            'vec2 rootUV=vec2(vEar.x+.42*vEar.z, vEar.y+.19*vEar.z);',
            'vec2 microUV=15.8*rootUV;',
            'vec3 pore=texture2D(earDetail,microUV).rgb-vec3(.5);',
            'vec3 gloss=texture2D(earDetail,microUV*.34).rgb-vec3(.5);',
            'float blood=texture2D(earDetail,microUV*.0627+vec2(.39,.19)).x-.5;',
            'diffuseColor.a*=skinJoin;',
            'float layer=earTag<.5?0.:earTag<1.5?vArea.r:earTag<2.5?vArea.g:earTag<3.5?vArea.b:vArea.a;',
            'float flush=clamp(vArea.b*.35+vArea.r*.86+vArea.a*.41+.28,0.,1.);',
            'float capHeight=.83*pore.r+.31*gloss.r;',
            'diffuseColor.rgb*=vec3(1.+.32*pore.y+.31*gloss.g)+vec3(.165,-.105,-.096)*blood*flush;',
            'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.65,.53),layer*.71);',
          ].join('\n')
        )
        .replace(
          '#include <normal_fragment_maps>',
          [
            '#include <normal_fragment_maps>',
            'vec3 ds=dFdx(-vViewPosition),dt=dFdy(-vViewPosition);',
            'vec3 tx=cross(dt,normal),ty=cross(normal,ds);',
            'float d=dot(ds,tx);',
            'vec3 gradient=(dFdx(capHeight)*tx+dFdy(capHeight)*ty)*sign(d)/max(1e-12,abs(d));',
            'normal=normalize(normal-gradient*.000053);',
          ].join('\n')
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor+=.11*gloss.b+.09*pore.g;'
        )
        .replace(
          '#include <opaque_fragment>',
          [
            'float wrap=pow(max(dot(-normalize(earWorldN),earKey),0.),1.8);',
            'outgoingLight+=vec3(.097,.014,.006)*flush*wrap;',
            '#include <opaque_fragment>',
          ].join('\n')
        );
  };
  m.customProgramCacheKey = () => 'pinna-mh08';
  return m;
}
function interpolateHead(p) {
  // Recover the contact line at the temple from the character's own head surface.
  const xs = new Float32Array(81 * 55),
    u = new Float32Array(xs.length),
    v = new Float32Array(xs.length);
  for (let j = 0; j < 81; j++) {
    let h = 0.096 + (j - 40) * 0.001;
    let s = 1228 - h / 0.000166;
    for (let k = 0; k < 3; k++) s += (p.headPoint(PI / 2, s).y - h) / 0.000166;
    for (let i = 0; i < 55; i++) {
      let z = (i - 27) * 0.001,
        lo = 1.01,
        hi = 2.19;
      for (let k = 0; k < 11; k++) {
        let a = (lo + hi) * 0.5;
        if (p.headPoint(a, s).z > z) lo = a;
        else hi = a;
      }
      let alpha = (lo + hi) * 0.5;
      const idx = j * 55 + i;
      xs[idx] = p.headPoint(alpha, s).x;
      u[idx] = alpha / (2 * PI);
      v[idx] = (1242 - s) / 1427;
    }
  }
  return (y, z) => {
    const x = clamp(z * 1000 + 27, 0, 53.99),
      h = clamp((y - 0.096) * 1000 + 40, 0, 79.99);
    const a = Math.floor(x),
      b = Math.floor(h),
      ax = x - a,
      ay = h - b,
      l = b * 55 + a;
    const sample = t => lerp(lerp(t[l], t[l + 1], ax), lerp(t[l + 55], t[l + 56], ax), ay);
    return [sample(xs), sample(u), sample(v)];
  };
}
// The compact surface and the full surface are fitted in the same rest pose.
// Their geometry is immutable and can be shared by actors of the same shape.
const templates = new Map();
function fitted(s, id, point, contact, detail) {
  const { count: n, shape, indices, loop } = detail;
  const scaleY = [1.19, 1.2, 1.124, 1.201, 1.07, 1.22, 1.18, 1.23, 1.24][id] || 1.18;
  const scaleZ = [1.08, 1.11, 1.06, 1.082, 1.22, 1.14, 1.05, 1.06, 1.13][id] || 1.1;
  const cy = 0.0958 + 0.00031 * s,
    cz = -0.003 - 0.00075 * (id % 3) + 0.00028 * s;
  const cx = contact(cy, cz)[0];

  const pts = new Float32Array(n * 3),
    uv = new Float32Array(n * 2),
    tone = new Float32Array(n * 3),
    join = new Float32Array(n),
    channels = new Float32Array(n * 4);
  const rimScale = id === 4 ? 1.17 : id === 3 ? 0.94 : id === 5 ? 0.92 : 0.93;
  const G = gauss;
  for (let i = 0; i < n; i++) {
    const start = i * 9,
      x = shape.getInt16(start, true) / 960,
      y = shape.getInt16(start + 2, true) / 960,
      z = shape.getInt16(start + 4, true) / 960;
    const seam = shape.getUint8(start + 6) / 255,
      edge = shape.getUint8(start + 7) / 255,
      ao = shape.getUint8(start + 8) / 255;
    // The helix and its return, both crura, the concha and lobule remain on
    // the same indexed surface. The 24-vertex base loop sinks into the temple.
    const tip = smooth(y, 12, 25),
      low = 1 - smooth(y, -24, -12);
    const posterior = smooth(-z, -2, 14);
    const axial = 0.02 * s + 0.048 * ((id % 3) - 1);
    const hh = (y * scaleY + 0.17 * x * low + 0.15 * s * tip + 0.22 * z * 0.1) * 0.001;
    const back = -z * scaleZ + (y * axial + low * 0.31) * 0.86;
    const yy = cy + hh,
      zz = cz - back * 0.001;
    let [rx, tx, ty] = contact(yy, zz);
    const base = 1.02 + 0.086 * y - 0.018 * z - 0.85 * posterior * (1 - tip);
    const membrane = G((y + 3.8) / 9, (z - 4.2) / 7.45);
    const root = (1 - 0.91 * seam) * (1 - 0.33 * edge);
    const lateral = 0.82 + 0.19 * smooth(y, -10, 18);
    const frontTail = smooth(z, 9.4, 17.4) * (1 - smooth(y, 11, 24));
    const hfix = (id === 3 ? 0.77 : 0.81) * smooth(z, 10.3, 16) * G((y + 1) / 17);
    const delta =
      (x - base) * rimScale * lateral + 0.89 + 3.17 * membrane + 0.17 * tip + 1.39 * low - 1.26 * frontTail - hfix;
    const surface = lerp(delta, -0.82, smooth(seam, 0.04, 0.942));
    join[i] = 1 - frontTail * 0.984;
    const xLocal = back,
      zLocal = (rx - cx) * 1000 + surface;
    pts.set([xLocal * 0.001, hh, zLocal * 0.001], 3 * i);
    const vsk = point(0.5 + tx * s, ty);
    const wrap = clamp(root * (1 - smooth(seam, 0.05, 0.94)) * (1 - 0.79 * frontTail), 0, 1);
    uv.set([vsk[3] + s * 0.00048 * (z + x * 0.73) * wrap, vsk[4] + wrap * 0.00016 * x], 2 * i);
    const bore = G((x + 1.245) / 3.4, (z - 5.28) / 2.65) * G((y + 4.2) / 4.5);
    let oc = clamp(ao * 1.005 + bore * 0.248, 0, 0.889);
    const dark = Math.pow(1 - oc, 1.1);
    const warm = 0.027 + 0.08 * G(y / 18, z / 11) + 0.095 * low + 0.062 * tip + 0.13 * ao;
    let peach = 1.038 + 0.048 * sin(y * 0.63 + z * 0.39) * cos(x * 0.42 + y * 0.19) * 0.4;
    tone.set(
      [
        lerp(1, peach * dark * (1 + warm * 0.69), wrap),
        lerp(1, peach * dark * (1 - warm * 0.67), wrap),
        lerp(1, peach * dark * (1 - warm * 0.48), wrap),
      ],
      3 * i
    );
    const lob = (1 - smooth(y, -20, -12)) * (1 - smooth(z, 7.1, 16)) * wrap;
    const bowl = G((y + 2.68) / 10.2, (z - 1.4) / 8.65) * (1 - smooth(x, 5, 10)) * wrap;
    const rim = clamp(
      (smooth(x, 10.2, 15.36) * (0.96 - 0.54 * low) + smooth(y, 16, 23) + 0.51 * G((y - 12) / 6, (z - 10) / 3)) * wrap,
      0,
      1
    );
    const inner = clamp((1 - rim - bowl - lob) * smooth(x, 1.25, 6.2) * wrap, 0, 1);
    channels.set([rim, inner, bowl, lob], 4 * i);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pts, 3));
  g.setAttribute('color', new T.BufferAttribute(tone, 3));
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  g.setAttribute('attachment', new T.BufferAttribute(join, 1));
  g.setAttribute('anatomy', new T.BufferAttribute(channels, 4));
  g.setIndex(new T.BufferAttribute(indices, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return { geometry: g, position: V(s * cx, cy, cz), loop };
}
// Close the medial cut with a soft return. This part sits beneath the contact
// surface when attached to the head, and is visible only when viewed separately.
function returnSurface(patch, loop) {
  const attr = patch.attributes;
  const n = loop.length,
    N = 13,
    points = [],
    colors = [],
    uvs = [],
    masks = [],
    idx = [];
  const left = attr.position;
  for (let j = 0; j <= N; j++) {
    const t = j / N;
    for (let i = 0; i < n; i++) {
      const k = loop[i],
        a = left.getX(k),
        b = left.getY(k),
        c = left.getZ(k);
      const x = lerp(a, -0.001, t),
        y = lerp(b, 0.00035, t);
      const z = lerp(c, -0.0051, t * (2 - t)) - 0.00062 * sin(t * PI * 2);
      points.push(x, y, z);
      const scale = 1 - 0.19 * t;
      colors.push(scale, scale * (1 - 0.15 * t), scale * (1 - 0.12 * t));
      uvs.push(lerp(attr.uv.getX(k), attr.uv.getX(loop[0]), t), lerp(attr.uv.getY(k), attr.uv.getY(loop[0]), t));
      masks.push(0, 0, 0, 0);
      const A = i + n * j,
        B = ((i + 1) % n) + n * j;
      if (j < N) idx.push(B, A, A + n, B, A + n, B + n);
    }
  }
  let g = new T.BufferGeometry();
  for (const [name, array, size] of [
    ['position', points, 3],
    ['color', colors, 3],
    ['uv', uvs, 2],
    ['anatomy', masks, 4],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(array, size));
  g.setAttribute('attachment', new T.BufferAttribute(new Float32Array(points.length / 3).fill(1), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function auricles(p, id, point, field) {
  const material = pinnaSkin();
  const ears = (p.outerEars = []);
  let contact;
  for (const s of [-1, 1]) {
    const key = id * 2 + (s > 0 ? 1 : 0);
    const assemble = level => {
      let template = templates.get(key + level);
      if (!template) {
        contact ??= interpolateHead(p);
        template = fitted(s, id, point, contact, humanAssets.ears[level]);
        templates.set(key + level, template);
      }
      return template;
    };
    const fieldEar = assemble('field');
    const ear = new T.Group();
    p.add(ear);
    ear.name = (s > 0 ? '左' : '右') + '耳 · 连续耳廓';
    ear.position.copy(fieldEar.position);
    ear.rotation.y = (s * PI) / 2;
    ear.scale.x = s;
    const shell = new T.Mesh(fieldEar.geometry, material);
    shell.name = '耳轮、对耳轮、耳甲腔、耳屏与耳垂';
    shell.castShadow = true;
    shell.receiveShadow = true;
    ear.add(shell);
    ears.push(ear);
    if (field) continue;
    const closeEar = assemble('close');
    shell.geometry = closeEar.geometry;
    // The medial return sits below the skin. Add it only when separating the
    // ear in the studio; normal gameplay never draws the buried cap.
    if (s > 0) {
      p.parts.ear = {
        root: ear,
        groups: [shell],
        center: V(0.001, 0, 0.0078),
        size: 0.094,
        material,
        back() {
          closeEar.back ??= returnSurface(closeEar.geometry, closeEar.loop);
          const back = new T.Mesh(closeEar.back, material);
          back.name = '耳根内侧';
          back.receiveShadow = true;
          return back;
        },
      };
    }
    ear.setDetail = near => {
      shell.geometry = near ? closeEar.geometry : fieldEar.geometry;
    };
  }
  p.earLight = sun => {
    if (sun) material.userData.light.value.copy(sun).normalize();
  };
}
