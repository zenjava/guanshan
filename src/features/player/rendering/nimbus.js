import * as T from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

const bodyMin = [-1.23, -.68, -1.98];
const bodyMax = [1.23, .73, 1.93];
const proxyMin = [-1.48, -.94, -7.08];
const proxyMax = [1.48, .78, 1.95];
const { smoothstep, clamp } = T.MathUtils;

// Flattened cloud deck, offset forward billows, and a small upwelling at the rear.
const lobes = [
  [0, -.17, .31, .72, .30, 1.15],
  [-.39, -.10, .45, .41, .29, .60],
  [.42, -.10, .28, .43, .28, .57],
  [-.35, .07, .91, .38, .34, .45],
  [.07, .12, 1.07, .47, .42, .58],
  [.46, .02, .88, .36, .32, .48],
  [-.57, -.12, -.19, .29, .22, .53],
  [.38, -.10, -.38, .39, .27, .43],
  [-.12, -.10, -.38, .48, .39, .62],
  [-.02, -.18, -.86, .43, .27, .42],
  [.04, -.12, -1.11, .30, .25, .43],
  [.18, -.02, -1.37, .24, .23, .29],
  [.24, .12, -1.52, .18, .24, .21],
  [.24, .32, -1.45, .15, .18, .22],
  [.22, .41, -1.26, .115, .115, .21],
  [-.76, -.09, .69, .25, .27, .33],
  [-.64, .115, .41, .23, .24, .29],
  [-.64, -.22, -.39, .26, .20, .31],
  [-.47, -.26, 1.09, .31, .23, .37],
  [.67, -.20, .91, .28, .19, .35],
  [.51, .09, -.16, .23, .24, .26],
  [-.19, -.29, 1.18, .27, .22, .41],
  [.22, .17, .53, .39, .27, .47],
];
const perlin = new ImprovedNoise();

function texture(data, x, y, z, format) {
  const map = new T.Data3DTexture(data, x, y, z);
  map.format = format;
  map.minFilter = map.magFilter = T.LinearFilter;
  map.unpackAlignment = 1;
  map.needsUpdate = true;
  return map;
}

// Prebake multiscale density and directional light transmission for the cloud core.
function bakeBody() {
  const [nx, ny, nz] = [160, 96, 240];
  const density = new Float32Array(nx * ny * nz);
  const data = new Uint8Array(density.length * 2);
  const steps = bodyMax.map((hi, i) => (hi - bodyMin[i]) / ([nx, ny, nz][i] - 1));
  for (let z = 0; z < nz; z++) {
    const pz = bodyMin[2] + z * steps[2];
    for (let y = 0; y < ny; y++) {
      const py = bodyMin[1] + y * steps[1];
      const row = lobes.filter(([,cy,cz,,ry,rz]) =>
        Math.abs(py-cy) < ry+.36 && Math.abs(pz-cz) < rz*(1+.36/ry));
      for (let x = 0; x < nx; x++) {
        const px = bodyMin[0] + x * steps[0];
        let distance = 5;
        for (const [cx, cy, cz, rx, ry, rz] of row) {
          const next = (Math.sqrt(((px - cx) / rx)**2 + ((py - cy) / ry)**2 + ((pz - cz) / rz)**2) - 1) * ry;
          const h = Math.max(.117 - Math.abs(distance - next), 0) / .117;
          distance = Math.min(distance, next) - h * h * .02925;
        }
        if (distance > .235) continue;
        const large = perlin.noise(px * 4.8 + 8.3, py * 5.5 + 9.8, pz * 4.7 + 13.9);
        const ripple = perlin.noise(px * 10.3 + 24.7, py * 12.4 + 11.0, pz * 11.2 + 3.7);
        const wisps = perlin.noise(px * 25.5 + 11.2, py * 28.4 + 8.2, pz * 27.7 + 17.5);
        const thickness = -distance + large * .192 + ripple * .071 + wisps * .026;
        density[x + nx * (y + ny * z)] =
          smoothstep(thickness, -.044, .075) * (.85 + .15 * large);
      }
    }
  }

  const offsets = [.075, .18, .32, .51, .76, 1.12].map(distance => [
    Math.round(-.59 * distance / steps[0]),
    Math.round(.75 * distance / steps[1]),
    Math.round(.30 * distance / steps[2]),
  ]);
  for (let z = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const index = x + nx * (y + ny * z);
        const current = density[index];
        data[index * 2] = Math.round(current * 255);
        if (!current) { data[index * 2 + 1] = 255; continue; }
        let opticalDepth = current * .16;
        for (const [dx, dy, dz] of offsets) {
          const sx = x + dx, sy = y + dy, sz = z + dz;
          if (sx >= 0 && sx < nx && sy < ny && sz < nz) {
            opticalDepth += density[sx + nx * (sy + ny * sz)] * .74;
          }
        }
        data[index * 2 + 1] = Math.round(Math.exp(-opticalDepth) * 255);
      }
    }
  }
  return texture(data, nx, ny, nz, T.RGFormat);
}

function bakeTurbulence() {
  const n = 56;
  const data = new Uint8Array(n ** 3);
  const span = 8;
  // Weighted opposite faces provide a seamless volume as the wake advects.
  for (let z = 0; z < n; z++) {
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const ux = x / n, uy = y / n, uz = z / n;
        let value = 0;
        for (let dz = 0; dz <= 1; dz++) {
          for (let dy = 0; dy <= 1; dy++) {
            for (let dx = 0; dx <= 1; dx++) {
              const blend = (dx ? ux : 1 - ux) * (dy ? uy : 1 - uy) * (dz ? uz : 1 - uz);
              value += blend * perlin.noise(
                17.3 + (ux - dx) * span,
                4.7 + (uy - dy) * span,
                23.2 + (uz - dz) * span,
              );
            }
          }
        }
        data[x + n * (y + n * z)] = Math.round(clamp(.5 + value, 0, 1) * 255);
      }
    }
  }
  const map = texture(data, n, n, n, T.RedFormat);
  map.wrapS = map.wrapT = map.wrapR = T.RepeatWrapping;
  return map;
}

export function createNimbus() {
  const min = new T.Vector3(...proxyMin);
  const max = new T.Vector3(...proxyMax);
  const size = max.clone().sub(min);
  const center = max.clone().add(min).multiplyScalar(.5);
  const geometry = new T.BoxGeometry(...size.toArray());
  geometry.translate(...center.toArray());
  const material = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: T.BackSide,
    toneMapped: false,
    uniforms: {
      boxMin: { value: min },
      boxMax: { value: max },
      bodyMin: { value: new T.Vector3(...bodyMin) },
      bodyMax: { value: new T.Vector3(...bodyMax) },
      bodyMap: { value: bakeBody() },
      turbulence: { value: bakeTurbulence() },
      localEye: { value: new T.Vector3() },
      time: { value: 0 },
      travel: { value: 0 },
      speed: { value: 0 },
      wake: { value: 0 },
      quality: { value: 46 },
    },
    vertexShader: `
      out vec3 localPoint;
      void main() {
        localPoint = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision highp sampler3D;
      in vec3 localPoint;
      out vec4 result;
      uniform vec3 boxMin;
      uniform vec3 boxMax;
      uniform vec3 bodyMin;
      uniform vec3 bodyMax;
      uniform vec3 localEye;
      uniform mat4 projectionMatrix;
      uniform mat4 modelViewMatrix;
      uniform sampler3D bodyMap;
      uniform sampler3D turbulence;
      uniform float time;
      uniform float travel;
      uniform float speed;
      uniform float wake;
      uniform int quality;

      vec2 volumeSpan(vec3 eye, vec3 direction, vec3 low, vec3 high) {
        vec3 a = (low - eye) / direction;
        vec3 b = (high - eye) / direction;
        vec3 nearAxis = min(a, b);
        vec3 farAxis = max(a, b);
        return vec2(max(nearAxis.x, max(nearAxis.y, nearAxis.z)),
                    min(farAxis.x, min(farAxis.y, farAxis.z)));
      }

      vec2 core(vec3 p) {
        if (p.z < bodyMin.z || abs(p.x) > 1.19 || abs(p.y) > .71) return vec2(0.0);
        p.x += sin(time * .87 + p.z * 3.3) * .040;
        p.y += cos(time * .74 + p.x * 3.2 + p.z * 2.7) * .023;
        vec3 wind = vec3(.025 * time, -.04 * time, travel * .17);
        float swirl = texture(turbulence, p * .52 + wind).r - .5;
        p.xy += vec2(.068, .087) * swirl;
        float billow = texture(turbulence, p * 1.39 + wind * .6).r - .5;
        float fine = texture(turbulence, p * 4.1 + wind).r - .5;
        p.yz += vec2(.055, -.043) * billow + vec2(.022, .016) * fine;
        vec3 uvw = (p - bodyMin) / (bodyMax - bodyMin);
        if (any(lessThanEqual(uvw, vec3(0.0))) || any(greaterThanEqual(uvw, vec3(1.0)))) return vec2(0.0, 1.0);
        vec2 cloud = texture(bodyMap, uvw).rg;
        if (cloud.r < .002) return vec2(0.0);
        float filaments = texture(turbulence, p * vec3(1.38, 1.22, .83) + vec3(0.0, 0.0, travel * .085)).r;
        float lace = texture(turbulence, p * vec3(3.8, 4.2, 2.5) + wind * 1.6).r;
        cloud.r *= smoothstep(.05, .72, .39 * cloud.r + .48 * filaments + .25 * lace);
        float micro = texture(turbulence, p * 9.8 + wind).r - .5;
        float ridge = .51 * billow + .34 * fine + .19 * micro;
        cloud.r = smoothstep(.035, .62, cloud.r + ridge * smoothstep(.0, .12, cloud.r)) * .88;
        float sunward = texture(bodyMap, uvw + vec3(-.016,.039,.005)).r;
        float relief = clamp(cloud.r - sunward, -.4, .5);
        cloud.g *= .79 + .59 * relief;
        cloud.g = clamp(cloud.g + .27 * billow + .19 * fine + .105 * micro, .0, 1.0);
        return cloud;
      }

      float plume(vec3 p, float reach, out vec3 tint) {
        tint = vec3(.84, .92, 1.0);
        float d = -.57 - p.z;
        if (d <= 0.0 || d >= reach || wake < .01) return 0.0;
        float age = d / reach;
        float boost = smoothstep(.645, .98, speed);
        float radius = .245 + .025 * d;
        vec2 q = vec2(p.x * .39, p.y + .175);
        if (length(q) > radius * 2.4) return 0.0;
        vec3 flow = vec3(p.xy, (p.z + travel * 7.0) * .24);
        float roll = texture(turbulence, flow * .76).r - .5;
        float curl = texture(turbulence, flow * 2.3).r - .5;
        float fleck = texture(turbulence, flow * 5.2).r - .5;
        q += radius * (.15 + .56 * age) * vec2(roll, curl * .48 + roll * .67);
        float dist = pow(dot(q*q, q*q), .25);
        float billow = dist / radius - (.45 * roll + .33 * curl + .19 * fleck) * (.35 + age);
        float vapor = exp(-1.65 * billow * billow) * (1.0 + .56 * curl + .35 * fleck);
        float fade = 1.0 - smoothstep(.58, 1.0, age);
        float smoke = vapor * (1.0 - .66 * age) * 3.65;
        float shock = .5 + .5 * cos(12.0 * log(1.0 + d) + d * 3.8);
        float jetRadius = (.209 + .031 * shock + .024 * curl) * (1.0 - smoothstep(.96, 3.95, d));
        float r = dist / max(.001, jetRadius);
        float flame = boost * exp(-r*r) * (1.0 - smoothstep(1.1, 3.65, d));
        float heat = flame * (.67 + .33 * shock);
        vec3 amber = mix(vec3(1.65,.25,.025), vec3(1.55,.80,.22), smoothstep(.05,.4,heat));
        tint = mix(tint, amber, smoothstep(.002,.12,heat));
        tint = mix(tint, vec3(1.45,1.24,.97), smoothstep(.25,.78,heat));
        return (1.0 - smoothstep(1.12, 1.47, abs(p.x))) * (smoke + 15.0 * flame) * fade * smoothstep(.0,.31,d) * smoothstep(.0,.45,wake);
      }

      void main() {
        vec3 ray = normalize(localPoint - localEye);
        float wakeLength = 1.47 + wake * 4.55;
        vec3 nearBox = boxMin;
        nearBox.z = max(nearBox.z, -.57 - wakeLength);
        vec2 span = volumeSpan(localEye, ray, nearBox, boxMax);
        float start = max(0.0, span.x);
        float end = span.y;
        if (start >= end) discard;
        float stride = (end - start) / float(quality);
        // Fixed low-amplitude jitter removes slicing without changing between frames.
        float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        vec3 p = localEye + ray * (start + stride * (.21 + .58 * jitter));
        vec4 accum = vec4(0.0);
        vec3 surface = p;
        for (int i = 0; i < 160; i++) {
          if (i >= quality || accum.a > .993) break;
          vec2 cloud = core(p);
          vec3 mist;
          float exhaust = plume(p, wakeLength, mist);
          float coreDepth = cloud.r * 13.0;
          float total = coreDepth + exhaust;
          if (total > .006) {
            float light = pow(cloud.g, 1.32) * (.48 + .52 * smoothstep(-.53, .27, p.y));
            vec3 shadow = vec3(.215, .290, .385);
            vec3 sunlight = vec3(1.15, 1.045, .86);
            vec3 lit = mix(shadow, sunlight, light * .96 + .04);
            lit = mix(lit, vec3(.68, .53, .36), .17 * (1.0 - smoothstep(-.55, .12, p.y)));

            vec3 sampleColor = mix(mist, lit, coreDepth / total);
            float alpha = 1.0 - exp(-total * stride);
            if (accum.a < .025) surface = p;
            accum.rgb += (1.0 - accum.a) * alpha * sampleColor;
            accum.a += (1.0 - accum.a) * alpha;
          }
          p += ray * stride;
        }
        if (accum.a < .003) discard;
        // Depth-test against the actual cloud front, not the bounding box.
        vec4 clip = projectionMatrix * modelViewMatrix * vec4(surface, 1.);
        gl_FragDepth = .5 + .5 * clip.z / clip.w;
        result = linearToOutputTexel(vec4(accum.rgb / accum.a, accum.a));
      }
    `,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.renderOrder = 10;
  mesh.name = '筋斗云';
  mesh.position.y = -.31;
  const uniforms = material.uniforms;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const eye = mesh.worldToLocal(camera.getWorldPosition(uniforms.localEye.value));
    uniforms.quality.value = eye.lengthSq() < 20 ? 152 : 96;
  };
  function update(dt, time, speed) {
    uniforms.time.value = time;
    uniforms.speed.value = speed;
    uniforms.travel.value += dt * (.2 + speed * .92);
    const wake = uniforms.wake;
    wake.value = T.MathUtils.damp(wake.value, speed, speed > wake.value ? 1.7 : .93, dt);
  }
  function hide() {
    mesh.visible = false;
    uniforms.wake.value = 0;
  }
  return { mesh, update, hide };
}
