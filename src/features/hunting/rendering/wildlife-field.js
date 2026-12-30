import * as T from 'three';
import {recordPlant} from '../../gallery/domain/catalogue.js';
import {huntRadius,waterDistance,meadowHeight} from '../domain/wildlife-range.js';
import { tiles } from '../../../world/graphics/surfaces.js';
import { air, gustGLSL, wetnessGLSL } from '../../../world/weather/application/weather.js';

const { sin, cos, abs, hypot, max, min, PI } = Math;
// 复用山区地面精确的三角面。
// 局部材质叠加腐殖层、阴影和干斑，保持原有地面高度。
function floorLayer(parent, source, x, z) {
  const geo = source.geometry,
    src = geo.attributes.position.array,
    ix = geo.index.array;
  const p = [],
    uv = [],
    normals = [],
    alpha = [],
    tri = [],
    lookup = new Map();
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3;
    if (abs(src[a] - x) > huntRadius+26 || abs(src[a + 2] - z) > huntRadius+26) continue;
    for (let j = 0; j < 3; j++) {
      const k = ix[i + j];
      if (!lookup.has(k)) {
        lookup.set(k, p.length / 3);
        const q = 3 * k;
        p.push(src[q], src[q + 1], src[q + 2]);
        const dir = geo.attributes.normal;
        normals.push(dir.getX(k), dir.getY(k), dir.getZ(k));
        uv.push((src[q] - x) * 0.246, (src[q + 2] - z) * 0.246);
        alpha.push(1 - T.MathUtils.smoothstep(hypot(src[q] - x, src[q + 2] - z), huntRadius-5, huntRadius+12));
      }
      tri.push(lookup.get(k));
    }
  }
  const g = new T.BufferGeometry();
  g.setIndex(tri);
  for (const [key, data, item] of [
    ['position', p, 3],
    ['normal', normals, 3],
    ['uv', uv, 2],
    ['falloff', alpha, 1],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(data, item));
  const mat = new T.MeshStandardMaterial({
    map: tiles.grass,
    roughness: 0.96,
    transparent: true,
    side: T.DoubleSide,
    forceSinglePass: true,
    polygonOffset: true,
    polygonOffsetUnits: -1,
    polygonOffsetFactor: -0.75,
    depthWrite: false,
  });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, air, { earth: { value: tiles.soil }, lichen: { value: tiles.moss } });
    s.vertexShader =
      'attribute float falloff; varying float opacityAt; varying vec3 site;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nsite=position;opacityAt=falloff;',
      );
    s.fragmentShader =
      wetnessGLSL +
      `
    uniform sampler2D earth,lichen;
    varying float opacityAt;
    varying vec3 site;
    uniform float uWet;
  ` +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
    vec2 coords=site.xz;
    vec3 m=texture2D(lichen,coords*.069).rgb;
    vec3 soil=texture2D(earth,coords*.127).rgb;
    float bare=smoothstep(.15,.47,m.r*1.38+.21*m.g+.3*soil.r);
    vec3 leaf=diffuseColor.rgb;
    vec3 dry=vec3(1.13,.818,.52)*soil*(.69+1.1*leaf.r);
    vec3 green=vec3(.73,1.07,.413)*leaf*(.81+.92*m.g);
    vec3 c=(mix(green,dry,bare*.73)+vec3(.018,.023,.006))*vec3(.47,.615,.688);
    diffuseColor=vec4(c*(1.-.24*uWet),.85*opacityAt);
  `,
      );
  };
  const patch = new T.Mesh(g, mat);
  patch.name = '营地 · 林地腐殖层';
  patch.receiveShadow = true;
  patch.raycast = () => {};
  patch.renderOrder = -17;
  parent.add(patch);
}
// Keep a fixed planting plan. Only make the terrain-dependent buffers
// when the camera first approaches the glade.
function tuftPlan(x,z,random){
  const cells=new Map();
  let n=0;
  for(let i=0;i<21900;i++){
    const inner=i<5300,span=inner?40:2*huntRadius;
    const u=(random()-.5)*span,v=(random()-.5)*span,r=hypot(u,v);
    if(inner?r>19.4:r<19.4||r>huntRadius)continue;
    const X=x+u,Z=z+v;
    const clusters=.6+.28*sin(u*1.88+cos(1.748*v))+.32*cos(v*2.39+sin(2*u));
    if(clusters<(inner?.18:.42)||waterDistance(X,Z)<1.14)continue;
    const key=Math.floor(X/42)*1024+Math.floor(Z/42);
    if(!cells.has(key))cells.set(key,[]);
    const growth=inner?min(1,abs(u)*.53+.23):.95;
    const h=(.048+random()*.095)*growth*(.4+clusters);
    const rgb=random()>.8?0xc5a965:random()>.62?0x798432:0x667731;
    cells.get(key).push(X,Z,h,rgb,random()*2*PI,.45+random()*.54);n++;
  }
  recordPlant('hunt-grass',n);
  return cells;
}
function grass(parent, terrain, cell) {
  // 每簇草共享锥形网格。
  // 实例属性记录根部颜色、半径、朝向和原地形三角面的高度。
  const p = [],
    c = [],
    n = [],
    ix = [],
    lengths = [],
    sites = [],
    turns = [],
    tones = [];
  const tip = new T.Color(),
    stem = new T.Color();
  let seed = 70221;
  const vary = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let j = 0; j < 10; j++) {
    const a = j * 2.42,
      bend = a + (vary() - 0.5) * 0.65;
    const xx = cos(a) * vary(),
      zz = sin(a) * vary();
    const size = 0.63 + vary() * 0.72,
      w = 0.0021 + 0.0058 * vary();
    const dx = sin(bend) * w,
      dz = -cos(bend) * w;
    const bx = cos(bend) * size * (0.24 + 0.86 * vary()),
      bz = sin(bend) * size * (0.24 + 0.86 * vary());
    tip.setScalar(0.55 + vary() * 0.83);
    stem.copy(tip).multiplyScalar(0.28);
    const k = p.length / 3;
    p.push(
      xx * 0.13 - dx,
      0,
      zz * 0.13 - dz,
      xx * 0.13 + dx,
      0,
      zz * 0.13 + dz,
      xx * 0.13 + bx * 0.036 - dx * 0.55,
      size * 0.66,
      zz * 0.13 + bz * 0.036 - dz * 0.55,
      xx * 0.13 + bx * 0.036 + dx * 0.55,
      size * 0.66,
      zz * 0.13 + bz * 0.036 + dz * 0.55,
      xx * 0.13 + bx * 0.1,
      size,
      zz * 0.13 + bz * 0.1,
    );
    for (let l = 0; l < 5; l++) {
      const q = l < 2 ? stem : tip;
      c.push(q.r, q.g, q.b);
      n.push(cos(bend) * 0.56, 0.828, sin(bend) * 0.56);
    }
    lengths.push(0, 0, size * 0.38, size * 0.38, size);
    ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
  }
  const bounds = new T.Box3(),
    point = new T.Vector3();
  for (let i=0;i<cell.length;i+=6) {
    const X=cell[i],Z=cell[i+1],h=cell[i+2],fan=cell[i+4];
    const Y=terrain.ground(X,Z)-.013;
    tip.setHex(cell[i+3]).multiplyScalar(cell[i+5]);
    sites.push(X, Y, Z, h);
    turns.push(cos(fan), sin(fan));
    tones.push(tip.r, tip.g, tip.b);
    bounds.expandByPoint(point.set(X, Y, Z));
  }
  const g = new T.InstancedBufferGeometry();
  g.setIndex(ix);
  for (const [name, data, item] of [
    ['position', p, 3],
    ['normal', n, 3],
    ['color', c, 3],
    ['heightAlong', lengths, 1],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(data, item));
  for (const [name, data, item] of [
    ['baseTuft', sites, 4],
    ['bentAngle', turns, 2],
    ['tintTuft', tones, 3],
  ])
    g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(data), item));
  g.instanceCount = sites.length / 4;
  g.boundingSphere = bounds.expandByScalar(0.8).getBoundingSphere(new T.Sphere());
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: T.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, air);
    s.vertexShader =
      gustGLSL +
      `
    attribute float heightAlong;
    attribute vec4 baseTuft;
    attribute vec2 bentAngle;
    attribute vec3 tintTuft;
    vec2 turnTuft(vec2 u){
      return vec2(dot(u,vec2(bentAngle.x,-bentAngle.y)),dot(u,bentAngle.yx));
    }
   ` +
      s.vertexShader
        .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb*=tintTuft;')
        .replace(
          '#include <beginnormal_vertex>',
          '#include <beginnormal_vertex>\n objectNormal.xz=turnTuft(objectNormal.xz);',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
     transformed.xz=turnTuft(position.xz);
     transformed.y*=baseTuft.w;
     transformed+=baseTuft.xyz;
     float sway=heightAlong*baseTuft.w;
     transformed+=flutter(transformed,sway*.155,sway*.048);`,
        );
    s.fragmentShader =
      'uniform float uWet;\n' +
      s.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\n if(!gl_FrontFacing) normal=-normal;',
        )
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb*=1.-uWet*.21;');
  };
  const blades = new T.Mesh(g, mat);
  blades.name = '营地 · 风中草叶';
  blades.receiveShadow = true;
  blades.raycast = () => {};
  parent.add(blades);
  return blades;
}
function stones(parent, terrain, x, z, random) {
  const g = new T.IcosahedronGeometry(1, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i),
      b = p.getY(i),
      c = p.getZ(i),
      q = 0.938 + 0.19 * sin(a * 7.1 + b * 3.58) * cos(b * 7.89 - c * 6.4);
    p.setXYZ(i, a * q, b * q, c * q);
  }
  g.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({ map: tiles.rock, normalMap: tiles['rock-n'], roughness: 0.96 });
  const mesh = new T.InstancedMesh(g, mat, 86);
  let n = 0;
  const shape = new T.Object3D();
  for (let i = 0; i < 16; i++) {
    const ang = random() * PI * 2,
      rad = 9 + random() * 12;
    const X = x + rad * cos(ang),
      Z = z + rad * sin(ang);
    if (abs(X - x) < 2) continue;
    for (let j = 0; j <= 3; j++) {
      const u = X + random() * 1.8,
        v = Z + random() * 1.8,
        w = (0.175 + 0.38 * random()) * (j ? 0.45 : 1);
      shape.position.set(u, terrain.ground(u, v) - 0.056 * w, v);
      shape.rotation.set(random() * 1.32, random() * 6.28, random() * 0.27);
      shape.scale.set(w, 0.58 * w, 0.74 * w);
      shape.updateMatrix();
      mesh.setMatrixAt(n, shape.matrix);
      mesh.setColorAt(n, new T.Color(1.12, 1.26, 1.38).multiplyScalar(0.68 + 0.68 * random()));
      n++;
    }
  }
  mesh.count = n;
  mesh.name = '营地 · 林下风化石';
  mesh.receiveShadow = mesh.castShadow = true;
  parent.add(mesh);
}
export function fieldDetail(scene, terrain, x, z) {
  const hills = scene.getObjectByName('真实高程 · 观山村山脊与林地');
  if (!hills || !tiles.grass || !tiles.soil || !tiles.moss || !tiles.rock) return () => {};
  const root = new T.Group();
  root.name = '观山 · 林间空地';
  root.visible = false;
  scene.add(root);
  let built = false,
    seed = 11795;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  let plan;
  const grassTiles=[],y=meadowHeight(x,z);
  const prepare=()=>plan??=tuftPlan(x,z,random);
  function update(position) {
    const d = (x - position.x) ** 2 + (z - position.z) ** 2 + (y-position.y)**2;
    root.visible = d < (huntRadius+110)**2;
    if(!root.visible)return;
    if (!built && root.visible) {
      floorLayer(root, hills, x, z);
      for(const cell of prepare().values())grassTiles.push(grass(root,terrain,cell));
      plan.clear();
      stones(root, terrain, x, z, random);
      built = true;
    }
    for(const m of grassTiles){
      const b=m.geometry.boundingSphere;
      m.visible=position.distanceToSquared(b.center)<(b.radius+36)**2;
    }
  }
  update.prepare=prepare;
  return update;
}
