import {vegetationDamage} from '../../flora/application/vegetation-damage.js';
import {fallInstances} from '../../flora/rendering/plant-fall.js';
import {recordPlant} from '../../../features/gallery/domain/catalogue.js';
import * as T from 'three';
import { tiles } from '../../graphics/surfaces.js';
import { air, gustGLSL, wetnessGLSL } from '../../weather/application/weather.js';
import { heritageOccupied } from './heritage-ground.js';
import { schoolOccupied } from './schoolyard.js';
import { roadOccupied } from '../../terrain/rendering/village-roads.js';
import { courtOccupied } from '../../../features/basketball/rendering/court.js';
import { sowCanola, finishCanola } from '../../flora/rendering/canola.js';

// 3-5 / 5-4, 5-5 and report-23 show contour strips west of the old houses,
// overgrown banks on the stepped fork and trees along the outside of H04.
// Individual furrows, species and both banks of the school stream are estimates.
// Fields use local (X,Z), bearing relative to +X, width, depth and row pitch.
const areas = [
  {
    label: '古厝群',
    box: [-97, -335, 103, -136],
    plots: [
      [-72, -209, 0.35, 23, 16, 1.59],
      [-69, -193, 0.31, 13.3, 9.2, 1.47],
      [-78.5, -179, 0.26, 14, 11, 1.64],
      [-53.1, -199.8, 0.33, 12, 5.1, 1.45],
      [-63.5, -236, 0.33, 22, 15.1, 1.91],
      [-40, -270, 0.24, 25, 13.6, 1.93],
      [-20.8, -260, 0.08, 10, 12, 1.69],
      [2.7, -238, 0.48, 18.3, 8.2, 1.68],
      [34.4, -219.5, 0.68, 16, 8.8, 1.71],
      [47.5, -199, 0.63, 12.6, 11, 1.47],
      [59.5, -193, 0.71, 14, 6.6, 1.53],
      [45, -257, 0.58, 23, 8.1, 1.58],
      [47, -239, 0.56, 16, 14.2, 1.65],
    ],
    // Scattered fruit trees by the cut terrace. Leave the paved central
    // triangle, forecourts and vistas to the ridges open.
    groves: [
      [-79, -229, 11, 11, 11],
      [-83, -196, 6, 16, 8],
      [-71, -175, 6, 9, 6],
      [-50, -249, 7, 12, 7],
      [-24, -278, 12, 9, 9],
      [-6, -267, 6, 10, 5],
      [-4, -231, 6, 3, 3],
      [-21, -177, 2, 5, 3],
      [-13, -165, 7, 8, 7],
      [24, -228, 8, 8, 6],
      [37, -200, 7, 5, 4],
      [47, -184, 8, 10, 8],
      [68, -234, 15, 9, 13],
      [81, -192, 7, 11, 8],
      [54, -278, 18, 9, 9],
      [22, -307, 19, 12, 13],
      [-12, -319, 11, 8, 9],
    ],
    banks: [
      [-36, -198, 21, 8, 105],
      [-15, -183, 17, 11, 103],
      [-9, -174, 17, 8, 84],
      [19, -183, 16, 10, 105],
      [28, -202, 11, 21, 120],
      [50, -202, 10, 15, 58],
      [-63, -212, 13, 16, 110],
      [-74, -176, 13, 21, 91],
      [-62, -240, 15, 19, 93],
      [-27, -232, 15, 15, 96],
      [-8, -243, 19, 16, 95],
      [12, -226, 16, 12, 88],
      [4, -270, 10, 22, 90],
      [43, -249, 22, 14, 80],
      [67, -221, 20, 20, 88],
      [6, -314, 19, 11, 80],
      [-27, -297, 12, 12, 84],
      [74, -228, 22, 12, 63],
      [-14, -191, 8, 8, 93],
      [-59, -199, 10, 7, 113],
      [-33, -196, 8, 5, 71],
    ],
  },
  {
    label: '溪边',
    box: [-135, -24, -49, 77],
    plots: [
      [-77, 33, -0.34, 17.1, 8.9, 1.36],
      [-70, 43, -0.27, 22, 8.9, 1.52],
      [-81, 51, -0.31, 14.3, 7.4, 1.28],
      [-110, 44, 0.4, 15.2, 7.3, 1.61],
      [-98, 53, 0.33, 13.9, 6.1, 1.41],
      [-114, 19, -0.58, 9.5, 5.7, 1.3],
    ],
    groves: [
      [-114, 14, 8, 11, 6],
      [-124, 37, 6, 6, 4],
      [-68, 16, 7, 9, 5],
      [-62, 39, 6, 12, 5],
      [-91, 53, 4, 9, 5],
      [-107, 34, 4, 5, 3],
      [-75, -8, 5, 10, 3],
    ],
    banks: [
      [-111, 21, 11, 16, 74],
      [-97, 37, 19, 9, 83],
      [-91, 48, 15, 12, 84],
      [-111, 52, 11, 11, 68],
      [-72, 30, 13, 11, 69],
      [-62, 45, 11, 12, 63],
      [-69, 12, 11, 14, 66],
      [-79, -6, 9, 15, 56],
      [-111, -3, 9, 11, 54],
    ],
  },
];
const { sin, cos, hypot, min, max, floor, abs } = Math;
const tau = Math.PI * 2,
  smooth = T.MathUtils.smoothstep;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const polar = (a, r, y = 0) => V(r * cos(a), y, r * sin(a));
function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Work directly on the rendered DSM triangles. An independently sampled plane
// cuts through this hillside where the old stone platforms meet the ramps.
function hillside(scene, ground, box) {
  const [x0, z0, x1, z1] = box;
  const p = [],
    ix = [],
    grid = new Map();
  const key = (x, z) => floor(x / 4) * 1024 + floor(z / 4);
  function triangle(a, b, c) {
    const X = min(p[a], p[b], p[c]),
      Z = min(p[a + 2], p[b + 2], p[c + 2]);
    const xx = max(p[a], p[b], p[c]),
      zz = max(p[a + 2], p[b + 2], p[c + 2]);
    if (X >= x1 || xx <= x0 || Z >= z1 || zz <= z0) return;
    const ux = p[b] - p[a],
      uz = p[b + 2] - p[a + 2],
      vx = p[c] - p[a],
      vz = p[c + 2] - p[a + 2];
    const det = ux * vz - uz * vx;
    if (abs(det) < 0.00001) return;
    if (det < 0) ix.push(a / 3, b / 3, c / 3);
    else ix.push(a / 3, c / 3, b / 3);
    const dx = ((p[b + 1] - p[a + 1]) * vz - (p[c + 1] - p[a + 1]) * uz) / det;
    const dz = ((p[c + 1] - p[a + 1]) * ux - (p[b + 1] - p[a + 1]) * vx) / det;
    const face = { a, ux: ux / det, uz: uz / det, vx: vx / det, vz: vz / det, dx, dz };
    for (let i = floor(X / 4); i <= floor(xx / 4); i++)
      for (let j = floor(Z / 4); j <= floor(zz / 4); j++) {
        const k = i * 1024 + j;
        let q = grid.get(k);
        if (!q) grid.set(k, (q = []));
        q.push(face);
      }
  }
  const points = new Map();
  function vertex(x, y, z, k) {
    let n = points.get(k);
    if (n != null) return n;
    n = p.length;
    points.set(k, n);
    p.push(x, y, z);
    return n;
  }
  const local = (x, z) => vertex(x, ground(x, z), z, 10000000 + (x + 154) * 512 + z + 154);
  for (let x = max(-154, floor(x0 / 2) * 2); x < min(154, x1); x += 2)
    for (let z = max(-154, floor(z0 / 2) * 2); z < min(154, z1); z += 2) {
      const a = local(x, z),
        b = local(x + 2, z),
        c = local(x + 2, z + 2),
        d = local(x, z + 2);
      triangle(a, b, c);
      triangle(c, d, a);
    }
  const g = scene.getObjectByName('真实高程 · 观山村山脊与林地')?.geometry;
  if (g?.index && z0 < -154) {
    const pos = g.attributes.position.array,
      indices = g.index.array;
    const at = (i) => vertex(pos[i], pos[i + 1], pos[i + 2], i);
    for (let k = 0; k < indices.length; k += 3) {
      const a = indices[k] * 3;
      if (pos[a] < x0 - 6 || pos[a] > x1 + 6 || pos[a + 2] < z0 - 6 || pos[a + 2] > z1 + 6) continue;
      triangle(at(a), at(indices[k + 1] * 3), at(indices[k + 2] * 3));
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  function level(x, z) {
    const faces = grid.get(key(x, z));
    if (!faces) return;
    for (const { a, ux, uz, vx, vz, dx, dz } of faces) {
      let u = x - p[a],
        v = z - p[a + 2],
        t = u * vz - v * vx,
        b = ux * v - uz * u;
      if (t < -0.00001 || b < -0.00001 || t + b > 1.00001) continue;
      return { y: p[a + 1] + u * dx + v * dz, slope: hypot(dx, dz) };
    }
  }
  return { geo, level };
}

// Only four bytes per texel. The same planting coordinates control row
// colour, exposed earth between rows, and the shade at each shrub's foot.
function groundCover(scene, geo, area) {
  const [x0, z0, x1, z1] = area.box,
    res = 4,
    w = (x1 - x0) * res,
    h = (z1 - z0) * res;
  const bytes = new Uint8Array(w * h * 4);
  // Reserve alpha for the actual walkable faces. At grazing angles depth
  // precision alone cannot separate a road some centimetres above the turf.
  // Paint its footprint into the ground texture, including stone shoulders.
  for (let k = 3; k < bytes.length; k += 4) bytes[k] = 255;
  for (const mesh of scene.children) {
    if (mesh.material?.name !== 'road' || mesh.isInstancedMesh || !mesh.geometry?.index) continue;
    const p = mesh.geometry.attributes.position.array,
      ix = mesh.geometry.index.array;
    for (let k = 0; k < ix.length; k += 3) {
      const a = ix[k] * 3,
        b = ix[k + 1] * 3,
        c = ix[k + 2] * 3;
      const left = min(p[a], p[b], p[c]),
        right = max(p[a], p[b], p[c]);
      if (right < x0 || left > x1) continue;
      const low = min(p[a + 2], p[b + 2], p[c + 2]),
        high = max(p[a + 2], p[b + 2], p[c + 2]);
      if (high < z0 || low > z1) continue;
      const u = p[b] - p[a],
        v = p[b + 2] - p[a + 2],
        r = p[c] - p[a],
        s = p[c + 2] - p[a + 2];
      const det = u * s - v * r;
      if (abs(det) < 0.00001) continue;
      for (let j = max(0, floor((low - z0) * res)); j <= min(h - 1, (high - z0) * res); j++) {
        const z = z0 + (j + 0.5) / res - p[a + 2];
        for (let i = max(0, floor((left - x0) * res)); i <= min(w - 1, (right - x0) * res); i++) {
          const x = x0 + (i + 0.5) / res - p[a];
          const t = (x * s - z * r) / det,
            f = (u * z - v * x) / det;
          if (t >= 0 && f >= 0 && t + f <= 1) bytes[(j * w + i) * 4 + 3] = 0;
        }
      }
    }
  }
  function stamp(x, z, r, fn) {
    const cx = (x - x0) * res - 0.5,
      cz = (z - z0) * res - 0.5;
    for (let j = max(0, floor(cz - r * res)); j <= min(h - 1, cz + r * res); j++) {
      for (let i = max(0, floor(cx - r * res)); i <= min(w - 1, cx + r * res); i++) {
        fn((i - cx) / res, (j - cz) / res, (j * w + i) * 4);
      }
    }
  }
  function shade(x, z, r, k) {
    stamp(x, z, r, (u, v, i) => {
      const t = (u * u + v * v) / (r * r);
      if (t < 1) bytes[i + 2] = max(bytes[i + 2], floor(k * 255 * (1 - t) ** 2));
    });
  }
  for (const [x, z, a, width, depth, pitch] of area.plots) {
    const C = cos(a),
      S = sin(a);
    stamp(x, z, 0.52 * hypot(width, depth), (dx, dz, i) => {
      let u = dx * C + dz * S,
        v = dz * C - dx * S;
      const edge = min(width * 0.5 - abs(u), depth * 0.5 - abs(v)) + 0.24 * sin(u + 1.35 * v);
      if (edge <= 0) return;
      const row = (v - bend(u)) / pitch;
      const t = 0.5 + 0.5 * cos(row * tau);
      bytes[i] = floor(255 * smooth(edge, 0, 0.36));
      bytes[i + 1] = floor(255 * smooth(t, 0.03, 0.79));
    });
  }
  const mask = new T.DataTexture(bytes, w, h, T.RGBAFormat);
  mask.magFilter = T.LinearFilter;
  mask.minFilter = T.LinearMipmapLinearFilter;
  mask.generateMipmaps = true;
  mask.needsUpdate = true;
  const mat = new T.MeshStandardMaterial({
    transparent: true,
    fog: false,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -1,
    roughness: 0.975,
  });
  mat.name = '旧村田畴';
  mat.customProgramCacheKey = () => 'heritage-cultivation-1';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air, {
      gBeds: { value: mask },
      gGrass: { value: tiles.grass },
      gEarth: { value: tiles.soil },
      gMoss: { value: tiles.moss },
      gExtent: { value: new T.Vector4(x0, z0, x1 - x0, z1 - z0) },
    });
    shader.vertexShader =
      'varying vec3 gSite;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n gSite=position;');
    shader.fragmentShader =
      wetnessGLSL +
      `
    uniform sampler2D gBeds,gGrass,gEarth,gMoss;
    uniform vec4 gExtent;
    uniform float uWet,uHazeDensity;
    uniform vec3 uHorizon;
    varying vec3 gSite;
   ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
     vec2 q=(gSite.xz-gExtent.xy)/gExtent.zw;
     vec2 pad=gExtent.zw*min(q,1.-q);
     float edge=min(pad.x,pad.y);
     if(edge<.05)discard;
     vec4 m=texture2D(gBeds,q);
     vec3 slope=normalize(cross(dFdx(gSite),dFdy(gSite)));
     float steep=1.-smoothstep(.61,.84,abs(slope.y));
     vec2 p=gSite.xz+gSite.y*vec2(.37,.48);
     vec3 blades=texture2D(gGrass,p*.195).rgb;
     float a=texture2D(gMoss,p*.059).g;
     float b=texture2D(gGrass,p.yx*.087).g;
     float c=texture2D(gEarth,p*.061).r;
     float wet=surfaceWater(gSite,uWet);
     float shade=clamp(.85*a+.75*b+.51*c,.0,1.);
     vec3 grass=mix(vec3(.009,.041,.014),vec3(.09,.173,.042),shade);
     grass*=.43+1.26*blades.g+vec3(.81,.49,.18)*a;
     grass*=.68+1.46*texture2D(gMoss,p*.22).r;
     vec3 loam=vec3(.115,.093,.049)*(.42+1.88*c);
     vec3 crop=mix(vec3(.021,.063,.018),vec3(.087,.168,.026),min(1.,a+c+.1))*(.53+1.44*blades.g);
     float ridge=smoothstep(.08,.95,m.g+.56*(b-c));
     m.r*=clamp(.79+.78*(a-b),.33,1.)*(1.-steep);
     grass=mix(grass,loam,steep*smoothstep(.13,.38,c-b));
     vec3 gardenRGB=mix(loam,crop,ridge);
     diffuseColor.rgb=mix(grass,gardenRGB,m.r)*(1.-.67*m.b)*(1.-.24*wet);
     diffuseColor.a=smoothstep(.15,.97,m.a)*smoothstep(.2,11.,edge+3.5*(a-b))*mix(clamp(.73+.41*(a+b-c),.52,.96),.968,m.r);
    `,
        )
        .replace(
          '#include <fog_fragment>',
          `
          float haze=1.-exp(-uHazeDensity*max(0.,distance(gSite,cameraPosition)-76.));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,uHorizon*vec3(.76,.854,.91),haze);
        `,
        )
        .replace(
          '#include <aomap_fragment>',
          `#include <aomap_fragment>
     reflectedLight.directDiffuse*=cloudTransmission(gSite);
    `,
        );
  };
  const carpet = new T.Mesh(geo, mat);
  carpet.name = area.label + ' · 顺坡畦田';
  carpet.raycast = () => {};
  carpet.receiveShadow = true;
  carpet.renderOrder = -3;
  carpet.matrixAutoUpdate = false;
  scene.add(carpet);
  return shade;
}
function bend(u) {
  return 0.0021 * u * u + 0.11 * sin(0.53 * u);
}
// Leaves and herb blades follow individual regions of the scanned textures.
// Two cross sections bend each shoot away from its woody attachment.
const herbs = [
  [
    [22, 494, 8],
    [28, 188, 15],
    [34, 72, 9],
  ],
  [
    [81, 411, 7],
    [90, 160, 11],
    [103, 117, 8],
  ],
  [
    [190, 373, 9],
    [203, 194, 10],
    [201, 126, 8],
  ],
  [
    [353, 459, 8],
    [345, 163, 8],
    [350, 119, 9],
  ],
  [
    [482, 497, 8],
    [476, 222, 15],
    [479, 73, 9],
  ],
];
const vegetables = [
  [
    [47, 205, 41],
    [47, 110, 41],
    [46, 5, 41],
  ],
  [
    [140, 196, 47],
    [139, 95, 47],
    [140, 6, 47],
  ],
  [
    [211, 182, 35],
    [211, 100, 35],
    [209, 16, 35],
  ],
  [
    [305, 182, 38],
    [305, 100, 38],
    [297, 20, 38],
  ],
  [
    [384, 210, 38],
    [384, 104, 38],
    [362, 4, 38],
  ],
];
function shape(kind, seed) {
  const rand = rng(seed),
    range = (a, b) => a + (b - a) * rand(),
    pos = [],
    uv = [],
    color = [],
    index = [];
  const woody = kind === 'bark',
    tree = woody || kind === 'canopy',
    grass = kind === 'grass',
    veg = kind === 'crop';
  function point(p, u, v, t) {
    pos.push(p.x, p.y, p.z);
    uv.push(u, v);
    color.push(t, t, t);
  }
  function join(a, b, c, d) {
    index.push(a, b, c, c, d, a);
  }
  function wood(o, e, r, t, n) {
    if (!woody) return;
    const axis = e.clone().sub(o).normalize();
    const tangent = axis
      .clone()
      .cross(V(1, 0, 0))
      .normalize();
    const len = e.distanceTo(o);
    for (let j = 0; j <= n; j++) {
      const q = tangent.clone().applyAxisAngle(axis, (j * tau) / n);
      point(o.clone().addScaledVector(q, r), j / n, 0, 0.57);
      point(e.clone().addScaledVector(q, t), j / n, len * 3, 0.88);
      const i = pos.length / 3 - 1;
      if (j) join(i - 3, i - 1, i, i - 2);
    }
  }
  function shoot(o, a, r, y, w, tone, bank) {
    const k = floor(rand() * 16),
      twist = range(-0.6, 0.6),
      atlas = veg ? vegetables[k % 5] : grass ? herbs[k % 5] : null;
    if (woody) return;
    for (let j = 0; j < 3; j++) {
      const t = j * 0.5,
        f = grass ? t * t : veg ? t * t * 0.46 + 0.54 * t : t;
      const centre = o
        .clone()
        .add(polar(a, r * f, y * t + sin(t * Math.PI) * (grass ? 0.18 : veg ? 0.146 : 0.064) * r));
      for (const s of [-1, 1]) {
        const W = s * w * (atlas ? 1 : j === 0 ? 0.42 : 1);
        const p = centre.clone().add(polar(a + Math.PI * 0.5 + t * twist, W * cos(bank), W * sin(bank)));
        let u = ((k % 8) + 0.5 + 0.5 * s) / 8,
          v = 1 - (floor(k / 8) + 1 - t) / 2;
        if (atlas) {
          const [x, z, h] = atlas[j];
          u = (x + s * h) / 512;
          v = 1 - z / 512;
        }
        point(p, u, v, tone * (0.46 + 0.76 * t));
      }
      const i = pos.length / 3 - 1;
      if (j) join(i - 3, i - 2, i, i - 1);
    }
  }
  if (tree) {
    const foot = V(0, -0.116, 0),
      fork = V(0.047, 0.32, -0.006),
      head = V(-0.032, 0.705, 0.06);
    wood(foot, fork, 0.029, 0.021, 8);
    wood(fork, head, 0.022, 0.004, 6);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.399 + rand() * 0.34,
        f = i / 15;
      const o = fork.clone().lerp(head, f),
        p = o.clone().add(polar(a, range(0.098, 0.249) * (1 - 0.69 * f), range(0.045, 0.164)));
      wood(o, p, 0.01, 0.002, 4);
      for (let j = 0; j < 11; j++) {
        const b = j * 2.399 + rand() * 0.64;
        shoot(
          p,
          b,
          range(0.061, 0.243),
          range(-0.079, 0.259),
          range(0.064, 0.097),
          0.86 + 0.24 * f,
          range(-1.41, 1.41),
        );
      }
    }
  } else {
    const n = grass ? 9 : veg ? 8 : 17;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + rand() * 0.19,
        t = i / n;
      shoot(
        polar(a, range(0, grass ? 0.29 : 0.05), -0.052),
        a,
        (1 - t) * range(0.53, 0.98),
        (0.23 + t * 0.64) * range(0.81, 1.38),
        grass ? 0.042 : veg ? 0.184 : range(0.211, 0.37),
        range(0.71, 1.23),
        range(-0.67, 0.72),
      );
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function style(kind) {
  const bark = kind === 'bark',
    key = bark
      ? 'bark'
      : kind === 'grass'
        ? 'grass_medium_02'
        : kind === 'crop'
          ? 'sapling-leaves'
          : 'plant-shoots';
  const opts = {
    map: tiles[key],
    alphaMap: tiles[key + '-alpha'] ?? null,
    side: T.DoubleSide,
    alphaTest: bark ? 0 : 0.295,
  };
  const mat = new T.MeshStandardMaterial({
    ...opts,
    fog: false,
    normalMap: tiles[key + '-n'] ?? null,
    normalScale: new T.Vector2(0.72, 0.72),
    vertexColors: true,
    roughness: 0.82,
  });
  mat.name = '畦边 · ' + kind;
  const depth = new T.MeshDepthMaterial({ ...opts, depthPacking: T.RGBADepthPacking });
  for (const m of [mat, depth]) {
    m.customProgramCacheKey = () => kind + '-terraces-' + (m === depth);
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, air);
      const force = kind === 'canopy' || bark ? 0.013 : kind === 'grass' ? 0.116 : 0.057;
      shader.vertexShader =
        gustGLSL +
        'varying vec3 gPos;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
     #include <begin_vertex>
     mat3 basis=mat3(instanceMatrix);
     gPos=instanceMatrix[3].xyz+basis*position;
     float weight=smoothstep(.01,.91,position.y);
     vec3 wind=flutter(gPos,length(basis[1])*weight*${force},${bark ? '0.' : '.014*weight'});
     vec3 sq=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
     transformed+=transpose(basis)*wind/max(sq,vec3(.001));
    `,
        );
      if (m === depth) return;
      shader.fragmentShader =
        wetnessGLSL +
        'uniform float uWet,uSunPower,uHazeDensity; uniform vec3 uHorizon; varying vec3 gPos;\n' +
        shader.fragmentShader
          .replace(
            '#include <fog_fragment>',
            `float haze=1.-exp(-uHazeDensity*max(0.,distance(gPos,cameraPosition)-76.));
             gl_FragColor.rgb=mix(gl_FragColor.rgb,uHorizon*vec3(.76,.854,.91),haze);`,
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
      float wet=surfaceWater(gPos,uWet);
      diffuseColor.rgb*=1.-.24*wet;`,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
      roughnessFactor*=1.-.28*wet;`,
          )
          .replace(
            '#include <aomap_fragment>',
            `#include <aomap_fragment>
      float cloud=cloudTransmission(gPos);
      reflectedLight.directDiffuse*=cloud;
      reflectedLight.directSpecular*=cloud;
      ${bark ? '' : 'reflectedLight.indirectDiffuse+=.15*diffuseColor.rgb*cloud*uSunPower;'}`,
          );
    };
  }
  return { mat, depth };
}

export function plantHeritage({ scene, ground, terrain }) {
  const exclude = (x, z) => roadOccupied(x, z, 0.28) || terrain.isBlocked(x, z) ||
    schoolOccupied(x, z, 0.38) || courtOccupied(x, z, 0.38);
  if (!tiles.grass || !tiles['plant-shoots'] || !tiles.soil || !tiles.moss) {
    finishCanola(exclude);
    return () => {};
  }
  const damage=vegetationDamage(scene),templates = new Map(),
    batches = [];
  for (const area of areas) {
    const hill = area === areas[0],
      rand = rng(hill ? 13692 : 91245),
      range = (a, b) => a + (b - a) * rand();
    const { geo, level } = hillside(scene, ground, area.box);
    const shade = groundCover(scene, geo, area);
    const groups = { bark: [], canopy: [], bush: [], grass: [], crop: [] };
    const trees = [],treeInstances=new Map();
    const clear = (x, z, r) =>
      !heritageOccupied(x, z, r) &&
      !roadOccupied(x, z, r) &&
      (hill || (!schoolOccupied(x, z, r) && !courtOccupied(x, z, r))) &&
      !terrain.isBlocked(x, z);
    function add(type, x, z, h, spread = 1, light = 1) {
      const tree = type === 'canopy',
        bush = type === 'bush',
        crop = type === 'crop';
      const margin = tree ? h * 0.53 + 0.57 : bush ? h * 0.67 + 0.22 : crop ? 0.63 : 0.24;
      const foot = level(x, z);
      if (!foot || foot.slope > (tree ? 1.38 : crop ? 0.97 : 2.22) || !clear(x, z, margin)) return;
      if (tree) {
        if (trees.some(([u, v, r]) => (x - u) ** 2 + (z - v) ** 2 < ((r + h) * 0.286) ** 2)) return;
        trees.push([x, z, h]);
      }
      const scale = h * spread;
      const mat = new T.Matrix4()
        .makeRotationY(rand() * tau)
        .scale(V(range(0.81, 1.19) * scale, h, range(0.78, 1.22) * scale));
      mat.setPosition(x, foot.y - 0.021 * h, z);
      const t = range(-0.11, 0.12);
      const color = tree
        ? new T.Color(0.5 + t, 0.87 + t, 0.74 - t)
        : bush
          ? new T.Color(0.66 + t, 1.05 + t, 0.72 - t)
          : crop
            ? new T.Color(0.69 + t, 1.26 + t, 0.84 - t)
            : new T.Color(0.9 + t, 1.23 + t, 0.89 - t);
      groups[type].push([mat, color.multiplyScalar(light * range(0.72, 1.2))]);
      if (tree){
        groups.bark.push([mat, new T.Color(0.89, 0.99, 1.01)]);
        const slots=[];
        treeInstances.set(mat,slots);
        damage.add({x,y:mat.elements[13],z,h,pose:fallInstances(mat,slots,.9)});
      }else if(type!=='bark'){
        damage.addLow(bush?'shrub':type,x,mat.elements[13],z,h,scale*.62);
      }
      shade(x, z, (tree ? 0.53 : 0.98) * scale, tree ? 0.92 : bush ? 0.84 : 0.58);
    }
    for (const [cx, cz, rx, rz, n] of area.groves) {
      for (let i = 0; i < n * 2; i++) {
        const a = i * 2.4 + rand(),
          r = Math.sqrt(rand()),
          x = cx + rx * r * cos(a),
          z = cz + rz * r * sin(a);
        const height = hill ? range(3.35, 7.68) : range(2.73, 5.68);
        add('canopy', x, z, height, range(0.93, 1.25));
      }
    }
    for (const [cx, cz, a, width, depth, pitch] of area.plots) {
      const c = cos(a),
        s = sin(a),
        length = floor((depth * 0.46) / pitch);
      // Follow the same wavering contour as the soil mask, down to the
      // surveyed triangles. The shorter plants remain below the flower heads.
      const rx = (width * abs(c) + depth * abs(s)) * 0.5 + 0.25;
      const rz = (depth * abs(c) + width * abs(s)) * 0.5 + 0.25;
      sowCanola(cx - rx, cz - rz, cx + rx, cz + rz, sin(cx * 3.09 + cz), (x, z) => {
        const u = (x - cx) * c + (z - cz) * s, v = (z - cz) * c - (x - cx) * s;
        const edge = min(width * 0.5 - abs(u), depth * 0.5 - abs(v)) + 0.24 * sin(u + 1.35 * v);
        if (edge < 0.12 || heritageOccupied(x, z, 0.56)) return;
        const foot = level(x, z);
        if (!foot || foot.slope > 0.97 || !clear(x, z, 0.34)) return;
        shade(x, z, 0.36, 0.66);
        return foot.y;
      });
      for (let row = -length; row <= length; row++) {
        const color = range(0.69, 1.21),
          size = range(0.285, 0.493),
          gap = range(0.58, 0.92);
        for (let u = -width * 0.5 + 0.53; u < width * 0.5 - 0.44; u += gap) {
          if (rand() < 0.114) continue;
          const v = row * pitch + bend(u) + range(-0.095, 0.095);
          add('crop', cx + u * c - v * s, cz + v * c + u * s, size * range(0.76, 1.2), 1.11, color);
        }
      }
    }
    for (const [cx, cz, rx, rz, n] of area.banks) {
      for (let i = 0; i < n; i++) {
        const a = rand() * tau,
          r = Math.sqrt(rand()),
          x = cx + rx * r * cos(a),
          z = cz + rz * r * sin(a);
        if (
          i % 3 &&
          area.plots.some(
            ([X, Z, a, w, d]) =>
              abs((x - X) * cos(a) + (z - Z) * sin(a)) < w * 0.5 &&
              abs((z - Z) * cos(a) - (x - X) * sin(a)) < d * 0.5,
          )
        )
          continue;
        const k = sin(x * 0.67 + z * 0.31) + cos(z * 0.77 - x * 0.49);
        if (k > -0.77) add('bush', x, z, (1.03 + 0.28 * k) * range(0.75, 2.02), range(0.98, 1.37));
        for (let j = 0; j < 2; j++)
          add('grass', x + range(-1, 1), z + range(-1, 1), range(0.26, 0.71), range(0.86, 1.36));
      }
    }
    // Tufts growing just outside the track and stream edges.
    const [x0, z0, x1, z1] = area.box;
    for (let i = 0; i < (hill ? 4600 : 1300); i++) {
      const x = range(x0 + 6, x1 - 6),
        z = range(z0 + 5, z1 - 5);
      if (!(hill ? roadOccupied(x, z, 1.63) : schoolOccupied(x, z, 1.38))) continue;
      add('grass', x, z, range(0.21, 0.68), 1.28);
      if (i % 2) add('bush', x, z, range(0.4, 1.19));
    }
    // Trailing growth forms intermittent banks below the paved aprons.
    // Lower shoots share the patch, but have their own rooted coordinates.
    if (hill) {
      const count = groups.bush.length;
      for (let i = 0; i < count; i += 2) {
        const e = groups.bush[i][0].elements;
        if (e[12] < -68 || e[12] > 39 || e[14] < -232 || e[14] > -161) continue;
        const a = rand() * tau,
          r = range(0.68, 1.24);
        add('bush', e[12] + r * cos(a), e[14] + r * sin(a), range(0.78, 1.14), 1.18, 0.76);
      }
    }
    for (const [kind, plants] of Object.entries(groups)) {
      if (!plants.length) continue;
      if (kind!=='bark') recordPlant('heritage-'+kind,plants.length);
      if (!templates.has(kind)) templates.set(kind, { g: shape(kind, 4819), ...style(kind) });
      const { g, mat, depth } = templates.get(kind);
      const mesh = new T.InstancedMesh(g, mat, plants.length);
      for (const [i, [matrix, color]] of plants.entries()) {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color);
        treeInstances.get(matrix)?.push({mesh,index:i});
      }
      mesh.name = area.label + ' · ' + kind;
      mesh.customDepthMaterial = depth;
      mesh.matrixAutoUpdate = false;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius += 0.9;
      mesh.raycast = () => {};
      scene.add(mesh);
      const limit = kind === 'grass' ? 34 : kind === 'crop' ? 66 : kind === 'bush' ? 157 : 0;
      if (limit) {
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        mesh.instanceColor.setUsage(T.DynamicDrawUsage);
      }
      batches.push({ mesh, limit, plants: limit ? plants : null });
    }
  }
  finishCanola(exclude);
  // Below the size of a few pixels the planting mask already carries the
  // rows and foot shade. Only upload the herb instances close to the viewer.
  const last = V(Infinity, Infinity, Infinity);
  return (t, camera) => {
    if (!camera) return;
    const p = camera.position;
    if (last.distanceToSquared(p) < 1.96) return;
    last.copy(p);
    for (const { mesh, limit, plants } of batches) {
      const dist = mesh.boundingSphere.distanceToPoint(p);
      mesh.visible = dist < (limit || 364);
      mesh.castShadow = dist < 34;
      if (!mesh.visible || !limit) continue;
      let n = 0;
      const mm = mesh.instanceMatrix,
        cc = mesh.instanceColor;
      for (let i = 0; i < plants.length; i++) {
        const record = plants[i],
          e = record[0].elements;
        const d2 = (e[12] - p.x) ** 2 + (e[13] - p.y) ** 2 + (e[14] - p.z) ** 2;
        if (d2 >= limit * limit) continue;
        const k = 1 - smooth(d2, 0.51 * limit * limit, limit * limit);
        if (k < 0.067) continue;
        const start = 16 * n;
        mm.array.set(e, start);
        if (k < 1) for (let j = 0; j < 12; j++) mm.array[start + j] *= k;
        mesh.setColorAt(n++, record[1]);
      }
      mesh.count = n;
      mesh.visible = !!n;
      if (n)
        for (const attr of [mm, cc]) {
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, n * attr.itemSize);
          attr.needsUpdate = true;
        }
    }
  };
}
