import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Mesh coordinates use the visitor's grip as the origin. The dynamic parts
// share a material with the fixed parts, but do not share their transforms.
const V = (x, y, z) => new T.Vector3(x, y, z);
const { PI, sin, cos } = Math;
let palette;
function materials() {
  if (palette) return palette;
  const shades = (wood = false) => {
    const w = 256,
      h = 128,
      px = new Uint8Array(w * h * 4);
    let seed = 9932;
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const X = (x * 2 * PI) / w,
          Y = (y * 2 * PI) / h;
        const b = y + 0.74 * sin(2 * X + Y) + 1.7 * sin(X + 2 * Y) + 0.36 * cos(4 * X + Y);
        const knot = sin(0.1473 * b + 0.47 * sin(X + 5 * Y));
        const n = wood
          ? 207 + 17 * sin(0.54 * b) + 13 * knot + 9 * sin(2.6 * b) + 15 * rnd() - 25 * (rnd() < 0.14 ? 1 : 0)
          : 220 + 18 * rnd() + 5 * sin(3.485 * y + 0.23 * sin(X));
        const i = (x + y * w) * 4;
        px[i] = px[i + 1] = px[i + 2] = Math.min(255, n);
        px[i + 3] = 255;
      }
    const tex = new T.DataTexture(px, w, h);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  };
  const grain = shades(true),
    rubbed = shades();
  const p = (map, metalness, roughness, envMapIntensity = 1) =>
    new T.MeshStandardMaterial({
      map,
      metalness,
      roughness,
      envMapIntensity,
      vertexColors: true,
      side: T.DoubleSide,
    });
  return (palette = {
    wood: p(grain, 0.04, 0.48),
    metal: p(rubbed, 0.59, 0.315, 1.43),
    soft: p(rubbed, 0.042, 0.75),
    edge: p(rubbed, 0.78, 0.22, 1.66),
    glass: p(null, 0.32, 0.105, 2.35),
  });
}

function sculpt() {
  const groups = new Map(),
    m = materials();
  function paint(g, color, surface = 'metal') {
    const pos = g.getAttribute('position'),
      c = new T.Color(color),
      cols = [],
      uv = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const variation = 1 + 0.023 * sin(117 * x + 32 * z + 53 * y) + 0.009 * cos(421 * x - 78 * z + 229 * y);
      cols.push(c.r * variation, c.g * variation, c.b * variation);
      // World-scale UVs remain continuous across the bevels and the panels.
      if (surface === 'wood') uv.push((z + 0.32 * x) * 1.65, (y + 0.45 * x) * 4.75);
      else uv.push((z + 0.41 * x) * 4.3, (y + 0.7 * x) * 7.12);
    }
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    const part = g.index ? g.toNonIndexed() : g;
    if (!groups.has(m[surface])) groups.set(m[surface], []);
    groups.get(m[surface]).push(part);
    if (part !== g) g.dispose();
  }
  function profile(points, width, color, surface = 'metal', bevel = 0.00175, x = 0) {
    const outline = new T.Shape(points.map(([z, y]) => new T.Vector2(-z, y)));
    const g = new T.ExtrudeGeometry(outline, {
      depth: width,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 5,
    });
    g.translate(0, 0, -width / 2);
    g.rotateY(PI / 2);
    g.translate(x, 0, 0);
    paint(g, color, surface);
  }
  function tube(a, b, r, R, col, mat = 'metal', n = 12) {
    const l = V(...a),
      u = V(...b),
      v = u.clone().sub(l);
    const g = new T.CylinderGeometry(R, r, v.length(), n, 1);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), v.normalize()));
    g.translate(...u.lerp(l, 0.5).toArray());
    paint(g, col, mat);
  }
  function box(x, y, z, w, h, d, col, mat = 'metal') {
    paint(new T.BoxGeometry(w, h, d).translate(x, y, z), col, mat);
  }
  function wire(p, r, col, mat = 'metal', detail = 6) {
    const path = new T.CatmullRomCurve3(p.map((a) => V(...a)));
    paint(new T.TubeGeometry(path, p.length * 2, r, detail, false), col, mat);
  }
  function finish(name) {
    const root = new T.Group();
    root.name = name;
    for (const [material, parts] of groups) {
      const geometry = mergeGeometries(parts, false);
      const mesh = new T.Mesh(geometry, material);
      mesh.receiveShadow = mesh.castShadow = true;
      root.add(mesh);
      for (const part of parts) part.dispose();
    }
    groups.clear();
    return root;
  }
  return { paint, profile, tube, box, wire, finish };
}

const black = 0x24272a,
  steel = 0x495355,
  edge = 0xb0bcbb,
  brass = 0xd4a55d,
  leather = 0x4b2b20,
  satin = 0x829288;

function fieldKnife() {
  const { profile, tube, wire, box, finish } = sculpt();
  profile(
    [
      [-0.098, -0.009],
      [-0.08, -0.014],
      [-0.044, -0.012],
      [-0.005, -0.013],
      [0.025, -0.011],
      [0.06, -0.015],
      [0.063, 0.012],
      [0.045, 0.015],
      [-0.086, 0.014],
    ],
    0.024,
    0x925238,
    'wood',
    0.003,
  );
  for (const z of [-0.068, 0.036]) {
    tube([-0.0157, 0, z], [0.0157, 0, z], 0.004, 0.004, brass, 'edge', 12);
    tube([-0.016, 0, z], [0.016, 0, z], 0.0018, 0.0018, 0x402c1a, 'metal', 10);
  }
  for (let i = 0; i < 7; i++) {
    const z = -0.041 + i * 0.008;
    wire(
      [
        [0, -0.014, z + 0.005],
        [-0.016, -0.012, z + 0.004],
        [-0.016, 0.01, z],
        [0, 0.016, z - 0.001],
        [0.016, 0.011, z],
        [0.016, -0.011, z + 0.004],
        [0, -0.014, z + 0.005],
      ],
      0.0016,
      0x432917,
      'soft',
    );
  }
  profile(
    [
      [0.062, -0.03],
      [0.067, -0.034],
      [0.073, -0.03],
      [0.07, -0.013],
      [0.074, 0.026],
      [0.064, 0.029],
      [0.06, 0.018],
    ],
    0.032,
    brass,
    'edge',
    0.0013,
  );
  profile(
    [
      [0.07, -0.019],
      [0.141, -0.021],
      [0.184, -0.021],
      [0.229, -0.017],
      [0.254, -0.007],
      [0.28, 0.014],
      [0.162, 0.019],
      [0.075, 0.017],
    ],
    0.0048,
    steel,
    'metal',
    0.00085,
  );
  for (const s of [-1, 1]) {
    profile(
      [
        [0.075, -0.018],
        [0.149, -0.022],
        [0.186, -0.022],
        [0.228, -0.018],
        [0.255, -0.008],
        [0.28, 0.014],
        [0.248, 0.001],
        [0.21, -0.01],
        [0.145, -0.012],
        [0.075, -0.011],
      ],
      0.00017,
      0xd5dbd8,
      'edge',
      0,
      s * 0.00355,
    );
    box(s * 0.00375, 0.01, 0.137, 0.0004, 0.0018, 0.095, satin);
  }
  tube([0, 0, -0.102], [0, 0, -0.088], 0.015, 0.016, brass, 'edge');
  wire(
    [
      [-0.006, 0.003, -0.096],
      [-0.015, -0.006, -0.143],
      [0.002, -0.02, -0.167],
      [0.009, -0.012, -0.141],
      [0.005, -0.002, -0.098],
    ],
    0.0023,
    leather,
    'soft',
  );
  return finish('山刀 · 木柄铜钉');
}

export function makeArrow() {
  const { tube, profile, box, finish } = sculpt();
  tube([0, 0, 0], [0, 0, 0.754], 0.004, 0.0036, 0xba8251, 'wood', 8);
  tube([0, 0, 0.74], [0, 0, 0.759], 0.005, 0.0046, steel, 'metal', 8);
  tube([0, 0, 0.756], [0, 0, 0.786], 0.006, 0.0002, edge, 'edge', 6);
  for (const sign of [-1, 1]) {
    profile(
      [
        [0.014, 0],
        [0.025, 0.018 * sign],
        [0.065, 0.014 * sign],
        [0.106, 0],
      ],
      0.001,
      sign < 0 ? 0xe6cf91 : 0xae4f36,
      'soft',
      0,
    );
    if (sign === 1) box(0, 0.001, 0.054, 0.023, 0.001, 0.059, 0xad6a39, 'soft');
  }
  tube([0, 0, -0.002], [0, 0, 0.012], 0.005, 0.005, 0xe9c390, 'wood', 7);
  return finish('竹羽箭');
}
function bow() {
  const { profile, tube, box, finish } = sculpt();
  profile(
    [
      [-0.024, -0.13],
      [0.025, -0.092],
      [0.016, -0.057],
      [0.011, 0.016],
      [0.024, 0.047],
      [0.022, 0.074],
      [-0.026, 0.135],
      [-0.061, 0.154],
      [-0.022, 0.061],
      [-0.028, 0.033],
      [-0.022, -0.044],
      [-0.064, -0.155],
    ],
    0.032,
    0x79442a,
    'wood',
    0.002,
  );
  for (let i = 0; i < 10; i++) {
    const y = -0.055 + i * 0.011;
    tube([0, y, -0.005], [0, y + 0.009, -0.005], 0.023, 0.023, i % 3 === 0 ? 0x71472f : leather, 'soft');
  }
  for (const sign of [-1, 1]) {
    const arm = [
      [0.005, 0.076],
      [-0.027, 0.167],
      [-0.054, 0.26],
      [-0.094, 0.398],
      [-0.148, 0.532],
      [-0.17, 0.631],
      [-0.165, 0.694],
      [-0.157, 0.72],
      [-0.148, 0.736],
    ];
    const shaped = [
      ...arm.map(([z, y]) => [z, y * sign]),
      ...arm.map(([z, y], i) => [z - (0.018 - 0.00155 * i), y * sign]).reverse(),
    ];
    profile(shaped, 0.027, 0x91633c, 'wood', 0.0014);
    const border = arm.map(([z, y], i) => [z + 0.001, y * sign]);
    profile([...border, ...arm.map(([z, y]) => [z - 0.003, y * sign]).reverse()], 0.029, 0xcb9b5c, 'wood', 0);
    const tip = arm.at(-1);
    tube([0, 0.69 * sign, -0.169], [0, tip[1] * sign, tip[0]], 0.017, 0.008, 0x37251d, 'soft');
    for (let i = 0; i < 4; i++)
      box(0, sign * (0.156 + i * 0.005), -0.036 - i * 0.001, 0.032, 0.003, 0.028, brass, 'metal');
  }
  box(-0.018, 0.052, -0.004, 0.034, 0.006, 0.037, brass);
  const obj = finish('木弓 · 反曲弓梢');
  // The limbs bend towards the nock under tension. Cache the neutral
  // mesh so that repeated draws are reversible and the wrapped grip stays still.
  const limbs = obj.children.map((o) => {
    const g = o.geometry,
      p = g.attributes.position,
      n = g.attributes.normal;
    const base = p.array.slice(),
      normals = n.array.slice();
    p.setUsage(T.DynamicDrawUsage);
    n.setUsage(T.DynamicDrawUsage);
    const indices = [],
      weights = [];
    for (let i = 0; i < p.count; ++i) {
      const y = p.getY(i),
        a = T.MathUtils.clamp((Math.abs(y) - 0.126) / 0.59, 0, 1);
      if (!a) continue;
      indices.push(i);
      weights.push(a * a, Math.sign(y) * a * a * a, Math.sign(y) * a);
    }
    return { p, n, base, normals, indices, weights };
  });
  let tension = -1;
  function flex(strength) {
    if (Math.abs(tension - strength) < 0.00001) return;
    tension = strength;
    const retreat = 0.159 * strength;
    const fold = 0.714 - Math.sqrt(0.714 ** 2 - (0.48 * strength - retreat) ** 2);
    for (const { p, n, base, normals, indices, weights } of limbs) {
      for (let j = 0; j < indices.length; j++) {
        const i = indices[j],
          idx = i * 3,
          r = j * 3;
        const y = base[idx + 1] - fold * weights[r + 1],
          z = base[idx + 2] - retreat * weights[r];
        p.setXYZ(i, base[idx], y, z);
        const slope = ((retreat * 2) / 0.59) * weights[r + 2];
        const nx = normals[idx],
          nz = normals[idx + 2];
        const ny = (normals[idx + 1] + slope * nz) / (1 - ((3 * fold) / 0.59) * weights[r]);
        const inv = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        n.setXYZ(i, nx * inv, ny * inv, nz * inv);
      }
      p.needsUpdate = n.needsUpdate = true;
    }
  }
  const arrow = makeArrow();
  obj.add(arrow);
  const string = new T.Mesh(
    new T.CylinderGeometry(0.00155, 0.00155, 1, 5),
    new T.MeshStandardMaterial({ color: 0xe5d7b7, roughness: 0.8 }),
  );
  const strings = [string, string.clone()];
  obj.add(...strings);
  const up = V(0, 1, 0),
    tip = V(),
    knock = V(),
    line = V();
  function update(draw, visible = true) {
    flex(draw);
    knock.set(-0.026, 0.06, -0.14 - 0.48 * draw);
    arrow.position.copy(knock);
    arrow.visible = visible;
    for (let i = 0; i < 2; i++) {
      tip.set(0, (i ? 1 : -1) * Math.sqrt(0.714 ** 2 - (0.321 * draw) ** 2), -0.162 - 0.159 * draw);
      const m = strings[i];
      m.position.lerpVectors(knock, tip, 0.5);
      line.subVectors(tip, knock);
      m.scale.y = line.length();
      m.quaternion.setFromUnitVectors(up, line.normalize());
    }
  }
  update(0);
  obj.userData.update = update;
  return obj;
}

function longArm(scoped) {
  const { tube, profile, box, wire, finish } = sculpt();
  const wood = scoped ? 0x5d6352 : 0x9d643c;
  const walnut = scoped ? 0x3e4335 : 0x674329;
  const wrap = scoped ? 0x8d9478 : 0x8e5f3d;
  const dark = scoped ? 0x242825 : 0x373737;
  const body = scoped ? 'soft' : 'wood';
  const front = scoped ? 0.91 : 0.694;
  const rail = scoped ? 0.515 : 0.446;
  const stock = [
    [-0.318, 0.145],
    [-0.263, 0.15],
    [-0.22, 0.139],
    [-0.089, 0.099],
    [-0.023, 0.099],
    [0.024, 0.083],
    [0.024, 0.031],
    [-0.018, -0.068],
    [-0.068, -0.065],
    [-0.042, 0.018],
    [-0.071, 0.035],
    [-0.119, 0.024],
    [-0.264, -0.004],
    [-0.314, -0.018],
  ];
  profile(stock, 0.049, wood, body, 0.0045);
  profile(
    [
      [-0.334, 0.143],
      [-0.316, 0.144],
      [-0.313, -0.021],
      [-0.332, -0.021],
    ],
    0.055,
    black,
    'soft',
    0.003,
  );
  for (const s of [-1, 1]) {
    profile(
      [
        [-0.3, 0.123],
        [-0.273, 0.131],
        [-0.147, 0.085],
        [-0.131, 0.064],
        [-0.236, 0.054],
        [-0.29, 0.041],
      ],
      0.001,
      walnut,
      body,
      0.001,
      s * 0.03,
    );
    for (const z of [-0.303, -0.16, -0.021, 0.176]) {
      tube([s * 0.028, 0.061, z], [s * 0.033, 0.061, z], 0.005, 0.0042, brass, 'edge', 8);
    }
  }
  if (scoped) {
    profile(
      [
        [-0.286, 0.147],
        [-0.244, 0.172],
        [-0.152, 0.172],
        [-0.14, 0.126],
        [-0.266, 0.093],
        [-0.292, 0.097],
      ],
      0.06,
      0x514834,
      'soft',
      0.004,
    );
    for (let i = 0; i < 3; i++) box(0, 0.129, -0.24 + 0.031 * i, 0.068, 0.09, 0.013, wrap, 'soft');
  }
  profile(
    [
      [-0.05, 0.049],
      [-0.036, 0.13],
      [0.229, 0.125],
      [0.242, 0.064],
      [0.125, 0.034],
      [0.048, 0.037],
    ],
    0.054,
    dark,
    'metal',
    0.004,
  );
  const lower = scoped ? -0.033 : -0.094;
  profile(
    [
      [0.083, 0.041],
      [0.148, 0.041],
      [0.169, lower],
      [0.099, lower],
    ],
    0.034,
    black,
    'metal',
    0.0025,
  );
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      profile(
        [
          [0.09 + 0.013 * i, 0.028],
          [0.097 + 0.013 * i, 0.028],
          [0.107 + 0.013 * i, lower + 0.012],
          [0.101 + 0.013 * i, lower + 0.012],
        ],
        0.0014,
        0x454a47,
        'metal',
        0,
        s * 0.02,
      );
    box(s * 0.032, 0.101, 0.12, 0.003, 0.026, 0.112, black);
    box(s * 0.034, 0.101, 0.101, 0.002, 0.015, 0.075, satin);
    for (let i = 0; i < 9; i++) box(s * 0.032, 0.084, -0.025 + 0.006 * i, 0.002, 0.03, 0.0025, steel);
  }
  wire(
    [
      [0, 0.028, 0.007],
      [0, -0.007, 0.018],
      [0, -0.003, 0.077],
      [0, 0.042, 0.085],
    ],
    0.0056,
    dark,
  );
  wire(
    [
      [0, 0.042, 0.053],
      [0, 0.019, 0.049],
      [0, 0.007, 0.034],
    ],
    0.0038,
    black,
  );
  tube([0, 0.104, 0.18], [0, 0.104, front], 0.018, 0.012, steel, 'metal', 18);
  profile(
    [
      [0.182, 0.024],
      [0.175, 0.111],
      [rail - 0.019, 0.108],
      [rail, 0.084],
      [rail - 0.015, 0.035],
      [0.26, 0.013],
    ],
    0.055,
    wood,
    body,
    0.005,
  );
  box(0, 0.132, 0.157, 0.041, 0.012, 0.368, black);
  if (!scoped) {
    for (let i = 0; i < 10; i++) box(0, 0.143, 0.095 + 0.019 * i, 0.049, 0.009, 0.013, dark);
    profile(
      [
        [0.465, 0.104],
        [0.47, 0.136],
        [0.489, 0.156],
        [0.494, 0.154],
        [0.49, 0.104],
      ],
      0.012,
      dark,
      'metal',
      0.0012,
    );
    box(0, 0.153, 0.49, 0.022, 0.019, 0.016, dark);
    box(0, 0.162, 0.491, 0.005, 0.007, 0.004, brass, 'edge');
    box(0, 0.149, 0.045, 0.024, 0.028, 0.019, dark);
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 5; i++) box(sign * 0.0335, 0.086, 0.238 + i * 0.034, 0.002, 0.016, 0.023, dark);
    tube(
      [sign * 0.03, 0.051, rail - 0.025],
      [sign * 0.035, 0.051, rail - 0.025],
      0.0038,
      0.0035,
      brass,
      'edge',
      9,
    );
  }
  tube([0, 0.104, rail - 0.02], [0, 0.104, rail + 0.014], 0.026, 0.022, dark);
  tube([0, 0.104, front - 0.076], [0, 0.104, front + 0.012], 0.021, 0.019, black);
  tube([0, 0.104, front - 0.006], [0, 0.104, front + 0.014], 0.02, 0.02, steel);
  tube([0, 0.104, front + 0.014], [0, 0.104, front + 0.015], 0.013, 0.013, 0x090b0b, 'soft');
  if (scoped) {
    for (let i = 0; i < 7; i++)
      tube(
        [0, 0.104, rail + 0.006 + i * 0.022],
        [0, 0.104, rail + 0.025 + i * 0.022],
        0.022,
        0.022,
        i % 3 === 0 ? walnut : wrap,
        'soft',
      );
    for (const z of [0.008, 0.157]) {
      box(0, 0.153, z, 0.047, 0.044, 0.023, dark);
      tube([0, 0.19, z - 0.012], [0, 0.19, z + 0.012], 0.028, 0.028, steel);
    }
    const sleeve = (z, x, r, s, c) => tube([0, 0.19, z], [0, 0.19, x], r, s, c, 'metal', 20);
    sleeve(-0.128, 0.193, 0.019, 0.019, black);
    sleeve(-0.148, -0.067, 0.029, 0.027, dark);
    sleeve(-0.154, -0.13, 0.032, 0.032, steel);
    sleeve(0.186, 0.252, 0.019, 0.043, black);
    sleeve(0.244, 0.306, 0.044, 0.044, dark);
    for (let i = 0; i < 4; i++) {
      sleeve(0.249 + i * 0.014, 0.254 + i * 0.014, 0.045, 0.045, steel);
      sleeve(-0.092 + i * 0.006, -0.089 + i * 0.006, 0.03, 0.03, steel);
    }
    tube([0, 0.19, 0.306], [0, 0.19, 0.307], 0.037, 0.037, 0x205a4e, 'glass', 24);
    tube([0, 0.19, -0.154], [0, 0.19, -0.156], 0.024, 0.024, 0x386660, 'glass', 20);
    tube([0, 0.184, 0.085], [0, 0.224, 0.085], 0.024, 0.023, black);
    tube([0, 0.215, 0.085], [0, 0.226, 0.085], 0.025, 0.025, steel);
    tube([-0.032, 0.19, 0.084], [0.032, 0.19, 0.084], 0.021, 0.021, dark);
    for (let i = 0; i < 14; i++) {
      const a = (i * 2 * PI) / 14;
      box(0.024 * cos(a), 0.221, 0.085 + 0.024 * sin(a), 0.002, 0.009, 0.002, edge);
    }
  }
  const obj = finish(scoped ? '狙击 · 苔绿色长镜' : '步枪 · 深色木托');
  obj.userData.fx = [0, 0.104, front + 0.015];
  return obj;
}

export function makeGear() {
  return { knife: fieldKnife(), bow: bow(), rifle: longArm(false), sniper: longArm(true) };
}
