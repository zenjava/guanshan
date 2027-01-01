import * as T from 'three';
import {advanceWater,hydroUniforms} from '../../water/application/basin.js';
import { createClimate } from './physics.js';
import { FIELD_SIZE } from './climate-flow.js';
import { controls } from '../ui/climate-panel.js';
import { createSky, skyLighting } from '../rendering/climate-sky.js';
import { rainSystem } from '../rendering/climate-rain.js';
import { forecourtWater } from '../rendering/climate-pools.js';
import { lightningSystem, speedOfSound } from './climate-lightning.js';
import { meteorShower } from '../rendering/night-meteors.js';
export { wetnessGLSL } from '../rendering/climate-surface.js';

// One simulation and one collection of uniforms for the atmosphere, house, plants and valley.
export const climate = createClimate();
const initialHour = new URLSearchParams(globalThis.location?.search).get('hour');
if (initialHour?.trim() && +initialHour >= 0 && +initialHour < 24) climate.setHour(+initialHour, true);
export const air = {
  uWindField: { value: null },
  uWetField: { value: null },
  uRunoff: { value: null },
  uWeatherReady: { value: 0 },
  uVelocity: { value: new T.Vector2(climate.state.vx, climate.state.vz) },
  uSkyOffset: { value: new T.Vector2() },
  uCloudEddy: { value: new T.Vector2() },
  uCloudFlow: { value: new T.Vector3() },
  uLight: { value: new T.Vector3(1, 1, 1).normalize() },
  uMainLight: { value: new T.Vector3(1, 1, 1).normalize() },
  uNight: { value: 0 },
  uStargazing: { value: 0 },
  uLamp: { value: 0 },
  uMoonDir: { value: new T.Vector3(0, -1, 0) },
  uMoonPower: { value: 0 },
  uNightZenith: { value: new T.Color(.0038, .008, .023) },
  uSeconds: { value: 0 },
  uWind: { value: 2.2 },
  uWindClock: { value: 0 },
  uRain: { value: 0 },
  uStorm: { value: 0 },
  uFlash: { value: 0 },
  uStrikeCloud: { value: new T.Vector3(0, 165, 0) },
  uStrikePoint: { value: new T.Vector3() },
  uWet: { value: 0 },
  uCloud: { value: 0 },
  uTwilight: { value: 0 },
  uSunPower: { value: 1 },
};

// This function is included verbatim in colour and shadow depth materials.
// Packed velocity and height match the CPU samples in makeField(). Wind is in m/s.
export const gustGLSL = `
 uniform float uWind,uWindClock;
 uniform vec2 uVelocity;
 uniform sampler2D uWindField;
 vec2 localWind(vec3 p){
   float edge=max(abs(p.x),abs(p.z));
   if(edge>=32.)return uVelocity;
   vec3 cell=texture2D(uWindField,p.xz*(1./64.)+.5).xyz*255.;
   float inside=1.-smoothstep(29.,32.,edge);
   float above=p.y-(cell.b*.125-12.);
   float profile=clamp(log(1.+max(.03,above)/.17)/4.091,.09,1.25);
   vec2 wind=mix(uVelocity,(cell.rg-128.)*(1./7.),inside*(1.-smoothstep(6.,12.,p.y)));
   return wind*mix(1.,profile,inside);
 }
 vec3 flutter(vec3 p,float stem,float blade){
   if(uWind<.001)return vec3(0.);
   float t=uWindClock;
   vec2 wind=localWind(p);
   float speed=length(wind);
   vec2 direction=wind/max(.018,speed);
   vec2 across=vec2(-direction.y,direction.x);
   vec2 heading=uVelocity/max(.001,length(uVelocity));
   float along=dot(p.xz,heading);
   float crossWind=dot(p.xz,vec2(-heading.y,heading.x));
   float pulse=.783+.248*sin(.86*t-.223*along+.149*crossWind);
   float wave=sin(1.89*t-.576*along-.26*crossWind+.323*p.y)+
              .487*sin(2.81*t-.83*along+.614*p.y-.693*crossWind);
   float phase=dot(p,vec3(3.75,1.48,1.292));
   float rustle=sin(5.37*t+phase+1.45*sin(.45*t))+.48*sin(8.812*t+1.712*phase+.62*p.z);
   float bend=(.34+wave*pulse)*stem+blade*(.54*rustle+.396*wave);
   float lateral=.255*stem*sin(1.636*t+.482*along+.393*crossWind)+.213*blade*rustle;
   vec2 displacement=direction*bend+across*lateral;
   float load=.625*min(7.3,speed);
   return load*vec3(displacement.x,.384*blade*rustle-.06*abs(bend),displacement.y);
 }
`;
function weatherMap(data) {
  const map = new T.DataTexture(data, FIELD_SIZE, FIELD_SIZE, T.RGBAFormat);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function weather(scene, renderer, sun, hemi, { ground, camera, danger } = {}) {
  const { field, state } = climate;
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  state.reducedSkyMotion = !!reduced?.matches;
  reduced?.addEventListener?.('change', (e) => {
    state.reducedSkyMotion = e.matches;
  });
  climate.initialize(ground);
  const velocity = (air.uWindField.value = weatherMap(field.velocities));
  const water = (air.uWetField.value = weatherMap(field.moisture));
  const runoff = (air.uRunoff.value = weatherMap(field.flowMap));
  air.uWeatherReady.value = 1;
  const dome = createSky(scene, air);
  hydroUniforms.cloudMap.value=dome.material.uniforms.cloudMap.value;
  const meteors = meteorShower(camera,air);
  const pools = forecourtWater(scene, dome);
  const lightning = lightningSystem(scene, climate, air, { ground, camera, danger });
  const panel = controls(climate, lightning),
    lighting = skyLighting(scene, renderer, sun, hemi, air);
  const rain = rainSystem(scene, climate, { ground, camera, air });
  let revision = field.revision, flowRevision = field.flowRevision;
  function changeSky(t, dt, aerial, waterUpdated=false) {
    panel(dt);
    climate.tick(dt);
    air.uWindClock.value = state.windClock;
    air.uWind.value = state.wind;
    air.uSeconds.value = state.time;
    air.uCloud.value = state.cloud;
    air.uRain.value = state.rain;
    air.uStorm.value = state.storm;
    air.uWet.value = state.wet;
    air.uVelocity.value.set(state.vx, state.vz);
    if(!waterUpdated)advanceWater(dt,air,camera);
    air.uSkyOffset.value.set(state.cloudX, state.cloudZ);
    if (revision !== field.revision) {
      velocity.needsUpdate = water.needsUpdate = true;
      if (flowRevision !== field.flowRevision) {
        runoff.needsUpdate = true;
        flowRevision = field.flowRevision;
      }
      revision = field.revision;
    }
    if (!climate.stormOverride) lightning.update();
    lighting(state, aerial);
    if(state.night || air.uMeteorHead.value.w) meteors.update(dt,state);
    pools.visible = state.wet > 0.026;
    rain();
  }
  const illumination = {head:air.uStrikeCloud.value};
  function switchStorm(on) {
    climate.setStormOverride(on);
    lightning.clear();
    panel(0);
  }
  return {
    changeSky,
    summonStorm() {
      if (climate.stormOverride) return false;
      switchStorm(true);
      return true;
    },
    endStorm() { if (climate.stormOverride) switchStorm(false); },
    softLightning() { return lightning.soft; },
    soundSpeed() { return speedOfSound(state.temperature); },
    localStorm(stage) { return stage !== scene; },
    setStormLight(head,foot,power) {
      if (!climate.stormOverride) return;
      air.uStrikeCloud.value.copy(head);
      air.uStrikePoint.value.copy(foot);
      air.uFlash.value = state.flash = power;
    },
    stormFrame(stage, age, light) {
      if (!climate.stormOverride || !light) return null;
      illumination.light = light;
      illumination.time = stage === scene ? -1 : age;
      illumination.flash = state.flash;
      return illumination;
    },
  };
}
