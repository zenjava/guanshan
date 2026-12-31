import {DoubleSide, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking} from 'three';
import {protectRideView} from '../../../features/rides/rendering/rides-view.js';
import {air, gustGLSL, wetnessGLSL} from '../../weather/application/weather.js';
import {plantSurfaceGLSL, plantWindGLSL} from '../domain/plant-response.js';
import {filterLeafGloss, leafRelief} from './plant-optics.js';

const fields=`
varying vec2 vRegionalUv;
varying vec3 vRegionalSite;
varying float vRegionalOrgan;
`;

function bend(shader){
  Object.assign(shader.uniforms,air);
  shader.vertexShader=gustGLSL+plantWindGLSL+fields+`
    attribute float plantOrgan;
    uniform float uWet;
  `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vRegionalUv=uv;
    vRegionalOrgan=plantOrgan;
    vec3 root=instanceMatrix[3].xyz;
    mat3 basis=mat3(instanceMatrix);
    vec3 site=root+basis*position;
    vRegionalSite=site;
    // Continuous sway holds every stem joint and every petiole to its parent.
    float flexibility=abs(plantOrgan-5.)<.2?0.:(1.-exp(-max(0.,position.y)*.72));
    float localFlex=(abs(plantOrgan-1.)<.2||abs(plantOrgan-4.)<.2||abs(plantOrgan-6.5)<.9)
      ? .010*smoothstep(.1,1.,uv.y)*flexibility : 0.;
    vec3 sway=plantBend(flutter(site,.063*flexibility,localFlex),1.,uWet,0.);
    float instanceScaleSquared=dot(basis[0],basis[0]);
    transformed+=transpose(basis)*sway/instanceScaleSquared;
  `);
}

const grain=`
float regionalHash(vec2 p){
  return fract(sin(dot(p,vec2(41.53,39.93)))*43758.547);
}
float regionalNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(regionalHash(i),regionalHash(i+vec2(1.,0.)),f.x),
             mix(regionalHash(i+vec2(0.,1.)),regionalHash(i+1.),f.x),f.y);
}
float regionalRib(float phase,float width){
  float pixel=max(.001,fwidth(phase));
  return (1.-smoothstep(width*.4,width+pixel*.72,abs(fract(phase+.5)-.5)))
    *min(1.,width*1.8/pixel);
}
`;

export function fujianMaterials(){
  const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.71});
  const depth=new MeshDepthMaterial({side:DoubleSide,depthPacking:RGBADepthPacking});
  material.name='福建草木';
  material.onBeforeCompile=shader=>{
    bend(shader);
    protectRideView(shader);
    shader.fragmentShader=fields+grain+wetnessGLSL+plantSurfaceGLSL+`
      uniform float uWet,uSunPower;
      uniform vec3 uLight;
    `+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 tex=vRegionalUv;
        float type=vRegionalOrgan;
        bool leaf=abs(type-1.)<.2||abs(type-4.)<.2||abs(type-6.5)<.9;
        bool petal=abs(type-2.)<.2;
        bool wood=type<.5||abs(type-5.)<.2;
        float film=plantFilm(surfaceWater(vRegionalSite,uWet),leaf?.94:.82);
        float fine=regionalNoise(tex*(wood?vec2(55.,5.8):vec2(39.,57.)));
        float coarse=regionalNoise(tex*(wood?vec2(17.,2.1):vec2(5.,9.)));
        float vein=0.;
        if(leaf){
          float side=abs(tex.x-.5);
          float rib=regionalRib((tex.y-.50*side-.41*side*side)*7.7,.032);
          vein=regionalRib(tex.x-.5,.012)+.64*rib*(1.-smoothstep(.34,.49,side));
          if(abs(type-4.)<.2){
            float ray=atan((tex.x-.5)*1.6,max(.015,tex.y-.11));
            vein=.88*regionalRib(ray*1.53,.028);
          }
          if(abs(type-6.)<.2){
            float arch=.31*sin(tex.y*3.14159);
            vein=.69*vein+regionalRib(side-arch,.014);
          }
          if(abs(type-7.)<.2){
            vein=regionalRib(tex.x-.5,.020)+.28*regionalRib(tex.x*8.,.046);
          }
          diffuseColor.rgb*=.81+.26*coarse+.17*fine;
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.46,1.36,.80)+vec3(.018,.024,.003),min(vein,.84)*.59);
          if(!gl_FrontFacing)diffuseColor.rgb*=vec3(1.19,1.13,1.29);
        }else if(wood){
          float fissure=regionalRib(tex.x*19.+.11*sin(tex.y*2.7)+.16*coarse,.069);
          diffuseColor.rgb*=.74+.39*coarse+.20*fine-.23*fissure;
        }else if(petal){
          float folds=regionalRib(tex.x*8.+tex.y*.20,.095);
          diffuseColor.rgb*=.86+.22*coarse+.06*fine+.072*folds;
        }else{
          diffuseColor.rgb*=.81+.29*fine+.11*coarse;
          if(type>7.5){
            vec2 rind=tex*vec2(26.,17.);
            rind.x+=.5*mod(floor(rind.y),2.);
            vec2 cell=fract(rind)-.5;
            float plate=1.-smoothstep(.20,.66,length(cell));
            float visible=1.-smoothstep(.23,.92,max(length(dFdx(rind)),length(dFdy(rind))));
            diffuseColor.rgb*=1.+visible*(.25*plate-.18);
          }
        }
        diffuseColor.rgb*=1.-.14*film;
      `)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=plantRoughness(wood?.86:leaf?.62:.67,film,wood?.51:.32);
      `)
      .replace('#include <aomap_fragment>',`#include <aomap_fragment>
        vec3 sun=(viewMatrix*vec4(uLight,0.)).xyz;
        float clouds=cloudTransmission(vRegionalSite);
        reflectedLight.directDiffuse+=diffuseColor.rgb*plantTranslucence(normal,sun,uSunPower,leaf?.28:petal?.19:0.);
        reflectedLight.directDiffuse*=clouds;
        reflectedLight.directSpecular*=clouds;
      `);
    leafRelief(shader,'wood ? .006*coarse+.003*fine : leaf ? .00041*vein+.00008*fine : .00016*fine');
    filterLeafGloss(shader);
  };
  material.customProgramCacheKey=()=> 'fujian-plant';
  depth.onBeforeCompile=bend;
  depth.customProgramCacheKey=()=> 'fujian-plant-depth';
  return {material,depth};
}
