import * as T from 'three';
import { marineForms } from '../domain/marine-forms.js';
import { marineGeometry } from './marine-geometry.js';

let grain;
function skinNoise() {
  if (grain) return grain;
  const pixels = new Uint8Array(256 * 256);
  let seed = 157;
  for (let i=0; i<pixels.length; i++) {
    seed = (seed * 16807) % 2147483647;
    pixels[i] = seed & 255;
  }
  grain = new T.DataTexture(pixels, 256, 256, T.RedFormat);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.magFilter = T.LinearFilter;
  grain.minFilter = T.LinearMipmapLinearFilter;
  grain.generateMipmaps = grain.needsUpdate = true;
  return grain;
}

function skinMaterial(id, form, time) {
  const squid = id === 'giantSquid', whale = id === 'blueWhale';
  const material = new T.MeshStandardMaterial({
    side:T.DoubleSide, vertexColors:true, roughness:squid ? .385 : .51,
  });
  material.customProgramCacheKey = () => 'marine-' + id;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {marineTime:time, bodySize:{value:form.length}, grain:{value:skinNoise()}});
    shader.vertexShader = `varying vec3 restPoint; uniform float marineTime,bodySize;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed=position;
      restPoint=position/bodySize;
      float u=clamp(restPoint.x+.5,0.,1.);
      float phase=marineTime*6.28318-6.2*u;
      ${squid ? `
        float lead=smoothstep(-.21,.08,restPoint.x);
        transformed.y+=bodySize*.014*lead*sin(phase+12.*restPoint.z);
        transformed.z+=bodySize*.014*lead*cos(phase+10.*restPoint.y);
        transformed.yz*=1.+.045*cos(marineTime*6.28318)*(1.-lead);
      ` : `
        transformed.${whale?'y':'z'}+=bodySize*.085*pow(u,2.65)*sin(phase);
        transformed.x-=bodySize*.019*pow(u,4.)*pow(abs(cos(phase)),2.);
      `}
    `);
    shader.fragmentShader = `varying vec3 restPoint; uniform sampler2D grain;
      float skinValue(vec3 p){
        vec3 i=floor(p), t=fract(p);
        t=t*t*(3.-2.*t);
        vec2 stepZ=vec2(17.,53.);
        vec2 st=i.xy+t.xy+stepZ*i.z+.5;
        return mix(texture2D(grain,st/256.).r,texture2D(grain,(st+stepZ)/256.).r,t.z);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 P=restPoint;
      float pigment=skinValue(P*31.)*.45+skinValue(P*73.)*.29+skinValue(P*165.)*.17+skinValue(P*357.)*.09;
      float stipple=skinValue(P*337.+8.);
      float pores=skinValue(P*773.);
      float bodyMask=smoothstep(.007,.046,dot(diffuseColor.rgb,vec3(.6,.32,.08)));
      vec3 albedo=diffuseColor.rgb;
      ${whale ? `
        float mark=abs(skinValue(P*54.+.75*skinValue(P*137.))-.51);
        albedo*=.75+.35*pigment+.14*(pores-.4);
        albedo+=smoothstep(.55,.74,pigment)*vec3(.135,.147,.156);
        albedo+=.128*(1.-smoothstep(.004,.052,mark))*smoothstep(.6,.79,pigment);
      ` : squid ? `
        float tip=smoothstep(.565,.69,skinValue(P*95.)*.48+stipple*.25+pigment*.27);
        albedo*=.36+1.06*pigment+.34*(pores-.34)+.34*(skinValue(P*8.)-.5);
        albedo=mix(albedo,vec3(.26,.033,.019),smoothstep(.52,.78,pores+.13-stipple*.34)*.81);
        albedo=mix(albedo,vec3(.75,.49,.39),tip*.41)*vec3(1.14,.91,.82);
      ` : 'albedo*=.74+.27*stipple+.26*pigment;'}
      diffuseColor.rgb=mix(diffuseColor.rgb,albedo,bodyMask);
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      float bump=(pores*.66+stipple*.3+pigment*.4)*bodyMask;
      normal=normalize(normal-.154*vec3(dFdx(bump),dFdy(bump),0.));
    `);
  };
  return material;
}

// Soft golden vapour below the belly only while travelling out of water.
function mist(form) {
  const g = new T.PlaneGeometry(form.length, form.lift*.47);
  const m = new T.ShaderMaterial({
    transparent:true, depthWrite:false, side:T.DoubleSide, uniforms:{age:{value:0}},
    vertexShader:`varying vec2 v;void main(){
      v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 v;uniform float age;void main(){
      float x=v.x*24.-age*3.;
      float y=abs(v.y-.5+.08*sin(x)+.065*sin(.41*x));
      float a=pow(max(0.,sin(3.14159*v.x)),2.)*(1.-smoothstep(.0,.48,y));
      gl_FragColor=vec4(1.,.84,.49,a*(.46+.16*sin(x*1.72)));
    }`,
  });
  const group = new T.Group();
  for (const tilt of [0,1.05,-1.05]) {
    const layer = new T.Mesh(g,m);
    layer.rotation.x=tilt;
    group.add(layer);
  }
  group.position.y=-form.lift*.79;
  return group;
}

export function marineForm(id) {
  const form=marineForms[id], root=new T.Group(), time={value:0};
  const skin=new T.Mesh(marineGeometry(id,form.length),skinMaterial(id,form,time));
  const cloud=mist(form);
  root.add(skin,cloud);
  root.rotation.y=Math.PI/2;
  const bounds=skin.geometry.boundingBox;
  return {
    root, marine:form,
    portrait:{center:0,height:form.lift,halfHeight:Math.max(-bounds.min.y,bounds.max.y),radius:skin.geometry.boundingSphere.radius},
    pose(t,phase,speed,swimming=false) {
      time.value=phase;
      root.position.y=swimming ? 0 : form.lift+Math.sin(t*1.8)*Math.min(.011*form.length,.113);
      cloud.visible=!swimming;
      cloud.children[0].material.uniforms.age.value=t;
    },
  };
}
