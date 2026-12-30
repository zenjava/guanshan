// 猎场里的栖木是游戏布景。细枝直径和家燕趾爪的抓握弧度匹配。
import * as T from 'three';
import { tiles } from '../../../world/graphics/surfaces.js';
import { air, gustGLSL } from '../../../world/weather/application/weather.js';
const V = (...a) => new T.Vector3(...a);
const up = V(0, 1, 0),
  { cos, sin, PI } = Math;
const batch = () => ({ p: [], uv: [], c: [], f: [] });
function vertex(b, p, u, v, c) {
  b.p.push(p.x, p.y, p.z);
  b.uv.push(u, v);
  b.c.push(c.r, c.g, c.b);
}
function emit(parent, b, material, name) {
  const g = new T.BufferGeometry();
  for (const [id, arr, n] of [
    ['position', b.p, 3],
    ['color', b.c, 3],
    ['uv', b.uv, 2],
  ])
    g.setAttribute(id, new T.Float32BufferAttribute(arr, n));
  g.setIndex(b.f);
  g.computeVertexNormals();
  const mesh = new T.Mesh(g, material);
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
// 沿枝条中心线生成连续截面，接近栖点的枝条不加截面扰动。
function twig(b, nodes, N = 8) {
  if (N >= 12) {
    // 分叉点固定，将直线折角展开为平滑弧，而趾爪下方保持一段等径的横枝。
    const path = new T.CatmullRomCurve3(nodes.map(([x, y, z]) => V(x, y, z)));
    const samples = [];
    for (let i = 0; i < nodes.length - 1; i++)
      for (let j = 0; j < 4; j++) {
        const t = (i + j / 4) / (nodes.length - 1),
          p = path.getPoint(t);
        samples.push([p.x, p.y, p.z, T.MathUtils.lerp(nodes[i][3], nodes[i + 1][3], j / 4)]);
      }
    samples.push(nodes.at(-1));
    nodes = samples;
  }
  const B = V(1, 0, 0),
    t = V(),
    A = V(),
    P = V(),
    D = V();
  let length = 0;
  for (let i = 0; i < nodes.length; i++) {
    const [x, y, z, r] = nodes[i];
    t.fromArray(nodes[Math.min(nodes.length - 1, i + 1)])
      .sub(D.fromArray(nodes[Math.max(0, i - 1)]))
      .normalize();
    P.set(x, y, z);
    if (i) length += P.distanceTo(D.fromArray(nodes[i - 1]));
    if (Math.abs(B.dot(t)) > 0.997) B.set(0, 1, 0);
    A.crossVectors(t, B).normalize();
    B.crossVectors(A, t).normalize();
    for (let j = 0; j <= N; j++) {
      const theta = (j / N) * PI * 2;
      const radius =
        r * (r < 0.008 ? 1 : 1 + 0.051 * sin(theta * 3 + length) + 0.03 * cos(theta * 5 + length * 3));
      const pt = P.clone()
        .addScaledVector(B, radius * cos(theta))
        .addScaledVector(A, radius * sin(theta));
      const l = 0.83 + 0.15 * cos(theta * 3.1) + 0.08 * sin(length * 11 + theta);
      const col = new T.Color(tiles.bark ? 0xdacfc1 : 0x614637).multiplyScalar(l);
      vertex(b, pt, j / N, length * 3.4, col);
      if (i && j) {
        const k = b.p.length / 3 - 1;
        b.f.push(k - 2 - N, k - 1 - N, k, k - 2 - N, k, k - 1);
      }
    }
  }
}
// 同一张实拍叶片图集，沿中脉折成有曲度的叶片。
function spray(b, anchor, scale, phase, count = 6) {
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + phase,
      len = scale * (0.088 + 0.028 * sin(a * 2.46));
    const dir = V(cos(a), 0.18 + 0.6 * sin(a * 1.83), sin(a)).normalize();
    const left = V(-sin(a), -0.37 * cos(3.3 * a), cos(a)).normalize();
    const col = new T.Color(0.89 + 0.23 * sin(a), 0.95 + 0.29 * cos(a), 0.77 + 0.27 * sin(a * 0.91));
    if (!tiles['sapling-leaves']) col.setHex(0x627825);
    for (let j = 0; j < 5; j++)
      for (let s = -1; s <= 1; s++) {
        const t = j / 4;
        const v = anchor
          .clone()
          .addScaledVector(dir, len * t)
          .addScaledVector(left, s * len * (0.013 + 0.22 * Math.pow(sin(t * PI), 0.53)));
        v.y += len * (0.069 * (1 - s * s) * sin(t * PI) - 0.24 * t * t);
        const u = 0.263 + 0.089 * s;
        vertex(b, v, u, 0.594 + 0.397 * t, col);
        if (j && s > -1) {
          const k = b.p.length / 3 - 1;
          b.f.push(k - 4, k - 3, k, k - 4, k, k - 1);
        }
      }
  }
}

export function createPerches(scene, glade, ground, exactGround) {
  const group = new T.Group();
  group.name = '猎场 · 家燕栖木';
  scene.add(group);
  const { x, z } = glade;
  // 旧接入没有 terrain.ground 时也取浏览器中实际显示的山体三角面。
  const hills = !exactGround && scene.getObjectByName('真实高程 · 观山村山脊与林地');
  const ray = new T.Raycaster(),
    floor = (X, Z) => {
      if (exactGround) return exactGround(X, Z);
      if (hills) {
        ray.set(V(X, ground(X, Z) + 25, Z), V(0, -1, 0));
        const hit = ray.intersectObject(hills, false)[0];
        if (hit) return hit.point.y;
      }
      return ground(X, Z);
    };
  const stem = V(x + 2.42, floor(x + 2.42, z + 8.57), z + 8.57);
  group.position.copy(stem);
  const site = (u, w, h, yaw) => {
    const X = x + u,
      Z = z + w,
      y = floor(X, Z);
    const normal = up.clone();
    if (!h) {
      const d = 0.049;
      normal.set(floor(X - d, Z) - floor(X + d, Z), 2 * d, floor(X, Z - d) - floor(X, Z + d)).normalize();
    }
    return { position: V(X, y + h, Z), yaw, normal, support: h ? 'branch' : 'ground' };
  };
  const sites = [
    site(0.866, 9.15, 0.89, -0.59),
    site(1.09, 7.01, 0, -2.84),
    site(2.08, 8.12, 1.51, -2.7),
    site(-1.28, 8.13, 0, 0.18),
  ];
  const wood = batch(),
    leaf = batch();
  twig(
    wood,
    [
      [0, -0.19, 0, 0.113],
      [-0.039, 0.07, 0.013, 0.087],
      [0.016, 0.28, -0.012, 0.076],
      [-0.019, 0.45, 0.011, 0.061],
      [0.031, 0.72, -0.029, 0.055],
      [0.092, 0.89, 0.007, 0.048],
      [0.069, 1.18, -0.054, 0.04],
      [0.122, 1.39, -0.112, 0.029],
      [0.21, 1.62, -0.157, 0.019],
      [0.167, 1.88, -0.173, 0.012],
      [0.226, 2.086, -0.235, 0.005],
      [0.27, 2.21, -0.236, 0.0018],
    ],
    13,
  );
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4;
    twig(wood, [
      [0, 0.132, 0, 0.041],
      [0.129 * cos(a), 0.043, 0.13 * sin(a), 0.035],
      [0.266 * cos(a), -0.009, 0.26 * sin(a), 0.016],
      [0.438 * cos(a), -0.095, 0.44 * sin(a), 0.004],
    ]);
  }
  const arm = (site, start, left) => {
    const p = site.position.clone().sub(stem),
      span = V(sin(site.yaw), 0, cos(site.yaw));
    const source = V(...start),
      near = p.clone().addScaledVector(span, -0.24);
    const foot = (d, r) => [...p.clone().addScaledVector(span, d).toArray(), r];
    const joint = source.clone().lerp(near, 0.49);
    joint.y -= 0.038;
    const knuckle = source.clone().lerp(near, 0.81);
    knuckle.y += 0.061;
    const end = p.clone().addScaledVector(span, 0.31);
    end.y += 0.061;
    twig(
      wood,
      [
        [...start, 0.035],
        [...joint.toArray(), 0.024],
        [...knuckle.toArray(), 0.014],
        [...near.toArray(), 0.009],
        foot(-0.122, 0.005),
        foot(-0.054, 0.0034),
        foot(0, 0.0034),
        foot(0.047, 0.0034),
        foot(0.119, 0.0029),
        foot(0.18, 0.0025),
        [...end.toArray(), 0.0007],
      ],
      12,
    );
    const fork = joint.clone().add(V(left * 0.28, 0.345, 0.24));
    twig(wood, [
      [...joint.toArray(), 0.013],
      [joint.x - 0.029, joint.y + 0.155, joint.z + 0.171, 0.007],
      [...fork.toArray(), 0.0024],
    ]);
    spray(leaf, fork, 1.18, left * 3.1);
    spray(leaf, end, 0.74, left, 3);
    spray(leaf, knuckle, 1, 0.54);
    const split = near.clone().add(V(0.03, 0.149, -0.18));
    twig(
      wood,
      [
        [...near.toArray(), 0.004],
        [near.x + 0.016, near.y + 0.053, near.z - 0.108, 0.0022],
        [...split.toArray(), 0.00084],
      ],
      6,
    );
    spray(leaf, split, 0.79, 0.64, 4);
  };
  arm(sites[0], [0.003, 0.466, 0.002], 1);
  arm(sites[2], [0.072, 1.18, -0.058], -1);
  for (let i = 0; i < 8; i++) {
    const a = 2.412 * i,
      len = 0.67 + 0.32 * cos(i * 5.18);
    const base = V(0.045 + 0.01 * i, 0.733 + 0.135 * i, -0.021 * i);
    const knee = base.clone().add(V(cos(a) * 0.21, 0.147, sin(a) * 0.21));
    const tip = base.clone().add(V(len * cos(a), 0.35 + 0.14 * cos(5 * i), len * sin(a)));
    twig(wood, [
      [...base.toArray(), 0.015],
      [...knee.toArray(), 0.011],
      [...tip.toArray(), 0.002],
    ]);
    for (let j = 0; j < 5; j++) {
      const f = a + j * 1.717,
        seg = knee.clone().lerp(tip, j * 0.25);
      const end = seg.clone().add(V(0.167 * cos(f), 0.095 + 0.075 * cos(j), 0.13 * sin(f)));
      twig(
        wood,
        [
          [...seg.toArray(), 0.0041],
          [...end.toArray(), 0.0015],
        ],
        5,
      );
      spray(leaf, end, 1.13, f);
    }
  }
  spray(leaf, V(0.27, 2.21, -0.236), 1.2, 2);
  emit(
    group,
    wood,
    new T.MeshStandardMaterial({
      vertexColors: true,
      map: tiles.bark || null,
      normalMap: tiles['bark-n'] || null,
      roughness: 0.96,
      side: T.DoubleSide,
    }),
    '家燕 · 抓握枝与树干',
  );
  const cutout = { alphaMap: tiles['sapling-leaves-alpha'] || null, alphaTest: 0.46, side: T.DoubleSide };
  const crown = emit(
    group,
    leaf,
    new T.MeshStandardMaterial({
      ...cutout,
      vertexColors: true,
      map: tiles['sapling-leaves'] || null,
      roughness: 0.84,
    }),
    '家燕 · 栖木叶丛',
  );
  // 叶柄固定在枝梢，叶尖与投影接入村落风场。鸟爪下的木质枝条不单独振动。
  crown.customDepthMaterial = new T.MeshDepthMaterial({ ...cutout, depthPacking: T.RGBADepthPacking });
  for (const material of [crown.material, crown.customDepthMaterial]) {
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, air);
      s.vertexShader =
        gustGLSL +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
       vec3 treePoint=(modelMatrix*vec4(position,1.)).xyz;
       float weightAtTip=smoothstep(.594,.991,uv.y);
       transformed+=flutter(treePoint,weightAtTip*.008,weightAtTip*.0038);`,
        );
    };
  }
  return { group, sites };
}
