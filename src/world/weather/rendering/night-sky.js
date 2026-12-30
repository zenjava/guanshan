import { starIndex, starsShader } from './night-stars.js';
import { galacticDust } from './night-galaxy.js';
import { orientStars } from '../domain/night-ephemeris.js';
import { meteorUniforms, meteorShader } from './night-meteors.js';
const albedo='data:image/jpeg;base64,__LUNAR_MAP__';
import * as T from 'three';

const { smoothstep } = T.MathUtils;
export function nightUniforms(air) {
  meteorUniforms(air);
  air.uMoonRadius ??= { value: .00455 };
  air.uLunarAlbedo ??= { value: null };
  air.uLunarReady ??= { value: 0 };
  air.uNightClearing ??= { value: 0 };
  air.uMoonFraction ??= { value: 0 };
  air.uStarlight ??= { value: 0 };
  air.uStarScale ??= { value: 1 };
  air.uGalacticDust ??= { value: null };
  air.uScintillation ??= { value: 0 };
  air.uEquator ??= { value: new T.Matrix3() };
}
export { starIndex };

// Keep sunlight and the direction of the one shadow-casting light separate.
// Both direct intensities reach zero before the light crosses to the other body.
export function nightLighting(air, hemi) {
  const daylightGround = hemi.groundColor.clone();
  const blueGround = new T.Color(.408, .443, .558);
  const blueSky = new T.Color(.455, .641, .966);
  const moonColor = new T.Color(.624, .759, 1);
  const horizon = new T.Color(), clouds = new T.Color(.051, .075, .115);
  const bolt = new T.Color(.467, .572, .82);
  let lastDay, lastHour, loadingMoon=false;
  return function illuminate(state, sun, scene) {
    const { moon, sun: dir, cloud, rain, storm, flash } = state;
    const light = air.uMainLight.value.copy(air.uLight.value);
    const night = air.uNight.value = state.night;
    air.uNightClearing.value = state.nightClearing;
    air.uLamp.value = 1 - smoothstep(dir.alt, -4, .5);
    hemi.groundColor.copy(daylightGround);
    air.uMoonPower.value = air.uStarlight.value = 0;
    if (!night) return;
    air.uGalacticDust.value ??= galacticDust();
    air.uScintillation.value = state.reducedSkyMotion ? 0 : 1;
    if(!loadingMoon){
      loadingMoon=true;
      // Decode the offline 2K NASA LROC map only on the first night.
      new T.TextureLoader().load(albedo,texture=>{
        texture.wrapS=T.RepeatWrapping;
        texture.colorSpace=T.SRGBColorSpace;
        air.uLunarAlbedo.value=texture;
        air.uLunarReady.value=1;
      });
    }
    if (lastDay !== state.day || lastHour !== state.hour) {
      orientStars(air.uEquator.value, moon);
      air.uMoonDir.value.set(moon.x, moon.y, moon.z);
      air.uMoonRadius.value = moon.radius;
      air.uMoonFraction.value = moon.fraction;
      lastDay = state.day;
      lastHour = state.hour;
    }
    const moonlight = air.uMoonPower.value =
      smoothstep(-dir.alt, 1.7, 8) * smoothstep(moon.y, .0, .31) * moon.fraction ** 1.42 *
      (1 - .68 * cloud) * (1 - .94 * rain) * (1 - storm);
    air.uStarlight.value = smoothstep(-dir.alt, 3, 14) * (1 - .28 * moonlight) *
      (1 - .36 * cloud) * (1 - smoothstep(rain, .06, .65)) * (1 - storm) * (1 - flash);
    if (dir.y < -.028) {
      light.copy(air.uMoonDir.value);
      sun.color.copy(moonColor);
      sun.intensity = moonlight * .52;
    } else sun.intensity *= smoothstep(dir.y, 0, .035);
    // Preserve a readable ambient floor at ground level even on moonless nights.
    hemi.color.lerp(blueSky, night);
    hemi.groundColor.lerp(blueGround, night);
    const ambient = .28 + .042 * moonlight + .026 * cloud - .037 * rain - .021 * storm;
    hemi.intensity += (ambient + flash * 1.68 - hemi.intensity) * night;
    scene.environmentIntensity += (.039 + .009 * moonlight + flash * .2 - scene.environmentIntensity) * night;
    air.uNightZenith.value.setRGB(.0046, .0104, .0305)
      .multiplyScalar(1 + .48 * moonlight).lerp(clouds, .28 * cloud);
    horizon.setRGB(.039, .061, .103).multiplyScalar(1 + .34 * moonlight)
      .lerp(clouds, .67 * cloud + .18 * rain).lerp(bolt, .72 * flash);
    air.uHorizon.value.lerp(horizon, night);
  };
}

export const nightShader = `
 uniform float uNight,uNightClearing,uMoonPower,uMoonRadius,uMoonFraction,uStargazing;
 uniform sampler2D uLunarAlbedo;
 uniform float uLunarReady;
 uniform vec3 uMoonDir,uMainLight,uNightZenith;
 ${starsShader}
 ${meteorShader}

 // A finite, illuminated hemisphere in angular coordinates. The unlit side
 // hides background stars too. Fine surface mottling resolves only on zoom.
 vec3 lunarFace(vec3 d,float pixel,float radius){
    vec3 offset=(d-uMoonDir)/radius;
    vec3 side=offset-uMoonDir*dot(offset,uMoonDir);
    vec3 normal=normalize(side-uMoonDir*sqrt(max(0.,1.-dot(side,side))));
    float incidence=dot(normal,uLight);
    float edge=clamp(.58*pixel/radius,.003,.35);
    float sunlight=smoothstep(-edge,edge,incidence)*(.42+.58*sqrt(max(0.,incidence)));
    // A tidally locked face, north towards the ecliptic pole. Ignore the
    // few degrees of libration. The LROC colour map centres longitude zero.
    vec3 pole=vec3(0.,-.39778,.91748)*uEquator;
    vec3 right=normalize(cross(uMoonDir,pole)),up=cross(right,uMoonDir);
    vec2 uv=vec2(.5)+vec2(.15915494*atan(dot(normal,right),max(.0001,-dot(normal,uMoonDir))),
                           .31830989*asin(clamp(dot(normal,up),-1.,1.)));
    float lod=log2(max(1.,pixel*327./radius));
    vec3 relief=mix(vec3(1.),textureLod(uLunarAlbedo,uv,lod).rgb*mix(1.95,3.25,smoothstep(.025,.13,pixel/radius)),uLunarReady);
    vec3 tint=mix(vec3(1.,.66,.39),vec3(1.,.955,.836),smoothstep(.01,.37,uMoonDir.y));
    return relief*(tint*sunlight*1.55+vec3(.023,.033,.053)*(1.-uMoonFraction));
 }
 vec3 afterDusk(vec3 d,float pixel,out vec3 bodies){
    float r=length(d-uMoonDir);
    // The dedicated wide view enlarges the image slightly so its phase
    // survives downsampling. The moon's position and light remain unchanged.
    float radius=uMoonRadius*(1.+.78*uStargazing);
    float above=smoothstep(-.004,.052,uMoonDir.y)*smoothstep(-.004,.012,d.y);
    float weather=(1.-uStorm)*(1.-smoothstep(.16,.89,uRain));
    float moon=above*weather;
    float nearMoon=exp(-r*5.2)*moon*uMoonFraction;
    float skyHeight=smoothstep(.0,.79,d.y);
    vec3 sky=mix(uHorizon,uNightZenith,sqrt(skyHeight));
    float sunward=max(0.,dot(d,uLight));
    float sunset=(1.-smoothstep(.004,.54,d.y))*(1.-smoothstep(.0,.226,-uLight.y));
    sky+=vec3(.29,.075,.024)*sunset*pow(sunward,5.);
    sky+=vec3(.058,.071,.102)*nearMoon*(.26+.74*exp(-r*15.));
    // Only the attenuated celestial image goes through both cloud decks.
    bodies=vec3(0.);
    if(uStarlight>.001 && d.y>.015)bodies=starField(d,pixel,nearMoon)+shootingStar(d,pixel);
    if(moon>.001){
       float edge=.66*pixel;
       float mask=1.-smoothstep(radius-edge,radius+edge,r);
       if(mask>0.)bodies=mix(bodies,lunarFace(d,pixel,radius)-sky,mask*moon*uNight);
       float halo=(.51*exp(-r*146.)+.077*exp(-r*39.))*(1.-.87*mask*uStargazing);
       bodies+=vec3(.44,.412,.366)*nearMoon*halo*uNight;
    }
    return sky;
 }
`;
