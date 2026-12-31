import slash from './art/slash.js';
import volley from './art/volley.js';
import heaven from './art/heaven.js';
import * as T from 'three';
import { forge } from '../../player/rendering/jian.js';
import { bladeCue, cueSnapshot, sampleCue } from '../application/timeline.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const { sin, cos, PI, max, min, hypot } = Math;
const ease = (n) => min(1, max(0, n));
const smooth = (n) => {
  const x = ease(n);
  return x * x * (3 - 2 * x);
};
const out = (n) => 1 - (1 - ease(n)) ** 3;
const random = (i) => {
  const x = sin(i * 157.79 + 8.01) * 2459.732;
  return x - Math.floor(x);
};
const mist = [0.067, 0.47, 1],
  jade = [0.064, 1, 0.75],
  gold = [1, 0.535, 0.117],
  amber = [1, 0.328, 0.052],
  white = [0.78, 1, 1];
const intervals = [null, [0.21, 0.74], [0.58, 1.15], [0.96, 1.98]];

// Stable, cast-relative phases. Replaying a paused strike must not move
// the glints or change the direction of individual impact fragments.
const seeds = Array.from({length:96},(_,i)=>{
  const a=i*2.39996323;
  return {x:sin(a),z:cos(a),u:random(i+3),v:random(i+101),w:random(i+211)};
});

// Use the original forged jian's actual facets, brass guard, incised fuller
// and jade fittings. Merge the decorative surfaces for one instanced draw.
function bladeBatch(count) {
  const source = forge(),
    positions = [],
    normals = [],
    tints = [];
  const colors = {
    c4d6d8: [0.22, 0.69, 0.79],
    334950: [0.055, 0.207, 0.25],
    f4f8f6: [1.23, 1.5, 1.63],
    '98fff0': [0.7, 2.55, 2.03],
    e5b35e: [1.56, 0.79, 0.18],
    '18574a': [0.048, 0.52, 0.46],
    '35190e': [0.12, 0.08, 0.052],
  };
  for (const part of source.children) {
    const g = part.geometry,
      p = g.getAttribute('position'),
      n = g.getAttribute('normal');
    const key = part.material.color.getHexString(),
      c = colors[key];
    // Omit the flexible silk tassel and small grip windings on these echoes.
    if (c)
      for (let i = 0; i < p.count; i += 3) {
        if (key === '18574a' && p.getZ(i) < -0.96 && p.getZ(i) > -1.445) continue;
        for (let k = i; k < i + 3; k++) {
          positions.push(p.getX(k), p.getY(k), p.getZ(k));
          normals.push(n.getX(k), n.getY(k), n.getZ(k));
          tints.push(c[0], c[1], c[2]);
        }
      }
    g.dispose();
    part.material.dispose();
  }
  const geometry = new T.BufferGeometry();
  for (const [name, array] of Object.entries({ position: positions, normal: normals, tint: tints }))
    geometry.setAttribute(name, new T.Float32BufferAttribute(array, 3));
  const energy=new T.InstancedBufferAttribute(new Float32Array(count*3),3);
  geometry.setAttribute('cue',energy.setUsage(T.DynamicDrawUsage));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      attribute vec3 tint;
      attribute vec3 cue;
      varying vec3 shade;
      varying float visibility;
      void main(){
        mat4 view=modelViewMatrix*instanceMatrix;
        vec3 n=normalize(mat3(view)*normal);
        vec4 p=view*vec4(position,1.);
        float rim=1.-abs(dot(n,normalize(-p.xyz)));
        float shine=pow(max(.0,dot(n,normalize(vec3(-.42,.55,.71)))),23.);
        float glint=.5+.5*cos(position.z*1.76-cue.x);
        float blade=smoothstep(-.91,-.61,position.z);
        vec3 metal=tint*(.53+.29*n.y+.12*n.z+rim*rim*.55);
        vec3 polish=mix(vec3(.53,.85,1.),vec3(1.,.86,.49),cue.z);
        shade=metal*mix(vec3(1.),vec3(1.38,1.04,.63),cue.z*blade)
          +polish*(shine*.60+pow(glint,10.)*blade*.84+.084*rim);
        visibility=cue.y*smoothstep(.28,.86,-p.z);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 shade;
      varying float visibility;
      void main(){
        gl_FragColor=vec4(shade,.98*visibility);
        #include <colorspace_fragment>
      }`,
  });
  const batch = new T.InstancedMesh(geometry, material, count);
  batch.name = '青锋 · 分光剑影';
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.frustumCulled = false;
  batch.renderOrder = 18;
  batch.count = 0;
  batch.visible = false;
  return batch;
}

// Camera-facing sparks and actual swept surfaces share a stream. A second
// UV band stores the two long boundaries of a ribbon in world space.
function auraBatch(capacity) {
  const geometry = new T.BufferGeometry(),
    indices = new Uint16Array(capacity * 3);
  const attr = (name, n) => {
    const a = new T.BufferAttribute(new Float32Array(capacity * n), n).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  const xyz = attr('position', 3),
    uv = attr('uv', 2),
    tint = attr('tint', 3);
  const index = new T.BufferAttribute(indices, 1).setUsage(T.DynamicDrawUsage);
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const material = new T.ShaderMaterial({
    transparent: true,
    toneMapped: false,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    side: T.DoubleSide,
    vertexShader: `
     attribute vec3 tint;
     varying vec3 energy;
     varying vec2 disc;
     void main(){
       vec4 p=modelViewMatrix*vec4(position,1.);
       energy=tint*smoothstep(.31,1.19,-p.z);disc=uv;
       gl_Position=projectionMatrix*p;
     }`,
    fragmentShader: `
     varying vec3 energy;
     varying vec2 disc;
     void main(){
       float peak=max(max(energy.r,energy.g),energy.b);
       // Keep the emissive weight independent of the output color space.
       // In particular sRGB conversion must not inflate dim trailing ends.
       vec3 hue=energy/max(peak,.001);
       float weight;
       if(disc.y>1.5){
         // A polished leading bevel, jade body and brush-like thinning tail.
         // Faint extinction keeps the body visible against daylight and snow.
         float s=disc.x,t=disc.y-2.;
         float f=s*7.-t*1.42+.22*sin(16.*t+3.2*s);
         float grain=.66+.19*sin(6.28*f)+.15*sin(13.3*f+5.*t);
         float body=pow(max(0.,1.-s),1.6)*(.46+.54*grain);
         float silk=exp(-s*s*95.);
         float rim=exp(-s*s*1900.);
         weight=min(.91,peak*(.49*body+.24*silk+.32*rim));
         gl_FragColor=vec4(mix(hue,vec3(.85,1.,1.),rim*.61),weight*.78);
       }else{
         float d2=dot(disc,disc);
         float soft=max(0.,1.-sqrt(d2));
         float glow=.27*soft*soft+exp(-d2*82.)*.32+exp(-d2*338.)*.65;
         weight=min(.97,peak*glow);
         gl_FragColor=vec4(hue,weight*.54);
       }
       #include <colorspace_fragment>
       gl_FragColor.rgb*=weight;
     }`,
  });
  material.forceSinglePass = true;
  const mesh = new T.Mesh(geometry, material);
  mesh.name = '流光 · 剑气与星阵';
  mesh.frustumCulled = false;
  mesh.renderOrder = 19;
  mesh.visible = false;
  const side = V(),
    view = V(),
    right = V(),
    up = V(),
    eye = V();
  const points = Array.from({ length: 98 }, () => V());
  let vertices = 0,
    used = 0;
  function open(camera) {
    vertices = used = 0;
    eye.copy(camera.position);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  }
  function put(x, y, z, u, v, c, s) {
    xyz.setXYZ(vertices, x, y, z);
    uv.setXY(vertices, u, v);
    tint.setXYZ(vertices, c[0] * s, c[1] * s, c[2] * s);
    vertices++;
  }
  function link() {
    const n = vertices - 4;
    indices[used++] = n;
    indices[used++] = n + 1;
    indices[used++] = n + 2;
    indices[used++] = n + 2;
    indices[used++] = n + 1;
    indices[used++] = n + 3;
  }
  function pair(p, d, c, intensity) {
    put(p.x - d.x, p.y - d.y, p.z - d.z, -1, 0, c, intensity);
    put(p.x + d.x, p.y + d.y, p.z + d.z, 1, 0, c, intensity);
  }
  function disc(p, r, c, s) {
    if (s <= 0.001 || r <= 0.0001 || vertices + 4 > capacity) return;
    for (let i = 0; i < 4; i++) {
      const x = (i & 1) * 2 - 1,
        y = (i & 2) - 1;
      put(
        p.x + r * (right.x * x + up.x * y),
        p.y + r * (right.y * x + up.y * y),
        p.z + r * (right.z * x + up.z * y),
        x,
        y,
        c,
        s,
      );
    }
    link();
  }
  function offset(a, b, p, w) {
    side.subVectors(b, a);
    view.subVectors(eye, p);
    side.cross(view);
    if (side.lengthSq() < 1e-10) side.copy(right);
    return side.setLength(w);
  }
  function line(a, b, w, c, s, end = s) {
    if ((s <= 0.001 && end <= 0.001) || vertices + 4 > capacity) return;
    offset(a, b, a, w);
    pair(a, side, c, s);
    pair(b, side, c, end);
    link();
  }
  function stroke(n, sample, w, c, s, taper = 0) {
    if (s <= 0.001 || vertices + 2 * (n + 1) > capacity) return;
    for (let i = 0; i <= n; i++) sample(i / n, points[i]);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        p = points[i];
      const u = taper === 1 ? sin(t * PI) : taper === 2 ? t : 1;
      offset(points[max(i - 1, 0)], points[min(i + 1, n)], p, w * (0.22 + 0.78 * u));
      pair(p, side, c, s * u);
      if (i) link();
    }
  }
  const inner=V(),outer=V();
  function sweep(n,sample,c,s){
    if(s<=.001||vertices+2*(n+1)>capacity)return;
    for(let i=0;i<=n;i++){
      const t=i/n;
      const weight=s*sample(t,inner,outer);
      put(inner.x,inner.y,inner.z,0,t+2,c,weight);
      put(outer.x,outer.y,outer.z,1,t+2,c,weight*.61);
      if(i)link();
    }
  }
  function close() {
    mesh.visible = used > 0;
    geometry.setDrawRange(0, used);
    if (!used) return;
    for (const a of [xyz, uv, tint, index]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, a === index ? used : vertices * a.itemSize);
      a.needsUpdate = true;
    }
  }
  return { mesh, open, disc, line, stroke, sweep, close };
}

export function createSwordArts({ scene, camera }) {
  const root = new T.Group(),
    aura = auraBatch(24576),
    blades = bladeBatch(42);
  const { disc, stroke, line, sweep } = aura;
  root.name = '仙剑 · 剑法';
  root.visible = false;
  root.add(blades, aura.mesh);
  scene.add(root);
  const A = V(),
    B = V(),
    C = V(),
    E = V(),
    F = V();
  const X = V(),
    Y = V(),
    Z = V(),
    handle = V(),
    scale = V(),
    matrix = new T.Matrix4();
  const energy=blades.geometry.getAttribute('cue');
  let casts = [],
    used = 0,
    current = null;
  function sword(tip, direction, size, roll, brightness = 1, heat=0) {
    if (brightness<.001||size < 0.001 || used >= blades.instanceMatrix.count || direction.lengthSq() < 1e-9) return;
    Z.copy(direction).normalize();
    Y.subVectors(camera.position, tip);
    X.crossVectors(Y, Z);
    if (X.lengthSq() < 1e-7) X.set(Z.z, 0, -Z.x);
    if (X.lengthSq() < 1e-7) X.set(1, 0, 0);
    X.normalize().applyAxisAngle(Z, roll);
    Y.crossVectors(Z, X);
    matrix.makeBasis(X, Y, Z).scale(scale.setScalar(size));
    matrix.setPosition(
      handle
        .copy(tip)
        .addScaledVector(Z, -1.842 * size)
        .addScaledVector(Y, 0.04 * size),
    );
    energy.setXYZ(used,current.t*16+roll*1.7,min(1,brightness*1.6),heat);
    blades.setMatrixAt(used++, matrix);
    handle.copy(tip).addScaledVector(Z, -2.65 * size);
    line(handle, tip, .34*size, heat>.5?gold:jade, .06*brightness, .31*brightness);
    disc(handle,.21*size,gold,.47*brightness);
    disc(tip,.32*size,white,.78*brightness);
  }
  function local(out, x, y, z) {
    const c = current;
    return out.set(
      c.origin.x + c.fz * x + c.fx * z,
      c.origin.y + y + c.rise * ease(z / c.distance),
      c.origin.z - c.fx * x + c.fz * z,
    );
  }
  // Use an anisotropic flare at the tip, not a full-screen flash. The
  // splitting sparks move ballistically from the contact point and settle.
  function flash(p,size,power,hue){
    if(power<.001)return;
    disc(p,size,white,power);
    disc(p,size*1.73,hue,power*.44);
    for(let i=0;i<4;i++){
      F.set(i<2?1:0,i<2?0:.47,0).applyQuaternion(camera.quaternion);
      E.copy(p).addScaledVector(F,(i%2?-1:1)*size*1.72);
      line(p,E,.046*size,hue,power*.84,0);
    }
  }
  function scatter(o,t,size,hue,count){
    if(t<0||t>=1)return;
    flash(o,size*.36,current.cue.impact*1.35,hue);
    for(let i=0;i<count;i++){
      const {x,z,u,v,w}=seeds[i];
      const age=t-.078*w,life=.46+.53*u;
      if(age<0||age>=life)continue;
      const prev=max(0,age-.039),light=(1-age/life)**1.45;
      const distance=size*(.53+v*1.21);
      const height=size*(.36+1.76*w);
      const k1=distance*age*(2-age),k0=distance*prev*(2-prev);
      B.set(o.x+x*k1,o.y+(height-size*2.04*age)*age,o.z+z*k1);
      C.set(o.x+x*k0,o.y+(height-size*2.04*prev)*prev,o.z+z*k0);
      const pigment=i%5===0?white:i%3===0?gold:hue;
      line(C,B,.015+.024*u,pigment,.06*light,1.46*light);
      if(i%4===0)disc(B,.034+.041*v,pigment,light);
    }
  }

  const toolkit={V,ease,smooth,out,seeds,mist,jade,gold,amber,white,
    disc,stroke,line,sweep,sword,local,flash,scatter,camera};
  const techniques=[null,slash,volley,heaven],draw=[];
  function cast(index, origin, forward, target, impact, anchor=null) {
    if (!intervals[index] || !origin || !forward || !target) return false;
    const [hit, end] = intervals[index];
    let fx = target.x - origin.x,
      fz = target.z - origin.z;
    const distance = max(0.001, hypot(fx, fz));
    if (distance <= 0.001) {
      fx = forward.x;
      fz = forward.z;
    }
    const n = hypot(fx, fz);
    // In first person the fan would otherwise open outside the frustum.
    // Freeze its starting plane at cast time so motion leaves smooth trails.
    const eye = index === 2 ? hypot(camera.position.x-origin.x,camera.position.z-origin.z) : 4;
    const c = {
      index,
      origin: origin.clone(),
      target: target.clone(),
      fx: n > 0 ? fx / n : 0,
      fz: n > 0 ? fz / n : 1,
      rise: target.y - origin.y,
      distance,
      fanPlane: .34+smooth((3.6-eye)/2.84)*min(2.58,distance*.53),
      impact,
      t: 0,
      hit,
      end,
      cue: bladeCue(index,hit,end),
      fired: false,
      anchor,previous:anchor?.clone(),
    };
    casts.push(c);
    return true;
  }
  function update(dt) {
    if (!casts.length) {
      root.visible = false;
      return;
    }
    const step = Number.isFinite(dt) ? max(0, dt) : 0;
    used = 0;
    aura.open(camera);
    const callbacks = [];
    for (let i = 0; i < casts.length;) {
      current = casts[i];
      if(current.anchor){
        A.subVectors(current.anchor,current.previous);
        current.origin.add(A);current.target.add(A);
        current.previous.copy(current.anchor);
      }
      current.t += step;
      if (!current.fired && current.t + 1e-8 >= current.hit) {
        current.fired = true;
        if (typeof current.impact === 'function') callbacks.push(current);
      }
      if (current.t >= current.end) {
        casts.splice(i, 1);
        continue;
      }
      sampleCue(current.cue,current.t);
      const iArt=current.index;
      (draw[iArt]??=techniques[iArt](toolkit))(current);
      i++;
    }
    current = null;
    aura.close();
    blades.visible = used > 0;
    blades.count = used;
    if (used) {
      energy.clearUpdateRanges();
      energy.addUpdateRange(0,used*3);
      energy.needsUpdate=true;
      blades.instanceMatrix.clearUpdateRanges();
      blades.instanceMatrix.addUpdateRange(0, used * 16);
      blades.instanceMatrix.needsUpdate = true;
    }
    root.visible = blades.visible || aura.mesh.visible;
    // A hit may remove an opponent, clear the effects, or enqueue a new cast.
    for (const cast of callbacks) cast.impact(cast.origin,cast.target);
  }
  function clear() {
    casts.length = 0;
    root.visible = aura.mesh.visible = blades.visible = false;
    blades.count = 0;
    aura.mesh.geometry.setDrawRange(0, 0);
  }
  function dispose() {
    clear();
    root.removeFromParent();
    blades.dispose();
    for (const m of [blades, aura.mesh]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
  return {
    cast, update, clear, dispose,
    get active() { return casts.length > 0; },
    get current() { return cueSnapshot(casts[casts.length-1]?.cue); },
  };
}
