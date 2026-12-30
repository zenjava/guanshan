// The seed is chosen once per page. A fixed seed outside a browser keeps unit
// tests reproducible. In a URL both ?cloudSeed=237 and named seeds are supported.
export function chooseCloudSeed(search = globalThis.location?.search, random = Math.random) {
  if (typeof search !== 'string') return 4595491;
  const token = new URLSearchParams(search).get('cloudSeed')?.trim();
  if (!token) return Math.floor(random() * 4294967296) >>> 0;
  if (/^\d{1,10}$/.test(token)) return Number(token) >>> 0;
  let key = 2166136261;
  for (const ch of token) key = Math.imul(key ^ ch.codePointAt(0), 16777619);
  return key >>> 0;
}
export const cloudSeed = globalThis.document?.getElementById('loading')?.cloudSeed ?? chooseCloudSeed();
const N = 256;
let cache;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x) => Math.min(1, Math.max(0, x));

// A seamless low-frequency column moisture map plus three faster, decorrelated
// fields for local circulation, cloud growth and erosion. No textures mutate in-frame.
export function cloudPixels(key = cloudSeed) {
  if (cache && key === cloudSeed) return cache;
  const pixels = new Uint8Array(N * N * 4),
    field = new Float32Array(N * N);
  let seed = key;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < field.length; i++) field[i] = rnd();
  const f = (x, y, n) => field[(x & (n - 1)) + N * (y & (n - 1))];
  function noise(x, y, n) {
    let u = (x * n) / N,
      v = (y * n) / N,
      i = Math.floor(u),
      j = Math.floor(v);
    u -= i;
    v -= j;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    return mix(mix(f(i, j, n), f(i + 1, j, n), u), mix(f(i, j + 1, n), f(i + 1, j + 1, n), u), v);
  }
  let sum = 0,
    squares = 0;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let f = 0,
        s = 0;
      for (let k = 0; k < 6; k++) {
        const w = 0.527 ** k;
        s += w;
        f += w * noise(x + 29 * k + 101, y + 21 * k + 78, 4 << k);
      }
      const i = 4 * (x + N * y),
        r = Math.round((255 * f) / s);
      sum += r;
      squares += r * r;
      pixels[i] = r;
      pixels[i + 1] = Math.round(255 * noise(x, y, 8));
      pixels[i + 2] = Math.round(255 * noise(x, y, 32));
      pixels[i + 3] = Math.round(255 * noise(y + 97, 183 - x, 8));
    }
  // Keep the weather selector in charge of coverage despite a random landscape.
  const mean = sum / (N * N),
    gain = 0.125 / Math.sqrt(Math.max(1, squares / (N * N) - mean * mean));
  for (let i = 0; i < pixels.length; i += 4)
    pixels[i] = Math.round(255 * clamp(0.407 + (pixels[i] - mean) * gain));
  // Start on a clear morning, keeping direct light at the surveyed site. Pick
  // a translation of the whole tile, never a cutout that tracks the camera.
  let shiftX = 0,
    shiftZ = 0,
    best = -Infinity;
  for (let i = 0; i < 48; i++) {
    const dx = Math.floor(rnd() * N),
      dz = Math.floor(rnd() * N);
    const sample = (x, z) => value(pixels, x * 0.00156 + dx / N, z * 0.00156 + dz / N, 0);
    const sun = sample(-154, 115) * 0.52 + sample(-130, 115) * 0.24 + sample(-154, 135) * 0.24;
    let score = -Math.max(0, sun - 0.369) * 9;
    // Prefer broken cloud in each sector, avoiding an empty view from the ground.
    for (let sector = 0; sector < 4; sector++) {
      let count = 0;
      for (let k = 0; k < 10; k++) {
        const a = sector * Math.PI * 0.5 + k * 0.166;
        for (const r of [162, 285, 437, 623])
          count += sample(Math.sin(a) * r, Math.cos(a) * r) > 0.526 ? 1 : 0;
      }
      score -= Math.abs(count / 40 - 0.18) + 0.24 * (count === 0);
    }
    if (score > best) {
      shiftX = dx;
      shiftZ = dz;
      best = score;
    }
  }
  const out = new Uint8Array(pixels.length);
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = (z * N + x) * 4,
        j = (((z + shiftZ) & 255) * N + ((x + shiftX) & 255)) * 4;
      out[i] = pixels[j];
      out[i + 1] = pixels[j + 1];
      out[i + 2] = pixels[j + 2];
      out[i + 3] = pixels[j + 3];
    }
  if (key === cloudSeed) cache = out;
  return out;
}

// Bilinear reconstruction at texel centres, as used by the sky shader.
function channelAt(tile, bottom, top, l, r, du, dv, channel) {
  const f = tile[bottom + l + channel] * (1 - du) + tile[bottom + r + channel] * du;
  const g = tile[top + l + channel] * (1 - du) + tile[top + r + channel] * du;
  return (f + (g - f) * dv) / 255;
}

function value(tile, x, z, channel) {
  const u = x * 256 - 0.5,
    v = z * 256 - 0.5;
  const a = Math.floor(u),
    b = Math.floor(v),
    du = u - a,
    dv = v - b;
  const l = (a & 255) << 2,
    r = ((a + 1) & 255) << 2;
  const bottom = (b & 255) << 10,
    top = ((b + 1) & 255) << 10;
  return channelAt(tile, bottom, top, l, r, du, dv, channel);
}

// Integrate all offsets. Reversing the wind changes the velocity without rotating
// any existing cloud. The differential velocity is bounded by a mixing time.
export function advanceClouds(s, h) {
  if (s.wind <= 0) return;
  const speed = Math.hypot(s.vx, s.vz);
  const dt = h * (s.reducedSkyMotion ? 0.38 : 1);
  s.cloudX += dt * s.vx * 1.52;
  s.cloudZ += dt * s.vz * 1.52;
  const lift = (0.29 + 0.118 * speed) * (0.67 + 0.52 * Math.max(0, s.sun.y) + 0.61 * s.storm);
  s.cloudLift += dt * lift;
  const memory = 1 - Math.exp(-dt / 12);
  s.shearX += memory * (s.vx * 7.21 - s.shearX);
  s.shearZ += memory * (s.vz * 7.21 - s.shearZ);
  // Lower cloud parcels advect more slowly, while a cross-stream component
  // continually moves the smaller eddies through the large-scale footprint.
  s.eddyX += dt * (s.vx * 0.000831 - s.vz * 0.000293 + lift * 0.00191);
  s.eddyZ += dt * (s.vz * 0.000831 + s.vx * 0.000293 - lift * 0.00129);
}

export function cloudDensity(x, z, s, tile = cloudPixels()) {
  const u = (x - s.cloudX) * 0.00156,
    v = (z - s.cloudZ) * 0.00156;
  const a = u * 2.176 + s.eddyX + 0.451,
    b = v * 2.176 + s.eddyZ + 0.76;
  // The four eddy channels share the same texel footprint. Keep the
  // interpolation order and precision aligned with the scalar sky sampler.
  const px = a * N - .5, pz = b * N - .5;
  const i = Math.floor(px), j = Math.floor(pz), du = px - i, dv = pz - j;
  const l = (i & 255) << 2, r = ((i + 1) & 255) << 2;
  const bottom = (j & 255) << 10, top = ((j + 1) & 255) << 10;
  const green = channelAt(tile, bottom, top, l, r, du, dv, 1) - .5;
  const alpha = channelAt(tile, bottom, top, l, r, du, dv, 3) - .5;
  const red = channelAt(tile, bottom, top, l, r, du, dv, 0);
  const blue = channelAt(tile, bottom, top, l, r, du, dv, 2);
  const broad = value(tile, u + 0.037 * alpha, v - 0.037 * green, 0);
  return (
    broad + 0.179 * (red - 0.407) + 0.064 * (blue - 0.5) + 0.046 * green
  );
}

// Puddles and the full volume sample the identical two-tier weather field.
// The alpha channel is a second smooth component for horizontal rotation.
export const cloudPatternGLSL = `
 uniform vec2 uCloudEddy;
 uniform vec3 uCloudFlow;
 float cloudDensityAt(vec2 uv,float lod){
   vec4 b=textureLod(cloudMap,uv*2.176+uCloudEddy+vec2(.451,.76),lod+.38);
   vec2 curl=(b.ag-.5)*vec2(.037,-.037);
   float broad=textureLod(cloudMap,uv+curl,lod).r;
   return broad+.179*(b.r-.407)+.064*(b.b-.5)+.046*(b.g-.5);
 }
`;

// Project the active light only. Below this solar altitude the radiation
// term in climate-flow is already zero, so moonlight never dries the paving.
export function cloudLight(x, y, z, state) {
  const lunar = state.sun.y < -.028 && state.moon;
  if (lunar && lunar.y <= 0) return 1;
  const light = lunar || state.sun;
  const h = Math.max(40, 165 - y) / Math.max(0.04, light.y);
  const density = cloudDensity(x + h * light.x, z + h * light.z, state);
  const edge = 0.536 - 0.142 * state.cloud - 0.101 * state.rain + (lunar ? state.nightClearing : 0);
  const t = clamp((density - edge + 0.067) / 0.162);
  return 1 - (lunar ? .67 : 0.142 + 0.268 * state.cloud) * t * t * (3 - 2 * t);
}
