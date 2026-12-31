import {vegetationDamage} from '../../../world/flora/application/vegetation-damage.js';
import {fallInstances} from '../../../world/flora/rendering/plant-fall.js';
import * as T from 'three';
import { tiles } from '../../../world/graphics/surfaces.js';
import { air, wetnessGLSL, gustGLSL } from '../../../world/weather/application/weather.js';

// Fictional recreation field. The original cropped hillside remains the
// walking surface. Local paths run back out to the meadow through the south.
const X = 424,
  Z = -226,
  extent = 55;
const { sin, cos, hypot, max, min, abs, floor } = Math;
const smooth = T.MathUtils.smoothstep,
  tau = 2 * Math.PI;
const beds = [
  // centre x,z, angle in plan, length, depth, distance between ridges
  [-38, -11, 1.38, 18, 12, 1.51],
  [-36.4, 9, 1.64, 17, 15.1, 1.32],
  [-29, -31, 0.49, 17.6, 8.1, 1.36],
  [28, 34, -0.239, 24.1, 8.7, 1.39],
  [41, 22, 1.453, 13.1, 9.2, 1.18],
];
const bend = (u) => 0.003 * u * u + 0.132 * sin(u * 0.64);
const track = [
  [
    1.28,
    1,
    [
      [1, 51],
      [-0.68, 41],
      [0.13, 31],
      [0, 22],
      [-1.1, 17],
      [-2.2, 14],
      [-1.28, 9.21],
      [0.43, 6],
      [3.12, 2.69],
      [3.92, -1.71],
      [2.46, -5.69],
      [-0.93, -11.54],
      [-2.86, -14.36],
      [-7.43, -19.41],
    ],
  ],
  [
    0.84,
    0.73,
    [
      [-1.88, 14],
      [-5.3, 10],
      [-11.3, 7.3],
      [-12.82, 4.68],
      [-11.45, 0.81],
      [-11.33, -6.19],
      [-14.4, -11.2],
    ],
  ],
  [
    1.17,
    0.48,
    [
      [-10.1, -8.1],
      [-5.23, -6.27],
      [-1.23, -6.94],
      [4.72, -5.8],
      [9.23, -7.5],
      [12.7, -10.42],
      [15.5, -16.92],
    ],
  ],
  [
    1.22,
    0.65,
    [
      [-1.69, 12.42],
      [4.4, 11.24],
      [8.84, 7.68],
      [10.2, 5.28],
      [11.3, -0.72],
      [13.29, -3.8],
      [16.92, -5.1],
    ],
  ],
  [
    0.54,
    0.79,
    [
      [1.16, 32],
      [8.7, 34.18],
      [15.18, 31.1],
      [23, 25.2],
      [31, 24],
    ],
  ],
  [
    0.57,
    0.79,
    [
      [-0.25, 30],
      [-7.3, 27],
      [-17, 25],
      [-24, 20],
      [-25.15, 10],
      [-26.44, -2],
      [-28, -11],
    ],
  ],
];
// Compact mask: foot traffic, planted strips, local tree occlusion and ridges.
// Use the same field to thin out the physical grasses along each worn path.
function plantingMap() {
  const N = 640,
    d = N / (2 * extent),
    bytes = new Uint8Array(N * N * 4);
  function paint(x, z, rx, rz, f) {
    const a = (x + extent) * d - 0.5,
      b = (z + extent) * d - 0.5;
    for (let j = max(0, floor(b - rz * d)); j <= min(N - 1, b + rz * d); j++)
      for (let i = max(0, floor(a - rx * d)); i <= min(N - 1, a + rx * d); i++)
        f((i - a) / d, (j - b) / d, 4 * (i + N * j));
  }
  function shade(x, z, r, strength) {
    paint(x, z, r, r, (u, v, k) => {
      const t = (u * u + v * v) / (r * r);
      if (t < 1) bytes[k + 2] = max(bytes[k + 2], floor(255 * strength * (1 - t) ** 2));
    });
  }
  for (const [w, opacity, points] of track) {
    for (let j = 1; j < points.length; j++) {
      const [ax, az] = points[j - 1],
        [x, z] = points[j],
        u = x - ax,
        v = z - az,
        den = u * u + v * v;
      const pad = w * 2.2;
      paint((x + ax) * 0.5, (z + az) * 0.5, pad + abs(u) * 0.5, pad + abs(v) * 0.5, (dx, dz, k) => {
        const t = max(-0.5, min(0.5, (dx * u + dz * v) / den));
        const r = hypot(dx - u * t, dz - v * t) / (w * (1 + 0.13 * sin(1.34 * dx + 1.1 * dz)));
        const a = 1 - 0.69 * smooth(r, 0.12, 1.39) - 0.31 * smooth(r, 0.4, 1.99);
        bytes[k] = max(bytes[k], floor(255 * opacity * a));
      });
    }
  }
  for (const [x, z, a, w, h, pitch] of beds) {
    const r = hypot(w, h) * 0.53;
    paint(x, z, r, r, (dx, dz, k) => {
      const u = dx * cos(a) + dz * sin(a),
        v = dz * cos(a) - dx * sin(a);
      const edge = min(w * 0.5 - abs(u), h * 0.5 - abs(v)) + 0.165 * sin(u * 2.18 + v * 0.92);
      if (edge < 0) return;
      bytes[k + 1] = floor(255 * smooth(edge, 0, 0.41));
      bytes[k + 3] = floor(127 + 126 * cos(((v - bend(u)) * tau) / pitch));
    });
  }
  const tex = new T.DataTexture(bytes, N, N, T.RGBAFormat);
  tex.generateMipmaps = true;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return {
    shade,
    tex,
    get(x, z, channel = 0) {
      const ix = floor((x + extent) * d),
        iz = floor((z + extent) * d);
      return bytes[(ix + N * iz) * 4 + channel] / 255;
    },
  };
}

// Reuse triangle positions, never flatten a second plane over the hillside.
// One local draw includes the dirt, scattered leaves and the crop soil.
function meadow(parent, source, mask) {
  const p = source.attributes.position.array,
    ix = source.index.array;
  const points = [],
    uv = [],
    index = [],
    cached = new Map();
  function corner(i) {
    if (cached.has(i)) return cached.get(i);
    const j = points.length / 3;
    cached.set(i, j);
    points.push(p[3 * i], p[3 * i + 1], p[3 * i + 2]);
    uv.push((p[3 * i] - X) * 0.58, (p[3 * i + 2] - Z) * 0.58);
    return j;
  }
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3;
    if (abs(p[a] - X) > extent + 10 || abs(p[a + 2] - Z) > extent + 10) continue;
    index.push(corner(ix[i]), corner(ix[i + 1]), corner(ix[i + 2]));
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({
    map: tiles['valley-earth'] || tiles.soil,
    normalMap: tiles['valley-earth-n'] ?? null,
    normalScale: new T.Vector2(0.52, 0.52),
    roughness: 0.96,
    side: T.DoubleSide,
    forceSinglePass: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -0.37,
    polygonOffsetUnits: -2,
  });
  mat.customProgramCacheKey = () => 'playing-field-sod-v1';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, air, {
      turfMap: { value: tiles.grass },
      soilMap: { value: tiles.soil },
      mossMap: { value: tiles.moss },
      trailMap: { value: mask.tex },
    });
    s.vertexShader =
      'varying vec3 turfSite;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nturfSite=position;');
    s.fragmentShader =
      wetnessGLSL +
      `
   uniform sampler2D turfMap,soilMap,mossMap,trailMap;
   varying vec3 turfSite;
   uniform float uWet;
  ` +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
   vec2 loc=turfSite.xz-vec2(${X}.,${Z}.);
   vec2 v=loc+vec2(.21,.39)*(turfSite.y-75.);
   vec3 litter=texture2D(turfMap,v*.271).rgb;
   float patchy=texture2D(soilMap,v*.083).g;
   float coarse=texture2D(mossMap,v*.057).r;
   float fine=texture2D(mossMap,v.yx*.246).g;
   float meadowNoise=texture2D(mossMap,v.yx*.027+vec2(.43,.75)).g;
   float clumps=clamp(4.8*(meadowNoise-.103)+2.2*(coarse-.09)+.72*(fine-.15),.0,1.);
   vec2 warp=vec2(patchy-.168,fine-.187)*1.16;
   vec4 beds=texture2D(trailMap,.5+(loc+warp)/${extent * 2}.);
   float track=clamp(beds.r+.31*(fine-patchy),0.,1.);
   float k=clamp(.68*patchy+.76*coarse+.56*fine,.0,1.);
   float wet=surfaceWater(turfSite,uWet);
   vec3 earth=diffuseColor.rgb*vec3(.924,1.04,.99)*(.53+1.59*coarse+fine);
   vec3 turf=litter*mix(vec3(.113,.473,.221),vec3(.694,1.16,.51),clumps)*(.62+1.01*patchy);
   turf=mix(turf,vec3(.096,.16,.039)*(.37+2.*litter.g),.159);
   float scuffed=.63*smoothstep(.38,.85,k+clumps*.273)+.29*(1.-smoothstep(.041,.163,coarse));
   float wear=clamp(scuffed+smoothstep(.08,.91,track)*(.30+1.06*fine+meadowNoise),0.,1.);
   vec3 lawn=mix(turf,earth,wear);
   vec3 greens=vec3(.068,.17,.033)*(.55+1.56*litter.g);
   vec3 veg=mix(earth*.64,greens,smoothstep(.06,.9,beds.a+.35*(coarse-patchy)));
   diffuseColor.rgb=mix(lawn,veg,beds.g)*(1.-.71*beds.b)*(1.-.29*wet);
   float fade=max(length(loc)/1.16,max(abs(loc.x),abs(loc.y)));
   diffuseColor.a=1.-smoothstep(39.,54.,fade+3.*(coarse-patchy));
  `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
    roughnessFactor-=.39*wet*wear;`,
        )
        .replace(
          '#include <aomap_fragment>',
          `#include <aomap_fragment>
    reflectedLight.directDiffuse*=cloudTransmission(turfSite);`,
        );
  };
  const mesh = new T.Mesh(geo, mat);
  mesh.name = '山田 · 草皮与足径';
  mesh.userData.arenaGround = true;
  mesh.raycast = () => {};
  mesh.receiveShadow = true;
  mesh.renderOrder = -16;
  parent.add(mesh);
}

// Follow the centre and both margins of single scans, including their
// original bend. The stem end stays planted while the tips move in gusts.
const blades = [
  [
    [22, 494, 8],
    [28, 188, 15],
    [34, 72, 9],
  ],
  [
    [81, 411, 7],
    [90, 160, 11],
    [103, 117, 8],
  ],
  [
    [190, 373, 9],
    [203, 194, 10],
    [201, 126, 8],
  ],
  [
    [353, 459, 8],
    [345, 163, 8],
    [350, 119, 9],
  ],
  [
    [482, 497, 8],
    [476, 222, 15],
    [479, 73, 9],
  ],
  [
    [239, 392, 6],
    [248, 212, 8],
    [241, 173, 9],
  ],
];
function tuft(random) {
  const p = [],
    rgb = [],
    uv = [],
    ix = [],
    normal = [];
  for (let k = 0; k < 8; k++) {
    const a = k * 2.399 + random() * 0.58,
      shape = blades[k % 6];
    const radius = 0.73 * random(),
      height = 0.49 + 0.67 * random(),
      span = 0.13 + 0.58 * random(),
      bright = 0.69 + 0.47 * random();
    for (let j = 0; j <= 2; j++) {
      const t = 0.5 * j,
        r = radius + span * t * t,
        b = a + 0.69 * t,
        x = r * cos(a),
        z = r * sin(a);
      const [u, v, width] = shape[j];
      const half = width * 0.0039 * (1 - 0.41 * t);
      const value = bright * (0.32 + 0.91 * t);
      for (const s of [-1, 1]) {
        p.push(x + half * s * sin(b), height * t * (1.33 - 0.48 * t * span), z - half * s * cos(b));
        uv.push((u + width * s) / 512, 1 - v / 512);
        rgb.push(value, value, value);
        normal.push(0.581 * cos(b), 0.814, 0.581 * sin(b));
      }
      if (j) {
        const i = p.length / 3 - 1;
        ix.push(i - 3, i - 2, i - 1, i - 2, i, i - 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  for (const [name, n, v] of [
    ['position', 3, p],
    ['normal', 3, normal],
    ['uv', 2, uv],
    ['color', 3, rgb],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(v, n));
  geo.setIndex(ix);
  return geo;
}
function windMaterial(key) {
  const woody = key === 'bark',
    short = key === 'grass_medium_02';
  const opts = {
    map: tiles[key],
    alphaMap: short ? null : (tiles[key + '-alpha'] ?? null),
    alphaTest: woody || short ? 0 : 0.292,
    side: T.DoubleSide,
  };
  const mat = new T.MeshStandardMaterial({
    ...opts,
    roughness: woody ? 0.937 : 0.814,
    vertexColors: true,
    normalMap: short ? null : (tiles[key + '-n'] ?? null),
    normalScale: new T.Vector2(0.63, 0.63),
  });
  const depth = new T.MeshDepthMaterial({ ...opts, depthPacking: T.RGBADepthPacking });
  for (const surface of [mat, depth]) {
    surface.customProgramCacheKey = () => key + '-arena-' + (surface === depth);
    surface.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, air);
      s.vertexShader =
        gustGLSL +
        'varying vec3 gField;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
    mat3 axis=mat3(instanceMatrix);
    gField=instanceMatrix[3].xyz+axis*position;
    float stem=smoothstep(.045,.973,position.y)*length(axis[1]);
    vec3 pulse=flutter(gField,stem*${short ? '.128' : '.01'},${short ? 'stem*.031' : woody ? '0.' : 'stem*.0029'});
    vec3 norm2=vec3(dot(axis[0],axis[0]),dot(axis[1],axis[1]),dot(axis[2],axis[2]));
    transformed+=transpose(axis)*pulse/max(norm2,vec3(.001));
   `,
        );
      if (surface === depth) return;
      // At a distance a blade is narrower than a texel. Use the measured
      // blade shape and retain a chlorophyll tone where atlas mips turn black.
      if (short) {
        s.fragmentShader = s.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
          vec3 blade=texture2D(map,vMapUv).rgb;
          diffuseColor.rgb*=mix(vec3(.116,.186,.045),blade,smoothstep(.021,.42,blade.g)*.47);
        `,
          )
          .replace(
            '#include <normal_fragment_begin>',
            `#include <normal_fragment_begin>
          if(!gl_FrontFacing)normal=-normal;`,
          );
      }
      s.fragmentShader =
        wetnessGLSL +
        'uniform float uWet,uSunPower; varying vec3 gField;\n' +
        s.fragmentShader
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
      float wet=surfaceWater(gField,uWet);diffuseColor.rgb*=1.-.24*wet;`,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
      roughnessFactor*=1.-.26*wet;`,
          )
          .replace(
            '#include <aomap_fragment>',
            `#include <aomap_fragment>
      float cover=cloudTransmission(gField);
      reflectedLight.directDiffuse*=cover;
      ${woody ? '' : 'reflectedLight.indirectDiffuse+=.144*diffuseColor.rgb*cover*uSunPower;'}`,
          );
    };
  }
  return { material: mat, customDepthMaterial: depth };
}

function fill(parent, scene, terrain, mask) {
  let seed = 638547;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const between = (a, b) => a + (b - a) * random();
  const foot = (x, z) => terrain.ground(X + x, Z + z);
  const batches = new Map(), treesByRecord=new Map(), damage=vegetationDamage(scene),
    treeSites = [];
  const enabled=()=>parent.visible;
  const inner = (x, z) => abs(x) < 19.65 && abs(z) < 22.65;
  const gate = (x, z, r = 0) => abs(x) < 3 + r && z > 19 - r;
  const clear = (x, z, r) => !(abs(x) < 19 + r && abs(z) < 22 + r) && !gate(x, z, r);
  function place(kind, x, z, h, w, tone, sink = 0.046) {
    const y = foot(x, z);
    if (!Number.isFinite(y)) return;
    const matrix = new T.Matrix4()
      .makeRotationY(random() * tau)
      .scale(new T.Vector3(w * between(0.84, 1.12), h, w * between(0.85, 1.11)))
      .setPosition(X + x, y - h * sink, Z + z);
    if (!batches.has(kind)) batches.set(kind, []);
    const record=[matrix,tone];
    if(['short','tall','fern','shrub','bramble','veg'].includes(kind)){
      const type=kind==='short'||kind==='tall'?'grass':kind;
      damage.addLow(type,X+x,y-h*sink,Z+z,h,w*.68,enabled);
    }
    batches.get(kind).push(record);
    return record;
  }
  function batch(name, template, records, shadow = true) {
    if (!template || !records?.length) return;
    const mesh = new T.InstancedMesh(template.geometry, template.material, records.length);
    for (let i = 0; i < records.length; i++) {
      mesh.setMatrixAt(i, records[i][0]);
      mesh.setColorAt(i, records[i][1]);
    }
    mesh.customDepthMaterial = template.customDepthMaterial;
    mesh.name = '山田 · ' + name;
    mesh.receiveShadow = true;
    mesh.castShadow = shadow;
    mesh.matrixAutoUpdate = false;
    mesh.raycast = () => {};
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 0.82;
    parent.add(mesh);
    for(const [i,r] of records.entries())treesByRecord.get(r)?.push({mesh,index:i});
  }
  const tint = (r, g, b, amp = 0.23) => new T.Color(r, g, b).multiplyScalar(between(1 - amp, 1 + amp));
  // Use the village's existing meshes, including the measured forest crowns.
  // The forest's view-dependent material is replaced to keep these real 3D
  // trees visible right across the small field. No glTF is decoded a second time.
  const catalogue = scene.children.filter((m) => m.isInstancedMesh);
  const wood = catalogue.filter((m) => m.name === '山林 · 枝干');
  const foliage = catalogue.filter((m) => m.name === '山林 · 叶簇');
  const proto = (id) => catalogue.find((m) => m.name === id);
  const patches = [
    // Local centres, elliptical spread and attempts. Keep breaks between stands.
    [-27, -35, 9, 9, 11],
    [-17, -29, 10, 5, 6],
    [-3, -36, 14, 8, 18],
    [13, -30, 10, 5, 7],
    [24, -35, 14, 8, 14],
    [32, -16, 9, 14, 16],
    [29, 2, 7, 14, 12],
    [37, 13, 9, 8, 8],
    [21, 25, 6, 5, 4],
    [-25, 4, 5, 21, 7],
    [-37, 29, 11, 6, 7],
    [-16, 36, 9, 9, 13],
    [13, 39, 6, 6, 6],
  ];
  for (const [cx, cz, rx, rz, n] of patches) {
    for (let i = 0; i < n; i++) {
      const a = random() * tau,
        r = Math.sqrt(random()),
        x = cx + rx * r * cos(a),
        z = cz + rz * r * sin(a);
      const h = between(4.1, 11.23),
        family = floor(random() * 4),
        w = h * between(0.73, 1.05);
      if (
        !clear(x, z, w * 0.49 + 0.34) ||
        mask.get(x, z) > 0.12 ||
        mask.get(x, z, 1) > 0.26 ||
        terrain.isBlocked(x + X, z + Z)
      )
        continue;
      if (treeSites.some(([u, v, H]) => hypot(u - x, v - z) < (h + H) * 0.248)) continue;
      const kind = family % max(1, wood.length);
      const tag = h < 7.65 && proto('古厝群 · canopy') ? 'orchard' : 'tree' + kind;
      const c = between(-0.12, 0.12);
      treeSites.push([x, z, h]);
      const record=place(tag, x, z, h, w, tint(0.94 + c, 1.06, 0.89 - c), 0.018);
      if(!record)continue;
      const slots=[],p=record[0].elements;
      treesByRecord.set(record,slots);
      damage.add({x:p[12],y:p[13],z:p[14],h,enabled,pose:fallInstances(record[0],slots,.82)});
      mask.shade(x, z, 0.55 * w, 0.77);
      mask.shade(x, z, 0.176 * w, 0.96);
    }
  }
  const bark = windMaterial('bark');
  batch('果木', proto('古厝群 · bark'), batches.get('orchard'));
  batch('果冠', proto('古厝群 · canopy'), batches.get('orchard'));
  for (let i = 0; i < max(1, wood.length); i++) {
    const trees = batches.get('tree' + i);
    const trunk = wood[i],
      crown = foliage[i];
    if (!trunk || !crown) {
      batch('树干', proto('古厝群 · bark'), trees);
      batch('树冠', proto('古厝群 · canopy'), trees);
      continue;
    }
    const key = crown.material.map === tiles.pine_tree_01 ? 'pine_tree_01' : 'plant-shoots';
    batch('枝干', { geometry: trunk.geometry, ...bark }, trees);
    batch('林缘', { geometry: crown.geometry, ...windMaterial(key) }, trees);
  }
  // Shrubs form discontinuous hummocks. The inner track is kept clear
  // even at the tips. Keep full scanned ferns closest to the margins.
  for (let i = 0; i < 93; i++) {
    const a = i * 2.39996;
    const x = (cos(a) * (24 + random() * 9)) / max(abs(cos(a)), abs(sin(a)));
    const z = (sin(a) * (25 + random() * 10)) / max(abs(cos(a)), abs(sin(a)));
    for (let j = 0; j < 7; j++) {
      const u = x + between(-3.39, 3.39),
        v = z + between(-2.66, 2.66);
      const h = between(0.52, 1.72);
      if (!clear(u, v, h * 1.19 + 0.25) || mask.get(u, v) > 0.16 || mask.get(u, v, 1) > 0.17) continue;
      const fern = j === 0 && i % 6 === 0,
        broad = j === 1 && i % 8 === 0;
      place(
        fern ? 'fern' : broad ? 'bramble' : 'shrub',
        u,
        v,
        h * (fern ? 0.52 : 1),
        h * (fern ? 0.54 : 1.11),
        fern || broad ? tint(1, 1, 1) : tint(between(0.51, 0.84), between(0.78, 1.16), 0.715),
      );
      mask.shade(u, v, h, 0.84);
    }
  }
  const fine = (id) =>
    catalogue.filter((m) => m.name === id).sort((a, b) => a.geometry.index.count - b.geometry.index.count)[0];
  batch('林下蕨', fine('fern_02'), batches.get('fern'));
  batch('沟边灌丛', fine('shrub_03'), batches.get('bramble'));
  batch('野灌', proto('古厝群 · bush'), batches.get('shrub'));
  for (const [x, z, a, w, h, pitch] of beds) {
    const rows = floor((h * 0.45) / pitch);
    for (let j = -rows; j <= rows; j++) {
      const size = between(0.29, 0.57);
      for (let u = 0.62 - w * 0.5; u < w * 0.5 - 0.34; u += between(0.65, 0.89)) {
        if (random() < 0.089) continue;
        const v = j * pitch + bend(u) + between(-0.085, 0.085);
        const xx = x + u * cos(a) - v * sin(a),
          zz = z + u * sin(a) + v * cos(a);
        if (!clear(xx, zz, 0.78) || mask.get(xx, zz) > 0.12) continue;
        const r = size * between(0.78, 1.25);
        place('veg', xx, zz, r, r * 1.12, tint(0.68, 1.26, 0.8));
        mask.shade(xx, zz, r, 0.67);
      }
    }
  }
  batch('田垄', proto('古厝群 · crop'), batches.get('veg'));

  // Mown short in the field. Irregular groups extend into much taller
  // volunteer grass in the uncultivated strips behind the perimeter.
  const fan = { geometry: tuft(random), ...windMaterial('grass_medium_02') };
  for (let i = 0; i < 5400; i++) {
    const x = between(-30, 30),
      z = between(-33, 33),
      s = mask.get(x, z),
      field = mask.get(x, z, 1);
    const group = sin(x * 0.75 + cos(z * 1.28)) * 0.31 + cos(z * 1.05 + sin(x * 2.14)) * 0.32 + 0.59;
    if (random() > 0.36 + group * 0.46 || s > 0.57 || field > 0.27) continue;
    const clipped = inner(x, z) || gate(x, z, 0.8);
    const scale = (1 - s) * between(0.59, 1.05);
    const h = clipped ? scale * min(0.092, 0.064 + 0.032 * group) : scale * (0.142 + 0.37 * group);
    const dry = random() < 0.17;
    const color = dry ? tint(1.16, 0.88, 0.68) : tint(0.66, 1.09, 0.82, 0.35);
    place(clipped ? 'short' : 'tall', x, z, h, clipped ? 0.097 : 0.77 * h, color, 0.031);
    if (!clipped) mask.shade(x, z, h * 0.86, 0.6);
  }
  batch('碎草', fan, batches.get('short'), false);
  batch('高草', fan, batches.get('tall'), false);
  // Isolated pebbles are sunk slightly into the footpath.
  for (let i = 0; i < 1270; i++) {
    const u = between(-19, 19),
      v = between(-23, 26);
    if (mask.get(u, v) < 0.24) continue;
    const r = between(0.012, 0.058);
    place('stones', u, v, r * 0.48, r, tint(0.82, 0.78, 0.72, 0.41), 0.23);
    mask.shade(u, v, 0.17, 0.27);
  }
  const stone = new T.IcosahedronGeometry(1, 0);
  const rocks = new T.MeshStandardMaterial({ map: tiles.rock, roughness: 0.98, flatShading: true });
  batch('细砾', { geometry: stone, material: rocks }, batches.get('stones'), false);
}

export function arenaGarden({ scene, terrain }) {
  let roots,mask;
  function update(t, camera,hidden=false){
    if(hidden){if(roots)roots.visible=false;return}
    if (!camera || camera.isOrthographicCamera) return;
    const p = camera.position,
      dist = (p.x - X) ** 2 + (p.z - Z) ** 2;
    if (dist > 186 ** 2 || abs(p.y - 75) > 167) {
      if (roots) roots.visible = false;
      return;
    }
    if (!roots) {
      const source = scene.getObjectByName('真实高程 · 观山村山脊与林地')?.geometry;
      if (!source || !tiles.grass || !tiles.moss || !tiles.soil || !tiles.bark) return;
      const group = new T.Group();
      mask=plantingMap();
      group.name = '观山 · 山田草地';
      fill(group, scene, terrain, mask);
      meadow(group, source, mask);
      scene.add(group);
      roots = group;
    }
    roots.visible = true;
    for (const mesh of roots.children) {
      const r =
        mesh.name === '山田 · 细砾'
          ? 42
          : mesh.name === '山田 · 碎草'
            ? 55
            : mesh.name === '山田 · 高草'
              ? 71
              : mesh.name === '山田 · 田垄'
                ? 99
                : 130;
      mesh.visible = dist < r * r || mesh.name === '山田 · 枝干' || mesh.name === '山田 · 林缘';
    }
  }
  update.hasGrass=(x,z)=>!!(roots?.visible&&abs(x-X)<30&&abs(z-Z)<33&&mask.get(x-X,z-Z)<.57&&mask.get(x-X,z-Z,1)<.27);
  return update;
}
