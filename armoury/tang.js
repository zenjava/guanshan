import { BufferGeometry, Float32BufferAttribute, LatheGeometry, Vector2 } from 'three';

export default function tang(kit) {
  const { paint, tube, finish } = kit;
  const { PI, cos, sin, hypot } = Math;
  const pair = [-1, 1];
  const bronze = 0x99532a, gold = 0xe9a447, glint = 0xffdf91, ink = 0x193139;
  const rust = 0x8c271e, flame = 0xd74423, jade = 0x218a82, silver = 0xe5f2ff;
  const point = (x, y, z) => [x / 1000, y / 1000, z / 1000];
  const panels = new Map();
  function facet(color, a, b, c, surface = 'metal') {
    const key = surface + color;
    if (!panels.has(key)) panels.set(key, { color, surface, positions: [] });
    panels.get(key).positions.push(...a, ...b, ...c);
  }

  // The uninterrupted red shaft includes both hand positions.
  tube(point(0, 0, -326), point(0, 0, 945), 0.02, 0.02, 0x82271e, 'wood', 16);
  function turning(path, color, surface = 'metal') {
    const rows = path.map(([z, r]) => new Vector2(r / 1000, z / 1000));
    paint(new LatheGeometry(rows, 16).rotateX(PI / 2), color, surface);
  }
  turning([[-370, 12], [-359, 25], [-351, 27], [-346, 26]], gold, 'edge');
  const cap = angle => point(12 * cos(angle), 12 * sin(angle), -370);
  for (let i = 0; i < 16; i++) {
    facet(bronze, point(0, 0, -370), cap((i + 1) * PI / 8), cap(i * PI / 8));
  }
  turning([[-346, 26], [-335, 24], [-301, 22], [-296, 20]], ink);
  turning([[-341, 25.5], [-338, 26.5], [-334, 24]], jade, 'glass');
  turning([[-307, 22.7], [-303, 24], [-297, 24], [-293, 20]], glint, 'edge');
  for (const z of [-216, 673]) {
    turning([[z, 20], [z + 4, 22], [z + 28, 22], [z + 32, 20]], ink);
    for (const d of [4, 21]) turning([[z + d, 22], [z + d + 3, 23], [z + d + 7, 22]], gold, 'edge');
  }
  turning([[871, 20], [879, 26], [889, 26], [895, 23]], gold, 'edge');
  turning([[895, 23], [963, 33], [981, 33], [1018, 27], [1060, 23]], ink);
  turning([[959, 32.5], [966, 37], [974, 37], [980, 33]], gold);
  turning([[966, 37], [968, 38], [971, 38], [973, 37]], glint, 'edge');

  // A ring of little split flames turns into the roots of the wings.
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4;
    const polar = (r, da, z) => point(r * cos(a + da), r * sin(a + da), z);
    for (const s of pair) {
      const base = polar(24, 0, 896), ridge = polar(35, 0, 943);
      const shoulder = polar(32, s * 0.32, 943), tip = polar(34, 0, 965);
      const line = shoulder.map((p, k) => p * 0.65 + ridge[k] * 0.35);
      facet(s > 0 ? gold : bronze, base, shoulder, line);
      facet(s > 0 ? flame : rust, base, line, ridge);
      facet(s > 0 ? glint : gold, tip, shoulder, line, 'edge');
      facet(s > 0 ? gold : bronze, tip, line, ridge);
      facet(s > 0 ? jade : 0x14535b, polar(33, PI / 8, 953),
        polar(32, PI / 8 + s * 0.13, 936), polar(27.4, PI / 8, 919), 'glass');
    }
  }

  // Stations describe [z, y, half width, relief]. Each cross-section turns
  // with its feather. Separate sweeps leave open sky between the pinions.
  function sweep(path, cuts, colors, sides = pair, barbs = false) {
    for (const side of sides) for (const face of pair) {
      let prev;
      for (let i = 0; i < path.length; i++) {
        const [z, y, w, h] = path[i];
        const [z0, y0] = path[Math.max(0, i - 1)], [z1, y1] = path[Math.min(path.length - 1, i + 1)];
        const dz = z1 - z0, dy = y1 - y0, scale = w / hypot(dz, dy);
        const row = cuts.map(([u, v]) => point(face * v * h, side * (y + u * scale * dz), z - u * scale * dy));
        if (prev) for (let k = 0; k < colors.length; k++) {
          const flip = barbs && k === 1;
          const j = flip ? k + 1 : k, l = flip ? k : k + 1;
          const a = prev[j], b = prev[l], c = row[l], d = row[j];
          const color = colors[k], surface = color === glint || color === silver ? 'edge' : 'metal';
          const tri = (p, q, r, tint = color) => {
            if ((side * face > 0) === flip) facet(tint, q, p, r, surface);
            else facet(tint, p, q, r, surface);
          };
          tri(a, b, c);
          if (w === 0) continue;
          if (barbs && i > 1 && (k === 1 || k === 5)) {
            // The engraved strokes split the face itself, so they stay flush.
            const along = t => a.map((v, n) => v + (d[n] - v) * t);
            const e = along(0.13), f = along(0.27);
            tri(a, c, e);
            tri(e, c, f, k === 1 ? bronze : glint);
            tri(f, c, d);
          } else tri(a, c, d);
        }
        prev = row;
      }
    }
  }

  // A cold silver leaf with a thin sun-coloured channel down each face.
  sweep([
    [1080, 0, 26, 17], [1145, 0, 24, 16], [1187, 0, 32, 15],
    [1207, 0, 43, 15], [1215, 0, 35, 15], [1262, 0, 39, 14],
    [1312, 0, 38, 13], [1396, 0, 30, 11], [1486, 0, 16, 7],
    [1540, 0, 5, 2.5], [1560, 0, 0, 0],
  ], [
    [-1, 0], [-0.74, 0.38], [-0.26, 0.65], [-0.17, 0.58], [-0.09, 0.79], [0, 1],
    [0.09, 0.79], [0.17, 0.58], [0.26, 0.65], [0.74, 0.38], [1, 0],
  ], [silver, 0x93aab8, ink, gold, glint, gold, bronze, ink, 0xbcd4dd, silver], [1]);

  const feather = [
    [-1, 0], [-0.71, 0.48], [-0.18, 0.74], [-0.06, 0.99],
    [0.07, 1], [0.21, 0.73], [0.72, 0.44], [1, 0],
  ];
  const fire = [glint, rust, bronze, glint, gold, flame, gold];
  const sky = [gold, ink, bronze, glint, gold, jade, glint];
  sweep([
    [1019, 17, 14, 15], [1036, 60, 21, 16], [1072, 105, 21, 16],
    [1119, 138, 20, 15], [1181, 155, 18, 13], [1255, 155, 16, 11],
    [1329, 139, 13, 9], [1397, 109, 8, 5], [1450, 81, 0, 0],
  ], feather, [silver, 0x768f9e, bronze, glint, gold, flame, glint], pair, true);
  sweep([
    [1058, 91, 13, 10], [1083, 141, 17, 12], [1123, 177, 16, 11],
    [1176, 193, 14, 9], [1235, 195, 13, 9], [1301, 186, 9, 6], [1368, 161, 0, 0],
  ], feather, fire, pair, true);
  sweep([
    [1041, 79, 9, 8], [1052, 143, 16, 10], [1076, 182, 14, 9],
    [1122, 212, 12, 8], [1173, 224, 9, 6], [1243, 222, 0, 0],
  ], feather, sky, pair, true);
  sweep([
    [1006, 13, 12, 11], [1011, 58, 14, 12], [1018, 108, 13, 10],
    [1031, 158, 12, 9], [1055, 198, 9, 6], [1109, 230, 0, 0],
  ], feather, fire, pair, true);

  // A return scroll bridges each open shoulder and ends in a jade plume.
  sweep([
    [1093, 23, 13, 14], [1117, 69, 12, 11], [1145, 104, 10, 10],
    [1174, 129, 8, 7], [1213, 154, 0, 0],
  ], feather, [gold, bronze, gold, glint, gold, bronze, glint]);
  sweep([
    [1122, 73, 7, 8], [1160, 94, 13, 11], [1204, 100, 11, 8],
    [1240, 91, 8, 6], [1275, 65, 0, 0],
  ], feather, sky, pair, true);

  // Two faceted sunrise medallions sit proud of the crossing feathers.
  tube(point(-28, 0, 1084), point(28, 0, 1084), 0.054, 0.054, bronze, 'metal', 24);
  for (const s of pair) for (let i = 0; i < 24; i++) {
    const a = i * PI / 12, b = (i + 1) * PI / 12;
    const sun = (x, r, angle) => point(s * x, r * sin(angle), 1084 + r * cos(angle));
    const rings = [
      [28, 54, gold], [32, 51, glint], [32, 48, bronze], [29, 46, ink],
      [29, 30, gold], [34, 27, glint], [34, 24, i % 2 ? rust : flame],
      [42, 17, i % 2 ? 0xff7629 : 0xef451a], [46, 0],
    ];
    for (let j = 1; j < rings.length; j++) {
      const [x, r, color] = rings[j - 1], [X, R] = rings[j];
      const surface = j > 6 ? 'glass' : color === glint ? 'edge' : 'metal';
      facet(color, sun(x, r, a), sun(x, r, b), sun(X, R, b), surface);
      if (R) facet(color, sun(x, r, a), sun(X, R, b), sun(X, R, a), surface);
    }
    const ray = sun(29, i % 2 ? 39 : 46, b);
    const peak = sun(33, 34, a + 0.14);
    facet(gold, sun(29, 30, a), peak, ray);
    facet(glint, peak, sun(29, 30, b), ray, 'edge');
  }
  for (const { color, surface, positions } of panels.values()) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    paint(geometry, color, surface);
  }
  return finish('凤翅镗 · 丹凤朝阳');
}
