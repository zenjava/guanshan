import {painted} from './mesh.js';

// Weathered gilding, enamel insets and the carved stone foot all share one
// draw state. The casting lives in object coordinates and stays registered
// as the viewer moves. Only resolve hammer marks larger than a pixel.
export function castFinish(){
  const m=painted({metalness:.783,roughness:.368});
  m.customProgramCacheKey=()=>'atlas-cast-gilding-v2';
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vCastPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vCastPoint=position;');
    shader.fragmentShader=`
      varying vec3 vCastPoint;
      float castGrain(vec3 p){
        vec3 q=floor(p);
        vec3 f=fract(p);
        f=f*f*(3.-2.*f);
        vec4 edge=vec4(0.,1.,157.,158.)+dot(q,vec3(1.,157.,61.));
        vec4 a=fract(edge*.1031);
        vec4 b=fract((edge+61.)*.1031);
        a*=a+33.33;
        b*=b+33.33;
        vec4 z=mix(fract(a*(a+a)),fract(b*(b+b)),f.z);
        vec2 y=mix(z.xz,z.yw,f.x);
        return mix(y.x,y.y,f.y)-.5;
      }\n`+shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      float gild=smoothstep(.035,.27,diffuseColor.r-diffuseColor.b);
      float enamel=1.-smoothstep(.12,.54,diffuseColor.g);
      float footprint=length(fwidth(vCastPoint));
      float castBroad=castGrain(vCastPoint*.714)*(1.-smoothstep(.24,1.62,footprint));
      float tooling=0.;
      if(footprint<.21){
        tooling=castGrain(vCastPoint*4.87)*(1.-smoothstep(.044,.21,footprint));
      }
      float fleck=.049*castBroad+.062*tooling;
      float blooms=castGrain(vCastPoint*.228);
      diffuseColor.rgb*=1.+fleck*gild;
      diffuseColor.rgb*=1.+gild*blooms*vec3(.065,.099,.154);
      metalnessFactor=mix(.117,metalnessFactor,gild);
      roughnessFactor=clamp(mix(.52,roughnessFactor,gild)+fleck+.09*enamel+.047*blooms,.245,.67);
      `).replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      // Broad return from the courtyard, strongest on the lightly worn
      // gilding. Use the animated sky light so deep night stays dark.
      #if NUM_HEMI_LIGHTS > 0
        vec3 terraceLight=getHemisphereLightIrradiance(hemisphereLights[0],normal);
        float tilt=dot(normal,hemisphereLights[0].direction);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*gild*terraceLight*
          (.121+.067*tilt)*vec3(1.,.96,.87);
        // A wide, soft sky lobe picks out the actual curvature even on the
        // shadowed side. It follows the view, fades with the light at night,
        // and disappears in engraved grooves and painted inlays.
        vec3 refl=reflect(-normalize(vViewPosition),normal);
        vec3 domeDir=normalize(hemisphereLights[0].direction+vec3(-.32,.0,.4));
        float edge=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
        float polish=pow(max(0.,dot(refl,domeDir)),5.)*(1.-enamel);
        reflectedLight.indirectSpecular+=diffuseColor.rgb*terraceLight*gild*(.124*polish+.069*edge);
      #endif
      `);
  };
  return m;
}
