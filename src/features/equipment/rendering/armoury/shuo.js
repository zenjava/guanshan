import { BufferGeometry, Float32BufferAttribute } from 'three';

// Ornament coordinates use thousandths of one scene unit, with the wrist at zero.
export default function shuo(kit) {
  const { paint, profile, wire, finish } = kit;
  const { sin, cos, PI } = Math;
  const pair = [-1, 1], tau = PI * 2;
  const iron = 0x202e40, indigo = 0x173966, steel = 0x50657a, frost = 0xedfbff;
  const bronze = 0x98522d, gold = 0xe4aa52, pale = 0xffdc89, blue = 0x29c7df;
  const parts = new Map();
  function tri(color, surface, a, b, c) {
    const key = surface + color;
    if (!parts.has(key)) parts.set(key, { color, surface, xyz: [] });
    parts.get(key).xyz.push(...a, ...b, ...c);
  }
  function strip(rows, color, surface = 'metal') {
    for (let i = 1; i < rows.length; i++) {
      const [a, b] = rows[i - 1], [c, d] = rows[i];
      if (a !== b) tri(color, surface, a, b, c);
      if (c !== d) tri(color, surface, c, b, d);
    }
  }
  const polar = (r, a, z) => [r * cos(a), r * sin(a), z];

  // A continuous lacquer shaft separates the two panels of gold arrowhead inlay.
  const lathe = [
    [-470, 0, gold], [-464, 17, steel], [-451, 27, pale, 'edge'], [-446, 27, iron],
    [-419, 24, gold], [-415, 22, indigo], [-335, 22, pale, 'edge'], [-330, 23, bronze],
    [-324, 20, 0x50312e, 'wood'], [698, 20, bronze], [704, 23, pale, 'edge'],
    [709, 22, indigo], [789, 22, gold], [793, 23, bronze], [798, 20, 0x50312e, 'wood'],
    [1030, 20, indigo, 'soft'], [1062, 34, gold], [1068, 36, pale, 'edge'],
    [1073, 36, steel], [1087, 31, gold], [1093, 34, iron], [1198, 34, bronze],
    [1204, 37, pale, 'edge'], [1210, 37, indigo], [1226, 32, gold],
    [1231, 34, bronze], [1255, 25, pale, 'edge'], [1260, 25, iron], [1260, 0],
  ];
  const rings = lathe.map(([z, r]) => Array.from({ length: 17 }, (_, i) => polar(r, i * tau / 16, z)));
  for (let i = 1; i < rings.length; i++) {
    const [, , color, surface] = lathe[i - 1];
    for (let j = 0; j < 16; j++) {
      const a = rings[i - 1], b = rings[i];
      if (i > 1) tri(color, surface || 'metal', a[j], a[j + 1], b[j]);
      if (i < rings.length - 1) tri(color, surface || 'metal', b[j], a[j + 1], b[j + 1]);
    }
  }
  for (const start of [-415, 709]) for (let i = 0; i < 8; i++) {
    const at = (dz, u, r = 22.45) => polar(r, i * PI / 4 + u, start + dz);
    for (const s of pair) {
      tri(gold, 'metal', at(3, 0), at(23, s * 0.31), at(15, 0));
      tri(pale, 'edge', at(23, s * 0.31), at(15, 0), at(48, 0, 23));
      tri(blue, 'glass', at(31, s * 0.31), at(66, 0), at(77, 0));
    }
  }

  // A dark, nearly square spine breaks into two long flutes and a silver bevel.
  const stations = [
    [1250, 19, 15], [1275, 23, 16], [1294, 33, 17], [1311, 38, 17],
    [1360, 38, 16], [1470, 35, 15], [1610, 30, 13], [1720, 21, 10],
    [1810, 10, 6], [1850, 3.8, 2.5],
  ];
  const cuts = [[0, 1], [0.13, 0.92], [0.19, 0.64], [0.32, 0.51], [0.52, 0.47],
    [0.56, 0.54], [0.81, 0.35], [0.96, 0.11], [1, 0]];
  const tip = [0, 0, 1870];
  for (const x of pair) for (const y of pair) {
    const colors = [steel, iron, 0x355275, indigo, 0x96d3dc, y > 0 ? 0xb7cfdb : 0x89a0b6, 0xd8e6eb, frost];
    const rows = stations.map(([z, w, h]) => cuts.map(([u, v]) => [x * h * v, y * w * u, z]));
    colors.forEach((color, j) => {
      const bands = rows.map(row => x === y ? [row[j], row[j + 1]] : [row[j + 1], row[j]]);
      strip([...bands, [tip, tip]], color, j === 4 || j >= 6 ? 'edge' : 'metal');
    });
    // The broken gold flight feathers follow the slope of the recessed blue face.
    const feather = (z, u) => {
      const t = (z - 1360) / 110;
      return [x * ((16 - t) * (0.51 - 0.2 * (u - 0.32)) + 0.27), y * (38 - 3 * t) * u, z];
    };
    for (let k = 0; k < 5; k++) {
      const z = 1361 + k * 18;
      tri(k === 0 ? pale : gold, 'edge', feather(z, 0.33), feather(z + 11, 0.33), feather(z + 24, 0.51));
    }
  }

  // Arched neck, cheek, bridge and muzzle. Each station spans the crest and throat.
  const head = [
    [1090, 12, 1210, 8, 24], [1102, 40, 1190, 35, 26], [1119, 67, 1183, 48, 23],
    [1148, 86, 1184, 57, 20], [1177, 94, 1190, 53, 22], [1196, 95, 1201, 47, 25],
    [1212, 91, 1215, 52, 20], [1227, 77, 1228, 49, 14], [1242, 68, 1241, 45, 11],
    [1257, 66, 1258, 41, 13], [1266, 58, 1265, 46, 8],
  ];
  function horse(i, t, side) {
    const [z, y, Z, Y, r] = head[i], q = (1 - cos(t * PI)) / 2;
    return [side * r * sin(t * PI), y + (Y - y) * q, z + (Z - z) * q];
  }
  // The skirt of each bezel sinks into the curved surface supporting the stone.
  function jewel(side, x, y, z, h, w, depth, color, rim) {
    const at = (a, r, d) => [side * (x + depth * d), y + h * r * sin(a), z + w * r * cos(a)];
    for (let i = 0; i < 12; i++) {
      const a = i * tau / 12, b = (i + 1) * tau / 12;
      const l = at(a, 0.72, 0.62), r = at(b, 0.72, 0.62);
      strip([[at(a, 1, -1), at(b, 1, -1)], [at(a, 1, 0), at(b, 1, 0)], [l, r]], rim, 'edge');
      tri(color, 'glass', l, r, at(0, 0, 1));
    }
  }
  const nose = [0, 52, 1269];
  for (const s of pair) {
    for (let j = 0; j < 8; j++) {
      const pairs = head.map((_, i) => [horse(i, j / 8, s), horse(i, (j + 1) / 8, s)]);
      strip([...pairs, [nose, nose]], [pale, gold, 0xd4934c, 0xb97738, 0xac6a33, bronze, 0x753e27, iron][j]);
    }
    const ear = [[1179, 85], [1171, 115], [1187, 106], [1195, 89]];
    profile(ear.map(([z, y]) => [z / 1000, y / 1000]), 0.007, gold, 'metal', 0.0012, s * 0.009);
    tri(iron, 'metal', [s * 14, 108, 1176], [s * 14, 102, 1184], [s * 14, 92, 1185]);
    jewel(s, 20, 78, 1211, 5.4, 7.4, 4, blue, iron);
    jewel(s, 12, 55, 1259, 3, 4.5, 2, iron, bronze);
    const rein = pts => wire(pts.map(p => p.map(n => n / 1000)), 0.0019, pale, 'edge', 5);
    rein([horse(4, 0, s), horse(4, 0.25, s), horse(5, 0.5, s), horse(6, 0.66, s),
      horse(7, 0.7, s), horse(8, 0.65, s)]);
    rein([0, 0.25, 0.5, 0.75, 1].map(t => horse(8, t, s)));
    jewel(s, 24, 71, 1199, 6, 6, 4, indigo, pale);
    jewel(s, 31, 0, 1147, 24, 37, 10, blue, gold);
    // A gilt crescent and a four-point star inset on the blue breastplate.
    const moon = (y, z) => [s * (41.6 - 3.8 * Math.hypot(y / 17.28, z / 26.64)), y, 1147 + z];
    const arc = [];
    for (let j = 0; j <= 16; j++) {
      const a = PI * j / 16, y = cos(a) * 14;
      arc.push([moon(y, 2 - 21 * sin(a)), moon(y, 2 - 12 * sin(a))]);
    }
    arc[0][1] = arc[0][0];
    arc[16][1] = arc[16][0];
    strip(arc, pale, 'edge');
    for (const d of pair) for (const e of pair) {
      tri(frost, 'edge', moon(0, 10), moon(8 * d, 10), moon(d * 2, 10 + e * 2));
      tri(pale, 'edge', moon(0, 10), moon(d * 2, 10 + e * 2), moon(0, 10 + e * 10));
    }
    // Locks of a silver mane break the silhouette behind the ears.
    for (let i = 0; i < 8; i++) {
      const k = 1 + Math.floor(i / 2), [z, y] = head[k];
      const dz = i % 2 ? 10 : -4;
      const root = horse(k, i % 2 ? 0.23 : 0.125, s), end = [s * 5, y + 10 - i, z - 48 + dz];
      const fold = [s * 15, y + 8, z - 17 + dz];
      for (const d of pair) {
        const outer = [s * (9 + 5 * d), y + 8 - d * 8, z - 16 + dz];
        strip([[root, root], [fold, outer], [end, end]], d > 0 ? steel : frost, 'edge');
      }
    }
  }

  // Sapphire and white silk stream from beneath the mane in unequal, folded locks.
  const silk = [0x122654, 0x254a93, 0x286caf, 0x69bde0, 0xb5dfec, 0xf2f6e8];
  for (let i = 0; i < 52; i++) {
    const fine = i >= 26, phase = i * 2.39996, spread = 0.5 + 0.5 * cos(i * 4.73);
    const length = 174 + spread * 74 + 34 * sin(i * 1.71) + (fine ? 27 : 0);
    const lock = [];
    for (let j = 0; j <= 11; j++) {
      const t = j / 11, angle = phase + t * (0.85 + 0.31 * sin(phase + 6 * t));
      const r = 31 + (21 + spread * 35) * sin(2.7 * t) + 12 * t;
      const width = (fine ? 1.45 : 11) * (1 - 0.965 * t * t);
      const point = d => {
        const [x, y, z] = polar(r + (d === 0 ? width * 0.38 : 0), angle, 1067 - length * t);
        return [x - d * width * sin(angle) + 21 * t * sin(t * 7),
          y + d * width * cos(angle) - 61 * t * t, z];
      };
      lock.push([point(-1), point(0), point(1)]);
    }
    if (fine) strip(lock.map(([a, , b]) => [a, b]), i % 4 === 0 ? gold : silk[i % 6], 'soft');
    else {
      const shade = Math.floor(4.9 * spread);
      strip(lock.map(([a, b]) => [a, b]), silk[shade], 'soft');
      strip(lock.map(([, a, b]) => [a, b]), silk[shade + 1], 'soft');
    }
  }
  for (const { color, surface, xyz } of parts.values()) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(xyz, 3));
    g.scale(0.001, 0.001, 0.001);
    g.computeVertexNormals();
    paint(g, color, surface);
  }
  return finish('铁脊马槊 · 霜鬃踏月');
}
