import { BufferGeometry, Float32BufferAttribute } from 'three';

// The two dragons face one another across a pierced jade disc. Ornament
// coordinates are thousandths of a scene unit relative to the disc's axis.
export default function yue(kit) {
  const { paint, profile, finish } = kit;
  const { sin, cos, PI, hypot } = Math;
  const gold = 0xe0a44f, sun = 0xffdf92, bronze = 0x95532c, shadow = 0x472e27;
  const ink = 0x152731, blue = 0x2c4856, teal = 0x186562, jade = 0x58cfb4;
  const center = 1068, pair = [-1, 1];
  const at = (x, d, h) => [x / 1000, -h / 1000, (center + d) / 1000];
  const panels = new Map();
  function facet(color, a, b, c, surface = 'metal') {
    const key = surface + color;
    if (!panels.has(key)) panels.set(key, { color, surface, positions: [] });
    panels.get(key).positions.push(...a, ...b, ...c);
  }
  function strip(count, color, sample, surface) {
    let [a, b] = sample(0);
    for (let i = 1; i <= count; i++) {
      const [c, d] = sample(i / count);
      if (c !== d) facet(color, a, c, d, surface);
      if (a !== b) facet(color, a, d, b, surface);
      a = c;
      b = d;
    }
  }

  // Lacquer, stepped gilt and a fluted finial. The whole interval between
  // the two narrow cuffs stays clear for the player's two hands.
  const polar = (a, z, r) => [r * cos(a) / 1000, r * sin(a) / 1000, z / 1000];
  const shaft = [
    [-350, 0, sun], [-350, 15, gold], [-339, 26, bronze], [-332, 28, ink],
    [-298, 26, gold], [-292, 26, sun], [-287, 20, 0x6d2724, 'wood'],
    [-203, 20, bronze], [-198, 23, gold], [-192, 23, ink], [-180, 23, sun],
    [-176, 20, 0x712528, 'wood'], [504, 20, gold], [509, 23, ink],
    [523, 23, sun], [528, 20, 0x702324, 'wood'], [748, 20, bronze],
    [765, 28, sun], [771, 28, ink], [822, 28, gold], [828, 30, bronze],
    [842, 26, teal], [881, 26, gold], [893, 34, sun], [901, 34, ink],
    [1235, 34, gold], [1243, 34, bronze], [1255, 28, ink], [1286, 26, sun],
    [1292, 27, gold], [1307, 16, bronze], [1315, 0],
  ];
  for (let i = 0; i < shaft.length - 1; i++) {
    const [z, r, color, surface] = shaft[i], [end, radius] = shaft[i + 1];
    if (!r || !radius) {
      const tip = polar(0, r ? end : z, 0);
      const rim = j => polar(j * PI / 8, r ? z : end, r || radius);
      for (let j = 0; j < 16; j++) facet(color, tip, rim(j), rim(j + 1));
      continue;
    }
    strip(16, color, t => [polar(2 * PI * t, z, r), polar(2 * PI * t, end, radius)],
      surface || (color === sun ? 'edge' : 'metal'));
  }
  for (const [z, end, r] of [[-332, -298, 27], [771, 822, 28], [1255, 1286, 27]]) {
    for (let i = 0; i < 8; i++) {
      const a = i * PI / 4, mid = (z + end) / 2;
      const ridge = polar(a, mid, r + 4);
      for (const s of pair) {
        const wing = polar(a + s * 0.29, mid, r + 0.6);
        facet(s > 0 ? bronze : gold, polar(a, z, r + 1), wing, ridge);
        facet(s > 0 ? gold : sun, ridge, wing, polar(a, end, r));
      }
    }
  }

  // The inner arc turns back more steeply, opening a window under each
  // horn. All ridges converge on the same two tips, including the silver lip.
  function arc(a, u, x) {
    const c = Math.abs(a) === PI / 2 ? 0 : cos(a);
    return at(x * Math.min(1, 3 * c), 282 * sin(a) * (1 - 0.46 * (1 - u) * c),
      60 + (114 + 141 * u) * c);
  }
  const bevel = [
    [0, 9, bronze], [0.055, 14, sun, 'edge'], [0.10, 14, bronze],
    [0.14, 11, ink], [0.49, 11, gold], [0.515, 12, blue],
    [0.655, 11, 0x7798a6], [0.73, 9, 0xb9d1db], [0.935, 2.6, 0xf4fbff, 'edge'], [1, 0],
  ];
  const angle = t => PI * (t - 0.5);
  for (const side of pair) {
    for (let i = 0; i < bevel.length - 1; i++) {
      const [u, x, color, surface] = bevel[i], [v, y] = bevel[i + 1];
      strip(40, color, t => {
        const p = arc(angle(t), u, side * x);
        return [p, t === 0 || t === 1 ? p : arc(angle(t), v, side * y)];
      }, surface);
    }
    // A continuous jade tide with gilded curling crests follows the hollow.
    strip(96, teal, t => {
      const a = 2.4 * t - 1.2, u = 0.30 + 0.074 * cos(18 * PI * t);
      return [arc(a, u - 0.042, side * 11.5), arc(a, u + 0.042, side * 11.5)];
    });
    for (let i = -4; i <= 4; i++) {
      strip(13, i % 2 ? gold : sun, t => {
        const a = i * 2.4 / 9 + (0.103 - t * 0.083) * sin(t * 2 * PI);
        const u = 0.306 + (0.15 - 0.122 * t) * cos(t * 2 * PI);
        const point = s => arc(a + s * 0.011 * sin(t * 2 * PI),
          u + s * 0.023 * cos(t * 2 * PI), side * 12.1);
        return [point(-1), point(1)];
      }, 'edge');
    }
  }
  strip(40, shadow, t => {
    const p = arc(angle(t), 0, 9);
    return [p, t === 0 || t === 1 ? p : arc(angle(t), 0, -9)];
  });

  // Section through the jade disc and its inner and outer gilt borders.
  const disc = [
    [23, -11, bronze], [23, 11, sun], [26, 14, gold], [29, 14, teal],
    [35, 17, jade], [42, 16, 0x309889], [47, 11, gold], [51, 12, bronze],
    [54, 8, shadow], [54, -8, bronze], [51, -12, gold], [47, -11, 0x309889],
    [42, -16, jade], [35, -17, teal], [29, -14, gold], [26, -14, sun], [23, -11],
  ];
  for (let i = 0; i < disc.length - 1; i++) {
    const color = disc[i][2];
    strip(28, color, t => {
      const point = ([r, x]) => at(x, r * cos(2 * PI * t), 102 + r * sin(2 * PI * t));
      return [point(disc[i]), point(disc[i + 1])];
    }, color === sun || color === jade ? 'edge' : 'metal');
  }

  // Paired masks with an open jaw. The arched horns echo the village eaves.
  const mask = [
    [36, 18], [111, 18], [115, 40], [132, 55], [158, 57], [184, 44],
    [171, 71], [149, 84], [126, 84], [145, 98], [170, 101], [155, 118],
    [130, 121], [156, 145], [114, 161], [94, 145], [65, 142], [47, 151],
    [28, 126], [41, 112], [56, 126], [74, 117], [82, 100], [68, 94],
    [56, 100], [42, 90], [30, 68], [44, 56], [65, 63], [54, 42],
  ];
  const relief = (points, s = 1) => points.map(([d, h]) => [(center + s * d) / 1000, -h / 1000]);
  const eave = [[117, -22], [146, -62], [101, -51], [73, -56], [44, -79]];
  profile([...relief(eave), [center / 1000, 0.103], ...relief(eave, -1).reverse()],
    0.033, blue, 'metal', 0.0016);
  for (const side of pair) {
    // A pale moon between the two gables.
    const moon = (i, r, x) => at(side * x, r * cos(i * PI / 9), -57 + r * sin(i * PI / 9));
    for (let i = 0; i < 18; i++) {
      const a = moon(i, 16, 22), b = moon(i + 1, 16, 22);
      facet(gold, moon(i, 20, 18), a, b);
      facet(sun, moon(i, 20, 18), b, moon(i + 1, 20, 18));
      facet(i < 9 ? 0xadccd0 : 0xfff1c8, a, b, moon(0, 0, 28), 'edge');
    }
  }
  for (const s of pair) {
    profile(relief(mask, s), 0.036, bronze, 'metal', 0.002);
    for (const side of pair) {
      // Each chased line has a peaked cross-section with a shadow side.
      function chase(path, x, dark, light) {
        for (const flank of pair) {
          strip(path.length - 1, flank < 0 ? dark : light, t => {
            const i = Math.round(t * (path.length - 1));
            const [d, h, w] = path[i], prev = path[i - 1] || path[i], next = path[i + 1] || path[i];
            const dy = next[1] - prev[1], dz = next[0] - prev[0];
            const k = flank * w / hypot(dy, dz);
            return [at(side * x, s * (d - dy * k), h + dz * k), at(side * (x + w * 0.73), s * d, h)];
          });
        }
      }
      chase([[38, 68, 2], [49, 70, 7], [69, 75, 8], [87, 64, 8], [108, 63, 7],
        [127, 71, 6], [149, 70, 5], [175, 53, 1]], 20.2, gold, sun);
      chase([[42, 123, 2], [54, 136, 5], [77, 130, 6], [91, 116, 5], [96, 98, 4],
        [111, 88, 5], [133, 107, 5], [156, 108, 1]], 20.2, shadow, gold);
      chase([[115, 151, 2], [109, 132, 5], [115, 119, 5], [121, 125, 1]], 20.2, teal, jade);
      chase([[0, -92, 3], [41, -71, 6], [71, -48, 5], [101, -41, 4], [133, -54, 1]],
        18.4, gold, sun);
      const eye = (x, d, h) => at(side * x, s * d, h);
      const lid = [eye(20.3, 70, 86), eye(21, 87, 75), eye(20.3, 106, 72), eye(21, 89, 91)];
      for (let k = 0; k < 4; k++) {
        facet(k < 2 ? jade : teal, lid[k], lid[(k + 1) % 4], eye(29, 86, 83), 'edge');
      }
    }
  }
  for (const { color, surface, positions } of panels.values()) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    paint(geometry, color, surface);
  }
  return finish('玄月钺 · 双螭衔璧');
}
