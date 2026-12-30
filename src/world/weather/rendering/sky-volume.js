import * as T from 'three';
import { cloudPatternGLSL, cloudSeed } from './climate-cloud.js';

// A tileable 3D field with broad coherent noise, convex lobes and a second,
// finer erosion band. Generated once, in air coordinates, never from a camera.
let volume;
const size = 64;
export function makeNoise(key=cloudSeed) {
  const M = size ** 3,
    data = new Uint8Array(M * 4);
  let seed = (11267377 ^ key) >>> 0;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const lin = (u, v, t) => u + (v - u) * t;
  const sat = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
  function octave(n) {
    const mask = n - 1,
      lattice = Float32Array.from({ length: n ** 3 }, rand);
    const low = new Int32Array(size),
      high = new Int32Array(size),
      blend = new Float32Array(size);
    const field = new Float32Array(M);
    for (let j = 0; j < size; j++) {
      const k = ((j + 0.5) * n) / size,
        s = k - Math.floor(k);
      low[j] = Math.floor(k) & mask;
      high[j] = (low[j] + 1) & mask;
      blend[j] = s * s * (3 - 2 * s);
    }
    for (let z = 0, i = 0; z < size; z++)
      for (let y = 0; y < size; y++) {
        const a = n * (low[y] + low[z] * n),
          b = n * (high[y] + low[z] * n),
          c = n * (low[y] + high[z] * n),
          d = n * (high[y] + high[z] * n);
        for (let x = 0; x < size; x++) {
          const l = low[x],
            r = high[x],
            s = blend[x];
          const A = lin(lattice[a + l], lattice[a + r], s),
            B = lin(lattice[b + l], lattice[b + r], s);
          const C = lin(lattice[c + l], lattice[c + r], s),
            D = lin(lattice[d + l], lattice[d + r], s);
          field[i++] = lin(lin(A, B, blend[y]), lin(C, D, blend[y]), blend[z]);
        }
      }
    return field;
  }
  // Inverted nearest-cell distance. Duplicate border cells so the volume wraps
  // without a discontinuity when wind advects it past the courtyard.
  function lobes(n) {
    const n2 = n + 2,
      points = Float32Array.from({ length: n * n * n * 3 }, () => 0.095 + 0.81 * rand());
    const pad = new Float32Array(3 * n2 ** 3),
      out = new Float32Array(M);
    for (let z = -1; z <= n; z++)
      for (let y = -1; y <= n; y++)
        for (let x = -1; x <= n; x++) {
          const at = 3 * (x + 1 + n2 * (y + 1 + n2 * (z + 1)));
          const from = 3 * (((x + n) % n) + n * (((y + n) % n) + n * ((z + n) % n)));
          pad[at] = x + points[from];
          pad[at + 1] = y + points[from + 1];
          pad[at + 2] = z + points[from + 2];
        }
    for (let z = 0, i = 0; z < size; z++)
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const X = ((x + 0.5) * n) / size,
            Y = ((y + 0.5) * n) / size,
            Z = ((z + 0.5) * n) / size;
          const cursor = 3 * (Math.floor(X) + n2 * (Math.floor(Y) + n2 * Math.floor(Z)));
          let best = 1;
          for (let dz = 0; dz < 3; dz++)
            for (let dy = 0; dy < 3; dy++) {
              let k = cursor + 3 * n2 * (dy + dz * n2);
              for (let dx = 0; dx < 3; dx++, k += 3) {
                const a = pad[k] - X,
                  b = pad[k + 1] - Y,
                  c = pad[k + 2] - Z;
                best = Math.min(best, a * a + b * b + c * c);
              }
            }
          out[i++] = 1 - Math.sqrt(best);
        }
    return out;
  }
  const n4 = octave(4),
    n8 = octave(8),
    n16 = octave(16),
    n32 = octave(32),
    balls = lobes(5),
    fine = lobes(11);
  for (let i = 0; i < M; i++) {
    const low = 0.586 * n4[i] + 0.28 * n8[i] + 0.134 * n16[i];
    const roll = balls[i] * 0.674 + fine[i] * 0.226 + n16[i] * 0.1;
    const high = 0.53 * n16[i] + 0.27 * n32[i] + 0.2 * fine[i];
    data[4 * i] = sat((0.59 * low + 0.41 * roll - 0.5) * 1.39 + 0.5);
    data[4 * i + 1] = sat(roll);
    data[4 * i + 2] = sat(high);
    data[4 * i + 3] = sat(0.61 * balls[i] + 0.39 * low);
  }
  return data;
}
export function vapourField(pixels) {
  if (volume) return volume;
  const map = new T.Data3DTexture(pixels ?? makeNoise(), size, size, size);
  map.format = T.RGBAFormat;
  map.type = T.UnsignedByteType;
  map.minFilter = map.magFilter = T.LinearFilter;
  map.wrapS = map.wrapT = map.wrapR = T.RepeatWrapping;
  map.needsUpdate = true;
  return (volume = map);
}

// March a sunlit cumulus layer in metres. A shared 165 m projection plane ties
// its broad footprints and advection to climate-cloud.js. Extra turbulence
// changes the 3D boundary while the meteorological coverage stays coherent.
// Build separate programs so the daytime ray march retains its original
// arithmetic and never carries the moon, star sampler or twilight branches.
export function cloudVolume(night = false) {
  const light = night ? 'uMainLight' : 'uLight';
  const clearing = night ? '+uNightClearing' : '';
  const highLayer = night ? 'daylightCirrus' : 'cirrus';
  const nocturnalVeil = night ? `
 vec3 cirrus(vec3 d,vec3 clearSky,out float veil){
    // A high curved layer avoids the vanishing point of the daylight plane.
    // The two scales move together across the dome, with slow local shear.
    vec3 offset=vec3(cameraPosition.xz-2.73*uSkyOffset,cameraPosition.y).xzy;
    vec3 q=d*vec3(.86,.99,.73)+offset*.00046;
    vec4 broad=textureLod(vapourNoise,q+vec3(.37,.061,.51),0.);
    vec3 drift=vec3(uCloudEddy.x,-.0002*uCloudFlow.y,uCloudEddy.y);
    vec4 fibre=textureLod(vapourNoise,2.6*q+.12*broad.bgr+drift,0.);
    float sheet=smoothstep(.46,.725,.63*broad.r+.27*fibre.r+.1*fibre.b);
    float coverage=sheet*smoothstep(.045,.27,d.y)*(.21+.31*uCloud)*(1.-.64*uRain);
    float silver=pow(max(0.,dot(d,uMoonDir)),7.)*uMoonPower;
    vec3 mist=vec3(.027,.042,.078)+vec3(.037,.051,.078)*silver;
    vec3 dark=mix(clearSky,mist,coverage);
    veil=1.-coverage*uNight;
    if(uNight<1.)return mix(daylightCirrus(d,clearSky),dark,uNight);
    return dark;
 }` : '';
  const moonlight = night ? `
   skyFill=mix(skyFill,mix(vec3(.016,.026,.057),vec3(.029,.04,.058),uRain),uNight);
   solar*=smoothstep(-.026,.031,uLight.y);
   solar+=uMoonPower*vec3(.031,.044,.071);` : '';
  const transmission = 'mix(1.,trans,smoothstep(.035,.11,d.y))';
  const through = night ? `mix(${transmission},trans,uNight)` : transmission;
  return `
 uniform highp sampler3D vapourNoise;
 uniform sampler2D cloudMap;
 uniform vec2 uSkyOffset;
 ${cloudPatternGLSL}
 const float cloudFloor=136.;
 const float cloudRange=64.;
 float footprint;
 // Integrate shear in metres relative to the 165 m centre of the cloud
 // deck. Condensate rises through the layer and evaporates at its boundaries.
 vec4 shape(vec3 p,float h){
   vec3 q=p-uCloudFlow*vec3(h-.453,1.,h-.453);
   q.xz+=vec2(.034,-.026)*h*26.;
   return textureLod(vapourNoise,q*.00361+vec3(.481,.114,.193),0.);
 }
 float massAt(vec3 p,float detail){
   float h=(p.y-cloudFloor)/cloudRange;
   if(h<=0.||h>=1.)return 0.;
   vec4 wave=shape(p,h);
   vec2 projected=p.xz*.00156+(wave.ra-.5)*.0147;
   float weather=cloudDensityAt(projected,footprint);
   float cover=.536-uCloud*.142-.101*uRain${clearing};
   float level=smoothstep(.0,.148,h)*(1.-smoothstep(.43,1.,h));
   float boundary=.79*(weather-cover)+.233*(wave.r-.54)+.169*(wave.g-.54)
      -.201*(1.-level)-.038*h;
   if(boundary<-.065)return 0.;
   if(detail>0.){
     // The soft lifting lobes feed smaller rolls. Their velocity changes with
     // height, so the boundary keeps curling even in a moving reference frame.
     vec3 roll=p;
     roll.y-=uCloudFlow.y*1.65;
     roll.xz+=.141*uSkyOffset+(wave.ag-.5)*13.-uCloudFlow.xz*(h-.51);
     vec4 n=textureLod(vapourNoise,roll*.0136+vec3(.72,.32,.15),0.);
     boundary+=detail*(.104*(n.g-.484)+.079*(n.b-.483))+.062*(wave.b-.458);
     if(boundary<.1&&detail>.34){
       vec3 edge=roll+vec3(.32*uCloudFlow.y,-.375*uCloudFlow.y,.29*uCloudFlow.y);
       edge.xz-=.212*uSkyOffset;
       vec4 wisps=textureLod(vapourNoise,edge*.041+.261*n.bag,0.);
       boundary+=.045*(wisps.r+wisps.b-1.)*smoothstep(.34,.98,detail);
     }
   }
   return level*smoothstep(-.043,.088,boundary);
 }
 float extinction(vec3 p){
   float a=massAt(p+${light}*3.8,0.);
   float b=massAt(p+${light}*11.8,0.);
   float c=massAt(p+${light}*25.6,0.);
   float shadow=1.02*a+1.28*b+1.64*c;
   return exp(-shadow*(1.+uRain*.24));
 }
 vec3 ${highLayer}(vec3 d,vec3 clearSky){
    // A tenuous band of high, stretched ice cloud above the main cumulus.
    float y=max(.053,d.y);
    vec2 virtualPlane=(cameraPosition.xz+d.xz*((1010.-cameraPosition.y)/y)-2.73*uSkyOffset);
    mat2 windAxis=mat2(.624,-.781,.781,.624);
    vec2 dir=windAxis*virtualPlane*vec2(.000124,.000654);
    vec3 warp=texture2D(cloudMap,dir*.182).rgb;
    float wake=texture2D(cloudMap,dir+vec2(.13*warp.g,.15*warp.r)).r;
    float fluff=texture2D(cloudMap,dir*vec2(3.,1.4)+warp.gb*.32+.312*uCloudEddy).r;
    float filaments=texture2D(cloudMap,dir*vec2(4.2,6.3)+warp.rg*.713-.647*uCloudEddy).b;
    float gauze=smoothstep(.43,.842,.39*wake+.24*fluff+.266*warp.g+.104*filaments);
    vec3 lit=mix(vec3(.897,.953,1.067),uSunColor,.38+.426*uTwilight);
    return mix(clearSky,max(lit,clearSky),gauze*.324*smoothstep(.044,.21,y)*(1.-.867*uRain));
 }${nocturnalVeil}
 vec3 cloudLayer(vec3 d,float mu,vec3 background,vec3 disc){
   if(d.y<.035)return background+disc;
   vec3 eye=cameraPosition;
   eye.xz-=uSkyOffset;
   // Keep a clear envelope around the extreme overview camera.
   eye.y=min(eye.y,119.);
   float entry=max(0.,(cloudFloor-eye.y)/d.y);
   float count=float(AIR_STEPS)+float(AIR_EXTRA)*(1.-smoothstep(.145,.56,d.y));
   float stepLength=cloudRange/(count*d.y);
   float detail=1.-.91*smoothstep(3.46,8.79,stepLength);
   footprint=clamp(log2(stepLength*.172),0.,2.28);
   float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   float t=entry+(.358+.284*jitter)*stepLength;
   float brightness=clamp(.89+hg(mu,.547)*.72+hg(mu,-.36)*.43,.78,1.46);
   float rim=hg(mu,.729)*.444+hg(mu,.92)*.034;
   vec3 color=vec3(0.);
   float trans=1.;
   vec3 skyFill=mix(vec3(.362,.433,.55),vec3(.288,.328,.462),uTwilight);
   skyFill=mix(skyFill,vec3(.272,.329,.376),uRain);
   vec3 solar=uSunColor*(1.-uRain*.874)*(.55+.45*uSunPower);${moonlight}
   for(int j=0;j<AIR_STEPS+AIR_EXTRA;j++){
      if(float(j)>=count)break;
      vec3 p=eye+d*t;
      float rho=massAt(p,detail);
      if(rho>.001){
        float h=clamp((p.y-cloudFloor)/cloudRange,0.,1.);
        float a=1.-exp(-rho*(.135+.042*uRain)*stepLength);
        float direct=extinction(p);
        float powder=1.-exp(-rho*2.87);
        vec3 ambient=skyFill*(.711+.496*h)+.21*powder*skyFill;
        float silver=(.28+.72*direct)*rim*(1.-rho*.59);
        float forward=(.086+1.32*direct)*brightness+.316*sqrt(direct)*powder;
        vec3 inscatter=ambient+solar*(forward+silver);
        if(uFlash>.001){
          vec3 diff=p-uStrikeCloud;
          diff.xz+=uSkyOffset;
          float channelLight=1./(1.+dot(diff,diff)*.000153);
          inscatter+=vec3(.625,.729,1.)*uFlash*channelLight*(1.51+1.19*powder);
        }
        color+=trans*a*inscatter;
        trans*=1.-a;
        if(trans<.013)break;
      }
      t+=stepLength;
   }
   float airFade=smoothstep(.035,.142,d.y)*exp(-max(0.,entry-210.)*(.00055+.00065*uRain));
   return mix(background,background*trans+color,airFade)+disc*${through};
 }
`;
}
export const volumeShader = cloudVolume();
