import * as T from 'three';
import { seed } from './sculpt.js';
import { humanAssets } from './resources.js';
let atlas;
function pores() {
  if (atlas) return atlas;
  const n = 512,
    rng = seed(17945),
    data = new Uint8Array(n * n * 4);
  // Scale the detail with the UV derivatives so the pores disappear at a distance.
  for (let i = 0; i < n * n; i++) {
    let x = i % n,
      y = (i / n) | 0;
    let shade = (rng() - 0.5) * 0.16 + (rng() - 0.5) * 0.12;
    let height = (rng() - 0.5) * 0.49 - 0.37 * (rng() > 0.918 ? 1 : 0);
    let oil = (rng() - 0.5) * 0.49 + 0.08 * Math.sin(x * 0.09817 + Math.cos(y * 0.07363));
    data.set([Math.max(0, Math.round(145 + height * 180)), 128 + shade * 255, 128 + oil * 218, 255], i * 4);
  }
  atlas = new T.DataTexture(data, n, n);
  atlas.wrapS = atlas.wrapT = T.RepeatWrapping;
  atlas.minFilter = T.LinearMipmapLinearFilter;
  atlas.magFilter = T.LinearFilter;
  atlas.generateMipmaps = true;
  atlas.anisotropy = 4;
  atlas.needsUpdate = true;
  return atlas;
}
function decorate(material, lip) {
  const base = material.onBeforeCompile;
  material.color.setHex(0xfffcfa);
  material.roughness = lip ? 0.55 : 0.67;
  material.onBeforeCompile = shader => {
    base.call(material, shader);
    shader.uniforms.detailFace = { value: pores() };
    shader.vertexShader =
      'varying vec3 localSkin;\n' +
      shader.vertexShader.replace(
        '#include <morphtarget_vertex>',
        '#include <morphtarget_vertex>\nlocalSkin=transformed;'
      );
    shader.fragmentShader =
      'varying vec3 localSkin;uniform sampler2D detailFace;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          [
            '#include <map_fragment>',
            'float side=smoothstep(.029,.069,abs(localSkin.x))*(1.-smoothstep(.018,.065,localSkin.z));',
            'vec2 localPos=vec2(localSkin.z+.38*abs(localSkin.x),localSkin.y);',
            'vec2 capUV=vMapUv*vec2(6.33,5.76)+side*(localPos-vec2(0.,.1))*4.3;',
            'vec3 averaged=textureLod(map,vMapUv,3.94).rgb;',
            'vec3 broad=texture2D(detailFace,localPos*.38).rgb-.5;',
            'vec2 off=vec2((localSkin.z+.02)/.019,(localSkin.y-.103)/.038);',
            'float contact=.24*exp(-dot(off,off));',
            'diffuseColor.rgb=mix(diffuseColor.rgb,averaged*(1.+broad*vec3(.16,.19,.23)),.916*side)*(1.-contact*side);',
            'vec3 pores=texture2D(detailFace,capUV).rgb-vec3(0.56,.5,.5);',
            'vec3 cells=texture2D(detailFace,capUV*.2631).rgb-vec3(0.56,.5,.5);',
            'float capHeight=pores.r*.8+cells.r*.32;',
            'diffuseColor.rgb*=1.+pores.g*.44+cells.g*vec3(.19,.36,.46);',
            'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.128,.088),clamp(-capHeight*.078,0.,.026));',
          ].join('\n')
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor+=pores.b*.078+cells.b*.054;'
        )
        .replace(
          '#include <normal_fragment_maps>',
          [
            '#include <normal_fragment_maps>',
            'vec3 tx1=dFdx(-vViewPosition);vec3 ty1=dFdy(-vViewPosition);',
            'vec3 a1=cross(ty1,normal),b1=cross(normal,tx1);',
            'float det1=dot(tx1,a1);',
            'vec3 shift1=(dFdx(capHeight)*a1+dFdy(capHeight)*b1)*(sign(det1)/max(abs(det1),1e-10));',
            'normal=normalize(normal-.000041*shift1);',
          ].join('\n')
        );
  };
  material.customProgramCacheKey = () => (lip ? 'faceOral' : 'faceSkin');
}
const done = new WeakSet();
export function complexion(face) {
  face.traverse(o => {
    if (!o.geometry?.attributes?.anatomy && o.material?.map === humanAssets.face && !done.has(o.material)) {
      done.add(o.material);
      decorate(o.material, o.name.includes('唇'));
    }
  });
}

export function feather(p, cap) {
  cap.material = new T.MeshStandardMaterial({
    color: cap.userData.col,
    roughness: 0.79,
    transparent: true,
    side: T.FrontSide,
    depthWrite: true,
  });
  cap.userData.col = null;
  p.scalp = cap;
  cap.material.onBeforeCompile = shader => {
    shader.vertexShader =
      'varying vec3 scalpCoordinate; varying vec2 scalpUV;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nscalpCoordinate=position;scalpUV=uv;'
      );
    shader.fragmentShader =
      'varying vec3 scalpCoordinate;varying vec2 scalpUV;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        [
          '#include <color_fragment>',
          'float edge=smoothstep(.028,.076,abs(scalpCoordinate.x))*(1.-smoothstep(.02,.067,scalpCoordinate.z));',
          'float jitter=.02*cos(823.*scalpUV.x)+.017*sin(5811.*scalpUV.x-7.*scalpUV.y)+.025*cos(2459.*scalpUV.x-3.*scalpUV.y);',
          'diffuseColor.a*=smoothstep(.001,.024+.18*edge,scalpUV.y+jitter*(edge+.03));',
          'if(diffuseColor.a<.025)discard;',
        ].join('\n')
      );
  };
  cap.renderOrder = 1;
}
