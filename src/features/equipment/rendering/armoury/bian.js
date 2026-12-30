import { BufferGeometry, Float32BufferAttribute } from 'three';

// Dimensions are in millimetres, measured from the centre of the palm.
export default function bian(kit) {
  const { paint, finish } = kit;
  const { PI, cos, sin } = Math;
  const gold = 0xeaaa40, sun = 0xffdb79, glint = 0xffeba4, brass = 0xc47a2c;
  const bronze = 0x834624, ink = 0x1a2c35, enamel = 0x135353, jade = 0x50d6bc;
  const panels = new Map();
  const polar = (angle, r, z, offset = 0) =>
    [r * cos(angle) - offset * sin(angle), r * sin(angle) + offset * cos(angle), z];
  function facet(color, a, b, c, surface = 'metal') {
    const key = surface + color;
    if (!panels.has(key)) panels.set(key, { color, surface, points: [] });
    panels.get(key).points.push(...a, ...b, ...c);
  }
  function quad(color, a, b, c, d, surface) {
    facet(color, a, b, c, surface);
    facet(color, c, d, a, surface);
  }

  // Each station colours the span ahead. Modulate the radius and shoulder
  // height independently to cut eight flutes without internal cylinder caps.
  function turn(stations, sides = 16) {
    const rows = stations.map(([z, r, , , depth = 0, rise = 0], row) =>
      Array.from({ length: sides }, (_, i) => {
        const a = 2 * PI * i / sides, flute = (1 - cos(8 * a)) / 2;
        // The guard has twice as many facets. Match its end rings to the shaft.
        const seam = sides === 32 && i % 2 && (row === 0 || row === stations.length - 1);
        return polar(a, seam ? r * cos(PI / 16) : r - flute * depth, z + flute * rise);
      }));
    for (let i = 1; i < rows.length; i++) {
      const [, radius, color, surface] = stations[i - 1];
      const a = rows[i - 1], b = rows[i];
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        if (radius) facet(color, a[j], a[k], b[j], surface);
        if (stations[i][1]) facet(color, b[j], a[k], b[k], surface);
      }
    }
  }

  // A green stone at the butt, a fluted pommel and recessed silk underwrap.
  turn([
    [-145, 0, jade, 'glass'], [-144, 8, enamel, 'glass'], [-138, 15, sun, 'edge'],
    [-136, 21, gold], [-132, 24, brass, 'metal', 2], [-124, 27, ink], [-112, 27, gold],
    [-106, 24, bronze], [-104, 19, gold], [-99, 20, ink], [-95, 20, sun, 'edge'],
    [-91, 16, 0x371626, 'soft'], [73, 16, brass], [77, 20, ink], [83, 20, sun, 'edge'], [86, 24],
  ]);
  // The narrow yellow selvedge winds with the red silk and disappears under both ferrules.
  const wrap = [[-8, 15.5], [-5.5, 17.7], [4.5, 17.7], [5.9, 17.6], [8, 15.5]];
  const threads = [0x681c21, 0xac3026, 0xf6b44b, 0x531523];
  let previous;
  for (let i = 0; i <= 160; i++) {
    const row = wrap.map(([dz, r]) => polar(i * PI / 8, r, -96 + 17.4 * i / 16 + dz));
    if (previous) threads.forEach((color, j) =>
      quad(color, previous[j], row[j], row[j + 1], previous[j + 1], 'soft'));
    previous = row;
  }

  // Scalloped thunder disc with a dark enamel field and eight raised lightning bolts.
  turn([
    [86, 24, brass], [89, 31, bronze], [95, 55, gold, 'metal', 8],
    [99, 60, sun, 'edge', 8], [103, 60, brass, 'metal', 8], [106, 58, glint, 'edge', 8],
    [109, 57, gold, 'metal', 8], [110, 54, enamel, 'metal', 8], [110, 29, sun, 'edge'],
    [117, 28, ink], [137, 28, brass], [143, 30, sun, 'edge'], [148, 27, bronze], [152, 22],
  ], 32);
  const bolt = [[31, 3], [42, -9], [41, -2], [50, -5], [36, 9], [38, 2]];
  for (let i = 0; i < 8; i++) {
    const angle = i * PI / 4;
    const folds = bolt.map(([r, y]) => polar(angle, r, 109.95, y));
    for (let j = 0; j < folds.length; j++) {
      facet(j % 2 ? gold : glint, folds[j], folds[(j + 1) % folds.length], polar(angle, 39, 113), 'edge');
    }
    const petal = [polar(angle, 32, 89.5), polar(angle, 42, 93.5, 9),
      polar(angle, 53, 94.8), polar(angle, 42, 93.5, -9)];
    petal.forEach((p, j) => facet([gold, sun, brass, gold][j], p, petal[(j + 1) % 4], polar(angle, 41, 89)));
    for (const [z, r, h] of [[-118, 27, 6], [127, 28, 10]]) {
      const a = polar(angle, r, z - h), b = polar(angle, r - 1, z, 8);
      const c = polar(angle, r, z + h), d = polar(angle, r - 1, z, -8);
      const crest = polar(angle, r + 4, z);
      facet(brass, a, b, crest);
      facet(sun, b, c, crest, 'edge');
      facet(gold, c, d, crest);
      facet(bronze, d, a, crest);
      const mid = angle + PI / 8;
      const l = polar(mid, r - 0.65, z, -3), u = polar(mid, r - 0.65, z, 3);
      const gem = polar(mid, r + 2, z);
      for (const s of [-1, 1]) {
        const point = polar(mid, r, z + s * h * 0.68);
        facet(jade, s > 0 ? u : l, point, gem, 'glass');
        facet(enamel, point, s > 0 ? l : u, gem, 'glass');
      }
    }
  }

  // Thirteen integral striking collars. Each projecting lip casts a shadow
  // over its neck, then tapers into a row of folded scales.
  const shaft = [];
  for (let i = 0; i < 13; i++) {
    const z = 152 + 44 * i, r = 22 - 0.8 * i, next = r - 0.8;
    const shoulder = r * 1.46, skirt = r * 1.34;
    shaft.push(
      [z, r, ink], [z + 5, r, sun, 'edge'], [z + 8, 1.09 * r, bronze],
      [z + 11, 1.09 * r, gold], [z + 14, shoulder, glint, 'edge', 2.4],
      [z + 18, shoulder, brass, 'metal', 2.4, 3], [z + 23, skirt, gold],
      [z + 41, next, bronze],
    );
    for (let k = 0; k < 8; k++) {
      const angle = PI * k / 4, side = (skirt + next) / 2;
      const a = polar(angle, skirt, z + 23), c = polar(angle, next, z + 41);
      const b = polar(angle + PI / 8, side, z + 32), d = polar(angle - PI / 8, side, z + 32);
      const ridge = polar(angle, side + 2.9, z + 30);
      facet(brass, a, b, ridge);
      facet(sun, b, c, ridge, 'edge');
      facet(gold, c, d, ridge);
      facet(bronze, d, a, ridge);
    }
  }
  // A blunt faceted striking cap finishes exactly at the contact point.
  shaft.push([724, 11.6, ink], [730, 11.6, gold], [736, 17, sun, 'edge'],
    [741, 17, gold], [760, 14, brass], [776, 8, glint, 'edge'], [780, 0]);
  turn(shaft);
  for (const { color, surface, points } of panels.values()) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
    geometry.scale(0.001, 0.001, 0.001);
    geometry.computeVertexNormals();
    paint(geometry, color, surface);
  }
  return finish('金节鞭 · 十三惊雷');
}
