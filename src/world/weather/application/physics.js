import { site, eastX, eastZ, northX, northZ, windAngle } from '../../village/domain/site.js';
import { makeField, smooth } from './climate-flow.js';
import { advanceClouds, cloudSeed } from '../rendering/climate-cloud.js';
import { celestialFrame, demonstrationDay } from '../domain/night-ephemeris.js';

import {createStepper} from '../../../engine/core/fixed-step.js';
export {createStepper};

const DEG = Math.PI / 180,
  clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const approach = (x, q, rate, dt, epsilon = 0.0001) =>
  Math.abs(q - x) < epsilon ? q : x + (q - x) * (1 - Math.exp(-rate * dt));
const rainIntensity = rate => 0.751 * clamp((rate / 1.9) ** 0.455) + 0.249 * clamp((rate / 20) ** 0.64);
const downpour = { cloud: 1, storm: 1, rate: 20, wind: 5.8 };
// NOAA fractional-year approximation. The day is illustrative. The model axes
// are registered to the satellite image in site.js, with +Z toward the forecourt.
// https://gml.noaa.gov/grad/solcalc/solareqns.PDF
export function sunDirection(hour, day = 263, latitude = site.latitude, longitude = site.longitude) {
  const f = (2 * Math.PI * (day - 1 + (hour - 12) / 24)) / 365;
  const correction =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(f) -
      0.032077 * Math.sin(f) -
      0.014615 * Math.cos(2 * f) -
      0.040849 * Math.sin(2 * f));
  const dec =
    0.006918 -
    0.399912 * Math.cos(f) +
    0.070257 * Math.sin(f) -
    0.006758 * Math.cos(2 * f) +
    0.000907 * Math.sin(2 * f) -
    0.002697 * Math.cos(3 * f) +
    0.00148 * Math.sin(3 * f);
  const ha = (15 * (hour - 12) + correction * 0.25 + longitude - 120) * DEG;
  const lat = latitude * DEG;
  const north = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(ha);
  const east = -Math.cos(dec) * Math.sin(ha);
  const up = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha);
  return {
    x: north * northX + east * eastX,
    y: up,
    z: north * northZ + east * eastZ,
    alt: Math.asin(clamp(up, -1, 1)) / DEG,
    azimuth: (Math.atan2(east, north) / DEG + 360) % 360,
  };
}
export function createClimate() {
  const defaults = { wind: 2.2, angle: windAngle(225), hour: 9, cloud: 0, rate: 0, day: demonstrationDay, storm: 0 };
  const dx = Math.cos(DEG * defaults.angle),
    dz = Math.sin(DEG * defaults.angle);
  const target = { ...defaults };
  let conditions = target;
  const state = {
    ...defaults,
    time: 0,
    rain: 0,
    flash: 0,
    rainRate: 0,
    wet: 0,
    solar: 1,
    runoff: 0,
    waterTimeScale: 120,
    windClock: 0,
    cloudX: 0,
    cloudZ: 0,
    cloudLift: 0,
    eddyX: 0,
    eddyZ: 0,
    shearX: 0,
    shearZ: 0,
    cloudSeed,
    reducedSkyMotion: false,
    temperature: 25.7,
    humidity: 0.61,
    vx: dx * defaults.wind,
    vz: dz * defaults.wind,
    cosWind: dx,
    sinWind: dz,
    sun: sunDirection(defaults.hour),
    moon: {},
    illumination: 1,
    gust: 1,
  };
  const advance = createStepper(),
    subscribers = new Set(),
    field = makeField(state);
  let ready = false,
    step = 0;
  function subscribe(cb) {
    subscribers.add(cb);
    return () => subscribers.delete(cb);
  }
  function initialize(ground) {
    if (!ready) {
      field.initialize(ground);
      ready = true;
    }
  }
  let solarDay, solarHour, light;
  function forceSun() {
    // Fixed clock, variable weather. Only the latter needs to run every step
    // until the user moves the clock or switches continuous time back on.
    if (state.day !== solarDay || state.hour !== solarHour) {
      solarDay = state.day;
      solarHour = state.hour;
      const sun = state.sun = sunDirection(solarHour, solarDay);
      celestialFrame(solarDay, solarHour, sun, state.moon);
      state.night = 1 - smooth(-10, 2, sun.alt) ** 2;
      const airMass = 1 / Math.max(0.061, sun.y + 0.028);
      light = Math.exp(-0.13 * (airMass - 1)) * smooth(-0.028, 0.132, sun.y);
    }
    const sun = state.sun;
    // A little less scattered cumulus after sunset. Keep the same threshold
    // in the volume, its reflection, and its projected moon shadow.
    state.nightClearing = .083 * state.night * (1 - state.cloud) * (1 - state.rain);
    const coverage = (1 - 0.49 * state.cloud) * (1 - 0.956 * state.rain) * (1 - 0.78 * state.storm);
    state.solar = light * coverage;
    state.illumination = Math.max(
      0,
      992 * state.solar * sun.y + 106 * light * (1 - 0.43 * state.rain) * (1 - 0.42 * state.storm),
    );
  }
  forceSun();
  // Keep the selected forecast live beneath a temporary storm, including
  // edits to the weather panel and the independently advancing day clock.
  function setStormOverride(on) {
    conditions = on ? downpour : target;
    Object.assign(state, {cloud:conditions.cloud, storm:conditions.storm, wind:conditions.wind,
      rainRate:conditions.rate, rain:rainIntensity(conditions.rate)});
    forceSun();
  }
  // Keep the target beside the previous clock reading when a gesture passes
  // midnight. The settled hour always stays in [0,24), including during easing.
  function setHour(hour, snap = false) {
    if (!Number.isFinite(hour)) return;
    if (snap) target.day = defaults.day;
    else if (hour - target.hour > 12) target.day--;
    else if (hour - target.hour < -12) target.day++;
    const days = Math.floor(hour / 24);
    target.hour = hour - days * 24;
    target.day += days;
    if (snap) {
      state.day = target.day;
      state.hour = target.hour;
      forceSun();
    }
  }
  function solve(h, time) {
    const v = state;
    v.time = time;
    v.hour = approach(v.hour, target.hour + (target.day - v.day) * 24, 7.7, h, 0.0011);
    if (v.hour < 0 || v.hour >= 24) {
      const days = Math.floor(v.hour / 24);
      v.day += days;
      v.hour -= days * 24;
    }
    v.cloud = approach(v.cloud, conditions.cloud, 2.75, h, 0.002);
    v.storm = approach(v.storm, conditions.storm, 2.81, h, 0.001);
    v.rainRate = approach(v.rainRate, conditions.rate, 2.83, h, 0.0075);
    v.rain = rainIntensity(v.rainRate);
    forceSun();
    v.temperature = approach(
      v.temperature,
      20.8 + 7.5 * Math.max(v.sun.y, 0) - 2.2 * v.cloud - 1.7 * v.rain - 1.6 * v.storm,
      0.17,
      h,
    );
    // Relax toward a humid equilibrium as rain starts. This is a visual microclimate,
    // not an atmospheric sounding. Water loss below is sensitive to vapour deficit.
    const humidity = clamp(
      0.614 + 0.136 * v.cloud + 0.211 * v.rain - 0.008 * (v.temperature - 25),
      0.42,
      0.982,
    );
    v.humidity = approach(v.humidity, humidity, 0.59, h);
    const direction = ((target.angle - v.angle + 540) % 360) - 180;
    v.angle =
      (v.angle + (Math.abs(direction) < 0.005 ? direction : direction * (1 - Math.exp(-3.6 * h))) + 360) %
      360;
    const previouslyMoving = !!v.wind;
    v.wind = conditions.wind < 0.001 ? 0 : approach(v.wind, conditions.wind, 8.5, h, 0.0005);
    if (v.wind > 0) v.windClock += h * (0.73 + 0.21 * v.wind);
    v.gust = 1 + 0.147 * Math.sin(v.windClock * 0.872) + 0.084 * Math.cos(2.017 * v.windClock);
    v.gust +=
      v.storm * (0.104 + 0.129 * Math.cos(v.windClock * 0.476) + 0.069 * Math.sin(v.windClock * 2.85));
    v.cosWind = Math.cos(DEG * v.angle);
    v.sinWind = Math.sin(DEG * v.angle);
    v.vx = v.wind * v.cosWind * v.gust;
    v.vz = v.wind * v.sinWind * v.gust;
    advanceClouds(v, h);
    // Control the 12 Hz atmospheric field from the same ticks as rigid bodies and droplets.
    if (++step % 5 === 0 || previouslyMoving !== !!v.wind) field.update(step % 5 === 0 ? 1 / 12 : 0);
    for (const update of subscribers) update(h, time);
  }
  function tick(dt) {
    initialize();
    return advance(dt, solve);
  }
  function reset() {
    Object.assign(target, defaults);
    Object.assign(state, defaults, {
      gust: 1,
      flash: 0,
      rain: 0,
      rainRate: 0,
      runoff: 0,
      wet: 0,
      cosWind: dx,
      sinWind: dz,
      vx: dx * defaults.wind,
      vz: dz * defaults.wind,
      temperature: 25.7,
      humidity: 0.61,
    });
    forceSun();
    field.resetWater();
    field.initialize();
    if (conditions === downpour) setStormOverride(true);
  }
  return {
    state,
    target,
    get conditions() { return conditions; },
    get stormOverride() { return conditions === downpour; },
    setStormOverride,
    field,
    initialize,
    setHour,
    reset,
    subscribe,
    windAt: field.windAt,
    wetAt: field.wetAt,
    tick,
  };
}
