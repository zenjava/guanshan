import * as T from 'three';

// The two world-aligned windows use the same origin as the sparse CPU grid.
// Linear filtering at the edge of a repeated texture also joins adjacent blocks.
export function createTrailMaterial({ near, far, sun }) {
  const installed = new Map();
  const uniforms = {
    skiDetail: { value: near.texture },
    skiOverview: { value: far.texture },
    skiFocus: { value: new T.Vector2() },
    skiSun: { value: sun },
  };
  const declarations = `
    uniform sampler2D skiDetail;
    uniform vec2 skiFocus;
    varying vec2 vSkiXZ;
    const float skiExtent = ${near.span.toFixed(5)};
    const float skiFarExtent = ${far.span.toFixed(5)};
    const float skiPixel = 1. / ${near.texture.image.width}.;
    const float skiSpacing = ${near.spacing.toFixed(5)};
    float skiHeight(vec2 uv) {
      vec2 mark = texture2D(skiDetail, uv).rg;
      return (mark.g - mark.r) * .255;
    }
  `;

  function decorate(material) {
    if (installed.has(material)) return material;
    const compile = material.onBeforeCompile, key = material.customProgramCacheKey;
    const program = key.call(material) + '|ski-relief-v1-' + near.span;
    installed.set(material, { compile, key });
    material.customProgramCacheKey = () => program;
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = declarations + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
          vSkiXZ = (modelMatrix * vec4(transformed, 1.)).xz;
          float skiDistance = distance(vSkiXZ, skiFocus);
          if (skiDistance < skiExtent * .405) {
            transformed.y += skiHeight(vSkiXZ / skiExtent) *
              (1. - smoothstep(.265, .405, skiDistance / skiExtent));
          }`,
      );
      shader.fragmentShader = declarations + `
        uniform sampler2D skiOverview;
        uniform vec3 skiSun;
        float iceGrain(vec2 p) {
          vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }
      ` + shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
          float skiDistance = distance(vSkiXZ, skiFocus);
          float skiRange = length(vViewPosition);
          vec2 skiUV = vSkiXZ / skiExtent;
          float skiLocal = 1. - smoothstep(.31, .407, skiDistance / skiExtent);
          float skiHaze = 1. - smoothstep(.36, .48, skiDistance / skiFarExtent);
          vec4 skiMark = vec4(0.);
          vec2 skiTilt = vec2(0.);
          if (skiLocal > 0.) {
            skiMark = texture2D(skiDetail, skiUV);
            if (skiMark.a > .001) {
              vec2 stepX = vec2(skiPixel, 0.);
              vec2 stepZ = stepX.yx;
              skiTilt = vec2(skiHeight(skiUV + stepX) - skiHeight(skiUV - stepX),
                             skiHeight(skiUV + stepZ) - skiHeight(skiUV - stepZ))
                        * (.5 / skiSpacing) * skiLocal;
            }
          }
          if (skiLocal < 1. && skiHaze > 0.) {
            vec4 wide = texture2D(skiOverview, vSkiXZ / skiFarExtent);
            skiMark = mix(wide * skiHaze, skiMark, skiLocal);
          }
          float skiCut = min(1., skiMark.r * 11. + .66 * skiMark.b);
          float skiRim = min(1., skiMark.g * 32.);
          float skiPolish = max(skiCut * .6, skiMark.b);
          // Blue multiple scattering in the trench, a broken white lip on the high side.
          diffuseColor.rgb *= 1. - vec3(.43,.315,.19) * skiCut + vec3(.14,.13,.105) * skiRim;
          float skiNear = 1. - smoothstep(4., 16., skiRange);
          float skiGrain = iceGrain(floor(vSkiXZ * 49.));
          diffuseColor.rgb *= 1. + skiNear * (skiGrain - .5) * (.057 + .13 * skiRim);`,
      ).replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor - .34 * skiPolish + .12 * skiRim, .25, 1.);`,
      ).replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
          vec3 skiGradient = mat3(viewMatrix) * vec3(skiTilt.x, 0., skiTilt.y);
          normal = normalize(normal - skiGradient * .87);`,
      ).replace(
        '#include <opaque_fragment>',
        `// Ice facets flash only where a direct beam reaches the surface.
          vec3 skiView = normalize(vViewPosition);
          vec3 skiHalf = normalize(skiView + mat3(viewMatrix) * skiSun);
          float skiAngle = max(0., dot(normal, skiHalf));
          float skiGlint = smoothstep(.985, 1., skiGrain) * pow(skiAngle, 8.);
          outgoingLight += reflectedLight.directDiffuse * skiNear * skiGlint * (1.45 - skiPolish);
          #include <opaque_fragment>`,
      );
    };
    material.needsUpdate = true;
    return material;
  }
  function dispose() {
    for (const [material, old] of installed) {
      material.onBeforeCompile = old.compile;
      material.customProgramCacheKey = old.key;
      material.needsUpdate = true;
    }
    installed.clear();
  }
  return { decorate, dispose, focus: uniforms.skiFocus.value };
}
