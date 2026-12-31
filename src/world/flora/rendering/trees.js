import {vegetationDamage} from '../application/vegetation-damage.js';
import {fallMeshes} from './plant-fall.js';
import * as T from 'three';
import { protectRideView } from '../../../features/rides/rendering/rides-view.js';
import { tiles } from '../../graphics/surfaces.js';
import { air, gustGLSL, wetnessGLSL } from '../../weather/application/weather.js';
import { scene, V } from '../../graphics/model.js';
import {leafCoverage,leafRelief,leafWaterGLSL,leafGrainGLSL,filterLeafGloss} from './plant-optics.js';
import {plantWindGLSL,plantSurfaceGLSL,foliage} from '../domain/plant-response.js';

// Tree Small 02 & Island Tree 01, Poly Haven CC0. Keep the scanned trunks and
// the shape of each crown. Reconstruct a connected shoot system from the canopy
// point cloud rather than scattering cards over disconnected, decimated twigs.
const libraries = {};
const up = V(0, 1, 0),
  right = V(1, 0, 0),
  tau = 2 * Math.PI;
const meshData = () => ({ position: [], normal: [], uv: [], color: [], blade: [], index: [] });
function geometry(batch) {
  const g = new T.BufferGeometry();
  for (const [key, n] of [
    ['position', 3],
    ['normal', 3],
    ['uv', 2],
    ['color', 3],
    ['blade', 3],
  ])
    if (batch[key].length) g.setAttribute(key, new T.Float32BufferAttribute(batch[key], n));
  g.setIndex(batch.index);
  g.computeBoundingSphere();
  g.boundingSphere.radius += 0.79;
  return g;
}
const sideOf = (direction) =>
  direction
    .clone()
    .cross(Math.abs(direction.y) > 0.88 ? right : up)
    .normalize();

// Keep each season's growth in its own spatial group. The photograph-derived
// distribution leaves holes in the tree and keeps its asymmetric silhouette.
function cluster(points, size) {
  const buckets = new Map();
  for (const item of points) {
    const { x, y, z } = item.p;
    const key =
      Math.floor((x + 0.27 * z) / size) +
      128 * Math.floor((y - 0.13 * x) / size) +
      16384 * Math.floor((z - 0.27 * x) / size);
    let branch = buckets.get(key);
    if (!branch) {
      branch = { p: V(), mass: 0, children: [] };
      buckets.set(key, branch);
    }
    branch.children.push(item);
    branch.p.addScaledVector(item.p, item.mass);
    branch.mass += item.mass;
  }
  const result = Array.from(buckets.values());
  for (const b of result) b.p.divideScalar(b.mass);
  return result;
}
// Continuous circumference along the grain avoids the old repeated single
// column of bark on branches that originally addressed a second UV set.
function stem(batch, a, b, base, tip, shade, phase, knot = null) {
  const axis = b.clone().sub(a),
    len = axis.length();
  if (len < 0.00005) return;
  axis.divideScalar(len);
  const sides = base > 0.036 ? 9 : base > 0.014 ? 7 : base > 0.006 ? 4 : 3;
  const path = Array.isArray(knot) ? [a, ...knot, b] : knot ? [a, knot, b] : [a, b];
  const start = batch.position.length / 3;
  let e = sideOf(axis),
    along = phase;
  // One ring serves both segments at the elbow. A transported orthogonal
  // frame prevents a crack or a discontinuity in the bark around each bend.
  for (let i = 0; i < path.length; i++) {
    const point = path[i],
      d = path[Math.min(path.length - 1, i + 1)]
        .clone()
        .sub(path[Math.max(0, i - 1)])
        .normalize();
    e.addScaledVector(d, -d.dot(e)).normalize();
    const f = d.clone().cross(e),
      progress = i / (path.length - 1),
      radius =
        path.length > 3
          ? tip + (base - tip) * Math.pow(1 - progress, 1.43)
          : i === 0
            ? base
            : i === path.length - 1
              ? tip
              : base * 0.77;
    if (i) along += point.distanceTo(path[i - 1]) * 1.54;
    for (let j = 0; j <= sides; j++) {
      const turn = (tau * j) / sides + phase;
      const normal = e.clone().multiplyScalar(Math.cos(turn)).addScaledVector(f, Math.sin(turn));
      const pt = point.clone().addScaledVector(normal, radius);
      batch.position.push(pt.x, pt.y, pt.z);
      batch.normal.push(normal.x, normal.y, normal.z);
      batch.uv.push(phase + (j / sides) * Math.max(0.04, base * 12), along);
      batch.color.push(shade * 0.91, shade * 0.87, shade * 0.7);
      const n = batch.position.length / 3 - 1;
      if (j && i) batch.index.push(n - sides - 2, n - sides - 1, n, n - sides - 2, n, n - 1);
    }
  }
  // Close the exposed ends. Side branches overlap their parent at a ring.
  const end = start + (path.length - 1) * (sides + 1);
  for (let i = 1; i < sides - 1; i++)
    batch.index.push(start, start + i + 1, start + i, end, end + i, end + i + 1);
}

// Match the surveyed terrain at the collar. The scanned root disc is almost
// level in both source models. Simply burying its centre leaves the downhill
// edge of the larger trunk exposed on the western slope.
function rootedTrunk(source, tree, ground, index, narrow) {
  const b = meshData();
  for (const key of ['position', 'normal', 'uv']) b[key] = Array.from(source.attributes[key].array);
  b.index = Array.from(source.index.array);
  const base = tree.position,
    scale = tree.scale,
    rot = tree.rotation.y;
  const ca = Math.cos(rot),
    sa = Math.sin(rot);
  const localFloor = (x, z) => {
    const wx = base.x + x * scale.x * ca + z * scale.z * sa;
    const wz = base.z - x * scale.x * sa + z * scale.z * ca;
    const y = ground ? ground(wx, wz) : base.y + 0.113;
    return T.MathUtils.clamp((y - base.y) / scale.y, -0.68, 0.71);
  };
  for (let i = 0; i < b.position.length; i += 3) {
    const y = b.position[i + 1];
    const t = 1 - T.MathUtils.smoothstep(y, 0, 0.48);
    const offset = t > 0 ? localFloor(b.position[i], b.position[i + 2]) - 0.113 / scale.y : 0;
    b.position[i + 1] += t * (offset - 0.083);
    b.color.push(1 - t * 0.36, 1 - t * 0.29, 1 - t * 0.47);
  }
  let seed = 17282 + 41501 * index;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const r = narrow ? 0.083 : 0.294;
  const count = narrow ? 7 : 9;
  const n0 = b.uv.length;
  for (let j = 0; j < count; j++) {
    const a = ((j + 0.55 * rand()) * tau) / count + index * 1.71;
    const axis = V(Math.cos(a), 0, Math.sin(a)),
      lateral = V(-axis.z, 0, axis.x);
    const len = r * (narrow ? 3.84 + 2.71 * rand() : 1.92 + 1.54 * rand());
    const radius = r * (0.24 + rand() * 0.226);
    const turn = (rand() - 0.5) * 0.29 * len;
    const path = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      const p = axis
        .clone()
        .multiplyScalar(0.4 * r + len * t)
        .addScaledVector(lateral, turn * Math.sin(t * Math.PI * 1.38));
      if (!narrow) p.z -= 0.094 * (1 - t);
      p.y = localFloor(p.x, p.z) + (narrow ? 0.128 : 0.215) * (1 - t) ** 10 - 0.043 * t * t - 0.012;
      path.push(p);
    }
    stem(b, path[0], path[6], radius, 0.007, 0.56 + 0.29 * rand(), rand(), path.slice(1, 6));
    if (j % 2 === 0) {
      const b2 = axis
        .clone()
        .addScaledVector(lateral, 0.7 + rand())
        .normalize();
      const q = path[2].clone().addScaledVector(b2, len * 0.51);
      q.y = localFloor(q.x, q.z) - 0.044;
      const knot = path[2].clone().lerp(q, 0.53);
      knot.y = localFloor(knot.x, knot.z) - 0.006;
      stem(b, path[2], q, radius * 0.4, 0.006, 0.76, rand(), knot);
    }
  }
  // Root tubes sample a continuous strip of the corresponding scanned bark.
  // Other parts of the trunk keep their original authored texture coordinates.
  for (let i = n0; i < b.uv.length; i += 2) {
    b.uv[i] = (narrow ? 0.067 : 0.523) + 0.036 * b.uv[i];
    b.uv[i + 1] = (narrow ? 0.09 : 0.586) + (narrow ? 0.17 : 0.093) * b.uv[i + 1];
  }
  return geometry(b);
}

// Atlas bounds (left, top, right, bottom) and centres of the petiole / tip
// in original 1024px Island Tree image coordinates. The Tree Small atlas holds
// entire shoots, not individual blades. Alpha, albedo & normals must agree.
const profiles = [
  [8, 10, 158, 409, 95, 91],
  [161, 12, 354, 392, 280, 281],
  [361, 33, 502, 364, 422, 419],
  [521, 40, 676, 363, 610, 594],
  [702, 9, 844, 419, 769, 723],
  [10, 631, 194, 997, 92, 88],
  [211, 579, 373, 1004, 323, 285],
  [417, 601, 586, 1009, 503, 512],
];
const faces = [0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4];
function leaf(batch, base, axis, roll, length, width, curve, profile, seed, shade) {
  const normal = axis.clone().cross(sideOf(axis)).normalize();
  if (normal.y < 0) normal.negate();
  normal.applyAxisAngle(axis, roll);
  const lateral = axis.clone().cross(normal),
    v = batch.position.length / 3;
  const [left, top, right, bottom, foot, tip] = profile;
  const s = seed - 0.5;
  for (let i = 0; i < 6; i++) {
    const t = (i >> 1) * 0.5,
      bend = t * (1 - t);
    const u = i % 2 ? right : left;
    const side = (u - T.MathUtils.lerp(foot, tip, t)) / (right - left);
    const extent = width * side * 1.14;
    const pt = base
      .clone()
      .addScaledVector(axis, t * length)
      .addScaledVector(lateral, extent + s * bend * 0.32 * length)
      .addScaledVector(normal, curve * (3.93 * bend - 0.72 * t * t) * length + extent * t * s * 0.44)
      .addScaledVector(up, -length * t * t * 0.109);
    const n = normal
      .clone()
      .addScaledVector(lateral, 0.69 * side - s * 0.39 * t)
      .addScaledVector(axis, curve * (9.26 * t - 3.91) + t * 0.25 * normal.y)
      .normalize();
    batch.position.push(pt.x, pt.y, pt.z);
    batch.normal.push(n.x, n.y, n.z);
    batch.uv.push(u / 1024, 1 - T.MathUtils.lerp(bottom, top, t) / 1024);
    const lum = shade * (0.78 + 0.31 * t);
    batch.color.push(lum * (0.69 + 0.41 * s), lum * (1.09 + 0.12 * s), lum * (1.04 - 0.49 * s));
    batch.blade.push(side, t, seed);
  }
  for (const index of faces) batch.index.push(v + index);
}
function grow(samples, trunk, narrow) {
  let seed = narrow ? 7120183 : 1711256;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const points = [];
  for (let k = 0; k < samples.length; k += 3)
    points.push({ p: V(samples[k] / 6000, samples[k + 1] / 6000, samples[k + 2] / 6000), mass: 1 });
  const twigs = cluster(points, narrow ? 0.154 : 0.178);
  const tips = cluster(twigs, 0.311),
    limbs = cluster(tips, 0.581),
    groups = cluster(limbs, 0.936);
  const wood = meshData(),
    leaves = meshData();
  const centre = V(0.12, narrow ? 2.92 : 2.58, narrow ? 0.72 : -0.16);
  function descend(parent, node, level) {
    const axis = node.p.clone().sub(parent);
    const d = axis.length();
    if (d < 0.001) axis.set(0, 1, 0);
    else axis.multiplyScalar(1 / d);
    const len =
      level === 0 ? Math.max(0.134, d + 0.047) : Math.max(0.045, d * [0, 0.509, 0.559, 0.515][level]);
    const spread = sideOf(axis).applyAxisAngle(axis, tau * rand());
    const p = parent
      .clone()
      .addScaledVector(axis, len)
      .addScaledVector(spread, len * (0.083 + 0.12 * rand()));
    const r =
      Math.min(0.053, (level === 0 ? 0.00198 : 0.00229) * Math.pow(node.mass, 0.435)) *
      (0.81 + 0.31 * rand());
    const shade = 0.64 + 0.42 * rand();
    if (level > 0) {
      const knot = parent
        .clone()
        .lerp(p, 0.464)
        .addScaledVector(spread, 0.117 * len);
      const join = level === 3 ? parent.clone().addScaledVector(axis, -r * 0.84) : parent;
      stem(wood, join, p, r * (level === 3 ? 1.16 : 1), r * 0.553, shade, rand(), knot);
      for (const child of node.children) descend(p, child, level - 1);
      return;
    }
    stem(wood, parent, p, r, 0.00074, shade, rand());
    const direction = p.clone().sub(parent).normalize();
    const radial = sideOf(direction);
    const angle = rand() * tau;
    const exposure = T.MathUtils.clamp(
      0.316 + 0.36 * node.p.distanceTo(centre) + 0.156 * (node.p.y - 2.78),
      0.31,
      1.23,
    );
    const pigment = (0.71 + 0.38 * rand()) * exposure;
    const size = (narrow ? 0.135 : 0.148) * (0.81 + 0.39 * rand());
    const count = Math.min(8, 5 + Math.floor(rand() * 2 + 0.25 * node.mass));
    for (let j = 0; j < count; j++) {
      const t = (j + 0.67 + 0.3 * rand()) / count;
      const origin = parent.clone().lerp(p, t);
      const side = radial.clone().applyAxisAngle(direction, angle + j * 2.396 + 0.46 * rand());
      const growth = direction
        .clone()
        .multiplyScalar(0.42 + 0.43 * t + 0.25 * rand())
        .addScaledVector(side, 1.03 - 0.59 * t)
        .addScaledVector(up, -0.29 + 0.43 * rand())
        .normalize();
      const l = size * (0.78 + 0.337 * rand()) * (1 - 0.21 * t);
      const width = (narrow ? 0.515 : 0.432) * l * (0.89 + 0.242 * rand());
      const prof = profiles[Math.floor(rand() * profiles.length)];
      leaf(
        leaves,
        origin,
        growth,
        (rand() - 0.5) * 1.99,
        l,
        width,
        0.046 + rand() * 0.099,
        prof,
        rand(),
        pigment * (0.846 + 0.33 * rand()),
      );
    }
  }
  for (const group of groups) {
    let best = Infinity,
      root = V();
    const pt = group.p.clone();
    pt.y -= 0.28;
    for (const p of trunk) {
      const d = p.distanceToSquared(pt);
      if (d < best) {
        best = d;
        root = p;
      }
    }
    descend(root, group, 3);
  }
  return { branch: geometry(wood), leaves: geometry(leaves) };
}

// Veins are evaluated in blade space, anchored to the midrib. Keep the weather
// response on the blade only, with light filtered by leaf thickness and aspect.
const bladeCode = `
  float s=vBlade.x,y=vBlade.y,r=vBlade.z;
  float centre=abs(s);
  float axial=max(fwidth(s),.0004);
  float rib=(1.-smoothstep(.004,.009+axial,centre))*min(1.,.016/axial);
  float phase=(y-.263*centre-.183*s*s)*(6.5+1.9*r)+r*.63+.19*sign(s);
  float edge=max(fwidth(phase),.0005);
  float vein=(1.-smoothstep(.013,.021+edge,abs(fract(phase+.5)-.5)))*min(1.,.03/edge)*
    (1.-smoothstep(.24,.81,edge))*(1.-smoothstep(.227,.49,centre));
  float finePhase=phase*3.1+centre*9.6-.46*y+.2*r;
  float grainPx=max(fwidth(finePhase),.0003);
  float fork=(1.-smoothstep(.013,.034+grainPx*.42,abs(fract(finePhase+.5)-.5)))*
    min(1.,.058/grainPx)*(1.-smoothstep(.22,.64,grainPx))*smoothstep(.021,.1,centre);
  float detail=max(rib*.65,vein*.86)+.19*fork;
  float translucency=gl_FrontFacing?.77:1.;
  vec3 natural=diffuseColor.rgb;
  // The atlas has a black gutter. Compensate lost colour at mip boundaries.
  natural/=max(.49,pow(bladeOpacity,.79));
  // Add fine wax mottling only where the blade projects to enough pixels.
  float bladePixel=max(axial,1.91*fwidth(y));
  float closeView=1.-smoothstep(.0034,.021,bladePixel);
  float pores=0.;
  if(closeView>.001){
    vec2 lattice=vec2(s,y)*vec2(124.,237.)+floor(r*109.)*vec2(8.,2.);
    pores=leafGrain(lattice,124.*bladePixel);
    float mottle=leafGrain(lattice*.282+vec2(19.,4.),35.*bladePixel);
    natural*=1.+(.182*pores+.086*mottle)*closeView;
    natural=mix(natural,vec3(.041,.029,.014),
      (1.-smoothstep(.016,.29,abs(r-.29)))*smoothstep(.309,.457,pores)*.46*closeView);
  }
  float lum=dot(natural,vec3(.24,.67,.09));
  natural=mix(natural,vec3(lum),.063);
  natural=mix(natural,lum*vec3(1.71,1.82,.8),detail*.493);
  if(!gl_FrontFacing)natural*=vec3(1.07,1.11,1.31);
  diffuseColor.rgb=natural;
`;
// Project an additional close-range bark tile along the grain, over the
// photogrammetric UVs. The ground-level wash follows the fixed tree, so it
// never swims as the branches move in the wind.
function barkShader(shader, isTrunk) {
  shader.uniforms.uRind = { value: tiles.bark ?? null };
  shader.uniforms.uLichen = { value: tiles.moss ?? null };
  const detail =
    isTrunk && tiles.bark && tiles.moss
      ? `
    float closeup=1.-smoothstep(6.,24.,length(vViewPosition));
    if(closeup>.003){
      vec3 N=abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
      vec3 p=vTree.xyz;
      vec2 barkUV=vec2(p.x+.257*p.z,p.y)*vec2(1.58,1.39);
      vec2 sideUV=vec2(p.z-.19*p.x,p.y)*vec2(1.73,1.42);
      vec3 rind=mix(texture2D(uRind,barkUV).rgb,texture2D(uRind,sideUV).rgb,smoothstep(.25,.76,N.x));
      vec3 lichen=texture2D(uLichen,vec2(p.x*.52+p.z*.433,p.y*.53-p.z*.17)).rgb;
      float flake=smoothstep(.102,.335,lichen.g)*(.26+.74*wash);
      float grain=clamp(.54+3.27*dot(rind,vec3(.37,.52,.11)),.57,1.45);
      diffuseColor.rgb*=mix(1.,grain,.65*closeup);
      diffuseColor.rgb=mix(diffuseColor.rgb,lichen*vec3(.55,.704,.49),flake*closeup*.36);
      // Raise the plates and moss, using the already fetched colour tiles.
      // Model-space coordinates keep the relief fixed under changing wind.
      barkHeight=closeup*(.0023*(grain-1.)+.0012*flake);
    }
  `
      : '';
  shader.fragmentShader =
    wetnessGLSL +plantSurfaceGLSL+
    'varying vec4 vTree;uniform float uWet;uniform sampler2D uRind,uLichen;\n' +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float film=plantFilm(surfaceWater(vTree.xyz,uWet),${foliage.bark.retain});
      float wash=1.-smoothstep(.02,1.38,vTree.w);
      float barkHeight=0.;
      ${detail}
      diffuseColor.rgb*=mix(vec3(1.),vec3(.725,.739,.62),wash)*(1.-film*.325);
    `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
      roughnessFactor=plantRoughness(roughnessFactor,film,${foliage.bark.wetRoughness});
      roughnessFactor=min(.998,roughnessFactor+clamp(barkHeight*47.,-.04,.1));
    `,
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
      float lightLevel=cloudTransmission(vTree.xyz);
      reflectedLight.directDiffuse*=lightLevel;
      reflectedLight.directSpecular*=lightLevel*(.69+.23*film);
    `,
      );
  if(detail)leafRelief(shader,'barkHeight');
}

function treeMotion(shader, isLeaf, isDepth, isTrunk) {
  Object.assign(shader.uniforms, air);
  // The scaffold, twigs and leaves share exactly the same tree-specific
  // asymmetry, including in the depth pass. Root discs remain stationary.
  const motion = `
    vec3 variation=fract(modelMatrix[3].xzx*vec3(.3141,.1716,.1382)+vec3(.567,.859,.453))-.5;
    float h=smoothstep(.41,4.6,position.y);
    vec2 canopy=position.xz;
    float skew=dot(canopy,variation.xy);
    transformed.xz+=h*(variation.xy*.79+canopy*(.118*skew+.152*variation.z));
    transformed.y+=h*(variation.z*.35+.143*skew);
    vec3 pTree=(modelMatrix*vec4(transformed,1.)).xyz;
    float heightWeight=pow(smoothstep(.12,4.96,position.y),1.33);
    mat3 m=mat3(modelMatrix);
    vec3 scaleSq=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
    vec3 wave=flutter(pTree,.107*heightWeight,${isLeaf ? '.016*blade.y' : '.0'});
    transformed+=transpose(m)*plantBend(wave,1.,uWet,0.)/scaleSq;
    ${isDepth ? '' : 'vTree=vec4(pTree,pTree.y-modelMatrix[3].y);'}
    ${isLeaf && !isDepth ? 'vBlade=blade;vTone=variation;' : ''}
  `;
  const prefix =
    (isLeaf ? 'attribute vec3 blade; varying vec3 vBlade,vTone;\n' : '') +
    (isDepth ? '' : 'varying vec4 vTree;\n');
  shader.vertexShader =
    prefix +
    gustGLSL + plantWindGLSL + 'uniform float uWet;\n' +
    '\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + motion);
  if (isDepth) return;
  protectRideView(shader);
  if (!isLeaf) {
    barkShader(shader, isTrunk);
    return;
  }
  shader.fragmentShader =
    wetnessGLSL +plantSurfaceGLSL+leafWaterGLSL+leafGrainGLSL+
    'varying vec3 vBlade,vTone;varying vec4 vTree;uniform vec3 uLight;uniform float uSunPower,uWet;\n' +
    shader.fragmentShader
      .replace(
        '#include <alphatest_fragment>',
        `float bladeOpacity=diffuseColor.a;\n#include <alphatest_fragment>\n` +
          bladeCode +
          `
     float moisture=plantFilm(surfaceWater(vTree.xyz,uWet),.95);
     float dew=leafBeads(vBlade.xy*vec2(14.,29.)+vBlade.z*311.,moisture);
     vec3 cultivar=vec3(.94+.213*vTone.x,.987+.156*vTone.y,.972-.198*vTone.x);
     natural*=cultivar*(1.-.169*moisture);
     diffuseColor.rgb=natural;
   `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
     float cuticle=(1.-smoothstep(.007,.09,bladePixel))*(.079+.043*y-.105*pores);
     roughnessFactor=plantRoughness(.515+.128*r+.08*detail+.115*float(!gl_FrontFacing)-cuticle,moisture,.275);
     roughnessFactor=mix(roughnessFactor,.16,dew);
   `,
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
       vec3 sunDir=(viewMatrix*vec4(uLight,0.)).xyz;
       float glow=pow(max(0.,dot(normalize(vViewPosition),-sunDir)),4.);
       float through=plantTranslucence(normal,sunDir,uSunPower,.36);
       float sunlit=cloudTransmission(vTree.xyz);
       reflectedLight.directDiffuse+=natural*vec3(1.11,1.,.58)*translucency*
          (through+uSunPower*(.041+.625*glow))*(1.-detail*.52);
       reflectedLight.directDiffuse*=sunlit;
       reflectedLight.directSpecular*=(.59+.194*float(gl_FrontFacing)+.16*moisture)*sunlit;
       reflectedLight.indirectSpecular*=.64+.185*moisture;
    `,
      );
  leafCoverage(shader);
  leafRelief(shader,'(.00026*rib+.00013*vein+.000064*fork+.000029*pores)*(gl_FrontFacing?1.:-1.)+.00061*dew');
  filterLeafGloss(shader);
}
function library(name) {
  const data = tiles[name],
    meta = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 0, 640)));
  let start = 640;
  const take = (type, size) => {
    const a = new type(data, start, size);
    start += a.byteLength;
    return a;
  };
  const trunk = meshData(),
    anchors = [];
  let samples;
  for (const { type, n, m } of meta) {
    if (type === 'leaves') {
      samples = take(Int16Array, n * 3);
      continue;
    }
    const p = take(Int16Array, n * 8),
      index = take(Uint16Array, m);
    if (type !== 'stem') continue;
    trunk.index = Array.from(index);
    for (let i = 0; i < p.length; i += 8) {
      for (let j = 0; j < 3; j++) {
        trunk.position.push(p[i + j] / 6000);
        trunk.normal.push(p[i + j + 3] / 30000);
      }
      if (p[i + 1] > 4000) anchors.push(V(p[i] / 6000, p[i + 1] / 6000, p[i + 2] / 6000));
      trunk.uv.push(p[i + 6] / 2048, 1 - p[i + 7] / 2048);
    }
  }
  const parts = { stem: geometry(trunk), ...grow(samples, anchors, name === 'canopy') };
  return Object.entries(parts).map(([type, geometry]) => {
    const leaves = type === 'leaves',
      id = name + '-' + (type === 'stem' ? 'trunk' : type);
    const tex = leaves ? 'sapling-leaves' : id;
    const material = new T.MeshStandardMaterial({
      map: tiles[tex] ?? null,
      alphaMap: leaves ? (tiles[tex + '-alpha'] ?? null) : null,
      alphaTest: leaves ? 0.35 : 0,
      alphaToCoverage: leaves,
      normalMap: tiles[tex + '-n'] || (!leaves && tiles['bark-n']) || null,
      normalScale: new T.Vector2().setScalar(type === 'stem' ? 0.92 : leaves ? 0.63 : 0.42),
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.92,
      color: leaves
        ? name === 'canopy'
          ? new T.Color(0.73, 0.91, 1.01)
          : new T.Color(0.77, 0.85, 0.79)
        : new T.Color(0.94, 0.945, 0.88),
    });
    material.name = id;
    const depth = new T.MeshDepthMaterial({
      depthPacking: T.RGBADepthPacking,
      side: T.DoubleSide,
      alphaMap: material.alphaMap,
      alphaTest: material.alphaTest,
    });
    for (const m of [material, depth]) {
      m.onBeforeCompile = (shader) => treeMotion(shader, leaves, m === depth, type === 'stem');
      m.customProgramCacheKey = () => id + (m === depth ? '-wind' : '');
    }
    return { geometry, material, depth };
  });
}
export function addTree(x, y, z, h, index = 0, ground = null) {
  const name = index % 2 && tiles.sapling ? 'sapling' : 'canopy';
  if (!tiles[name]) return [];
  const meshes = [],
    model = libraries[name] ?? (libraries[name] = library(name));
  const scale = h / (name === 'canopy' ? 4.54 : 5.02),
    // Face the open side of the two east-bank crowns towards the terrace
    // and the low southern sapling away from the steep bank.
    clearance = ground ? ({ 0: 0.39, 2: 0.78, 11: 1.17 }[index] ?? 0) : 0,
    rot = index * 2.412 + clearance;
  const lateral =
    (ground && index === 0 ? 0.949 : 1) *
    scale *
    (name === 'canopy' ? 1.16 : 0.91) *
    (1 + 0.11 * Math.sin(index * 5.12 + 1.81));
  for (const { geometry, material, depth } of model) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y - 0.113, z);
    mesh.scale.set(lateral, scale, lateral * (0.93 + 0.16 * Math.sin(index * 1.91)));
    mesh.rotation.y = rot;
    if (material.name.endsWith('-trunk'))
      mesh.geometry = rootedTrunk(geometry, mesh, ground, index, name === 'canopy');
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    meshes.push(mesh);
  }
  vegetationDamage(scene).add({x,y,z,h,pose:fallMeshes(meshes)});
  return meshes;
}
