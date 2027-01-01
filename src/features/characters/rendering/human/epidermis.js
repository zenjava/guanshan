import * as T from 'three';
import { palmData } from './dermal-data.js';
const { min, max, abs, round } = Math;
const clamp = (x, lo = 0, hi = 1) => max(lo, min(hi, x)),
  mix = (a, b, x) => a + (b - a) * x;
const ease = (x, a, b) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rect = (r, k) => {
  let i = 0;
  while (i + 2 < r.length && r[i + 1][0] < k) i++;
  let a = r[i],
    b = r[i + 1],
    f = clamp((k - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((v, j) => mix(v, b[j + 1], f));
};
const bounds = [
  [414, 184, 561, 687, 1061],
  [482, 186, 552, 690, 1064],
  [537, 182, 555, 691, 1067],
  [563, 174, 557, 689, 1070],
  [610, 173, 558, 688, 1066],
  [683, 164, 554, 689, 1063],
  [738, 158, 549, 692, 1059],
  [779, 158, 542, 701, 1058],
  [830, 167, 524, 721, 1053],
  [866, 184, 510, 736, 1046],
  [918, 206, 494, 754, 1030],
  [948, 214, 489, 756, 1026],
  [995, 215, 489, 756, 1026],
  [1210, 216, 484, 755, 1024],
];
// Positive U points to the thumb. Values are measured on the two independent
// views of the game's hand atlas. Narrow tips have their own projection width.
const finger = [
  null,
  [
    [0, 224, 523, 1025, 517, 43, 41],
    [0.39, 222, 445, 1023, 438, 36, 39],
    [1, 215, 307, 1030, 298, 41, 41],
    [1.65, 213, 239, 1032, 231, 38, 37],
    [2, 213, 197, 1033, 191, 36, 35],
    [2.65, 214, 116, 1031, 112, 34, 34],
    [2.88, 215, 89, 1031, 85, 28, 27],
    [3, 216, 75, 1031, 75, 17, 17],
  ],
  [
    [0, 334, 505, 916, 492, 45, 43],
    [0.5, 333, 398, 916, 392, 37, 37],
    [1, 327, 289, 920, 272, 42, 41],
    [1.7, 324, 188, 923, 187, 36, 36],
    [2, 324, 146, 924, 146, 36, 35],
    [2.7, 324, 58, 924, 56, 34, 34],
    [2.9, 325, 31, 924, 31, 26, 26],
    [3, 325, 19, 924, 19, 15, 15],
  ],
  [
    [0, 428, 520, 818, 513, 41, 41],
    [0.45, 425, 432, 822, 419, 35, 36],
    [1, 431, 322, 820, 292, 39, 40],
    [1.55, 434, 254, 816, 235, 34, 35],
    [2, 436, 193, 813, 184, 33, 34],
    [2.65, 437, 111, 812, 105, 33, 32],
    [2.9, 437, 80, 812, 79, 26, 26],
    [3, 437, 67, 812, 67, 14, 13],
  ],
  [
    [0, 523, 565, 727, 559, 36, 34],
    [0.54, 524, 480, 725, 474, 34, 34],
    [1, 534, 402, 715, 391, 35, 35],
    [1.5, 542, 360, 705, 350, 32, 32],
    [2, 548, 318, 700, 312, 31, 31],
    [2.6, 553, 249, 694, 242, 29, 29],
    [2.88, 556, 216, 695, 213, 21, 23],
    [3, 556, 202, 695, 201, 11, 11],
  ],
];
const thumbProfiles = [
  [0, 311, 560, 1070, 794, 42, 37],
  [0.52, 331, 431, 1119, 724, 38, 39],
  [1, 329, 307, 1134, 634, 41, 35],
  [1.5, 325, 231, 1150, 585, 37, 37],
  [2, 324, 147, 1159, 532, 36, 38],
  [2.42, 324, 94, 1174, 475, 36, 38],
  [2.73, 325, 56, 1193, 429, 34, 31],
  [2.91, 325, 32, 1201, 410, 25, 23],
  [3, 325, 19, 1204, 402, 15, 14],
];
export function projectSkin({ N, xyz, idx, uv, pm, thenarUV, thenarMix, layout, A }) {
  const lateral = new Float32Array(N * 4),
    rest = new Float32Array(N * 3);
  const projected = new T.BufferGeometry();
  projected.setAttribute('position', new T.BufferAttribute(xyz, 3));
  projected.setIndex(new T.BufferAttribute(idx, 1));
  projected.computeVertexNormals();
  const normals = projected.attributes.normal.array;
  const c = Math.cos(A),
    s = Math.sin(A);
  const thumb = layout[0];
  const coord = (v, base, mid, tip, pad) =>
    v < base ? clamp(v / base) : v < base + mid ? 1 + (v - base) / mid : 2 + clamp((v - base - mid) / (tip + pad));
  for (let i = 0; i < N; i++) {
    const j = 3 * i,
      u = xyz[j],
      a = xyz[j + 1],
      h = xyz[j + 2];
    const z = normals[j + 2];
    const th = (u - 38) * c - (a - 20) * s,
      ax = (u - 38) * s + (a - 20) * c;
    const thumbRise = coord(ax, thumb[2], thumb[3], thumb[4], 9);
    const tWeight = ease(u, 32, 68) * ease(ax, -8, 27);
    const d = clamp(round(1 + (33 - u) / 22), 1, 4);
    let [cx, start, l0, l1, l2, radius] = layout[d];
    const v = a - start,
      rx = u - cx;
    const q = ease(v, -6, 19) * mix(1 - ease(abs(rx), 7.1, 11.25), 1, ease(a, 87, 104));
    const digit = coord(v, l0, l1, l2, radius * 0.736);
    let [x0, y0, x1, y1, rd, rp] = rect(finger[d], digit);
    const width = mix(32.5, 45.2, ease(a, -4, 55));
    let y = clamp(936 - a * 5.04, 482, 1196);
    let [lowD, hiD, lowP, hiP] = rect(bounds, y);
    const t = clamp(u / width, -1.065, 1.065);
    // Rolling the edge to an independent band avoids both an abrupt UV clamp
    // and projection into the background beyond the source silhouette.
    const b = Math.sign(t) * (abs(t) < 0.77 ? abs(t) : 0.77 + 0.226 * Math.tanh((abs(t) - 0.77) / 0.226));
    const rootX = mix(lowD, hiD, 0.5 - 0.5 * b),
      rootP = mix(lowP, hiP, 0.5 + 0.5 * b);
    const scale = radius * (1.02 - 0.202 * clamp(v / (l0 + l1 + l2)));
    const radial = clamp(rx / scale, -1, 1);
    let nailY = 4.7 * ease(digit, 2.78, 3) * abs(radial);
    uv.set([mix(rootX, x0 - radial * rd, q) / 1254, 1 - mix(y, y0 + nailY, q) / 1254], i * 2);
    const knuckle = ease(v, -10, 24);
    let dc = clamp((h + mix(1.8, 0.1, knuckle)) / mix(12, radius, knuckle), -1, 1);
    const handBlend = 1 - ease(mix(dc, z, 0.34), -0.75, 0.71);
    let nail = ease(z, 0.35, 0.89) * ease(digit, 2.34, 2.53) * (1 - ease(abs(radial), 0.63, 0.84));
    pm.set([mix(rootP, x1 + radial * rp, q) / 1254, 1 - mix(y, y1 + nailY, q) / 1254, handBlend, nail], 4 * i);
    // The thumb has its own axis and pad. Keep the lunula centered on
    // the back of the distal segment; the print wraps onto both sides.
    const [tx0, ty0, tx1, ty1, wd, wp] = rect(thumbProfiles, thumbRise);
    const tr = rect(
      [
        [0, 14.5],
        [1, 13.55],
        [1.48, 11.25],
        [2, 11.66],
        [2.59, 10.72],
        [3, 10.02],
      ],
      thumbRise
    )[0];
    const ro = clamp(th / tr, -1, 1);
    const thumbLift = 5.1 * ease(thumbRise, 2.78, 3) * abs(ro);
    thenarUV.set(
      [
        (tx0 - ro * wd) / 1254,
        1 - (ty0 + thumbLift) / 1254,
        (tx1 + ro * wp) / 1254,
        1 - (ty1 + thumbLift + ro * wp * 0.29) / 1254,
      ],
      4 * i
    );
    const shift = mix(3.5, 13, ease(u, 36, 67));
    const thDepth = clamp((h + shift) / tr, -1, 1);
    const flip = 1 - ease(mix(thDepth, z, 0.33), -0.71, 0.73);
    thenarMix.set([tWeight, flip], 2 * i);
    let nailThumb = ease(z, 0.34, 0.84) * ease(thumbRise, 2.35, 2.53) * (1 - ease(abs(ro), 0.66, 0.87));
    pm[i * 4 + 3] = mix(nail, nailThumb, tWeight);
    const nSide = abs(normals[j] + 0.01 * normals[j + 1]),
      lThumb = abs(c * normals[j] - s * normals[j + 1]);
    const edge = ease(mix(nSide, lThumb, tWeight), 0.32, 0.91);
    const end = mix(ease(digit, 2.71, 3) * q, ease(thumbRise, 2.72, 3), tWeight);
    const transition = 1 - abs(2 * mix(handBlend, flip, tWeight) - 1);
    const lateralAmount = max(edge * 0.9, max(transition * 0.78, end * 0.37));
    const roll = mix(h, h + 13, tWeight),
      long = mix(a, ax + 23, tWeight);
    // Third projection runs across the palm edge rather than sliding
    // along a single column of the front-facing texture.
    lateral.set(
      [
        roll * 0.042 + u * 0.0047 + long * 0.0031,
        long * 0.0344 + u * 0.0031,
        clamp(lateralAmount),
        mix(1 - handBlend, 1 - flip, tWeight),
      ],
      i * 4
    );
    rest.set([u, a, h], j);
  }
  return { lateral, rest };
}

let microMap, atlasMap;
const channels = image => {
  if (atlasMap || !image?.width) return;
  const w = image.width,
    h = image.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  // The asset reader decodes ImageBitmaps flipped for WebGL. The reference
  // and its chart landmarks have a top-left origin, as do regular <img>s.
  if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) c.setTransform(1, 0, 0, -1, 0, h);
  c.drawImage(image, 0, 0, w, h);
  const { out, tile, n } = palmData(c.getImageData(0, 0, w, h).data, w, h);
  function field(bytes, w, h, col) {
    const tex = new T.DataTexture(bytes, w, h, T.RGBAFormat);
    tex.magFilter = T.LinearFilter;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.wrapS = tex.wrapT = col ? T.ClampToEdgeWrapping : T.RepeatWrapping;
    if (col) tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = col ? 4 : 2;
    tex.flipY = !!col;
    tex.needsUpdate = true;
    return tex;
  }
  atlasMap = field(out, w, h, true);
  microMap = field(tile, n, n, false);
};
export function skinSurface(skinMap) {
  channels(skinMap.image);
  const m = new T.MeshStandardMaterial({
    color: 0xfff5f1,
    map: atlasMap || skinMap,
    roughness: 0.602,
    vertexColors: true,
    side: T.FrontSide,
  });
  m.customProgramCacheKey = () => 'gs-hand-atlas-wrap-7';
  m.onBeforeCompile = sh => {
    sh.uniforms.handRelief = { value: microMap };
    sh.vertexShader =
      'attribute vec4 palmUV;attribute vec4 thenarUV;attribute vec2 thenarMix;attribute vec4 handSide;attribute vec3 handRest;varying vec4 thuv;varying vec2 thmix;varying vec4 uv2hand;varying vec4 flank;varying vec3 skinR;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nuv2hand=palmUV;thuv=thenarUV;thmix=thenarMix;flank=handSide;skinR=handRest;'
      );
    sh.fragmentShader =
      'uniform sampler2D handRelief;varying vec4 uv2hand; varying vec4 thuv; varying vec2 thmix;varying vec4 flank;varying vec3 skinR;\n' +
      sh.fragmentShader
        .replace(
          '#include <map_fragment>',
          [
            'vec4 frontPalm=texture2D(map,uv2hand.xy),backHand=texture2D(map,vMapUv);',
            'vec4 fingerA=texture2D(map,thuv.xy),fingerB=texture2D(map,thuv.zw);',
            'vec4 planar=mix(mix(backHand,frontPalm,uv2hand.z),mix(fingerA,fingerB,thmix.y),thmix.x);',
            'float reach=1.0-planar.a;',
            'float sideBand=max(reach,flank.z);',
            'float palmFacing=1.-flank.w;',
            'vec2 facet=flank.xy;',
            'vec3 s1=texture2D(handRelief,facet).rgb-.5;',
            'vec3 s2=texture2D(handRelief,mat2(.803,.595,-.595,.803)*facet*1.57+vec2(.232,.13)).rgb-.5;',
            'vec2 coords=vec2(skinR.x+.41*skinR.z,skinR.y-.22*skinR.z);',
            'vec3 fine=texture2D(handRelief,coords*.0608+vec2(.33,.27)).rgb-.5;',
            'float folds=.96*mix(s1.g,s1.r,palmFacing)+.55*s2.b+.23*s2.g;',
            'vec3 edgeSkin=mix(vec3(.477,.247,.159),vec3(.61,.319,.231),palmFacing)*(1.+.77*folds);',
            'float edgeStrength=1.-(1.-reach)*(1.-.62*flank.z);',
            'vec3 skin=mix(planar.rgb,edgeSkin,edgeStrength);',
            'vec3 unbiased=mix(vec3(.525,.287,.190),vec3(.63,.336,.248),palmFacing);',
            'float nail=uv2hand.w;',
            'skin=mix(skin,unbiased,(.091-.04*palmFacing)*(1.-nail));',
            'skin*=1.+(.22*fine.g+.11*fine.b)*(1.-nail);',
            'float relief=dot(skin,vec3(.32,.57,.11))+.054*folds*sideBand+.05*fine.r;',
            'diffuseColor.rgb*=skin;',
          ].join('\n')
        )
        .replace(
          '#include <normal_fragment_maps>',
          [
            '#include <normal_fragment_maps>',
            'vec3 tx=dFdx(-vViewPosition),ty=dFdy(-vViewPosition);',
            'vec3 u0=cross(ty,normal),v0=cross(normal,tx);',
            'float detSkin=dot(tx,u0);',
            'vec3 ds=(dFdx(relief)*u0+dFdy(relief)*v0)*(sign(detSkin)/max(abs(detSkin),1.e-12));',
            'normal=normalize(normal-clamp(ds*.00021,vec3(-.145),vec3(.145))*(1.-.78*nail));',
          ].join('\n')
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor+=.062*fine.b-.275*nail;'
        );
  };
  return m;
}
