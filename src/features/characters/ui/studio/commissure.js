import * as T from 'three';
import { V, group } from '../../rendering/human/sculpt.js';
// Intersect the deformed mesh with a plane 54 mm to the radial side of
// the wrist. The dorsal and palmar intersections 3 mm proximal to the
// exposed edge bound the model thickness shown in the inspection view.
const crosses = (a, b, edge) => (a > edge && b <= edge) || (a <= edge && b > edge);
export function measureWeb(hand) {
  const g = hand.skin.geometry,
    index = g.index.array,
    a = g.attributes.position.array;
  const segments = [],
    u = 0.054;
  let high = -Infinity;
  for (let f = 0; f < index.length; f += 3) {
    let p = null,
      q = null;
    for (let j = 0; j < 3; j++) {
      const i = index[f + j] * 3,
        k = index[f + ((j + 1) % 3)] * 3;
      if (!crosses(a[i + 2], a[k + 2], u)) continue;
      const t = (u - a[i + 2]) / (a[k + 2] - a[i + 2]);
      const v = V(a[i] + t * (a[k] - a[i]), a[i + 1] + t * (a[k + 1] - a[i + 1]), u);
      if (!p) p = v;
      else q = v;
    }
    if (!p || !q) continue;
    segments.push([p, q]);
    high = Math.max(high, -p.y, -q.y);
  }
  const section = group(hand.wrist),
    cuts = [],
    contour = [];
  section.name = '虎口剖面';
  const y = 0.003 - high;
  for (let [p, q] of segments) {
    if (p.y < y + 0.016 || q.y < y + 0.016) contour.push(p, q);
    if (!crosses(-p.y, -q.y, -y)) continue;
    cuts.push(p.clone().lerp(q, (y - p.y) / (q.y - p.y)));
  }
  cuts.sort((p, q) => p.x - q.x);
  const start = cuts[0],
    end = cuts[cuts.length - 1];
  if (!start || !end) return { section, thickness: 0, hits: 0 };
  const common = { transparent: true, depthWrite: false, depthTest: false, toneMapped: false };
  const color = 0x72ffdf;
  const line = new T.LineSegments(
    new T.BufferGeometry().setFromPoints(contour),
    new T.LineBasicMaterial({ ...common, color, opacity: 0.88 })
  );
  line.renderOrder = 412;
  section.add(line);
  // Connect the actual cut edges into closed contours before triangulation.
  // The cap is independent of the hand texture. The cut is only displayed on the open hand.
  const key = p => Math.round(p.x * 1e8) + ',' + Math.round(p.y * 1e8);
  const edges = new Map(),
    seen = new Set();
  function addSegment(a, b) {
    const k = key(a);
    if (!edges.has(k)) edges.set(k, { a, connected: [] });
    const t = edges.get(k).connected;
    if (!t.includes(key(b))) t.push(key(b));
  }
  for (let [a, b] of segments) {
    addSegment(a, b);
    addSegment(b, a);
  }
  for (const [k] of edges) {
    if (seen.has(k)) continue;
    const outline = [];
    let id = k;
    while (id && !seen.has(id)) {
      const node = edges.get(id);
      outline.push(new T.Vector2(node.a.x, node.a.y));
      seen.add(id);
      id = node.connected.find(q => !seen.has(q));
    }
    if (outline.length < 3) continue;
    const shape = new T.Shape(outline);
    const geo = new T.ShapeGeometry(shape),
      colors = [];
    const hue = new T.Color(0x419581);
    const pos = geo.getAttribute('position');
    for (let j = 0; j < pos.count; j++) {
      const edge = Math.exp(-Math.max(0, high + pos.getY(j)) / 0.021);
      const glint = 0.51 + 0.53 * edge;
      colors.push(hue.r * glint, hue.g * glint, hue.b * glint);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const cover = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true, toneMapped: false })
    );
    cover.position.z = u + 0.000015;
    cover.renderOrder = 407;
    section.add(cover);
  }
  const thickness = end.x - start.x;
  const post = new T.Mesh(
    new T.CylinderGeometry(0.00032, 0.00032, thickness, 10),
    new T.MeshBasicMaterial({ ...common, color })
  );
  post.rotation.z = Math.PI * 0.5;
  post.position.copy(start).lerp(end, 0.5);
  post.renderOrder = 414;
  section.add(post);
  for (let endpoint of [start, end]) {
    let pin = new T.Mesh(
      new T.SphereGeometry(0.00088, 16, 12),
      new T.MeshBasicMaterial({ ...common, color: 0xffffff })
    );
    pin.position.copy(endpoint);
    pin.renderOrder = 416;
    section.add(pin);
  }
  return { section, hits: cuts.length, thickness: 1000 * thickness, offset: 1000 * high };
}
