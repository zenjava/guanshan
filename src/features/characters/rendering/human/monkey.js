import * as T from 'three';
import { V, PI, seed, clamp, sin, cos, smooth, lerp } from './sculpt.js';
function hairField(face, zone, count) {
  let atlas = new T.InstancedBufferGeometry();
  const n = zone === 0 ? 10 : 6;
  const pos = new Float32Array(3 * (n + 1));
  for (let j = 0; j <= n; j++) pos[j * 3] = j / n;
  atlas.setAttribute('position', new T.BufferAttribute(pos, 3));
  let roots = new Float32Array(3 * count),
    tangents = new Float32Array(3 * count),
    shape = new Float32Array(4 * count),
    colors = new Float32Array(count * 3);
  let rand = seed(201 + zone * 86);
  let c = new T.Color();
  for (let i = 0; i < count;) {
    const side = rand() > 0.5 ? 1 : -1;
    let a = rand() * PI,
      v = rand();
    if (zone === 0) {
      v = -184 + v * 688;
      if (v > 306 + 124 * smooth(a, 0.44, 1.13) + 105 * cos(a * 3.9) ** 6 + 17 * sin(9 * a)) continue;
    } else if (zone === 1) {
      a = rand() * 1.84;
      v = 320 + v * 889;
      // Feathered peach-shaped border. The nose, eyelids, lips and their immediate surroundings are left clear.
      let edge = 0.32 + 0.54 * Math.exp(-(((v - 571) / 152) ** 2)) + 0.116 * Math.exp(-(((v - 888) / 116) ** 2));
      let m = edge + 0.03 * sin(v * 0.031 + a * 9) + 0.047 * sin(a * 19 + v * 0.012) + 0.017 * sin(v * 0.071);
      if (v > 426 && v < 669 && a < 0.735) continue;
      if (v > 1030) m -= 0.48 * smooth(v, 1020, 1146);
      if (v < 427) m *= smooth(v, 345, 427);
      if (rand() > smooth(a, m - 0.145, m + 0.124)) continue;
    } else if (zone === 3) {
      a = 0.96 * rand();
      v = 355 + rand() * 786;
      if (v > 441 && v < 601 + 73 * rand() && a > 0.118 && a < 0.708) continue;
      if ((v > 754 && v < 826 && a < 0.405) || (v > 908 && v < 1015 && a < 0.491)) continue;
      if (rand() > 0.014 + 0.83 * smooth(a, 0.15, 0.72) + 0.15 * smooth(v, 975, 1100)) continue;
    } else {
      a = 1.55 + rand() * (PI - 1.55);
      v = 272 + v * 768;
    }
    const X = sin(a);
    let g = 0.46 * sin(15 * a + 0.029 * v) + 0.28 * cos(27 * a - 0.037 * v) + 0.21 * sin(v * 0.12 + a * 43);
    let p = face.headPoint(a * side, v),
      h = smooth(v, 705, 1130);
    let length = rand() * 0.32 + 0.71 + 0.19 * g;
    let turn = (rand() - 0.5) * 0.083,
      q = rand();
    let toA, toV, fall, lift;
    if (zone === 0) {
      toA = a + 0.06 + 0.26 * X + turn;
      toV = v - 205 * length + 262 * smooth(a, 1.43, 2.66);
      fall = 1.9 + 2 * q;
      lift = 0.0095 + 0.006 * length;
    } else if (zone === 1) {
      let j = smooth(v, 338, 632);
      toA = a + (0.12 + 0.24 * j) * length + turn;
      toV = v + lerp(-86, 58 + 32 * h, j) * length + 21 * g;
      fall = (0.5 + 1.5 * j + 0.43 * g) * length;
      lift = lerp(0.0035, 0.009, j) + 0.005 * length;
      if (a < 0.82 && v >= 986) {
        fall = 0.9;
        lift = 0.0034 + 0.0027 * q;
        toA = a + 0.14;
        toV = v + 15;
      }
    } else {
      toV = v + 174 * length + 35 * g;
      toA = a + 0.12 + turn;
      fall = 2;
      lift = 0.014 * length;
    }
    let crown = 1 - smooth(v, -165, 150);
    if (zone === 0 && toV < -185) toV = -184;
    toV = clamp(toV, -184, 1221);
    let end = face.headPoint(toA * side, toV);
    let nx = V(X * side, 0.97 * crown - 0.59 * h, cos(a)).normalize();
    let len = lift * length;
    end.addScaledVector(nx, len);
    if (zone === 0) {
      end.z -= 0.012 * length;
      end.y += 0.006 * crown * length + 0.005 * length;
      end.x += 0.006 * crown * X * side;
    } else {
      end.y -= 0.0019 * fall;
      if (v > 885 && v < 1060) end.y -= 0.0035 * h;
      if (v > 1000 && a < 0.83) {
        end.x += 0.004 * side * length;
        end.y -= 0.0029;
      }
    }
    if (zone === 3) {
      let d = face.headPoint(a * side + 0.081 * side * length, v + (v > 535 ? 11 : -21));
      end.copy(d).addScaledVector(nx, (0.00045 + 0.0017 * rand()) * length);
    }
    if (zone === 1 && v < 770 && v > 420 && a < 1.28) {
      end.x += side * 0.004 * length;
      end.y -= 0.0016 * length;
    }
    let vary = () => 0.0033 * (rand() - 0.5);
    end.add(V(vary(), vary(), vary()));
    let vec = end.clone().sub(p);
    const bound = zone === 0 ? 0.048 : zone === 2 ? 0.04 : 0.033;
    if (vec.length() > bound) vec.setLength(bound);
    if (zone === 1) {
      vec.multiplyScalar(lerp(0.37, 1, smooth(a, 0.49, 1.2)));
      if (v > 1028) vec.multiplyScalar(0.65);
    }
    let light = rand(),
      clump = 0.64 + 0.33 * g + 0.36 * light;
    let warmth = smooth(v, 479, 886);
    c.setHex(zone === 0 ? 0x8b411e : zone === 2 ? 0x763717 : zone === 3 ? 0xbe895e : 0xaa5724);
    c.lerp(new T.Color(zone === 1 ? 0xf2c88a : 0xde9d45), 0.38 * light ** 3 + 0.19 * warmth);
    c.multiplyScalar(clump);
    p.addScaledVector(nx, -0.0004);
    roots.set(p.toArray(), i * 3);
    tangents.set(vec.toArray(), i * 3);
    colors.set(c.toArray(), i * 3);
    shape.set([rand(), rand(), lift, rand()], i * 4);
    i++;
  }
  for (let [name, ar, k] of [
    ['rootPt', roots, 3],
    ['flow', tangents, 3],
    ['pigment', colors, 3],
    ['scatter', shape, 4],
  ])
    atlas.setAttribute(name, new T.InstancedBufferAttribute(ar, k));
  atlas.instanceCount = count;
  let uniforms = { time: { value: 0 }, sun: { value: V(3, 4, 5) }, wind: { value: 0 } };
  let mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: true,
    vertexShader: `
  attribute vec3 rootPt,flow,pigment; attribute vec4 scatter;
  varying vec3 dye;varying float coverage;uniform vec3 sun;uniform float wind,time;
  void main(){
   float t=position.x;
   vec3 normal=normalize((rootPt-vec3(.0,.102,0.))*vec3(1.2,1.,1.));
   vec3 tangent=normalize(flow);
   vec3 v=rootPt+flow*t;
   v+=normal*scatter.z*sin(t*3.14159)*(.27+scatter.x*.42);
   v.x+=sin(7.45*t+scatter.y*6.28)*t*.00068+wind*.0018*t*t*(.74+.26*cos(time*5.+v.x*22.));
   v.z+=.00054*sin(t*7.+scatter.w*6.3)*t;
   vec4 w=modelMatrix*vec4(v,1.);
   vec3 n=normalize(mat3(modelMatrix)*normal);
   vec3 T=normalize(mat3(modelMatrix)*tangent);
   vec3 V=normalize(cameraPosition-w.xyz);
   vec3 L=normalize(sun);
   vec3 H=normalize(V+L);
   float diff=.42+.71*max(0.,dot(n,L))+.13*max(n.y,0.);
   float gleam=pow(max(0.,1.-pow(abs(dot(T,H)-.056),2.)),41.);
   float edge=pow(1.-abs(dot(n,V)),2.);
   dye=pigment*diff*(.49+.71*t)*(.63+.44*scatter.w)+vec3(.19,.146,.073)*gleam*scatter.x*scatter.x+.098*edge;
   coverage=(.66+.23*scatter.x)*(1.-.95*smoothstep(.58,1.,t));
   gl_Position=projectionMatrix*viewMatrix*w;
 }`,
    fragmentShader: `varying vec3 dye; varying float coverage;void main(){
   gl_FragColor=vec4(dye,coverage);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`,
  });
  let line = new T.Line(atlas, mat);
  line.renderOrder = 6;
  line.frustumCulled = false;
  line.name = ['额顶 · 逆生', '颊颌 · 放射', '枕侧 · 顺生', '面中 · 绒毛'][zone];
  face.add(line);
  return line;
}
export function monkey(face) {
  const all = [
    hairField(face, 0, 64000),
    hairField(face, 2, 36000),
    hairField(face, 1, 57000),
    hairField(face, 3, 16500),
  ];
  return (sec, sun, wind = 0.56, flag = true, detail = 1) => {
    for (let o of all) {
      const u = o.material.uniforms;
      const geo = o.geometry;
      geo.instanceCount = Math.ceil(geo.attributes.scatter.count * detail);
      u.time.value = sec;
      u.sun.value.copy(sun);
      u.wind.value = wind;
      o.visible = flag;
    }
  };
}
