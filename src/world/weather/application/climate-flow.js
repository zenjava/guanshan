import {thinFilm} from '../../water/rendering/film.js';
import { cloudLight } from '../rendering/climate-cloud.js';
import {roof as fanRoof} from '../../../../sculta/architecture.mjs';
// One sample per square metre. Model +Z is the 58° forecourt bearing and
// +X points toward 328°. Geographic wind directions are mapped by site.js.
// Face blocking and projection are 2D near the ground, blended into free air over the roof.
export const FIELD_SIZE = 64;
const N = FIELD_SIZE,
  COUNT = N * N;
const clamp = (a, x = 0, y = 1) => Math.max(x, Math.min(y, a));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (x) => x * x * (3 - 2 * x);
export const smooth = (a, b, x) => ease(clamp((x - a) / (b - a)));
const matrix = () => new Float32Array(COUNT);
const rounded = (x) => Math.min(255, Math.max(0, Math.round(x)));
const idx = (x, z) =>
  Math.min(N - 1, Math.max(0, Math.floor(z + N * 0.5))) * N +
  Math.min(N - 1, Math.max(0, Math.floor(x + N * 0.5)));
// Local rain interception surface from the roof, the stairs and the granite retaining terraces.
export function roofY(x, z) {
  let ax = Math.abs(x),
    az = Math.abs(z);
  const {extent,capX,capZ,eave,rise}=fanRoof;
  if (ax <= extent && az <= extent) {
    const s = clamp(Math.min((extent - ax) / (extent-capX), (extent - az) / (extent-capZ)));
    let top = eave + .016 + rise * s * (0.81 + 0.19 * s);
    if (ax < capX+.056 && az < 1.25) top += 0.56 * Math.pow(1 - az / 1.25, 1.37);
    return top;
  }
  if (Math.abs(x + 12.43) <= 2.595 && Math.abs(z - 1.1) <= 7.56) {
    const q = clamp(1 - Math.abs(Math.abs(z - 1.1) - 3.76) / 3.79);
    return 7.103 + 0.99 * Math.pow(q, 1.41);
  }
  return -100;
}
export function hardY(x, z) {
  if (x >= -17.2 && x < 12.76 && z >= -10.9 && z <= 12.98) {
    if (x > 10.92) {
      if (z <= 8) return 2.085;
      if (z <= 11.666) return Math.max(0, 2.085 - Math.floor((z - 7.976) / 0.3074) * 0.17375);
    }
    if (Math.abs(x) < 1.82 && z < 10.051 && z > 8.8)
      return Math.min(0.719, 0.18 + 0.18 * Math.floor((10.051 - z) / 0.301));
    return 0;
  }
  if (x >= -17.24 && x < 16.8 && z < -10.79 && z >= -17.374) {
    const k = Math.floor((-10.79 - z) / 1.644);
    if (x < 12.91 + k * 1.41) return [2.082, 4.379, 6.258, 7.855][Math.min(k, 3)];
  }
  if (x > 12.76 && x < 14.87 && z < 6 && z >= -12.34) return 4.062;
  if (x >= 14.87 && x < 16.45 && z < 2.04 && z >= -14) return 5.864;
  if (Math.abs(x - 11.724) < 0.82 && z >= 12.746 && z < 14.762)
    return -Math.floor((z - 12.746) / 0.336) * 0.1845;
  if (x >= 10.66 && x <= 12.9 && z >= 14.762 && z <= 16.59) return -1.107;
  if (x > 12 && x < 26.38 && Math.abs(z - 15.72 - (x - 12.47) * 0.416) < 0.91) {
    if (x < 17.06) return -1.107 - clamp((x - 12.47) / 4.59) * 2.749;
    if (x < 18.917) return -3.856;
    return -3.856 - clamp((x - 18.917) / 6.973) * 4.684;
  }
  return -100;
}
export function cover(x, y, z) {
  return Math.max(
    (1 - smooth(8.74, 9.07, Math.max(Math.abs(x), Math.abs(z)))) * (1 - smooth(8.1, 8.38, y)),
    (1 - smooth(-0.02, 0.17, Math.max(Math.abs(x + 12.43) - 2.42, Math.abs(z - 1.1) - 7.44))) *
      (1 - smooth(6.91, 7.24, y)),
  );
}
function sample(q, gx, gz) {
  const x = clamp(gx, 0, N - 1.00001),
    z = clamp(gz, 0, N - 1.00001),
    i = Math.floor(x),
    j = Math.floor(z),
    k = j * N + i;
  return interpolate(q, k, x - i, z - j);
}
function interpolate(q, k, dx, dz) {
  return mix(mix(q[k], q[k + 1], dx), mix(q[k + N], q[k + N + 1], dx), dz);
}
// Ray versus the two main eave envelopes. The roof heights are conservative so
// the slabs on the far side dry more slowly as the sun moves behind the building.
export function inShadow(x, y, z, sun) {
  const dx = 1 / (sun.x || 1e-9),
    dz = 1 / (sun.z || 1e-9);
  const blocks = (x0, x1, z0, z1, h) => {
    if (y >= h) return false;
    const a = (x0 - x) * dx,
      b = (x1 - x) * dx,
      c = (z0 - z) * dz,
      d = (z1 - z) * dz;
    return (
      Math.max(0.02, Math.min(a, b), Math.min(c, d)) <
      Math.min((h - y) / sun.y, Math.max(a, b), Math.max(c, d))
    );
  };
  return (
    sun.y <= 0 || blocks(-9.034, 9.034, -9.034, 9.034, 8.31) || blocks(-15.025, -9.835, -6.46, 8.66, 7.09)
  );
}
export function makeField(state) {
  const bed = matrix(),
    solid = matrix(),
    surface = matrix(),
    links = matrix(),
    pit = matrix(),
    material = matrix();
  let U = matrix(),
    V = matrix(),
    A = matrix(),
    B = matrix(),
    pressure = matrix(),
    next = matrix();
  // Wall connectivity stays fixed until the ground changes. Isolated
  // cells always have zero pressure after initialization.
  const fluid = new Uint16Array(COUNT);
  let fluidCount=0;
  const div = matrix(),
    water = matrix(),
    drop = matrix(),
    film = matrix(),
    onSlope = new Uint8Array(COUNT);
  const sheet=thinFilm(N),balance={rain:0,sinks:0,stored:0,openEdge:0,roof:0};
  const velocities = new Uint8Array(4 * COUNT),
    moisture = new Uint8Array(4 * COUNT);
  let ground = () => 0,
    revision = 0, flowRevision = 0;
  function initialize(sampleGround = ground) {
    ground = sampleGround;
    links.fill(0);
    fluidCount=0;
    pressure.fill(0);
    next.fill(0);
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        const i = z * N + x,
          px = x + 0.5 - N / 2,
          pz = z + 0.5 - N / 2;
        const roof = roofY(px, pz),
          hard = hardY(px, pz);
        bed[i] = Math.max(hard, ground(px, pz));
        surface[i] = Math.max(bed[i], roof);
        solid[i] = roof > -99 ? 1 : 0;
        material[i] = solid[i] ? 1 : hard > -99 ? 0.73 : 0.18;
        // A shallow depression in a paver retains water after the neighbouring slab drains.
        pit[i] =
          solid[i]?0.043:0.056 +
          0.123 * (0.5 + 0.5 * Math.sin(x * 12.575 + z * 3.124 + 1.841 * Math.cos(z * 0.6 + x * 0.754)));
        velocities[i * 4 + 2] = rounded((bed[i] + 12) * 8);
        velocities[i * 4 + 3] = rounded((surface[i] + 12) * 8);
        moisture[4 * i + 3] = 255;
      }
    for (let j = 0; j < COUNT; j++) {
      if (!j || j < N || j >= COUNT - N || j % N === 0 || j % N === N - 1) {
        onSlope[j] = 0;
        continue;
      }
      let lowest = j,
        lo = surface[j] - 0.017;
      for (const k of [j - 1, j + 1, j - N, j + N]) {
        if (!solid[k]) links[j]++;
        if (surface[k] < lo) {
          lowest = k;
          lo = surface[k];
        }
      }
      if(!solid[j] && links[j]>0)fluid[fluidCount++]=j;
      onSlope[j] = lowest !== j ? 1 : 0;
    }
    for (let j = 0; j < COUNT; j++) {
      U[j] = state.vx * (1 - solid[j]);
      V[j] = state.vz * (1 - solid[j]);
    }
    for (let j = 0; j < 4; j++) wind(0.125);
    pack();
  }
  // Neutral inlet plus advected fluctuations. Ghost cells enforce zero normal flux at walls.
  function wind(dt) {
    const freeX = state.vx,
      freeZ = state.vz,
      speed = state.wind;
    if (speed < 0.001) {
      U.fill(0);
      V.fill(0);
      pressure.fill(0);
      return;
    }
    const vorticity = state.windClock * 0.72;
    const tau = 1 - Math.exp(-dt * 0.44),
      nu = 0.122 * dt;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * N + i;
        if (solid[k]) {
          A[k] = B[k] = 0;
          continue;
        }
        const longitudinal = state.cosWind * i + state.sinWind * j;
        const transverse = state.cosWind * j - state.sinWind * i;
        const gust =
          1 +
          0.128 * Math.sin(vorticity - 0.33 * longitudinal + 0.173 * transverse) +
          0.072 * Math.cos(0.219 * transverse - 0.114 * longitudinal - vorticity * 0.35);
        const across = 0.095 * Math.sin(0.35 * longitudinal - vorticity * 1.82 + 0.18 * transverse);
        const inletX = freeX * gust - freeZ * across,
          inletZ = freeZ * gust + freeX * across;
        if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) {
          A[k] = inletX;
          B[k] = inletZ;
          continue;
        }
        // Semi-Lagrangian backtrace, small Laplacian viscosity and pressure forcing.
        // Both velocity components backtrace to the same four cells.
        const px = clamp(i - U[k] * dt, 0, N - 1.00001),
          pz = clamp(j - V[k] * dt, 0, N - 1.00001);
        const x = Math.floor(px), z = Math.floor(pz), base = z * N + x;
        const u = interpolate(U, base, px - x, pz - z),
          v = interpolate(V, base, px - x, pz - z);
        const slopeX = (bed[k + 1] - bed[k - 1]) * 0.5,
          slopeZ = (bed[k + N] - bed[k - N]) * 0.5;
        const slope = clamp(slopeX * state.cosWind + slopeZ * state.sinWind, -0.74, 0.61);
        const drag = 1 - dt * (0.055 + 0.48 * (1 - 0.25 * links[k]) - 0.125 * slope);
        A[k] = (mix(u, inletX, tau) + nu * (U[k + 1] + U[k - 1] + U[k + N] + U[k - N] - 4 * U[k])) * drag;
        B[k] = (mix(v, inletZ, tau) + nu * (V[k + 1] + V[k - 1] + V[k + N] + V[k - N] - 4 * V[k])) * drag;
      }
    for (let j = 1; j < N - 1; j++)
      for (let i = 1; i < N - 1; i++) {
        const k = j * N + i;
        if (solid[k]) {
          div[k] = pressure[k] = 0;
          continue;
        }
        div[k] =
          0.5 *
          ((solid[k + 1] ? -A[k] : A[k + 1]) -
            (solid[k - 1] ? -A[k] : A[k - 1]) +
            (solid[k + N] ? -B[k] : B[k + N]) -
            (solid[k - N] ? -B[k] : B[k - N]));
        pressure[k] *= 0.57;
      }
    for (let l = 0; l < 10; l++) {
      for(let index=0;index<fluidCount;index++){
        const k=fluid[index];
        next[k]=(pressure[k+1]+pressure[k-1]+pressure[k+N]+pressure[k-N]-div[k])/links[k];
      }
      const tmp = pressure;
      pressure = next;
      next = tmp;
    }
    for (let j = 1; j < N - 1; j++)
      for (let i = 1; i < N - 1; i++) {
        const k = j * N + i;
        if (solid[k]) continue;
        const gx =
          0.5 *
          ((solid[k + 1] ? pressure[k] : pressure[k + 1]) - (solid[k - 1] ? pressure[k] : pressure[k - 1]));
        const gz =
          0.5 *
          ((solid[k + N] ? pressure[k] : pressure[k + N]) - (solid[k - N] ? pressure[k] : pressure[k - N]));
        const u = A[k] - gx,
          v = B[k] - gz;
        A[k] = clamp(u, -1.9 * speed, 1.9 * speed) * ((u > 0 ? solid[k + 1] : solid[k - 1]) ? 0.07 : 1);
        B[k] = clamp(v, -1.9 * speed, 1.9 * speed) * ((v > 0 ? solid[k + N] : solid[k - N]) ? 0.07 : 1);
      }
    const a = U,
      b = V;
    U = A;
    V = B;
    A = a;
    B = b;
  }
  function windAt(x, y, z, out = {}) {
    if (!state.wind) {
      out.x = out.z = 0;
      return out;
    }
    const lx = x + N * 0.5 - 0.5,
      lz = z + N * 0.5 - 0.5;
    const inField = 1 - smooth(29, 32, Math.max(Math.abs(x), Math.abs(z)));
    const surfaceY = sample(bed, lx, lz);
    const above = y - surfaceY;
    const weight = inField * (1 - smooth(6, 12, y));
    const profile = mix(1, clamp(Math.log1p(Math.max(0.03, above) / 0.17) / 4.091, 0.09, 1.25), inField);
    out.x = mix(state.vx, sample(U, lx, lz), weight) * profile;
    out.z = mix(state.vz, sample(V, lx, lz), weight) * profile;
    return out;
  }
  function wetAt(x, y, z) {
    const local = sample(film, x + N / 2 - 0.5, z + N / 2 - 0.5);
    return (1 - cover(x, y, z)) * mix(local, state.wet, smooth(29, 32, Math.max(Math.abs(x), Math.abs(z))));
  }
  // Millimetres. Only the accumulation and evaporation clock runs fast for visual feedback.
  let dry=false;
  function hydro(dt) {
    const waterDt = dt * state.waterTimeScale;
    const input = (state.rainRate * waterDt) / 3600;
    // Even without rain the drifting clouds still modulate sunlight.
    // Reuse the already empty film/flux arrays until a drop reaches them.
    if(dry && input===0){
      for(let i=0;i<COUNT;i++){
        const x=i%N+.5-N*.5,z=Math.floor(i/N)+.5-N*.5;
        moisture[4*i+3]=rounded(255*cloudLight(x,surface[i],z,state));
      }
      balance.rain=balance.sinks=balance.stored=balance.openEdge=balance.roof=0;
      state.wet=state.runoff=0;
      return;
    }
    const radiation = 0.449 * state.solar * Math.max(0, state.sun.y);
    const thermal =
      Math.exp(0.052 * (state.temperature - 25)) * clamp((1 - state.humidity) / 0.394, 0.07, 1.4);
    const evap = ((1 - 0.81 * state.rain) * waterDt) / 3600;
    let mean = 0,
      sinks = 0,
      puddles = 0;

    for (let i = 0; i < COUNT; i++) {
      const type = material[i],
        x = (i % N) + 0.5 - N * 0.5,
        z = Math.floor(i / N) + 0.5 - N * 0.5;
      const transmission = cloudLight(x, surface[i], z, state);
      moisture[i * 4 + 3] = rounded(255 * transmission);
      if (water[i] === 0 && input === 0) continue;
      const localWind = Math.sqrt(U[i] * U[i] + V[i] * V[i]);
      const shade = !solid[i] && inShadow(x, surface[i], z, state.sun) ? 0.32 : 1;
      const airDrying = thermal * (0.048 + 0.019 * localWind);
      const evapRate = evap * (airDrying + radiation * transmission * shade) * (0.736 + 0.307 * type);
      const soak = type > 0.5 ? 0 : input * 0.72 + waterDt * 0.000112;
      const volume = Math.max(0, water[i] + input - evapRate - soak);
      sinks+=water[i]+input-volume;
      water[i]=volume;
    }
    const transfer=sheet.step(water,surface,pit,solid,waterDt);
    flowRevision++;
    balance.rain=input*COUNT;
    balance.sinks=sinks;
    balance.stored=transfer.outGrid;
    balance.openEdge=transfer.edge;
    balance.roof=transfer.eaves;
    for (let i = 0; i < COUNT; i++) {
      const type = material[i];
      const depth = water[i];
      film[i] = 1 - Math.exp(-depth / (type > 0.92 ? 0.023 : 0.047));
      const pool = type > 0.7 && type < 0.92 ? smooth(0.082, 0.259, depth) * (onSlope[i] ? .27 : 1) : 0;
      drop[i] *= 0.83;
      moisture[i * 4] = rounded(film[i] * 255);
      moisture[i * 4 + 1] = rounded(pool * 255);
      moisture[i * 4 + 2] = rounded(drop[i] * 255);
      if (type > 0.7 && type < 0.92) {
        mean += film[i];
        puddles++;
      }
    }
    state.wet = mean / Math.max(1, puddles);
    state.runoff = transfer.eaves;
    dry=transfer.outGrid===0 && !drop.some(Boolean);
  }
  function pack() {
    for (let i = 0; i < COUNT; i++) {
      velocities[i * 4] = rounded(128 + U[i] * 7);
      velocities[i * 4 + 1] = rounded(128 + V[i] * 7);
    }
    revision++;
  }
  function resetWater() {
    dry=false;
    water.fill(0);
    film.fill(0);
    drop.fill(0);
    state.wet = state.runoff = 0;
    hydro(0);
    pack();
  }
  function update(dt) {
    wind(dt);
    hydro(dt);
    pack();
  }
  function ripple(x, z, amount) {
    dry=false;
    if (Math.abs(x) >= N * 0.5 || Math.abs(z) >= N * 0.5) return;
    const i = idx(x, z);
    drop[i] = Math.min(1, drop[i] + amount);
  }
  return {
    initialize,
    update,
    resetWater,
    velocities,
    moisture,
    flowMap:sheet.motion,
    balance,
    windAt,
    wetAt,
    ripple,
    bed,
    surface,
    get flowRevision() { return flowRevision },
    get revision() {
      return revision;
    },
    get U() {
      return U;
    },
    get V() {
      return V;
    },
  };
}
