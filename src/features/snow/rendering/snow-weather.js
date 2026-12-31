import * as T from 'three';
import { cloudNoise, createSnowSky, createValleyClouds } from './snow-weather-sky.js';
import { createFlurries, createSpindrift } from './snow-weather-flakes.js';
import { createPowder } from './snow-weather-powder.js';
import {createNearIce} from './snow-crystal.js';
import {climate} from '../../../world/weather/application/weather.js';

// A repeatable field keeps gusts and cloud banks aligned on repeated descents.
function randomSource(seed) {
  let x = seed;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

export function createSnowWeather(context) {
  const { scene, camera, env } = context;
  const random = randomSource(0x3972eb5);
  const previousFog = scene.fog;
  const fog = new T.FogExp2(0xc2d9eb, .00015);
  scene.fog = fog;
  const blue = new T.Color(0xc2d9eb), grey = new T.Color(0xbecddb), storm = new T.Color(0xa2b8ce);
  const overcast = new T.Vector2(env.weather === 'clear' ? 0 : 1, env.weather === 'storm' ? 1 : 0);
  env.snowPack=.62*overcast.x+.38*overcast.y;
  const noise = cloudNoise(random);
  const rider = new T.Vector3(), travel = new T.Vector3(), wake = new T.Vector3();
  const motion = new T.Vector3(), last = camera.position.clone();
  const cloudPass = context.route.at(2580);
  const advection = env.drift;
  const uniforms = {
    clock: { value: env.time }, grains: { value: noise }, sun: { value: env.sun },
    haze: { value: fog.color }, wind: { value: env.wind }, weather: { value: overcast },
    advection: { value: advection }, rider: { value: rider }, wake: { value: wake },
    travel: { value: travel }, fallOffset: { value: 0 },
  };
  const sky = createSnowSky(scene, uniforms);
  const clouds = createValleyClouds(context, uniforms, random);
  const flurries = createFlurries(context, uniforms, random);
  const ice=createNearIce(context,uniforms);
  const spindrift = createSpindrift(context, uniforms);
  const powder = createPowder(context, uniforms, random);
  const status = { flakes: 0, spray: 0, gust: 0, density: fog.density, cloud: 0 };

  function update(dt, state) {
    const time = env.time;
    uniforms.clock.value = time;
    const k = env.still ? 1 : 1 - Math.exp(-dt * 1.75);
    overcast.x += ((env.weather === 'clear' ? 0 : 1) - overcast.x) * k;
    overcast.y += ((env.weather === 'storm' ? 1 : 0) - overcast.y) * k;
    fog.color.copy(blue).lerp(grey, overcast.x).lerp(storm, overcast.y);
    // A bank over the upper lift thickens the air itself as the camera crosses
    // its core. Its position is shared by the ski, gondola and free-look views.
    const lens = camera.position;
    const dx = (lens.x - cloudPass.x - 43 - 18 * Math.sin(advection.x * .008)) / 137;
    const dy = (lens.y - cloudPass.y - 23 - 6 * Math.cos(time * .047)) / 41;
    const dz = (lens.z - cloudPass.z) / 185;
    status.cloud = Math.exp(-(dx * dx + dy * dy + dz * dz));
    // A passing gust briefly veils the far side of a bend. Even at its crest
    // the density leaves the nearest forty metres of the piste legible.
    const front = Math.sin(.98 * time - .0105 * state.z + .9 * Math.sin(.45 * time));
    const gust = T.MathUtils.smoothstep(front, -.78, .91);
    fog.color.lerp(grey, .22 * gust * overcast.y);
    env.mountainAir.set(overcast.x,overcast.y,gust,status.cloud);
    fog.density = .00015 + (.00045+.00028*gust) * overcast.x + (.00221 + .00211 * gust) * overcast.y +
      .00124 * status.cloud;
    env.snowPack+=(.62*overcast.x+.38*overcast.y-env.snowPack)*(env.still?1:1-Math.exp(-dt/12));
    status.deposition=env.snowPack;
    // Near the crest the air accelerates and blows slightly downhill. The same
    // vector feeds drag, crystal advection, cloud drift and the dry powder plume.
    const exposure = T.MathUtils.smoothstep(state.y, 90, 1220);
    const pulse = .97 + .16 * Math.sin(time * .65 + state.z * .013) +
      .08 * Math.sin(time * 1.31 - state.x * .021);
    const strength = (2.9 + 2.3 * overcast.x + 8.4 * overcast.y) * (.58 + .42 * exposure) * pulse;
    env.wind.set(strength, .045 * strength * Math.sin(.77 * time),
      -strength * (.254 + .12 * Math.sin(.27 * time)));
    advection.x += env.wind.x * dt;
    advection.y += env.wind.z * dt;
    uniforms.fallOffset.value += .35 * dt * overcast.y;
    status.gust = Math.hypot(env.wind.x, env.wind.z);
    status.density = fog.density;
    rider.set(state.x, state.y, state.z);
    wake.set(Math.sin(state.yaw), Math.cos(state.yaw), state.pose === 'lift' ? 0 : state.speed);
    motion.subVectors(camera.position, last);
    if (dt > 0 && motion.lengthSq() < 16) {
      motion.multiplyScalar(1 / dt).clampLength(0, 46);
      travel.lerp(motion, 1 - Math.exp(-12 * dt));
    } else travel.setScalar(0);
    last.copy(camera.position);
    env.summonedStorm = climate.stormOverride;
    const fallingSnow = env.summonedStorm ? null : overcast;
    status.flakes = flurries.update(fallingSnow);
    status.crystals=ice.update(fallingSnow);
    spindrift.update(state);
    status.spray = powder.update(dt, state);
  }
  function dispose() {
    sky.dispose();
    clouds.dispose();
    flurries.dispose();
    ice.dispose();
    spindrift.dispose();
    powder.dispose();
    noise.dispose();
    if (scene.fog === fog) scene.fog = previousFog;
  }
  return { update, status, dispose };
}
