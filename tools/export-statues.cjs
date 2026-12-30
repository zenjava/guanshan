// Offline only. node tools/export-statues.cjs [putuo emei jiuhua wutai]
// No scene startup, browser, texture readback, or network access.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const THREE = require('three');
const {buildSync} = require('esbuild');
const root = path.resolve(__dirname, '..');
const reference=process.argv.includes('--reference');
const out = path.join(root,'models/statues',reference?'reference':'');

// Deliberately independent of atlas/sites.js, which imports world and terrain data.
const sites = [
  ['putuo', '普陀山', '观音菩萨', '取南海观音化佛高冠、披巾与托轮手势。'],
  ['emei', '峨眉山', '普贤菩萨', '取金顶十方普贤三层十首、如意和六牙象，将坐姿改为立姿。'],
  ['jiuhua', '九华山', '地藏菩萨', '取大愿文化园地藏铜像的比丘立姿、锡杖与明珠。'],
  ['wutai', '五台山', '文殊菩萨', '取殊像寺文殊五佛冠、如意与青狮，将骑狮姿态改为立姿。'],
].map(([id, mountain, saint, design], kind) => ({id, mountain, saint, design, kind}));

function provenance(site, measurements) {
  const scans = [
    ['Minneapolis Institute of Art, 5788', 'https://zenodo.org/records/10358128', '面部剖面'],
    ['Cleveland Museum of Art, 1981.53', 'https://zenodo.org/records/10222415', '面部剖面'],
  ];
  const jiuhua=site.id==='jiuhua';
  if(jiuhua)scans.length=0;
  return {
    project: reference?'四山造像 · 实景造型':'观山村 · 近景百米金身',
    site: site.mountain,
    subject: site.saint,
    design: reference?['南海观音，13 米台基、2 米莲座、18 米金身。','金顶十方普贤，四方六牙象，十首双身坐像。','九华山地藏，左掌承珠，右手握杖，莲台与金身合 99 米。','殊像寺文殊骑狮像，右膝盘起，左足承于小莲台。'][site.kind]+'按公开照片推形。被遮挡部分为推补，非测绘模型。':site.design + '游戏场景再创作，尺度与实景不同。足底至顶冠或颅顶 100 米，基座和附属物另计。',
    units: 'metres, Y up, front +Z',
    measurements,
    references: 'docs/statue-refs.md',
    scanUse: jiuhua?'独立雕刻九华山大愿文化园本尊，依据 H051 至 H056、H058 实拍。背部和遮挡处推补。':'参考馆藏网格的截面曲线塑形，未嵌入馆藏原网格或原件贴图。',
    ...(jiuhua?{photos:'docs/han-photo-study.md',angles:['H054','H051','H052','H053','H055','H056','H058'],
      right:'倾斜 3.6° 的锡杖',left:'左掌承托浅色摩尼宝珠'}:{}),
    scanSources: scans.map(([credit, url, use]) => ({
      credit, url, use, license: 'CC0-1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/'
    })),
  };
}

function loadSculptor() {
  // Use the same ESM sources as the game, without changing the package's module type.
  const code = buildSync({
    absWorkingDir: root, entryPoints: ['src/world/atlas/rendering/statues/gold.js'], bundle: true, platform: 'node',
    format: 'cjs', external: ['three'], write: false,
  }).outputFiles[0].text;
  const mod = {exports: {}};
  new Function('module', 'exports', 'require', code)(mod, mod.exports, require);
  return mod.exports.makeGold;
}

// start/count are offsets in the index stream, not triangle or vertex numbers.
// Account for gaps and nested selections exactly once, preferring the inner part.
function partitions(mesh) {
  const {index, userData} = mesh.geometry;
  const main = {name: mesh.name, ranges: [], role: mesh.userData.goldHeight ? 'body' : 'support'};
  const parts = [...(userData.sculptParts || [])].sort((a, b) => a.start - b.start || b.count - a.count);
  const output = [main], stack = [main];
  const names = new Map();
  let cursor = 0;
  main.end = index.count;
  function advance(end) {
    if (end > cursor) stack.at(-1).ranges.push([cursor, end]);
    cursor = end;
  }
  for (const {name, start, count} of parts) {
    assert(name && Number.isSafeInteger(start) && Number.isSafeInteger(count) &&
      start >= 0 && count > 0 && start % 3 === 0 && count % 3 === 0 &&
      start + count <= index.count, 'Invalid sculptParts range: ' + name);
    while (stack.length > 1 && stack.at(-1).end <= start) {
      advance(stack.at(-1).end);
      stack.pop();
    }
    assert(start + count <= stack.at(-1).end, 'Crossing sculptParts ranges: ' + name);
    advance(start);
    const serial = (names.get(name) || 0) + 1;
    names.set(name, serial);
    const part = {name: serial === 1 ? name : name + ' ' + serial, role: 'part', ranges: [], end: start + count};
    stack.push(part);
    output.push(part);
  }
  while (stack.length > 1) {
    advance(stack.at(-1).end);
    stack.pop();
  }
  advance(index.count);
  return output.filter(part => part.ranges.length);
}

// Repair invalid normals using an incident face BEFORE splitting the mesh.
// Keep authored normals on valid vertices, including intentional hard edges.
function normalsFor(g) {
  const {normal, position} = g.attributes;
  const values = new Float32Array(3 * position.count);
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone();
  const missing = new Set();
  for (let i = 0; i < position.count; ++i) {
    a.fromBufferAttribute(normal, i);
    const length = a.length();
    if (Number.isFinite(length) && length > 1e-12) a.divideScalar(length).toArray(values, i * 3);
    else missing.add(i);
  }
  const ix = g.index.array;
  for (let i = 0; missing.size && i < ix.length; i += 3) {
    const u = ix[i], v = ix[i + 1], w = ix[i + 2];
    if (!missing.has(u) && !missing.has(v) && !missing.has(w)) continue;
    a.fromBufferAttribute(position, u);
    b.fromBufferAttribute(position, v).sub(a);
    c.fromBufferAttribute(position, w).sub(a);
    b.cross(c);
    if (b.lengthSq() <= 1e-24) continue;
    b.normalize();
    for (const vertex of [u, v, w]) if (missing.delete(vertex)) b.toArray(values, 3 * vertex);
  }
  for (const vertex of missing) values[3 * vertex + 1] = 1; // isolated, collapsed poles
  return values;
}

// Emit core glTF 2.0 only. Each part owns compact editable buffers. No
// quantization extensions, external files or application-specific shader.
function documentFor(site, measurements) {
  const title = site.mountain + ' · ' + site.saint;
  const doc = {
    asset: {version: '2.0', generator: 'Guanshan / tools/export-statues.cjs', extras: provenance(site, measurements)},
    scene: 0, scenes: [{name: title, nodes: [0]}],
    nodes: [{name: title, children: [], extras: {heightMetres: measurements.height, footMetres: measurements.foot}}],
    meshes: [], materials: [], buffers: [], bufferViews: [], accessors: [],
  };
  const binary = [];
  let bytes = 0, triangles = 0;
  function field(data, type, componentType, options = {}) {
    const scalar = type === 'SCALAR';
    const view = {buffer: 0, byteOffset: bytes, byteLength: data.byteLength, target: scalar ? 34963 : 34962};
    const bufferView = doc.bufferViews.push(view) - 1;
    binary.push(Buffer.from(data.buffer, data.byteOffset, data.byteLength));
    bytes += data.byteLength;
    const pad = (4 - bytes % 4) % 4;
    if (pad) { binary.push(Buffer.alloc(pad)); bytes += pad; }
    const count = data.length / (scalar ? 1 : type === 'VEC3' ? 3 : 4);
    return doc.accessors.push({bufferView, componentType, count, type, ...options}) - 1;
  }
  function finish(gold, source) {
    const name = gold ? '鎏金铜' : '彩嵌与石材';
    const existing = doc.materials.findIndex(m => m.name === name);
    if (existing !== -1) return existing;
    const pbrMetallicRoughness = {
      baseColorFactor: [1, 1, 1, 1], metallicFactor: gold ? source.metalness : .117,
      roughnessFactor: gold ? source.roughness : .52,
    };
    return doc.materials.push({name, doubleSided: true, pbrMetallicRoughness}) - 1;
  }
  function addMesh(mesh) {
    const g = mesh.geometry, {position, color} = g.attributes;
    const ix = g.index.array, normals = normalsFor(g);
    const local = new Int32Array(position.count).fill(-1);
    const original = new Uint32Array(position.count);
    const group = {name: mesh.userData.goldHeight ? '金身' : '基座与附属物', children: []};
    doc.nodes[0].children.push(doc.nodes.push(group) - 1);
    for (const {name, ranges, role} of partitions(mesh)) {
      const bounds = new THREE.Box3(), v = new THREE.Vector3();
      let count = 0, goldCount = 0, length = 0;
      // The game shades stone and enamel according to the linear red-blue
      // difference. Approximate its continuous shader with two PBR materials.
      const isGold = j => color.getX(ix[j]) - color.getZ(ix[j]) +
        color.getX(ix[j+1]) - color.getZ(ix[j+1]) +
        color.getX(ix[j+2]) - color.getZ(ix[j+2]) >= 3 * .1525;
      for (const [begin, end] of ranges) {
        length += end - begin;
        for (let j = begin; j < end; ++j) {
          const vertex = ix[j];
          if (j % 3 === 0 && isGold(j)) goldCount += 3;
          if (local[vertex] !== -1) continue;
          original[count] = vertex;
          local[vertex] = count++;
          bounds.expandByPoint(v.fromBufferAttribute(position, vertex));
        }
      }
      const pivot = new THREE.Vector3();
      if (role === 'part') bounds.getCenter(pivot);
      const xyz = new Float32Array(3 * count), ns = new Float32Array(3 * count);
      const rgba = new Uint8Array(4 * count);
      bounds.makeEmpty();
      for (let i = 0; i < count; ++i) {
        const k = original[i];
        v.fromBufferAttribute(position, k).sub(pivot).toArray(xyz, 3 * i);
        bounds.expandByPoint(v.fromArray(xyz, 3 * i)); // exact float32 accessor bounds
        v.fromArray(normals, k * 3).toArray(ns, 3 * i);
        const r = color.getX(k), green = color.getY(k), b = color.getZ(k);
        if (!Number.isFinite(r + green + b)) throw new Error('Non-finite vertex color in ' + name);
        // COLOR_0 is linear. Compress overbright highlights without clipping hue.
        const scale = 255 / Math.max(1, r, green, b);
        rgba[i * 4] = Math.round(Math.max(0, r) * scale);
        rgba[i * 4 + 1] = Math.round(Math.max(0, green) * scale);
        rgba[i * 4 + 2] = Math.round(Math.max(0, b) * scale);
        rgba[i * 4 + 3] = 255;
      }
      const min = bounds.min.toArray(), max = bounds.max.toArray();
      assert(min.every(Number.isFinite) && max.every(Number.isFinite), 'Non-finite position in ' + name);
      const attributes = {
        POSITION: field(xyz, 'VEC3', 5126, {min, max}),
        NORMAL: field(ns, 'VEC3', 5126),
        COLOR_0: field(rgba, 'VEC4', 5121, {normalized: true}),
      };
      const Index = count <= 65535 ? Uint16Array : Uint32Array;
      const order = new Index(length);
      let gold = 0, inlay = goldCount;
      for (const [begin, end] of ranges) {
        for (let j = begin; j < end; j += 3) {
          const gilded = isGold(j);
          const first = gilded ? gold : inlay;
          if (gilded) gold += 3;
          else inlay += 3;
          for (let c = 0; c < 3; ++c) order[first + c] = local[ix[j + c]];
        }
      }
      for (let k = 0; k < count; ++k) local[original[k]] = -1;
      const primitives = [];
      for (const [start, end, gilded] of [[0, goldCount, true], [goldCount, length, false]]) {
        if (start === end) continue;
        const indices = field(order.subarray(start, end), 'SCALAR', Index === Uint16Array ? 5123 : 5125);
        primitives.push({attributes, indices, material: finish(gilded, mesh.material)});
      }
      const id = doc.meshes.push({name, primitives}) - 1;
      const matrix = mesh.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(...pivot.toArray()));
      const node = {name, mesh: id, extras: {role, triangles: length / 3}};
      if (!matrix.equals(new THREE.Matrix4())) node.matrix = matrix.toArray();
      group.children.push(doc.nodes.push(node) - 1);
      triangles += length / 3;
    }
  }
  function encode() {
    assert.equal(triangles, measurements.triangles, 'Part selection changed triangle count');
    doc.buffers.push({byteLength: bytes});
    const json = Buffer.from(JSON.stringify(doc));
    const size = json.length + (4 - json.length % 4) % 4;
    const header = Buffer.alloc(20), binHeader = Buffer.alloc(8);
    header.write('glTF');
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(28 + size + bytes, 8);
    header.writeUInt32LE(size, 12);
    header.write('JSON', 16);
    binHeader.writeUInt32LE(bytes);
    binHeader.write('BIN\0', 4);
    return Buffer.concat([header, json, Buffer.alloc(size - json.length, 32), binHeader, ...binary]);
  }
  return {addMesh, encode, doc};
}

function exportSite(makeGold, site) {
  const parent = new THREE.Group();
  const measurements = makeGold(parent, {kind: site.kind, saint: site.saint,reference}, true);
  if(!reference)assert(Math.abs(measurements.height - 100) < .001 && measurements.foot === 12, 'Unexpected sculpture scale');
  else{
    const scale=measurements.metresPerUnit;
    parent.scale.setScalar(scale);
    for(const key of ['height','foot','top','faceY'])measurements[key]*=scale;
    measurements.nominalHeight=[33,48,99,9.87][site.kind];
    measurements.datum='底面至金身顶部，含承座。锡杖和背光另计。';
    delete measurements.metresPerUnit;
    assert(Math.abs(measurements.top-measurements.nominalHeight)<.035);
  }
  const image = parent.children[0];
  image.position.z = 0; // omit the game's 26 m setback from the courtyard centre
  parent.updateMatrixWorld(true);
  const glb = documentFor(site, measurements);
  image.traverse(node => { if (node.isMesh) glb.addMesh(node); });
  const file = glb.encode();
  const target = path.join(out, site.id + '.glb');
  fs.writeFileSync(target, file);
  console.log(path.relative(root, target), (file.length / 1048576).toFixed(2) + ' MiB',
    measurements.triangles + ' triangles', glb.doc.meshes.map(m => m.name).join(' / '));
}

const requested = new Set(process.argv.slice(2).filter(v=>v!=='--reference'));
for (const id of requested) assert(sites.some(s => s.id === id), 'Unknown statue: ' + id);
const makeGold = loadSculptor();
fs.mkdirSync(out, {recursive: true});
for (const site of sites) if (!requested.size || requested.has(site.id)) exportSite(makeGold, site);
