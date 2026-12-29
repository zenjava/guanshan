import * as T from 'three';
import {tiles} from '../surfaces.js';
import {air} from '../weather.js';
import {glacialNoise} from '../snow-terrain-peaks.js';

// Smooth vertex normals alone wash out the long windward face. Measure
// convergence over two neighbouring triangles for each crest and couloir.
export function surveySpurs(g,nx,nz){
  const xyz=g.attributes.position.array,spine=new Float32Array(nx*nz);
  for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){
    const k=3*(j*nx+i);
    const west=(xyz[k+1]-xyz[k-2])/(xyz[k]-xyz[k-3]);
    const east=(xyz[k+1]-xyz[k+4])/(xyz[k+3]-xyz[k]);
    const south=(xyz[k+1]-xyz[k+1-3*nx])/(xyz[k+2]-xyz[k+2-3*nx]);
    const north=(xyz[k+1]-xyz[k+1+3*nx])/(xyz[k+2+3*nx]-xyz[k+2]);
    spine[k/3]=Math.max(-1,Math.min(1,.76*(west+east+south+north)));
  }
  g.setAttribute('ridgeLine',new T.BufferAttribute(spine,1));
}

// Reuse the ski world's glacial field and the village sun. Work in survey
// space even when the distant earth frame is translated below the clouds.
export function alpineSurface(){
  return new T.ShaderMaterial({
    name:'霁雪岭 · 风蚀山脊与积雪界线',side:T.DoubleSide,
    uniforms:{...air,joint:{value:glacialNoise()},bedrock:{value:tiles.rock},
      rockGrain:{value:tiles['rock-n']},heather:{value:tiles.moss}},
    vertexShader:`
      attribute vec3 biome;
      attribute float ridgeLine;
      varying vec3 p,site,n;
      varying vec4 surface;
      void main(){
        p=position;
        site=(modelMatrix*vec4(position,1.)).xyz;
        n=mat3(modelMatrix)*normal;
        surface=vec4(biome,ridgeLine);
        gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
      }`,
    fragmentShader:`
      uniform mat4 modelMatrix;
      uniform sampler2D joint,bedrock,rockGrain,heather;
      uniform vec3 uLight,uSunColor,uHorizon;
      uniform float uHazeDensity,uNight,uCloud,uTwilight,uSunPower,uFlash;
      varying vec3 p,site,n;
      varying vec4 surface;
      vec3 face(sampler2D tex,vec3 q,vec3 w){
        return texture2D(tex,q.zy).rgb*w.x+texture2D(tex,q.xz).rgb*w.y+texture2D(tex,q.xy).rgb*w.z;
      }
      void main(){
        vec3 N=normalize(n), W=normalize(mat3(modelMatrix)[0]);
        vec3 F=normalize(mat3(modelMatrix)[2]);
        vec3 axis=vec3(dot(N,W),max(.0,N.y),dot(N,F));
        vec3 weight=axis*axis;
        weight*=weight;
        weight/=max(.001,dot(weight,vec3(1.)));
        float d=length(site-cameraPosition);
        float height=surface.x,trail=surface.z,crest=surface.w;
        float exposed=smoothstep(0.,.9,crest);
        float gully=smoothstep(.0,.85,-crest);
        vec3 folds=face(joint,p*.000031,weight)-.5;
        vec3 angle=p+vec3(66.,24.,72.)*folds;
        angle.y+=.23*p.x-.16*p.z;
        vec3 layers=face(joint,angle*vec3(.000145,.000576,.00018),weight)-.5;
        vec3 vein=face(joint,(angle+layers*9.5)*vec3(.00079,.000294,.000713),weight)-.5;
        vec3 q=angle+vec3(18.,5.,27.)*layers;
        vec3 granite=face(bedrock,q*vec3(.00467,.00961,.00547),weight);
        vec3 faults=face(rockGrain,q*vec3(.00723,.01343,.00708),weight)-.5;
        float grit=.45*folds.r+.38*layers.g+.23*vein.b;
        float rockTint=smoothstep(-.28,.34,grit+.18*vein.r);
        vec3 stone=mix(vec3(.076,.107,.142),vec3(.21,.173,.146),rockTint);
        float stratum=clamp(.59+2.28*granite.g+1.16*grit+.37*layers.b-.37*abs(vein.g),.32,1.52);
        stone*=stratum;
        float grass=texture2D(heather,p.xz*.0065+folds.xz*.17).g;
        vec3 brush=mix(vec3(.009,.037,.031),vec3(.092,.136,.077),clamp(grass*1.34+.39*folds.b,.0,1.));
        vec3 rock=mix(brush,stone,max(smoothstep(.11,.5,height),1.-smoothstep(.44,.78,N.y)));
        float shelter=.46*folds.b+.34*vein.g+.25*layers.r+.19*layers.b;
        float snowline=height+.68*(N.y-.78)+shelter-.16*exposed+.17*gully;
        float aa=clamp(.27*fwidth(snowline),.012,.095);
        float coat=smoothstep(.48-aa,.674+aa,snowline);
        // Ice gathers on narrow shelves even below a scoured blade of rock.
        float drift=smoothstep(.203,.46,layers.z+.34*vein.g)*smoothstep(.42,.76,N.y);
        coat=max(coat,.83*drift*smoothstep(.21,.54,height));
        coat=max(coat,surface.y);
        vec3 powder=mix(vec3(.501,.681,.864),vec3(.966,.981,1.),.44+.49*exposed+.32*folds.r-.24*gully);
        powder*=1.+.18*grit+.11*vein.r+.075*layers.g;
        float groom=smoothstep(.18,.79,trail);
        vec3 fresh=mix(vec3(.772,.878,.956),vec3(.952,.984,1.),.56+.34*granite.r);
        powder=mix(powder,fresh,groom);
        float rim=1.-smoothstep(.024,.23,abs(trail-.37));
        powder*=1.-.19*rim;
        vec3 local=mix(rock,powder,coat);
        float relief=(1.-.47*coat)*(.4+.6*(1.-smoothstep(127.,832.,d)));
        vec3 faceNormal=normalize(N+relief*(faults.x*W+faults.y*F));
        float direct=max(0.,dot(faceNormal,uLight))*(1.-.34*gully+.14*exposed);
        vec3 sky=vec3(.232,.341,.497)*(.58+.42*axis.y)*(1.-.33*gully)*(1.-.42*uTwilight);
        vec3 light=sky+uSunColor*(1.24*uSunPower*direct)*(1.-.54*uCloud);
        vec3 night=vec3(.054,.096,.181)*(.24+.76*axis.y);
        vec3 result=local*mix(light,night,uNight)+uFlash*vec3(.39,.51,.67);
        float heightHaze=1.-smoothstep(180.,1020.,p.y);
        float density=site.y< -5500.?.000012:uHazeDensity*mix(.71,.167,smoothstep(65.,838.,cameraPosition.y));
        float haze=1.-exp(-max(0.,d-64.)*density*(.66+.62*heightHaze));
        gl_FragColor=vec4(mix(result,uHorizon*vec3(.764,.862,.96),haze*.79),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
