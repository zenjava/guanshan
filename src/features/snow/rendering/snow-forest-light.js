import { foliage, plantSurfaceGLSL } from '../../../world/flora/domain/plant-response.js';
import { filterLeafGloss, leafCoverage, leafGrainGLSL, leafRelief } from '../../../world/flora/rendering/plant-optics.js';

// Back, central and front slices come from the same tree template.
// Blend their angular samples in premultiplied space, before
// testing coverage. Collapse to the full crown before changing patch tier.
export function distantCrown(shader, ridge) {
  shader.fragmentShader = 'varying vec3 pineNext; varying vec2 pineLayers;\n' +
    shader.fragmentShader.replace('#include <map_fragment>', `
      vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
      vec2 dxB=dFdx(pineNext.xy),dyB=dFdy(pineNext.xy);
      vec2 a=vMapUv,b=pineNext.xy;
      float layerWeight=1.;
      ${ridge?'':`
        bool center=abs(pineLayers.y)<.5;
        if(!center)layerWeight=1.-pineLayers.x;
        if(center&&pineLayers.x>=1.){a.y+=.5;b.y+=.5;}
      `}
      vec4 pine=mix(textureGrad(map,a,dx,dy),textureGrad(map,b,dxB,dyB),pineNext.z);
      ${ridge?'':`
        if(center&&pineLayers.x>0.&&pineLayers.x<1.){
          vec2 row=vec2(0.,.5);
          vec4 flatCrown=mix(textureGrad(map,a+row,dx,dy),
            textureGrad(map,b+row,dxB,dyB),pineNext.z);
          pine=mix(pine,flatCrown,pineLayers.x);
        }
      `}
      pine.rgb/=max(.25,pine.a);
      float rim=smoothstep(.038,.24,dot(pine.rgb,vec3(.26,.56,.18)));
      pine.rgb=mix(pine.rgb,vec3(.33,.45,.57),pineLoad*(.059+.34*rim));
      diffuseColor*=pine;
    `).replace('#include <alphatest_fragment>', `
      #if defined(USE_ALPHATEST) && defined(ALPHA_TO_COVERAGE)
        // BasicMaterial lacks vViewPosition. One tree spans one atlas cell.
        float footprint=4.*max(length(dx),length(dy));
        float distant=smoothstep(.016,.19,footprint);
        float cut=alphaTest*(1.-.31*distant);
        float band=clamp(fwidth(pine.a)*.56,.025+.04*distant,.24);
        diffuseColor.a=smoothstep(cut-band,cut+band,pine.a)*layerWeight;
        if(diffuseColor.a<.012)discard;
      #else
        diffuseColor.a*=layerWeight;
        #include <alphatest_fragment>
      #endif
    `).replace('#include <opaque_fragment>', `
      #ifdef USE_FOG
        float aerial=.24*smoothstep(68.,465.,vFogDepth);
        outgoingLight=mix(outgoingLight,.76*fogColor,aerial);
      #endif
      #include <opaque_fragment>
    `);
}

// Physical sprigs and cones share one buffer. Their UV separates the keel
// of a waxed needle from the woody structures and follows its deformation.
function fiberSkin(shader) {
  const { wetRoughness,retain }=foliage.needle;
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
    #include <roughnessmap_fragment>
    float needle=1.-step(1.5,abs(pineSite.x));
    float scaleSkin=step(1.5,pineSite.x)*(1.-step(2.72,pineSite.x));
    float ice=smoothstep(.14,.37,diffuseColor.b);
    float across=abs(pineSite.x)/max(.13,1.-.65*pineSite.y);
    float resolved=1.-smoothstep(.4,1.2,fwidth(across));
    float keel=needle*resolved*(1.-smoothstep(.08,.82,across));
    float film=plantFilm(pineLoad*(1.-ice),${retain});
    float gloss=plantRoughness(.553,film,${wetRoughness});
    roughnessFactor=mix(.875,mix(gloss,.81,ice),needle);
    diffuseColor.rgb*=1.+keel*.14;
    float rib=(pineSite.x-2.28)*91.-.55*pineSite.y;
    float paper=sin(rib)*(1.-smoothstep(.6,3.,fwidth(rib)))*scaleSkin;
    float lip=smoothstep(.74,1.19,pineSite.y)*scaleSkin;
    diffuseColor.rgb*=1.+.115*paper+.098*lip;
    roughnessFactor-=.102*lip+.063*paper;
  `);
  leafRelief(shader,'keel*.00017+.000094*paper+.00018*lip');
  filterLeafGloss(shader);
}

function branchSnow(shader) {
  // The texture lives in unbent branch metres, not screen space or the
  // wind field. Fade submillimetre grains as their projected size shrinks.
  shader.fragmentShader=leafGrainGLSL+shader.fragmentShader.replace('#include <normal_fragment_maps>', `
    vec2 crystal=pineSite.xz+pineSite.y*vec2(.42,-.85);
    float pixel=length(fwidth(crystal));
    float grains=leafGrain(crystal*455.,pixel*455.);
    float crust=leafGrain(crystal*63.,pixel*63.);
    float top=clamp(inverseTransformDirection(normal,viewMatrix).y,0.,1.);
    roughnessFactor=clamp(.87-.13*top+.17*crust-.12*grains,.56,.96);
    diffuseColor.rgb*=vec3(1.)+(crust*.15+grains*.16)+pineLoad*top*.082;
    diffuseColor.rgb*=mix(vec3(.81,.89,1.),vec3(1.05,1.04,1.),top);
    #include <normal_fragment_maps>
  `);
  leafRelief(shader,'crust*.0016+grains*.0004');
  filterLeafGloss(shader);
}

function bark(shader) {
  // Preserve the scan's large flakes. Let only the high, light parts of
  // the scales pick up frost on exposed, upward-facing branch surfaces.
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>', `
    #include <normal_fragment_maps>
    float top=smoothstep(.24,.94,inverseTransformDirection(normal,viewMatrix).y);
    float ridge=smoothstep(.021,.16,diffuseColor.g);
    float frost=clamp((.035+.43*pineLoad)*top*(.33+.67*ridge),0.,1.);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.65,.71),frost);
    float wet=plantFilm(.56*pineLoad,${foliage.bark.retain});
    roughnessFactor=plantRoughness(.95-.14*ridge,wet,${foliage.bark.wetRoughness});
  `);
}

function needleSpray(shader,scanned) {
  leafCoverage(shader,true);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    float topLight=inverseTransformDirection(normal,viewMatrix).y;
    vec2 phase=vec2(dot(vMapUv,vec2(142.,62.)),dot(vMapUv,vec2(-297.,711.)));
    vec2 weight=1.-smoothstep(vec2(.8),vec2(3.1),fwidth(phase));
    float scatter=dot(vec2(.17,.12)*weight,sin(phase));
    float cover=smoothstep(.65,1.29,topLight*.69+scatter+pineLoad*.47+.18);
    diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.14,1.17,1.15),vec3(.55,.682,.821),cover*.8);
    ${scanned?`
      float wax=plantFilm(pineLoad*(1.-cover),${foliage.needle.retain});
      roughnessFactor=mix(plantRoughness(.631,wax,${foliage.needle.wetRoughness}),.84,cover);
    `:''}
  `);
  if(scanned)filterLeafGloss(shader);
}

export function spruceFinish(shader,part) {
  const close=part==='close'||part==='close-bud', snow=part==='snow'||part==='tip';
  const scanned=part==='pine'||part==='close-pine';
  const leaf=close || scanned || part==='spray';
  shader.fragmentShader=plantSurfaceGLSL+'\nuniform vec3 pineSun;\n'+
    (close||snow?'varying vec3 pineSite;\n':'')+shader.fragmentShader;
  if(close)fiberSkin(shader);
  else if(snow)branchSnow(shader);
  else if(leaf)needleSpray(shader,scanned);
  else bark(shader);
  if(leaf)shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    vec3 sun=mat3(viewMatrix)*pineSun;
    float back=plantTranslucence(normal,sun,1.-.78*pineLoad,${foliage.needle.scatter});
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(.82,1.,.71)*back*${close?'needle':'(1.-cover)'};
  `);
}
