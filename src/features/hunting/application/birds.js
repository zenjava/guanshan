// Adult male silver pheasant, Lophura nycthemera.
// The Taishan (Meishan Township) record supports the species. Sex, perch,
// plumage and daily behaviour in this forest margin are an interpretation.
import * as T from 'three';
import { flockGame } from './flock.js';
import { meadowRoute, glade } from '../domain/bird-flight.js';
import { createPerches } from '../rendering/bird-perches.js';
const { sin, cos, abs, min, max, sqrt, PI } = Math,
  tau = 2 * PI;
const { lerp, smoothstep, clamp } = T.MathUtils;
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const up = v(0, 1, 0),
  fwd = v(1, 0, 0),
  sides = [-1, 1];
const C = (h, lum = 1) => new T.Color(h).multiplyScalar(lum);
const navy = 0x172031,
  night = 0x101323,
  ash = 0xd8dbd6,
  ivory = 0xf4f2ed;
const legs = 0xb9473d,
  horn = 0xe5bd8c;
const style = { matte: 0, dark: 1, barred: 2, plain: 3, skin: 4, iris: 5, scale: 6, eye: 7 };
const part = () => ({ xyz: [], uv: [], traits: [], color: [], ix: [] });
function vertex(batch, p, tone, u = 0, t = 0, pattern = 0, repeats = 1, seed = 0) {
  batch.xyz.push(p.x, p.y, p.z);
  batch.uv.push(u, t);
  batch.traits.push(pattern, repeats, seed);
  batch.color.push(tone.r, tone.g, tone.b);
}
function strip(batch, n, i, j) {
  if (i && j) {
    const k = batch.xyz.length / 3 - 1;
    batch.ix.push(k - 1 - n, k - n, k, k - 1 - n, k, k - 1);
  }
}
// Build connected rings. Profiles can run along the beak, the nape or the leg.
function curved(rows, N = 3) {
  // Cardinal interpolation of the cross-section centreline and radii.
  const sections = [];
  for (let i = 0; i < rows.length - 1; i++)
    for (let k = 0; k < N; k++) {
      const t = k / N;
      const sample = rows[i].map((b, j) => {
        const a = rows[max(0, i - 1)][j],
          c = rows[i + 1][j],
          d = rows[min(rows.length - 1, i + 2)][j];
        return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * b - a - 3 * c + d)));
      });
      sections.push(sample);
    }
  sections.push(rows.at(-1));
  return sections;
}
function loft(g, sections, n, axis, tint, pattern = 0, repeat = 1, seed = 0) {
  for (let i = 0; i < sections.length; i++) {
    const [p, w, r] = sections[i],
      t = i / (sections.length - 1);
    const tangent = sections[min(i + 1, sections.length - 1)][0]
      .clone()
      .sub(sections[max(i - 1, 0)][0])
      .normalize();
    if (axis === up && pattern >= 8) tangent.set(1, 0, 0);
    const first = axis.clone().addScaledVector(tangent, -axis.dot(tangent)).normalize();
    const second = tangent.clone().cross(first);
    for (let j = 0; j <= n; j++) {
      const a = (j / n) * tau;
      const q = p
        .clone()
        .addScaledVector(first, w * cos(a))
        .addScaledVector(second, r * sin(a));
      const color = typeof tint === 'function' ? tint(t, a, i) : tint;
      vertex(g, q, color, j / n, t, pattern, repeat, seed);
      strip(g, n + 1, i, j);
    }
  }
}
function ellipsoid(g, center, radii, tint, pattern = 0, n = 12, k = 8, seed = 0) {
  const [x, y, z] = center,
    [a, b, c] = radii;
  const rows = [];
  for (let i = 0; i <= k; i++) {
    const angle = PI * (i / k - 0.5),
      d = max(0.0008, cos(angle));
    rows.push([v(x + a * sin(angle), y, z), b * d, c * d]);
  }
  loft(g, rows, n, up, tint, pattern, n, seed);
}
function tube(g, chain, color, n = 8, pattern = 0, repeat = 1) {
  const points = chain.map(([x, y, z, r, h]) => [v(x, y, z), r, h ?? r]);
  const axis = points.at(-1)[0].clone().sub(points[0][0]).normalize();
  loft(g, points, n, abs(axis.z) < 0.8 ? v(0, 0, 1) : up, color, pattern, repeat);
}
// Each blade has an off-centre shaft, shallow tented section, cambered vane,
// scalloped asymmetric tip and its own long axis in 3D.
function feather(g, a, b, c, span, width, tone, kind, repeats, seed, N = 6, tip = 0.63) {
  const size = a.distanceTo(c);
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const mid = a.clone().lerp(b, t).lerp(b.clone().lerp(c, t), t);
    const dir = b.clone().sub(a).lerp(c.clone().sub(b), t).normalize();
    const across = span.clone().addScaledVector(dir, -dir.dot(span)).normalize();
    const normal = across.clone().cross(dir);
    if (normal.y < -0.0001) normal.negate();
    const width0 =
      width * (0.41 + 0.61 * smoothstep(t, 0, 0.33)) * (0.023 + 0.977 * (1 - t ** (1 / tip)) ** 0.47);
    for (let j = 0; j <= 4; j++) {
      const u = j * 0.5 - 1;
      const w = width0 * (1 + 0.117 * u * sin(14 * seed) + 0.053 * sin(16 * t + seed * 23) * u * u);
      const p = mid
        .clone()
        .addScaledVector(across, u * w)
        .addScaledVector(normal, -w * (0.173 * abs(u) + 0.092 * u * u))
        .addScaledVector(dir, -0.028 * size * u * u * sin(t * PI));
      const luminosity = (0.72 + 0.29 * smoothstep(t, 0.08, 0.74)) * (1.02 - 0.086 * u * u);
      vertex(g, p, tone.clone().multiplyScalar(luminosity), u, t, kind, repeats, seed);
      strip(g, 5, i, j);
    }
  }
}
function geometry(data) {
  const g = new T.BufferGeometry();
  for (const [name, arr, count] of [
    ['position', data.xyz, 3],
    ['color', data.color, 3],
    ['traits', data.traits, 3],
    ['uv', data.uv, 2],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(arr, count));
  g.setIndex(data.ix);
  g.computeVertexNormals();
  return g;
}
function attach(parent, data, material, name, morph = null, wrist = 0) {
  const g = geometry(data);
  if (morph) {
    const target = geometry(morph);
    g.morphAttributes.position = [target.attributes.position];
    g.morphAttributes.normal = [target.attributes.normal];
    // The outer hand feathers lag the elbow on upstroke. A second shape flexes
    // smoothly away from the wrist while the humeral section keeps its volume.
    if (wrist) {
      const flex = target.clone(),
        p = flex.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        const a = smoothstep(abs(z) / wrist, 0.31, 1);
        p.setXYZ(i, x - 0.084 * wrist * a, y - 0.24 * wrist * a + 0.099 * x * a, z * (1 - 0.068 * a));
      }
      flex.computeVertexNormals();
      g.morphAttributes.position.push(p);
      g.morphAttributes.normal.push(flex.attributes.normal);
    }
  }
  g.computeBoundingSphere();
  const mesh = new T.Mesh(g, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}
function group(parent, name) {
  const o = new T.Group();
  o.name = name;
  parent.add(o);
  return o;
}

// Local UV coordinates follow each vane through the wing morph and during
// wing beats. Distance filtering preserves the average of the barring.
function plumage(wet) {
  const m = new T.MeshStandardMaterial({
    roughness: 0.69,
    color: 0xffffff,
    side: T.DoubleSide,
    vertexColors: true,
  });
  m.name = '白鹇与家燕 · 羽轴与羽枝';
  m.customProgramCacheKey = () => 'guanshan-birds-r5';
  m.onBeforeCompile = (shader) => {
    shader.uniforms.birdWet = wet;
    shader.vertexShader =
      'attribute vec3 traits; varying vec3 birdMat; varying vec2 birdUV;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nbirdMat=traits;birdUV=uv;',
      );
    const helper = `
   uniform float birdWet;
   varying vec2 birdUV; varying vec3 birdMat;
   float birdNoise(vec2 p){
      vec3 v=fract(p.xyx*vec3(.1063,.1059,.13941));
      v+=dot(v,v.zxy+17.291);
      return fract((v.x+v.y)*v.z);
   }
   float featherGrain(vec2 p) {
      vec2 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      float a=mix(birdNoise(i),birdNoise(i+vec2(1,0)),f.x);
      float b=mix(birdNoise(i+vec2(0,1)),birdNoise(i+vec2(1)),f.x);
      return mix(a,b,f.y);
   }
   float hairline(float q,float halfWidth) {
     float aa=max(.0001,.57*fwidth(q));
     float edge=abs(fract(q)-.5);
     return mix(1.-smoothstep(halfWidth-aa,halfWidth+aa,edge),2.*halfWidth,smoothstep(.21,.58,aa));
   }
   `;
    const markings = `
    float birdu=birdUV.x,birdt=birdUV.y,birdStyle=birdMat.x,repeatV=birdMat.y;
    float seedV=birdMat.z;
    float refRough=.674;
    if(birdStyle>7.5){
      float sideDist=abs(fract(birdu+.5)-.5);
      float angular=cos(6.283185*birdu);
      float flow=birdt*.28+.019*sin(21.*birdu+7.34*birdt);
      vec2 param=vec2(370.*(birdu+flow*.033),83.*birdt);
      param.x+=.71*sin(33.*birdt+43.*birdu);
      float area=length(fwidth(param));
      float grain=mix(featherGrain(param*vec2(1.86,.72)),.5,smoothstep(.43,1.31,area));
      float tuft=featherGrain(param*vec2(.293,.167));
      float strand=param.x+1.61*sin(23.*birdu+13.*birdt)+tuft*.32;
      float cuticle=hairline(strand,.19);
      float fuzzy=.018*(grain-.5)+.011*(tuft-.5)+.006*(cuticle-.38);
      float wash=.721+.325*grain+.085*tuft+.178*cuticle;
      vec3 lapis=mix(vec3(.0034,.0061,.011),vec3(.012,.037,.081),.35+.49*angular+.15*tuft);
      vec3 chestnut=vec3(.251,.041,.013)*(.77+.335*tuft);
      if(birdStyle>9.5){
        float localLum=.912+.145*grain+.072*tuft+.074*cuticle;
        diffuseColor.rgb*=localLum;
        refRough=.51+.097*tuft;
      }else if(birdStyle>8.5){
        float forehead=birdt-.681-4.71*sideDist*sideDist-.019*cos(23.*birdt);
        float front=smoothstep(.27,.499,birdt);
        float chin=(sideDist-.302-.088*pow(max(0.,.81-birdt),1.7))*front;
        float mask=max(smoothstep(-.017,.019,forehead+fuzzy),smoothstep(-.013,.01,chin+fuzzy)*front);
        diffuseColor.rgb=mix(lapis,chestnut,mask)*wash;
        refRough=.573+.137*mask;
      }else{
        float ventral=smoothstep(.214,.254,sideDist+fuzzy);
        float chest=1.-smoothstep(.648,.706,birdt-abs(.5-sideDist)*.09+fuzzy);
        vec3 belly=mix(vec3(.492,.441,.362),vec3(.893,.832,.721),clamp(2.74*(sideDist-.14)+tuft*.216,0.,1.));
        vec3 band=mix(vec3(.012,.019,.031),chestnut,smoothstep(.828,.935,birdt+.02*tuft));
        diffuseColor.rgb=mix(lapis,mix(band,belly,chest),ventral)*wash;
        refRough=.43+.207*ventral;
      }
    }else if(birdStyle>.5&&birdStyle<3.5){
      float halfU=abs(birdu);
      
      float wave=birdt*repeatV+halfU*(.48-.27*birdt)+.041*sin(9.4*birdt+2.14*birdu+seedV*12.7);
      float filament=birdt*(54.+39.*seedV)-halfU*(3.7+1.24*seedV)+.54*birdu*birdu+.18*sin(31.*birdt+seedV*8.);
      float glossLine=hairline(filament,.124);
      float rib=1.-smoothstep(.014,.029+fwidth(birdu)*.5,halfU);
      float pattern=hairline(wave+.93*seedV,.029+.009*sin(6.*birdt));
      float split=hairline(filament*.237,.021)*smoothstep(.79,1.,halfU);
      vec3 plum=diffuseColor.rgb*(1.+.15*glossLine-.24*split);
      if(birdStyle>1.5&&birdStyle<2.5){
        float stripe=pattern*(.74+.23*smoothstep(.06,.25,halfU));
        plum=mix(plum,plum*.035+vec3(.007,.01,.013),stripe);
      }
      if(birdStyle<1.5){
        plum*=vec3(.83,.92,1.19);
        plum+=vec3(.0012,.0019,.0038)*glossLine;
        refRough=.42;
      } else refRough=.585;
      diffuseColor.rgb=mix(plum,plum*1.064+vec3(.013,.009,.002),rib*.69);
    }else if(birdStyle>3.5&&birdStyle<4.5){
      vec2 cell=birdUV*vec2(140.,18.);
      float area=length(fwidth(cell));
      float soft=smoothstep(.15,1.43,area);
      vec2 offset=fract(cell)-.5;
      float dotty=1.-smoothstep(.09,.49,length(offset));
      float wrinkle=birdNoise(floor(cell));
      diffuseColor.rgb*=mix(.67+.36*dotty+.31*wrinkle,1.,soft);
      refRough=.619;
    }else if(birdStyle>4.5&&birdStyle<5.5)refRough=.174;
    else if(birdStyle>5.5&&birdStyle<6.5){
      float band=birdt*repeatV+.13*cos(birdu*12.57);
      diffuseColor.rgb*=1.037-.247*hairline(band,.072);
      refRough=.52;
    }else if(birdStyle>6.5)refRough=.126;
    diffuseColor.rgb*=1.-birdWet*.126;
    `;
    shader.fragmentShader =
      helper +
      shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + markings)
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor=max(.11,refRough-birdWet*.13);',
        )
        .replace(
          '#include <aomap_fragment>',
          `#include <aomap_fragment>
      float velour=1.-abs(dot(normal,normalize(vViewPosition)));
      if(birdStyle>.5&&birdStyle<1.5)reflectedLight.indirectDiffuse+=vec3(.012,.024,.048)*velour*velour;
      if(birdStyle>6.5&&birdStyle<7.5)reflectedLight.indirectDiffuse+=vec3(.71,.739,.79);
    `,
        );
  };
  return m;
}

function skull(material, neck) {
  const g = part();
  ellipsoid(g, [0.004, 0.003, 0], [0.044, 0.039, 0.033], C(night), 10, 32, 22);
  // Black occipital tufts extend behind the nape and bend towards the mantle.
  for (let i = 0; i < 24; i++) {
    const r = ((i % 8) / 7) * 2 - 1,
      f = Math.floor(i / 8) / 2;
    const l = 0.122 + 0.012 * cos(i * 1.683) + 0.014 * f;
    feather(
      g,
      v(0.015, 0.035 - 0.01 * f - 0.01 * r * r, 0.019 * r),
      v(-0.048, 0.059 - 0.021 * f - 0.014 * r * r, 0.029 * r),
      v(-l, -0.015 - 0.044 * f + 0.009 * sin(5.71 * i), 0.019 * r + 0.003 * sin(13.2 * i)),
      v(0, 0, 1),
      0.0121,
      C(i % 2 ? night : navy, 0.91 + 0.14 * f),
      style.dark,
      3,
      (i * 0.419) % 1,
      9,
    );
  }
  // Bill with two separate mandibles and a slightly downturned tip.
  const maxilla = [
    [0.026, -0.001, 0.013, 0.019],
    [0.039, 0.001, 0.013, 0.015],
    [0.054, 0.001, 0.011, 0.011],
    [0.068, -0.002, 0.008, 0.007],
    [0.075, -0.008, 0.005, 0.0039],
    [0.076, -0.014, 0.00075, 0.00067],
  ].map(([x, y, w, r]) => [v(x, y, 0), w, r]);
  loft(g, maxilla, 16, up, (t, a) => C(horn, 0.72 + 0.27 * t + 0.16 * cos(a)));
  loft(
    g,
    [
      [0.028, -0.013, 0.007, 0.015],
      [0.047, -0.014, 0.0052, 0.012],
      [0.064, -0.0125, 0.0034, 0.006],
      [0.073, -0.011, 0.0012, 0.0013],
    ].map(([x, y, w, r]) => [v(x, y, 0), w, r]),
    12,
    up,
    C(0xbca887),
  );
  for (const s of sides) {
    // Annular wattles have an irregular perimeter and a raised inner orbital rim.
    for (let i = 0; i <= 9; i++) {
      const q = i / 9;
      for (let j = 0; j <= 54; j++) {
        const u = j / 54,
          a = u * tau,
          cs = cos(a),
          sn = sin(a);
        const lobe =
          0.0026 * sin(a * 5.0) + 0.0028 * sin(8 * a + 0.42) + 0.0011 * cos(14 * a) + 0.00056 * cos(23 * a);
        const rx = 0.0365 - 0.008 * cs + 0.0021 * sn + lobe;
        const ry = 0.0287 + 0.002 * cs - 0.0047 * sn + lobe;
        const x = 0.009 + lerp(0.0097, rx, q) * cs - 0.002 * sn * q;
        const y = 0.003 + lerp(0.0089, ry, q) * sn + 0.0051 * cs * q;
        const z =
          0.0353 +
          0.00086 * cos(9.2 * q) +
          0.0006 * sin(21.71 * a + 5.8 * q) -
          q * q * (0.0075 + 0.005 * max(0, cs) - 0.002 * sn);
        vertex(
          g,
          v(x, y, s * z),
          C(0xc12214, (0.88 + 0.135 * sn + q * 0.126) * (1 + 0.1 * cos(a * 5 + q))),
          u,
          q,
          style.skin,
        );
        strip(g, 55, i, j);
      }
    }
    ellipsoid(g, [0.0093, 0.003, s * 0.0334], [0.0105, 0.00965, 0.0049], C(0x742623), style.matte, 16, 10);
    ellipsoid(g, [0.0093, 0.003, s * 0.0358], [0.0085, 0.0085, 0.0042], C(0x2e1e14), style.iris, 18, 11);
    ellipsoid(g, [0.0093, 0.003, s * 0.0369], [0.00745, 0.00745, 0.0039], C(0xd89044), style.iris, 18, 12);
    ellipsoid(g, [0.0097, 0.0035, s * 0.0384], [0.00485, 0.005, 0.00323], C(0x100d0a), style.iris, 18, 11);
    ellipsoid(g, [0.0116, 0.0059, s * 0.0411], [0.00113, 0.00091, 0.00037], C(0xeeffff), style.eye, 10, 6);
    ellipsoid(g, [0.0458, 0.0037, s * 0.0135], [0.0038, 0.0014, 0.00068], C(0x73523c), style.matte, 13, 6);
    tube(
      g,
      [
        [0.031, -0.009, s * 0.0152, 0.00079],
        [0.049, -0.0099, s * 0.0118, 0.00073],
        [0.065, -0.0097, s * 0.0074, 0.00054],
        [0.073, -0.0116, s * 0.0047, 0.00043],
      ],
      C(0x422c27),
      6,
    );
  }
  const face = attach(neck, g, material, '红色面颊 · 冠羽与角质喙');
  face.position.set(0.101, 0.128, 0);
  const lids = part();
  for (const s of sides) ellipsoid(lids, [0, 0, s * 0.0384], [0.0101, 0.0108, 0.0038], C(0xc77b65), 0, 14, 8);
  const blink = attach(face, lids, material, '瞬膜');
  blink.position.set(0.0093, 0.0037, 0);
  return { face, blink };
}

function trunk(material, body) {
  const g = part(),
    neckData = part();
  const sections = [
    [-0.238, 0.244, 0.007, 0.007],
    [-0.216, 0.23, 0.028, 0.034],
    [-0.169, 0.222, 0.052, 0.064],
    [-0.108, 0.216, 0.072, 0.08],
    [-0.045, 0.21, 0.088, 0.092],
    [0.016, 0.21, 0.096, 0.093],
    [0.07, 0.216, 0.095, 0.087],
    [0.115, 0.229, 0.081, 0.073],
    [0.147, 0.24, 0.057, 0.051],
    [0.169, 0.252, 0.02, 0.02],
    [0.159, 0.252, 0.002, 0.002],
  ];
  loft(
    g,
    curved(sections, 2).map(([x, y, h, w]) => [v(x, y, 0), h, w]),
    28,
    up,
    (t, a) => C(cos(a) > 0.27 ? 0xeaecea : navy, 0.81 + 0.13 * cos(a)),
    10,
  );
  // Loose undertail and flank feathers.
  for (const s of sides) {
    for (let j = 0; j < 12; j++) {
      const d = j / 11;
      const base = v(0.044 - 0.161 * d, 0.166 + 0.018 * d, s * (0.072 - 0.021 * d));
      const tip = base.clone().add(v(-0.083 - 0.026 * d, -0.033 + 0.035 * d, -s * 0.016));
      feather(
        g,
        base,
        base
          .clone()
          .lerp(tip, 0.56)
          .add(v(0, -0.008, s * 0.014)),
        tip,
        v(0, 1, 0),
        0.0195,
        C(j % 2 ? navy : night),
        style.dark,
        8,
        (j * 0.377) % 1,
      );
    }
  }
  // An opaque mantle underlies overlapping rows of narrow barred feathers.
  for (let i = 0; i < 6; i++)
    for (let j = -4; j <= 4; j++) {
      const k = j / 4 + 0.063 * sin(i * 23 + j * 9.7);
      const x = 0.134 - 0.058 * i - 0.009 * k * k;
      const y = 0.304 - 0.004 * i - 0.0012 * i * i - 0.028 * k * k;
      const z = k * (0.048 + 0.02 * sin(i * 0.62));
      feather(
        g,
        v(x, y - 0.009, z * 0.85),
        v(x - 0.043, y + 0.027, z),
        v(x - 0.106 + 0.012 * k * k, y - 0.007 * k * k - 0.005 * i, z * 1.04),
        v(0, -0.24 * k, 1),
        0.0178,
        C(ivory, 0.97 + 0.043 * sin(5 * i + j)),
        style.barred,
        5,
        (i * 0.213 + j * 0.197 + 4) % 1,
        8,
        0.91,
      );
    }
  ellipsoid(g, [0.108, 0.244, 0], [0.051, 0.058, 0.051], C(night), 10, 26, 17);
  const core = attach(body, g, material, '胸腹 · 披肩羽');
  core.position.y = -0.209;
  const neck = group(body, '颈椎');
  neck.position.set(0.101, 0.048, 0);
  const rings = [
    [0, 0, 0.061, 0.058],
    [0.026, 0.017, 0.061, 0.056],
    [0.045, 0.035, 0.049, 0.049],
    [0.061, 0.063, 0.041, 0.041],
    [0.073, 0.095, 0.035, 0.035],
    [0.088, 0.123, 0.029, 0.029],
    [0.104, 0.136, 0.017, 0.019],
  ];
  loft(
    neckData,
    rings.map(([x, y, w, d]) => [v(x, y, 0), w, d]),
    26,
    v(-1, 0, 0),
    (t, a) => C(cos(a) > 0.048 + max(0, t - 0.8) * 3 ? ivory : night, 0.81 + 0.15 * t),
  );
  for (let j = -6; j <= 6; j++) {
    const q = j / 6,
      a = q * 1.591;
    feather(
      neckData,
      v(0.073 - 0.026 * cos(a), 0.111, 0.03 * sin(a)),
      v(0.024 - 0.044 * cos(a), 0.075, 0.049 * sin(a)),
      v(-0.023 - 0.031 * cos(a), 0.038, 0.055 * sin(a)),
      v(0, -sin(a) * 0.6, cos(a)),
      0.014,
      C(ivory),
      style.plain,
      2,
      (j + 6) / 12,
      7,
    );
  }
  attach(neck, neckData, material, '白色后颈');
  return { neck, ...skull(material, neck) };
}

function wingShape(s, open) {
  const g = part();
  // At rest the primaries close along the rump. When extended their rachises
  // radiate from the wrist. Folded and open states have identical topology.
  const featherRow = (row, n) => {
    for (let i = 0; i < n; i++) {
      const q = i / (n - 1),
        seed = (i * 0.646 + row * 0.527) % 1;
      const primary = row === 0,
        shoulder = row === 3;
      let a, b, c, span, width;
      if (open) {
        const r = q * (primary ? 1 : 0.96);
        const x = -0.041 + 0.112 * r;
        const z = 0.013 + 0.248 * r;
        const length = [0.23, 0.144, 0.086, 0.061][row];
        const fan = smoothstep(r, 0.411, 1.11);
        a = v(x, 0.021 + 0.004 * row, s * z);
        c = v(
          x - length * (1 - 0.87 * fan),
          -0.011 + 0.01 * row + 0.006 * sin(5 * q),
          s * (z + length * (0.098 + 0.916 * fan)),
        );
        span = v(0.118 + fan, 0.121, s * (1 - fan * 0.95));
        b = a
          .clone()
          .lerp(c, 0.535)
          .add(v(-0.016, 0.026, 0.012 * s));
        width = primary ? 0.0321 : 0.021;
      } else {
        const d = [-0.171, -0.093, -0.05, -0.015][row];
        const z = 0.013 + 0.022 * sin(0.5 + q * 2.85) + 0.002 * row;
        const base = v(0.013 - 0.092 * q, 0.008 + 0.005 * row - 0.022 * q, s * z);
        const offset = [0.054, 0.032, 0.014, 0.001][row];
        a = base.clone().add(v(-offset, -offset * 0.31, 0));
        c = v(
          d - 0.155 * q,
          -0.061 + 0.083 * q + 0.006 * row - 0.012 * sin(q * PI),
          s * (0.028 + 0.005 * row + 0.014 * sin(q * 2.77) - 0.027 * q * q),
        );
        b = a
          .clone()
          .lerp(c, 0.5)
          .add(v(-0.022, -0.011 + 0.003 * sin(i * 2.49), s * (0.021 + 0.001 * row)));
        span = v(0, 1, -s * (0.18 + 0.53 * q));
        width = primary ? 0.024 : shoulder ? 0.019 : 0.023;
      }
      feather(
        g,
        a,
        b,
        c,
        span,
        width,
        C(i % 3 ? ivory : ash, 0.886 + 0.103 * seed),
        style.barred,
        [9, 6, 5, 4][row],
        seed,
        primary ? 10 : 7,
        primary ? 0.52 : 0.86,
      );
    }
  };
  for (let r = 0; r < 4; r++) featherRow(r, [21, 18, 16, 13][r]);
  return g;
}
function makeWing(body, s, material) {
  const joint = group(body, s > 0 ? '右肩' : '左肩');
  joint.position.set(0.099, 0.041, s * 0.052);
  const mesh = attach(joint, wingShape(s, false), material, '飞羽与覆羽', wingShape(s, true), 0.445);
  return { joint, mesh, s };
}
function rectrices(open) {
  const g = part();
  // Seven pairs. Only the outer feathers bear bars. The longest central pair
  // crosses just behind the rump and bends downwards with gravity.
  const lengths = [0.633, 0.595, 0.553, 0.503, 0.444, 0.376, 0.31];
  for (let j = 6; j >= 0; j--)
    for (const s of sides) {
      const L = lengths[j],
        phase = (j * 0.1933 + (s > 0 ? 0.017 : 0.064)) % 1;
      const f = j / 6,
        b = open ? 0.283 : 0.022;
      const arc = (open ? 0.012 : 0.176) * Math.pow(L / 0.635, 2.4);
      const w = 0.032 - f * 0.0065;
      const a = v(0.04, -f * 0.023, s * (0.007 + 0.035 * f));
      const c = v(-L, -arc - 0.058 * f + 0.005 * sin(20 * phase), s * (0.003 + f * (0.028 + b)));
      const ctr = v(-L * 0.51, 0.048 - 0.081 * f, s * (0.016 + f * (0.041 + b * 0.36)));
      feather(
        g,
        a,
        ctr,
        c,
        v(-s * f * b, -s * f * 1.44, 1),
        w,
        C(j > 3 ? ash : ivory, 0.889 - 0.074 * f),
        j < 2 ? style.plain : style.barred,
        9 + 8 * L,
        phase,
        18,
        0.49,
      );
    }
  for (let j = -4; j <= 4; j++) {
    const f = j / 4;
    feather(
      g,
      v(0.097, 0.029, f * 0.057),
      v(0.025, 0.063, f * 0.074),
      v(-0.132, 0.025 - 0.042 * f * f, f * 0.074),
      v(0, -0.56 * f, 1),
      0.0181,
      C(ivory),
      style.barred,
      7,
      (j + 4) / 9,
      9,
    );
  }
  return g;
}
function makeLeg(root, s, material) {
  const calf = part(),
    shin = part(),
    toes = part();
  // Knee and hock flex opposite ways. Both legs end in three forward digits,
  // a short backward hallux, tapering horn and a tarsal spur.
  loft(
    calf,
    [
      [0, 0.025],
      [0.024, 0.034],
      [0.05, 0.028],
      [0.07, 0.017],
      [0.089, 0.01],
      [0.106, 0.007],
      [0.116, 0.007],
    ].map(([t, r]) => [v(0, -t, 0), r, r * 0.924]),
    13,
    fwd,
    (t) => C(t > 0.702 ? legs : night),
  );
  loft(
    shin,
    [
      [0, 0.0075],
      [0.02, 0.006],
      [0.054, 0.0052],
      [0.083, 0.0049],
      [0.101, 0.0057],
      [0.111, 0.0071],
    ].map(([t, r]) => [v(0, -t, 0), r, r]),
    10,
    fwd,
    C(legs),
    style.scale,
    21,
  );
  tube(
    shin,
    [
      [-0.004, -0.068, 0, 0.0043],
      [-0.016, -0.066, 0, 0.00281],
      [-0.024, -0.061, 0, 0.0006],
    ],
    C(0xb69976),
    7,
  );
  for (const j of [-1, 0, 1, 2]) {
    const x = j === 2 ? -0.031 : j === 0 ? 0.063 : 0.046,
      z = j === 2 ? -s * 0.012 : j * 0.033;
    const r = j === 2 ? 0.00276 : 0.00361;
    tube(
      toes,
      [
        [0, 0, 0, 0.0051],
        [x * 0.24, -0.005, z * 0.23, r * 1.12],
        [x * 0.42, -0.006, z * 0.54, r],
        [x * 0.68, -0.0058, z * 0.758, r * 0.93],
        [x * 0.875, -0.0057, z * 0.92, r * 0.82],
        [x, -0.0058, z, r * 0.6],
      ],
      C(0xc75743),
      8,
      style.scale,
      13,
    );
    tube(
      toes,
      [
        [x * 0.91, -0.0054, z * 0.97, r * 0.77],
        [x, -0.0055, z, r * 0.72],
        [x * 1.13, -0.0091, z * 1.055, 0.00054],
      ],
      C(0x60423c),
      6,
    );
  }
  return {
    s,
    upper: attach(root, calf, material, '胫段'),
    lower: attach(root, shin, material, '跗跖与距'),
    foot: attach(root, toes, material, '趾爪'),
  };
}
function poseLeg(leg, pelvis, plant, tuck) {
  const { s, upper, lower, foot } = leg;
  const hip = v(0.039, pelvis.y - 0.027, 0.038 * s);
  const ank = v(lerp(plant.x, -0.138, tuck), lerp(plant.y + 0.009, pelvis.y - 0.068, tuck), 0.039 * s);
  const delta = ank.clone().sub(hip);
  delta.z = 0;
  const d = max(0.01, delta.length());
  delta.normalize();
  const a = (0.116 ** 2 - 0.111 ** 2 + d * d) / (2 * d);
  const h = sqrt(max(0, 0.116 ** 2 - a * a));
  const hock = hip
    .clone()
    .addScaledVector(delta, a)
    .add(v(delta.y * h, -delta.x * h, 0));
  for (const [obj, from, to, L] of [
    [upper, hip, hock, 0.116],
    [lower, hock, ank, 0.111],
  ]) {
    obj.position.copy(from);
    obj.rotation.z = Math.atan2(to.x - from.x, from.y - to.y);
    obj.scale.y = from.distanceTo(to) / L;
  }
  foot.position.copy(ank);
  foot.rotation.z = lerp(-plant.y * 10, -2.68, tuck);
}

// Barn swallow, Hirundo rustica. Published Nan'an records are from the
// municipality. No individual is asserted to have been recorded at the house.
const lapis = 0x19304f,
  blue = 0x152b45,
  blackwing = 0x202532,
  rufous = 0x96391b;
function swallowBody(root, material) {
  const g = part();
  const rings = [
    [-0.045, -0.001, 0.002, 0.004],
    [-0.039, -0.001, 0.005, 0.0078],
    [-0.029, -0.002, 0.009, 0.011],
    [-0.016, -0.0024, 0.014, 0.0155],
    [-0.003, -0.001, 0.0181, 0.0164],
    [0.007, 0, 0.0192, 0.0165],
    [0.014, 0.0011, 0.0186, 0.0161],
    [0.019, 0.0024, 0.0164, 0.0155],
    [0.024, 0.0039, 0.0141, 0.0144],
    [0.029, 0.0059, 0.0102, 0.0121],
    [0.033, 0.008, 0.0039, 0.0041],
  ];
  loft(
    g,
    curved(rings, 3).map(([x, y, h, w]) => [v(x, y, 0), h, w]),
    38,
    up,
    C(0xffffff),
    8,
  );
  for (const s of sides)
    for (let i = 0; i < 12; i++) {
      const q = i / 11,
        z = s * (0.004 + 0.008 * q);
      const y = -0.017 + 0.0068 * q * q;
      const a = v(-0.004 - 0.0032 * q, y, z);
      feather(
        g,
        a,
        a.clone().add(v(-0.008, -0.0034, -s * 0.001)),
        a.clone().add(v(-0.019, 0.004, -s * 0.002)),
        v(0, 0.56 * s, 1),
        0.0018,
        C(0xe5e1ce, 0.76 + 0.11 * cos(i * 2)),
        style.plain,
        4,
        q,
        6,
      );
    }
  for (let i = 0; i < 7; i++) {
    const q = (i - 3) / 3;
    feather(
      g,
      v(0.02, 0.017 - 0.004 * q * q, 0.012 * q),
      v(-0.005, 0.019 - 0.004 * q * q, 0.011 * q),
      v(-0.031, 0.007, 0.009 * q),
      v(0, -q * 0.32, 1),
      0.0036,
      C(lapis),
      style.dark,
      6,
      (0.412 * i) % 1,
      8,
    );
  }
  return attach(root, g, material, '家燕 · 蓝黑背羽与浅色腹羽');
}
function swallowHead(body, mat) {
  const g = part();
  const levels = [
    [-0.019, 0, 0.002, 0.001],
    [-0.017, 0.001, 0.008, 0.0077],
    [-0.013, 0.002, 0.013, 0.012],
    [-0.008, 0.002, 0.0157, 0.0141],
    [-0.002, 0.002, 0.0162, 0.0147],
    [0.003, 0.002, 0.0155, 0.0143],
    [0.008, 0.002, 0.014, 0.0136],
    [0.012, 0.001, 0.0119, 0.0112],
    [0.015, 0.001, 0.0087, 0.0081],
    [0.017, 0, 0.004, 0.0031],
  ];
  loft(
    g,
    curved(levels, 4).map(([x, y, h, w]) => [v(x, y, 0), h, w]),
    52,
    up,
    C(0xffffff),
    9,
  );
  // Short, broad, black bill, darker band from gape to eye. The crop and
  // chin extend under the head, leaving the navy breastband visible.
  const rows = [
    [0.009, -0.00118, 0.0018, 0.0112],
    [0.014, -0.001, 0.0027, 0.0088],
    [0.019, -0.00116, 0.00207, 0.0058],
    [0.024, -0.00141, 0.00134, 0.0024],
    [0.026, -0.00195, 0.00013, 0.00024],
  ];
  loft(
    g,
    rows.map(([x, y, h, w]) => [v(x, y, 0), h, w]),
    15,
    up,
    C(0x10151c),
  );
  loft(
    g,
    rows.map(([x, y, h, w]) => [v(x, y - h * 0.826 - 0.00063, 0), h * 0.52, w * 0.987]),
    14,
    up,
    C(0x28252b),
  );
  for (const s of sides) {
    const ink = 0x080d14;
    ellipsoid(g, [0.0044, 0.0027, 0.0137 * s], [0.00361, 0.00324, 0.00148], C(ink), 0, 16, 11);
    ellipsoid(
      g,
      [0.00463, 0.0028, 0.01431 * s],
      [0.00297, 0.00288, 0.00159],
      C(0x271b14),
      style.iris,
      24,
      16,
    );
    ellipsoid(g, [0.0049, 0.0031, 0.01457 * s], [0.00232, 0.00229, 0.00173], C(0x06090d), style.iris, 20, 14);
    ellipsoid(g, [0.00544, 0.00396, 0.01616 * s], [0.00038, 0.00029, 0.00013], C(0xdcf4ff), style.eye, 10, 6);
    tube(
      g,
      [
        [0.0055, -0.00211, 0.01382 * s, 0.00036],
        [0.011, -0.0025, 0.01154 * s, 0.00034],
        [0.017, -0.0029, 0.00697 * s, 0.00021],
        [0.025, -0.00211, 0.0012 * s, 0.000083],
      ],
      C(0x161820),
      5,
    );
  }
  for (let j = -6; j <= 6; j++) {
    const q = j / 6,
      k = (j * 0.56 + 4) % 1;
    feather(
      g,
      v(0.0131, -0.0053, q * 0.0089),
      v(0.01, -0.0172 + 0.0034 * q * q, q * 0.012),
      v(-0.0035, -0.017 + 0.0036 * q * q, q * 0.0103),
      v(0, 0.26 * q, 1),
      0.0026,
      C(j % 3 ? 0xae4c2d : 0x8e381b, 0.92 + 0.09 * k),
      style.plain,
      3,
      k,
      6,
    );
  }
  const head = attach(body, g, mat, '家燕 · 栗色额与喉');
  head.position.set(0.026, 0.0117, 0);
  const membrane = part();
  for (const s of sides)
    ellipsoid(membrane, [0, 0, s * 0.01521], [0.0033, 0.0033, 0.00131], C(0x757377), 0, 10, 6);
  const lids = attach(head, membrane, mat, '家燕 · 瞬膜');
  lids.position.set(0.0048, 0.0029, 0);
  return { head, lids };
}
function swallowWing(s, open) {
  const g = part();
  for (let row = 0; row < 3; row++) {
    const n = [17, 14, 10][row];
    for (let i = 0; i < n; i++) {
      let q = i / (n - 1);
      const scale = [1, 0.66, 0.422][row],
        seed = (i * 0.36754 + row * 0.755) % 1;
      const radius = open
        ? (0.0152 - 0.0038 * q) * (1 - row * 0.07)
        : (0.0052 + 0.00041 * q) * (1 - row * 0.08);
      let a, b, c, span;
      if (open) {
        // Closed radius of curvature near the wrist and swept tips.
        const hand = smoothstep(q, 0.39, 1);
        const x = -0.005 + 0.021 * sin(2.91 * q);
        const z = 0.001 + 0.088 * q;
        const tipX = -0.053 + 0.009 * sin(q * PI) - 0.012 * hand;
        const tipZ = 0.003 + 0.112 * q + 0.032 * hand;
        a = v(x, 0.009 + 0.0015 * row, s * z);
        c = a.clone().lerp(v(tipX, -0.0038 * hand, s * tipZ), scale);
        b = a
          .clone()
          .lerp(c, 0.52)
          .add(v(0.003, 0.0045, s * 0.0033));
        span = v(0.126 + hand * 0.52, 0.049, s * (1 - 0.07 * hand));
      } else {
        const z = 0.0111 + 0.00053 * row;
        a = v(-0.02 + 0.023 * q, 0.0075 + 0.00073 * row - 0.003 * q, s * (0.0029 + 0.00061 * row));
        c = a
          .clone()
          .lerp(v(-0.049 - 0.043 * q, 0.0056 - 0.0028 * q + 0.00044 * row, -s * (0.001 + 0.009 * q)), scale);
        b = a
          .clone()
          .lerp(c, 0.31)
          .add(v(-0.003, 0.00054 + row * 0.002, s * z));
        span = v(0, 1, s * (0.6 + 0.14 * q));
      }
      const hue = row === 2 ? lapis : row === 1 ? blue : i % 2 ? 0x2d3037 : blackwing;
      feather(
        g,
        a,
        b,
        c,
        span,
        radius,
        C(hue, 0.84 + seed * 0.29),
        style.dark,
        8,
        seed,
        10,
        open ? 0.26 : 0.51,
      );
    }
  }
  return g;
}
function swallowTail(brake) {
  const g = part();
  for (const s of sides)
    for (let j = 0; j < 6; j++) {
      const q = j / 5;
      const tip = j === 5 ? 0.094 : j === 4 ? 0.061 : 0.039 + 0.013 * q;
      const width = brake ? 0.043 : 0.0178;
      const start = v(0, 0.00065 * q, s * (0.0008 + 0.0062 * q));
      const end = v(-tip, 0.0012 - 0.004 * q, s * (0.002 + q * width + (j === 5 ? 0.004 : 0)));
      const mid = start
        .clone()
        .lerp(end, 0.51)
        .add(v(0, 0.0026, 0.0017 * s));
      const span = v(0.13 * q * s, 0, 1);
      const color = C(j % 2 ? blackwing : blue, 0.78 + q * 0.27);
      feather(g, start, mid, end, span, 0.0042, color, style.dark, 4, 0.17 * j, 10, 0.36);
      // Small pale windows on the inner vanes, visible when the tail fans out.
      if (j > 0 && j < 5) {
        const p = start.clone().lerp(end, 0.721);
        p.z -= 0.0013 * s;
        ellipsoid(g, [p.x, p.y + 0.00105, p.z], [0.0044, 0.00068, 0.00225], C(0xe4e4da), 0, 8, 4);
      }
    }
  return g;
}
function swallowLegs(root, mat, standing = false) {
  const toes = part();
  for (const s of sides) {
    const z = s * 0.0069,
      slag = C(0x4a3934);
    tube(
      toes,
      [
        [0.004, 0.017, z, 0.00155],
        [-0.002, 0.0116, z, 0.00132],
        [-0.005, 0.0039, z, 0.00118],
        [0, 0.0036, z, 0.00114],
      ],
      slag,
      8,
      style.scale,
      9,
    );
    for (let j = -1; j <= 2; j++) {
      const d = j === 2 ? -1 : 1,
        k = j === 2 ? 0 : j * 0.0028;
      tube(
        toes,
        standing
          ? [
              [0, 0.0036, z, 0.00077],
              [d * 0.003, 0.00145, z + k * 0.65, 0.00064],
              [d * 0.0053, 0.00066, z + k * 1.2, 0.00052],
              [d * 0.0087, 0.00035, z + k * 1.7, 0.00036],
              [d * 0.0103, 0.000087, z + k * 1.9, 0.000129],
            ]
          : [
              [0, 0.0036, z, 0.00077],
              [d * 0.0026, 0.0031, z + k * 0.51, 0.00064],
              [d * 0.0037, 0.0012, z + k, 0.00047],
              [d * 0.0037, -0.00142, z + k, 0.00034],
              [d * 0.0024, -0.0027, z + k, 0.000121],
            ],
        slag,
        6,
      );
    }
  }
  return attach(root, toes, mat, '家燕 · 抓握的趾爪');
}

const perchX = 9.103;
function wireY(z) {
  const u = (z - 4.05) / 2.7;
  return 6.308 - 0.067 * 4 * u * (1 - u);
}
function cable(scene, mat) {
  const g = part();
  const chain = [];
  for (let i = 0; i <= 44; i++) {
    const z = 4.05 + (2.7 * i) / 44;
    chain.push([perchX, wireY(z), z, 0.0034]);
  }
  tube(g, chain, C(0x393631), 8);
  for (const z of [4.05, 6.75]) {
    tube(
      g,
      [
        [8.72, 6.308, z, 0.0047],
        [9.085, 6.308, z, 0.0043],
        [perchX, 6.308, z, 0.0041],
      ],
      C(0x453f37),
      7,
    );
    tube(
      g,
      [
        [perchX, 6.308, z - 0.022, 0.009],
        [perchX, 6.308, z - 0.012, 0.012],
        [perchX, 6.308, z + 0.011, 0.012],
        [perchX, 6.308, z + 0.022, 0.009],
      ],
      C(0x5e5242),
      9,
    );
  }
  const wire = attach(scene, g, mat, '侧檐下 · 支架间缆线');
  wire.matrixAutoUpdate = false;
}
function swallowLoop(index, pass) {
  const z = index ? 5.93 : 5.4;
  const q = cos(1.957 * pass + index * PI);
  // Leave the portico outwards, skim the terrace edge, dive over the field
  // path, recover over the trees and use the open side of the lane to brake.
  const knots = [
    [perchX, wireY(z), z],
    [9.91, 6.26, z + 0.146],
    [10.763, 6.07, 6.683],
    [11.3, 6.353, 9.792],
    [10.07, 7.513 + q * 0.41, 12.638],
    [5.111, 8.364 + q, 13.19 + q],
    [-3.847, 7.354, 13.99],
    [-11.247, 7.894, 14.9],
    [-14.33, 7.537, 18.19],
    [-15.575, 6.37, 24.29],
    [-12.978, 1.553 + q, 29.96],
    [-10.105, -4.172 + q * 0.93, 35.4],
    [-5.144, -5.845, 38.24 + 2.21 * q],
    [2.285, -5.418, 37.654],
    [7.793, -2.336, 34.143],
    [10.68, 2.646, 27.126],
    [10.788, 6.193 + q, 21.22],
    [8.55, 7.192, 16.514],
    [8.449, 7.841, 12.783],
    [9.546, 7.311, 10.024],
    [10.536, 6.536, 7.72],
    [10.319, 6.063, z + 0.34],
    [9.56, 6.143, z],
    [perchX, wireY(z), z],
  ];
  const curve = new T.CatmullRomCurve3(knots.map((a) => v(...a)));
  curve.arcLengthDivisions = 675;
  return curve;
}
function buildSwallow(scene, material, index, circuit) {
  const site = circuit?.site,
    grounded = site?.support === 'ground';
  const slope = new T.Quaternion().setFromUnitVectors(up, site?.normal || up);
  const slopeMix = new T.Quaternion();
  const root = group(scene, '南安 · 家燕 ' + (index + 1));
  const body = swallowBody(root, material),
    legs = swallowLegs(root, material, grounded);
  const { head, lids } = swallowHead(body, material);
  const tail = attach(body, swallowTail(false), material, '家燕 · 深叉尾与白尾斑', swallowTail(true));
  tail.position.set(-0.0348, 0, 0);
  const wings = sides.map((s) => {
    const joint = group(body, s > 0 ? '右翼' : '左翼');
    joint.position.set(0.0148, 0.002, s * 0.012);
    const closed = swallowWing(s, false),
      out = swallowWing(s, true);
    const wing = attach(joint, closed, material, '家燕 · 尖翅和手部飞羽', out, 0.15);
    return { s, wing, joint };
  });
  let pass = 0,
    curve = circuit?.curve || swallowLoop(index, pass),
    distance = 0,
    watching = false,
    prev = 0;
  let t = index * 0.406,
    rest = index ? 0.79 : 4.238,
    phase = index * 2.9,
    flying = !!circuit && (!site || circuit.slot >= 2),
    held = 0;
  if (circuit && flying) distance = circuit.start * curve.getLength();
  if (site && !flying) held = rest = circuit.slot === 0 ? 17.6 : 14.8;
  const target = v(),
    drift = v(),
    headPos = v(),
    velocity = v(),
    waypoint = v();
  let speed = circuit && flying ? circuit.speed : 0,
    roll = 0;
  const attitude = new T.Euler(0, 0, 0, 'YZX'),
    orientation = new T.Quaternion();
  const tick = (time, camera, air) => {
    const dt = clamp(time - prev, 0, 0.11);
    prev = time;
    t += dt;
    const rain = air?.uRain?.value ?? 0;
    const gust = air?.uVelocity?.value;
    const speedX = gust?.x ?? 0,
      speedZ = gust?.y ?? 0;
    if (!flying && !watching && (site || rain < 0.06)) {
      held = max(held - dt, 0);
      rest -= dt;
      if (rest <= 0) launch();
    }
    const tangent = curve.getTangentAt(clamp(distance / curve.getLength(), 0, 1), velocity);
    const tailWind = speedX * tangent.x + speedZ * tangent.z;
    const length = curve.getLength();
    if (flying) {
      const desired = clamp((circuit?.speed ?? 8.534) - 4.791 * tangent.y + tailWind * 0.369, 4.3, 13.1);
      const braking = circuit && !site ? 1 : 0.13 + 0.87 * smoothstep(length - distance, 0, 2.17);
      speed = lerp(speed, desired * braking, 1 - Math.exp(-7.11 * dt));
      distance += speed * dt;
      if (distance >= length && circuit && !site) distance %= length;
      else if (distance >= length) {
        flying = false;
        distance = 0;
        pass++;
        speed = 0;
        if (site) {
          rest = 11.3 + 3.35 * sin(pass * 4.09 + circuit.slot * 1.68);
          held = 0;
        } else {
          rest = 5.97 + 3.1 * sin(pass * 3.91 + index * 6.1) + index * 2.93;
          curve = swallowLoop(index, pass);
        }
      }
    }
    const u = distance / length;
    const continuous = circuit && !site;
    const settle = continuous ? length : length - distance;
    const opening = continuous
      ? 1
      : flying
        ? smoothstep(distance, 0, 0.227) * (1 - smoothstep(0.416 - settle, 0.212, 0.416))
        : 0;
    const flight = continuous ? 1 : flying ? smoothstep(distance, 0, 1.38) * smoothstep(settle, 0, 2.2) : 0;
    const landing = flying ? 1 - smoothstep(settle, 0.15, 3) : 0;
    const skyRoot = curve.getPointAt(u, root.position);
    const landYaw = site?.yaw ?? -0.131 + index * 0.38;
    const yaw = -Math.atan2(tangent.z, tangent.x);
    let delta = Math.atan2(sin(yaw - landYaw), cos(yaw - landYaw));
    if (!site && settle < 2.2 && delta > 0) delta -= tau;
    const future = curve.getTangentAt(min(1, u + 0.009), waypoint);
    const turn = continuous ? 1 : smoothstep(distance, 0, 1.81) * smoothstep(settle, 0, 1);
    const desiredBank =
      clamp(Math.atan((future.z * tangent.x - future.x * tangent.z) * speed * speed * 0.077), -1.105, 1.105) *
      turn;
    roll = lerp(roll, desiredBank, 1 - Math.exp(-14 * dt));
    const bank = roll * opening;
    drift
      .set(speedX, 0, speedZ)
      .multiplyScalar(flight * 0.053 * (0.54 + 0.46 * sin(t * 1.36 + index * 0.93)));
    skyRoot.add(drift);
    skyRoot.y += flight * (0.163 * sin(t * 2.77 + index * 0.444) + 0.072 * sin(t * 3.41));
    const glide = smoothstep(sin(t * 3.1 + index * 2.9 + 0.418 * sin(6.27 * t)), -0.56, 0.21);
    const takeoff = continuous ? 0 : 1 - smoothstep(distance, 0.731, 4);
    const power = max(landing, takeoff, glide * 0.846, smoothstep(tangent.y, -0.24, 0.23) * 0.69);
    phase += dt * tau * (6.14 + 2.22 * power + 0.031 * (speed - tailWind));
    const stroke = power * (0.885 * sin(phase) + 0.146 * sin(2 * phase - 0.337));

    attitude.set(bank, landYaw + flight * delta, flight * Math.asin(clamp(tangent.y, -0.824, 0.824)), 'YZX');
    orientation.setFromEuler(attitude);
    if (grounded && flight < 1) orientation.premultiply(slopeMix.identity().slerp(slope, 1 - flight));
    if (dt > 0 && !watching && (flying || !site)) root.quaternion.rotateTowards(orientation, dt * 7.24);
    else root.quaternion.copy(orientation);
    // 地面停留时低头觅食，啄食动作只影响躯干和颈部，双脚仍紧贴同一地面。
    const groundRest = grounded ? 1 - flight : 0;
    const pick =
      grounded && !flying
        ? Math.pow(max(0, cos(3.15 * t + 0.41 * sin(4.34 * t))), 8) * smoothstep(rest, 0.2, 1.1)
        : 0;
    body.rotation.z =
      0.338 -
      0.386 * flight +
      0.151 * landing -
      0.069 * stroke * opening +
      0.014 * sin(t * 3.31) -
      0.21 * groundRest -
      0.675 * pick;
    body.position.set(
      0,
      0.0326 + 0.0007 * cos(6.81 * t) + 0.0041 * opening * sin(phase + 0.843) - 0.003 * pick,
      0,
    );
    const swivel = 0.612 * Math.tanh(4.391 * sin(t * 1.67 + 0.631 * sin(2.432 * t))) + 0.113 * cos(t * 3.98);
    head.rotation.set(
      0.095 * sin(t * 2.03) - bank * 0.471,
      swivel * (1 - flight) * (1 - 0.83 * pick) + bank * 0.129,
      -body.rotation.z + lerp(0.061 + 0.117 * sin(t * 2.94), -1.043, pick),
    );
    lids.scale.y = max(0.0001, 1 - abs(mod(t + 0.253 * sin(t), 3.323) - 1.41) / 0.065);
    lids.visible = lids.scale.y > 0.012;
    legs.position.y = 0.023 * opening;
    legs.rotation.z = -1.2 * opening;
    legs.visible = opening < 0.97;
    tail.rotation.set(
      0.05 * sin(t * 2.31),
      -0.157 * bank + 0.041 * sin(t * 3.095),
      0.061 + 0.044 * sin(t * 4.08) + 0.18 * landing - 0.094 * groundRest,
    );
    tail.morphTargetInfluences[0] =
      opening * clamp(0.26 + abs(bank) * 0.54 + 0.13 * stroke + 0.65 * landing, 0.118, 1);
    for (const { s, wing, joint } of wings) {
      joint.rotation.x = -s * (opening * (0.073 + stroke + 0.37 * landing) + 0.016 * sin(3 * t + s));
      joint.rotation.y = s * 0.074 * opening * (0.963 * cos(phase) * power + 0.134 * bank);
      joint.rotation.z = 0.179 * opening * cos(phase) * power;
      const bend = opening * power * (0.5 + 0.493 * cos(phase - 0.136));
      wing.morphTargetInfluences[0] = opening - bend;
      wing.morphTargetInfluences[1] = bend;
    }
    const offset = -0.028;
    target.copy(root.position).add(headPos.set(offset, 0.027, 0).applyQuaternion(root.quaternion));
    root.visible = !camera || camera.position.distanceToSquared(target) < 85 * 85;
  };
  tick.watch = (active) => {
    watching = active;
    if (active) {
      flying = false;
      distance = 0;
      rest = 2.2;
      tick(prev, null, null);
    }
  };
  function launch() {
    flying = true;
    distance = 0;
    speed = site ? 1.56 : 2.4;
  }
  tick.actor = {
    root,
    body,
    wings,
    circuit,
    get airborne() {
      return flying;
    },
    get mayLaunch() {
      return !watching && !flying && held <= 0;
    },
    launch,
    reset(time, duration = 0) {
      held = 0;
      roll = 0;
      if (site && duration > 0) {
        distance = 0;
        speed = 0;
        flying = false;
        rest = held = duration;
      } else if (circuit) {
        flying = true;
        distance = curve.getLength() * circuit.start;
        speed = circuit.speed;
      } else {
        flying = false;
        distance = 0;
        rest = 1.65 + index * 0.7;
      }
      prev = time;
      tick(prev);
    },
    flush() {
      if (!watching && !flying && held <= 0) rest = site ? min(rest, 0.27) : 0;
    },
  };
  tick.target = target;
  tick(0);
  return tick;
}

function buildPheasant(scene, mat, ground) {
  const root = group(scene, '眉山乡 · 白鹇'),
    body = group(root, '躯干');
  const { neck, face, blink } = trunk(mat, body);
  const tail = attach(body, rectrices(false), mat, '白色中央尾羽与斑纹外侧尾羽', rectrices(true));
  tail.position.set(-0.185, 0.036, 0);
  const wings = sides.map((s) => makeWing(body, s, mat)),
    feet = sides.map((s) => makeLeg(root, s, mat));
  const watchPoint = v(),
    weatherRefuge = v(-5.64, 0, -21.97);
  const sunlit = v(1.94, 0, -20.65);
  const home = () => sunlit.clone();
  let anchored = false,
    prev = 0,
    t = 1.645;
  let state = 'rest',
    phase = 0,
    duration = 7.4,
    start = home(),
    end = home(),
    yaw = -0.134,
    heading = yaw,
    initialYaw = yaw,
    drift = 0;
  let walkCycle = 0.048,
    legPower = 0,
    serial = 0;
  const wind = v();
  function next(rain) {
    const old = state;
    const set = (action, d) => {
      state = action;
      phase = 0;
      duration = d;
    };
    start.copy(end);
    serial++;
    if (old === 'turn') {
      end.copy(destination);
      const distance = start.distanceTo(end);
      set(
        distance > 2.4 ? 'burst' : 'walk',
        distance > 2.4 ? 1.07 + distance * 0.048 : distance / 0.31 + 0.4,
      );
      return;
    }
    if ((old === 'walk' || old === 'burst') && (!rain || end.distanceTo(weatherRefuge) < 0.05)) {
      set('rest', 3.13 + 2.61 * (1 + sin(3.73 * serial)));
      return;
    }
    if (rain && end.distanceTo(weatherRefuge) < 0.05) {
      set('shelter', 7.16);
      return;
    }
    if (rain) destination.copy(weatherRefuge);
    else {
      const j = mod(routeStep++, 4);
      destination.copy(locations[j]);
    }
    initialYaw = yaw;
    heading = -Math.atan2(destination.z - start.z, destination.x - start.x);
    heading = yaw + Math.atan2(sin(heading - yaw), cos(heading - yaw));
    set('turn', 0.421 + 0.36 * abs(heading - yaw));
  }
  const locations = [v(3.35, 0, -21.02), v(-3.8, 0, -21.73), v(-2.73, 0, -20.94), sunlit];
  const destination = v();
  let routeStep = 0;
  root.position.copy(sunlit);
  const tick = (time, camera, air) => {
    const dt = clamp(time - prev, 0, 0.1);
    prev = time;
    const rain = (air?.uRain?.value ?? 0) > 0.062;
    const a = air?.uVelocity?.value;
    wind.set(a?.x ?? 0, 0, a?.y ?? 0);
    t += dt;
    if (!anchored) {
      phase += dt;
      if (phase >= duration || (rain && state === 'rest') || (state === 'shelter' && !rain)) next(rain);
    }
    const u = clamp(phase / duration, 0, 1);
    const fly = state === 'burst',
      walking = state === 'walk',
      turning = state === 'turn';
    const progress = walking || turning ? smoothstep(u, 0, 1) : u;
    const p = root.position.copy(start).lerp(end, progress);
    drift = 0;
    const wingAir = fly ? smoothstep(u, 0, 0.122) * (1 - smoothstep(u, 0.91, 1)) : 0;
    const above = fly ? sin(u * PI) : 0;
    if (turning) yaw = lerp(initialYaw, heading, progress);
    if (fly) {
      drift = 0.096 * above;
      p.addScaledVector(wind, drift);
    }
    const floor = ground(p.x, p.z);
    p.y = floor + above * (0.994 + sin(PI * 2 * u) * 0.087);
    root.rotation.y = yaw;
    let walk = walking
      ? smoothstep(u, 0.01, 0.154) * (1 - smoothstep(u, 0.869, 1))
      : turning
        ? sin(u * PI)
        : 0;
    walkCycle += walking
      ? (dt * 6 * u * (1 - u) * start.distanceTo(end)) / (duration * 0.295)
      : turning
        ? dt * 1.71
        : 0;
    legPower = lerp(legPower, walk, 1 - Math.exp(-19 * dt));
    const peck =
      state === 'rest' && !rain
        ? max(
            0,
            -0.11 +
              0.79 * Math.pow(max(0, cos(t * 1.68 + 0.53 * sin(2.37 * t))), 13) +
              0.37 * Math.pow(max(0, sin(1.78 * t - 0.38)), 21),
          )
        : 0;
    const stepCycle = walkCycle * tau;
    const alert = 0.1 * sin(0.817 * t + 0.82 * sin(2.3 * t)) + 0.048 * sin(t * 2.61);
    const flap = sin(phase * tau * 5.71 + 0.173 * sin(phase * 5));
    body.position.set(
      0,
      0.209 +
        0.003 * sin(t * 4.87) +
        0.008 * legPower * sin(2 * stepCycle) -
        0.046 * peck +
        0.019 * wingAir * flap -
        (rain ? 0.019 : 0),
      0,
    );
    body.rotation.set(
      0.018 * sin(0.714 * t) + 0.058 * sin(stepCycle) * legPower,
      0,
      -0.89 * peck + 0.019 * sin(t * 3.84) + wingAir * (0.211 * cos(PI * u) - 0.057 * flap),
    );
    neck.rotation.z =
      0.087 * sin(t * 1.77) - peck * 0.86 - 0.74 * wingAir + 0.155 * legPower * cos(2 * stepCycle);
    neck.rotation.y = alert;
    face.rotation.set(
      0.124 * sin(t * 1.18),
      0.49 * Math.tanh(3.6 * sin(t * 1.18 + 0.176 * sin(t * 3.77))) + 0.124 * sin(4.75 * t),
      -peck * 0.125 +
        0.682 * wingAir -
        0.82 * neck.rotation.z * (1 - wingAir) * (1 - peck) +
        0.071 * sin(t * 3.514),
    );
    blink.scale.y = max(0.004, 1 - abs(mod(t + 0.2 * sin(t), 3.41) - 1.62) / 0.083);
    blink.visible = blink.scale.y > 0.01;
    tail.rotation.set(
      0.037 * sin(t * 1.94),
      0.077 * sin(t * 1.93 - 0.4) + 0.042 * sin(stepCycle) * legPower + drift * 0.17,
      0.008 * sin(t * 4.745) + 1.04 * peck + 0.153 * wingAir,
    );
    tail.morphTargetInfluences[0] = wingAir * (0.831 + 0.16 * flap);
    for (const { s, joint, mesh } of wings) {
      joint.rotation.x = -s * (wingAir * (0.87 * flap + 0.12) + 0.015 * sin(t * 3 + s));
      const bend = wingAir * (0.5 + 0.493 * cos(phase * tau * 5.71));
      mesh.morphTargetInfluences[0] = wingAir - bend;
      mesh.morphTargetInfluences[1] = bend;
    }
    for (const leg of feet) {
      const q = mod(walkCycle + (leg.s > 0 ? 0 : 0.5), 1);
      const step = q < 0.61 ? 0.0915 - q * 0.3 : -0.0915 + 0.183 * smoothstep(q, 0.61, 1);
      const lift = legPower * 0.046 * sin(PI * clamp((q - 0.61) / 0.39, 0, 1));
      poseLeg(
        leg,
        body.position,
        v(0.011 + step * legPower + leg.s * 0.012 * (1 - legPower), lift, 0),
        wingAir,
      );
    }
    watchPoint.copy(p).add(v(-0.13 * cos(yaw), 0.218, 0.13 * sin(yaw)));
    root.visible = !camera || camera.position.distanceToSquared(p) < 90 * 90;
  };
  tick.target = watchPoint;
  tick.watch = (active) => {
    anchored = active;
    if (active) {
      start.copy(sunlit);
      end.copy(sunlit);
      state = 'rest';
      phase = 0;
      duration = 6.74;
      yaw = -0.126;
      routeStep = 0;
      legPower = 0;
      drift = 0;
      root.position.set(start.x, ground(start.x, start.z), start.z);
      watchPoint.copy(root.position).add(v(-0.13 * cos(yaw), 0.218, 0.13 * sin(yaw)));
    }
  };
  tick(0);
  return tick;
}
const mod = (a, b) => ((a % b) + b) % b;
export function createBirds(scene, ground) {
  const wet = { value: 0 },
    mat = plumage(wet);
  const pheasant = buildPheasant(scene, mat, ground);
  cable(scene, mat);
  const swallows = [buildSwallow(scene, mat, 0), buildSwallow(scene, mat, 1)];
  const tick = (time, camera, air) => {
    wet.value = air?.uWet?.value ?? 0;
    pheasant(time, camera, air);
    flock.step(time, camera, air);
  };
  const flock = flockGame(
    swallows,
    (i, site, exactGround) => buildSwallow(scene, mat, 2 + i, meadowRoute(i, exactGround || ground, site)),
    (exactGround) => createPerches(scene, glade, ground, exactGround),
  );
  Object.assign(tick, flock);
  tick.target = pheasant.target;
  tick.watch = pheasant.watch;
  return tick;
}
