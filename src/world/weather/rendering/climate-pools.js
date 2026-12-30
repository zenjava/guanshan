import * as T from 'three';
import {wetOptics} from '../../water/rendering/optics.js';
import { cloudPatternGLSL } from './climate-cloud.js';

// A single thin film on the forecourt. The water grid determines the coverage,
// and the projected low cloud layer modulates a rough HDR Fresnel reflection.
export function forecourtWater(scene, dome) {
  const material = new T.ShaderMaterial({
    uniforms: dome.material.uniforms,
    defines:{SHALLOW_FILM:1},
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec3 point;
    void main(){
       point=(modelMatrix*vec4(position,1.)).xyz;
       gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
    }`,
    fragmentShader: `varying vec3 point;
     uniform sampler2D sky,cloudMap,uWetField,uRunoff;
     ${wetOptics}
     uniform vec2 uSkyOffset;
     ${cloudPatternGLSL}
     uniform vec3 uLight,uHorizon,uSunColor,uStrikeCloud,uStrikePoint;
     uniform float uRain,uCloud,uTwilight,uSunPower,uSeconds,uFlash;
     uniform vec3 uMoonDir,uNightZenith;
     uniform float uMoonPower,uNight,uNightClearing;
     void main(){
       vec3 water=texture2D(uWetField,point.xz*(1./64.)+.5).rgb;
       if(water.g<.04)discard;
       vec3 small=texture2D(cloudMap,point.xz*vec2(.318,.494)).rgb;
       vec3 large=texture2D(cloudMap,point.xz*vec2(.093,.155)).rgb;
       float relief=large.r*.7+small.r*.3;
       // Discontinuous shallow depressions held between the joints of the flags.
       float level=.161+.46*water.g;
       float cover=smoothstep(-.037,.038,level-relief)*smoothstep(.042,.21,water.g);
       float seam=abs(fract((point.z-9.074)/.702)-.5);
       cover*=1.-smoothstep(.465,.497,seam);
       if(cover<.006)discard;
       vec3 drain=texture2D(uRunoff,point.xz/64.+.5).rgb;
       vec2 u=clamp((drain.rg*255.-128.)/127.,-.968,.968);
       vec2 speed=.045*u/(1.-abs(u));
       float phase=fract(uSeconds*.5);
       vec2 phaseA=point.xz-speed*(2.*phase-1.);
       vec2 phaseB=point.xz-speed*(2.*fract(phase+.5)-1.);
       vec2 slip=mix(texture2D(cloudMap,phaseA*.73).gb,
         texture2D(cloudMap,phaseB*.73+.419).gb,abs(phase*2.-1.))-.5;
       vec2 ripple=rainfall(point.xz,uSeconds,uRain);
       vec2 drift=(small.gb-.5)*.024+slip*(.051*drain.b+.043*water.b)+ripple*.37;
       vec3 normal=normalize(vec3(drift.x,1.,drift.y));
       vec3 v=normalize(cameraPosition-point),r=reflect(-v,normal);
       float facing=clamp(dot(v,normal),0.,1.);
       float f=fresnelWater(facing);
       float a=atan(r.z,r.x)+1.55;
       vec2 uv=vec2(fract(a/6.2831853+.5),asin(clamp(r.y,-.9999,.9999))/3.14159265+.5);
       vec3 hdr=clamp(texture2D(sky,uv).rgb*1.74,.18,1.08);
       vec3 clear=mix(uHorizon,vec3(.087,.254,.494),smoothstep(.0,.81,r.y));
       // Sample the same cloud coordinates as sky-volume.js, once per reflection
       // instead of marching a second volume for the shallow films.
       vec2 projected=point.xz+r.xz*(165.-point.y)/max(r.y,.04);
       vec2 tile=(projected-uSkyOffset)*.00156;
       float density=cloudDensityAt(tile,0.);
       float boundary=.536-.142*uCloud-.101*uRain+uNightClearing;
       float mass=smoothstep(boundary-.067,boundary+.095,density)*smoothstep(.025,.17,r.y);
       vec3 skyColor=mix(clear,uSunColor*(.98-.33*density),mass);
       vec3 reflected=mix(skyColor,hdr,.16*(1.-uCloud));
       reflected=mix(reflected,uHorizon,.21*uCloud+.66*uRain);
       reflected*=mix(vec3(1.),vec3(1.,.83,.68),uTwilight);
       if(uNight>0.){
          vec3 dusk=mix(uHorizon,uNightZenith,sqrt(smoothstep(.0,.79,r.y)));
          vec3 cloud=mix(vec3(.018,.029,.061),vec3(.029,.04,.058),uRain);
          float angle=clamp(dot(r,uMoonDir),0.,1.);
          float moon=(.071*pow(angle,19.)+1.26*pow(angle,2150.))*uMoonPower;
          vec3 skyAtNight=mix(dusk+vec3(.73,.825,1.)*moon,cloud,mass);
          reflected=mix(reflected,skyAtNight,uNight);
       }
       // Mask out rays intercepted by the covered arcade, without re-rendering the village.
       float d=(point.z-8.81)/max(.001,-r.z);
       float structure=(1.-smoothstep(8.15,9.35,abs(point.x+r.x*d)))*(1.-smoothstep(7.32,9.26,r.y*d))*step(.001,-r.z);
       reflected=mix(reflected,mix(vec3(.071,.056,.044),vec3(.008,.01,.015),uNight),structure*.854);
       reflected+=uSunColor*1.42*uSunPower*pow(max(0.,dot(r,uLight)),116.)*(1.-structure)*(1.-.58*mass);
       if(uFlash>.001){
          vec3 centre=mix(uStrikePoint,uStrikeCloud,.54);
          float haze=pow(max(0.,dot(r,normalize(uStrikeCloud-point))),18.);
          float stroke=pow(max(0.,dot(r,normalize(centre-point))),143.);
          reflected+=vec3(.56,.673,1.)*uFlash*(.19+1.36*haze+2.13*stroke)*(1.-structure);
       }
       gl_FragColor=vec4(reflected,cover*(.114+f)*water.r);
     }`,
  });
  const geometry = new T.PlaneGeometry(29.82, 3.66).rotateX(-Math.PI / 2);
  const sheet = new T.Mesh(geometry, material);
  sheet.position.set(-2.194, 0.0032, 10.823);
  sheet.renderOrder = 5;
  sheet.visible = false;
  sheet.name = '石庭浅水与天空反光';
  scene.add(sheet);
  return sheet;
}
