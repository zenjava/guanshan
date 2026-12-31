import {vegetationDamage} from '../application/vegetation-damage.js';
import {fallMeshes} from './plant-fall.js';
import {recordPlant,samplePlant} from '../../../features/gallery/domain/catalogue.js';
import * as T from 'three';
import { protectRideView } from '../../../features/rides/rendering/rides-view.js';
import { scene, V, tau } from '../../graphics/model.js';
import { tiles } from '../../graphics/surfaces.js';
import {leafCoverage,leafRelief} from './plant-optics.js';
import { air, gustGLSL, wetnessGLSL } from '../../weather/application/weather.js';

// Approximate silhouettes seen in elevation.jpg and 3-8.jpg. Leave the
// centreline behind the courtyard open. Heights include the leading shoot.
const pines = [
  [-14.25, 19.5, 8.91],
  [-4.5, 20.89, 8.68],
  [-7.26, 21.2, 5.78],
  [3.95, 23, 4.93],
];
const firs = [
  [-18.8, -30.5, 10.1],
  [29.5, -34.4, 12.3],
  [-12.8, -44.9, 13.8],
  [8.3, -36, 9.6],
  [14.7, -29, 11.5],
  [20.9, -38.8, 14.6],
  [27.6, -51, 10.6],
];

const parts = () => ({ position: [], color: [], normal: [], uv: [], flex: [], index: [] });
const up = V(0, 1, 0),
  east = V(1, 0, 0);
const side = (d) =>
  V()
    .crossVectors(d, Math.abs(d.y) > 0.92 ? east : up)
    .normalize();
function vertex(batch, p, n, c, u, v, w = 0) {
  batch.position.push(p.x, p.y, p.z);
  batch.normal.push(n.x, n.y, n.z);
  batch.color.push(c.x, c.y, c.z);
  batch.uv.push(u, v);
  batch.flex.push(w);
}
function quad(batch, a, b, c, d) {
  batch.index.push(a, b, c, a, c, d);
}

// Parallel transport keeps the grain continuous along the leaning trunk,
// curved limbs, secondary shoots and the finer terminal twigs.
function limb(batch, path, radius, tip, sides, tone, phase) {
  let tangent = side(path[1].clone().sub(path[0]).normalize()),
    v = phase;
  for (let j = 0; j < path.length; j++) {
    const p = path[j],
      t = j / (path.length - 1),
      r = radius + (tip - radius) * t;
    const d = path[Math.min(path.length - 1, j + 1)]
      .clone()
      .sub(path[Math.max(0, j - 1)])
      .normalize();
    tangent.addScaledVector(d, -d.dot(tangent)).normalize();
    if (j) v += p.distanceTo(path[j - 1]) * 1.2;
    const atGround = 1 - T.MathUtils.smoothstep(p.y, -0.12, 0.69);
    const c = V(0.96 - 0.18 * atGround, 0.97 - 0.067 * atGround, 1.018 - 0.21 * atGround).multiplyScalar(
      tone * (0.69 + 0.31 * t),
    );
    for (let i = 0; i <= sides; i++) {
      const a = (i * tau) / sides,
        n = tangent.clone().applyAxisAngle(d, a);
      const fluting = 1 + atGround * (0.159 + 0.144 * Math.sin(6 * a + 0.21));
      const size = r * fluting * (1 + 0.065 * Math.cos(3 * a + phase * 7 + t * 4));
      const k = batch.flex.length;
      vertex(
        batch,
        p.clone().addScaledVector(n, size),
        n,
        c,
        phase + (i / sides) * Math.min(1, radius * 8),
        v,
      );
      if (i && j) quad(batch, k - sides - 2, k - sides - 1, k, k - 1);
    }
  }
}

// Poly Haven pine_tree_01, first spray only. Follow its stem, with a
// narrowing UV window at the base to exclude adjoining atlas islands.
const sprayUV = [
  [139, 448, 29],
  [137, 330, 73],
  [130, 221, 94],
  [124, 99, 96],
  [122, 33, 78],
];
function spray(batch, a, axis, len, roll, shade, fir, curve) {
  const i = batch.flex.length;
  const wing = side(axis).applyAxisAngle(axis, roll);
  const n = V().crossVectors(wing, axis).normalize();
  const light = V(fir ? 0.45 : 1.23, fir ? 1.1 : 2.1, fir ? 0.81 : 0.73);
  for (let row = 0; row < sprayUV.length; row++) {
    const [x, y, w] = sprayUV[row],
      t = (448 - y) / 415;
    const center = a
      .clone()
      .addScaledVector(axis, len * t)
      .addScaledVector(up, len * t * t * curve);
    const edge = wing.clone().applyAxisAngle(axis, t * curve * 1.75);
    const c = light.clone().multiplyScalar(shade * (0.65 + 0.56 * t));
    for (const s of [-1, 1]) {
      const p = center.clone().addScaledVector(edge, ((s * len * w) / 415) * (fir ? 1.19 : 1.13));
      const normal = n
        .clone()
        .addScaledVector(edge, 0.46 * s)
        .addScaledVector(axis, 0.42 * t)
        .normalize();
      vertex(batch, p, normal, c, (x + s * w) / 1024, 1 - y / 1024, 0.013 * t);
    }
    if (row) {
      const k = i + row * 2;
      quad(batch, k - 2, k - 1, k + 1, k);
    }
  }
}

// Actual geometry at the ends of the branchlets. Pine fascicles split in
// pairs, fir leaves are shorter, flatter and alternate along two ranks.
function needles(batch, a, tip, shade, fir, angle) {
  const d = tip.clone().sub(a).normalize(),
    e = side(d).applyAxisAngle(d, angle);
  const count = fir ? 14 : 9;
  for (let i = 0; i < count; i++) {
    const t = (i + 1) / (count + 1);
    const root = a.clone().lerp(tip, t);
    const fan = e.clone().applyAxisAngle(d, fir ? (i % 2) * Math.PI + 0.23 * Math.cos(i * 2.6) : i * 2.4);
    const len = (fir ? 0.074 : 0.155) * (1 + 0.22 * Math.cos(i * 4 + angle));
    const normal = V().crossVectors(d, fan).normalize();
    const c = V(fir ? 0.53 : 0.96, fir ? 1.28 : 1.86, fir ? 0.81 : 0.62).multiplyScalar(shade);
    for (let j = 0; j < (fir ? 1 : 2); j++) {
      const end = root
        .clone()
        .addScaledVector(d, len * (0.62 + 0.4 * t))
        .addScaledVector(fan, len * (fir ? 0.94 : 0.74 - j * 0.17))
        .addScaledVector(normal, j * len * 0.19);
      // A pine pair shares its sheath. Span the true width perpendicular
      // to the blade and roll the normals across it; the former fixed span
      // could line up with a blade and collapse its silhouette entirely.
      const tangent = end.clone().sub(root).normalize();
      const span = normal.clone().applyAxisAngle(tangent, (fir ? .19 : .48) * Math.sin(i * 2.38 + j + angle));
      const section = span.clone().cross(tangent).normalize();
      const baseNormal = section.clone().addScaledVector(span, -.74).normalize();
      const rimNormal = section.clone().addScaledVector(span, .74).normalize();
      const width = fir ? .0069 : .0029;
      const butt = c.clone().multiplyScalar(.77+.12*t);
      const young = c.clone().multiplyScalar(1.05+.23*t);
      young.x*=1.13;
      const k = batch.flex.length;
      // Solid green section of the same scan for the little tapered needles.
      vertex(batch, root.clone().addScaledVector(span,-width*.5), baseNormal, butt, 132 / 1024, 1 - 117 / 1024);
      vertex(
        batch,
        root.clone().addScaledVector(span,width*.5),
        rimNormal,
        butt,
        133 / 1024,
        1 - 117 / 1024,
      );
      vertex(batch, end, section, young, 132 / 1024, 1 - 115 / 1024, 0.005);
      batch.index.push(k, k + 1, k + 2);
    }
  }
}

// Overlapping woody scales spiral around a tapered core. Keep them in the
// existing bark batch so they follow the same parent branch in the wind.
function strobilus(batch,origin,twig,phase,fir,shade){
  const len=(fir?.065:.113)*(.96+.19*Math.cos(phase));
  const axis=twig.clone().multiplyScalar(.49).addScaledVector(up,fir?1:-1).normalize();
  const tangent=side(axis),base=origin.clone().addScaledVector(axis,.014);
  const radius=len*(fir?.325:.242);
  limb(batch,[origin,base,base.clone().addScaledVector(axis,.46*len),base.clone().addScaledVector(axis,len)],radius*.53,.0024,6,shade*.78,phase);
  const n=fir?22:38;
  for(let k=0;k<n;k++){
    const t=(k+.5)/n,a=phase+2.399963*k;
    const outward=tangent.clone().applyAxisAngle(axis,a);
    const dir=axis.clone().cross(outward);
    const normal=outward.clone().addScaledVector(axis,.4*t-.17).normalize();
    const r=radius*(.29+.74*Math.sin(Math.PI*t)**.58)*(1+.071*Math.cos(7.3*k));
    const center=base.clone().addScaledVector(axis,t*len);
    const rgb=V(1.68,1.06,.54).multiplyScalar(shade*(.87+.32*Math.cos(5.1*k)));
    function scale(x,y,z,value){
      const p=center.clone().addScaledVector(dir,x*r).addScaledVector(axis,y*len).addScaledVector(outward,z*r);
      vertex(batch,p,normal,rgb.clone().multiplyScalar(value),phase+.021*x,.21+t*.113+y*.106);
    }
    const start=batch.flex.length;
    scale(0,-.108,.31,.41);scale(.53,.03,.87,.77);scale(.18,.112,1.11,1.37);
    scale(-.35,.094,1.03,1.18);scale(-.54,.012,.73,.57);
    batch.index.push(start,start+1,start+2,start,start+2,start+3,start,start+3,start+4);
  }
}

function grow(h, fir, seed) {
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const between = (a, b) => a + (b - a) * random();
  const wood = parts(),
    foliage = parts();
  const levels = fir ? 16 : Math.round(h * 1.38);
  const leader = h - (fir ? 0.49 : 0.61);
  const phase = random() * tau;
  const lean = between(0.011, 0.031) * h;
  const taper = fir ? 0.011 : 0.018;
  const trunk = [V(0, -0.45, 0), V()];
  for (let j = 0; j <= levels; j++) {
    const t = 0.17 + (0.83 * j) / levels;
    trunk.push(
      V(
        t * (lean * Math.cos(phase) + 0.075 * Math.sin(t * 8 + phase)),
        leader * t,
        t * (lean * Math.sin(phase) + 0.12 * Math.cos(t * 6)),
      ),
    );
  }
  limb(wood, trunk, h * taper, 0.012, 11, fir ? 0.6 : 0.96, random());
  const radius = h * between(fir ? 0.12 : 0.231, fir ? 0.152 : 0.273);
  for (let j = 0; j < levels; j++) {
    const t = j / levels,
      branches = fir ? 5 : Math.floor(between(4, 7));
    const ring = phase + j * 2.4 + random();
    const spread = radius * Math.pow(1 - t, fir ? 0.72 : 0.67) * (0.86 + 0.17 * Math.sin(t * Math.PI * 1.5));
    for (let i = 0; i < branches; i++) {
      const theta = ring + (tau * i) / branches + between(-0.26, 0.26);
      const forward = V(Math.cos(theta), 0, Math.sin(theta)),
        across = side(forward);
      const start = trunk[j + 2].clone().lerp(trunk[j + 3], random() * 0.41);
      const length = spread * between(0.73, 1.25);
      const incline = fir ? between(-0.43, 0.14) + t * 0.43 : between(-0.16, 0.29) + t * 0.54;
      const count = 2 + Math.ceil(length * (fir ? 2.1 : 2.6));
      const bend = between(-0.16, 0.16),
        path = [start];
      for (let m = 1; m <= count; m++) {
        const u = m / count;
        const p = start
          .clone()
          .addScaledVector(forward, length * u)
          .addScaledVector(across, length * (bend * u * u + between(-0.026, 0.026)));
        p.y += length * u * (incline + (fir ? -0.12 : 0.22) * u * u) + between(-0.043, 0.043);
        path.push(p);
      }
      limb(wood, path, 0.009 + length * 0.014, 0.004, 5, 0.86, random());
      for (let m = 1; m <= count; m++) {
        const u = m / count;
        const p = path[m];
        const sign = m % 2 ? 1 : -1;
        const q = p
          .clone()
          .addScaledVector(forward, between(0.13, 0.31))
          .addScaledVector(across, sign * between(0.11, 0.35) * (m === count ? 0.3 : 1));
        q.y += fir ? between(-0.18, 0.08) : between(0.09, 0.38);
        const d = q.clone().sub(p).normalize();
        const shade = between(0.75, 1.24) * (0.54 + 0.24 * t + 0.31 * u);
        limb(wood, [p, q], 0.009, 0.0035, 3, shade, random());
        const shoots = fir ? 5 : 6;
        const roll = random() * tau;
        for (let s = 0; s < shoots; s++) {
          const axis = d.clone().addScaledVector(across, (s % 2 ? 1 : -1) * between(0.27, 1.12));
          axis.y += fir ? between(-0.61, 0.52) : between(0.04, 0.87);
          const stem = p.clone().lerp(q, (s + 1) / shoots);
          const size = between(0.34, 0.65) * (fir ? 1.54 - t * 0.46 : 1.14 - t * 0.18);
          spray(
            foliage,
            stem,
            axis.normalize(),
            size,
            roll + s * 2.39,
            shade * between(0.78, 1.17),
            fir,
            fir ? -0.17 : between(0.04, 0.24),
          );
        }
        if (u > 0.77 || !fir) needles(foliage, p, q, shade, fir, roll);
        if(m===count && (i+2*j)%7===1 && t<.8){
          strobilus(wood,p.clone().lerp(q,.76),d,roll,fir,shade);
        }
      }
    }
  }
  for (let i = 0; i < 13; i++) {
    const axis = V(0.54 * Math.cos(i * 2.4), 1, 0.54 * Math.sin(i * 2.4)).normalize();
    const origin = trunk
      .at(-1)
      .clone()
      .lerp(trunk.at(-2), i * 0.072);
    spray(foliage, origin, axis, between(0.4, 0.62), i * 2.4, 1.12, fir, 0.11);
  }
  return [wood, foliage];
}
function materials(leaf) {
  const key = leaf ? 'pine_tree_01' : 'bark';
  const surface = new T.MeshStandardMaterial({
    name: leaf ? 'conifer-sprays' : 'conifer-trunk',
    map: tiles[key],
    normalMap: tiles[key + '-n'],
    normalScale: new T.Vector2().setScalar(leaf ? 0.46 : 0.83),
    vertexColors: true,
    roughness: leaf ? 0.645 : 0.97,
    alphaMap: leaf ? tiles[key + '-alpha'] : null,
    alphaTest: leaf ? 0.24 : 0,
    side: leaf ? T.DoubleSide : T.FrontSide,
  });
  surface.alphaToCoverage = leaf;
  const depth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    alphaMap: surface.alphaMap,
    alphaTest: surface.alphaTest,
    side: surface.side,
  });
  for (const mat of [surface, depth]) {
    mat.customProgramCacheKey = () => 'conifer-v1-' + leaf + '-' + (mat === depth);
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, air);
      shader.vertexShader =
        gustGLSL +
        'attribute float flex; varying vec3 vPlant;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
      #include <begin_vertex>
      vPlant=(modelMatrix*vec4(position,1.)).xyz;
      transformed+=flutter(vPlant, .093*smoothstep(0.,10.,position.y), flex);
    `,
        );
      if (mat === depth) return;
      if (leaf){
        leafCoverage(shader,true);
        leafRelief(shader,'.00039*diffuseColor.g*(gl_FrontFacing?1.:-1.)');
      }else leafRelief(shader,'.0027*clamp(dot(diffuseColor.rgb,vec3(.41,.51,.08)),0.,.54)');
      protectRideView(shader);
      shader.fragmentShader =
        wetnessGLSL +
        'varying vec3 vPlant; uniform float uWet, uSunPower; uniform vec3 uLight;\n' +
        shader.fragmentShader
          .replace(
            '#include <roughnessmap_fragment>',
            `
       #include <roughnessmap_fragment>
       float moisture=surfaceWater(vPlant,uWet);
       roughnessFactor*=1.-.39*moisture;
       diffuseColor.rgb*=1.-.22*moisture;
     `,
          )
          .replace(
            '#include <aomap_fragment>',
            `
       #include <aomap_fragment>
       float sunlit=cloudTransmission(vPlant);
       reflectedLight.directDiffuse*=sunlit;
       reflectedLight.directSpecular*=sunlit;
       ${
         leaf
           ? `float back=pow(max(dot(normalize(vPlant-cameraPosition),uLight),0.),3.);
       float needleEdge=max(0.,dot(-normal,(viewMatrix*vec4(uLight,0.)).xyz));
       reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.07,1.,.61)*(.084+.39*back+.26*needleEdge)*uSunPower*sunlit;
       reflectedLight.directSpecular*=.62+.39*moisture;`
           : ''
       }
     `,
          );
    };
  }
  return { surface, depth };
}
// Flaring buttresses lie just above the bank, then taper into the soil.
// A fixed progression is independent of the crown generator's random stream.
function roots(wood, ground, x, y, z, h, index) {
  const radius = h * (index < pines.length ? 0.018 : 0.011);
  for (let j = 0; j < 6; j++) {
    const a = index * 3.29 + j * 1.048 + 0.22 * Math.sin(j + index);
    const dir = V(Math.cos(a), 0, Math.sin(a));
    const extent = radius * (3.06 + 1.68 * Math.cos(3.74 * j + 2 * index));
    const side = V(-dir.z, 0, dir.x);
    const path = [];
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const q = dir
        .clone()
        .multiplyScalar(radius * 0.58 + t * extent)
        .addScaledVector(side, radius * 0.55 * Math.sin(Math.PI * t));
      q.y = ground(x + q.x, z + q.z) - y + 1.43 * radius * (1 - t) ** 8 - 0.062 * t * t - 0.012;
      path.push(q);
    }
    limb(wood, path, radius * 0.423, 0.008, 7, 0.843, (j * 0.37 + index * 0.67) % 1);
  }
}
export function conifers(ground) {
  const sets = [materials(false), materials(true)],
    trees = [];
  for (const [i, [x, z, h]] of [...pines, ...firs].entries()) {
    const data = grow(h, i >= pines.length, 49387 + i * 4331);
    const y = ground(x, z);
    const kind=i<pines.length?'pine':'fir';
    recordPlant(kind);samplePlant(kind,x,y,z,h);
    roots(data[0], ground, x, y, z, h, i);
    const start=trees.length;
    for (const [n, batch] of data.entries()) {
      const geometry = new T.BufferGeometry();
      for (const [key, size] of [
        ['position', 3],
        ['normal', 3],
        ['color', 3],
        ['uv', 2],
        ['flex', 1],
      ])
        geometry.setAttribute(key, new T.Float32BufferAttribute(batch[key], size));
      geometry.setIndex(batch.index);
      geometry.computeBoundingSphere();
      geometry.boundingSphere.radius += 0.74;
      const mesh = new T.Mesh(geometry, sets[n].surface);
      mesh.customDepthMaterial = sets[n].depth;
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
      trees.push(mesh);
    }
    vegetationDamage(scene).add({x,y,z,h,pose:fallMeshes(trees.slice(start))});
  }
  return trees;
}
