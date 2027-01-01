import * as T from 'three';
import { V, Q, TAU, PI, D, seed, clamp, sin, cos, max, smooth, lerp } from './sculpt.js';
const N = 24,
  G = 512,
  L = 8;
const dye = [0x322627, 0x241f1e, 0x281e1b, 0x30231f, 0x985228, 0x824124, 0x241e20, 0x211d21, 0x837669];
const lerp3 = (a, b, c, d, t) => {
  const f = 1 - t;
  return a
    .clone()
    .multiplyScalar(f * f * f)
    .addScaledVector(b, 3 * t * f * f)
    .addScaledVector(c, 3 * t * t * f)
    .addScaledVector(d, t * t * t);
};
function sculpt(actor, layer, u) {
  const { face, id } = actor;
  const Vmm = (x, y, z) => V(0.001 * x, 0.001 * y, 0.001 * z);
  const point = (a, t, r = 0) => V(...face.hairPt(a, clamp(t, 0, 1), r * 0.001));
  const angle = Math.PI * (2 * u - 1);
  const noise = (rate, j = 0) => sin(TAU * u * rate + j + layer * 0.84);
  let a,
    b,
    c,
    d,
    sway = 0,
    fun;
  if (id === 5 && layer === 0) {
    const q = 0.68 * noise(18) + 0.43 * noise(35);
    fun = f => {
      const s = angle < 0 ? -1 : 1;
      let p = point(angle + s * f * 0.29, 0.0 + 0.63 * f, 1.2 + 4 * sin(PI * f) + 0.51 * q);
      p.y -= 0.0021 * (1 - f) * (0.8 + q);
      p.z += 0.0011 * (1 - f);
      return p;
    };
    sway = 0.12;
  } else if (id === 3 && (layer === 0 || layer === 1 || layer === 2)) {
    // Two unequal sides share one part. The temple wisps separate before crossing the brow.

    let rev = layer === 2,
      lip = layer === 1 ? 1 : 0;
    const q = 0.44 * noise(9) + 0.25 * noise(17, 1.3) + 0.16 * noise(28) + 0.11 * noise(44) + 0.04 * noise(70);
    let t = u + 0.008 * noise(6),
      lift = lip * 8 + q * 4 + sin(9 * t) * 2;
    let x = rev ? -42 - 46 * t : -34 + 123 * t + 12 * sin(t * PI) + 7 * q;
    let y = rev ? 175 - 65 * t : 170 - 71 * t - 4 * sin(t * PI * 2.4);
    y += lift + 9 * noise(5.2, 2.5) + 8 * q + 4 * noise(11.6);
    let z = 106 * Math.pow(max(0.03, 1 - (x / 92) ** 2), 0.49);
    let qr = noise(6) * 3 + q * 8;
    if (rev) {
      a = Vmm(-47 - 11 * t, 190 + 20 * t + q * 2, 70 - 35 * t + q * 4);
      b = Vmm(-47 - 19 * t, 205 + 14 * t + lift, 84 - 40 * t + qr * 0.3);
      c = Vmm(-48 - 44 * t, 180 - 23 * t + lift, 91 - 46 * t + qr * 0.32);
    } else {
      a = Vmm(-53 + 7 * t + lip * 2, 182 + 42 * t + q * 5 - lip * 5, 68 - 39 * t + q * 6);
      b = Vmm(-41 + 30 * t + q * 4, 196 + 33 * t + lift, 101 - 18 * t + qr * 0.46 + lip * 6);
      c = Vmm(-40 + 115 * t + q * 7, 175 + lift + 2 * t, 115 - 29 * t + 11 * sin(t * PI) + qr * 0.49 + lip * 4);
    }
    d = Vmm(x, y, z + lip + q * 4);
    fun = f => {
      let v = lerp3(a, b, c, d, f);
      v.y += 0.005 * (1 - f);
      v.z -= 0.0035 * f;
      let lateral = (v.x / 0.09) ** 2;
      let top = smooth(v.y, 0.165, 0.232);
      let target = (0.101 - 0.048 * top) * Math.pow(max(0.001, 1 - lateral), 0.48);
      if (v.z < target) v.z += max(0, target - v.z) * smooth(f, 0, 0.48);
      v.x += 0.0031 * sin(7 * f + 10 * t) * f + 0.001 * q + 0.0022 * sin(f * 9 - 3.1) * f;
      return v;
    };
    sway = 0.39 + 0.22 * t;
  } else if (id === 3 && layer === 3) {
    // Crown swept from the part towards the right and back.

    let az = angle + 0.04 * noise(7);
    let q = 0.65 * noise(13) + 0.169 * noise(29) + 0.1 * noise(71);
    fun = f => {
      let t = lerp(0.992, 0.076 + q * 0.048, f);
      let aa = az - 0.33 * cos(az) * (1 - f);
      let p = point(aa, t, 4 + 7 * sin(f * PI) + (3 + q * 3) * f);
      p.x -= 0.017 * cos(az) * (1 - f) * sin(f * PI);
      p.z += 0.005 * sin(PI * f);
      return p;
    };
    sway = 0.21;
  } else if (id === 6 || id === 0) {
    // High knot and tucked temple hair.
    let k = (layer + 0.5) / 8;
    let q = 0.71 * noise(29) + 0.3 * noise(12);
    let side = angle < 0 ? -1 : 1;
    const knot = layer === 7;
    fun = f => {
      if (knot) {
        let t = PI * (0.04 + 0.91 * f);
        return Vmm(52 * sin(t) * sin(angle + f * 0.96), 245 - 53 * cos(t), -42 + 54 * sin(t) * cos(angle + f * 0.96));
      }
      if (layer === 0 && Math.abs(cos(angle)) < 0.19) {
        let v = point(angle, 0.26 + 0.035 * q, 7);
        return lerp3(
          v,
          Vmm(side * 91, 162, 31 + q * 5),
          Vmm(side * 89, 86, 34),
          Vmm(side * (92 + 6 * q), 67 + 29 * q, 24 + 7 * q),
          f
        );
      }
      let v = point(angle + 0.35 * f * side, lerp(0.46 * k, 0.95, f), 0.45 + q * 0.96 + (4 + 3 * k) * sin(PI * f));
      return v.lerp(Vmm(19 * sin(angle), 244, -45 + 19 * cos(angle)), smooth(f, 0.68, 1));
    };
    sway = layer === 0 ? 0.29 : 0.05;
  } else if (id === 5) {
    let u0 = (layer - 0.75) / 8,
      side = angle < 0 ? -1 : 1;
    let q = noise(10) * 0.6 + noise(24) * 0.31 + noise(44) * 0.12;
    const az = side * (1.57 + Math.abs(angle) * 0.46);
    let back = Vmm(102 * sin(az), 136 + 35 * u0, 112 * cos(az) - 34);
    fun = f => {
      let g = clamp(f / 0.56, 0, 1),
        t = smooth(f, 0.51, 1);
      let v = point(
        lerp(angle, az, g * g),
        lerp(0.06 + u0 * 0.74, 0.29, g) + 0.44 * sin(Math.PI * g),
        3 + 10 * sin(g * PI) + 4 * q + 6 * u0
      );
      v.lerp(back, smooth(g, 0.62, 1));
      v.y -= (0.167 + 0.088 * u0 + 0.049 * q) * t;
      v.z -= 0.052 * t + 0.018 * sin(PI * t);
      v.x += side * 0.019 * t + (0.012 * q + 0.007 * sin(9 * t + angle * 9)) * t;
      return v;
    };
    sway = 0.91;
  } else {
    let t = (layer - 4) / 4,
      q = 0.58 * noise(22) + 0.32 * noise(43) + 0.19 * noise(9);
    let s = angle < 0 ? -1 : 1;
    if (id === 3) {
      let az = 0.764 + (0.5 + (0.5 * angle) / PI) * (TAU - 1.528);
      s = sin(az) < 0 ? -1 : 1;
      const depth = clamp(0.17 + 0.55 * t + 0.025 * q, 0, 1);
      fun = f => {
        let path = az + s * (0.028 + 0.096 * f + 0.038 * sin(az * 7 + f * 2));
        let root = point(path, lerp(depth, 0.004, f), 1.6 + 5.1 * sin(PI * f) + 3.8 * f + 3 * t + q * 2);
        root.z -= 0.005 * f;
        root.y -= (0.009 + 0.014 * t + 0.018 * q + 0.007 * sin(26 * az)) * f;
        if (cos(az) > 0.12) root.x += s * 0.003 * f;
        return root;
      };
      sway = 0.19;
    } else {
      fun = f => point(angle + 0.07 * s * f, lerp(0.1 + (0.77 * layer) / 8, 0.01, f), 0.4 + sin(f * PI) * 2.1);
      sway = 0.09;
    }
  }
  return f => {
    let p = fun ? fun(f) : lerp3(a, b, c, d, f);
    let free = sway * f * f;
    return [p.x, p.y, p.z, free];
  };
}
function groom(actor) {
  const pixels = new Float32Array((N + 1) * G * L * 4);
  for (let layer = 0; layer < L; layer++)
    for (let i = 0; i < G; i++) {
      let curve = sculpt(actor, layer, i / (G - 1));
      for (let k = 0; k <= N; k++) pixels.set(curve(k / N), ((layer * G + i) * (N + 1) + k) * 4);
    }
  let tex = new T.DataTexture(pixels, N + 1, G * L, T.RGBAFormat, T.FloatType);
  tex.needsUpdate = true;
  return tex;
}
export function strands() {
  const geo = new T.InstancedBufferGeometry();
  const pos = new Float32Array((N + 1) * 3);
  for (let j = 0; j <= N; j++) pos[j * 3] = j;
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  let root = new Float32Array(120000 * 4),
    rand = seed(91119);
  for (let i = 0; i < root.length; i++) root[i] = rand();
  geo.setAttribute('rootInfo', new T.InstancedBufferAttribute(root, 4));
  geo.instanceCount = 100000;
  const uniforms = {
    stepSize: { value: 1 },
    paths: { value: null },
    seconds: { value: 0 },
    wind: { value: V() },
    wet: { value: 0 },
    paint: { value: new T.Color() },
    sun: { value: V(3, 4, 5) },
    showRoots: { value: 0 },
    lean: { value: V() },
    scale: { value: 1 },
  };
  let mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: true,
    vertexShader: `
  attribute vec4 rootInfo;
  uniform highp sampler2D paths;
  uniform float seconds,wet,showRoots,scale,stepSize;
  uniform vec3 wind,paint,lean,sun;
  varying vec3 colorOut;
  varying float cover;
  vec4 strand(int k,int row,float span){
    return mix(texelFetch(paths,ivec2(k,row),0),texelFetch(paths,ivec2(k,row+1),0),span);
  }
  void main(){
   vec4 seed=rootInfo;float row=seed.x*510.998;
   int index=int(floor(row))+min(7,int(8.*seed.y))*512;
   float t=position.x*stepSize/24.;
   float phase=seed.z*6.283;
   float lengthFactor=.866+seed.w*.131;
   float curve=lengthFactor*t*24.;
   int k=int(curve);
   float span=mix(fract(row),.5,wet*.91*t);
   vec4 a=strand(k,index,span), b=strand(k+1,index,span);
   vec4 c=mix(a,b,fract(curve));
   vec3 p=c.xyz;
   float free=c.w;
   vec3 tangent=normalize(b.xyz-a.xyz);
   float fly=smoothstep(.957,1.,fract(seed.y*8.));
   float curl=sin(t*11.5+phase+row*.047+seconds*free*.73);
   vec3 variation=vec3(seed.z-.5,seed.w-.5,fract(seed.y*8.)-.5);
   float tube=(.003+.0038*t+.0045*free+.015*fly*t)*(1.-.81*wet*t)*scale;
   p+=variation*tube;
   p.y+=free*(seed.w-.5)*.018;
   p.x+=.00093*t*curl*(1.-.87*wet);
   float direct=free*free;
   float wave=.79+.18*sin(4.5*seconds-4.*t+row*.013)+.042*curl;
   vec3 shift=wind*(direct+.067*free)*wave*(1.-.42*wet)+lean*direct;
   p+=shift;
   p.y+=length(shift)*.18*free-.016*wet*free;
   p.z+=.0018*wet*free;
   // Deflect hair past the pinna. Keep the longer locks in front of,
   // or behind, the outer rim without cutting a hole in the silhouette.
   float nearEar=smoothstep(.056,.078,abs(p.x))*(1.-smoothstep(.016,.042,abs(p.z+.004)))*(1.-smoothstep(.110,.153,p.y));
   float behind=smoothstep(-.018,.001,p.z);
   float swept=1.-smoothstep(-.014,.023,p.z);
   float raise=max(0.,.132-p.y)*nearEar*behind*smoothstep(.079,.110,p.y);
   p.y+=raise*.89;
   p.z-=swept*nearEar*.019*(1.-smoothstep(.098,.140,p.y));
   vec3 normal=normalize(p-vec3(0.,.126,0.));
   vec4 world=modelMatrix*vec4(p,1.);
   vec3 T=normalize(mat3(modelMatrix)*tangent);
   vec3 U=normalize(mat3(modelMatrix)*normal);
   vec3 V=normalize(cameraPosition-world.xyz);
   vec3 L=normalize(sun);
   vec3 H=normalize(V+L);
   float shade=.28+.62*max(0.,dot(U,L))+.15*U.y;
   float edge=pow(1.-abs(dot(U,V)),3.);
   float primary=pow(max(0.,1.-pow(abs(dot(T,H)+.087+.048*seed.w+.029*curl),2.)),74.);
   float secondary=pow(max(0.,1.-pow(abs(dot(T,H)-.185+.03*curl),2.)),33.);
   float shine=(primary*(.86+wet*1.9)+.26*secondary)*(.22+.78*smoothstep(-.24,.77,dot(U,L)));
   float col=.47+.65*seed.z+.47*seed.w+.22*sin(row*.24+phase*.36);
   colorOut=paint*col*(1.-wet*.53)*max(.12,shade)
      +vec3(.034,.046,.056)*edge*col+vec3(.061,.051,.045)*shine*col*col;
   colorOut*=.56+.44*smoothstep(0.,.39,t);
   cover=(.49+.33*seed.z+.15*wet)*(1.-.98*smoothstep(.77,1.,t));
   if(showRoots>.5 && mod(float(gl_InstanceID),479.)<1.){colorOut=vec3(.23,.97,.73);cover=1.;}
   gl_Position=projectionMatrix*viewMatrix*world;
  }`,
    fragmentShader: `varying vec3 colorOut;varying float cover;void main(){
   if(cover<.045)discard;gl_FragColor=vec4(colorOut,cover);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,
  });
  let object = new T.Line(geo, mat);
  object.frustumCulled = false;
  object.renderOrder = 4;
  object.name = '逐根发丝';
  const drag = V(),
    velocity = V(),
    target = V(),
    force = V(),
    turn = V(),
    q = Q();
  let prev,
    rain = 0,
    lastRot = 0;
  const textures = new WeakMap();
  return {
    object,
    geo,
    update(
      actor,
      t,
      dt,
      {
        count = 100000,
        compact = false,
        speed = 0.45,
        dir = 10,
        rainfall = 0,
        highlight = false,
        wet,
        staticPose = false,
        sun = V(3, 4, 5),
      } = {}
    ) {
      if (actor !== prev) {
        if (!textures.has(actor)) textures.set(actor, groom(actor));
        uniforms.paths.value = textures.get(actor);
        uniforms.paint.value.setHex(dye[actor.id]);
        uniforms.scale.value = actor.id === 6 ? 0.52 : 1;
        actor.face.add(object);
        prev = actor;
        drag.set(0, 0, 0);
        velocity.set(0, 0, 0);
        lastRot = actor.stats.neck;
      }
      actor.face.getWorldQuaternion(q).invert();
      target
        .set(cos(dir * D), 0.135, -sin(dir * D))
        .applyQuaternion(q)
        .multiplyScalar(0.013 * speed);
      dt = clamp(dt, 0, 0.075);
      let twist = clamp((actor.stats.neck - lastRot) / max(dt, 0.001), -140, 140);
      lastRot = actor.stats.neck;
      if (wet != null) rain = wet;
      else rain = lerp(rain, rainfall, 1 - Math.exp(-dt * (rainfall >= rain ? 1.12 : 0.48)));
      if (staticPose) {
        drag.copy(target);
        velocity.set(0, 0, 0);
        uniforms.lean.value.set(0, 0, 0);
      } else
        for (let i = 0; i < 5; i++) {
          let h = dt / 5;
          velocity
            .addScaledVector(force.subVectors(target, drag), h * 89)
            .multiplyScalar(Math.exp(-h * (10 + rain * 6)));
          drag.addScaledVector(velocity, h);
        }
      // Keep every root in a wide shot, sampling the same path at six
      // intervals instead of twenty-four when the whole character is visible.
      const step = compact ? 4 : 1;
      uniforms.stepSize.value = step;
      geo.setDrawRange(0, N / step + 1);
      geo.instanceCount = count;
      uniforms.seconds.value = t;
      uniforms.wind.value.copy(drag);
      uniforms.wet.value = rain;
      uniforms.sun.value.copy(sun);
      if (!staticPose) uniforms.lean.value.lerp(turn.set(0.00018 * twist, 0, 0), 1 - Math.exp(-dt * 8));
      uniforms.showRoots.value = highlight ? 1 : 0;
      return rain;
    },
  };
}
