// 动物表皮和绒毛在骨骼绑定姿态下生成。
// +X 为前方，Y 为上方。每只动物一套骨骼，一次绘制。
import * as T from 'three';
import { air } from '../../../world/weather/application/weather.js';
import { pond } from '../domain/wildlife-range.js';
import { pondLevel } from './wildlife-pond.js';
import {lion,lionMotion} from './lion.js';
import {leopard,tiger,croc,predatorMotion} from './wildlife-predators.js';
import {giraffe,zebra,gazelle,plainsMotion} from './wildlife-plains.js';
import {elephant,rhino,giantMotion} from './wildlife-giants.js';
import {deer, ibex, hoofMotion} from './wildlife-hoof.js';
import {fox, badger, burrowMotion} from './wildlife-burrows.js';
import {ringneck, quail, grassbirdMotion} from './wildlife-grassbirds.js';
import {monkey, gorilla, primateMotion} from './wildlife-primates.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';

const { sin, cos, PI, abs, sqrt, pow, min, max } = Math;
const { smoothstep, clamp } = T.MathUtils;
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const tau = 2 * PI,
  sides = [-1, 1];
const C = (h, n = 1) => new T.Color(h).multiplyScalar(n);
function seeded(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Keep the original undercoat in R. The two formerly identical channels
// carry a crossed wrinkle field and irregular scale relief. One mip chain
// and sampler serve the entire animal population.
function undercoat() {
  const n = 256,
    r = seeded(811034),
    buf = new Float32Array(n * n),
    pixels = new Uint8Array(n * n * 4);
  for (let i = 0; i < buf.length; i++) buf[i] = 0.8 + 0.09 * r();
  for (let i = 0; i < 11400; i++) {
    const x = r() * n,
      y = r() * n,
      slope = (r() - 0.5) * 0.44,
      len = 6 + r() * 22,
      shade = (r() - 0.54) * 0.52;
    for (let j = 0; j < len; j++) {
      const v = y + j * slope + sin(j * 0.18) * 0.44,
        sy = Math.floor(v),
        f = v - sy;
      for (const k of [0, 1]) {
        const at = ((sy + k + n) % n) * n + (Math.floor(x + j) % n);
        buf[at] += shade * sin((PI * j) / len) * (k ? f : 1 - f);
      }
    }
  }
  const cells = 9, sites = new Float32Array(2 * cells * cells);
  for (let i = 0; i < sites.length; i++) sites[i] = 0.21 + r() * 0.58;
  function pebble(x, y) {
    let a = 10, b = 10;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    for (let i = x0 - 1; i <= x0 + 1; i++) for (let j = y0 - 1; j <= y0 + 1; j++) {
      const p = 2 * (((i + cells) % cells) + cells * ((j + cells) % cells));
      const u = x - i - sites[p], v = y - j - sites[p + 1];
      const d = u * u + v * v;
      if (d < a) { b = a; a = d; }
      else if (d < b) b = d;
    }
    // Rounded tops with a dark, narrow joint instead of a binary cell edge.
    return 0.14 + 0.45 * smoothstep(sqrt(b) - sqrt(a), 0.017, 0.187) + 0.235 * (1 - smoothstep(a, 0, 0.45));
  }
  const mean = new T.Vector3();
  for (let i = 0; i < buf.length; i++) {
    const k = 4 * i, x = tau * (i % n) / n, y = tau * Math.floor(i / n) / n;
    const u = x + 0.063 * sin(2 * y + 0.75 * cos(4 * x)) + 0.021 * cos(8 * y + 3 * x);
    const v = y + 0.071 * cos(3 * x + sin(y)) + 0.016 * sin(7 * x + 4 * y);
    const fold = (0.5 + 0.5 * sin(8 * u + 0.51 * sin(y * 3))) ** 11;
    const cross = (0.5 + 0.5 * cos(13 * v - 2 * u + sin(x * 7))) ** 9;
    const wrinkle = 0.671 - fold * (0.39 + 0.09 * cos(y * 2)) - 0.18 * cross;
    pixels[k] = clamp(buf[i] * 255, 74, 255);
    pixels[k + 1] = 255 * (wrinkle + 0.049 * (r() - 0.5));
    pixels[k + 2] = 255 * (pebble(u * cells / tau, v * cells / tau) + 0.069 * (r() - 0.5));
    pixels[k + 3] = 255;
    mean.x += pixels[k]; mean.y += pixels[k + 1]; mean.z += pixels[k + 2];
  }
  const texture = new T.DataTexture(pixels, n, n);
  texture.userData.mean = mean.multiplyScalar(1 / (255 * n * n));
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// Per loft, store material kind, tile size (m), physical roughness and
// peak-to-valley displacement (m). The final two values affect light only.
const pelt = {
  elephant: [2, 0.829, 0.795, 0.0076],
  rhino: [2, 0.541, 0.738, 0.0049],
  croc: [3, 0.42, 0.484, 0.0037],
  zebra: [1, 0.146, 0.606, 0.00039],
  giraffe: [1, 0.179, 0.667, 0.00054],
  gazelle: [1, 0.137, 0.617, 0.00039],
  lion: [1, 0.235, 0.699, 0.00071],
  leopard: [1, 0.171, 0.627, 0.00051],
  tiger: [1, 0.171, 0.627, 0.00051],
  pig: [1, 0.243, 0.763, 0.00091],
  badger: [1, 0.17, 0.719, 0.00058],
  fox: [1, 0.183, 0.716, 0.00061],
  ringneck: [1, 0.122, 0.568, 0.00031],
  quail: [1, 0.109, 0.659, 0.0003],
};
const shortFur = [1, 0.157, 0.704, 0.0005], iris = [0, 0.053, 0.225, 0];
const muzzle = [0, 0.085, 0.379, 0], horn = [0, 0.195, 0.527, 0];
const guardHair = [0, 0.14, 0.763, 0], mane = [1, 0.321, 0.745, 0.0011];
function finishFor(id, rows, bind, hair) {
  const first = rows[0], last = rows.at(-1);
  const bone = bind.name || '';
  if (/^(eye|glance|gaze|pupil)/.test(bone)) return iris;
  if (/^(nostril|nose)/.test(bone)) return muzzle;
  if (id === 'elephant' && bone === 'head' && last[0] > 3.2) return horn;
  if (id === 'rhino' && bone === 'head' && first[0] > 2.1 && last[1] > 1.61) return horn;
  if (id === 'lion' && typeof hair === 'number' && abs(hair) > 0.054) return mane;
  // The original village residents bind the smaller eye and muzzle parts
  // to the skull itself. Avoid painting long coat fibres across those parts.
  if (bone === 'head' && !hair) {
    const size = id === 'pig' || id === 'lion' || id === 'leopard' ? 0.046 : 0.018;
    if (rows.every(row => max(row[3], row[4]) < size)) return muzzle;
  }
  return pelt[id] || shortFur;
}

// Stripes, rosettes and spots are part of the vertex dye, not the texture.
// Bake one low-pass copy per shared patterned mesh. Filter across the seam
// but never between different lofts (for example an eye and its socket).
const patterned = new Set(['zebra', 'leopard', 'giraffe', 'deer']);
function filterDye(id, src, dst, first, seg, count, length) {
  if (count < 24 || length < 0.24) return;
  const cycles = id === 'zebra' ? (count > 70 ? 12.4 : 7.3) :
    id === 'giraffe' ? (count < 32 ? 4.34 : 8) : 10;
  const period = Math.round(clamp(length / cycles, 0.035, 0.45) * (255 / 0.45));
  const rows = clamp(Math.round(count * 0.6 / cycles), 2, 5);
  const around = id === 'zebra' ? 1 : 2;
  const row = seg + 1;
  for (let i = 0; i <= count; i++) for (let j = 0; j <= seg; j++) {
    let red = 0, green = 0, blue = 0, sum = 0;
    for (let m = -rows; m <= rows; m++) {
      const base = first + clamp(i + m, 0, count) * row;
      const weight = 1 - 0.74 * (m / rows) ** 2;
      for (let k = -around; k <= around; k++) {
        const from = 3 * (base + (seg + j + k) % seg), w = weight * (1 - 0.36 * abs(k));
        red += src[from] * w; green += src[from + 1] * w; blue += src[from + 2] * w;
        sum += w;
      }
    }
    const to = 4 * (first + i * row + j);
    dst[to] = min(255, Math.round(red * 255 / sum));
    dst[to + 1] = min(255, Math.round(green * 255 / sum));
    dst[to + 2] = min(255, Math.round(blue * 255 / sum));
    dst[to + 3] = period;
  }
}

const hideVaryings = `
varying vec3 vCoatPosition;
varying vec3 vCoatAxis;
varying vec4 vCoatFinish;
varying vec4 vCoatPattern;
`;

// Project in bind space before skinning. The coordinates move with the
// vertices; the lighting basis below comes from the current deformed skin.
// A vertical section (a leg, for example) turns the grain along its length.
const hideVertex = `
  bool coatVertical = mod(coatFinish.x, 8.) >= 4.;
  vCoatPosition = coatVertical ? position.yxz : position;
  vec3 coatAxis = coatVertical ? normal.yxz : normal;
  vCoatAxis = coatAxis * coatAxis;
  vCoatFinish = coatFinish * vec4(1., 1./255., 1./255., .00003);
  vCoatFinish.x = mod(coatFinish.x, 4.);
  vCoatPattern = coatFinish.x >= 8. ? coatPattern : vec4(0.);
`;
// Only the water film uses the current world position. A swimming animal
// carries its scale relief through the surface without sliding the pattern.
const hideImmersion = `
  if (vCoatFinish.x > 2.5) {
    vec3 animalWorld = (modelMatrix * vec4(transformed, 1.)).xyz;
    vec2 radial = (animalWorld.xz - coatPond.xy) * coatPond.zw;
    float film = (1. - smoothstep(.025, .205, animalWorld.y - coatLevel))
               * (1. - smoothstep(.9025, 1.21, dot(radial, radial)));
    vCoatFinish.z = mix(vCoatFinish.z, .313, film);
  }
`;
const hideFragment = `
uniform vec3 coatMean;
uniform float coatWet;
vec3 coatSurface(vec3 p, vec3 dx, vec3 dy, vec3 w) {
  return textureGrad(map, p.yz, dx.yz, dy.yz).rgb * w.x
       + textureGrad(map, p.xz, dx.xz, dy.xz).rgb * w.y
       + textureGrad(map, p.xy, dx.xy, dy.xy).rgb * w.z - coatMean;
}
`;
const sampleCoat = `
  float coatScale = vCoatFinish.y;
  vec3 coatUV = vCoatPosition / coatScale;
  vec3 coatDx = dFdx(coatUV), coatDy = dFdy(coatUV);
  float coatPixel = sqrt(max(dot(coatDx, coatDx), dot(coatDy, coatDy)));
  vec3 coatWeight = vCoatAxis * vCoatAxis;
  coatWeight /= max(.00001, dot(coatWeight, vec3(1.)));
  float coatHide = step(1.5, vCoatFinish.x);
  float coatScales = step(2.5, vCoatFinish.x);
  float coatVisible = 1. - smoothstep(.004 + .005 * coatHide, .026 + .016 * coatHide, coatPixel);
  vec3 coatTexel = vec3(0.);
  float coatGrain = 0.;
  if (coatVisible > .001 && vCoatFinish.x > .5) {
    coatTexel = coatSurface(coatUV, coatDx, coatDy, coatWeight);
    if (coatHide > .5 && coatPixel < .012) {
      vec3 fine = coatSurface(3.73 * coatUV + vec3(.53,.17,.71), 3.73 * coatDx, 3.73 * coatDy, coatWeight);
      coatGrain = fine.b * (1. - smoothstep(.004, .012, coatPixel));
    }
  }
  float coatFolds = mix(.78 * coatTexel.g + .44 * coatTexel.b, .93 * coatTexel.b + .13 * coatTexel.g, coatScales);
  float coatHeight = mix(coatTexel.r, coatFolds + .164 * coatGrain, coatHide) * vCoatFinish.w;
  float coatTone = mix(coatTexel.r, .31 * coatFolds + .11 * coatGrain, coatHide);
  diffuseColor.rgb *= coatMean.r + coatVisible * coatTone;
  // Long locks carry their own strand-space UV. Suppress the sub-pixel
  // strands before they can shimmer in a distant scope or a moving camera.
  if (vCoatFinish.y > .92) {
    float x = vMapUv.x + .019 * sin(13. * vMapUv.y + vMapUv.x * .39);
    vec2 strand = vec2(.47 * vMapUv.y + .023 * x, x * .107);
    float width = fwidth(x);
    float fibre = (textureGrad(map, strand, dFdx(strand), dFdy(strand)).r - coatMean.r) * 1.39;
    fibre += .173 * sin(27. * x + sin(x * 6.)) * (1. - smoothstep(.03,.216,width))
           + .11 * sin(72. * x) * (1. - smoothstep(.008,.074,width));
    diffuseColor.rgb *= max(.29, 1. + fibre);
    coatHeight += fibre * .00027;
  }
  float coatMoisture = clamp(coatWet, 0., 1.);
`;
const filteredDye = `
  vec3 undyedCoat = diffuseColor.rgb;
  #include <color_fragment>
  #ifdef USE_COLOR
    float coatBand = .45 * vCoatPattern.a;
    float coatBlur = smoothstep(.119, .502, coatPixel * coatScale / max(.001, coatBand));
    diffuseColor.rgb = mix(diffuseColor.rgb, undyedCoat * vCoatPattern.rgb, coatBlur * step(.003, coatBand));
  #endif
`;

// Keep Three's direct lighting, shadow lookups and view-dependent GGX.
// Use the gradient of the height in metres rather than a UV tangent frame
// stretched around the ends of the muzzle. Unresolved relief becomes matte.
const hideNormal = `
  {
    vec3 du = dFdx(-vViewPosition), dv = dFdy(-vViewPosition);
    vec3 xAxis = cross(dv, normal), yAxis = cross(normal, du);
    float area = dot(du, xAxis);
    vec3 slope = dFdx(coatHeight) * xAxis + dFdy(coatHeight) * yAxis;
    normal = normalize(normal - sign(area) * coatVisible * slope / max(abs(area), 3.1 * length(slope) + 1.e-12));
    float microRoughness = vCoatFinish.z - coatMoisture * (.21 * vCoatFinish.z + .04 * coatHide);
    microRoughness -= coatTone * .16 * coatVisible;
    roughnessFactor = mix(max(microRoughness, .64), clamp(microRoughness, .196, .917), coatVisible);
  }
`;

// A class retains these hooks when a respawning animal clones its material
// for a translucent fade. No depth material or silhouette is displaced.
class WildlifeSkin extends T.MeshStandardMaterial {
  constructor(options) {
    super(options);
    this.defaultAttributeValues = { coatPattern: [0, 0, 0, 0] };
  }
  customProgramCacheKey() { return 'guanshan-wildlife-coat-5'; }
  onBeforeCompile(shader) {
    shader.uniforms.coatWet = air.uWet;
    shader.uniforms.coatPond = { value: new T.Vector4(pond.x, pond.z, 1 / pond.rx, 1 / pond.rz) };
    shader.uniforms.coatLevel = { value: pondLevel() };
    shader.uniforms.coatMean = { value: this.map.userData.mean };
    shader.vertexShader = 'attribute vec4 coatFinish, coatPattern; uniform vec4 coatPond; uniform float coatLevel;\n' +
      hideVaryings + shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + hideVertex)
        .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + hideImmersion);
    shader.fragmentShader = hideVaryings + shader.fragmentShader
      .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + hideFragment)
      .replace('#include <map_fragment>', sampleCoat)
      .replace('#include <color_fragment>', filteredDye)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + hideNormal);
  }
}
let skin;
function material() {
  if (!skin) {
    skin = new WildlifeSkin({
      map: undercoat(),
      roughness: 0.83,
      metalness: 0,
      vertexColors: true,
      side: T.DoubleSide,
    });
    skin.name = '山野 · 皮毛、厚皮与湿鳞';
  }
  return skin;
}
// At field distance a fine hair is much smaller than one pixel. Share
// vertex buffers between both levels, keeping the original collision skin.
const fieldMeshes = new WeakMap();
function coarseGrid(dest,base,width,rows,xStep,yStep){
  for(let j=0;j<rows;j+=yStep){
    const row=base+j*(width+1), next=base+min(rows,j+yStep)*(width+1);
    for(let i=0;i<width;i+=xStep){
      const end=min(i+xStep,width);
      dest.push(row+i,row+end,next+i,next+i,row+end,next+end);
    }
  }
}
function author(id, seed) {
  const field = id === 'lion' ? [] : null;
  const p = [],
    v = [],
    n = [],
    c = [],
    coat = [],
    pattern = patterned.has(id) ? [] : null,
    k = [],
    w = [],
    ix = [],
    bones = [],
    rng = seeded(seed);
  const joint = (name, parent, x, y, z = 0) => {
    const b = new T.Bone();
    b.name = name;
    b.rest = vec(x, y, z);
    b.number = bones.length;
    b.position.copy(b.rest);
    if (parent) {
      b.position.sub(parent.rest);
      parent.add(b);
    }
    bones.push(b);
    return b;
  };
  function put(q, normal, color, s, t, A, B, blend, finish, vertical = false, source = -1) {
    p.push(q.x, q.y, q.z);
    n.push(normal.x, normal.y, normal.z);
    const lum = 1.09;
    c.push(lum * color.r, lum * color.g, lum * color.b);
    v.push(s, t);
    k.push(A.number, B.number, 0, 0);
    w.push(1 - blend, blend, 0, 0);
    coat.push(finish[0] + (vertical ? 4 : 0) + (pattern ? 8 : 0), Math.round(finish[1] * 255),
      Math.round(finish[2] * 255), Math.round(finish[3] / 0.00003));
    if (pattern) {
      const i = source * 4;
      if (source < 0) pattern.push(0, 0, 0, 0);
      else pattern.push(pattern[i], pattern[i + 1], pattern[i + 2], pattern[i + 3]);
    }
  }
  // 截面数组 [x,y,z,垂直半径,横向半径]，单位为米。
  // 局部横截面沿脊线平移并随弯曲方向调整。
  function loft(
    rows,
    bind,
    dye,
    { seg = 16, steps = 2, hair = 0, fuzz = 0.8, twist = 0, up = vec(0, 0, 1), uv = 0.15 } = {},
  ) {
    const count = (rows.length - 1) * steps;
    const finish = finishFor(id, rows, bind, hair);
    const vertical = abs(rows.at(-1)[1] - rows[0][1]) > abs(rows.at(-1)[0] - rows[0][0]);
    const sections = [];
    for (let i = 0; i < count; i++) {
      const r = (i / steps) | 0,
        t = (i - r * steps) / steps;
      sections.push(
        rows[r].map((b, j) => {
          const a = rows[max(0, r - 1)][j],
            c = rows[r + 1][j],
            d = rows[min(r + 2, rows.length - 1)][j];
          return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
        }),
      );
    }
    sections.push(rows.at(-1));
    const base = p.length / 3;
    let u = 0,
      B = up.clone();
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const prev = sections[max(i - 1, 0)],
        row = sections[i],
        next = sections[min(i + 1, count)];
      const q = vec(...row),
        Tg = vec(...next).sub(vec(...prev));
      if (i) u += q.distanceTo(vec(...prev));
      const l = Tg.length();
      if (l > 1e-9) Tg.normalize();
      else Tg.set(1, 0, 0);
      if (abs(B.dot(Tg)) > 0.9998) B.set(1, 0, 0);
      const N = B.clone().cross(Tg).normalize();
      B = Tg.clone().cross(N);
      if (twist) {
        B.applyAxisAngle(Tg, twist / count);
        N.applyAxisAngle(Tg, twist / count);
      }
      const ry = max(0.000018, row[3]),
        rz = max(0.000018, row[4]);
      const materialBank = typeof bind === 'function' ? bind(t, row, i) : [bind, bind, 0];
      const [A, other, blend] = materialBank;
      for (let j = 0; j <= seg; j++) {
        const a = (tau * j) / seg,
          ca = cos(a),
          sa = sin(a);
        const point = q
          .clone()
          .addScaledVector(N, ry * ca)
          .addScaledVector(B, rz * sa);
        const slope = (ca * ca * (next[3] - prev[3]) + sa * sa * (next[4] - prev[4])) / max(0.00001, l);
        const normal = N.clone()
          .multiplyScalar(ca / ry)
          .addScaledVector(B, sa / rz)
          .normalize()
          .addScaledVector(Tg, -slope)
          .normalize();
        const color = typeof dye === 'function' ? dye(t, ca, sa, point, a) : C(dye);
        const exposure = 0.83 + 0.17 * normal.y;
        color.multiplyScalar(exposure);
        put(point, normal, color, u / uv, (2 * j) / seg, A, other, blend, finish, vertical);
        if (i < count && j < seg) {
          const h = base + i * (seg + 1) + j;
          ix.push(h, h + 1, h + seg + 1, h + seg + 1, h + 1, h + seg + 2);
        }
      }
    }
    if (field) coarseGrid(field,base,seg,count,seg>=10?2:1,count>=6?2:1);
    if (pattern) filterDye(id, c, pattern, base, seg, count, u);
    if (!hair) return;
    const A = vec(),
      D = vec(),
      E = vec(),
      P = vec(),
      NN = vec(),
      SS = vec(),
      TT = vec();
    const clr = C(0);
    for (let i = 0; i < count; i++)
      for (let j = 0; j < seg; j++) {
        const a = base + i * (seg + 1) + j,
          b = a + 1,
          d = a + seg + 1;
        if (rng() > fuzz) continue;
        const length = typeof hair === 'function' ? hair(i / count, cos((tau * j) / seg)) : hair;
        if (!length) continue;
        A.fromArray(p, a * 3);
        D.fromArray(p, d * 3).sub(A);
        E.fromArray(p, b * 3).sub(A);
        P.copy(A)
          .addScaledVector(D, 0.0 + 0.9 * rng())
          .addScaledVector(E, 0.9 * rng());
        NN.fromArray(n, a * 3)
          .lerp(vec().fromArray(n, b * 3), 0.4)
          .normalize();
        TT.copy(D).normalize();
        SS.copy(TT).cross(NN).normalize();
        const size = length * (0.6 + rng() * 0.9),
          width = abs(size) * (0.018 + rng() * 0.028);
        const tint = 0.81 + rng() * 0.38;
        clr.fromArray(c, a * 3).multiplyScalar(tint);
        const first = p.length / 3,
          B = bones[k[a * 4]],
          G = bones[k[a * 4 + 1]],
          W = w[a * 4 + 1];
        D.copy(P).addScaledVector(SS, width);
        E.copy(P).addScaledVector(SS, -width);
        P.addScaledVector(TT, size * 0.88)
          .addScaledVector(NN, abs(size) * (0.14 + rng() * 0.44))
          .addScaledVector(SS, size * (rng() - 0.5) * 0.4);
        put(D, NN, clr, 0.1, 0.25, B, G, W, guardHair, false, a);
        put(E, NN, clr, 0.1, 0.26, B, G, W, guardHair, false, a);
        put(P, NN, clr.multiplyScalar(1.13), 0.3, 0.255, B, G, W, guardHair, false, a);
        ix.push(first, first + 1, first + 2);
      }
  }
  // A curved surface with normals computed from its two tangents. This lets
  // a lens or a marking follow the very same shape as the underlying skin.
  const seams = new Map();
  function patch(cols, rows, bind, surface, { wrap = false, join = false, vertical = false, finish = pelt[id] || shortFur } = {}) {
    const first = p.length / 3, stride = cols + 1;
    if (field) coarseGrid(field,first,cols,rows,cols>50?3:2,2);
    const tmp = vec(), du = vec(), dv = vec(), shade = new T.Color();
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const h = first + i + j * stride;
        const [x,y,z,tint] = surface(i / cols, j / rows);
        const [a,b,weight] = typeof bind === 'function' ? bind(i / cols, j / rows,[x,y,z]) : [bind,bind,0];
        put(tmp.set(x,y,z), du, shade.copy(tint), i / cols, j / rows, a,b,weight,finish,vertical);
        if (join && j === 0) {
          const key=[x,y,z].map(v=>Math.round(v*1e5)).join('/');
          if (!seams.has(key)) seams.set(key,[]);
          seams.get(key).push(h);
        }
        if (i < cols && j < rows) ix.push(h,h+1,h+stride, h+stride,h+1,h+stride+1);
      }
    }
    function delta(vector, l, r) {
      return vector.fromArray(p,3*r).sub(tmp.fromArray(p,3*l));
    }
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const h = first + i + j * stride;
        delta(du, i ? h-1 : wrap ? h+cols-1 : h, i < cols ? h+1 : wrap ? h-cols+1 : h);
        delta(dv, j ? h-stride : h, j < rows ? h+stride : h);
        du.cross(dv).normalize().toArray(n,3*h);
        const light = .91+.09*du.y;
        for (let k = 3*h; k < 3*h+3; k++) c[k] *= light;
      }
    }
  }
  function round(x, y, z, rx, ry, rz, b, col, seg = 10, opts = {}) {
    const m = max(6, Math.round(seg * 0.63)),
      rows = [];
    for (let i = 0; i <= m; i++) {
      const t = (PI * i) / m;
      rows.push([x - rx * cos(t), y, z, ry * sin(t), rz * sin(t)]);
    }
    loft(rows, b, col, { seg, steps: 1, ...opts });
  }
  const stroke = (points, r, bind, dye, seg = 7, opts = {}) => {
    const rows = points.map(([x, y, z], i) => [x, y, z, ...Array(2).fill(Array.isArray(r) ? r[i] : r)]);
    loft(rows, bind, dye, { seg, steps: 2, ...opts });
  };
  // One tapered strip in the existing skinned buffer. The broad normal
  // follows the swept coat, never the view. Both roots and tips can be
  // weighted against the skull/neck so the silhouette survives a turn.
  function feather(path, out, bind, color, seed, width, loose = false) {
    const first=p.length/3,up=vec(...out).normalize(),along=vec(),cross=vec(),normal=vec(),point=vec();
    const finish=[1,.94,.81,.00066];
    for(let i=0;i<path.length;i++){
      const f=i/(path.length-1),row=path[i];
      const prev=path[max(0,i-1)],next=path[min(path.length-1,i+1)];
      along.set(next[0]-prev[0],next[1]-prev[1],next[2]-prev[2]).normalize();
      cross.crossVectors(up,along);
      if(cross.lengthSq()<.001)cross.set(0,0,1).cross(along);
      cross.normalize();
      const [A,B,mix]=typeof bind==='function'?bind(f,row,i):[bind,bind,0];
      const h=width*(row[3]??(1-f));
      const shade=color.clone().multiplyScalar(.62+.48*f+.07*sin(f*4+seed));
      for(const side of [-1,1]){
        point.set(row[0],row[1],row[2]).addScaledVector(cross,h*side);
        normal.copy(up).addScaledVector(cross,.146*side).addScaledVector(along,-.18*f).normalize();
        put(point,normal,shade,seed+side*.5,f,A,B,mix,finish);
      }
      const b=first+i*2;
      if(i)ix.push(b-2,b,b-1,b-1,b,b+1);
      if(field && !loose && i && (!(i%2)||i===path.length-1)){
        const a=b-(i%2?2:4);
        field.push(a,b,a+1,a+1,b,b+1);
      }
    }
  }
  function finish() {
    // Average the adjacent tangents on the shared trunk and belly edges.
    for(const edge of seams.values()){
      const sum=vec(),delta=vec();
      for(const h of edge)sum.add(delta.fromArray(n,3*h));
      if(sum.lengthSq()<1e-8)sum.set(-1,0,0);
      sum.normalize();
      for(const h of edge)sum.toArray(n,3*h);
    }
    const geom = new T.BufferGeometry();
    for (const [name, data, size] of [
      ['position', p, 3],
      ['normal', n, 3],
      ['color', c, 3],
      ['uv', v, 2],
      ['skinWeight', w, 4],
    ]) {
      geom.setAttribute(name, new T.Float32BufferAttribute(data, size));
    }
    geom.setAttribute('skinIndex', new T.Uint16BufferAttribute(k, 4));
    geom.setAttribute('coatFinish', new T.Uint8BufferAttribute(coat, 4));
    if (pattern) geom.setAttribute('coatPattern', new T.Uint8BufferAttribute(pattern, 4, true));
    geom.setIndex(ix);
    const mesh = new T.SkinnedMesh(geom, material());
    mesh.name = id;
    mesh.add(bones[0]);
    mesh.bind(new T.Skeleton(bones));
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    geom.computeBoundingSphere();
    if(field){
      const distant=new T.BufferGeometry();
      for(const [name,attribute] of Object.entries(geom.attributes))distant.setAttribute(name,attribute);
      distant.setIndex(field);
      distant.boundingSphere=geom.boundingSphere;
      fieldMeshes.set(geom,distant);
    }
    mesh.boundingSphere = geom.boundingSphere.clone();
    mesh.boundingSphere.radius *= 1.5;
    return mesh;
  }
  return { loft, round, stroke, joint, feather, patch, finish };
}
function stretch(a, b, at, from, to) {
  return [a, b, smoothstep(at, from, to)];
}
function hinge(a, b, c, t, p = 0.5) {
  return t < p ? stretch(a, b, t, 0.06, p) : stretch(b, c, t, p, 0.98);
}
function whiskers(g, head, x, y, z, length) {
  for (const s of sides)
    for (let j = 0; j < 8; j++) {
      const incline = (j - 4) * 0.084;
      const a = x - 0.003 * (j % 3);
      g.stroke(
        [
          [a, y + incline * 0.014, s * z],
          [a + length * 0.136, y + incline * 0.05, s * (z + 0.41 * length)],
          [
            a + length * (0.02 + 0.18 * incline),
            y + incline * length - 0.008,
            s * (z + length * (0.93 + 0.15 * sin(j))),
          ],
        ],
        [0.00044, 0.0003, 0.000023],
        head,
        0xf7eccd,
        4,
        { steps: 2, up: vec(0, 1, 0) },
      );
    }
}
function eye(g, b, x, y, z, s, r, kind) {
  const iris = kind === 'cat' ? 0x9ea543 : kind === 'hen' ? 0xda8432 : 0x684328;
  // 眼窝阴影、暖色虹膜、瞳孔、角膜高光和略微突起的眼睑。
  g.round(x, y, z, 1.14 * r, 1.16 * r, 0.72 * r, b, 0x211811, 14);
  g.round(x + r * 0.09, y, z + s * r * 0.36, r, 0.915 * r, 0.61 * r, b, iris, 14);
  g.round(
    x + r * 0.223,
    y,
    z + s * r * 0.59,
    r * (kind === 'cat' ? 0.295 : 0.757),
    r * 0.748,
    r * 0.506,
    b,
    0x080709,
    15,
  );
  g.round(x + r * 0.414, y + r * 0.28, z + s * r * 1.04, r * 0.19, r * 0.16, r * 0.13, b, 0xf7f9f7, 8);
  g.stroke(
    [
      [x - r * 1.15, y, z],
      [x - 0.45 * r, y + r * 0.97, z + s * 0.22 * r],
      [x + 0.33 * r, y + r * 1.06, z + s * 0.26 * r],
      [x + 1.12 * r, y + 0.09 * r, z],
    ],
    [0.08 * r, 0.22 * r, 0.24 * r, 0.07 * r],
    b,
    0x251913,
    6,
  );
}
function pig(g) {
  const { loft, round, stroke, joint } = g;
  const spine = joint('spine', null, 0, 0.5),
    head = joint('head', spine, 0.36, 0.52);
  const coat = (t, a, s, q) => {
    const edge = smoothstep(a, 0.34, 1);
    const red = 0.11 + 0.28 * smoothstep(q.x, -0.48, -0.31) * (1 - smoothstep(q.x, 0.38, 0.63));
    const cheek =
      smoothstep(q.x, 0.41, 0.58) * (1 - smoothstep(q.x, 0.62, 0.75)) * (1 - smoothstep(a, -0.15, 0.3));
    const fleck = 0.77 + 0.19 * sin(q.y * 68 + q.x * 37) * cos(43 * q.z) + 0.23 * sin(149 * q.z + q.x * 83);
    return C(0x523a29)
      .lerp(C(0x9f8060), red + 0.53 * cheek)
      .lerp(C(0x271e19), edge * 0.94)
      .multiplyScalar(fleck * (0.65 + 0.45 * smoothstep(q.y, 0.26, 0.54)));
  };
  loft(
    [
      [-0.674, 0.505, 0, 0.009, 0.003],
      [-0.659, 0.513, 0, 0.119, 0.103],
      [-0.605, 0.517, 0, 0.207, 0.161],
      [-0.43, 0.541, 0, 0.244, 0.21],
      [-0.28, 0.545, 0, 0.266, 0.225],
      [-0.08, 0.546, 0, 0.301, 0.233],
      [0.15, 0.575, 0, 0.301, 0.24],
      [0.26, 0.57, 0, 0.323, 0.234],
      [0.36, 0.55, 0, 0.292, 0.219],
      [0.49, 0.532, 0, 0.206, 0.179],
      [0.586, 0.493, 0, 0.162, 0.139],
      [0.648, 0.442, 0, 0.12, 0.122],
      [0.759, 0.393, 0, 0.095, 0.106],
      [0.851, 0.379, 0, 0.082, 0.098],
      [0.871, 0.379, 0, 0.069, 0.07],
    ],
    (t, q) => stretch(spine, head, q[0], 0.296, 0.515),
    coat,
    {
      seg: 32,
      steps: 5,
      hair: (t, a) =>
        -(0.022 + 0.041 * smoothstep(a, 0.841, 1) * (1 - smoothstep(t, 0.6, 0.73))) *
        (1 - smoothstep(t, 0.82, 0.9)),
      fuzz: 0.83,
    },
  );
  round(0.866, 0.382, 0, 0.049, 0.069, 0.104, head, 0x51403a, 20);
  round(0.783, 0.321, 0, 0.098, 0.042, 0.092, head, 0x4c3a32, 12);
  for (const s of sides) {
    round(0.899, 0.395, s * 0.044, 0.013, 0.022, 0.018, head, 0x221a16, 12);
    stroke(
      [
        [0.701, 0.324, s * 0.087],
        [0.762, 0.33, s * 0.093],
        [0.812, 0.338, s * 0.093],
        [0.846, 0.343, s * 0.079],
      ],
      [0.009, 0.007, 0.006, 0.004],
      head,
      0x221a16,
    );
    stroke(
      [
        [0.713, 0.303, s * 0.08],
        [0.726, 0.328, s * 0.109],
        [0.72, 0.356, s * 0.12],
        [0.713, 0.379, s * 0.126],
      ],
      [0.017, 0.014, 0.009, 0],
      head,
      0xc6ac76,
      8,
    );
    eye(g, head, 0.592, 0.519, s * 0.132, s, 0.0183, 'pig');
    const ear = joint('ear' + s, head, 0.414, 0.627, s * 0.138);
    loft(
      [
        [0.411, 0.617, s * 0.133, 0.035, 0.02],
        [0.401, 0.683, s * 0.165, 0.093, 0.027],
        [0.378, 0.757, s * 0.199, 0.071, 0.024],
        [0.336, 0.822, s * 0.229, 0.035, 0.012],
        [0.283, 0.865, s * 0.247, 0, 0],
      ],
      ear,
      (t, a, b) => C(0x443025).lerp(C(0x947462), max(0, s * b) * (1 - smoothstep(t, 0.3, 0.75))),
      { seg: 14, hair: 0.012, steps: 3 },
    );
    for (const front of [false, true]) {
      const sign = front ? 1 : -1,
        u = front ? 0.278 : -0.436;
      const leg = joint('leg' + sign + ':' + s, spine, u, 0.514, s * 0.131);
      const shin = joint('shin' + sign + ':' + s, leg, u - 0.036, 0.225, s * 0.145);
      const foot = joint('foot' + sign + ':' + s, shin, u - 0.033, 0.084, s * 0.143);
      const bind = (t, row) =>
        row[1] > 0.22 ? stretch(shin, leg, row[1], 0.19, 0.281) : stretch(foot, shin, row[1], 0.05, 0.141);
      loft(
        [
          [u - 0.061, 0.686, s * 0.127, 0.03, 0.047],
          [u - 0.025, 0.542, s * 0.123, 0.164, 0.113],
          [u - 0.014, 0.38, s * 0.125, 0.128, 0.097],
          [u - (front ? 0.017 : 0.053), 0.266, s * 0.135, 0.073, 0.062],
          [u - 0.036, 0.199, s * 0.147, 0.05, 0.045],
          [u - 0.034, 0.115, s * 0.144, 0.034, 0.033],
          [u - 0.029, 0.064, s * 0.143, 0.039, 0.039],
          [u - 0.024, 0.038, s * 0.142, 0, 0],
        ],
        bind,
        (t, a, b, q) => coat(t, 0, b, q).lerp(C(0x241914), 0.62 * smoothstep(t, 0.3, 0.86)),
        { seg: 16, hair: 0.014, steps: 3 },
      );
      for (const j of sides) {
        const Z = s * 0.143 + j * 0.022;
        loft(
          [
            [u - 0.066, 0.04, Z, 0.004, 0.004],
            [u - 0.044, 0.04, Z, 0.036, 0.019],
            [u - 0.014, 0.039, Z, 0.038, 0.022],
            [u + 0.022, 0.024, Z, 0.022, 0.021],
            [u + 0.053, 0.013, Z, 0.012, 0.014],
            [u + 0.062, 0.009, Z, 0.002, 0.002],
          ],
          foot,
          (t, a) => C(0x2b231c).lerp(C(0x453a2d), 0.68 * smoothstep(a, 0.1, 0.88)),
          { seg: 9, steps: 1 },
        );
        round(u - 0.067, 0.107, Z, 0.016, 0.018, 0.01, shin, 0x4b3729, 7);
      }
    }
  }
  const tail = joint('tail', spine, -0.63, 0.573);
  stroke(
    [
      [-0.62, 0.589, 0],
      [-0.7, 0.55, 0],
      [-0.732, 0.462, 0],
      [-0.749, 0.39, 0.016],
      [-0.74, 0.347, 0.041],
    ],
    [0.015, 0.017, 0.013, 0.009, 0.012],
    tail,
    0x34261c,
    8,
  );
  loft(
    [
      [-0.745, 0.362, 0.029, 0.008, 0.007],
      [-0.752, 0.334, 0.042, 0.019, 0.015],
      [-0.76, 0.271, 0.069, 0, 0],
    ],
    tail,
    0x33261b,
    { seg: 10, hair: 0.024 },
  );
}

function hare(g) {
  const { joint, loft, round, stroke } = g;
  const spine = joint('spine', null, 0, 0.132),
    head = joint('head', spine, 0.101, 0.182);
  const shade = (t, a, b, q) => {
    const pale = 1 - smoothstep(a, -0.88, -0.28);
    const nape = (1 - smoothstep(abs(q.x - .101), .012, .058)) * smoothstep(q.y,.172,.24);
    return C(0x97846b)
      .lerp(C(0x645b4d), smoothstep(a, 0.32, 1) * 0.72)
      .lerp(C(0xba8054), nape*.79)
      .lerp(C(0xe4d1b1), pale)
      .multiplyScalar(
        0.92 + 0.166 * sin(q.x * 425 + q.z * 233) * cos(q.y * 205) + 0.13 * sin(q.y * 376 + q.x * 267),
      );
  };
  loft(
    [
      [-0.188, 0.125, 0, 0.004, 0.004],
      [-0.17, 0.124, 0, 0.062, 0.039],
      [-0.121, 0.13, 0, 0.095, 0.08],
      [-0.076, 0.143, 0, 0.099, 0.083],
      [-0.014, 0.136, 0, 0.085, 0.072],
      [0.068, 0.135, 0, 0.076, 0.058],
      [0.105, 0.151, 0, 0.071, 0.05],
      [0.117, 0.194, 0, 0.054, 0.044],
      [0.144, 0.22, 0, 0.06, 0.049],
      [0.182, 0.215, 0, 0.058, 0.045],
      [0.208, 0.203, 0, 0.038, 0.032],
      [0.235, 0.195, 0, 0.018, 0.019],
      [0.242, 0.193, 0, 0, 0],
    ],
    (t, q) => stretch(spine, head, q[0], 0.083, 0.133),
    shade,
    { seg: 28, steps: 5, hair: (t) => (t > 0.799 ? -0.0045 : -0.012), fuzz: 0.84 },
  );
  for (const s of sides) {
    const ear = joint('ear' + s, head, 0.118, 0.254, s * 0.023);
    loft(
      [
        [0.127, 0.248, s * 0.019, 0.012, 0.01],
        [0.116, 0.274, s * 0.022, 0.012, 0.011],
        [0.104, 0.306, s * 0.031, 0.013, 0.014],
        [0.094 + s * 0.009, 0.35, s * 0.046, 0.013, 0.017],
        [0.085 + s * 0.018, 0.378, s * 0.06, 0.01, 0.013],
        [0.081 + s * 0.023, 0.389, s * 0.065, 0, 0],
      ],
      ear,
      (t, a, b) =>
        C(0xa07548)
          .lerp(C(0xe4b99e), 1 - smoothstep(a, -0.86, -0.43))
          .lerp(C(0x342b24), smoothstep(t, 0.699, 0.94)),
      { seg: 16, steps: 3, hair: 0.004 },
    );
    round(0.171, 0.224, s * 0.04, 0.019, 0.017, 0.008, head, 0xdfc490, 14);
    eye(g, head, 0.174, 0.224, s * 0.044, s, 0.0115, 'hare');
    round(0.222, 0.186, s * 0.011, 0.017, 0.011, 0.014, head, 0xead9bd, 13);
    const h = joint('leg-1:' + s, spine, -0.103, 0.134, s * 0.054);
    const sh = joint('shin-1:' + s, h, -0.057, 0.08, s * 0.062);
    const fh = joint('foot-1:' + s, sh, -0.143, 0.031, s * 0.06);
    // 后腿折叠，跃起时长跖骨向前伸。
    loft(
      [
        [-0.177, 0.123, s * 0.048, 0.008, 0.005],
        [-0.127, 0.125, s * 0.055, 0.078, 0.038],
        [-0.085, 0.106, s * 0.062, 0.068, 0.04],
        [-0.054, 0.085, s * 0.063, 0.056, 0.034],
        [-0.034, 0.069, s * 0.057, 0.021, 0.018],
        [-0.026, 0.074, s * 0.055, 0, 0],
      ],
      h,
      shade,
      { seg: 16, hair: -0.012, steps: 3 },
    );
    stroke(
      [
        [-0.057, 0.081, s * 0.058],
        [-0.114, 0.062, s * 0.058],
        [-0.156, 0.029, s * 0.057],
      ],
      [0.029, 0.028, 0.018],
      sh,
      0x967148,
      10,
      { hair: 0.009 },
    );
    round(-0.081, 0.018, s * 0.06, 0.082, 0.018, 0.023, fh, 0xc2a47a, 12, { hair: -0.005, fuzz: 0.78 });
    const f = joint('leg1:' + s, spine, 0.082, 0.126, s * 0.03);
    const sf = joint('shin1:' + s, f, 0.066, 0.081, s * 0.03);
    const ff = joint('foot1:' + s, sf, 0.089, 0.027, s * 0.03);
    stroke(
      [
        [0.078, 0.143, s * 0.032],
        [0.067, 0.096, s * 0.031],
        [0.077, 0.05, s * 0.032],
        [0.089, 0.024, s * 0.032],
      ],
      [0.027, 0.021, 0.016, 0.013],
      (t) => stretch(f, sf, t, 0.27, 0.5),
      0xcda166,
      11,
      { hair: 0.005 },
    );
    round(0.108, 0.013, s * 0.032, 0.036, 0.013, 0.015, ff, 0xdfba8d, 10);
  }
  round(0.236, 0.198, 0, 0.008, 0.006, 0.011, head, 0x5d4338, 11);
  whiskers(g, head, 0.218, 0.19, 0.02, 0.061);
  const tail = joint('tail', spine, -0.167, 0.106);
  round(
    -0.19,
    0.124,
    0.001,
    0.036,
    0.03,
    0.031,
    tail,
    (t, a) => C(0xe9e1d1).lerp(C(0x73573f), smoothstep(a, 0.3, 1)),
    12,
    { hair: -0.014 },
  );
}
function cat(g) {
  const { joint, loft, round, stroke } = g;
  const spine = joint('spine', null, 0, 0.193),
    head = joint('head', spine, 0.177, 0.222);
  function coat(t, a, b, q) {
    const ring = q.x * 102 + 1.9 * sin(q.x * 32 - q.y * 14) + 0.71 * sin(q.z * 39 + q.y * 46);
    const streak = smoothstep(cos(ring), 0.34, 0.923) * (0.68 + 0.24 * cos(q.x * 68));
    const dark = max(smoothstep(a, 0.871, 1) * 0.91, streak * smoothstep(a, -0.62, -0.23));
    const chest = 0.92 * smoothstep(q.x, 0.046, 0.192) * (1 - smoothstep(q.y, 0.167, 0.213));
    const white = max(chest, 1 - smoothstep(a, -0.935, -0.66));
    return C(0x97775c)
      .lerp(C(0x2f261c), dark)
      .lerp(C(0xefe1cc), white)
      .multiplyScalar(0.94 + 0.19 * sin(q.x * 578 + q.z * 227 + q.y * 332));
  }
  loft(
    [
      [-0.217, 0.188, 0, 0.006, 0.009],
      [-0.2, 0.192, 0, 0.048, 0.04],
      [-0.173, 0.194, 0, 0.073, 0.068],
      [-0.111, 0.19, 0, 0.073, 0.066],
      [-0.032, 0.18, 0, 0.067, 0.064],
      [0.059, 0.179, 0, 0.074, 0.068],
      [0.114, 0.193, 0, 0.078, 0.057],
      [0.147, 0.207, 0, 0.057, 0.053],
      [0.172, 0.231, 0, 0.045, 0.048],
      [0.202, 0.243, 0, 0.049, 0.044],
    ],
    (t, q) => stretch(spine, head, q[0], 0.151, 0.197),
    coat,
    { seg: 30, steps: 6, hair: -0.0084, fuzz: 0.81 },
  );
  const fur = (t, a, b, q) => {
    let stripe =
      0.66 *
      smoothstep(cos(q.z * 257 + 0.96 * sin(q.y * 90) - q.x * 44), 0.36, 0.86) *
      smoothstep(q.y, 0.246, 0.28);
    const cheek = smoothstep(abs(q.z), 0.035, 0.05) * smoothstep(cos(q.y * 276 - q.x * 66), 0.2, 0.89);
    return C(0x9d8061)
      .lerp(C(0x2b221b), max(stripe, cheek))
      .lerp(C(0xf6e9d6), 1 - smoothstep(a, -0.67, -0.36));
  };
  loft(
    [
      [0.151, 0.241, 0, 0.012, 0.008],
      [0.175, 0.248, 0, 0.042, 0.049],
      [0.21, 0.248, 0, 0.053, 0.058],
      [0.241, 0.244, 0, 0.047, 0.052],
      [0.262, 0.234, 0, 0.032, 0.034],
      [0.272, 0.226, 0, 0.013, 0.018],
    ],
    head,
    fur,
    { seg: 32, steps: 4, hair: -0.006 },
  );
  round(0.265, 0.214, 0, 0.017, 0.013, 0.023, head, 0xede1cf, 14);
  round(0.28, 0.232, 0, 0.007, 0.006, 0.01, head, 0x845047, 11);
  for (const s of sides) {
    const ear = joint('ear' + s, head, 0.19, 0.28, s * 0.042);
    loft(
      [
        [0.196, 0.267, s * 0.036, 0.026, 0.023],
        [0.199, 0.288, s * 0.041, 0.022, 0.023],
        [0.193, 0.308, s * 0.047, 0.014, 0.017],
        [0.186, 0.335, s * 0.055, 0.002, 0.002],
      ],
      ear,
      (t, a, b) =>
        C(0x665644)
          .lerp(C(0xb77763), 1 - smoothstep(a, -0.962, -0.39))
          .lerp(C(0x37261c), smoothstep(t, 0.63, 1)),
      { seg: 17, steps: 4, hair: 0.004 },
    );
    round(0.267, 0.222, s * 0.013, 0.017, 0.011, 0.016, head, 0xe5dccd, 13);
    // 杏仁形角膜内的虹膜与狭长的竖瞳。
    loft(
      [
        [0.267, 0.248, s * 0.023, 0.001, 0.001],
        [0.264, 0.25, s * 0.031, 0.007, 0.006],
        [0.259, 0.252, s * 0.037, 0.009, 0.008],
        [0.254, 0.254, s * 0.043, 0.007, 0.006],
        [0.247, 0.255, s * 0.046, 0.001, 0.001],
      ],
      head,
      (t, a, b, q) => {
        const r = abs(t - 0.5);
        const edge = smoothstep(abs(a), 0.73, 0.99);
        const iris = C(0xcaaa5e).lerp(C(0x80672e), r + 0.28 * (1 - a));
        return iris.lerp(C(0x130f0b), max(edge, 1 - smoothstep(r, 0.075, 0.13), smoothstep(r, 0.37, 0.49)));
      },
      { seg: 18, steps: 5, up: vec(0.71, 0, 0.71 * s) },
    );
    round(0.264, 0.255, s * 0.043, 0.00165, 0.00147, 0.0015, head, 0xfff9ed, 7);
    for (let i = 0; i < 4; i++)
      round(
        0.275 - 0.003 * i,
        0.226 - 0.002 * (i % 2),
        s * (0.025 + 0.001 * i),
        0.00073,
        0.00067,
        0.0006,
        head,
        0x50372a,
        5,
      );
    for (const front of [false, true]) {
      const sign = front ? 1 : -1,
        x = front ? 0.114 : -0.143,
        z = s * 0.043;
      const leg = joint('leg' + sign + ':' + s, spine, x, 0.18, z);
      const shin = joint('shin' + sign + ':' + s, leg, x - 0.006, 0.083, z);
      const foot = joint('foot' + sign + ':' + s, shin, x - 0.011, 0.026, z);
      const legColors = (t, a, b, q) =>
        C(0xa38468)
          .lerp(C(0x423428), 0.79 * smoothstep(cos(q.y * 172 + q.x * 114), 0.37, 0.915))
          .lerp(C(0xf3e9d7), 1 - smoothstep(q.y, 0.05, 0.081));
      loft(
        [
          [x, 0.241, z * 0.73, 0.012, 0.012],
          [x, 0.188, z * 0.83, front ? 0.034 : 0.055, 0.031],
          [x + (front ? -0.014 : 0.014), 0.133, z, front ? 0.029 : 0.042, 0.025],
          [x - 0.018, 0.093, z, 0.022, 0.021],
          [x - 0.016, 0.062, z, 0.015, 0.016],
          [x - 0.01, 0.024, z, 0.016, 0.015],
          [x - 0.009, 0.016, z, 0.01, 0.011],
        ],
        (t, q) => stretch(shin, leg, q[1], 0.072, 0.115),
        legColors,
        { seg: 12, steps: 3, hair: 0.004 },
      );
      round(x - 0.003, 0.017, z, 0.024, 0.017, 0.019, foot, 0xece2d3, 12);
      for (let j = -1; j <= 1; j++)
        round(x + 0.012, 0.009, z + j * 0.01, 0.014, 0.009, 0.008, foot, 0xebe0d0, 8);
    }
  }
  whiskers(g, head, 0.271, 0.225, 0.026, 0.069);
  const tail = joint('tail', spine, -0.169, 0.222),
    mid = joint('mid', tail, -0.322, 0.278),
    tip = joint('tip', mid, -0.373, 0.37);
  loft(
    [
      [-0.165, 0.227, 0, 0.022, 0.022],
      [-0.231, 0.243, 0, 0.021, 0.022],
      [-0.309, 0.257, 0.005, 0.018, 0.018],
      [-0.357, 0.291, 0.011, 0.017, 0.017],
      [-0.382, 0.363, 0.018, 0.015, 0.015],
      [-0.391, 0.433, 0.018, 0.014, 0.014],
      [-0.426, 0.455, 0.009, 0.013, 0.013],
      [-0.449, 0.437, 0.004, 0.009, 0.009],
      [-0.453, 0.43, 0.001, 0, 0],
    ],
    (t) => hinge(tail, mid, tip, t, 0.344),
    (t) => C(0xb08d67).lerp(C(0x493829), max(smoothstep(t, 0.66, 0.72), smoothstep(cos(t * 42), -0.6, 0.57))),
    { seg: 12, steps: 4, hair: 0.009 },
  );
}

function hen(g) {
  const { joint, loft, round, stroke } = g;
  const spine = joint('spine', null, 0, 0.215),
    head = joint('head', spine, 0.104, 0.244);
  const coat = (t, a, s, q) =>
    C(0x96502b)
      .lerp(C(0xd5893e), smoothstep(a, -0.7, 1))
      .multiplyScalar(0.83 + 0.184 * sin(q.x * 238 - q.y * 76) + 0.201 * sin(q.y * 376 + q.x * 70));
  loft(
    [
      [-0.182, 0.255, 0, 0.02, 0.017],
      [-0.14, 0.228, 0, 0.078, 0.063],
      [-0.069, 0.209, 0, 0.109, 0.098],
      [0.023, 0.215, 0, 0.114, 0.098],
      [0.096, 0.229, 0, 0.108, 0.073],
      [0.14, 0.235, 0, 0.075, 0.041],
      [0.162, 0.237, 0, 0.027, 0.014],
    ],
    spine,
    coat,
    { seg: 21, steps: 4, hair: -0.017 },
  );
  loft(
    [
      [0.075, 0.201, 0, 0.06, 0.058],
      [0.103, 0.249, 0, 0.072, 0.066],
      [0.128, 0.305, 0, 0.057, 0.055],
      [0.135, 0.347, 0, 0.039, 0.038],
      [0.143, 0.387, 0, 0.027, 0.028],
      [0.164, 0.405, 0, 0.032, 0.03],
      [0.198, 0.407, 0, 0.004, 0.006],
    ],
    (t, q) => stretch(spine, head, q[1], 0.216, 0.308),
    (t, a, s, q) =>
      C(0x7c3418)
        .lerp(C(0xe39845), 0.72 + 0.29 * cos(q.z * 683 + q.x * 145))
        .lerp(C(0x9c2717), smoothstep(t, 0.68, 0.83)),
    { seg: 22, steps: 4, hair: (t) => (t < 0.55 ? -0.024 : 0) },
  );
  const tail = joint('tail', spine, -0.116, 0.247);
  for (let j = -4; j <= 4; j++) {
    const z = j * 0.009,
      d = abs(j);
    loft(
      [
        [-0.095, 0.227, z, 0.014, 0.004],
        [-0.145, 0.265, z * 1.31, 0.04, 0.01],
        [-0.218, 0.309 + (0.03 - 0.014 * d), z * 1.66, 0.03, 0.009],
        [-0.254, 0.341 + (0.04 - 0.018 * d), z * 1.78, 0.018, 0.007],
        [-0.266, 0.358 + (0.04 - 0.018 * d), z * 1.83, 0, 0],
      ],
      tail,
      (t) =>
        C(0x63352a)
          .lerp(C(0x203935), smoothstep(t, 0.13, 0.51))
          .multiplyScalar(0.76 + 0.2 * cos(j * 4)),
      { seg: 9, steps: 2, hair: 0.004 },
    );
  }
  for (const s of sides) {
    const wing = joint('wing' + s, spine, 0.078, 0.27, s * 0.079);
    for (let i = 0; i < 9; i++) {
      const y = 0.157 + 0.012 * i;
      loft(
        [
          [-0.171 + 0.004 * i, y + 0.03, s * 0.069, 0, 0],
          [-0.142 + 0.005 * i, y + 0.011, s * 0.092, 0.012, 0.0035],
          [-0.066, y, s * (0.094 + 0.017 * sin(i * 0.27)), 0.016, 0.006],
          [0.043, y + 0.016, s * 0.099, 0.011, 0.006],
          [0.102, y + 0.022, s * 0.066, 0, 0],
        ],
        wing,
        (t, a, b, q) => coat(t, a, b, q).lerp(C(0x35241f), 0.7 * (1 - smoothstep(t, 0.11, 0.39))),
        { seg: 7, steps: 2 },
      );
    }
    eye(g, head, 0.173, 0.41, s * 0.025, s, 0.0064, 'hen');
    round(0.178, 0.367, s * 0.015, 0.011, 0.025, 0.007, head, 0xb9220c, 10);
    const leg = joint('leg1:' + s, spine, 0.001, 0.182, s * 0.039);
    const shin = joint('shin1:' + s, leg, -0.021, 0.096, s * 0.042);
    const foot = joint('foot1:' + s, shin, 0.007, 0.015, s * 0.042);
    stroke(
      [
        [0.006, 0.19, s * 0.036],
        [-0.01, 0.148, s * 0.039],
        [-0.025, 0.095, s * 0.042],
      ],
      [0.034, 0.022, 0.014],
      leg,
      0xa56c38,
      11,
      { hair: 0.009 },
    );
    stroke(
      [
        [-0.026, 0.116, s * 0.042],
        [-0.019, 0.087, s * 0.042],
        [0.007, 0.013, s * 0.042],
      ],
      [0.012, 0.01, 0.008],
      shin,
      0xb38c47,
      9,
    );
    for (let i = -1; i <= 2; i++)
      stroke(
        [
          [0.007, 0.014, s * 0.042],
          [i === 2 ? -0.011 : 0.031, 0.009, s * 0.042 + (i === 2 ? 0 : i * 0.014)],
          [i === 2 ? -0.027 : i === 0 ? 0.07 : 0.054, 0.005, s * 0.042 + (i === 2 ? 0 : i * 0.025)],
        ],
        [0.006, 0.004, 0.0016],
        foot,
        0xb68a40,
        7,
      );
  }
  for (let i = 0; i < 6; i++)
    round(
      0.124 + i * 0.012,
      0.43 + sin(i * 0.58) * 0.01,
      0,
      0.011,
      0.016 + 0.002 * sin(i),
      0.005,
      head,
      0xbf2515,
      10,
    );
  stroke(
    [
      [0.19, 0.399, 0],
      [0.205, 0.397, 0],
      [0.229, 0.392, 0],
    ],
    [0.012, 0.01, 0],
    head,
    0xe6ad59,
    9,
  );
}
function squirrel(g) {
  const { joint, loft, round, stroke } = g;
  const spine = joint('spine', null, 0, 0.092),
    head = joint('head', spine, 0.061, 0.134);
  const fur = (t, a, b, q) =>
    C(0x615041)
      .lerp(C(0xc36c37), 1 - smoothstep(a, -0.62, -0.14))
      .lerp(C(0x31291f), 0.64 * smoothstep(a, 0.4, 0.89))
      .multiplyScalar(0.83 + 0.28 * sin(328 * q.x + 468 * q.z) * cos(307 * q.y) + 0.14 * sin(611 * q.x));
  loft(
    [
      [-0.108, 0.091, 0, 0.008, 0.012],
      [-0.097, 0.091, 0, 0.042, 0.033],
      [-0.077, 0.092, 0, 0.06, 0.048],
      [-0.04, 0.091, 0, 0.056, 0.047],
      [-0.003, 0.094, 0, 0.048, 0.04],
      [0.036, 0.12, 0, 0.044, 0.039],
      [0.074, 0.142, 0, 0.036, 0.033],
      [0.077, 0.158, 0, 0.023, 0.025],
    ],
    spine,
    fur,
    { seg: 19, steps: 4, hair: -0.008 },
  );
  loft(
    [
      [0.041, 0.146, 0, 0.017, 0.018],
      [0.071, 0.152, 0, 0.037, 0.036],
      [0.092, 0.159, 0, 0.032, 0.032],
      [0.112, 0.156, 0, 0.023, 0.022],
      [0.132, 0.15, 0, 0.012, 0.013],
      [0.14, 0.152, 0, 0.004, 0.006],
    ],
    head,
    (t, a, b, q) => fur(t, a, b, q).lerp(C(0xe0c2a1), 1 - smoothstep(a, -0.84, -0.42)),
    { seg: 20, steps: 4, hair: -0.0042 },
  );
  round(0.139, 0.154, 0, 0.005, 0.0048, 0.007, head, 0x35221e, 8);
  whiskers(g, head, 0.124, 0.149, 0.014, 0.038);
  for (const s of sides) {
    const ear = joint('ear' + s, head, 0.063, 0.177, s * 0.021);
    loft(
      [
        [0.073, 0.166, s * 0.023, 0.009, 0.008],
        [0.066, 0.181, s * 0.025, 0.014, 0.008],
        [0.06, 0.198, s * 0.028, 0.012, 0.006],
        [0.054, 0.21, s * 0.032, 0.002, 0.002],
      ],
      ear,
      (t, a, b) => C(0x503829).lerp(C(0xa87858), max(0, b * s)),
      { seg: 11, hair: 0.003 },
    );
    round(0.099, 0.167, s * 0.028, 0.011, 0.01, 0.0035, head, 0xa1805d, 11);
    eye(g, head, 0.1, 0.167, s * 0.029, s, 0.008, 'squirrel');
    const upper = joint('leg-1:' + s, spine, -0.068, 0.095, s * 0.037);
    const lower = joint('shin-1:' + s, upper, -0.041, 0.064, s * 0.041);
    const foot = joint('foot-1:' + s, lower, -0.082, 0.022, s * 0.039);
    loft(
      [
        [-0.111, 0.077, s * 0.037, 0, 0],
        [-0.084, 0.083, s * 0.037, 0.041, 0.018],
        [-0.051, 0.067, s * 0.041, 0.037, 0.018],
        [-0.03, 0.044, s * 0.04, 0.018, 0.014],
        [-0.018, 0.046, s * 0.039, 0, 0],
      ],
      upper,
      fur,
      { seg: 14, steps: 3, hair: -0.006 },
    );
    stroke(
      [
        [-0.044, 0.071, s * 0.036],
        [-0.063, 0.039, s * 0.039],
        [-0.084, 0.014, s * 0.04],
      ],
      [0.019, 0.017, 0.012],
      lower,
      0x604231,
      9,
    );
    round(-0.05, 0.012, s * 0.039, 0.045, 0.011, 0.013, foot, 0x4f3829, 10);
    for (const z of [-1, 0, 1])
      stroke(
        [
          [-0.024, 0.012, s * 0.039 + z * 0.005],
          [-0.007, 0.008, s * 0.039 + z * 0.006],
          [0.008, 0.004, s * 0.039 + z * 0.009],
        ],
        [0.003, 0.003, 0.001],
        foot,
        0x322a22,
        5,
      );
    const arm = joint('leg1:' + s, spine, 0.032, 0.119, s * 0.032);
    const fore = joint('shin1:' + s, arm, 0.027, 0.086, s * 0.034);
    const paw = joint('foot1:' + s, fore, 0.069, 0.062, s * 0.02);
    stroke(
      [
        [0.045, 0.126, s * 0.026],
        [0.025, 0.092, s * 0.034],
        [0.055, 0.069, s * 0.021],
        [0.073, 0.059, s * 0.016],
      ],
      [0.018, 0.015, 0.011, 0.008],
      (t) => stretch(arm, fore, t, 0.211, 0.484),
      0x6d4b37,
      9,
      { hair: 0.004 },
    );
    round(0.079, 0.061, s * 0.011, 0.014, 0.008, 0.009, paw, 0x452c22, 9);
  }
  // 尾巴有三段独立摆动的关节，长毛末端较浅。
  const tail = joint('tail', spine, -0.088, 0.09),
    mid = joint('mid', tail, -0.155, 0.16),
    tip = joint('tip', mid, -0.121, 0.277);
  loft(
    [
      [-0.079, 0.084, 0, 0.014, 0.013],
      [-0.123, 0.085, 0.003, 0.019, 0.019],
      [-0.151, 0.121, 0.004, 0.028, 0.026],
      [-0.169, 0.175, 0.009, 0.036, 0.034],
      [-0.17, 0.222, 0.009, 0.04, 0.035],
      [-0.139, 0.271, 0.007, 0.04, 0.038],
      [-0.099, 0.287, 0.002, 0.034, 0.032],
      [-0.063, 0.269, -0.004, 0.028, 0.026],
      [-0.048, 0.232, -0.009, 0.019, 0.018],
      [-0.053, 0.208, -0.011, 0.006, 0.006],
    ],
    (t) => hinge(tail, mid, tip, t, 0.337),
    (t, a, b, q) =>
      C(0x5b4a38)
        .lerp(C(0xab8460), 0.27 + 0.22 * cos(84 * q.y + 72 * q.x))
        .lerp(C(0x2c2118), smoothstep(t, 0.76, 0.94)),
    { seg: 25, steps: 6, hair: 0.026, fuzz: 1 },
  );
}
const types = { pig, hare, cat, hen, squirrel, deer, ibex, fox, badger, ringneck, quail, elephant, lion, leopard, giraffe, zebra, gazelle, rhino, croc, tiger, monkey, gorilla };
const motion = {...hoofMotion, ...burrowMotion, ...grassbirdMotion, ...giantMotion, ...predatorMotion, lion:lionMotion, ...plainsMotion, ...primateMotion};
const prefabs = new Map();
// 每条支撑腿用矢状面内的两段关节链求解。
// 以实际位移决定相位，脚掌在支撑期等距向后移动。
// 摆动期较短，脚趾抬起后再次着地。
function placeFeet(id, body, leg, shin, foot, phase, move, run, stride, dip, sign) {
  const t = (phase / (2 * PI) + 3) % 1;
  const contact = 0.61 - 0.16 * run,
    swing = t > contact;
  const f = swing ? (t - contact) / (1 - contact) : t / contact;
  const step = swing ? smoothstep(f, 0, 1) - 0.5 : 0.5 - f;
  const length = stride * contact;
  const clearance = id === 'pig' ? 0.076 : id === 'cat' ? 0.037 : 0.032;
  const u = shin.position,
    v = foot.position;
  const l1 = Math.hypot(u.x, u.y),
    l2 = Math.hypot(v.x, v.y);
  const x = u.x + v.x + step * length * move;
  const y = u.y + v.y + dip + (swing ? sin(PI * f) * clearance * move * (1 + 0.37 * run) : 0);
  const L = clamp(Math.hypot(x, y), abs(l1 - l2) + 1e-6, l1 + l2 - 1e-6);
  const c = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1);
  const bend = sign === 1 || id === 'hen' ? -1 : 1;
  const q = Math.atan2(y, x) + bend * Math.acos(c);
  const r = Math.atan2(y - l1 * sin(q), x - l1 * cos(q));
  leg.rotation.z = (q - Math.atan2(u.y, u.x)) * move;
  shin.rotation.z = (r - Math.atan2(v.y, v.x)) * move - leg.rotation.z;
  foot.rotation.z = -leg.rotation.z - shin.rotation.z;
}
const contacts = new WeakMap();
function soleSamples(rig) {
  const g = rig.geometry;
  if (contacts.has(g)) return contacts.get(g);
  const { position: p, skinIndex: i } = g.attributes;
  const extremal = new Map();
  // 每个脚掌采样底部凸包上的少量支撑点。
  for (let j = 0; j < p.count; j++) {
    if (p.getY(j) > 0.105) continue;
    const bone = rig.skeleton.bones[i.getX(j)];
    if (!/^(foot|shin|leg)/.test(bone.name)) continue;
    for (const slope of [-1, -0.41, 0, 0.41, 1]) {
      const k = bone.name + slope,
        h = p.getY(j) + slope * p.getX(j),
        r = extremal.get(k);
      if (!r || h < r.h) extremal.set(k, { h, j });
    }
  }
  const points = [...new Set([...extremal.values()].map((q) => q.j))];
  contacts.set(g, points);
  return points;
}
export function makeAnimal(id) {
  if (!prefabs.has(id)) {
    const g = author(id, 2997 + Object.keys(types).indexOf(id));
    types[id](g);
    const mesh = g.finish();
    prefabs.set(id, mesh);
  }
  const rig = cloneRig(prefabs.get(id));
  // Folded wings and a coiled trunk can extend beyond the bind pose.
  const minimum={ringneck:1.34,quail:.62,giraffe:5.2,elephant:5,rhino:3.4,croc:3.1}[id];
  if(minimum){
    rig.boundingSphere = (rig.boundingSphere||rig.geometry.boundingSphere).clone();
    rig.boundingSphere.radius=max(minimum,rig.boundingSphere.radius);
  }
  const joints = Object.fromEntries(rig.skeleton.bones.map((b) => [b.name, b]));
  const root = new T.Group();
  root.add(rig);
  const close = rig.geometry, field = fieldMeshes.get(close);
  function detail(distanceSquared,fov) {
    const limit=rig.geometry===close?25:21;
    const radius=limit/max(.025,Math.tan(fov*PI/360));
    rig.geometry=distanceSquared>radius*radius?field:close;
  }
  const sole = soleSamples(rig),
    contact = vec();
  const body = joints.spine,
    head = joints.head;
  const external=motion[id];
  const stride = external?.stride ?? { pig: 0.726, cat: 0.283, hen: 0.212, hare: 0.77, squirrel: 0.48 }[id];
  // Calibrate in rig space, before the root's incline and world transform.
  // Re-use the same extremal samples across all instances of each geometry.
  function groundFeet(lift) {
    rig.updateMatrixWorld(true);
    let low=Infinity;
    for(const i of sole) low=min(low,rig.getVertexPosition(i,contact).y);
    if(Number.isFinite(low)) body.position.y+=clamp(lift-low,-.047,.047);
    return lift;
  }
  if(external) {
    const state={joints,stride,placeFeet};
    return { root,rig,stride,collisionSkin:close,detail:field?detail:null,pose(t,phase,speed,alert,feed,strike=0,swim=0) {
      state.strike=strike;state.swim=swim;
      state.t=t;state.phase=phase;state.speed=speed;state.alert=alert;state.feed=feed;
      const lift=external.pose(state);
      return state.airborne||lift>.045||swim>.05?lift:groundFeet(lift);
    }};
  }
  // 步态由实际位移驱动。野兔先收拢双后腿，再同时蹬伸。
  // 其余动物采用交替迈步。
  function pose(t, phase, speed, alert, feed, dy, bank) {
    const move = smoothstep(speed, 0.015, id === 'pig' ? 0.99 : 0.37);
    const run = smoothstep(speed, id === 'pig' ? 1.6 : 0.76, id === 'pig' ? 3.2 : 1.55);
    const wave = clamp((phase / (2 * PI) - 0.12) / 0.73, 0, 1),
      hop = (id === 'hare' ? 1 : id === 'squirrel' ? 0.58 : 0) * 4 * wave * (1 - wave) * move;
    const dip =
      { pig: 0.064, cat: 0.025, hare: 0, hen: 0.018, squirrel: 0 }[id] *
      (0.93 + 0.07 * sin(2 * phase)) *
      move;
    const peck = smoothstep(0.5 + 0.5 * sin(2.83 * t + sin(t * 3.6)), 0.19, 0.94) * feed;
    const breathing = 0.003 * sin(t * 2.98);
    body.rotation.z = dy + (id === 'hare' ? -0.27 * hop : 0);
    body.rotation.x = bank;
    body.position.y =
      { pig: 0.5, cat: 0.193, hare: 0.132, hen: 0.215, squirrel: 0.092 }[id] +
      breathing * (id === 'pig' ? 1.01 : 0.23) -
      dip +
      0.114 * hop;
    head.rotation.z =
      { pig: -0.57, cat: -0.72, hare: -1.18, hen: -1.55, squirrel: -0.43 }[id] * peck +
      alert * 0.143 +
      0.034 * sin(2.06 * t) +
      0.05 * move * sin(phase * 2 + 0.77);
    head.rotation.y = (0.12 + 0.16 * alert) * sin(1.74 * t) * cos(0.51 * t);
    if (id === 'cat') head.rotation.z += 0.11 * (1 - feed);
    for (const sign of sides)
      for (const s of sides) {
        const suffix = sign + ':' + s,
          leg = joints['leg' + suffix],
          shin = joints['shin' + suffix],
          foot = joints['foot' + suffix];
        if (!leg) continue;
        const swing = phase + (s * sign < 0 ? PI : 0) + 0.22 * sign;
        if (id === 'hare' || id === 'squirrel') {
          leg.rotation.z = (sign > 0 ? 0.42 : -0.35) * sin(phase) * move;
          shin.rotation.z = 0.62 * hop * sign;
          foot.rotation.z = -0.85 * hop * sign;
        } else {
          placeFeet(id, body, leg, shin, foot, swing, move, run, stride, dip, sign);
        }
        const ear = joints['ear' + s];
        if (ear) {
          ear.rotation.z =
            0.075 * sin(2.1 * t + s) +
            0.11 * pow(max(0, sin(t * 4.79 + s)), 18) +
            (id === 'hare' ? 0.52 * move - 0.19 * alert : 0.07 * alert);
          ear.rotation.x = s * (0.038 * sin(1.37 * t) + 0.047 * sin(t * 6) * alert);
        }
        const wing = joints['wing' + s];
        if (wing) wing.rotation.y = s * run * (0.23 + 0.2 * sin(phase * 2.25));
      }
    const tail = joints.tail;
    tail.rotation.y = 0.26 * sin(t * 1.83) + 0.183 * sin(phase) * move;
    if (id === 'cat') {
      tail.rotation.z = 0.088 * sin(t * 1.82) + 0.38 * run;
      joints.mid.rotation.x = 0.4 * sin(t * 1.9 + 0.68);
      joints.tip.rotation.x = 0.32 * sin(t * 2.26 + 1.15);
    }
    if (id === 'squirrel') {
      tail.rotation.z = 0.21 * move + 0.054 * sin(t * 2.4);
      joints.mid.rotation.z = 0.18 * move + 0.08 * sin(t * 2.46 + 0.36);
      joints.tip.rotation.x = 0.28 * sin(t * 2.69 + 1.77);
    }
    if (id === 'hen') tail.rotation.z = 0.14 * sin(t * 2.36) + 0.1 * move;
    if (id === 'pig') tail.rotation.y += 0.25 * sin(t * 5.11);
    return groundFeet(hop * .114);
  }
  return { root, rig, stride, pose };
}
