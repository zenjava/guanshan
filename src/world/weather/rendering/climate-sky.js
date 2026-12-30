import * as T from 'three';
import { cloudPixels } from './climate-cloud.js';
import { opticalLUT, aerialShader, sunlight } from '../../../features/sky/rendering/sky-optics.js';
import { vapourField, volumeShader, cloudVolume } from './sky-volume.js';
import { nightLighting, nightUniforms, nightShader, starIndex } from './night-sky.js';

const skyMaterials = new WeakMap();
// Keep the original material instances, including the ones held by the
// terrain batches. Three caches each program after its first use.
export function skyVariant(scene, material, configure) {
  const sky = skyMaterials.get(scene);
  configure(material, !!sky && sky.dome.material === sky.night);
  if (sky) {
    sky.variants.set(material, configure);
    material.addEventListener('dispose', () => sky.variants.delete(material));
  }
  return material;
}
function cloudTile(pixels) {
  const texture = new T.DataTexture(pixels ?? cloudPixels(), 256, 256, T.RGBAFormat);
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.generateMipmaps = true;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}
function addAir(air) {
  nightUniforms(air);
  air.uHorizon ??= { value: new T.Color(0.65, 0.82, 0.975) };
  air.uHazeDensity ??= { value: 0.00042 };
  air.uHumidity ??= { value: 0.61 };
  air.uSunColor ??= { value: new T.Color(1, 0.962, 0.896) };
}
export function createSky(scene, air) {
  addAir(air);
  // The original panorama stays available for broad environmental reflections.
  // Its baked sun and cloud photograph never appear in the rendered sky.
  const sky = scene.background.clone();
  sky.mapping = T.UVMapping;
  sky.needsUpdate = true;
  scene.background = new T.Color(0xc7e0e9);
  const field=globalThis.document?.getElementById('loading')?.cloudField;
  const optics = opticalLUT();
  const mobile = typeof innerWidth === 'number' && innerWidth < 760;
  const material = new T.ShaderMaterial({
    uniforms: {
      ...air,
      sky: { value: sky },
      cloudMap: { value: cloudTile(field?.clouds) },
      airMolecules: { value: optics.ray },
      airAerosols: { value: optics.aerosol },
      vapourNoise: { value: vapourField(field?.volume) },
    },
    defines: { AIR_STEPS: mobile ? 14 : 24, AIR_EXTRA: mobile ? 18 : 22 },
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 ray;
     void main(){
       ray=position;
       vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
       gl_Position=clip.xyww;
     }`,
    fragmentShader: `
     uniform float uCloud,uRain,uTwilight,uSunPower,uStorm,uFlash;
     uniform vec3 uLight,uStrikeCloud;
     varying vec3 ray;
     ${aerialShader}
     ${volumeShader}
     void main(){
       vec3 d=normalize(ray);
       float mu=clamp(dot(d,uLight),-1.,1.);
       vec3 atmosphere=atmosphereAt(d,mu);
       vec3 highLayer=cirrus(d,atmosphere);
       vec3 disc=solarDisc(d);
       vec3 skyColor=cloudLayer(d,mu,highLayer,disc);
       // Backlit rain haze on the side of the sky containing the discharge.
       float lightning=max(0.,dot(d,normalize(uStrikeCloud-cameraPosition)));
       skyColor*=1.-uStorm*vec3(.45,.397,.315);
       skyColor+=uFlash*vec3(.69,.788,1.)*(.045+.277*pow(lightning,16.)+.414*pow(lightning,98.));
       gl_FragColor=vec4(skyColor,1.);
     }`,
  });
  const afterSunset = new T.ShaderMaterial({
    uniforms: { ...material.uniforms, uStarIndex: { value: starIndex() } },
    defines: material.defines,
    side: T.BackSide,
    depthWrite: false,
    vertexShader: material.vertexShader,
    fragmentShader: `
     uniform float uCloud,uRain,uTwilight,uSunPower,uStorm,uFlash;
     uniform vec3 uLight,uStrikeCloud;
     varying vec3 ray;
     ${aerialShader}
     ${nightShader}
     ${cloudVolume(true)}
     void main(){
       vec3 d=normalize(ray);
       float mu=clamp(dot(d,uLight),-1.,1.);
       vec3 atmosphere=vec3(0.),disc=vec3(0.),bodies=vec3(0.);
       if(uNight<1.){
          atmosphere=atmosphereAt(d,mu);
          disc=solarDisc(d);
       }
       if(uNight>0.){
          float pixel=clamp(max(length(dFdx(d)),length(dFdy(d))),.000018,.00315);
          vec3 dark=afterDusk(d,pixel,bodies);
          atmosphere=mix(atmosphere,dark,uNight);
          disc*=smoothstep(-.012,.009,uLight.y);
          mu=clamp(dot(d,uMainLight),-1.,1.);
       }
       float veil;
       vec3 highLayer=cirrus(d,atmosphere,veil);
       if(uNight>0.)disc+=bodies*veil;
       vec3 skyColor=cloudLayer(d,mu,highLayer,disc);
       // Backlit rain haze on the side of the sky containing the discharge.
       float lightning=max(0.,dot(d,normalize(uStrikeCloud-cameraPosition)));
       skyColor*=1.-uStorm*vec3(.45,.397,.315);
       skyColor+=uFlash*vec3(.69,.788,1.)*(.045+.277*pow(lightning,16.)+.414*pow(lightning,98.));
       gl_FragColor=vec4(skyColor,1.);
     }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(30, 40, 23), material);
  dome.name = '日光与双层云场';
  dome.frustumCulled = false;
  dome.renderOrder = 4;
  // The startup renderer.compile traverses invisible materials too. Detach
  // this warm-up reference before the first live frame and draw just one dome.
  const warmup = new T.Mesh(dome.geometry, afterSunset);
  warmup.visible = false;
  dome.add(warmup);
  skyMaterials.set(scene, { dome, day: material, night: afterSunset, warmup, variants: new Map() });
  scene.add(dome);
  return dome;
}
export function skyLighting(scene, renderer, sun, hemi, air) {
  addAir(air);
  const fog = new T.Color(0.65, 0.82, 0.975),
    mist = new T.Color(0.503, 0.569, 0.614),
    sunsetHaze = new T.Color(1.075, 0.563, 0.297),
    overcast = new T.Color(0.588, 0.684, 0.758);
  let shadowAt = -1,
    previous = -12,
    previousDay,
    previousLunar,
    wind = 0;
  let recent = -10;
  const sunColor = air.uSunColor.value;
  const illuminateNight = nightLighting(air, hemi);
  const domeColor = hemi.color.clone(),
    stormSky = new T.Color(0.185, 0.233, 0.311),
    ionized = new T.Color(0.63, 0.762, 1),
    flashDirection = new T.Vector3();
  return (state, aerial) => {
    const { sun: dir, solar, cloud, rain, hour, time } = state;
    air.uCloudEddy.value.set(state.eddyX, state.eddyZ);
    air.uCloudFlow.value.set(state.shearX, state.cloudLift, state.shearZ);
    const sunset = (air.uTwilight.value = 1 - T.MathUtils.smoothstep(dir.y, 0.062, 0.548));
    const damp = (air.uHumidity.value = state.humidity);
    air.uLight.value.set(dir.x, dir.y, dir.z);
    air.uSunPower.value = solar;
    if (Math.abs(recent - dir.y) > 0.00001) {
      const [r, g, b] = sunlight(dir.y);
      // White balance for camera daylight, without cancelling the sunset tint.
      sunColor.setRGB(1, Math.min(1, (g / r) * 1.068), Math.min(1, (b / r) * 1.207));
      recent = dir.y;
    }
    sun.color.copy(sunColor);
    sun.intensity = 5.06 * solar;
    hemi.intensity = 0.986 + 0.447 * cloud - 0.26 * rain - 0.401 * sunset;
    scene.environmentIntensity = 0.358 + 0.066 * cloud - 0.092 * rain - 0.148 * sunset;
    const charged = state.storm,
      flash = state.flash;
    hemi.intensity = hemi.intensity * (1 - 0.32 * charged) + flash * 2.64;
    hemi.color.copy(domeColor).lerp(ionized, 0.51 * charged);
    hemi.position.set(0, 1, 0);
    if (flash > 0) {
      flashDirection.copy(air.uStrikeCloud.value).normalize();
      hemi.position.lerp(flashDirection, 0.57 * flash).normalize();
    }
    scene.environmentIntensity = scene.environmentIntensity * (1 - 0.41 * charged) + flash * 0.38;
    const hazeColor = air.uHorizon.value;
    hazeColor
      .copy(fog)
      .lerp(sunsetHaze, 0.785 * sunset)
      .lerp(overcast, 0.5 * cloud)
      .lerp(mist, 0.925 * rain)
      .lerp(stormSky, 0.87 * charged)
      .lerp(ionized, 0.61 * flash);
    illuminateNight(state, sun, scene);
    const sky = skyMaterials.get(scene);
    if (sky) {
      if (sky.warmup) {
        sky.warmup.removeFromParent();
        sky.warmup = null;
      }
      const target = state.night ? sky.night : sky.day;
      if (sky.dome.material !== target) {
        sky.dome.material = target;
        for (const [material, configure] of sky.variants) {
          configure(material, !!state.night);
          material.needsUpdate = true;
        }
      }
    }
    if (state.night) air.uStarScale.value = Math.min(2, Math.max(1, renderer.getPixelRatio?.() ?? 1));
    sun.position.copy(air.uMainLight.value).multiplyScalar(53);
    const rate = 0.000407 + 0.000138 * cloud + 0.000248 * Math.max(0, damp - 0.56) + 0.000091 * sunset;
    air.uHazeDensity.value = rate + rain * (0.00107 + 0.00243 * Math.sqrt(state.rainRate / 20));
    scene.fog.color.copy(hazeColor);
    scene.fog.density =
      (aerial ? 0.00113 : 0.00292) +
      cloud * 0.00084 +
      0.00023 * sunset +
      rain * (0.0044 + 0.00425 * Math.sqrt(state.rainRate / 20));
    const lunar = dir.y < -.028;
    const moving = previousDay !== state.day || previousLunar !== lunar || Math.abs(previous - hour) > 0.00098,
      stopped = state.wind === 0 && wind !== 0;
    if (
      moving ||
      stopped ||
      shadowAt < 0 ||
      (state.wind > 0 &&
        time - shadowAt > (typeof innerWidth === 'number' && innerWidth < 760 ? 0.219 : 0.136))
    ) {
      renderer.shadowMap.needsUpdate = true;
      shadowAt = time;
      previous = hour;
      previousDay = state.day;
      previousLunar = lunar;
    }
    wind = state.wind;
  };
}
