import * as T from 'three';
import { air, gustGLSL, wetnessGLSL } from '../../weather/application/weather.js';
import { floretAtlas } from './canola-florets.js';
import {leafRelief} from './plant-optics.js';

const { sin, cos, PI } = Math;
const V = (...xyz) => new T.Vector3(...xyz);
const radial = (a, r, y = 0) => V(cos(a) * r, y, sin(a) * r);
const tau = 2 * PI, turn = 2.399963;

// A single indexed botanical mesh per resolution. Dimensions are relative
// to the height of the terminal raceme. Material coordinates describe the
// midrib, blade length and tissue (stem, leaf, petal or distant spray).
export function canolaPlant(level) {
  const positions = [], colors = [], organs = [], indices = [];
  const paint = new T.Color();
  function point(p, color, light = 1, kind = 0, u = 0, v = 0) {
    positions.push(p.x, p.y, p.z);
    paint.setHex(color);
    colors.push(paint.r * light, paint.g * light, paint.b * light);
    organs.push(u, v, kind);
    return positions.length / 3 - 1;
  }
  const tri = (a, b, c) => indices.push(a, b, c);
  const quad = (a, b, c, d) => indices.push(a, b, c, a, c, d);
  const detail = level === 0;
  let specimen;
  function tube(a, b, r, top, base, tip = base, count = detail ? 5 : 3) {
    const axis = b.clone().sub(a).normalize();
    const x = axis.clone().cross(Math.abs(axis.x) > 0.87 ? V(0, 0, 1) : V(1, 0, 0)).normalize();
    const z = axis.clone().cross(x);
    const start = positions.length / 3;
    for (let i = 0; i < count; i++) {
      const t = i * tau / count;
      const d = x.clone().multiplyScalar(cos(t)).addScaledVector(z, sin(t));
      const side = 0.92 + 0.11 * sin(2.2 * i + b.y);
      point(a.clone().addScaledVector(d, r), base, side);
      point(b.clone().addScaledVector(d, top), tip, side);
      const j = start + 2 * i, k = start + 2 * ((i + 1) % count);
      quad(j, k, k + 1, j + 1);
    }
  }
  const stalk = t => V(0.015 * sin(t * 5.8) + 0.04 * t * t, t, 0.027 * sin(3.9 * t) - 0.013 * t);
  function leaf(o, angle, size, age) {
    const divisions = detail ? 9 : level === 1 ? 4 : 2;
    const start = positions.length / 3;
    const color = age > 0.78 ? 0x497540 : age > 0.44 ? 0x427b50 : 0x548e48;
    for (let i = 0; i <= divisions; i++) {
      const t = i / divisions;
      const radius = size * t * (0.68 + 0.33 * age);
      const lift = size * (t * (0.81 - 0.61 * age) + 0.276 * sin(t * PI) - age * 0.39 * t * t);
      const middle = o.clone().add(radial(angle + 0.17 * sin(2.68 * t + angle), radius, lift));
      const outline = 0.019 + (0.19 + 0.087 * age) * sin(PI * t) ** 0.64 *
        (0.54 + 0.84 * t + 0.16 * sin(22 * t + angle));
      for (let s = -1; s <= 1; s++) {
        const width = outline * size * s;
        const wave = sin(14 * t + 1.65 * s + angle) * 0.13 + 0.33 * sin(angle + t * 3.7);
        const p = middle.clone().add(radial(angle + PI / 2, width, width * (wave + 0.27 * s)));
        point(p, color, 0.49 + 0.33 * t + 0.14 * (1 - age) + 0.06 * s, 1, s, t);
      }
      if (!i) continue;
      const j = start + 3 * i;
      quad(j - 3, j - 2, j + 1, j);
      quad(j - 2, j - 1, j + 2, j + 1);
    }
  }

  // Clavate folded petals, tightly waisted at the claw with a broader,
  // rounded blade. Each flower has its own normal and rotation on the stem.
  function flower(o, a, scale, tilt, spin, light, top) {
    const normal = radial(a, sin(tilt), cos(tilt));
    if (top) specimen = { origin:o, normal, scale };
    const side = radial(a + PI / 2, 1);
    const along = side.clone().cross(normal);
    const offset = (angle, r, h) => o.clone().addScaledVector(side, cos(angle) * r)
      .addScaledVector(along, sin(angle) * r).addScaledVector(normal, h);
    const centre = point(o, 0xf2ad06, light, 2);
    for (let k = 0; k < 4; k++) {
      const angle = spin + k * PI / 2 + 0.073 * sin(k * 3.85 + a);
      const length = scale * (1 + 0.088 * sin(k * 2 + a));
      const tiltBias = .082 * sin(a + k);
      const width = 1 + .083 * cos(3.17 * a + k);
      const axis = offset(angle, 1, 0).sub(o);
      const across = normal.clone().cross(axis);
      const petal = (t, w, h, c) => point(o.clone()
        .addScaledVector(axis, length * t).addScaledVector(across, length * w * width)
        .addScaledVector(normal, length * (h + tiltBias * t)), c, light, 2, 2 * w, t);
      if (top) {
        // Keep the four lobes of the terminal flower curved even in profile.
        // Only this floret of the closest LOD needs a continuous claw and lip.
        const rows = [
          [0,.044,0,0xd98b05],[.18,.13,.105,0xefa403],[.36,.32,.154,0xffbd04],
          [.58,.46,.182,0xffd60b],[.77,.471,.162,0xffde1c],
          [.935,.39,.149,0xffe433],[1.06,.256,.19,0xffee62]
        ];
        for(let row=0;row<rows.length;row++){
          const [t,span,h,color]=rows[row];
          for(let j=0;j<5;j++){
            const u=.5*j-1;
            const cup=.47*span*span*u*u+.045*sin(2*k+5*t)*u*t;
            const fold=.025*cos(8*u+a+1.4*k)*t*t;
            const vertex=petal(t,u*span,h+cup+fold,color);
            if(row&&j)quad(vertex-6,vertex-1,vertex,vertex-5);
          }
        }
      } else if (detail) {
        const mid = petal(0.655, 0, 0.178, 0xffd405);
        const rim = [
          centre, petal(0.33, -0.239, 0.175, 0xffbe08),
          petal(0.63, -0.483, 0.312, 0xffda02), petal(0.91, -0.412, 0.357, 0xffe32a),
          petal(1.074, -0.184, 0.271, 0xffea43), petal(1.078, 0.195, 0.259, 0xffe939),
          petal(0.906, 0.431, 0.287, 0xffe124), petal(0.627, 0.475, 0.345, 0xffda09),
          petal(0.351, 0.245, 0.193, 0xffbc09)
        ];
        for (let i = 0; i < rim.length; i++) tri(mid, rim[i], rim[(i + 1) % rim.length]);
      } else if (level === 1) {
        const p = petal(0.61, -0.49, 0.33, 0xffdc0b), q = petal(1.063, -0.429, 0.24, 0xffe339);
        const r = petal(1.069, 0.418, 0.244, 0xffe11c), s = petal(0.61, 0.47, 0.303, 0xffd702);
        tri(centre, p, q); tri(centre, q, r); tri(centre, r, s);
      } else {
        tri(centre, petal(1.074, -0.76, 0.23, 0xffe51a), petal(1.074, 0.76, 0.3, 0xffde12));
      }
    }
    if (!detail) {
      if (level === 1) tube(o, offset(spin, 0, scale * 0.284), 0.0031, 0.0021, 0xe0880a, 0xffd642, 3);
      return;
    }
    // Four taller filaments and two shorter ones surround the pistil.
    for (let k = 0; k < 6; k++) {
      const angle = spin + tau * k / 6 + .084*sin(a+5*k);
      const h = ((k % 3 === 0 ? 0.298 : 0.402)+.032*cos(k*2.1+a)) * scale;
      const r = ((k % 3 === 0 ? 0.223 : 0.162)+.015*sin(k*5-a)) * scale;
      const tip = offset(angle, r, h);
      const base = offset(angle, 0.094 * scale, 0.039 * scale);
      tube(base, tip, 0.00046, 0.00037, 0xffdb47, 0xfff28a, 3);
      if(top){
        // Paired, longitudinal pollen sacs touch the tip of the filament.
        for(const sign of [-1,1]){
          const az=angle+sign*.084, d=r+sign*.00013;
          const low=point(offset(az,d,h-.00082),0xc77a06,light);
          point(offset(az-.082,d,h+.00053),0xe59602,light);
          point(offset(az,d+.00046,h+.00074),0xffba0a,light);
          point(offset(az+.082,d,h+.00059),0xdd9201,light);
          point(offset(az,d-.00039,h+.00054),0xffcb18,light);
          point(offset(az,d+.0003,h+.00183),0xffd728,light);
          for(let j=0;j<4;j++){
            const u=low+1+j,v=low+1+(j+1)%4;
            tri(low,u,v);tri(low+5,v,u);
          }
        }
        continue;
      }
      const v = point(offset(angle, r, h + 0.00235), 0xffbc0c, light);
      const p = point(offset(angle - 0.23, r, h + 0.0005), 0xec8c02, light);
      const q = point(offset(angle + 0.23, r, h + 0.0007), 0xffca13, light);
      const low = point(offset(angle, r, h - 0.00081), 0xd48703, light);
      quad(low, p, v, q);
    }
    const stigma=offset(spin,.017*scale,scale*.352);
    tube(o, stigma, 0.00129, 0.00077, 0x94a623, 0xced054, 4);
    if(top){
      const lip=offset(spin,.017*scale,scale*.384);
      tube(stigma,lip,.00075,.00104,0xcec542,0xf4da54,6);
      tube(lip,offset(spin,.017*scale,scale*.403),.00104,.00001,0xf4da54,0xfcea86,6);
    }
  }
  function bud(o, angle, size, age) {
    const joint = o.clone().add(radial(angle, 0.009 + 0.011 * age, 0.005 + 0.011 * age));
    const upper = joint.clone().add(radial(angle, 0.003, 1.87 * size));
    const top = upper.clone().add(radial(angle, 0.002, size * 1.32));
    const tip = age > 0.68 ? 0xe9d32e : 0xa5bd39;
    tube(o, joint, 0.00104, 0.00091, 0x7a9f35, 0x94ac33, 3);
    tube(joint, upper, size * 0.44, size, 0x5c8d36, 0x9dbb3e, 4);
    tube(upper, top, size, size * 0.16, 0x9eb835, tip, 4);
  }

  function raceme(o, angle, number) {
    const height = number ? 0.111 : 0.144;
    const bottom = o.clone().add(radial(angle, -0.025, -height));
    tube(bottom, o, 0.0034, 0.00182, 0x799d37, 0x9db142);
    const count = [10, 9, 7][level] + (number === 0 ? 2 : 0);
    for (let i = 0; i < count; i++) {
      const t = i / count, a = angle + i * turn;
      const joint = bottom.clone().lerp(o, t * 0.83 + 0.063);
      const r = (0.054 - 0.022 * t) * (1 + 0.129 * sin(4.97 * i + angle));
      const p = joint.clone().add(radial(a, r, 0.032 + 0.014 * t + 0.007 * cos(3 * angle + 1.74 * i)));
      if (level < 2) tube(joint, p, 0.00132, 0.00105, 0x93b536, 0xb9ba1f, 3);
      const radius = [0.0254, 0.0271, 0.0308][level] * (1 + 0.142 * sin(1.4 * i + angle) - 0.09 * t);
      flower(p,a,radius,1.14-.84*t+.23*cos(angle+i),angle+i*5.4,.81+t*.21,
        detail && number===0 && i===count-1);
    }
    if (detail) {
      for (let i = 0; i < 9; i++) {
        const t = i / 9;
        bud(o.clone().lerp(bottom, t * 0.22), i * turn + angle, 0.0041 + 0.0021 * t, t);
      }
      // Lower flower stalks are already developing narrow upright siliques.
      for (let i = 0; i < 3; i++) {
        const a = angle + 1.97 * i, p = bottom.clone().lerp(o, i * 0.062);
        const q = p.clone().add(radial(a, 0.043, 0.024));
        tube(p, q, 0.00145, 0.00125, 0x6f9f3c, 0x8fb64d, 3);
        tube(q, q.clone().add(radial(a, 0.034, 0.077)), 0.0027, 0.00043, 0x789a3c, 0xacba41, 4);
      }
    } else if (level === 1) {
      for (let i = 0; i < 3; i++) bud(o, i * turn + angle, 0.0051, i / 3);
    }
    return bottom;
  }

  // Five independent arching branches carry folded crowns at different
  // heights. Stem and crown silhouettes follow the holes between florets.
  // The geometry stays fixed in world space when the viewer circles it.
  function spray(k, angle, height) {
    const cluster = level > 3;
    const reach = k ? (cluster ? 0.153 : 0.176) - 0.01 * k : 0.003;
    const radius = (cluster ? 0.159 : 0.109) * (0.98 + 0.079 * sin(k * 7.31));
    const center = radial(angle, reach, height);
    const extension = radial(angle + 0.42, radius);
    const across = radial(angle + PI / 2 + 0.42, radius);
    const kind = cluster ? 5 : 3;
    const shade = 0.94 + 0.095 * sin(3.9 * k);
    // The fractional part identifies a side shoot without adding a vertex
    // attribute. Rounded tissue indices still address the same four columns.
    const blade = (p, x, y) => point(p, 0xffffff, shade, kind + (k % 4) / 16, x, y);
    const base = radial(angle, reach * (cluster ? 0.84 : 0.08), -0.035);
    // Lower leaves turn away from the axillary flowers. Twist the midrib
    // and cant the upper stalk while retaining the same four side triangles.
    const arc = sin(2.7 * k + 0.38), roll = cos(4.2 * k + 0.9);
    const foot = radial(angle + PI / 2 + 0.54 * arc, radius);
    const middle = center.clone().lerp(base, 0.47 + 0.059 * arc)
      .addScaledVector(extension, 0.19).addScaledVector(across, 0.26 * roll);
    const tip = center.clone().addScaledVector(extension, 0.17).addScaledVector(across, -0.095 * arc);
    tip.y += 0.104 + 0.017 * roll;
    const top = radial(angle + PI / 2 + 0.51 + 0.38 * roll, radius, 0.066 * arc);
    const left = blade(base.clone().addScaledVector(foot, -0.86), 0, 0);
    const right = blade(base.clone().addScaledVector(foot, 0.88), 1, 0);
    const a = blade(middle.clone().addScaledVector(across, -1.07), 0, 0.52);
    const b = blade(middle.clone().addScaledVector(across, 1.04), 1, 0.52);
    const c = blade(tip.clone().addScaledVector(top, -1.08), 0, 1);
    const d = blade(tip.clone().addScaledVector(top, 1.05), 1, 1);
    quad(left, right, b, a);
    quad(a, b, d, c);
    const petal = (x, z, y) => {
      const p = center.clone().addScaledVector(across, x).addScaledVector(extension, z);
      p.y += y;
      return point(p, 0xffffff, shade, kind + 1, 0.5 + x * 0.5, 0.5 + z * 0.5);
    };
    const apex = petal(0.19 * arc, 0.17 * roll, 0.025 + 0.017 * arc);
    const x = petal(-1, -1, -0.069 - 0.041 * arc), y = petal(-1, 1, -0.049 + 0.053 * roll);
    const z = petal(1, 1, -0.086 + 0.055 * arc), w = petal(1, -1, -0.059 - 0.045 * roll);
    tri(apex, x, y); tri(apex, y, z); tri(apex, z, w); tri(apex, w, x);
  }
  if (level < 3) {
    const segments = [8, 4, 2][level];
    for (let i = 0; i < segments; i++) {
      const u = i / segments, v = (i + 1) / segments;
      tube(stalk(i ? 0.87 * u : -0.065), stalk(0.87 * v), 0.0097 - 0.0061 * u,
        0.0097 - 0.0061 * v, 0x538340, 0x83ac41);
    }
    const leaves = [10, 7, 5][level];
    for (let i = 0; i < leaves; i++) {
      const a = i * turn, t = i / leaves;
      leaf(stalk(0.144 + 0.699 * t), a, (0.296 - 0.163 * t) * (0.91 + 0.107 * cos(2 * i)), 1 - t);
    }
    for (let k = 0; k < 5; k++) {
      const angle = 0.18 + k * turn, t = 0.392 + 0.083 * k;
      const height = k ? 0.833 + 0.03 * k + 0.035 * sin(k * 4.1) : 1;
      const o = k ? stalk(height).add(radial(angle, 0.168 - 0.011 * k)) : stalk(1);
      const end = raceme(o, angle, k);
      const a = stalk(t);
      if (!k) {
        tube(stalk(0.833), end, 0.00384, 0.00332, 0x73a337);
      } else if (level < 2) {
        const elbow = a.clone().lerp(end, 0.54).add(radial(angle, 0.026));
        tube(a, elbow, 0.0046, 0.0039, 0x5e9139, 0x78a040);
        tube(elbow, end, 0.0039, 0.00338, 0x78a040, 0x8aa63d);
        leaf(elbow, angle + 0.39, 0.119, 0.19);
      } else tube(a, end, 0.005, 0.004, 0x6d943c);
    }
  } else {
    for (let k = 0; k < 5; k++) {
      const angle = 0.18 + (level === 3 ? turn : PI / 2) * k + 0.29 * sin(2.7 * k);
      spray(k, angle, k ? 0.834 + 0.031 * k + 0.059 * sin(4.1 * k) : 1);
    }
  }
  const geo = new T.InstancedBufferGeometry();
  for (const [id, values] of [['position', positions], ['color', colors], ['organ', organs]]) {
    geo.setAttribute(id, new T.Float32BufferAttribute(values, 3));
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  if(specimen) geo.userData.specimen=specimen;
  return geo;
}

export function canolaMaterial() {
  const material = new T.MeshLambertMaterial({
    side: T.DoubleSide, vertexColors: true, fog: false, alphaToCoverage: true
  });
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
  const atlas = floretAtlas();
  const study = {value:new T.Vector4(0,0,0,0)};
  material.name = '油菜花 · 花瓣与蜡质叶';
  for (const m of [material, depth]) {
    m.customProgramCacheKey = () => 'canola-v4-' + (m === depth);
    m.onBeforeCompile = shader => {
      Object.assign(shader.uniforms,air,{uCanolaStudy:study});
      shader.vertexShader = gustGLSL + `
        uniform vec4 uCanolaStudy;
        attribute vec4 plantRoot, plantForm;
        attribute vec3 organ;
        varying vec3 tissue, flowerSite;
        varying vec4 variation;
      ` + shader.vertexShader
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          mat2 orient = mat2(plantForm.xy, -plantForm.y, plantForm.x);
          objectNormal.xz = orient * objectNormal.xz / dot(plantForm.xy, plantForm.xy);
          objectNormal.y /= plantRoot.w;
        `)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec3 origin = plantRoot.xyz;
          mat2 spin = mat2(plantForm.xy, -plantForm.y, plantForm.x);
          float tip = max(0., position.y);
          float flex = tip * tip;
          vec2 axis = spin * position.xz;
          vec3 rest = origin + vec3(axis.x, position.y * plantRoot.w, axis.y);
          rest.xz += flex * (plantForm.w - .5) * vec2(.073, -.054);
          tissue = organ;
          if (organ.z > 2.5) {
            float ripple = sin(rest.x * 8.3 + rest.z * 9.1 + plantForm.w * 2.);
            rest.y += flex * (.086 * ripple+.037*cos(origin.z*4.1+rest.x*6.3));
            // Keep the original blade coordinate for the silhouette, and
            // calculate the packed UV once per vertex, not per fragment.
            float column = floor(organ.z + .5);
            float slots = column == 3. ? 4. : column == 5. ? 2. : 1.;
            float slot = floor(plantForm.w * 17.) + floor(organ.z * 16. + .5);
            tissue.x = (.026 + .948 * organ.x + mod(slot, slots)) / slots;
          } else if(uCanolaStudy.w>0.) {
            // The inspecting lens follows most of one flowering stem's
            // sway. Its cast shadow uses exactly the same displacement.
            vec2 delta=origin.xz-uCanolaStudy.xz;
            flex*=1.-uCanolaStudy.w*(1.-smoothstep(.012,.186,dot(delta,delta)));
          }
          vec3 bend = flutter(rest, flex * .034, flex * .006);
          transformed = rest + bend;
          flowerSite = rest;
          variation = vec4(plantForm.zw, position.y, organ.x);
        `);
      // Keep the same rounded silhouette in sunlight and in the depth map.
      const petalEdge = `
        float petalShape(vec2 uv) {
          float x = abs(uv.x) * .5, t = uv.y;
          float width = .034 + .375 * smoothstep(.028, .662, t);
          float tip = max(.0, (t - .658) / .369);
          float edge = 1. - (x*x / (width*width) + tip*tip);
          float aa = clamp(.45 * fwidth(edge), .025, .58);
          return smoothstep(-aa, aa, edge);
        }
      `;
      if (m === depth) {
        shader.fragmentShader = 'varying vec3 tissue;\n' + petalEdge + shader.fragmentShader
          .replace('#include <alphatest_fragment>',
            'if (tissue.z > 1.5 && petalShape(tissue.xy) < .5) discard;');
        return;
      }
      shader.uniforms.floretAtlas = { value: atlas };
      shader.fragmentShader = wetnessGLSL + petalEdge + `
        uniform sampler2D floretAtlas;
        uniform vec3 uLight, uHorizon;
        uniform float uWet, uSunPower, uHazeDensity;
        varying vec3 tissue, flowerSite;
        varying vec4 variation;
      ` + shader.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float tall = variation.z;
          float petal = step(1.5, tissue.z);
          float blade = abs(tissue.x);
          float age = tissue.y;
          float wet = surfaceWater(flowerSite, uWet);
          float relief=0.;
          if (tissue.z > 2.5) {
            vec2 cell = vec2(floor(tissue.z + .5) - 3., step(.5, variation.y));
            vec2 uv = vec2(tissue.x, clamp(tissue.y, .026, .974));
            vec4 samplePlant = texture2D(floretAtlas, (cell + uv) * vec2(.25, .5), -.63);
            // Texture RGB is premultiplied by the generated alpha mip chain.
            // Keep isolated glints while suppressing the flat polygon rim.
            float rim = min(min(variation.w, 1.-variation.w), min(tissue.y, 1.-tissue.y));
            float density = samplePlant.a * smoothstep(.0, .104, rim);
            float feather=clamp(.4*fwidth(density),.045,.153);
            if (density < .033) discard;
            diffuseColor.a *= smoothstep(.163-feather, .439+feather, density);
            vec3 albedo = samplePlant.rgb / max(.104, samplePlant.a);
            petal = smoothstep(.79, 1.21, albedo.r / max(.026, albedo.g));
            diffuseColor.rgb *= albedo * mix(.87, 1.046, petal);
          } else if (tissue.z > 1.5) {
            float opacity = petalShape(tissue.xy);
            if (opacity < .035) discard;
            diffuseColor.a *= opacity;
            float pleat = sin(12. * tissue.x + 2.2 * age) + .42 * sin(27. * tissue.x - 1.1 * age);
            float fan=4.3*tissue.x/(.21+age)+.094*sin(11.*age+5.*tissue.x);
            float rib=abs(fract(fan+.5)-.5);
            float resolved=1.-smoothstep(.056,.56,fwidth(fan));
            float thread=(1.-smoothstep(.018,.099,rib))*resolved;
            float shoulder=smoothstep(.079,.52,age)*(1.-smoothstep(.79,1.047,age));
            diffuseColor.rgb *= 1. + (.035 * pleat-vec3(.039,.109,.13)*thread) * shoulder;
            diffuseColor.rgb *= mix(vec3(.916,.775,.639),vec3(1.,1.,1.1),smoothstep(.079,.53,age));
            relief=shoulder*(.000064*pleat+.000023*thread);
          } else if (tissue.z > .5) {
            float veinWidth = max(.022, .097 * (1. - age));
            float midrib = 1. - smoothstep(veinWidth * .4, veinWidth + min(.12, fwidth(blade)), blade);
            float arc = age - .157 * blade - .085 * blade * blade + .04 * sign(tissue.x);
            float veins = 1. - smoothstep(.016, .041 + min(.089, fwidth(arc)),
                abs(fract(arc * 6.73) - .5));
            diffuseColor.rgb += vec3(.137,.196,.086) * (midrib + .467 * veins * (1. - blade)) * (1. - age * .72);
            diffuseColor.rgb *= vec3(.876, 1.043, 1.35);
            relief=.00053*midrib+.000153*veins;
          }
          float tone = variation.x;
          diffuseColor.rgb *= mix(vec3(.65 + .26 * tone, .84 + .17 * tone, .91 + .21 * variation.y),
            vec3(.96 * tone, .95 * tone + .093 * (variation.y - .43), .72 + .53 * variation.y), petal);
          diffuseColor.rgb *= (1. - (.21 - .092 * petal) * wet);
        `)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          if (tissue.z > 2.5) {
            vec2 t = vec2(sin(dot(flowerSite, vec3(27.34, 21.71, 18.1))),
                          cos(dot(flowerSite, vec3(-9.82, 17.13, 31.83))));
            t *= mix(.67, .46, petal);
            normal = normalize(mat3(viewMatrix) * vec3(t.x, 1., t.y));
          }
        `)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          vec3 sunbeam = (viewMatrix * vec4(uLight, 0.)).xyz;
          float through = max(0., dot(-normal, sunbeam));
          float mist = pow(max(0., dot(-sunbeam, normalize(vViewPosition))), 4.);
          float cloud = cloudTransmission(flowerSite);
          float access = .38 + .62 * smoothstep(.13, .868, tall);
          float scatter = (.083 + .27 * petal + .39 * through + .28 * mist) * uSunPower;
          reflectedLight.directDiffuse *= cloud * access * (1. - .19 * petal);
          reflectedLight.indirectDiffuse *= access;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * cloud * access * scatter * vec3(1.,.98,.69);
        `)
        .replace('#include <fog_fragment>', `
          float haze = 1. - exp(-uHazeDensity * max(0., distance(flowerSite, cameraPosition) - 64.));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uHorizon * vec3(.76,.854,.91), haze);
        `);
      leafRelief(shader,'relief');
    };
  }
  return { material, depth, study };
}
