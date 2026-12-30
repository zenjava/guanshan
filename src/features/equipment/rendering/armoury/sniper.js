import { BufferGeometry, Color, Float32BufferAttribute } from 'three';

const { sin, cos, PI } = Math;

// Use millimetres for the fine inlay. Share vertices along curves until the
// normals are baked, then hand the triangles to the regular sculpt batches.
function relief() {
  const positions = [], indices = [], tints = [];
  const tint = new Color();
  function vertex(x, y, z, color) {
    positions.push(x / 1000, y / 1000, z / 1000);
    tint.set(color).toArray(tints, tints.length);
    return positions.length / 3 - 1;
  }
  function ring(count, point) {
    return Array.from({ length: count }, (_, i) => point(i * 2 * PI / count, i));
  }
  function join(rows, reverse = false, closed = true) {
    function triangle(a, b, c) {
      if (reverse) indices.push(a, c, b);
      else indices.push(a, b, c);
    }
    for (let k = 1; k < rows.length; k++) {
      const inner = rows[k - 1], outer = rows[k];
      const segments = closed ? outer.length : outer.length - 1;
      for (let i = 0; i < segments; i++) {
        const j = (i + 1) % outer.length;
        if (inner.length === 1) triangle(inner[0], outer[i], outer[j]);
        else {
          triangle(inner[i], outer[i], outer[j]);
          triangle(inner[i], outer[j], inner[j]);
        }
      }
    }
  }
  function bake(paint, material) {
    const source = new BufferGeometry();
    source.setAttribute('position', new Float32BufferAttribute(positions, 3));
    source.setIndex(indices);
    source.computeVertexNormals();
    const mesh = source.toNonIndexed();
    source.dispose();
    paint(mesh, 0xffffff, material);
    const colors = mesh.getAttribute('color').array;
    for (let i = 0; i < indices.length; i++) {
      const offset = indices[i] * 3;
      for (let j = 0; j < 3; j++) colors[3 * i + j] *= tints[offset + j];
    }
  }
  return { vertex, ring, join, bake };
}

// The thin convex skin gives the existing glass a continuous, moving specular
// highlight. The interference colours stay subdued outside the upper arc.
function coating(glass, edge, side, z, radius, n) {
  const sag = radius * 0.091;
  const rings = [[glass.vertex(0, 190, z + side * (sag + 0.4), 0x102533)]];
  const interference = [
    [0.26, 0x122f3a, 0x214e58], [0.54, 0x173e47, 0x376b71],
    [0.76, 0x244857, 0x488784], [0.85, 0x285354, 0xa6dace],
    [0.91, 0x313d53, 0x4e888a], [1, 0x0e2331, 0x0c2938],
  ];
  const color = new Color(), glint = new Color();
  for (const [r, shadow, sky] of interference) {
    glint.setHex(sky);
    rings.push(glass.ring(n, a => {
      const light = Math.max(0, 0.88 * sin(a) - side * 0.46 * cos(a));
      color.setHex(shadow).lerp(glint, light ** 4);
      return glass.vertex(radius * r * cos(a), 190 + radius * r * sin(a),
        z + side * (0.4 + sag * (1 - r * r)), color);
    }));
  }
  glass.join(rings, side < 0);

  const lip = [[0, 0.4, 0x172633], [0.8, 1.05, 0x748797], [1.4, 1.1, 0x987442],
    [2.1, 0.95, 0x263947], [6, -0.7, 0x354657]];
  edge.join(lip.map(([delta, height, col]) => edge.ring(n, a =>
    edge.vertex((radius + delta) * cos(a), 190 + (radius + delta) * sin(a),
      z + side * height, col))), side < 0);
}

function embroidery(soft, s) {
  for (const z of [-240, -209, -178]) {
    for (const hem of [-4, 4]) {
      for (let i = 0; i < 10; i++) {
        const y = 90 + i * 8.6;
        const stitch = (x, dy, dz, c) => soft.vertex(s * x, y + dy, z + hem + dz, c);
        soft.join([[stitch(34.83, 0, 0, 0xe2d5ad)], [
          stitch(34.23, 2.65, 0.46, 0x86785d), stitch(34.26, 0, 0.75, 0xb8b496),
          stitch(34.23, -2.65, -0.46, 0x544d42), stitch(34.26, 0, -0.75, 0xa69371),
        ]], s < 0);
      }
    }
  }
}

function moonlitRidge(metal, edge, s) {
  const mirror = s < 0;
  const badge = [[metal.vertex(s * 32.6, 190, 84, 0x182b36)]];
  for (const [r, x, c] of [[14, 32.6, 0x233946], [16, 33, 0x64747c],
    [16.8, 33.2, 0xc69b59], [19.8, 32.4, 0x293443]]) {
    badge.push(metal.ring(20, a => metal.vertex(s * x, 190 + r * cos(a), 84 + r * sin(a), c)));
  }
  metal.join(badge, mirror);
  edge.join([[edge.vertex(s * 33.9, 190, 84, 0xffe3a6)], edge.ring(8, (a, i) => {
    const r = i % 2 ? 3.25 : 12.4;
    return edge.vertex(s * 32.95, 190 + r * cos(a), 84 + r * sin(a), i % 2 ? 0x936736 : 0xdab271);
  })], mirror);

  // A miniature landscape in dark enamel with a gilt border and a rising moon.
  const outline = [[6, -33], [6, 33], [3, 36], [-3, 36],
    [-6, 33], [-6, -33], [-3, -36], [3, -36]];
  const panel = [[metal.vertex(s * 35.46, 101, 101, 0x1c3840)]];
  for (const [r, x, c] of [[0.86, 35.46, 0x192830], [0.93, 35.66, 0xb79058], [1, 35.24, 0x505f66]]) {
    panel.push(outline.map(([y, z]) => metal.vertex(s * x, 101 + y * r, 101 + z * r, c)));
  }
  metal.join(panel, mirror);
  edge.join([[edge.vertex(s * 35.91, 103.05, 119, 0xfbe4aa)],
    edge.ring(12, a => edge.vertex(s * 35.84, 103.05 + 2.15 * cos(a), 119 + 2.15 * sin(a), 0xdcb06a))], mirror);
  const peaks = [[-29, -2.6], [-21, 0], [-17, -1.8], [-9, 3.6], [-4, 0],
    [-2, 1.1], [5, -2.1], [10, 0.7], [18, -2.8], [27, -1.6]];
  const ridge = peaks.map(([z, y]) => edge.vertex(s * 35.85, 101 + y, 101 + z, 0xe6c582));
  const foothills = peaks.map(([z, y]) => edge.vertex(s * 35.85, 97 + 0.16 * y, 101 + z, 0x38535c));
  edge.join([foothills, ridge], mirror, false);
}

export default function detail({ paint }) {
  const glass = relief(), edge = relief(), metal = relief(), soft = relief();
  coating(glass, edge, 1, 307, 37, 24);
  coating(glass, edge, -1, -156, 24, 20);
  for (const side of [-1, 1]) {
    moonlitRidge(metal, edge, side);
    embroidery(soft, side);
  }
  // Woven selvages follow the original twelve-sided cloth, including the
  // alternating olive bands. No new texture or scene nodes are required.
  for (let i = 0; i < 7; i++) {
    const z = 535 + i * 22;
    const yarn = i % 3 ? [0x5a5f4a, 0xc6bf97, 0x73775f] : [0x2a3029, 0x888467, 0x35392d];
    soft.join(yarn.map((c, j) => soft.ring(12, a => {
      const r = j === 1 ? 22.9 : 22.3;
      return soft.vertex(r * cos(a), 104 + r * sin(a), z + j * 1.2 + 0.64 * sin(2 * a + i), c);
    })), true);
  }
  glass.bake(paint, 'glass');
  edge.bake(paint, 'edge');
  metal.bake(paint, 'metal');
  soft.bake(paint, 'soft');
}
