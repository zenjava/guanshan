import { erlangStance } from './erlang-stance.js';
import { sampleForm, erlangSpear } from '../../equipment/domain/forms.js';
import * as T from 'three';
import { tiles } from '../../../world/graphics/surfaces.js';
import { characterAppearance } from '../../characters/rendering/character-appearance.js';
import { sculptHead } from './walker-head.js';
import { oceanCrawl } from './ocean-crawl.js';
import { swordRider } from './sword-rider.js';
import { runFoot, sideStep } from '../domain/body-motion.js';
import { crawlStroke, runBlend, strideLength } from '../domain/ground-gait.js';

const { sin, cos, PI, pow, abs, sqrt, atan2, acos } = Math;
const { smoothstep, clamp, lerp } = T.MathUtils;
const sides = [-1, 1],
  tau = PI * 2,
  hipY = 0.927,
  ankleY = 0.083,
  thighLength = 0.426,
  shinLength = hipY - thighLength - ankleY;
const skin = 0xc18764,
  shirt = 0x95aeb5,
  fold = 0x637e86,
  hem = 0xb6c6c5;
const denim = 0x293744,
  seam = 0x4c5860,
  leather = 0x653b23,
  pack = 0xad6940,
  strap = 0x493322,
  brass = 0xc59b62;

// Small seamless cross-woven canvas pattern. All clothing uses metric UVs.
function woven() {
  const n = 128,
    pixels = new Uint8Array(n * n * 4);
  let seed = 14327;
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      y = Math.floor(i / n);
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const tone =
      205 + 17 * sin((x * PI) / 2) * cos((y * PI) / 2) + 11 * cos((y * PI) / 2) + 29 * (seed / 4294967296);
    pixels[4 * i] = pixels[4 * i + 1] = pixels[4 * i + 2] = Math.min(255, tone);
    pixels[4 * i + 3] = 255;
  }
  const map = new T.DataTexture(pixels, n, n);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

// One skinned mesh. Profile rings describe the fitted garments and anatomical
// sections; neighbouring bones share skin weights across each joint.
export function buildVisitor(outfit = walkingOutfit) {
  const bones = [],
    positions = [],
    colors = [],
    uvs = [],
    boneId = [],
    weights = [],
    seamPairs = [],
    batches = [[], [], [], [], [], []];
  const Vec = (x, y, z) => new T.Vector3(x, y, z);
  const c = new T.Color();
  function bone(parent, name, x, y, z = 0) {
    const q = new T.Bone();
    q.name = name;
    q.userData.home = Vec(x, y, z);
    q.position.copy(q.userData.home);
    if (parent) {
      parent.add(q);
      q.position.sub(parent.userData.home);
    }
    q.userData.id = bones.length;
    bones.push(q);
    return q;
  }
  function point(x, y, z, bind, col, ao, u, v) {
    positions.push(x, y, z);
    c.setHex(col).multiplyScalar(ao);
    colors.push(c.r, c.g, c.b);
    uvs.push(u * 6.5, v * 6.5);
    const q = typeof bind === 'function' ? bind(x, y, z) : bind;
    if (Array.isArray(q)) {
      boneId.push(q[0].userData.id, q[1].userData.id, 0, 0);
      weights.push(1 - q[2], q[2], 0, 0);
    } else {
      boneId.push(q.userData.id, 0, 0, 0);
      weights.push(1, 0, 0, 0);
    }
  }
  function connect(n, m, mat = 0, reverse = false) {
    const start = positions.length / 3 - (n + 1) * m,
      g = batches[mat];
    for (let j = 1; j < m; j++)
      for (let i = 0; i < n; i++) {
        const a = start + (j - 1) * (n + 1) + i,
          b = a + n + 1;
        if (reverse) g.push(a, b, a + 1, b, b + 1, a + 1);
        else g.push(a, a + 1, b, b, a + 1, b + 1);
      }
  }
  // Rows are [height, half width, half depth, forward, lateral, ambient].
  function profile(bind, col, rows, options = {}) {
    const { n = 24, x = 0, z = 0, mat = 0, power = 1, folds = 0, warp, reverse = false } = options;
    const signed = (t) => Math.sign(t) * pow(abs(t), power);
    let maxR = 0,
      distance = 0,
      last;
    for (const row of rows) maxR = Math.max(maxR, row[1], row[2]);
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j],
        [y, w, d, offset = 0, side = 0, ao = 1] = row;
      if (last) distance += Math.hypot(y - last[0], w - last[1], d - last[2]);
      last = row;
      const first = positions.length / 3;
      seamPairs.push(first, first + n);
      for (let i = 0; i <= n; i++) {
        const t = i === n ? 0 : (tau * i) / n,
          s = sin(t),
          f = cos(t);
        const wrinkle =
          folds * (0.54 * sin(6 * t + y * 7) + 0.21 * sin(13 * t - y * 3) + 0.25 * sin(9 * t + y * 37));
        const u = {
          x: x + side + signed(s) * w * (1 + wrinkle),
          y,
          z: z + offset + signed(f) * d * (1 + wrinkle * 0.88),
          ao: ao * (1 + wrinkle),
        };
        if (warp) warp(u, s, f, t, j);
        point(u.x, u.y, u.z, bind, col, u.ao, (i / n) * tau * maxR, distance);
      }
    }
    connect(n, rows.length, mat, reverse);
  }
  function egg(bind, col, x, y, z, w, h, d, mat = 1, n = 12, m = 8) {
    const rows = [];
    for (let i = 0; i <= m; i++) {
      const t = (i / m - 0.5) * PI;
      rows.push([y + h * sin(t), w * cos(t), d * cos(t), 0, 0, 0.88 + 0.12 * sin(t)]);
    }
    profile(bind, col, rows, { x, z, n, mat });
  }
  function cord(bind, col, path, r, mat = 1, n = 7) {
    const curve = new T.CatmullRomCurve3(path.map((p) => Vec(...p)));
    const m = (path.length - 1) * 3;
    const g = new T.TubeGeometry(curve, m, r, n, false);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) point(p.getX(i), p.getY(i), p.getZ(i), bind, col, 1, 0, 0);
    connect(n, m + 1, mat);
    g.dispose();
  }
  function blend(low, high, start, end) {
    return (x, y) => [low, high, smoothstep(y, start, end)];
  }
  const hips = bone(null, 'Pelvis', 0, hipY);
  const torso = bone(hips, 'Spine', 0, 1.005);
  const chest = bone(torso, 'Chest', 0, 1.216);
  const neck = bone(chest, 'Neck', 0, 1.438);
  const head = bone(neck, 'Head', 0, 1.527);
  const bag = bone(chest, 'Rucksack', 0, 1.397, -0.106);
  const limbs = [];
  const tails = bone(torso, 'Shirt tail', 0, 1.039);
  const hemFront = bone(torso, 'Shirt front', 0, 1.04);
  const upperTrunk = blend(torso, chest, 1.075, 1.305);
  const trunk = (x, y, z) =>
    y < 1.05
      ? [
          torso,
          z >= 0 ? hemFront : tails,
          (1 - smoothstep(y, 0.915, 1.044)) * smoothstep(abs(z), 0.005, 0.083),
        ]
      : upperTrunk(x, y, z);
  // Both outfits author the same bind pose. A sport-specific outfit can bind
  // independent finger chains without changing the walker's skeleton or gait.
  const headPoint = outfit({
    hips, torso, chest, neck, head, bag, limbs, tails, hemFront, trunk,
    bone, blend, profile, cord, egg, point, connect,
  }) || point;
  const faceMap = tiles['walker-skin'] || null;
  sculptHead({ head, point: headPoint, connect, positions, seamPairs, hasSkin: !!faceMap });
  const g = new T.BufferGeometry();
  for (const [name, array, count] of [
    ['position', positions, 3],
    ['color', colors, 3],
    ['uv', uvs, 2],
    ['skinWeight', weights, 4],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(array, count));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(boneId, 4));
  g.setIndex(batches.flat());
  g.computeVertexNormals();
  // The UVs split at the middle of every profile. Share the shading normal,
  // otherwise the front of the face and boots show a vertical crease.
  const normal = g.attributes.normal,
    na = new T.Vector3(),
    nb = new T.Vector3();
  for (let i = 0; i < seamPairs.length; i += 2) {
    const a = seamPairs[i],
      b = seamPairs[i + 1];
    na.fromBufferAttribute(normal, a).add(nb.fromBufferAttribute(normal, b));
    if (na.lengthSq() < 1e-8) continue;
    na.normalize();
    normal.setXYZ(a, na.x, na.y, na.z);
    normal.setXYZ(b, na.x, na.y, na.z);
  }
  let start = 0;
  batches.forEach((batch, i) => {
    g.addGroup(start, batch.length, i);
    start += batch.length;
  });
  const map = woven();
  const materials = [
    { map, roughness: 0.92, bumpMap: map, bumpScale: 0.0021 },
    { roughness: 0.68 },
    { metalness: 0.61, roughness: 0.41 },
    { map: faceMap, roughness: 0.72 },
    { map: faceMap, roughness: 0.21 },
    { roughness: 0.78 },
  ].map((options) => new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, ...options }));
  const mesh = new T.SkinnedMesh(g, materials);
  mesh.name = '观山 · 徒步访客';
  mesh.frustumCulled = false;
  mesh.add(hips);
  mesh.bind(new T.Skeleton(bones));
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, hips, torso, chest, bag, neck, head, limbs, tails, hemFront };
}

export function walkingOutfit({ hips, chest, neck, bag, limbs, trunk, webbing=trunk, bone, blend, profile, cord, egg }) {
  profile(
    hips,
    denim,
    [
      [0.851, 0.069, 0.059],
      [0.864, 0.102, 0.076, -0.009],
      [0.898, 0.128, 0.086, -0.009],
      [0.95, 0.143, 0.092, -0.006],
      [1.01, 0.136, 0.091],
      [1.014, 0, 0],
    ],
    { power: 0.9, folds: 0.016 },
  );
  // Shirt tails and the weight of the fabric across shoulder blades.
  profile(
    trunk,
    shirt,
    [
      [0.911, 0.146, 0.103, -0.006, 0, 0.62],
      [0.915, 0.175, 0.133, -0.003],
      [0.921, 0.175, 0.134, -0.003],
      [0.941, 0.173, 0.131, -0.002],
      [0.976, 0.165, 0.12],
      [0.995, 0.163, 0.116],
      [1.004, 0.157, 0.106, 0, 0, 0.84],
      [1.017, 0.166, 0.111],
      [1.042, 0.155, 0.105],
      [1.063, 0.156, 0.107],
      [1.086, 0.147, 0.102, 0, 0, 0.91],
      [1.122, 0.15, 0.108],
      [1.16, 0.153, 0.108],
      [1.206, 0.162, 0.117],
      [1.267, 0.179, 0.128, 0.003],
      [1.305, 0.189, 0.128, 0.004],
      [1.341, 0.197, 0.12, 0.003],
      [1.388, 0.207, 0.105],
      [1.413, 0.208, 0.091],
      [1.431, 0.186, 0.08],
      [1.448, 0.13, 0.072],
      [1.46, 0.076, 0.065, 0, 0, 0.7],
      [1.461, 0.002, 0.003],
    ],
    {
      n: 40,
      folds: 0.044,
      power: 0.9,
      warp(u, s, f, t, j) {
        u.y +=
          0.007 * sin(3 * t + 12 * u.y) * Math.exp(-abs(u.y - 1.01) * 8) -
          0.012 * f * f * (1 - smoothstep(u.y, 0.94, 1.05));
        u.ao *= 1 - 0.13 * pow(abs(s), 7) - 0.14 * smoothstep(u.y, 1.36, 1.48);
        if (j < 4) u.x += 0.005 * s * (1 - f * f);
      },
    },
  );
  profile(
    neck,
    skin,
    [
      [1.393, 0.064, 0.071],
      [1.451, 0.062, 0.064],
      [1.493, 0.053, 0.056, 0.005, 0, 0.74],
      [1.534, 0.053, 0.057, 0.012, 0, 0.45],
      [1.57, 0.046, 0.048, 0.016],
    ],
    { mat: 1 },
  );
  profile(
    chest,
    fold,
    [
      [1.411, 0.094, 0.082],
      [1.416, 0.096, 0.085],
      [1.459, 0.076, 0.078],
      [1.48, 0.073, 0.071],
      [1.483, 0.069, 0.066],
    ],
    {
      warp(u, s, f) {
        u.y -= 0.037 * Math.max(0, f) ** 3;
      },
    },
  );
  for (const s of sides) {
    // Narrow topstitching follows the turned edge of the band collar.
    const trim = [];
    for (let i = 0; i <= 15; i++) {
      const angle = (i * PI) / 15;
      trim.push([
        s * 0.06935 * sin(angle),
        1.482 - 0.037 * Math.max(0, cos(angle)) ** 3,
        0.06635 * cos(angle),
      ]);
    }
    cord(chest, hem, trim, 0.00135, 0, 5);
    cord(
      trunk,
      fold,
      [
        [s * 0.009, 0.932, 0.117],
        [s * 0.009, 1.05, 0.11],
        [s * 0.009, 1.16, 0.114],
        [s * 0.009, 1.292, 0.135],
        [s * 0.009, 1.361, 0.124],
      ],
      0.0025,
      0,
    );
  }
  for (let i = 0; i < 6; i++) {
    const y = 1.327 - 0.073 * i;
    egg(trunk, 0xe2d9c1, 0, y, y > 1.208 ? 0.136 : 0.114, 0.0056, 0.0056, 0.003, 1, 8, 5);
  }
  for (const s of sides) {
    const x = 0.092 * s,
      leg = bone(hips, 'Thigh ' + s, x, hipY),
      shin = bone(leg, 'Calf ' + s, x, hipY - thighLength),
      foot = bone(shin, 'Boot ' + s, x, ankleY);
    const arm = bone(chest, 'Upper arm ' + s, 0.188 * s, 1.382),
      elbow = bone(arm, 'Elbow ' + s, 0.235 * s, 1.098),
      hand = bone(elbow, 'Wrist ' + s, 0.246 * s, 0.85);
    const fingers = bone(hand, 'Knuckles ' + s, 0.245 * s, 0.763),
      tips = bone(fingers, 'Fingertips ' + s, 0.241 * s, 0.734);
    limbs.push({ s, leg, shin, foot, arm, elbow, hand, fingers, tips });
    const pants = (x, y) =>
      y > 0.81 ? [leg, hips, smoothstep(y, 0.81, 0.976)] : [shin, leg, smoothstep(y, 0.434, 0.565)];
    const pantRows = [
      [0.105, 0.058, 0.061],
      [0.115, 0.065, 0.064],
      [0.132, 0.062, 0.064],
      [0.143, 0.055, 0.061, 0, 0, 0.72],
      [0.152, 0.063, 0.068, -0.006],
      [0.168, 0.06, 0.062],
      [0.183, 0.062, 0.061],
      [0.238, 0.058, 0.059, -0.004],
      [0.33, 0.064, 0.074, -0.01],
      [0.388, 0.067, 0.078, -0.011],
      [0.422, 0.063, 0.068],
      [0.454, 0.068, 0.072],
      [0.469, 0.063, 0.069, 0, 0, 0.68],
      [0.485, 0.069, 0.073, 0.003],
      [0.505, 0.068, 0.074, 0.005],
      [0.526, 0.063, 0.066, 0.004, 0, 0.84],
      [0.55, 0.066, 0.073, 0.003],
      [0.603, 0.068, 0.075],
      [0.682, 0.074, 0.081],
      [0.748, 0.081, 0.094],
      [0.808, 0.085, 0.099, -0.003, -s * 0.006],
      [0.857, 0.089, 0.108, -0.01, -s * 0.012],
      [0.894, 0.083, 0.104, -0.01, -s * 0.017],
      [0.931, 0.071, 0.091, -0.008, -s * 0.021],
      [0.944, 0.029, 0.061, -0.008, -s * 0.021],
    ];
    profile(pants, denim, pantRows, {
      x,
      folds: 0.035,
      power: 0.91,
      warp(u, side, f, t, j) {
        const crease = Math.exp(-abs(u.y - 0.48) * 18) + Math.exp(-abs(u.y - 0.15) * 18);
        u.y += 0.011 * sin(2 * t + u.y * 27) * crease;
        u.ao *= 1 - 0.16 * pow(Math.max(-side * s, 0), 3);
      },
    });
    cord(
      pants,
      seam,
      pantRows.slice(1, -2).map(([y, w, d, z = 0, offset = 0]) => [x + offset + w * s, y, z]),
      0.00165,
      0,
      5,
    );
    // Leather hiking shoes, rubber tread, laces and heel tabs.
    const shoe = {
      x,
      power: 0.77,
      mat: 1,
      warp(u, side, f) {
        u.y += Math.max(0, f - 0.58) ** 2 * 0.063;
      },
    };
    profile(
      foot,
      0x26211d,
      [
        [0.001, 0, 0, 0.058],
        [0.002, 0.057, 0.137, 0.058],
        [0.011, 0.063, 0.141, 0.058],
        [0.023, 0.064, 0.142, 0.058],
      ],
      shoe,
    );
    profile(
      foot,
      0xab9274,
      [
        [0.017, 0.064, 0.141, 0.058],
        [0.028, 0.064, 0.14, 0.058],
        [0.034, 0.062, 0.139, 0.058],
      ],
      shoe,
    );
    profile(
      foot,
      leather,
      [
        [0.029, 0.063, 0.138, 0.058],
        [0.047, 0.062, 0.135, 0.057],
        [0.064, 0.058, 0.129, 0.053],
        [0.075, 0.056, 0.107, 0.037],
        [0.087, 0.053, 0.083, 0.023],
        [0.11, 0.054, 0.068, 0.004],
        [0.132, 0.051, 0.057],
        [0.134, 0, 0],
      ],
      shoe,
    );
    cord(
      foot,
      0x402b1b,
      [
        [x, 0.044, -0.08],
        [x, 0.076, -0.074],
        [x, 0.13, -0.061],
        [x, 0.136, -0.057],
      ],
      0.006,
    );
    for (let i = 0; i < 4; i++) {
      const z = 0.105 - 0.016 * i,
        y = 0.098 + 0.0087 * i;
      cord(
        foot,
        0xb89869,
        [
          [x - 0.034, y - 0.016, z + 0.008],
          [x, y + 0.004, z],
          [x + 0.034, y - 0.013, z - 0.005],
        ],
        0.0026,
        1,
        5,
      );
    }
    // Rolled shirt sleeve and forearm.
    const upper = blend(arm, chest, 1.36, 1.449);
    profile(
      upper,
      shirt,
      [
        [1.149, 0.054, 0.06, 0, s * 0.037],
        [1.19, 0.055, 0.061, 0, s * 0.036],
        [1.201, 0.057, 0.065, 0, s * 0.033],
        [1.222, 0.053, 0.06, 0, s * 0.029, 0.73],
        [1.238, 0.058, 0.065, 0, s * 0.026],
        [1.261, 0.059, 0.068, 0, s * 0.021],
        [1.307, 0.061, 0.071, 0, s * 0.012],
        [1.366, 0.068, 0.081],
        [1.393, 0.063, 0.073, 0, -0.006 * s],
        [1.414, 0.057, 0.068, 0, -0.016 * s],
        [1.433, 0.036, 0.048, 0, -0.025 * s],
        [1.435, 0, 0, 0, -0.034 * s],
      ],
      { x: 0.188 * s, folds: 0.04 },
    );
    profile(
      arm,
      hem,
      [
        [1.143, 0.041, 0.045, 0, 0, 0.66],
        [1.15, 0.054, 0.063],
        [1.161, 0.057, 0.064],
        [1.174, 0.056, 0.064],
        [1.179, 0.054, 0.061],
        [1.191, 0.06, 0.066],
        [1.2, 0.06, 0.067],
        [1.206, 0.053, 0.06],
      ],
      {
        x: 0.225 * s,
        folds: 0.044,
        warp(u, a, b, t) {
          u.y += s * 0.007 * a + 0.002 * sin(3 * t);
        },
      },
    );
    const forearm = (x, y) =>
      y < 0.93 ? [hand, elbow, smoothstep(y, 0.82, 0.9)] : [elbow, arm, smoothstep(y, 1.055, 1.14)];
    profile(
      forearm,
      skin,
      [
        [0.828, 0.023, 0.029, 0, 0.246 * s],
        [0.855, 0.024, 0.031, 0, 0.247 * s],
        [0.893, 0.026, 0.032, 0, 0.248 * s],
        [0.967, 0.032, 0.041, 0, 0.246 * s],
        [1.023, 0.041, 0.048, 0, 0.244 * s],
        [1.054, 0.042, 0.047, 0, 0.241 * s],
        [1.083, 0.038, 0.046, 0, 0.236 * s],
        [1.101, 0.037, 0.045, 0, 0.235 * s],
        [1.143, 0.041, 0.047, 0, 0.229 * s, 0.72],
        [1.186, 0.043, 0.047, 0, 0.223 * s, 0.56],
      ],
      { mat: 1, n: 18 },
    );
    profile(
      hand,
      skin,
      [
        [0.747, 0.014, 0.027, -0.007],
        [0.765, 0.022, 0.039, -0.003],
        [0.788, 0.023, 0.043],
        [0.813, 0.023, 0.037, 0.005],
        [0.837, 0.024, 0.032],
        [0.857, 0.023, 0.031],
      ],
      { x: 0.246 * s, mat: 1, n: 16 },
    );
    const curl = (x, y) =>
      y > 0.749 ? [fingers, hand, smoothstep(y, 0.749, 0.778)] : [tips, fingers, smoothstep(y, 0.721, 0.749)];
    for (let j = 0; j < 4; j++) {
      const z = 0.025 - j * 0.018,
        l = [0.068, 0.076, 0.069, 0.055][j];
      cord(
        curl,
        skin,
        [
          [0.246 * s, 0.778, z],
          [0.245 * s, 0.751, z - 0.002],
          [0.235 * s, 0.774 - l * 0.72, z - 0.001],
          [0.222 * s, 0.774 - l, z + 0.004],
        ],
        0.0095 - j * 0.00048,
        1,
        7,
      );
      egg(tips, skin, 0.222 * s, 0.774 - l, z + 0.004, 0.008, 0.008, 0.008, 1, 7, 4);
    }
    cord(
      hand,
      skin,
      [
        [0.238 * s, 0.805, 0.027],
        [0.225 * s, 0.785, 0.044],
        [0.217 * s, 0.765, 0.047],
        [0.212 * s, 0.746, 0.037],
      ],
      0.0115,
    );
    if (s === 1) {
      profile(
        hand,
        strap,
        [
          [0.85, 0.026, 0.033],
          [0.879, 0.026, 0.034],
        ],
        { x: 0.247 * s, mat: 1 },
      );
      egg(hand, brass, 0.271, 0.865, 0, 0.006, 0.018, 0.018, 2);
      egg(hand, 0x172326, 0.276, 0.865, 0, 0.003, 0.014, 0.014);
    }
  }
  // Canvas daypack, gusseted pockets, leather tabs, shoulder webbing and bottle.
  profile(
    bag,
    pack,
    [
      [1.022, 0, 0, -0.172],
      [1.023, 0.115, 0.061, -0.179, 0, 0.648],
      [1.033, 0.134, 0.072, -0.183],
      [1.057, 0.14, 0.082, -0.185],
      [1.114, 0.142, 0.083, -0.186],
      [1.231, 0.141, 0.084, -0.183],
      [1.299, 0.136, 0.081, -0.179],
      [1.366, 0.126, 0.072, -0.171],
      [1.385, 0.113, 0.063, -0.164],
      [1.393, 0.091, 0.052, -0.157],
      [1.402, 0, 0, -0.157],
    ],
    { power: 0.49, n: 36, folds: 0.026 },
  );
  profile(
    bag,
    leather,
    [
      [1.022, 0.096, 0.055, -0.182],
      [1.031, 0.132, 0.072, -0.186],
      [1.056, 0.143, 0.084, -0.185],
      [1.063, 0.143, 0.084, -0.185],
    ],
    { power: 0.5, mat: 1 },
  );
  profile(
    bag,
    0x955631,
    [
      [1.081, 0.088, 0.01, -0.263],
      [1.088, 0.101, 0.027, -0.271],
      [1.099, 0.109, 0.029, -0.274],
      [1.199, 0.108, 0.031, -0.273],
      [1.218, 0.101, 0.028, -0.272],
      [1.225, 0.092, 0.023, -0.268],
      [1.228, 0.082, 0.018, -0.267],
    ],
    { power: 0.48, folds: 0.027 },
  );
  profile(
    bag,
    0xc78350,
    [
      [1.262, 0.128, 0.054, -0.212, 0, 0.6],
      [1.271, 0.142, 0.064, -0.213],
      [1.286, 0.145, 0.065, -0.211],
      [1.33, 0.141, 0.067, -0.203],
      [1.379, 0.129, 0.069, -0.178],
      [1.396, 0.099, 0.063, -0.165],
      [1.403, 0.014, 0.023, -0.146],
    ],
    {
      power: 0.5,
      folds: 0.02,
      warp(u, s, f, t, j) {
        u.y += 0.021 * s * s * (1 - j / 6);
      },
    },
  );
  cord(
    bag,
    strap,
    [
      [-0.053, 1.395, -0.156],
      [-0.043, 1.432, -0.15],
      [0, 1.436, -0.151],
      [0.043, 1.432, -0.15],
      [0.053, 1.395, -0.156],
    ],
    0.007,
  );
  cord(
    bag,
    0x513624,
    [
      [-0.106, 1.175, -0.287],
      [-0.097, 1.2, -0.303],
      [0, 1.2, -0.306],
      [0.097, 1.2, -0.303],
      [0.106, 1.175, -0.287],
    ],
    0.0036,
  );
  cord(
    bag,
    brass,
    [
      [0.083, 1.2, -0.307],
      [0.08, 1.178, -0.311],
      [0.076, 1.167, -0.31],
    ],
    0.0033,
    2,
  );
  for (const s of sides) {
    profile(
      bag,
      strap,
      [
        [1.235, 0.007, 0.002, -0.268],
        [1.24, 0.014, 0.004, -0.269],
        [1.295, 0.014, 0.005, -0.274],
        [1.337, 0.014, 0.005, -0.266],
        [1.372, 0.013, 0.005, -0.249],
        [1.39, 0.014, 0.005, -0.215],
      ],
      { x: 0.079 * s, power: 0.53, mat: 1, n: 12 },
    );
    egg(bag, brass, s * 0.079, 1.253, -0.274, 0.006, 0.006, 0.003, 2);
    cord(
      bag,
      brass,
      [
        [s * 0.065, 1.288, -0.281],
        [s * 0.061, 1.299, -0.279],
        [s * 0.079, 1.308, -0.279],
        [s * 0.097, 1.299, -0.279],
        [s * 0.093, 1.288, -0.281],
        [s * 0.065, 1.288, -0.281],
      ],
      0.0026,
      2,
    );
    const path = [
      [s * 0.083, 1.388, -0.157],
      [s * 0.119, 1.442, -0.071],
      [s * 0.124, 1.454, 0.009],
      [s * 0.127, 1.418, 0.072],
      [s * 0.131, 1.315, 0.104],
      [s * 0.143, 1.223, 0.068],
      [s * 0.154, 1.119, 0.006],
      [s * 0.139, 1.09, -0.115],
      [s * 0.122, 1.079, -0.216],
    ];
    for (let i = -1; i <= 1; i++)
      cord(
        webbing,
        i === 0 ? 0x88603d : 0x513626,
        path.map(([x, y, z]) => [x + i * 0.011, y, z]),
        0.0105,
        0,
      );
    profile(
      bag,
      0x98603f,
      [
        [1.042, 0.023, 0.036, -0.183],
        [1.056, 0.033, 0.046, -0.183],
        [1.147, 0.031, 0.041, -0.181],
        [1.155, 0.034, 0.042, -0.18],
      ],
      { x: s * 0.14, folds: 0.04 },
    );
  }
  profile(
    bag,
    0x778684,
    [
      [1.122, 0.029, 0.029],
      [1.221, 0.03, 0.03],
      [1.232, 0.026, 0.026],
      [1.242, 0.018, 0.018],
    ],
    { x: 0.14, z: -0.18, mat: 2 },
  );
  profile(
    bag,
    0x312a22,
    [
      [1.236, 0.02, 0.02],
      [1.256, 0.02, 0.02],
      [1.258, 0, 0],
    ],
    { x: 0.14, z: -0.18, mat: 1 },
  );
}

export function contactMap() {
  const n = 64,
    rgba = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const r2 = ((((i % n) + 0.5) / n) * 2 - 1) ** 2 + (((Math.floor(i / n) + 0.5) / n) * 2 - 1) ** 2;
    rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = 255;
    rgba[i * 4 + 3] = Math.round(255 * Math.max(0, 1 - r2) ** 2);
  }
  const tex = new T.DataTexture(rgba, n, n);
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createVisitor(world, weaponSocket = new T.Group(), detailed = true) {
  const rig = buildVisitor();
  const appearance = characterAppearance(rig, detailed);
  const { mesh, hips, torso, chest, bag, neck, head, limbs, tails, hemFront } = rig;
  let palmAge=-1,dragonHands=false;
  function castPalm(id){
    if(id!=='rulai'&&id!=='xianglong')return;
    palmAge=0;
    dragonHands=id==='xianglong';
  }
  // Blend over the current gait. Keep the legs, aiming IK, weapon socket
  // and prone contact points under their normal owners.
  function palmPose(dt,pose){
    if(palmAge<0)return;
    const t=palmAge+=dt,end=dragonHands?1.57:1.13;
    if(t>=end){palmAge=-1;return}
    const armed=pose?.kind&&pose.kind!=='none';
    if(pose?.firstPerson||pose?.prone>.1||pose?.aim>.05||armed&&pose.kind!=='knife')return;
    const blend=smoothstep(t,0,.16)*(1-smoothstep(t,end-.28,end));
    const windup=smoothstep(t,.09,.49)*(1-smoothstep(t,.53,.86));
    const press=smoothstep(t,.61,.868);
    const pulse=2*PI*(t-.13)/.425;
    if(!armed){
      chest.rotation.y+=blend*(dragonHands?.234*cos(pulse):.19*(1-press));
      chest.rotation.x+=blend*(dragonHands?.066:-.152*windup+.19*press);
      neck.rotation.x+=blend*(dragonHands?-.036:-.15*windup+.109*press);
    }
    for(const {s,arm,elbow,hand,fingers,tips} of limbs){
      if(armed&&s<0)continue;
      const extend=dragonHands?.5+.5*s*sin(pulse):s<0?.38:1;
      const lift=dragonHands?-.63-.78*extend:-.74-.58*extend-.91*windup+.24*press;
      arm.rotation.x=lerp(arm.rotation.x,lift,blend);
      arm.rotation.y=lerp(arm.rotation.y,-s*(.15+.14*extend),blend);
      arm.rotation.z=lerp(arm.rotation.z,s*(.57-.40*extend),blend);
      elbow.rotation.x=lerp(elbow.rotation.x,-1.42+1.21*extend,blend);
      hand.rotation.x=lerp(hand.rotation.x,dragonHands?-.74*extend:-.61+.84*press,blend);
      hand.rotation.y=lerp(hand.rotation.y,s*(.6-.21*extend),blend);
      fingers.rotation.z=lerp(fingers.rotation.z,-.21*s*(1-extend),blend);
      tips.rotation.z=lerp(tips.rotation.z,-.11*s*(1-extend),blend);
    }
  }
  // Tuck the front of the shirt above a high knee. It has a separate
  // attachment from the free tail, which can continue fluttering in wind.
  function fitShirt() {
    const bend = Math.max(-limbs[0].leg.rotation.x, -limbs[1].leg.rotation.x) + torso.rotation.x;
    const lift = smoothstep(bend, 0.16, 1.15);
    hemFront.position.set(0, 0.035 + 0.038 * lift, 0.033 * lift);
  }
  const group = new T.Group();
  group.add(mesh, weaponSocket);
  const map = contactMap();
  for (const limb of limbs) {
    const shadow = new T.Mesh(
      new T.PlaneGeometry(0.29, 0.5),
      new T.MeshBasicMaterial({
        color: 0x21150f,
        map,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    shadow.rotation.x = -PI / 2;
    group.add(shadow);
    limb.shadow = shadow;
  }
  let phase = 0,
    stepCount = 0,
    weight = 0,
    run = 0,
    hip = hipY,
    grade = 0,
    landing = 0,
    impactScale = 1,
    clock = 0;
  // In the visitor's local frame +Z points forward and -X points to
  // the visitor's right. Keep the stable socket and the two arm chains in
  // this frame, so a turn never adds a second world-space yaw to an item.
  const upper = new T.Quaternion(),
    forearm = new T.Quaternion(),
    palmQ = new T.Quaternion(),
    basis = new T.Quaternion(),
    inverse = new T.Quaternion(),
    rot = new T.Euler();
  const surface = new T.Quaternion(),
    upAxis = new T.Vector3(0, 1, 0);
  const shoulderLine = new T.Vector3(),
    centre = new T.Vector3(),
    shoulder = new T.Vector3(),
    wrist = new T.Vector3(),
    offset = new T.Vector3(),
    direction = new T.Vector3(),
    pole = new T.Vector3(),
    bend = new T.Vector3(),
    a = new T.Vector3(),
    b = new T.Vector3(),
    target = new T.Vector3();
  const formFrame = new Float32Array(8);
  let thrust;
  const recovery = new Float64Array(4), dodge = new Float64Array(13);
  const handOffset = new T.Vector3(), limit = new T.Vector3();
  // Project the centre of a staff into both reach spheres before solving
  // either arm. This keeps the off hand on the shaft through wide sweeps.
  function constrainGrip(centre, half, limb, angle) {
    const {s, arm, elbow, hand} = limb;
    palmQ.setFromEuler(rot.set(angle,-s*.14,-.07*s,'YXZ'));
    offset.set(-s*.027,-.085,.006).applyQuaternion(palmQ);
    shoulder.copy(arm.position).applyQuaternion(basis).add(shoulderLine).add(offset).addScaledVector(half,-s);
    limit.subVectors(centre, shoulder);
    const span = elbow.position.length()+hand.position.length()-.001;
    if (limit.lengthSq()>span*span) centre.copy(shoulder).add(limit.setLength(span));
  }
  function reach(
    limb,
    grip,
    amount,
    handAngle,
    prone,
    bind = false,
    draw = 0,
    braced = false,
    plant = false,
  ) {
    if (amount <= 0) return;
    const { s, arm, elbow, hand } = limb;
    shoulder.copy(arm.position).applyQuaternion(basis).add(shoulderLine);
    palmQ.setFromEuler(rot.set(handAngle, -s * 0.14, -0.07 * s, 'YXZ'));
    if (plant) palmQ.premultiply(surface);
    offset.set(-s * 0.027, -0.085, 0.006).applyQuaternion(palmQ);
    wrist.copy(grip).sub(offset);
    const u = elbow.position.length(),
      v = hand.position.length();
    direction.subVectors(wrist, shoulder);
    const distance = clamp(direction.length(), abs(u - v) + 0.002, u + v - 0.0004);
    direction.normalize();
    const along = (u * u + distance * distance - v * v) / (2 * distance);
    pole.set(
      s * (0.46 + (braced ? -0.25 : 0.51) * prone + draw),
      -1 + (braced ? -0.24 : 0.36) * prone + 1.23 * draw,
      -0.21 - 0.93 * draw,
    );
    if (plant) pole.applyQuaternion(surface);
    pole.addScaledVector(direction, -pole.dot(direction)).normalize();
    bend
      .copy(direction)
      .multiplyScalar(along)
      .addScaledVector(pole, sqrt(Math.max(0, u * u - along * along)));
    wrist.copy(direction).multiplyScalar(distance);
    upper.setFromUnitVectors(a.copy(elbow.position).normalize(), b.copy(bend).normalize());
    forearm.setFromUnitVectors(a.copy(hand.position).normalize(), b.subVectors(wrist, bend).normalize());
    arm.quaternion.slerp(inverse.copy(basis).invert().multiply(upper), amount);
    elbow.quaternion.slerp(inverse.copy(upper).invert().multiply(forearm), amount);
    hand.quaternion.slerp(inverse.copy(forearm).invert().multiply(palmQ), amount);
    if (bind) weaponSocket.position.copy(wrist).add(shoulder).add(offset);
  }
  function upperBody(pose, phase, w, tilt, air = false) {
    const { kind = 'none', aim = 0, locked = false, pitch = 0, kick = 0, swing = 0, draw = 0 } = pose;
    const prone = air ? 0 : pose.prone || 0;
    const gun = kind === 'rifle' || kind === 'sniper',
      bow = kind === 'bow',
      knife = kind === 'knife';
    const watch = pose.watch || 0;
    const form = knife && pose.form;
    const strikePhase = form ? pose.phase ?? -1 : -1;
    const drive = strikePhase < 0 ? 0 : sin(PI*strikePhase);
    if (form && form !== erlangSpear) sampleForm(form, strikePhase, formFrame);
    for (const limb of limbs) {
      const { s, fingers, tips } = limb;
      limb.staffCenter = null;
      const flex = gun || bow || (knife && (s < 0 || form?.grip)) ? (bow && s < 0 ? 0.78 : 1) : 0;
      fingers.rotation.z = -0.93 * s * flex;
      tips.rotation.z = -0.98 * s * flex;
    }
    if (form === erlangSpear) {
      thrust ??= erlangStance(rig, weaponSocket, group, world);
      thrust(pose, w, air);
      fitShirt();
      return;
    }
    if (!(gun || bow || knife || prone || locked || watch)) return;
    const sight = smoothstep(aim, 0, 1);
    const lift = watch * sight;
    // Share elevation across the spine and cervical joints. A prone
    // visitor pushes up from the elbows instead of folding the neck back.
    torso.rotation.x -= watch * (0.16 + 0.19 * (pose.low || 0) + 0.19 * prone);
    chest.rotation.x -= watch * (0.245 + 0.17 * prone);
    if (form) {
      const turn = formFrame[7] * (1 - .82 * prone);
      torso.rotation.y += .36 * turn;
      torso.rotation.x += .14 * drive * (1-prone);
      chest.rotation.y += .64 * turn;
      chest.rotation.z -= .19 * turn;
      neck.rotation.y -= .53 * turn;
    }
    if (bow || gun) {
      chest.rotation.y = lerp(
        chest.rotation.y,
        -(bow ? 0.55 + 0.41 * draw : 0.32 + 0.12 * sight) * (1 - 0.81 * prone),
        0.96,
      );
      chest.rotation.x -= kick * 0.046;
      chest.rotation.y *= 1 - 0.68 * lift;
      chest.rotation.z += (bow ? 0.88 : 0.49) * lift;
    }
    if (prone || locked || bow || gun || watch) {
      neck.rotation.x = lerp(neck.rotation.x, -0.76, prone) - watch * 0.41;
      neck.rotation.y = -0.55 * chest.rotation.y;
    }
    basis.copy(hips.quaternion);
    shoulderLine.copy(torso.position).applyQuaternion(basis).add(hips.position);
    basis.multiply(torso.quaternion);
    shoulderLine.add(a.copy(chest.position).applyQuaternion(basis));
    basis.multiply(chest.quaternion);
    if (prone || locked || bow || gun || watch) {
      inverse.copy(basis).multiply(neck.quaternion).invert();
      const focus = locked ? pitch : lerp(prone ? 0.045 + tilt * 0.76 : 0.04, pitch, watch);
      const desired = upper.setFromEuler(rot.set(focus, 0, gun ? 0.055 * sight : 0, 'YXZ'));
      head.quaternion.slerp(inverse.multiply(desired), locked || gun || bow ? 1 : Math.max(watch, prone));
    }
    centre.copy(shoulderLine).add(a.set(0, 0.166, 0).applyQuaternion(basis));
    const carry = weaponSocket.position;
    if (form) {
      const [, yaw, elevation, roll, x, y, z] = formFrame;
      const forward = pose.firstPerson ? 1 : sight;
      const angle = elevation * (1-.53*prone) + forward * pitch * (.48+.52*drive) - prone*.11;
      weaponSocket.rotation.set(angle, yaw, roll, 'YXZ');
      const wrist = -1.32 + .53*clamp(angle,-1.3,1.2);
      carry.copy(centre);
      carry.x += x;
      carry.y += y * (1 - .82*prone) + .04*prone - .1*forward*sin(pitch);
      carry.z += z + .07*prone;
      if (pose.firstPerson) {
        carry.x -= .075 * (1-drive);
        carry.y = pose.eye - .285 + (y+.21)*.63 - .24*sin(pitch);
      }
      if (form.grip) {
        handOffset.set(0,0,form.grip*.5).applyQuaternion(weaponSocket.quaternion);
        for (let i=0; i<4; i++) {
          constrainGrip(carry,handOffset,limbs[1],wrist-.22);
          constrainGrip(carry,handOffset,limbs[0],wrist);
        }
        carry.sub(handOffset);
        reach(limbs[0],carry,1,wrist,prone,true,0,true);
        target.copy(carry).addScaledVector(handOffset,2);
        reach(limbs[1],target,1,wrist-.22,prone,false,0,true);
      } else {
        reach(limbs[0],carry,1,wrist,prone,true,.13*drive);
        // Open the free arm to counter the swing, then tuck it back in.
        target.copy(centre);
        target.x += .22+.18*drive-.21*x;
        target.y += -.27+.19*drive+.14*prone;
        target.z += .31-.15*drive+.18*prone;
        reach(limbs[1],target,.74+.26*drive,-1.21,prone,false,.16*drive);
      }
      return;
    }
    const firstGun=pose.firstPerson&&gun;
    const yaw = firstGun ? lerp(.147,.064,sight) : gun ? 0.41 * (1 - sight) * (1 - prone) : bow ? -0.06 * (1 - sight) : -0.39 * (1 - swing);
    let angle = lerp(0.57 * (1 - prone) + 0.05 + prone * tilt, pitch, sight);
    if(firstGun)angle=pitch-lerp(.07,.032,sight);
    if (gun) angle -= kick * (kind === 'sniper' ? 0.17 : 0.1);
    else if (knife) angle = lerp(-0.89 + 0.34 * prone, pitch, swing);
    else if (bow) angle = lerp(0.15 * (1 - prone) + tilt, pitch, sight);
    weaponSocket.rotation.set(angle, yaw, bow ? lerp(-0.69 * (1 - sight), -1.32, prone) : 0, 'YXZ');
    const dir = a.set(0, 0, 1).applyQuaternion(weaponSocket.quaternion);
    const up = b.set(0, 1, 0).applyQuaternion(weaponSocket.quaternion);
    if (gun) {
      carry.copy(centre);
      // Draw the stock slightly inward while lifting off the supporting elbow.
      const brace = 0.025 * prone * sight * sin(PI * clamp(-pitch / 0.66, 0, 1));
      carry.x -= 0.14 - 0.042 * sight + 0.025 * lift;
      carry.z += -0.033 + 0.082 * lift;
      carry.y += 0.082 * sight + 0.043 * prone - 0.068 * sight * prone - 0.145 * lift;
      carry
        .addScaledVector(dir, 0.306 - 0.07 * kick - 0.031 * prone * lift - brace)
        .addScaledVector(up, -0.089);
      if(firstGun){
        // Work in the same local frame as the eye. Keep the original hand
        // constraints, muzzle transform and projectile collision path.
        carry.set(-lerp(.206,.099,sight),pose.eye,0)
          .addScaledVector(dir,.359-.046*kick)
          .addScaledVector(up,-lerp(.265,.204,sight));
      }
      // The dominant hand is solved first. The support hand can then use
      // the actual, reach-limited fore-end instead of an idealised target.
      reach(limbs[0], carry, 1, -1.19 + angle, prone, true, 0, true);
      target.set(0.01, 0.032, 0.296).applyQuaternion(weaponSocket.quaternion).add(carry);
      reach(limbs[1], target, 1, -1.69 + angle, prone, false, 0, true);
      return;
    }
    if (bow) {
      carry.copy(centre);
      carry.x += 0.078 - 0.125 * sight + 0.04 * lift;
      carry.z += 0.168 * lift;
      carry.y += -0.17 * (1 - sight) + 0.054 * sight + prone * 0.08 - 0.081 * lift;
      carry.addScaledVector(dir, 0.46 + 0.246 * sight);
      reach(limbs[1], carry, 1, -1.39 + angle, prone, true);
      target
        .set(-0.026, 0.06, -0.14 - 0.48 * draw)
        .applyQuaternion(weaponSocket.quaternion)
        .add(carry);
      reach(limbs[0], target, 1, -1.37 + angle, prone, false, draw);
      return;
    }
    if (knife) {
      carry.copy(centre);
      carry.x += -0.276 + 0.144 * swing;
      carry.y += -0.34 * (1 - prone) + 0.17 * swing - 0.063 * prone;
      carry.z += 0.31 + 0.208 * swing;
      reach(limbs[0], carry, 1, -1.19 + 0.48 * swing, prone, true);
    }
    if (prone)
      for (const limb of limbs) {
        if (knife && limb.s < 0) continue;
        const { reach: stroke, lift } = crawlStroke(phase, limb.s);
        const travel = w * stroke;
        target
          .set(limb.s * 0.24 + .23 * travel * (pose.side ?? 0),
            0.049 + 0.078 * w * lift + 0.145 * (1 - prone),
            .65 + .39 * travel * (pose.forward ?? 1))
          .applyQuaternion(surface);
        reach(limb, target, smoothstep(prone, 0.04, 0.72), -1.52, prone, false, 0, false, true);
      }
  }
  function animate(
    dt,
    p,
    heading,
    speed,
    wind,
    reset = false,
    sprint = speed > 2.08,
    lean = 0,
    launch = 0,
    pose = {},
    samplePhase,
  ) {
    const { low = 0, prone = 0, forward: along = 1, side: across = 0 } = pose;
    group.position.copy(p);
    group.rotation.set(0, heading, 0, 'YXZ');
    tails.rotation.set(0, 0, 0);
    for (const limb of limbs) limb.shadow.visible = true;
    if (limbs[0].ankle === undefined) reset = true;
    if (reset) {
      weight = run = phase = grade = clock = landing = 0;
      hip = hipY;
    }
    clock += dt;
    landing = Math.max(0, landing - dt);
    const crouch = impactScale * sin((PI * landing) / 0.38) ** 2;
    const approach = (a, b, k) => lerp(a, b, 1 - Math.exp(-dt * k));
    const windAlong = wind.x * sin(heading) + wind.z * cos(heading);
    const windSide = wind.x * cos(heading) - wind.z * sin(heading);
    weight = approach(weight, smoothstep(speed, 0.03, 0.82 - 0.22 * low - 0.22 * prone), 17);
    run = approach(
      run,
      runBlend(speed, sprint, grade) * (1 - low),
      sprint ? 11 : 12,
    );
    // Shorten the stride when successive landings are at different elevations.
    const S = sin(heading),
      C = cos(heading);
    const forward = world.floorAt(p.x + S * 0.34, p.z + C * 0.34, p.y, 0.46, 0.47);
    const behind = world.floorAt(p.x - S * 0.34, p.z - C * 0.34, p.y, 0.46, 0.47);
    const slope = Number.isFinite(forward + behind) ? abs(forward - behind) : 0;
    grade = approach(grade, smoothstep(slope, 0.08, 0.2), 16);
    // Two footfalls per gait cycle. Solve the stride in metres from actual
    // horizontal velocity and cadence. A planted ankle then travels backward
    // in body space at exactly the forward speed throughout its stance.
    const effort = smoothstep(speed, 3.46, 12.28);
    const jog = run * (1 - effort);
    const stair = world.onRoof ? 0 : grade;
    const stride = strideLength(speed, run, low, prone, grade, stair);
    phase = samplePhase ?? (phase + speed / stride * dt) % 1;
    const cyc = phase * tau,
      step = cos(cyc),
      bounce = cos(2 * cyc);
    const breathe = sin(clock * 2.42);
    let hipsTarget = hipY - weight * (0.018 + 0.023 * bounce)
      + (0.039 * run - 0.016 * jog) * sin(cyc * 2 - 1.9);
    const sway = weight * 0.023 * sin(cyc) + 0.005 * sin(clock * 1.14) * (1 - weight);
    const stance = Math.min(0.52 - 0.171 * run + 0.062 * stair, (0.828 + 0.127 * effort) / stride);
    const roof = world.onRoof;
    // Preserve the terrain solver on roofs, steps, strafes and the final
    // acceleration into a sprint. The reference stride is 1.90 m per cycle.
    const natural = roof ? 0 : weight * run * (1 - grade) * (1 - effort) *
      (1 - low) * smoothstep(along, .67, .99) * (1 - smoothstep(abs(across), .08, .35));
    const evade = pose.evade > 0 && pose.evade < 1 && !prone;
    const leanOut = evade ? smoothstep(pose.evade,0,.18) * (1-smoothstep(pose.evade,.63,1)) : 0;
    if (evade) sideStep(pose.evade, dodge);
    const headingSign = pose.evadeSide < 0 ? -1 : 1;
    hipsTarget = lerp(hipsTarget, .884 - .042 * cos(2 * cyc - 1.39), natural);
    // The tiled roof is a continuous slope. Sample the local tangent of
    // each sole instead of treating the whole plane as a staircase.
    const heightAt = (x, z) => world.floorAt(p.x + x * C + z * S, p.z - x * S + z * C, p.y, 0.88, 0.88);
    for (const limb of limbs) {
      const s = limb.s,
        f = (phase + (s === 1 ? 0 : 0.5)) % 1;
      const swing = clamp((f - stance) / (1 - stance), 0, 1);
      const swingAngle = sin(PI * swing);
      if (!reset && prone < 0.2 && limb.swinging && swing === 0 && weight > 0.52 && speed > 0.26) stepCount++;
      limb.swinging = swing > 0;
      // Match the direction of travel on both sides of heel strike.
      const lead = f < stance ? 0.5 - f / stance : smoothstep(swing, 0, 1) - 0.5
        - (1 - stance) / stance * swing * (1 - swing) * (1 - 2 * swing);
      let z = lead * stride * stance * weight * along + s * 0.036 * (1 - weight);
      limb.across = s * 0.114 * abs(across) + clamp(lead * stride * stance * weight * across, -0.166, 0.166);
      let lift =
        weight *
        swingAngle *
        (0.1 + 0.14 * run + 0.025 * jog + 0.105 * effort + 0.03 * grade - 0.04 * low) *
        (1 - 0.28 * jog * (1 - swingAngle)) *
        (0.96 + 0.29 * cos(PI * swing));
      const heel = 0.092 * smoothstep(f, stance - 0.22, stance) * (1 - smoothstep(swing, 0, 0.65)) * weight;
      let roll = heel * 5.73 + lift * 2.63 - 0.17 * weight * (1 - smoothstep(f, 0, 0.145));
      if (natural > .001) {
        runFoot(f, recovery);
        // Scale the horizontal curve, not its duty cycle. The support-foot
        // lock below still wins if the controller accelerates or stops.
        z = lerp(z, recovery[1] * stride / 1.9, natural);
        lift = lerp(lift, recovery[2], natural);
        roll = lerp(roll, recovery[3] * PI / 180, natural);
        limb.across += s * (-.026 + .021 * sin(PI * f)**2) * natural;
      }
      if (evade) {
        const n = s * headingSign > 0 ? 4 : 7;
        limb.across = lerp(limb.across, clamp((dodge[n] - dodge[1])*headingSign - s*.097, -.39, .39), leanOut);
        z = lerp(z, dodge[n+2] - dodge[3], leanOut);
        lift = lerp(lift, dodge[n+1], leanOut);
        roll = lerp(roll, 1.7 * dodge[n+1], leanOut);
      }
      if (!roof) roll *= 1 - stair * 0.69;
      // The stance foot keeps its world-space contact as speed and stride
      // change. Ease out of the lock while lifting the heel or pivoting.
      if (reset || swing > 0.01 || weight < 0.58 || prone > 0 || evade) limb.planted = false;
      else if (swing === 0) {
        const toeShift = 0.081 * sin(roll);
        if (!limb.planted) {
          limb.planted = true;
          const x = s * .097 + limb.across;
          limb.anchorX = p.x + S * (z - toeShift) + C * x;
          limb.anchorZ = p.z + C * (z - toeShift) - S * x;
          limb.face = heading;
        }
        const fixed = (limb.anchorX - p.x) * S + (limb.anchorZ - p.z) * C + toeShift;
        const lateral = (limb.anchorX - p.x) * C - (limb.anchorZ - p.z) * S - s * .097;
        const turn = heading - limb.face;
        const contact = (1 - smoothstep(f, stance - .115, stance))
          * (1 - smoothstep(abs(atan2(sin(turn), cos(turn))), .1, .46));
        z += clamp(fixed - z, -.112, .112) * contact;
        limb.across += clamp(lateral - limb.across, -.084, .084) * contact;
      }
      // Avoid placing just the tip of a boot on the next riser, where
      // even a few millimetres of yaw would change support by a whole step.
      if (stair > 0.18 && swing === 0) {
        const x = s * 0.097 + limb.across;
        const end = forward > behind ? 0.178 : -0.074;
        const edge = z + end * cos(roll) - 0.078 * sin(roll);
        const hi = heightAt(x, edge + 0.023),
          lo = heightAt(x, edge - 0.023);
        if (Math.abs(hi - lo) > 0.095) z += hi > lo ? -0.034 : 0.034;
      }
      let bank = 0,
        gradePitch = 0;
      if (roof) {
        const x = s * 0.097 + limb.across;
        const h = heightAt(x, z + 0.139) - heightAt(x, z - 0.061);
        const k = heightAt(x + 0.084, z + 0.04) - heightAt(x - 0.084, z + 0.04);
        if (Number.isFinite(h)) gradePitch = clamp(-atan2(h, 0.2), -0.76, 0.76);
        if (Number.isFinite(k)) bank = clamp(atan2(k, 0.168), -0.53, 0.53);
        roll += gradePitch * (1 - 0.73 * swingAngle);
        bank *= 1 - 0.8 * swingAngle;
      }
      limb.bank = bank;
      const cr = cos(roll),
        sr = sin(roll);
      // Test both edges at heel, instep and toe. A single sample at the ankle
      // misses the next riser by almost 20 cm, especially when the heel lifts.
      let top = -Infinity,
        base = Infinity,
        required = -Infinity,
        contactZ = 0;
      for (const q of [-0.079, 0.06, 0.193]) {
        const depth = q > 0.16 ? 0.073 : 0.081;
        const along = z + q * cr - depth * sr;
        for (const edge of sides) {
          const across = limb.across + s * (0.097 + 0.082 * q) + edge * 0.037 + depth * sin(bank);
          const surface = world.floorAt(
            p.x + across * C + along * S,
            p.z - across * S + along * C,
            p.y,
            roof ? 0.88 : 0.46,
            roof ? 0.88 : 0.48,
          );
          if (!Number.isFinite(surface)) continue;
          if (surface > top) {
            top = surface;
            contactZ = along;
          }
          base = Math.min(base, surface);
          required = Math.max(
            required,
            surface + (depth * cr + q * sr) * cos(bank) - edge * 0.037 * sin(bank),
          );
        }
      }
      const offset = Number.isFinite(top) ? top - p.y : 0;
      // A moving toe anticipates the next tread. Let the trailing foot
      // descend over several frames once its heel clears the previous edge.
      if (!roof && swing > 0 && weight > 0.2) {
        const toe = z + 0.193 * cr - 0.073 * sr;
        for (let k = 1; k <= 3; k++) {
          const along = toe + k * 0.07;
          const h = world.floorAt(
            p.x + (s * .11 + limb.across) * C + along * S,
            p.z - (s * .11 + limb.across) * S + along * C,
            p.y,
            0.46,
            0.47,
          );
          required = Math.max(required, h + 0.073 * cr + 0.193 * sr - k * 0.046);
        }
      }
      const raised = ankleY + heel + lift;
      const target =
        roof && Number.isFinite(required)
          ? required + 0.008 + lift * 0.78
          : swing === 0 && Number.isFinite(required)
            ? required + 0.004
            : Math.max(required + 0.003, raised + p.y + offset * (1 - swingAngle));
      limb.ankle = reset
        ? target
        : clamp(
            target,
            limb.ankle - dt * (roof ? 6.4 : 2.62 + run),
            limb.ankle + dt * (roof ? 8 : 5.4 + 1.48 * run),
          );
      const y = limb.ankle - p.y;
      limb.y = y;
      limb.z = z;
      limb.roll = roll;
      const edge = top - base > 0.07;
      limb.shadow.position.set(s * 0.097 + limb.across, offset + 0.007, edge ? contactZ : z + 0.048);
      limb.shadow.rotation.set(-PI * 0.5 + gradePitch, 0, bank, 'ZXY');
      if (roof) {
        const h = heightAt(s * 0.097, z + 0.045);
        if (Number.isFinite(h)) limb.shadow.position.set(s * 0.097, h - p.y + 0.008, z + 0.045);
      }
      limb.shadow.scale.y = edge ? 0.46 : 1;
      limb.shadow.material.opacity = Number.isFinite(top)
        ? 0.36 * (1 - smoothstep(lift + heel, 0, 0.21)) * (1 - prone)
        : 0;
      const maxHip = y + sqrt(Math.max(0, (thighLength + shinLength - 0.001) ** 2 - z * z));
      hipsTarget = Math.min(hipsTarget, maxHip + 0.005 + run * 0.04);
    }
    // Keep the pelvis in world space while the character controller smooths
    // elevation transitions. The stance leg must still reach the lower step.
    const lunge = pose.form && pose.phase >= 0 ? sin(PI*pose.phase) * (1-prone) : 0;
    const targetY = p.y + clamp(hipsTarget - .068*lunge - 0.088 * crouch - 0.079 * launch, 0.488, 0.983);
    hip = reset ? targetY : Math.max(hip - 2.18 * dt, Math.min(targetY + 0.011, approach(hip, targetY, 27)));
    const lower = smoothstep(prone, 0.31, 0.96);
    const hipZ = -0.108 * low + .055*lunge;
    const tilt =
      prone && Number.isFinite(forward + behind)
        ? clamp(-atan2(forward - behind, 0.68), -0.78, 0.78) * prone
        : 0;
    const squatHip = lerp(hip - p.y, 0.562 + 0.012 * weight * bounce, low);
    const localHip = lerp(squatHip, .148 + .004 * breathe + (.009 + .006 * bounce) * weight, lower);
    hips.position.set(sway * (1 - .46 * prone), localHip, hipZ);
    hips.rotation.set(0, -(0.055 + .061 * prone) * weight * step, 0.027 * weight * sin(cyc));
    for (const limb of limbs) {
      const { s, leg, shin, foot, arm, elbow, hand, y, z, roll } = limb;
      const down = Math.max(0.095, squatHip - y);
      const fore = z - hipZ;
      const d = Math.min(thighLength + shinLength - 0.0007, Math.hypot(down, fore, limb.across));
      const A = acos(clamp((thighLength ** 2 + d * d - shinLength ** 2) / (2 * thighLength * d), -1, 1));
      const B = acos(
        clamp((d * d - thighLength ** 2 - shinLength ** 2) / (2 * thighLength * shinLength), -1, 1),
      );
      const opening = s * 0.055 * low + atan2(limb.across, down);
      const pull = prone ? weight * crawlStroke(phase, -s).push : 0;
      const raise = smoothstep(prone, 0, 0.89);
      leg.rotation.set(
        lerp(-atan2(fore, down) - A, 1.46 - .19 * pull, raise),
        -hips.rotation.y,
        lerp(-hips.rotation.z + (s * 0.007 - sway) / 0.81 + opening, s * (0.155 + 0.51 * pull), prone),
        limb.across && !prone ? 'ZXY' : 'XYZ',
      );
      const knee = localHip - thighLength * cos(leg.rotation.x) * cos(leg.rotation.z);
      const footAngle = lerp(roll, 1.93 + 0.18 * pull, prone);
      const toe = 0.077 * cos(footAngle) + 0.194 * sin(footAngle);
      const ankle = prone ? Math.max(lerp(y, 0.165 + 0.095 * pull, prone), toe + 0.006) : y;
      const shank = acos(clamp((knee - ankle) / shinLength, -1, 1));
      shin.rotation.set(lerp(B, shank - leg.rotation.x, prone ? 1 : low * 0.82), 0, 0);
      foot.rotation.set(
        footAngle - leg.rotation.x - shin.rotation.x,
        s * (0.082 + 0.31 * prone),
        lerp(limb.bank - leg.rotation.z - hips.rotation.z, -0.22 * s, prone),
        'XYZ',
      );
      const pump = (weight + 0.28 * launch) * (0.34 + 0.37 * run - 0.19 * jog + 0.315 * effort) * cos(cyc - 0.19) * along;
      arm.rotation.set(
        0.085 + s * pump + run * 0.225 - 0.085 * jog - 0.32 * low,
        s * 0.09,
        s * (0.023 + 0.039 * weight + 0.16 * low),
      );
      elbow.rotation.set(-0.264 - 0.19 * weight - 0.99 * run + s * weight * 0.16 * step - 0.78 * low, 0, 0);
      hand.rotation.set(-0.04 + weight * s * 0.086 * sin(cyc), -0.147 * s, -0.042 * s);
    }
    torso.rotation.set(
      0.027 +
        0.37 * low +
        0.36 * launch +
        0.115 * crouch +
        weight * (0.042 + 0.116 * run + 0.051 * effort) +
        windAlong * 0.0023,
      -hips.rotation.y * 1.5,
      -hips.rotation.z * 1.39 + lean,
    );
    const free = pose.kind == null || pose.kind === 'none';
    if (free && natural > .001) {
      torso.rotation.x = lerp(torso.rotation.x, (.1885 + .0223 * cos(2*cyc+.76)) * .76, natural);
      torso.rotation.y += natural * .077 * cos(cyc+.26);
      torso.rotation.z -= natural * .025 * sin(cyc-.64);
    }
    if (evade) {
      torso.rotation.z += headingSign * dodge[12] * PI/180 * leanOut;
      torso.rotation.y += headingSign * dodge[10] * PI/180 * leanOut;
      torso.rotation.x = lerp(torso.rotation.x, dodge[11] * PI/180, leanOut);
    }
    torso.rotation.x = lerp(torso.rotation.x, 1.6 + 0.019 * breathe, prone);
    fitShirt();
    chest.rotation.set(-0.01 + 0.007 * breathe, (0.087 + .044 * run) * weight * step,
      0.009 * breathe - windSide * 0.002 + .035 * prone * weight * step);
    if (free && natural > .001) {
      chest.rotation.x += natural * (.045 + .0054*cos(2*cyc+.76));
      chest.rotation.y = lerp(chest.rotation.y, .182*cos(cyc+.26) - hips.rotation.y - torso.rotation.y, natural);
    }
    chest.rotation.x -= 0.35 * prone;
    bag.rotation.set(
      0.026 * weight * sin(cyc * 2 - 0.43) + 0.005 * windAlong,
      0,
      0.039 * weight * sin(cyc - 0.58) + windSide * 0.004,
    );
    neck.rotation.set(-torso.rotation.x * 0.65, -chest.rotation.y * 0.54, 0);
    head.rotation.set(
      0.035 + 0.011 * weight * bounce + 0.018 * (1 - weight) * sin(clock * 1.92),
      0.157 * (1 - weight) * sin(clock * 0.77),
      -0.016 * sin(clock * 1.11),
    );
    if (prone) {
      // Fit a local tangent plane under the whole prone body. Both palms
      // and the planted elbows share it, including on a cross-slope.
      const cross = heightAt(0.35, 0) - heightAt(-0.35, 0);
      const bank = Number.isFinite(cross) ? clamp(cross / 0.7, -0.93, 0.93) * prone : 0;
      surface.setFromUnitVectors(upAxis, a.set(-bank, 1, Math.tan(tilt)).normalize());
      hips.position.applyQuaternion(surface);
      hips.quaternion.premultiply(surface);
    }
    upperBody(pose, phase, weight, tilt);
    palmPose(dt,pose);
    appearance.pose(dt, speed, pose.kind, pose.form?.id);
    appearance.sync(dt, wind, speed, palmAge < 0 ? run * weight * (1 - prone) : 0, phase, pose);
  }
  function leap(dt, p, heading, vy, speed, time, pose = {}) {
    clock += dt;
    group.position.copy(p);
    group.rotation.set(0, heading, 0, 'YXZ');
    const tuck = smoothstep(time, 0, 0.18) * (1 - smoothstep(-vy, 0.5, 3.5));
    const liftArms = (pose.kind || 'none') === 'none' ? tuck : 0;
    const descend = smoothstep(-vy, 0.2, 3.3),
      drive = smoothstep(speed, 0, 3.3);
    const phaseSide = cos(tau * phase) > 0 ? 1 : -1;
    const ease = 1 - Math.exp(-dt * 21);
    const approach = (bone, x, y, z) => {
      const a = bone.rotation;
      a.set(lerp(a.x, x, ease), lerp(a.y, y, ease), lerp(a.z, z, ease), 'XYZ');
    };
    hips.position.set(0, hipY - 0.061 * tuck - 0.015 * descend, 0);
    approach(hips, 0, 0.06 * phaseSide * tuck, 0);
    for (const { s, leg, shin, foot, arm, elbow, hand, shadow } of limbs) {
      shadow.visible = false;
      const lead = s * phaseSide;
      const thigh = -0.17 - 0.65 * tuck - lead * (0.22 * drive + 0.24 * tuck);
      const knee = 0.39 + 1.05 * tuck - 0.24 * lead * tuck + 0.055 * descend;
      approach(leg, thigh, 0, s * 0.045);
      approach(shin, knee, 0, 0);
      approach(foot, -thigh - knee + 0.16 * (1 - descend), s * 0.08, -s * 0.045);
      approach(
        arm,
        -0.15 + lead * (0.21 + 0.49 * tuck) + 0.3 * descend - 1.29 * liftArms,
        s * 0.06,
        s * (0.21 + 0.38 * descend + 0.12 * tuck + .34 * liftArms),
      );
      approach(elbow, -0.49 - 0.54 * tuck, 0, 0);
      approach(hand, -0.08, -0.09 * s, -0.08 * s);
    }
    approach(torso, 0.086 + 0.13 * drive + 0.04 * tuck, -phaseSide * 0.1 * tuck, 0);
    approach(chest, 0, -phaseSide * 0.12 * tuck, 0);
    approach(neck, -0.063 - 0.08 * drive, 0, 0);
    approach(head, 0.05 + 0.095 * descend, 0, 0);
    approach(bag, -0.08 + 0.19 * descend, 0, 0);
    approach(tails, 0.12 + 0.18 * descend, 0, 0);
    fitShirt();
    upperBody(pose, 0, 0, 0, true);
    palmPose(dt,pose);
    appearance.sync(dt, null, speed, 0, phase, pose);
  }
  let crawl;
  function swim(dt, position, heading, speed, wind, slope, submerged) {
    palmAge = -1;
    if (appearance.marine) {
      group.position.copy(position);
      group.rotation.set(submerged ? 0 : -Math.atan(slope)*.32, heading, 0, 'YXZ');
      appearance.pose(dt, Math.abs(speed), 'none', null, false, true);
      return;
    }
    crawl ??= oceanCrawl(rig, group);
    const stroke = crawl(dt, position, heading, speed, slope, submerged);
    fitShirt();
    appearance.pose(dt, Math.abs(speed), 'none', null);
    appearance.sync(dt, wind, Math.abs(speed), 0, stroke);
  }
  const balance = swordRider(rig, ankleY);
  function fly(dt, position, yaw, bank, pitch, speed, wind, unaided = false) {
    clock += Math.min(0.12, dt);
    group.position.copy(position);
    group.rotation.set(-pitch, yaw, bank, 'YXZ');
    if (unaided) {
      const glide = smoothstep(speed, 0, 22), sway = sin(clock * 2.2);
      hips.position.set(0, hipY, 0);
      hips.rotation.set(.45 * glide, 0, 0);
      torso.rotation.set(.13 * glide, 0, -.15 * bank);
      chest.rotation.set(0, 0, 0);
      neck.rotation.set(-.32 * glide, 0, 0);
      head.rotation.set(-.20 * glide, 0, 0);
      bag.rotation.set(.12 * glide, 0, 0);
      tails.rotation.set(.13 + .35 * glide, 0, .035 * sway);
      for (const {s, leg, shin, foot, arm, elbow, hand, fingers, tips, shadow} of limbs) {
        shadow.visible = false;
        const lead = s > 0 ? 1 : 0;
        leg.rotation.set(-.16 - .32 * lead + .28 * glide, 0, s * .06);
        shin.rotation.set(.32 + .36 * lead, 0, 0);
        foot.rotation.set(.16, 0, 0);
        arm.rotation.set(-.14 - lead * 2.62 * glide, 0, s * (.25 + .04 * sway));
        elbow.rotation.set(-.38 + .26 * lead * glide, 0, 0);
        hand.rotation.set(0, 0, 0);
        fingers.rotation.set(0, 0, -s * .28);
        tips.rotation.set(0, 0, -s * .19);
      }
      appearance.pose(dt, appearance.marine ? speed : 0, 'none', null, true);
    } else {
      balance(dt, clock, yaw, bank, pitch, speed, wind);
    }
    fitShirt();
    palmPose(dt);
    appearance.sync(dt, wind, speed, 0, phase);
  }
  // Rotate the pelvis, not the world origin. The limbs fold independently on
  // impact and the pack supports the shoulders once the visitor is supine.
  function struck(p, yaw, t, landed, height) {
    palmAge=-1;
    const ease=smoothstep(t,.028,.69);
    const hit=landed>=0;
    const collapse=hit?smoothstep(landed,.06,.74):0;
    const recoil=hit?sin(clamp(landed/.55,0,1)*PI)*Math.exp(-landed*2.3):0;
    const fall=Math.max(ease,collapse);
    const air=fall*(1-collapse);
    const curl=sin(PI*smoothstep(t,0,.54));
    group.position.copy(p);
    group.rotation.set(0,yaw+.23*air*sin(t*2.2),0,'YXZ');
    const down=lerp(.85,Math.min(.88,.22+height*.64),fall);
    hips.position.set(0,lerp(down,.195,collapse)+.035*recoil,0);
    hips.rotation.set(-fall*1.53+.20*curl+.13*air*sin(2.3*t)-.085*recoil,
      .064*air*sin(3*t),.21*air+.04*collapse);
    torso.rotation.set(-.17*curl+.12*air-.07*collapse,.12*air-.09*collapse,.05*fall);
    chest.rotation.set(.07*curl,.10*air-.061*collapse,.048*air);
    head.rotation.set(.29*curl+.065*fall,-.19*air+.54*collapse,-.1*fall);
    neck.rotation.set(-.12*curl,.09*air,.048*fall);
    bag.rotation.set(.13*air,0,-.04*air);
    tails.rotation.set(.17*air,0,.16*air*sin(t*6));
    for(const {s,leg,shin,foot,arm,elbow,hand,fingers,tips,shadow} of limbs){
      shadow.visible=false;
      const swing=air*sin(5*t+s*1.5);
      const bend=s>0?.51:.19;
      const thigh=lerp(-.38-.28*curl+.24*swing,-bend*.52,collapse);
      leg.rotation.set(thigh,-.08*s,s*(.14+.12*fall+.075*swing));
      shin.rotation.set(lerp(.65+.28*curl-.24*swing,bend,collapse),0,0);
      foot.rotation.set(.17*fall,-.09*s,-.13*s);
      arm.rotation.set(-.19*curl-.23*air+.27*swing-.087*collapse,s*.09,
        s*(.43+.82*curl+.87*air+(.39+s*.18)*collapse+.21*swing));
      elbow.rotation.set(-.38-.52*curl-.2*swing+.27*collapse,0,.06*s);
      hand.rotation.set(.24*air,-.16*s,.14*s);
      fingers.rotation.z=tips.rotation.z=-.21*s*(1+curl);
    }
    fitShirt();
    appearance.sync(0, null, 0, 0, phase);
  }
  return {
    group,
    mesh,
    appearance,
    animate,
    swim,
    castPalm,
    struck,
    get stepCount() {
      return stepCount;
    },
    leap,
    fly,
    land: (impact = 3.48) => {
      landing = 0.38;
      impactScale = clamp(0.73 + impact * 0.078, 0.82, 1.74);
    },
  };
}
