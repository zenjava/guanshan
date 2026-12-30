import * as T from 'three';

// Heights and path lengths in km. Integrate a spherical molecular layer, a thinner
// aerosol layer, and ozone absorption. Only angular radiance factors are tabulated.
// The phase functions and the solar disc stay analytic at screen resolution.
const earth = 6371,
  top = 72,
  molecularScale = 8.1,
  aerosolScale = 1.24;
const molecule = [0.00582, 0.01355, 0.0331];
const particle = [0.0088, 0.0092, 0.0098];
const ozone = [0.00063, 0.00178, 0.000125];
const nView = 144,
  nSun = 48,
  nSteps = 36;
const exp = Math.exp;
const exitLength = (alt, cosine) => {
  const r = earth + alt;
  return Math.sqrt(r * r * cosine * cosine + (top - alt) * (2 * earth + top + alt)) - r * cosine;
};
const gain = (t) => t * t;
const clamp = (x) => Math.min(1, Math.max(0, x));
function altitude(r, mu, l) {
  return Math.sqrt(r * r + l * l + 2 * r * l * mu) - earth;
}
function densityOzone(h) {
  return clamp(1 - Math.abs(h - 24.2) / 13.05);
}

// For an upward ray, all optical depth beyond the top of the atmosphere is zero.
// The view ray is integrated a second time with its incoming solar column.
export function sunColumn(alt, mu, samples = 18, out = [0, 0, 0]) {
  const r = earth + alt,
    dist = exitLength(alt, mu);
  let red = 0,
    blue = 0,
    oz = 0,
    prev = 0;
  for (let i = 1; i <= samples; i++) {
    const next = dist * gain(i / samples),
      len = next - prev;
    const h = altitude(r, mu, (prev + next) * 0.5);
    red += exp(-h / molecularScale) * len;
    blue += exp(-h / aerosolScale) * len;
    oz += densityOzone(h) * len;
    prev = next;
  }
  out[0] = red;
  out[1] = blue;
  out[2] = oz;
  return out;
}
function attenuation(ch, r, m, o) {
  return exp(-molecule[ch] * r - particle[ch] * m - ozone[ch] * o);
}
export function sunlight(mu, alt = 0.485) {
  const col = sunColumn(alt, Math.max(0, mu), 38);
  return [0, 1, 2].map((ch) => attenuation(ch, ...col));
}

let cache;
export function opticalLUT() {
  if (cache) return cache;
  const depthSteps = 230,
    levels = 3;
  const columns = new Float32Array(depthSteps * nSun * levels);
  const col = [0, 0, 0];
  for (let k = 0; k < nSun; k++) {
    const mu = gain(k / (nSun - 1));
    for (let j = 0; j < depthSteps; j++) {
      const alt = top * gain(j / (depthSteps - 1));
      sunColumn(alt, mu, 18, col);
      columns.set(col, (k * depthSteps + j) * levels);
    }
  }
  const mol = new Uint16Array(nView * nSun * 4),
    aer = new Uint16Array(mol.length);
  const toHalf = T.DataUtils.toHalfFloat;
  const column = (start, blend, c) => columns[start + c] * (1 - blend) + columns[start + levels + c] * blend;
  const earthEye = earth + 0.485;
  const integral = new Float64Array(6);
  for (let i = 0; i < nView; i++) {
    const view = gain(i / (nView - 1)),
      d = exitLength(0.485, view);
    const parts = [];
    let prev = 0,
      eyeR = 0,
      eyeM = 0,
      eyeO = 0;
    for (let s = 1; s <= nSteps; s++) {
      const next = d * gain(s / nSteps),
        len = next - prev;
      const h = altitude(earthEye, view, 0.5 * (prev + next));
      const r = exp(-h / molecularScale) * len,
        m = exp(-h / aerosolScale) * len,
        o = densityOzone(h) * len;
      const k = Math.sqrt(h / top) * (depthSteps - 1),
        bottom = Math.min(depthSteps - 2, Math.floor(k));
      parts.push([bottom * levels, k - bottom, eyeR + 0.5 * r, eyeM + 0.5 * m, eyeO + 0.5 * o, r, m]);
      eyeR += r;
      eyeM += m;
      eyeO += o;
      prev = next;
    }
    for (let t = 0; t < nSun; t++) {
      integral.fill(0);
      for (const [a, b, r, m, o, dr, dm] of parts) {
        const idx = t * depthSteps * levels + a;
        const tauR = r + column(idx, b, 0),
          tauM = m + column(idx, b, 1),
          tauO = o + column(idx, b, 2);
        for (let c = 0; c < 3; c++) {
          const tr = attenuation(c, tauR, tauM, tauO);
          integral[c] += dr * tr * molecule[c];
          integral[c + 3] += dm * tr * particle[c] * 0.91;
        }
      }
      const offset = 4 * (nView * t + i);
      for (let c = 0; c < 3; c++) {
        mol[offset + c] = toHalf(integral[c]);
        aer[offset + c] = toHalf(integral[c + 3]);
      }
      mol[offset + 3] = toHalf(exp(-eyeR * molecule[1]));
      aer[offset + 3] = toHalf(exp(-eyeM * particle[1]));
    }
  }
  function asTexture(arr) {
    const tex = new T.DataTexture(arr, nView, nSun, T.RGBAFormat, T.HalfFloatType);
    tex.minFilter = tex.magFilter = T.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }
  cache = { ray: asTexture(mol), aerosol: asTexture(aer) };
  return cache;
}
export const aerialShader = `
 uniform sampler2D airMolecules,airAerosols;
 uniform vec3 uHorizon,uSunColor;
 uniform float uHumidity;
 float hg(float mu,float g){
   float t=max(.0001,1.+g*g-2.*mu*g);
   return (1.-g*g)/(12.566371*t*sqrt(t));
 }
 vec3 atmosphereAt(vec3 d,float mu){
   vec2 size=vec2(${nView}.,${nSun}.);
   vec2 uv=(.5+sqrt(clamp(vec2(d.y,uLight.y),0.,1.))*(size-1.))/size;
   vec4 m=texture2D(airMolecules,uv);
   vec4 a=texture2D(airAerosols,uv);
   vec3 molecular=m.rgb*(.0596831*(1.+mu*mu));
   float damp=smoothstep(.57,.89,uHumidity);
   vec3 aerosol=a.rgb*mix(hg(mu,.762),hg(mu,.64),.67*damp);
   float day=1.-.146*uTwilight;
   vec3 radiance=(molecular*vec3(21.6,26.,27.8)+aerosol*(14.8+4.77*damp))*day;
   // Diffuse higher orders are approximated in the blue and along the horizon.
   vec3 fill=vec3(.029,.047,.085)*(.42+.58*d.y)*(1.-uTwilight*.46);
   vec3 color=radiance+fill;
   float path=1.-smoothstep(.024,.57,d.y);
   color=mix(color,uHorizon,(.286+.247*uTwilight)*path*(1.-.67*max(0.,mu)));
   color=mix(color,uHorizon,smoothstep(.1,.93,uCloud)*.167 + damp*.068);
   color=mix(color,vec3(.313,.383,.469)*(1.-uTwilight*.35),uRain*.88);
   return mix(uHorizon,color,smoothstep(-.004,.132,d.y));
 }
 vec3 solarDisc(vec3 d){
   float r=length(d-uLight);
   const float radius=.00465;
   float edge=clamp(fwidth(r),.00005,.0045);
   float disc=1.-smoothstep(radius-edge*.54,radius+edge*.54,r);
   float limb=1.-.46*(1.-sqrt(max(0.,1.-(r*r)/(radius*radius))));
   float skirt=.926*exp(-r*37.)+.183*exp(-r*8.3)+1.18*exp(-r*125.);
   float trans=(1.-.93*uRain)*(.156+.844*sqrt(max(0.,uSunPower)));
   // The core saturates all three camera channels even in warm light.
   vec3 white=mix(uSunColor,vec3(1.),.988-.028*uTwilight);
   return (uSunColor*skirt+white*disc*limb*22.7)*trans;
 }
`;
