import * as T from 'three';

const { PI, sin, cos, sqrt } = Math;
const gold = 0xe8ae54, light = 0xffdf89, bronze = 0x995022;
const midnight = 0x172f43, sea = 0x215568, jade = 0x4fc6b6, ember = 0xec4126;
const polar = (a, r, z) => [cos(a) * r, sin(a) * r, z];

export default function liuxing(kit) {
  const { paint, tube, profile, finish } = kit;
  const panels = new Map();
  function facet(color, surface, a, b, c, d) {
    const key = surface + color;
    if (!panels.has(key)) panels.set(key, { color, surface, positions: [] });
    const p = panels.get(key).positions;
    p.push(...a, ...b, ...c);
    if (d) p.push(...a, ...c, ...d);
  }
  function batch(name) {
    for (const { color, surface, positions } of panels.values()) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      g.computeVertexNormals();
      paint(g, color, surface);
    }
    panels.clear();
    return finish(name);
  }
  // Each row specifies the tint and finish of the strip leading to the next row.
  function shell(rows, sides = 16) {
    for (let i = 0; i < sides; i++) {
      const a = 2 * PI * i / sides, b = 2 * PI * (i + 1) / sides;
      for (let j = 1; j < rows.length; j++) {
        const [z, r, color, surface = 'metal'] = rows[j - 1], [Z, R] = rows[j];
        if (r) facet(color, surface, polar(a, r, z), polar(b, r, z), polar(b, R, Z));
        if (R) facet(color, surface, polar(a, r, z), polar(b, R, Z), polar(a, R, Z));
      }
    }
  }

  // Ink-blue crossed silk, oxblood lacquer and a row of gilt feather tips.
  shell([
    [-0.138, 0, jade], [-0.135, 0.013, gold], [-0.126, 0.026, bronze],
    [-0.111, 0.028, light, 'edge'], [-0.105, 0.027, sea], [-0.096, 0.022, midnight, 'soft'],
    [0.085, 0.021, bronze], [0.09, 0.026, light, 'edge'], [0.096, 0.026, sea],
    [0.111, 0.025, gold], [0.117, 0.021, 0x942821, 'wood'], [0.352, 0.0175, bronze],
    [0.358, 0.022, light, 'edge'], [0.363, 0.022, midnight], [0.405, 0.025, bronze],
    [0.409, 0.028, gold, 'edge'], [0.417, 0.028, sea], [0.43, 0.022, light, 'edge'],
    [0.434, 0.023, bronze], [0.448, 0.017, midnight], [0.448, 0],
  ]);
  for (const side of [-1, 1]) {
    const strand = (i, v) => {
      const u = i / 80, a = 10 * PI * u;
      const r = 0.0238 - 0.001 * u + side * 0.0007 * cos(a) + 0.0006 * sin(PI * v);
      return polar(a * side, r, -0.095 + 0.18 * u + (v - 0.5) * 0.012);
    };
    for (let i = 0; i < 80; i++) for (const v of [0, 0.5]) {
      facet(side > 0 ? 0x327074 : 0x234055, 'soft', strand(i, v), strand(i + 1, v),
        strand(i + 1, v + 0.5), strand(i, v + 0.5));
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = PI * i / 4;
    for (const sign of [-1, 1]) {
      const base = polar(a, 0.0225, 0.36), tip = polar(a + 0.25, 0.019, 0.285 + (i % 2) * 0.028);
      const ridge = polar(a + 0.09, 0.022, 0.338), side = polar(a + sign * 0.29, 0.019, 0.35);
      facet(sign > 0 ? gold : bronze, 'metal', base, side, ridge);
      facet(sign > 0 ? light : gold, 'edge', ridge, side, tip);
      facet(sign > 0 ? jade : sea, 'metal', polar(a, 0.023, 0.364),
        polar(a + sign * 0.3, 0.024, 0.38), polar(a, 0.026, 0.405));
    }
  }
  const pivot = 0.475;
  for (const sign of [-1, 1]) {
    profile([[0.43, -0.012], [0.478, -0.014], [0.489, -0.007], [0.489, 0.007],
      [0.478, 0.014], [0.43, 0.012]], 0.007, gold, 'metal', 0.001, sign * 0.014);
    tube([sign * 0.017, 0, pivot], [sign * 0.021, 0, pivot], 0.009, 0.006, jade, 'edge', 8);
  }
  tube([-0.018, 0, pivot], [0.018, 0, pivot], 0.005, 0.005, bronze, 'metal', 8);
  const root = batch('流星锤 · 金乌巡海');

  // The head rotates about its eye. The spiral ribs and the eight stars share
  // the same spherical ground, including the narrow spaces between the rays.
  const center = 0.148, nose = 0.26;
  const radius = z => sqrt(0.102 ** 2 - z ** 2);
  paint(new T.TorusGeometry(0.0195, 0.0055, 6, 14).rotateY(PI / 2).translate(0, 0, 0.014), gold, 'edge');
  shell([
    [0.026, 0, bronze], [0.026, 0.021, gold], [0.033, 0.03, light, 'edge'],
    [0.038, 0.03, 0x982325], [0.048, 0.036, bronze], [0.051, 0.044, light, 'edge'],
    [0.057, 0.046, gold], [0.064, 0.049],
  ]);
  const ribs = [
    // axial offset, sweep, half width, relief
    [-0.092, -0.45, 0.21, 0.003], [-0.08, -0.25, 0.29, 0.009],
    [-0.054, -0.09, 0.215, 0.014], [-0.026, -0.036, 0.14, 0.013],
    [0, 0, 0.103, 0.019], [0.026, 0.036, 0.14, 0.013],
    [0.054, 0.09, 0.215, 0.014], [0.08, 0.25, 0.29, 0.009], [0.092, 0.45, 0.21, 0.003],
  ];
  shell(ribs.map(([z]) => [center + z, radius(z), midnight]), 32);
  shell([
    [0.231, 0.045, gold], [0.239, 0.046, light, 'edge'], [0.244, 0.046, bronze],
    [0.25, 0.033, sea], [0.252, 0.025, gold, 'edge'], [0.255, 0.021, ember, 'glass'], [nose, 0],
  ]);
  for (let i = 0; i < 8; i++) {
    const base = i * PI / 4, axis = base + PI / 8;
    const rib = (j, k) => {
      const [z, twist, width, h] = ribs[j];
      return polar(base + twist + width * k / 2, radius(z) - 0.0006 + h * (1 - Math.abs(k) / 2), center + z);
    };
    for (let j = 1; j < ribs.length; j++) for (let k = -2; k < 2; k++) {
      facet([bronze, sea, jade, gold][k + 2], k === 1 ? 'edge' : 'metal',
        rib(j - 1, k), rib(j - 1, k + 1), rib(j, k + 1), rib(j, k));
    }
    const ray = (j, size, h) => {
      const a = j * PI / 8, s = size * (j % 2 ? 0.34 : j % 4 ? 0.66 : 1);
      const z = 0.046 * cos(a) * s;
      return polar(axis + 0.259 * sin(a) * s, radius(z) + h, center + z);
    };
    for (let j = 0; j < 16; j++) {
      const a = ray(j, 1, 0.0005), d = ray(j + 1, 1, 0.0005);
      const b = ray(j, 0.77, 0.006), c = ray(j + 1, 0.77, 0.006);
      facet(bronze, 'metal', ray(j, 1, -0.002), ray(j + 1, 1, -0.002), d, a);
      facet(j % 2 ? bronze : gold, 'metal', a, d, c, b);
      facet(j % 2 ? gold : light, 'edge', b, c, polar(axis, 0.112, center));
    }
    const gem = (j, r = 0.11) => polar(axis + 0.087 * cos(PI * j / 4), r, center + 0.011 * sin(PI * j / 4));
    for (let j = 0; j < 8; j++) {
      facet(bronze, 'metal', gem(j, 0.101), gem(j + 1, 0.101), gem(j + 1), gem(j));
      facet(j % 2 ? ember : 0xff7937, 'glass', gem(j), gem(j + 1), polar(axis, 0.122, center));
    }
  }
  const head = batch('金乌 · 八芒衔珠');

  // Extend the two straight runs of each link without stretching its cross section.
  const count = 18, pitch = 0.03;
  const ring = new T.TorusGeometry(0.0125, 0.0045, 6, 12).rotateZ(PI / 12);
  const p = ring.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.sign(p.getY(i)) * 0.007);
  paint(ring.rotateX(PI / 2), 0xffffff, 'metal');
  const [link] = finish('链环').children;
  const chain = new T.InstancedMesh(link.geometry, link.material, count);
  chain.name = '金乌 · 错色连环';
  chain.castShadow = chain.receiveShadow = true;
  chain.instanceMatrix.setUsage(T.DynamicDrawUsage);
  chain.boundingSphere = new T.Sphere(new T.Vector3(0, 0, pivot), count * pitch + 0.03);
  for (let i = 0; i < count; i++)
    chain.setColorAt(i, new T.Color(i % 6 === 0 || i === count - 1 ? gold : i % 2 ? 0xa6c2cc : 0x708b9b));
  root.add(chain, head);

  const tip = new T.Vector3(), cursor = new T.Vector3(), tangent = new T.Vector3();
  const frame = new T.Matrix4(), rotation = new T.Euler();
  const step = (t, a, b) => T.MathUtils.smoothstep(t, a, b);
  const pulse = (t, a, b) => t <= a || t >= b ? 0 : sin(PI * (t - a) / (b - a)) ** 2;
  // The resting socket tilts up by 15 degrees. Carry momentum past the
  // horizontal at contact, then ease into a small settling swing.
  const rest = PI * 7 / 12, windup = 0.18, rebound = 0.1;
  const sweep = (rest + windup) / step(0.54, 0.17, 0.605);
  let last;
  function swing(t) {
    if (t <= 0 || t >= 1) t = 0;
    if (last === t) return;
    last = t;
    const angle = rest + windup * step(t, 0, 0.17) - sweep * step(t, 0.17, 0.605)
      + (sweep - windup + rebound) * step(t, 0.605, 0.935) - rebound * step(t, 0.935, 1);
    const lag = 0.55 * pulse(t, 0.14, 0.54) - 0.45 * pulse(t, 0.54, 0.95) - 0.1 * pulse(t, 0, 0.17);
    const roll = 0.19 + 1.06 * pulse(t, 0.1, 0.99);
    cursor.set(0, 0, pivot);
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1);
      rotation.set(angle + (2 * u - 1) * lag, 0.16 * lag * u, roll * u + 0.38 * sin(PI * u) + (i % 2 ? 0 : PI / 2));
      frame.makeRotationFromEuler(rotation);
      tangent.setFromMatrixColumn(frame, 2);
      cursor.addScaledVector(tangent, pitch / 2 - (i === 0 ? 0.005 : 0));
      chain.setMatrixAt(i, frame.setPosition(cursor));
      cursor.addScaledVector(tangent, pitch / 2);
    }
    chain.instanceMatrix.needsUpdate = true;
    chain.boundingBox = null;
    head.position.copy(cursor);
    head.rotation.copy(rotation);
    tip.copy(cursor).addScaledVector(tangent, nose);
  }
  root.userData.tip = tip;
  root.userData.swing = swing;
  swing(-1);
  return root;
}
