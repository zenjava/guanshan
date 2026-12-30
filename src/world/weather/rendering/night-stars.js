import { DataTexture, FloatType, RGBAFormat } from 'three';
import { landmarks } from './night-galaxy-anchors.js';
import { galaxyShader } from './night-galaxy.js';

// An angular index rather than a raster. Every overlapping cube face receives
// the same ray, brightness and colour, so turning never makes a star pop.
const cells = 72, slots = 5, candidates = 7700;
let catalogue;
export function starIndex() {
  if (catalogue) return catalogue;
  const pixels = new Float32Array(cells * cells * 6 * slots * 4);
  const counts = new Uint8Array(cells * cells * 6);
  const touched = new Int32Array(48);
  const ray = [0, 0, 0];
  const groups = [];
  let seed = 0xab3b12d5;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  function insert(radiance, colour) {
    const radius = radiance > .62 ? .0126 : .00997;
    let n = 0;
    for (let axis = 0; axis < 3; axis++) {
      const scale = Math.abs(ray[axis]);
      if (scale < .55) continue;
      const face = 2 * axis + Number(ray[axis] < 0);
      const u = (ray[(axis + 1) % 3] / scale + 1) * cells * .5;
      const v = (ray[(axis + 2) % 3] / scale + 1) * cells * .5;
      // Angular guard includes the full point spread at the widest allowed
      // pixel size even near the cube corners, with less overlap at face centres.
      const pad = cells * .73 * radius / (scale-radius);
      for (let a = Math.max(0, Math.floor(u-pad)); a <= Math.min(cells-1, Math.floor(u+pad)); a++) {
        for (let b = Math.max(0, Math.floor(v-pad)); b <= Math.min(cells-1, Math.floor(v+pad)); b++) {
          const index = a + (face*cells+b)*cells;
          if (counts[index] === slots) return;
          touched[n++] = index;
        }
      }
    }
    for (let j = 0; j < n; j++) {
      const index = touched[j], start = 4 * (index * slots + counts[index]++);
      pixels[start] = ray[0]; pixels[start+1] = ray[1]; pixels[start+2] = ray[2];
      // One texel per star. The low three integer bits and fractional part
      // encode the compressed radiance, the remaining bits select its tint.
      pixels[start+3] = colour * 8 + radiance;
    }
  }

  // Insert the landmarks before sampling the unresolved field. Compress the
  // visual magnitude scale to fit a handheld display's dynamic range.
  const radians = Math.PI/180;
  for (let i = 0; i < landmarks.length; i+=4) {
    const ra = landmarks[i]*radians, dec = landmarks[i+1]*radians;
    ray[0] = Math.cos(dec)*Math.cos(ra);
    ray[1] = Math.cos(dec)*Math.sin(ra);
    ray[2] = Math.sin(dec);
    insert(Math.min(7.6, 3.4*Math.exp(-.55*landmarks[i+2])+.018), landmarks[i+3]);
  }
  for (let i = 0; i < candidates; i++) {
    const band = random() < .31;
    const phi = random() * Math.PI * 2;
    const z = band ? (random()+random()+random()-1.5)*.245 : 2*random()-1;
    const plane = Math.sqrt(1-z*z), x = plane*Math.cos(phi), y = plane*Math.sin(phi);
    if (band) {
      ray[0] = -.054876*x + .494109*y - .867666*z;
      ray[1] = -.873437*x - .444830*y - .198076*z;
      ray[2] = -.483835*x + .746982*y + .455984*z;
    } else {
      ray[0] = x; ray[1] = y; ray[2] = z;
    }
    // Vary each cluster's angular footprint separately.
    if (i < 89) groups.push(ray.slice());
    if (i > 1300 && i % 11 === 0) {
      const centre = groups[i % groups.length];
      const spread = .013 + .022 * Math.abs(centre[2]);
      for (let j = 0; j < 3; j++) ray[j] = centre[j] + (random()+random()-1) * spread;
      const length = Math.hypot(...ray);
      for (let j = 0; j < 3; j++) ray[j] /= length;
    }
    const rank = 1 - i/candidates;
    const radiance = .071 + .194*rank**2 + .215*rank**8 + .25*rank**39;
    insert(radiance, Math.round((random()+random())*3.8 + (band ? .75 : 0)));
  }
  catalogue = new DataTexture(pixels, cells*slots, cells*6, RGBAFormat, FloatType);
  catalogue.needsUpdate = true;
  return catalogue;
}

export const starsShader = `
 uniform highp sampler2D uStarIndex;
 uniform mat3 uEquator;
 uniform float uStarlight,uStarScale,uSeconds,uScintillation;
 ${galaxyShader}
 vec3 starField(vec3 d, float pixel, float glow){
    vec3 q=uEquator*d;
    float transmission;
    vec3 background=milkyWay(q,pixel,transmission);
    vec3 p=abs(q);
    int face;
    vec2 uv;
    if(p.x>=p.y && p.x>=p.z){ face=q.x>0.?0:1; uv=q.yz/p.x; }
    else if(p.y>=p.z){ face=q.y>0.?2:3; uv=q.zx/p.y; }
    else { face=q.z>0.?4:5; uv=q.xy/p.z; }
    const int grid=${cells};
    ivec2 tile=clamp(ivec2((uv*.5+.5)*float(grid)),ivec2(0),ivec2(grid-1));
    ivec2 base=ivec2(tile.x*${slots},tile.y+face*grid);
    vec3 field=vec3(0.);
    float width=min(.00315,pixel*(.51+.615*uStarScale));
    float px2=width*width;
    float low=1.-smoothstep(.04,.52,d.y);
    for(int i=0;i<${slots};i++){
       vec4 star=texelFetch(uStarIndex,base+ivec2(i,0),0);
       if(star.a==0.)break;
       vec3 delta=q-star.xyz;
       float r2=dot(delta,delta)/px2;
       float flux=mod(star.a,8.);
       if(r2>(flux>.62?16.:10.))continue;
       float bright=smoothstep(.136,1.02,flux);
       float kernel=exp2(-r2*(2.18-1.16*bright))+.053*bright*exp2(-.31*r2);
       float tint=floor(star.a*.125)*.125;
       vec3 hue=mix(vec3(1.,.521,.266),vec3(1.,.969,.926),smoothstep(0.,.53,tint));
       hue=mix(hue,vec3(.553,.728,1.),smoothstep(.43,1.,tint));
       hue*=vec3(1.,1.-.082*low,1.-.21*low);
       // Scintillation modulates flux only. Phase is fixed to the catalogue
       // ray and varies independently even for very close binary pairs.
       float phase=fract(dot(star.xyz,vec3(521.2,411.4,972.7)));
       float flicker=sin(phase*83.+uSeconds*(3.9+phase*6.3))
                    +.44*sin(phase*292.+uSeconds*(13.4-phase*2.8));
       float scintillation=1.+uScintillation*flicker*(.027+.052*low);
       float reveal=smoothstep(.07,.88,uStarlight+.63*bright);
       field+=flux*kernel*hue*reveal*scintillation*mix(transmission,1.,bright);
    }
    float airMass=smoothstep(.016,.247,d.y)*(.48+.52*smoothstep(.05,.55,d.y));
    return (field+background*uStarlight)*airMass*uStarlight*(1.-.86*glow);
 }
`;
