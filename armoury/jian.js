import * as T from 'three';

// The ornament coordinates below are in thousandths of a scene unit.
export default function jian(kit) {
  const { paint, profile, tube, wire, finish } = kit;
  const { PI, sin, cos } = Math;
  const pair = [-1, 1];
  const bronze = 0x93613a, gold = 0xe9b85d, lightGold = 0xffdd91;
  const ink = 0x122327, patina = 0x24514a, jade = 0x2c997a;
  const point = (x, y, z) => [x / 1000, y / 1000, z / 1000];

  // Each strip has its own normals. Adjacent blade facets share positions
  // while the central ridge and polished edges keep their specular breaks.
  function strip(rows, color, surface = 'metal') {
    const vertices = [];
    for (let i = 1; i < rows.length; i++) {
      const [a, b] = rows[i - 1], [c, d] = rows[i];
      vertices.push(...a, ...b, ...c);
      if (c !== d) vertices.push(...c, ...b, ...d);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.computeVertexNormals();
    paint(g, color, surface);
  }

  // Cross sections along +Z. Both outer edges meet at the same point.
  const blade = [
    [105, 28, 7], [292, 28, 7], [538, 25.8, 6.1], [748, 23, 5.4],
    [848, 19.8, 4.75], [902, 14.5, 3.9], [941, 8.1, 2.65], [960, 3.3, 1.32],
  ];
  const tip = point(0, 0, 970);
  const facets = [
    [0, 1], [0.17, 0.74], [0.26, 0.68], [0.32, 0.72],
    [0.79, 0.34], [0.95, 0.104], [1, 0],
  ];
  const silver = [0xc1d1d0, 0x526c74, 0x91a6ab, 0xb4c5cb, 0xe0eaed, 0xffffff];
  for (const side of pair) for (const sign of pair) {
    for (let k = 0; k < silver.length; k++) {
      const rows = blade.map(([z, w, h]) => {
        const at = ([u, v]) => point(side * h * v, sign * w * u, z);
        return [at(facets[k]), at(facets[k + 1])];
      });
      rows.push([tip, tip]);
      strip(rows, silver[k], k === 0 || k >= 4 ? 'edge' : 'metal');
    }

    // Tapered gold strokes set in the four shallow channels at the heel.
    const goldLine = (z, halfWidth) => [-halfWidth, halfWidth].map((dy) =>
      point(side * (5.12 - dy / 6), sign * (6.02 + dy), z));
    strip([goldLine(116, 0.76), goldLine(182, 0.62), goldLine(238, 0.07)], gold, 'edge');
    for (const z of [247, 263, 276]) {
      strip([goldLine(z - 5, 0.06), goldLine(z, 1.19), goldLine(z + 5, 0.06)], lightGold, 'edge');
    }
  }

  function turning(points, color, surface = 'metal', segments = 20) {
    const path = points.map(([z, radius]) => new T.Vector2(radius / 1000, z / 1000));
    paint(new T.LatheGeometry(path, segments).rotateX(PI / 2), color, surface);
  }
  function gem(center, radii, color) {
    paint(new T.SphereGeometry(1, 12, 7).scale(...point(...radii)).translate(...point(...center)), color, 'glass');
  }

  // The two sets of cords trade height at every crossing. Their sloped
  // sides catch narrow highlights over the recessed black underwrap.
  tube(point(0, 0, -98), point(0, 0, 85), 0.0147, 0.0147, ink, 'soft', 18);
  for (const hand of pair) for (let strand = 0; strand < 3; strand++) {
    const left = [], right = [];
    for (let i = 0; i <= 72; i++) {
      const t = i / 72;
      const angle = 2 * PI * (strand / 3 + hand * 3 * t);
      const radius = 15.6 + hand * 0.72 * cos(18 * PI * t);
      const at = (a, r) => point(cos(a) * r, sin(a) * r, -89 + 164 * t);
      const ridge = at(angle, radius + 0.65);
      left.push([at(angle - 0.34, radius), ridge]);
      right.push([ridge, at(angle + 0.34, radius)]);
    }
    strip(left, hand === 1 ? 0x34494b : 0x1b3034, 'soft');
    strip(right, hand === 1 ? 0x243b3b : 0x14252b, 'soft');
  }

  // Raised collars, jade pommel disc and stepped gold bezel.
  turning([[-110, 22], [-102, 17.8], [-91, 17.8], [-87, 16]], bronze);
  turning([[72, 16], [75, 18], [82, 18], [87, 24]], bronze);
  for (const z of [-101, -92, 75, 81]) turning([[z, 17.7], [z + 0.8, 18.6], [z + 2, 17.7]], gold, 'edge');
  turning([[-124, 0], [-124, 27], [-121, 30], [-113, 30], [-109, 27], [-106, 18]], bronze, 'metal', 28);
  turning([[-122, 29], [-120, 31], [-114, 31], [-112, 29]], patina, 'glass', 28);
  turning([[-126, 9], [-127, 17], [-126, 23], [-124, 25]], jade, 'glass', 28);
  turning([[-124, 24], [-126, 25], [-126, 27], [-121, 30.4]], gold, 'edge', 28);
  turning([[-129, 0], [-129, 6], [-126, 10], [-124, 10]], gold, 'edge');
  for (let i = 0; i < 12; i++) {
    const a = PI * i / 6;
    const at = (r, offset) => point(r * cos(a + offset), r * sin(a + offset),
      -127.12 + Math.abs(r - 17) / (r < 17 ? 8 : 6));
    strip([[at(12, -0.01), at(12, 0.01)], [at(17, -0.105), at(17, 0.105)],
      [at(22, -0.01), at(22, 0.01)]], lightGold, 'edge');
  }

  // Paired cloud scrolls on the quillons. The raised central lozenge
  // overlaps the roots of both scrolls on each side of the guard.
  const wing = [
    [82, 0], [85, 16], [91, 25], [91, 33], [84, 46], [83, 54], [87, 59],
    [95, 60], [102, 56], [106, 49], [106, 43], [112, 32], [124, 22], [126, 0],
  ];
  const plate = (outline, width, color, surface, bevel, x = 0) =>
    profile(outline.map(([z, y]) => [z / 1000, y / 1000]), width / 1000, color, surface, bevel / 1000, x / 1000);
  plate([...wing, ...wing.slice(1, -1).reverse().map(([z, y]) => [z, -y])], 24, bronze, 'metal', 2);
  const inset = [[93, 17], [94, 34], [87, 48], [87, 54], [92, 57], [99, 53],
    [104, 41], [108, 32], [118, 21], [110, 13]];
  const curl = [[107, 17], [101, 33], [91, 48], [92, 53], [97, 51], [100, 45], [97, 43]];
  for (const side of pair) {
    for (const sign of pair) {
      plate(inset.map(([z, y]) => [z, sign * y]), 0.8, patina, 'metal', 0.4, side * 14);
      wire(curl.map(([z, y]) => point(side * 14.9, sign * y, z)), 0.00115, gold, 'edge', 5);
    }
    gem([side * 17.6, 0, 105], [5.8, 11.4, 15.3], jade);
  }
  plate([[81, 0], [96, 24], [114, 22], [147, 0], [114, -22], [96, -24]], 30, gold, 'edge', 1.25);
  plate([[85, 0], [98, 19], [112, 18], [138, 0], [112, -18], [98, -19]], 33, ink, 'metal', 0.7);
  plate([[87, 0], [103, 15], [127, 0], [103, -15]], 35, lightGold, 'edge', 0.65);

  // A loop of silk, a polished bead and an asymmetric fan of curved
  // locks trailing away from the wrist.
  for (const s of pair) {
    wire([point(s * 6, -12, -101), point(s * 8, -30, -109), point(s * 4, -46, -127),
      point(0, -53, -135)], 0.00215, 0x17463f, 'soft', 6);
  }
  gem([0, -58, -140], [8, 8, 8], 0x409d80);
  tube(point(0, -62, -144), point(0, -73, -155), 0.0048, 0.0085, bronze, 'metal', 12);
  tube(point(0, -69, -151), point(0, -73, -155), 0.0078, 0.0087, lightGold, 'edge', 12);
  const silk = [0x0d413e, 0x18665c, 0x327d69, 0x174f49, 0x0e3437, 0xc6974c];
  for (let i = 0; i < 15; i++) {
    const angle = i * 2.4, length = 0.86 + 0.14 * cos(i * 3.1);
    const path = new T.CatmullRomCurve3(Array.from({ length: 6 }, (_, j) => {
      const t = j / 5, u = length * t;
      const spread = (4 + 16 * t) * (0.35 + 0.65 * i / 14);
      return new T.Vector3(...point(spread * cos(angle) + 7 * sin(4 * u),
        -72 - 109 * u + spread * sin(angle) * 0.55, -154 - 65 * u - spread * sin(angle)));
    }));
    const lock = new T.TubeGeometry(path, 8, i % 6 === 5 ? 0.0011 : 0.0034, 5, false);
    const positions = lock.getAttribute('position');
    for (let j = 0; j <= 8; j++) {
      const center = path.getPointAt(j / 8);
      const scale = 0.58 + 0.72 * sin(PI * j / 8) - 0.5 * (j / 8) ** 4;
      for (let k = 0; k < 6; k++) {
        const index = 6 * j + k;
        const p = new T.Vector3().fromBufferAttribute(positions, index).lerp(center, 1 - scale);
        positions.setXYZ(index, p.x, p.y, p.z);
      }
    }
    lock.computeVertexNormals();
    paint(lock, silk[i % silk.length], 'soft');
  }

  return finish('汉剑 · 云篆青璧');
}
