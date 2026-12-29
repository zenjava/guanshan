import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';

// A tiny, seamless procedural atlas. R and G carry different spatial spectra
// for star clouds and branching extinction. B and A carry two independently
// sampled stellar populations far below the bright-star index's cutoff.
// Generated only on the first night. There is no image or network dependency.
const size = 512, pixels = size * size;
let atlas;
export function galacticDust() {
  if (atlas) return atlas;
  let seed = 0x41bbe6cf;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const data = new Uint8ClampedArray(pixels * 4);
  const density = new Float32Array(pixels), ridges = new Float32Array(pixels);
  const gradient = new Float32Array(256 * 2);
  for (let k = 0; k < 256; k++) {
    gradient[2*k] = Math.cos(k*Math.PI/128);
    gradient[2*k+1] = Math.sin(k*Math.PI/128);
  }
  const corners = new Uint16Array(256 * 256);
  function octave(n, weight, edgeWeight) {
    const mask = n - 1, pitch = size / n;
    for (let j = 0; j < n*n; j++) corners[j] = Math.floor(random()*256)*2;
    const fraction = new Float32Array(pitch), ease = new Float32Array(pitch);
    for (let j = 0; j < pitch; j++) {
      const t = fraction[j] = (j+.5)/pitch;
      ease[j] = t*t*t*(t*(t*6-15)+10);
    }
    for (let y = 0; y < size; y++) {
      const row = Math.floor(y/pitch), next = ((row+1)&mask)*n;
      const v = fraction[y%pitch], blend = ease[y%pitch];
      let index = y * size;
      for (let x = 0; x < n; x++) {
        const nx = (x+1)&mask;
        const a = corners[row*n+x], b = corners[row*n+nx], c = corners[next+x], d = corners[next+nx];
        const ya = gradient[a+1]*v, yb = gradient[b+1]*v-gradient[b];
        const yc = gradient[c+1]*(v-1), yd = gradient[d+1]*(v-1)-gradient[d];
        for (let j = 0; j < pitch; j++, index++) {
          const u = fraction[j], t = ease[j];
          const low = (gradient[a]*u+ya)*(1-t)+(gradient[b]*u+yb)*t;
          const high = (gradient[c]*u+yc)*(1-t)+(gradient[d]*u+yd)*t;
          const f = low + (high-low)*blend;
          density[index] += weight*f;
          ridges[index] += edgeWeight*(.174-Math.abs(f));
        }
      }
    }
  }
  octave(8, .58, .12);
  octave(16, .39, .33);
  octave(32, .28, .52);
  octave(64, .2, .51);
  octave(128, .14, .36);
  octave(256, .098, .23);
  for (let i = 0; i < pixels; i++) {
    data[4*i] = 127 + density[i]*238;
    data[4*i+1] = 127 + ridges[i]*309;
  }
  // Background specks vary in both apparent size and flux.
  // Linear interpolation and mipmaps integrate them when panning or zooming.
  function grains(channel, count, strength) {
    for (let i = 0; i < count; i++) {
      const at = Math.floor(random()*pixels);
      const luminosity = strength*(.135 + .865*random()**3);
      data[4*at+channel] += luminosity;
      if (luminosity > 134) {
        const edge = .094 * luminosity, x = at%size, row = at-x;
        data[4*(row+(x+1)%size)+channel] += edge;
        data[4*(row+(x+size-1)%size)+channel] += edge;
        data[4*((at+size)%pixels)+channel] += edge;
        data[4*((at+pixels-size)%pixels)+channel] += edge;
      }
    }
  }
  grains(2, 3941, 254);
  grains(3, 12877, 217);
  atlas = new DataTexture(new Uint8Array(data.buffer), size, size);
  atlas.minFilter = LinearMipmapLinearFilter;
  atlas.magFilter = LinearFilter;
  atlas.generateMipmaps = true;
  atlas.wrapS = atlas.wrapT = RepeatWrapping;
  atlas.needsUpdate = true;
  return atlas;
}

// Photometric references, used for the contrast and structure only:
// ESO/S. Brunier https://www.eso.org/public/images/eso0932a/
// P. Horálek/ESO https://www.eso.org/public/images/potw1834a/
// ESA Gaia https://www.esa.int/media/gaia-s-first-sky-map
export const galaxyShader = `
 uniform highp sampler2D uGalacticDust;
 float skyPatch(vec2 p,vec2 center,vec2 scale){
   vec2 d=(p-center)*scale;
   return exp2(-dot(d,d));
 }
 // At telescope magnification a filtered texel could grow into a visible
 // square. Resolve the original star centre as a small angular point.
 vec2 starGrains(vec2 uv,vec2 broad,float width){
   if(width>=.4)return broad;
   vec2 t=fract(uv)*512.;
   vec2 delta=fract(t)-.5;
   float r2=dot(delta,delta);
   vec2 flux=texelFetch(uGalacticDust,ivec2(t),0).ba;
   float w=width*(.74+.23*uStarScale);
   float point=exp2(-1.73*r2/(w*w))*(1.-smoothstep(.14,.25,r2));
   return mix(flux*point,broad,smoothstep(.22,.4,width));
 }
 vec3 milkyWay(vec3 q,float pixel,out float faintThrough){
   // J2000 equatorial -> Galactic Cartesian. Keep the equator and both
   // sides of the Great Rift in the same frame as the bright star table.
   float latitude=dot(q,vec3(-.867666,-.198076,.455984));
   faintThrough=1.;
   if(abs(latitude)>.62)return vec3(0.);
   float core=dot(q,vec3(-.054876,-.873437,-.483835));
   float along=dot(q,vec3(.494109,-.444830,.746982));
   float longitude=atan(along,core);
   vec2 p=vec2(longitude,latitude);
   vec2 st=p*.1591549431;
   // Integer first columns make longitudes +pi and -pi identical.
   // Coprime slopes and domain warping avoid visible tiling around the dome.
   float lod=log2(pixel*81.48733);
   vec2 large=textureLod(uGalacticDust,st*vec2(3.,4.75)+vec2(.21,.47),max(0.,lod+1.71)).rg;
   vec2 uv=st+(large-.5)*vec2(.012,.0065);
   vec2 cloudUV=mat2(3.,7.,-7.,3.)*uv;
   vec2 knotUV=mat2(13.,-6.,6.,13.)*st+vec2(.22,.41);
   vec4 clouds=textureLod(uGalacticDust,cloudUV,max(0.,lod+2.93));
   vec4 knots=textureLod(uGalacticDust,knotUV,max(0.,lod+3.84));
   vec2 strands=textureLod(uGalacticDust,mat2(-17.,39.,-39.,-17.)*uv+.125*knots.rg,max(0.,lod+5.41)).rg;
   float detail=dot(vec4(clouds.g,knots.r,knots.g,strands.g)-.5,vec4(.52,.3,.22,.23));
   float offset=.121*(large.r-.5)+.058*(clouds.r-.5)+.023*(knots.r-.5)+.007*(strands.r-.5);
   float b=latitude+offset;
   p+=vec2(.69*offset,.54*offset);
   float cloudsLight=clamp(1.+.86*(large.g-.5)+.59*(clouds.r-.5)+1.54*detail,.23,1.94);

   // A broad, warm central bulge, a cooler outer disc and local stellar
   // windows in Sagittarius, Scutum, Cygnus and Carina. Angular quantities
   // are radians along the disc and sin(latitude) across it.
   float skirt=exp2(-17.*latitude*latitude);
   float disc=exp2(-77.*p.y*p.y);
   float body=skyPatch(p,vec2(-.024,-.028),vec2(3.13,6.62));
   float heart=skyPatch(p,vec2(-.015,-.021),vec2(6.38,13.37));
   float windows=.88*skyPatch(p,vec2(.201,-.046),vec2(16.,24.))
                  +skyPatch(p,vec2(.471,-.029),vec2(9.7,15.1))
                  +.88*skyPatch(p,vec2(1.357,.042),vec2(6.,12.))
                  +.68*skyPatch(p,vec2(-1.245,-.018),vec2(5.3,13.));
   float arm=.68+.29*core+.47*(large.r-.5);
   vec3 light=arm*(vec3(.009,.012,.020)*skirt+vec3(.031,.039,.052)*disc);
   light+=vec3(.119,.084,.065)*body+vec3(.247,.177,.114)*heart;
   light+=vec3(.061,.056,.061)*windows;
   light*=cloudsLight;

   // The long dust lane splits towards Aquila. A separate, thinner layer
   // crosses it. Absorption reddens obscured stars and is highly irregular.
   float split=exp2(-5.7*(longitude-.66)*(longitude-.66));
   float branch=exp2(-6.6*(longitude-1.31)*(longitude-1.31));
   float lane=b+.012-.069*split+.034*branch;
   float fork=latitude*.94-offset*.91+.091*split-.049*branch+.015;
   float concentrations=clamp(.89+2.76*detail+1.36*(large.r-.45),.062,2.35);
   float rift=exp2(-lane*lane*(395.+217.*clouds.g));
   float spurs=(.49+split+.26*branch)*exp2(-fork*fork*1060.);
   float soot=skyPatch(p,vec2(-.977,.017),vec2(16.,21.))
             +.72*skyPatch(p,vec2(-.041,.10),vec2(10.,21.));
   float tau=(1.73*rift+1.29*spurs+1.96*soot+.33*disc)*concentrations;
   vec3 through=exp2(-tau*vec3(.85,1.06,1.26));
   faintThrough=.4+.6*through.g;

   // Small emission regions and superimposed points of starlight survive
   // the valley's filmic resolve. No camera-relative or screen-space noise.
   float nebula=skyPatch(p,vec2(.104,-.024),vec2(54.,72.))
               +.79*skyPatch(p,vec2(.264,-.014),vec2(71.,88.))
               +.75*skyPatch(p,vec2(1.481,-.009),vec2(30.,45.))
               +.69*skyPatch(p,vec2(-1.273,-.011),vec2(39.,47.));
   float textureLight=.22*skirt+(.55+.37*arm)*disc+.8*windows+.91*body;
   clouds.ba=starGrains(cloudUV,clouds.ba,pixel*620.6);
   knots.ba=starGrains(knotUV,knots.ba,pixel*1166.7);
   vec3 fine=clouds.b*vec3(.138,.157,.207)+knots.a*vec3(.115,.100,.091);
   fine+=knots.b*vec3(.117,.134,.151)+clouds.a*vec3(.061,.072,.089);
   vec3 emission=vec3(.092,.021,.035)*nebula*cloudsLight;
   light=light*through + (fine*textureLight+emission)*(.22+.78*through);
   float edge=1.-smoothstep(.46,.62,abs(latitude));
   return light*edge*(.78+.52*uStargazing);
 }
`;
