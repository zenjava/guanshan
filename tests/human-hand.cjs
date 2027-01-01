// Run from the repository root. Exercise the same mesh, finger rig, and
// pigment correction used by the village renderer, without requiring a GPU.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { gunzipSync } = require('node:zlib');
const { Bone, Texture, Vector3 } = require('three');
const { buildSync } = require('esbuild');

const dir = 'src/features/characters/rendering/human';
const source = buildSync({
  stdin: {
    contents: [
      'export {humanAssets} from "./resources.js"',
      'export {hand} from "./digits.js"',
      'export {palmData} from "./dermal-data.js"',
    ].join(';\n'),
    resolveDir: require('node:path').resolve(dir),
  },
  platform: 'node',
  bundle: true,
  format: 'cjs',
  external: ['three'],
  write: false,
});
const fixture = { exports: {} };
new Function('module', 'require', source.outputFiles[0].text)(fixture, require);
const { humanAssets, hand, palmData } = fixture.exports;
const bytes = gunzipSync(readFileSync('assets/human/palm.gz'));
humanAssets.palm = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length);
humanAssets.hand = new Texture();
const addBone = (parent, name, x, y, z) => {
  const b = new Bone();
  b.name = name;
  b.position.set(x, y, z);
  parent.add(b);
  return b;
};
const make = (s, glove = false) => {
  const l = { s, wrist: new Bone() };
  hand(addBone, l, { id: glove ? 1 : 3, cs: glove, glove: 0x333333, trim: 0x222222 });
  const thumb = l.fingers[0];
  assert.deepEqual(
    l.fingers.map(d => d.length),
    [3, 3, 3, 3, 3]
  );
  assert.deepEqual(
    thumb.map(b => Math.round(1e4 * b.children.find(c => c.isBone).position.length())),
    [355, 295, 205]
  );
  return l;
};

// Same section as the close-up. Slice 54 mm across the wrist, 3 mm
// towards the heel from the free edge, after all skinning and smoothing.
function thickness(g) {
  const indices = g.index.array,
    p = g.attributes.position.array,
    segments = [];
  let top = Infinity;
  for (let n = 0; n < indices.length; n += 3) {
    let first;
    for (let j = 0; j < 3; j++) {
      const a = indices[n + j] * 3,
        b = indices[n + ((j + 1) % 3)] * 3;
      if (p[a + 2] > 0.054 === p[b + 2] > 0.054) continue;
      const t = (0.054 - p[a + 2]) / (p[b + 2] - p[a + 2]);
      const v = new Vector3().fromArray(p, a).lerp(new Vector3().fromArray(p, b), t);
      top = Math.min(top, v.y);
      if (first) segments.push([first, v]);
      else first = v;
    }
  }
  const y = top + 0.003;
  const edges = segments.filter(([a, b]) => a.y < y !== b.y < y).map(([a, b]) => a.lerp(b, (y - a.y) / (b.y - a.y)).x);
  assert.equal(edges.length, 2);
  return (Math.max(...edges) - Math.min(...edges)) * 1000;
}

const right = make(-1),
  left = make(1),
  gloved = make(-1, true);
const g = right.skin.geometry,
  attr = g.attributes;
assert.equal(g.attributes.handSide, left.skin.geometry.attributes.handSide);
assert.equal(g.index, gloved.skin.geometry.index);
assert.notEqual(g.attributes.position, gloved.skin.geometry.attributes.position);
assert.notEqual(g.attributes.normal, left.skin.geometry.attributes.normal);
const revision = g.attributes.position.version;
right.curl(0);
assert.equal(g.attributes.position.version, revision);
const web = thickness(g);
assert.ok(web > 5.9 && web < 6.2, 'web (mm) ' + web);
assert.equal(g.index.count, 124112 * 3);
assert.equal(gloved.skin.material.map, null);
assert.equal(attr.position.count, 62058);
for (const name of ['uv', 'palmUV', 'thenarUV', 'thenarMix', 'handSide', 'handRest']) {
  const field = attr[name];
  assert.equal(field.count, 62058);
  assert.ok(field.array.every(Number.isFinite));
  if (name !== 'handRest' && name !== 'handSide')
    assert.ok(
      field.array.every(x => x >= 0 && x <= 1),
      name
    );
}
let rim = 0;
for (let i = 0; i < attr.position.count; i++) if (attr.handSide.getZ(i) > 0.7) rim++;
assert.ok(rim > 10000, 'undersampled side of the palm ' + rim);
const open = attr.position.array.slice();
const sn = Math.sin(Math.PI / 12),
  cs = Math.cos(Math.PI / 12);
for (const pose of [
  [[0, 0, 0.158, 0.244, 0.35], false, 1],
  [1, false],
  [0.98, 'staff'],
  [0, false],
]) {
  for (const l of [right, left, gloved]) {
    l.rodCenter = -0.234;
    l.curl(...pose);
  }
  const a = attr.position.array,
    b = left.skin.geometry.attributes.position.array;
  assert.deepEqual(a, gloved.skin.geometry.attributes.position.array);
  let mirror = 0,
    min = Infinity,
    touch = 0;
  for (let i = 0; i < a.length; i += 3) {
    mirror = Math.max(mirror, Math.abs(a[i] + b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
    const r = Math.hypot(a[i] - 0.038, (a[i + 1] + 0.066) * cs + a[i + 2] * sn);
    min = Math.min(min, r);
    if (r < 0.0246) touch++;
  }
  assert.ok(mirror < 2e-6, 'left/right ' + mirror);
  assert.ok(attr.normal.array.every(Number.isFinite));
  if (pose[1] === 'staff') {
    assert.ok(min > 0.02437 && min < 0.0244, 'shaft radius ' + min);
    assert.ok(touch > 500, 'unstable grip ' + touch);
  }
}
assert.deepEqual(attr.position.array, open);

// A dark isolated patch is pigment. A continuous furrow must survive.
const w = 1254,
  src = new Uint8Array(w * w * 4);
for (let y = 40; y < 1210; y++)
  for (let x = 60; x < 1200; x++) {
    const dot = (x - 305) ** 2 + (y - 625) ** 2 <= 9 || (x - 330) ** 2 + (y - 660) ** 2 <= 4;
    const crease = y >= 699 && y <= 701;
    const k = dot || crease ? 64 : 0;
    src.set([188 - k, 133 - k, 99 - k, 255], 4 * (x + w * y));
  }
const { out, tile, hits, n } = palmData(src, w, w);
assert.ok(hits > 0);
for (const i of [305 + 625 * w, 330 + 660 * w]) assert.ok(out[4 * i] > 180);
assert.equal(out[4 * (330 + 700 * w)], 124);
assert.equal(out[4 * (18 + 620 * w) + 3], 0);
assert.ok(out[4 * (18 + 620 * w)] > 170);
assert.equal(tile.length, n * n * 4);
console.log(
  'Palm mesh, thumb phalanges, web ' +
    web.toFixed(2) +
    ' mm, side UVs, pigment removal, grip and mirrored fingers passed'
);
