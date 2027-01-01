import * as T from 'three';
import { V, group, mesh, TAU, D, PI, seed, surface, cos, sin, max, lerp, smooth, clamp, abs } from './sculpt.js';
// The cornea, the recessed iris with a central pupil, and the sclera share a rotation pivot.
// Both lids slide in front of the globe. There is no eye painted onto the eyelids.
const tones = [0x593422, 0x643a22, 0x774229, 0x75442a, 0xcd7421, 0x528294, 0x523127, 0x624027, 0x614230];
const irisMaps = {};
function irismap(id, M) {
  const key = id + '-' + M;
  if (irisMaps[key]) return irisMaps[key];
  const arr = new Uint8Array(M * M * 4),
    random = seed(id + 214),
    tint = new T.Color(tones[id]).convertLinearToSRGB();
  const ramps = Array.from({ length: 580 }, () => random());
  const cell = x => {
    x = ((x + 1) % 1) * 580;
    let j = x | 0;
    return lerp(ramps[j], ramps[(j + 1) % 580], x - j);
  };
  for (let i = 0; i < M * M; i++) {
    let x = ((i % M) - (M - 1) * 0.5) / (M * 0.5),
      y = (((i / M) | 0) - (M - 1) * 0.5) / (M * 0.5);
    let r = Math.hypot(x, y),
      a = Math.atan2(y, x) / TAU + 0.5;
    let frac = cell(a + 0.002 * sin(20 * r + 149 * a)),
      type = cell(a + 0.003 * cos(6 * r + 63 * a)),
      fib = cell(a + 0.001 * sin(37 * r + 51 * a)),
      n = random() - 0.5;
    let fleck = cell(a * 1 + 0.006 * sin(4 * r + 100 * a));
    let k =
      (0.52 + frac * 0.45 + type * 0.34 + fib * 0.19 + n * 0.14) * (0.8 + 0.25 * sin(r * 4)) +
      0.07 * sin(r * 163 + type * 2);
    k += 0.28 * Math.exp(-(((r - 0.58 - 0.043 * type) / 0.05) ** 2)) * (1 - fleck);
    k *= 1 - 0.62 * smooth(r, 0.83 + 0.037 * frac, 0.98);
    let p = smooth(r, 0.425, 0.449 + 0.008 * fib);
    arr.set(
      [lerp(11, tint.r * 213 * k, p), lerp(8, tint.g * 224 * k, p), lerp(10, tint.b * 250 * k, p), 255].map(v =>
        clamp(v, 0, 255)
      ),
      i * 4
    );
  }
  let tex = new T.DataTexture(arr, M, M);
  tex.colorSpace = T.SRGBColorSpace;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return (irisMaps[key] = tex);
}
const noise = `
  float h(vec2 p){return fract(sin(dot(p,vec2(72.39,42.61)))*758.2162);}
  float vein(vec2 p, float cycle){
    float a=atan(p.y,p.x);
    float r=length(p);
    float y=a*cycle+sin(r*23.+a*2.)*.22+sin(r*87.+4.*a)*.07;
    return pow(max(0.,cos(y)),81.)*smoothstep(.5,.97,r);
  }`;
function eye(parent, s, id, center, R, root, step) {
  const pivot = group(parent, ...center.toArray());
  const rotation = { value: new T.Matrix3() },
    eyelids = { value: new T.Vector4() };
  pivot.userData.state = { rotation, eyelids };
  const withShade = (material, intensity = 1) => {
    const before = material.onBeforeCompile;
    material.onBeforeCompile = function (sh, r) {
      before.call(this, sh, r);
      sh.uniforms.rot = rotation;
      sh.uniforms.lid = eyelids;
      sh.vertexShader =
        'varying vec3 localEye; uniform mat3 rot;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocalEye = rot*position;');
      sh.fragmentShader =
        'varying vec3 localEye;uniform vec4 lid;\n' +
        sh.fragmentShader.replace(
          '#include <opaque_fragment>',
          [
            'vec2 e=localEye.xy*vec2(' + s + '.0,1.)*1000.;',
            'float l=e.x/13.05; float h=pow(clamp(1.-l*l,0.,1.),.7);',
            'float off=(-1.04*l*l+1.05*l-.18);',
            'float upper=off+h*mix(3.31+.094*lid.z,-2.4,lid.x);',
            'float lower=off+h*mix(-3.7+.05*lid.w,-2.4,lid.x);',
            'float ao=mix(.25,1.,smoothstep(-.66,4.,upper-e.y));',
            'ao*=mix(.65,1.,smoothstep(0.,2.3,e.y-lower));',
            'ao*=mix(1.,.35,smoothstep(.52,1.,abs(l)));',
            'outgoingLight*=ao*' + intensity.toFixed(3) + ';',
            '#include <opaque_fragment>',
          ].join('\n')
        );
    };
    material.customProgramCacheKey = () => 'orbit/' + s + '/' + intensity;
  };

  pivot.name = s > 0 ? '左眼 · 眼球' : '右眼 · 眼球';
  const irisR = id === 4 ? 0.00693 : 0.00632;
  let mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.46 });
  mat.onBeforeCompile = sh => {
    sh.vertexShader =
      'varying vec3 ball;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nball = position;');
    sh.fragmentShader =
      'varying vec3 ball;\n' +
      noise +
      '\n' +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `
   vec3 norm=normalize(ball);
   vec2 b=norm.xy;
   float r=length(b);
   float strands=vein(b,31.)*.32+vein(b,53.)*.09;
   vec3 white=mix(vec3(.57,.52,.48),vec3(.64,.31,.238),.55*smoothstep(.52,1.,r)+strands);
   diffuseColor.rgb=white*(.64+.36*smoothstep(.41,.57,r));`
      );
  };
  withShade(mat, 0.71);
  const globe = new T.Mesh(new T.SphereGeometry(R, 64, 48), mat);
  pivot.add(globe);
  globe.name = '巩膜';
  const iris = surface(96, 22, (u, t) => {
    let x = sin(TAU * u) * t,
      y = cos(TAU * u) * t,
      r = t * irisR;
    return [
      x * irisR,
      y * irisR,
      Math.sqrt(R * R - r * r) + 0.000095 + 0.00012 * t * t,
      x * 0.498 + 0.5,
      y * 0.498 + 0.5,
    ];
  });
  const lens = new T.Mesh(
    iris,
    new T.MeshStandardMaterial({ map: irismap(id, 512 / step), roughness: 0.91, side: T.DoubleSide })
  );
  // Remap the inner iris only, so pupil size changes leave the limbus
  // anchored. Cache radial weights and share the result with the cutaway.
  const uv = iris.attributes.uv,
    rest = uv.array.slice(),
    weights = new Float32Array(uv.count);
  for (let i = 0; i < uv.count; i++)
    weights[i] = 1 - smooth(2 * Math.hypot(rest[2 * i] - 0.5, rest[2 * i + 1] - 0.5), 0.42, 0.95);
  let lastPupil = 1;
  pivot.dilate = ratio => {
    if (Math.abs(ratio - lastPupil) < 0.001 && !(ratio === 1 && lastPupil !== 1)) return;
    lastPupil = ratio;
    for (let i = 0; i < weights.length; i++) {
      const scale = 1 - (ratio - 1) * weights[i];
      uv.setXY(i, 0.5 + (rest[2 * i] - 0.5) * scale, 0.5 + (rest[2 * i + 1] - 0.5) * scale);
    }
    uv.needsUpdate = true;
  };
  withShade(lens.material, id === 4 ? 0.58 : id === 5 ? 0.68 : 0.51);
  lens.name = '虹膜与瞳孔';
  pivot.add(lens);
  let dome = surface(96, 45, (u, t) => {
    let x = sin(TAU * u) * sin(t * 1.64),
      y = cos(TAU * u) * sin(t * 1.64),
      z = cos(t * 1.64);
    return [x * (R + 0.00007), y * (R + 0.00007), z * (R + 0.00007) + 0.00106 * (1 - smooth(t, 0, 0.354))];
  });
  const coat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: root.reflect,
    vertexShader: `varying vec3 n; varying vec3 w; void main(){
    n=normalize(mat3(modelMatrix)*normal);
    vec4 pos=modelMatrix*vec4(position,1.);
    w=pos.xyz;
    gl_Position=projectionMatrix*viewMatrix*pos;
 }`,
    fragmentShader: `varying vec3 n; varying vec3 w;
 uniform vec3 sun; uniform float strength;
 void main(){
   vec3 v=normalize(cameraPosition-w), nn=normalize(n);
   vec3 r=reflect(-v,nn);
   float f=pow(1.-max(0.,dot(v,nn)),4.);
   vec3 l=normalize(sun*vec3(.72,.56,1.16));
   vec3 east=normalize(cross(vec3(0.,1.,0.),l));
   vec2 sampleAt=vec2(dot(r,east),dot(r,cross(l,east)));
   float spec=smoothstep(.974,.992,dot(l,r));
   float windowLight=(1.-smoothstep(.052,.162,abs(sampleAt.x)))*(1.-smoothstep(.055,.141,abs(sampleAt.y)))*step(.84,dot(l,r));
   float small=pow(max(0.,dot(r,normalize(vec3(-.29,.15,.82)))),222.);
   float env=smoothstep(.25,.94,r.y)*.085;
   gl_FragColor=vec4(mix(vec3(.34,.51,.67),vec3(1.,.961,.9),max(windowLight,small*.9)),clamp((windowLight*.82+spec*.26+small*.65+env*1.5+f*.265)*strength,0.,1.));
 }`,
  });
  let glass = new T.Mesh(dome, coat);
  glass.name = '角膜';
  glass.renderOrder = 30;
  pivot.add(glass);
  return pivot;
}
// Use the same seam vertices on both sides of the eye opening at each LOD.
export const closeGrid = { nx: 304, ny: 302, step: 1 },
  fieldGrid = { nx: 76, ny: 76, step: 4 };
export function sockets(geo, p, id, point, { nx: NX, ny: NY, step }) {
  const lo = Math.round(7 / step),
    hi = 36 / step,
    margin = Math.round(22 / step);
  const jmid = Math.round(((1242 - 552) / 1427) * NY);
  let ind = geo.index.array,
    output = [];
  for (let i = 0; i < ind.length; i += 6) {
    let index = ind[i],
      column = (index % (NX + 1)) - NX / 2,
      j = (index / (NX + 1)) | 0;
    if (j >= jmid - margin && j < jmid + margin && ((column >= lo && column < hi) || (column >= -hi && column < -lo)))
      continue;
    output.push(...ind.subarray(i, i + 6));
  }
  geo.setIndex(output);
  let movers = [];
  p.reflect = { sun: { value: V(3, 5, 4) }, strength: { value: 1 } };
  p.eyes = [];
  for (let s of [-1, 1]) {
    const place = (i, j) => point(0.5 + (s * i) / NX, j / NY),
      mid = (Math.asin(175 / 412) * NX) / TAU;
    const a = place(mid, jmid),
      R = id === 4 ? 0.0154 : 0.0149,
      center = V(a[0], a[1], a[2] - R - 0.00084);
    const pivot = eye(p, s, id, center, R, p, step);
    p.eyes.push(pivot);
    const duct = new T.Mesh(
      new T.SphereGeometry(1, 26, 14),
      new T.MeshStandardMaterial({ color: 0x793a39, roughness: 0.38 })
    );
    duct.scale.set(0.0047, 0.0024, 0.0063);
    duct.position.copy(center).add(V(-s * 0.0131, -0.0028, 0.0067));
    p.add(duct);
    // Seal the canthi behind the sliding lid with vascular tissue.
    const flesh = new T.Mesh(
      new T.SphereGeometry(R + 0.0006, 40, 28),
      new T.MeshStandardMaterial({ color: 0x963f31, roughness: 0.54 })
    );
    flesh.position.copy(center);
    flesh.position.z -= 0.0048;
    p.add(flesh);
    for (let sign of [1, -1]) {
      let top = sign > 0;
      const wm = hi - lo,
        H = margin;
      const g = surface(wm * 3, H, () => [0, 0, 0], s * sign < 0);
      let colors = new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3);
      g.setAttribute('color', colors);
      const part = mesh(p, g, null, 'face');
      part.name = top ? '上眼睑' : '下眼睑';
      part.receiveShadow = true;
      let border = [],
        data = [];
      for (let i = 0; i <= wm * 3; i++) {
        let k = lo + i / 3,
          anchor = place(k, jmid);
        let e = (abs(anchor[0]) - abs(a[0])) / (id === 4 ? 0.0138 : 0.01275);
        const open = Math.pow(max(0, 1 - e * e), 0.72);
        let baseline = (-0.00104 * e * e + 0.00105 * e - 0.00018) * smooth(1.58 - abs(e), 0, 0.57);
        let margin = (top ? 0.00336 : -0.00374) * open * (id === 4 ? 1.05 : 1);
        let seam = baseline - 0.0026 * open;
        let line = baseline + margin;
        let inner = clamp((e + 0.99) * 2.55, 0, 1);
        if (e < -0.83 && e > -1) line += -0.00032 * open;
        let mix = smooth(1.55 - abs(e), 0, 0.54),
          hue = smooth(1.18 - abs(e), 0, 0.25);
        for (let j = 0; j <= H; j++) {
          let t = j / H,
            idx = j * (wm * 3 + 1) + i;
          // Blend the photographed upper/lower lid into the face exactly at the patch edge.
          let v = place(k, jmid + sign * j);
          if (j === H && i % 3) {
            let l = place(Math.floor(k), jmid + sign * j),
              r = place(Math.ceil(k), jmid + sign * j);
            v = l.map((n, b) => lerp(n, r[b], k % 1));
          }
          let dx = Math.abs(v[0] - a[0]);

          let tp = place(k, jmid + sign * lerp((top ? 9.4 : 10.8) / step, H, t));
          let uu = lerp(v[3], tp[3], mix * (1 - t)),
            vv = lerp(v[4], tp[4], mix);
          if (abs(e) > 1) vv = lerp(vv, v[4], smooth(abs(e), 1.006, 1.374));
          g.attributes.uv.setXY(idx, uu, vv);
          let shade = 1 - (top ? 0.71 : 0.42) * hue * Math.exp(-j * step * 1.64);
          shade -= 0.08 * Math.exp(-(((j * step - 6) / 1.38) ** 2)) * hue * (top ? 1 : 0.33);
          const innerPink = (1 - inner) * hue * Math.exp(-j * step * 1.5);
          colors.setXYZ(
            idx,
            shade + 0.14 * innerPink,
            shade * (0.78 + 0.22 * smooth(j, 0, 3)) - 0.09 * innerPink,
            shade * (0.83 + 0.17 * smooth(j, 0, 3)) - 0.06 * innerPink
          );
          data.push({
            idx,
            v,
            e,
            hue,
            x: v[0],
            t,
            dx,
            q: 1 - smooth(t, 0, 1),
            r: mix,
            j,
            delta: line,
            closed: seam,
            open,
          });
          if (j === 0 && abs(e) < 1.045) border.push(idx);
        }
      }
      let wall = surface(border.length - 1, 8, () => [0, 0, 0]);
      const lining = new T.Mesh(
        wall,
        new T.MeshStandardMaterial({ color: 0x88443b, roughness: 0.51, side: T.DoubleSide })
      );
      p.add(lining);
      let rim = new T.BufferGeometry(),
        pos = new T.Float32BufferAttribute(new Float32Array(border.length * 6), 3);
      rim.setAttribute('position', pos);
      let ids = [];
      for (let i = 0; i < border.length - 1; i++) {
        let q = i * 2;
        ids.push(q, q + 1, q + 3, q, q + 3, q + 2);
      }
      rim.setIndex(ids);
      let trace = new T.Mesh(
        rim,
        new T.MeshStandardMaterial({
          color: top ? 0x472521 : 0xbe7a6d,
          roughness: top ? 0.69 : 0.28,
          side: T.DoubleSide,
        })
      );
      trace.name = '睑缘';
      p.add(trace);
      let lashes = new T.BufferGeometry(),
        line = new T.Float32BufferAttribute(new Float32Array((border.length - 1) * 9), 3);
      lashes.setAttribute('position', line);
      let fringe = new T.Mesh(
        lashes,
        new T.MeshBasicMaterial({
          side: T.DoubleSide,
          color: id === 4 ? 0x603418 : 0x271715,
          transparent: true,
          opacity: top ? 0.82 : 0.42,
        })
      );
      p.add(fringe);
      const random = seed(550 + sign + s),
        sizes = border.map(() => 0.6 + random() * 0.67);
      const point = V();
      let last = -1,
        lastY = 0;
      movers.push(() => {
        const lid = pivot.userData.state.eyelids.value;
        const blink = lid.x,
          y = top ? lid.z : lid.w;
        if (last === blink && lastY === y) return;
        last = blink;
        lastY = y;
        const positions = g.attributes.position;
        for (let { idx, v, hue, t, dx, q, j, delta, closed, open, r } of data) {
          let shift = lerp(delta + (top ? 0.000089 : 0.00005) * y * open, closed, blink);
          let py = v[1] + shift * q,
            dy = py - center.y;
          let radius = R + 0.00126;
          let sphereZ = center.z + Math.sqrt(max(0, radius ** 2 - dx ** 2 - dy ** 2));
          let z = v[2] + 0.00036 * Math.exp(-(((j - 2) / 1.69) ** 2)) * hue;
          let edge = sphereZ - z;
          z += 0.5 * (edge + Math.sqrt(edge * edge + 0.0000035)) * r * q ** 0.26;
          if (r > 0.95 && t < 0.66) z = max(z, sphereZ - 0.00005);
          positions.setXYZ(idx, v[0], py, z);
        }
        positions.needsUpdate = true;
        g.computeVertexNormals();
        for (let i = 0; i < border.length; i++) {
          let idx = border[i];
          point.fromBufferAttribute(positions, idx);
          let t = i / (border.length - 1),
            y = point.y,
            z = point.z;
          for (let l = 0; l <= 8; l++) {
            let f = l / 8;
            wall.attributes.position.setXYZ(
              l * border.length + i,
              lerp(point.x, center.x, f * 0.4),
              lerp(y, center.y, f * 0.4) + sign * 0.0015 * sin(PI * f),
              lerp(z, center.z - 0.0002, f)
            );
          }
          let q = sin(t * PI) ** 0.68;
          pos.setXYZ(2 * i, point.x, y, z + 0.00005);
          pos.setXYZ(2 * i + 1, point.x, y + sign * q * (top ? 0.00048 : 0.00029), z + 0.00023 * q);
          if (i + 1 < border.length) {
            let length = (top ? 0.00228 : 0.00124) * sizes[i] * q;
            line.setXYZ(i * 3, point.x, y + 0.00016 * sign, z + 0.00014);
            line.setXYZ(i * 3 + 1, point.x + s * 0.0002, y + 0.00018 * sign, z + 0.00014);
            line.setXYZ(
              i * 3 + 2,
              point.x + s * length * (t - 0.21),
              y + sign * (top ? 0.54 - 0.86 * blink : 0.46) * length,
              z + length
            );
          }
        }
        wall.attributes.position.needsUpdate = true;
        wall.computeVertexNormals();
        pos.needsUpdate = line.needsUpdate = true;
        rim.computeVertexNormals();
      });
    }
  }
  p.gaze = (x = 0, y = 0, amount = 0, sun, reflect = 1, focus) => {
    const vergence = focus?.vergence ?? 0.95,
      lift = focus?.lift ?? 0,
      squint = focus?.squint ?? 0;
    const upper = y + 3 * lift - 8.2 * squint,
      lower = y - 0.98 * lift + 18 * squint;
    p.eyes.forEach((pivot, i) => {
      pivot.dilate(focus?.pupil ?? 1);
      pivot.rotation.set(-y * D, (x + (i ? -1 : 1) * vergence) * D, 0, 'YXZ');
      pivot.updateMatrix();
      pivot.userData.state.rotation.value.setFromMatrix4(pivot.matrix);
      const closed = clamp(amount + (i ? 0.5 : -0.5) * (focus?.bias ?? 0), 0, 1);
      pivot.userData.state.eyelids.value.set(closed, y, upper, lower);
    });
    if (sun) p.reflect.sun.value.copy(sun);
    p.reflect.strength.value = reflect;
    for (const move of movers) move();
  };
  p.blink = b => p.gaze(0, 0, b);
  p.blink(0);
}
