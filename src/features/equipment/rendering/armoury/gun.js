import { BufferGeometry, Float32BufferAttribute } from 'three';

export default function gun(kit) {
  const { paint, tube, finish } = kit;
  const { PI, cos, sin, min, abs } = Math;
  const tau = 2 * PI, sides = [-1, 1];
  const bronze = 0x995123, gold = 0xe8a544, gilt = 0xffdf8b, ivory = 0xfff2c3;
  const ink = 0x13232a, moss = 0x135446, jade = 0x229578, mint = 0x78e7bc;
  const polished = new Set([gilt, ivory, mint]);
  const parts = new Map();
  const polar = (a, r, z) => [r * cos(a), r * sin(a), z];

  // Relief is drawn in millimetres. A repeated point closes a row at a tip.
  function strip(rows, colors, material) {
    colors.forEach((color, j) => {
      const surface = material || (polished.has(color) ? 'edge' : 'metal');
      const key = surface + color;
      if (!parts.has(key)) parts.set(key, { surface, color, xyz: [] });
      const { xyz } = parts.get(key);
      for (let i = 1; i < rows.length; i++) {
        const p = rows[i - 1], q = rows[i];
        if (p[j] !== p[j + 1]) xyz.push(...p[j], ...p[j + 1], ...q[j + 1]);
        if (q[j] !== q[j + 1]) xyz.push(...p[j], ...q[j + 1], ...q[j]);
      }
    });
  }
  function turn(origin, sign, profile) {
    let prev;
    for (const [d, r, color] of profile) {
      const z = origin + sign * d;
      const row = r ? Array.from({ length: 17 }, (_, i) => polar(sign * tau * i / 16, r, z))
        : Array(17).fill([0, 0, z]);
      if (prev) strip([prev, row], Array(16).fill(color));
      prev = row;
    }
  }

  // Long, tapered streaks under the red lacquer follow the shared wood grain.
  tube([0, 0, -0.49], [0, 0, 1.18], 0.02, 0.02, 0x902f21, 'wood', 20);
  for (const [start, end] of [[-464, -87], [87, 273], [447, 1160]]) {
    for (let k = 0; k < 9; k++) {
      const rows = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8, f = 0.09 + 0.08 * sin(k * 1.6) + t * (0.74 + 0.08 * cos(k));
        const a = k * tau / 9 + 0.085 * sin(k + 4 * t) + 0.034 * cos(11 * t - k);
        const w = (0.042 + 0.023 * cos(k)) * sin(PI * t), z = start + f * (end - start);
        const left = polar(a - w, 20.2, z);
        rows.push([left, i && i < 8 ? polar(a + w, 20.2, z) : left]);
      }
      strip(rows, [k % 3 ? 0x6b211a : 0xc6572e], 'wood');
    }
  }

  // Low silk bindings at both hand centres. The opposite pitches meet the
  // wrists symmetrically, with metal stops beyond the fingers.
  for (const grip of [0, 360]) {
    tube([0, 0, (grip - 82) / 1000], [0, 0, (grip + 82) / 1000], 0.0205, 0.0205, ink, 'soft', 16);
    const rows = [];
    for (let i = 0; i <= 7 * 16; i++) {
      const a = tau * i / 16, z = grip + (grip ? -1 : 1) * (22 * i / 16 - 77);
      rows.push([polar(a, 20.4, z - 10), polar(a, 21.9, z - 7),
        polar(a, 21.4, z + 7), polar(a, 20.4, z + 10)]);
    }
    strip(rows.reverse(), [0x568887, 0x254548, 0x172d35], 'soft');
    for (const s of sides) turn(grip, s, [[76, 20], [79, 23, bronze], [86, 23, gold], [91, 20, gilt]]);
  }

  // Mirrored blunt ferrules. Each has a recessed jade end and eight folded
  // gold leaves set into the dark green field between the turned rims.
  for (const s of sides) {
    const end = s > 0 ? 1270 : -580;
    turn(end, -s, [
      [3, 0], [3, 11, jade], [0, 14, gilt], [0, 23, gold], [6, 30, gilt],
      [15, 30, gold], [19, 27, bronze], [25, 27, ink], [29, 29, gilt],
      [34, 29, gold], [38, 26, bronze], [87, 26, moss], [91, 29, gold],
      [99, 29, gilt], [103, 25, bronze], [108, 24, gold], [112, 20, gilt],
    ]);
    for (let i = 0; i < 8; i++) {
      const p = (u, r, d) => polar(i * PI / 4 - s * u, r, end - s * d);
      const base = p(0, 26.5, 37), tip = p(0, 26.6, 87);
      const broad = [p(-0.36, 26.6, 53), p(0, 30, 48), p(0.36, 26.6, 53)];
      const fold = [p(-0.21, 26.6, 64), p(0, 29, 72), p(0.21, 26.6, 64)];
      strip([[base, base, base], broad], [bronze, gold]);
      strip([broad, fold, [tip, tip, tip]], [gold, gilt]);
    }
  }

  // Four cloud scrolls curl out of the heel. Their narrow offshoots and
  // long alternating points leave the lacquer visible between the curls.
  for (let i = 0; i < 4; i++) {
    const phase = i * PI / 2, length = i % 2 ? 0.72 : 1;
    const scroll = (path, colors) => strip(path.map(([d, a, w]) => {
      const z = -470 + d * length;
      if (!w) return Array(3).fill(polar(phase + a, 20.5, z));
      return [polar(phase + a - w, 20.4, z), polar(phase + a, 22.6, z),
        polar(phase + a + w, 20.4, z)];
    }), colors);
    scroll([[0, 0, 0.26], [24, 0.18, 0.21], [49, 0.24, 0.18], [79, 0.17, 0.15],
      [105, -0.06, 0.12], [132, -0.16, 0.09], [156, -0.09, 0.05], [177, 0.12, 0]], [gold, gilt]);
    scroll([[12, -0.05, 0], [35, -0.23, 0.18], [62, -0.48, 0.14], [82, -0.44, 0.12],
      [88, -0.23, 0.1], [81, -0.1, 0.075], [69, -0.14, 0.05], [67, -0.29, 0]], [jade, mint]);
    scroll([[60, 0.27, 0], [74, 0.49, 0.13], [95, 0.56, 0.12],
      [115, 0.45, 0.09], [127, 0.29, 0]], [bronze, gold]);
  }

  // The tail winds twice and a quarter around the shaft, then straightens
  // into the neck. Scales and dorsal fins follow the same tapered section.
  function back(t, u, lift = 0) {
    const phase = t < 0.8 ? t : 0.9 - 2.5 * (1 - t) ** 2;
    const width = 0.05 + 0.95 * min(1, 3.4 * t);
    const a = PI / 2 + 2.5 * tau * (phase - 0.9) + 0.59 * u * width;
    const r = 20 + width * (12 - 13 * u * u + lift);
    return polar(a, r, 507 + 540 * t);
  }
  const body = [];
  for (let i = 0; i <= 64; i++)
    body.push([-1, -0.83, -0.53, 0, 0.53, 0.83, 1].map(u => back(i / 64, u)));
  strip(body, [bronze, gold, moss, moss, gilt, bronze]);
  for (let i = 1; i <= 28; i++) {
    for (const u of [-0.53, 0, 0.53]) {
      const t = (i + (u ? 0.5 : 0)) / 30;
      const p = (dt, du, h) => back(t + dt / 30, u + du, h);
      const tip = p(-0.71, 0, 1.7), root = p(0.61, 0, -0.4);
      const rim = [p(-0.28, -0.27, 0.3), p(-0.46, 0, 3), p(-0.28, 0.27, 0.3)];
      const ridge = [p(0.24, -0.3, -0.3), p(0.08, 0, 2.5), p(0.24, 0.3, -0.3)];
      strip([[tip, tip, tip], rim], [gold, gilt]);
      strip([rim, ridge, [root, root, root]], u ? [jade, mint] : [gold, bronze]);
    }
    const t = i / 30, fin = back(t - 0.029, 0, 8 + 3 * sin(PI * t));
    const l = back(t, -0.11, 0), r = back(t, 0.11, 0), root = back(t + 0.022, 0, 0);
    strip([[fin, fin, fin], [l, back(t - 0.004, 0, 6), r], [root, root, root]], [gold, gilt]);
    strip([[l, r], [fin, fin]], [bronze]);
  }

  // A broad brow narrows into an upturned muzzle. The lower jaw is separate,
  // leaving a shadow line between its rim and the upper lip.
  function jaw(stations, colors) {
    const rows = stations.map(([z, w, bottom, top]) =>
      [[-0.55, 0], [-1, 0.36], [-0.88, 0.72], [-0.45, 0.94], [0, 1],
        [0.45, 0.94], [0.88, 0.72], [1, 0.36], [0.55, 0], [-0.55, 0]]
        .map(([u, v]) => [w * u, bottom + (top - bottom) * v, z]));
    strip(rows.reverse(), colors);
    for (const row of [rows[0].reverse(), rows.at(-1)]) {
      const centre = [0, (row[0][1] + row[4][1]) / 2, row[0][2]];
      strip([row, Array(row.length).fill(centre)], colors);
    }
  }
  jaw([[1022, 10, 14, 27], [1047, 19, 13, 38], [1067, 27, 13, 49],
    [1081, 25, 15, 48], [1096, 20, 20, 39], [1117, 13, 26, 35],
    [1127, 16, 26, 40], [1139, 15, 25, 38], [1144, 11, 27, 33]],
  [bronze, jade, gold, gilt, gold, gold, moss, bronze, ink]);
  jaw([[1086, 15, 14, 27], [1107, 16, 14, 24], [1130, 14, 15, 23], [1142, 10, 17, 24]],
    [bronze, gold, gilt, ink, ink, gilt, gold, bronze, bronze]);

  // Faceted, tapering horns, mane locks and whiskers. Sections lie across
  // the staff, so the sweeping shapes can be mirrored without extra meshes.
  function lock(s, points, colors) {
    const step = points[0][2] < points.at(-1)[2] ? tau / 5 : -tau / 5;
    const rows = points.map(([x, y, z, r]) => r
      ? Array.from({ length: 6 }, (_, i) => [s * x + r * cos(step * i), y + r * sin(step * i), z])
      : Array(6).fill([s * x, y, z]));
    strip(rows, colors);
  }
  const horn = [gilt, ivory, gold, bronze, gold];
  for (const s of sides) {
    lock(s, [[14, 38, 1073, 7], [18, 47, 1057, 6], [20, 49, 1035, 4],
      [23, 55, 1017, 3], [21, 56, 997, 0]], horn);
    lock(s, [[20, 49, 1036, 3.6], [28, 54, 1026, 2.7], [32, 53, 1014, 0]], horn);
    for (let k = 0; k < 3; k++) {
      const y = 33 - 9 * k, z = 1075 + 7 * k;
      lock(s, [[17, y, z, 5], [28, y, z - 9, 7], [34, y - 2, z - 29, 4],
        [29, y - 7, z - 55 + 4 * k, 0]], [gold, gilt, jade, moss, bronze]);
    }
    lock(s, [[12, 29, 1137, 2], [21, 27, 1126, 2.3], [28, 17, 1112, 2],
      [37, 12, 1092, 1.7], [40, 17, 1079, 1.4], [39, 24, 1074, 0]], horn);
    lock(s, [[16, 33, 1099, 2], [23, 40, 1082, 5], [25, 43, 1067, 4],
      [29, 40, 1042, 0]], horn);
    lock(s, [[13, 27, 1111, 2.6], [14, 21, 1115, 1.9], [14, 18, 1119, 0]], horn);
    // Almond-shaped eye sockets, garnet irises and small gold catches.
    function inset(x, y, z, h, w, colors) {
      let prev;
      for (const [depth, scale, color] of [[-5, 1.1], [0, 1, colors[0]], [1, 0.7, colors[1]],
        [2, 0.37, colors[2]], [2.4, 0, colors[3]]]) {
        const row = scale ? Array.from({ length: 9 }, (_, i) => {
          const a = tau * i / 8, u = scale * cos(a);
          return [s * (x + depth - 2 * u), y - s * h * scale * sin(a) - u, z + w * u];
        }) : Array(9).fill([s * (x + depth), y, z]);
        if (prev) strip([prev, row], Array(8).fill(color));
        prev = row;
      }
    }
    inset(23, 33, 1086, 5.6, 9, [bronze, ink, 0xff5724, ivory]);
    inset(14, 34, 1132, 2.4, 4, [gold, gilt, bronze, ink]);
  }

  // A luminous jade pearl sits in a gold socket just beyond the jaws.
  const pearl = (x, y, z) => [x / 1000, y / 1000, z / 1000];
  tube(pearl(0, 19, 1164), pearl(0, 29, 1164), 0.014, 0.012, gold, 'metal', 12);
  let prev;
  for (let j = 0; j <= 6; j++) {
    const t = j * PI / 6, y = 33 - 12 * cos(t);
    const row = j && j < 6 ? Array.from({ length: 13 }, (_, i) =>
      [12 * sin(t) * cos(tau * i / 12), y, 1164 - 12 * sin(t) * sin(tau * i / 12)])
      : Array(13).fill([0, y, 1164]);
    if (prev) strip([prev, row], Array(12).fill(j < 4 ? jade : mint), 'glass');
    prev = row;
  }

  for (const { surface, color, xyz } of parts.values()) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(xyz, 3));
    geometry.scale(0.001, 0.001, 0.001);
    geometry.computeVertexNormals();
    paint(geometry, color, surface);
  }
  return finish('盘龙棍 · 苍龙戏珠');
}
