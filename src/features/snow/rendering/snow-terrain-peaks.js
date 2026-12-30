import * as T from 'three';
import {mountainAir} from './snow-massif-material.js';

const { abs, min, max, sin, cos, floor } = Math;
const lerp = (a, b, f) => a + f * (b - a);
const smooth = x => (x = min(1, max(0, x)), x * x * (3 - 2 * x));
function hash(x, y) {
  let n = Math.imul(x, 0x7de1abcd) ^ Math.imul(y, 0x76ab2197);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
}
function rand(x, z) {
  const i = floor(x), j = floor(z);
  const a = smooth(x - i), b = smooth(z - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), a),
    lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}

export function glacialNoise() {
  const data = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < data.length; i++) data[i] = 128 + 127 * hash(i, i >> 7);
  const image = new T.DataTexture(data, 256, 256);
  image.name = '冰川侵蚀纹';
  image.wrapS = image.wrapT = T.RepeatWrapping;
  image.minFilter = T.LinearMipmapLinearFilter;
  image.magFilter = T.LinearFilter;
  image.generateMipmaps = true;
  image.needsUpdate = true;
  return image;
}

// Snow persists on ledges and in lee gullies. The harder, steep faces
// expose bands of fractured rock. Shared samples use world coordinates so
// separate outcrops and distant ridges read as a single geological layer.
function strata(noise,env) {
  const m = new T.MeshStandardMaterial({
    roughness:.83, metalness:0, envMapIntensity:.43, vertexColors:true,
  });
  m.name = '蓝灰片麻岩 · 迎风棱线';
  m.customProgramCacheKey = () => 'glacial-strata-2';
  m.onBeforeCompile = shader => {
    shader.uniforms.rockNoise = { value:noise };
    shader.uniforms.uAlpine={value:env.mountainAir};
    shader.uniforms.uSkyDrift={value:env.drift};
    shader.vertexShader = 'varying vec3 summitP, summitN;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        summitP = position;
        summitN = normal;
      `);
    shader.fragmentShader = `
      varying vec3 summitP, summitN;
      ${mountainAir}
      // Rock grain always has a projection normal to the current face.
      // Each octave has independent axes and a different physical scale.
      vec3 glacierField(vec3 p, vec3 weights) {
        return texture2D(rockNoise, p.yz).rgb * weights.x +
          texture2D(rockNoise, p.zx).gbr * weights.y +
          texture2D(rockNoise, p.xy).brg * weights.z;
      }
    ` +
      shader.fragmentShader.replace('#include <color_fragment>', `
        vec3 face = normalize(cross(dFdx(summitP), dFdy(summitP)));
        vec3 n = normalize(mix(normalize(summitN), face, .155));
        vec3 weights = n * n;
        weights *= weights;
        weights /= weights.x + weights.y + weights.z;
        vec3 folds = glacierField(summitP * .000064, weights) - .5;
        vec3 schist = glacierField((summitP + 46. * folds) * .000236, weights) - .5;
        vec3 ledge = glacierField((summitP + 11. * schist) * .000947, weights) - .5;
        vec3 crag = glacierField((summitP + 2.1 * ledge) * .00468, weights) - .5;
        vec3 grit = .37 * folds + .31 * schist + .201 * ledge + .119 * crag;
        float frost = smoothstep(470., 1710., summitP.y);
        float trench = abs(schist.r) + abs(ledge.r) * .57;
        float cover = n.y + .06 * n.x - .042 * n.z + .71 * grit.g + .32 * grit.b -
                      .195 * trench + .087 * frost;
        float snow = smoothstep(.558, .785, cover);
        float lightRock = smoothstep(-.21, .23, grit.b + .21 * ledge.g);
        vec3 rock = mix(vec3(.069,.098,.148), vec3(.277,.262,.247), lightRock);
        vec3 white = mix(vec3(.649,.781,.922), vec3(.991,1.006,1.013),
          clamp(.43 * n.y + .26 * frost + .16 + grit.r, 0., 1.));
        float slate = clamp(1.04 + 1.2 * grit.r - .27 * trench + .21 * crag.g, .44, 1.47);
        diffuseColor.rgb *= mix(rock * slate, white * (1. + .24 * grit.b), snow) * vColor.rgb;
      `).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        vec3 broken = normalize(n + (.92 - .58 * snow) * (grit.gbr + ledge * .17));
        normal = normalize(mat3(viewMatrix) * broken);
      `).replace('#include <opaque_fragment>', `
        float sunshine = 1.;
        #if defined(USE_FOG) && defined(FOG_EXP2)
          sunshine = 1. - smoothstep(.00017, .00111, fogDensity);
        #endif
        // Cold skylight is strongest on shielded faces. Snow bounces warm
        // afternoon sunlight back onto the outcrops directly above it.
        vec3 ambient = reflectedLight.indirectDiffuse;
        vec3 beam = reflectedLight.directDiffuse;
        float lit = smoothstep(.015,.61,dot(broken,vec3(.521,.61,-.59)));
        vec3 skylight = ambient * mix(vec3(1.), vec3(.489,.755,1.19), sunshine);
        vec3 sunlit = beam * vec3(1.31,1.20,1.11);
        vec3 bounce = diffuseColor.rgb * vec3(.085,.085,.075) * (1.-n.y) * lit;
        outgoingLight = mix(outgoingLight, skylight + sunlit + bounce +
          .40 * reflectedLight.directSpecular, .94 * sunshine);
        #include <opaque_fragment>
      `).replace('#include <fog_fragment>', `
        gl_FragColor.rgb=aerialPerspective(summitP,gl_FragColor.rgb);
      `);
  };
  return m;
}
function append(group, material, name, positions, indices, colors, castShadow = false) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mesh = new T.Mesh(g, material);
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = castShadow;
  group.add(mesh);
  return g;
}
// An asymmetric pyramidal cross-section swept along a jagged ridge. Lower
// terraces are wide; near the crest the buttresses become narrow arêtes.
function ridge(group, material, route, axis, width, lift, sections, seed) {
  const position = [], index = [], color = [];
  const [x0,z0,x1,z1] = axis, length = Math.hypot(x1 - x0, z1 - z0);
  const nx = (z0-z1) / length, nz = (x1-x0) / length;
  const n = sections, m = 22;
  for (let j = 0; j <= n; j++) {
    const t = j / n;
    const main = sin(t * Math.PI);
    const crest = main ** .69 * (.76 + .25 * rand(7.7 * t, seed) +
      .10 * rand(23 * t, seed + 9) + .046 * rand(51 * t, seed + 2));
    const shift = .16 * rand(6 * t, seed - 3) + .078 * sin(t * 17);
    for (let i = 0; i <= m; i++) {
      const r = 2 * i / m - 1, u = width * (r + shift);
      const x = lerp(x0, x1, t) + nx * u;
      const z = lerp(z0, z1, t) + nz * u;
      const gully = rand(t * 14 + 2.7 * r, 3.2 * r + seed);
      const ice = rand(t * 57, r * 8 - seed);
      const shape = (1 - abs(r)) * (1 + .13 * gully + .125 * ice);
      const h = route.height(x, z) + lift * crest * shape - 12;
      position.push(x, h, z);
      const ao = .802 + .13 * gully + .08 * ice + .085 * shape;
      color.push(ao, ao, ao);
      if (i && j) {
        const q = j * (m + 1) + i, a = q - m - 1;
        index.push(a - 1, a, q, a - 1, q, q - 1);
      }
    }
  }
  append(group, material, '风化角峰 · ' + seed, position, index, color);
}

function gorge(group, material, route, side, plan, first, last, height, seed) {
  const p = {}, n = Math.ceil((last - first) / 2), position = [], index = [], color = [];
  const rungs = [[0,-5], [.28,.04], [.36,.25], [.52,.29], [.53,.57], [.62,.64],
    [.64,.83], [.81,.93], [1,1], [1.53,.82], [2.28,.48], [2.83,-.1]];
  const m = rungs.length;
  for (let j = 0; j <= n; j++) {
    const t = j / n, s = lerp(first, last, t);
    route.at(s, 0, plan, p);
    const c = cos(p.yaw), a = sin(p.yaw);
    const h = height * sin(Math.PI * t) ** .53 *
      (.87 + .24 * rand(7 * t, seed) + .14 * rand(27 * t, seed) + .073 * rand(97 * t, seed));
    for (let i = 0; i < m; i++) {
      const [r,v] = rungs[i];
      const colorNoise = rand(t * 36 + v, seed + i * .68);
      const out = 4.8 + .5 * p.width + (2.3 + 1.35 * rand(t * 13, seed)) +
        max(0, r * height * .68 + 1.38 * colorNoise);
      const x = p.x + side * out * c;
      const z = p.z + side * out * a;
      // Preserve the east lift easement; the rock there breaks into a
      // much lower moraine before the gondola towers.
      const lift = side > 0 && x > 27 ? smooth((41 - x) / 14) : 1;
      const y = route.height(x, z) + (i ? lift * h * v + colorNoise * .74 - 1 : -5);
      position.push(x, y, z);
      const ao = .84 + .15 * colorNoise - (i === 3 || i === 5 ? .16 : 0);
      color.push(ao, ao, ao);
      if (i && j) {
        const q = j * m + i, b = q - m;
        if (side > 0) index.push(b - 1, b, q, b - 1, q, q - 1);
        else index.push(b - 1, q, b, b - 1, q - 1, q);
      }
    }
  }
  append(group, material, '岩门 · 层理断崖', position, index, color, true);
}
export function snowPeaks(parent, route, noise, env) {
  const compact=env.compact;
  const stone = strata(noise,env);
  for (const [axis, width, height, n] of [
    [[-592,65,-588,-948], 192, 169, 90],
    [[-375,-460,-615,-1540], 168, 177, 121],
    [[-550,-1240,-508,-1995], 211, 203, 102],
    [[-645,-1740,-531,-2605], 169, 155, 95],
    [[-592,-2455,-641,-3676], 219, 109, 124],
    [[-612,-3290,-495,-4520], 224, 104, 98],
    [[443,114,620,-970], 180, 167, 101],
    [[445,-640,406,-1781], 226, 186, 102],
    [[312,-1429,518,-2225], 150, 149, 84],
    [[719,-1990,739,-3502], 184, 164, 112],
    [[354,-3453,544,-4510], 172, 97, 75],
  ]) ridge(parent, stone, route, axis, width, height, compact ? Math.floor(.67 * n) : n, n);
  const black = {black:true};
  gorge(parent, stone, route, -1, black, 1639, 2012, 31, 27);
  gorge(parent, stone, route, 1, black, 1610, 1754, 12, 41);
  gorge(parent, stone, route, 1, black, 1930, 2044, 12, 73);
  gorge(parent, stone, route, -1, {}, 1623, 1778, 28, 36);
  gorge(parent, stone, route, 1, {}, 1796, 1951, 22, 58);
}
