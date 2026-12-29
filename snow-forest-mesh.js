import * as T from 'three';

// Small indexed geometry builder shared by all one-time templates. Vertex
// tints are linear. Curved surfaces share normals, fissures split vertices.
export function meshData() {
  const p = [], uv = [], color = [], index = [], normal = [];
  function vertex(x, y, z, r, g, b, u = 0, v = 0) {
    p.push(x, y, z);
    uv.push(u, v);
    color.push(r, g, b);
    return p.length / 3 - 1;
  }
  function quad(a, b, c, d) { index.push(a, b, c, a, c, d); }
  function finish() {
    const geo = new T.BufferGeometry();
    geo.setIndex(index);
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new T.Float32BufferAttribute(color, 3));
    if (normal.length === p.length) geo.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
    else geo.computeVertexNormals();
    return geo;
  }
  return { vertex, quad, index, normal, p, uv, finish };
}
