import * as T from 'three';

// All dimensions are in millimetres about the centre of the single grip.
export default function mace(kit) {
  const { paint, finish } = kit;
  const { PI, sin, cos } = Math;
  const gold = [0xe7ad51, 'edge'], sun = [0xffdf94, 'edge'], silver = [0xeaf6fb, 'edge'];
  const bronze = [0x975c2a], shadow = [0x4c3023], iron = [0x243849], blue = [0x445e70];
  const jade = [0x36b499, 'glass'], enamel = [0x0d4d49, 'glass'], jadeLight = [0x9ee3be, 'glass'];
  const cord = [0x702632, 'soft'], fold = [0x421e2a, 'soft'], seam = [0xaa5741, 'soft'];
  const vertices = new Map();
  function tri(material, a, b, c) {
    if (!vertices.has(material)) vertices.set(material, []);
    vertices.get(material).push(...a, ...b, ...c);
  }
  function join(material, a, b, closed = true) {
    for (let i = 0; i < a.length - (closed ? 0 : 1); i++) {
      const j = (i + 1) % a.length;
      tri(material, a[i], a[j], b[j]);
      tri(material, a[i], b[j], b[i]);
    }
  }
  function fan(material, ring, centre) {
    ring.forEach((p, i) => tri(material, p, ring[(i + 1) % ring.length], centre));
  }
  const around = (n, at) => Array.from({length: n}, (_, i) => at(i * 2 * PI / n));
  const polar = (a, r, u, z) => [r * cos(a) - u * sin(a), r * sin(a) + u * cos(a), z];

  // Each quadrant runs between the centres of two striking flats. The
  // recessed bed rises flush with the flats just before the blunt end.
  const face = [
    [-.89, .89], [-.78, 1], [-.65, .966], [-.40, .80], [-.34, .80], [-.29, .71],
    [.29, .71], [.34, .80], [.40, .80], [.65, .966], [.78, 1], [.89, .89],
  ];
  const steel = [0x9caeb7], bevel = [0xc6d6dc, 'edge'], wall = [0x678299];
  const facets = [silver, bevel, steel, wall, blue, iron, blue, wall, steel, bevel, silver];
  const taper = z => 24 - (z - 150) * .011;
  const sections = [[119, 24, 0], [150, 24, 0], [795, taper(795), 0],
    [822, 16.6, .46], [835, 15, 1], [840, 11, 1]];
  for (let q = 0; q < 4; q++) {
    const angle = q * PI / 2, yang = q % 2 === 0;
    const metal = yang ? sun : silver;
    let previous;
    for (const [z, r, fill] of sections) {
      const row = face.map(([u, h]) => polar(angle, r * (h + (Math.max(h, .965) - h) * fill),
        r * u * (1 + fill * .075 / .89), z));
      for (let i = 0; i < facets.length; i++) {
        if (previous) {
          const mat = z === 840 ? bevel : z === 835 ? steel : facets[i];
          tri(mat, previous[i], previous[i + 1], row[i + 1]);
          tri(mat, previous[i], row[i + 1], row[i]);
        }
        if (z === 840) tri(steel, row[i], row[i + 1], [0, 0, z]);
      }
      previous = row;
    }

    // Opposite pairs carry a gold sun or a silver crescent. The two
    // halves of each long inlay meet at a fine raised spine.
    const bed = (u, z, lift = .24) => polar(angle, .71 * taper(z) + lift, u, z);
    const lozenge = (z, w, h, mat, u = 0) => fan(mat,
      [bed(u, z - h), bed(u + w, z), bed(u, z + h), bed(u - w, z)], bed(u, z, 1.1));
    lozenge(173, 5.25, 16, metal);
    lozenge(196, 2, 4, jade);
    if (yang) {
      fan(sun, around(16, a => bed(4.4 * cos(a), 219 + 4.4 * sin(a))), bed(0, 219, 1.3));
      for (let i = 0; i < 8; i++) {
        const a = i * PI / 4;
        const ray = (r, u) => bed(r * cos(a) - u * sin(a), 219 + 2 * (r * sin(a) + u * cos(a)));
        tri(gold, ray(4.7, -.85), ray(5.85, 0), ray(4.7, .85));
      }
    } else {
      const outer = [], inner = [];
      for (let i = 0; i <= 14; i++) {
        const a = -PI / 2 + PI * i / 14;
        outer.push(bed(4 - 9.5 * cos(a), 219 + 11 * sin(a)));
        inner.push(bed(4.2 - 5 * cos(a), 219 + 10.8 * sin(a), .68));
      }
      join(silver, inner, outer, false);
      lozenge(219, 1.55, 3.6, jade, 2);
    }
    const needle = [[239, .16], [260, 4.9], [284, 1.5], [354, .82], [652, .53],
      [713, 1.05], [731, 3.15], [750, .12]];
    const ridge = needle.map(([z, w]) => bed(0, z, .28 + w * .22));
    join(metal, needle.map(([z, w]) => bed(-w, z)), ridge, false);
    join(yang ? gold : bevel, ridge, needle.map(([z, w]) => bed(w, z)), false);
    lozenge(764, 2.7, 6.5, metal);
    lozenge(779, 1.4, 3.5, metal);
  }

  // Rows are [z, radius, finish of the preceding band, lobe amplitude].
  // Each bevel has separate normals to retain a crisp cast-metal edge.
  function turn(rows, sides = 16) {
    let previous;
    for (const [z, r, material, lobe = 0] of rows) {
      const row = around(sides, a => polar(a, r + lobe * cos(4 * a), 0, z));
      if (previous) join(material, previous, row);
      previous = row;
    }
    return previous;
  }
  turn([[72, 16], [76, 20, gold], [79, 20, bronze], [81, 19.5, shadow],
    [85, 25, gold], [88, 32, bronze]]);
  turn([[88, 30], [88, 37, gold, 4], [88, 48, enamel, 9], [86, 50, bronze, 9],
    [86, 52, sun, 9], [89, 55, gold, 9], [94, 55, bronze, 9], [97, 52, gold, 9],
    [97, 50, sun, 9], [95, 48, bronze, 9], [95, 37, enamel, 4], [99, 30, gold]], 48);
  turn([[98, 31], [104, 31, bronze], [108, 28, gold], [111, 28, shadow],
    [113, 32, gold], [118, 32, jade], [121, 32, gold], [123, 31, bronze],
    [138, 31, iron], [140, 32, gold], [143, 32, sun], [147, 29, bronze], [147, 20, gold]]);

  // Four jade drops on each side of the guard, flanked by paired curls.
  for (let i = 0; i < 4; i++) {
    const angle = i * PI / 2;
    for (const side of [-1, 1]) {
      const at = (r, u, h) => polar(angle, r, side * u, 91.5 + side * (3.5 + h));
      const drop = (s, h) => around(12, a => at(49 + s * 7.2 * cos(a),
        s * (5 - 1.6 * cos(a)) * sin(a), h));
      join(gold, drop(1, -.35), drop(.89, 1.4));
      join(sun, drop(.89, 1.4), drop(.72, 1.4));
      join(jade, drop(.72, 1.4), drop(.49, 3.1));
      fan(jadeLight, drop(.49, 3.1), at(49, 0, 3.8));
      for (const sign of [-1, 1]) {
        const curl = [[42, 1], [42, 6], [43, 10], [46, 13], [46, 16],
          [44, 18], [41, 18], [39, 16], [39, 13], [41, 12], [42, 14]];
        const edges = [-1, 1].map(k => curl.map(([r, u], j) => {
          const a = curl[Math.max(0, j - 1)], b = curl[Math.min(curl.length - 1, j + 1)];
          const dr = b[0] - a[0], du = b[1] - a[1], w = k * (.86 - .045 * j) / Math.hypot(dr, du);
          return at(r - du * w, sign * (u + dr * w), .35);
        }));
        join(gold, edges[0], edges[1], false);
      }
    }
  }

  // A four-start leather binding. The sloped edges and the contrasting
  // sewn hem follow the grip's slight swell under the palm.
  turn([[-101, 15.5], [-43, 16.3, fold], [33, 16.3, fold], [76, 15.5, fold]]);
  for (let strand = 0; strand < 4; strand++) {
    let previous;
    for (const [offset, rise, material] of [
      [-.76, 0], [-.58, .98, fold], [.41, 1.22, cord], [.52, 1.24, seam], [.76, 0, fold],
    ]) {
      const edge = Array.from({length: 51}, (_, i) => {
        const t = i / 50, a = strand * PI / 2 + 5 * PI * t + offset;
        return polar(a, 15.8 + sin(PI * t) + rise, 0, -100 + 176 * t);
      });
      if (previous) join(material, edge, previous, false);
      previous = edge;
    }
  }

  // Scalloped counterweight with a translucent-looking stone at its foot.
  const back = turn([[-160, 7], [-158, 12, jade], [-155, 15, enamel], [-155, 18, sun],
    [-151, 22, gold], [-140, 28, bronze, 2], [-136, 30, gold, 2], [-133, 30, sun, 2],
    [-130, 29, shadow, 2], [-121, 28, jade, 2], [-118, 28, gold, 2],
    [-109, 21, bronze], [-107, 19, gold], [-104, 19, shadow], [-102, 20, gold],
    [-98, 20, bronze], [-95, 17, sun], [-95, 14, shadow]], 24);
  fan(jadeLight, around(24, a => polar(-a, 7, 0, -160)), [0, 0, -160]);
  fan(shadow, back, [0, 0, -95]);
  for (let i = 0; i < 8; i++) {
    const a = PI * i / 4, lobe = cos(4 * a);
    const leaf = [[-152, 21, .25, -.25], [-144, 25.82 + 1.27 * lobe, 5.5, 2],
      [-138, 29 + 2 * lobe, 3.3, 1.7], [-135, 30 + 2 * lobe, .35, -.25]];
    const ridge = leaf.map(([z, r, , height]) => polar(a, r + height, 0, z));
    join(sun, leaf.map(([z, r, u]) => polar(a, r - 1.6, -u, z)), ridge, false);
    join(gold, ridge, leaf.map(([z, r, u]) => polar(a, r - 1.6, u, z)), false);
  }

  for (const [[color, surface], positions] of vertices) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.scale(.001, .001, .001);
    geometry.computeVertexNormals();
    paint(geometry, color, surface);
  }
  return finish('四棱锏 · 日月合璧');
}
