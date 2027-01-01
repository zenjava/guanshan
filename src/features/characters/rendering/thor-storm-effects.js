import * as T from 'three';
import { characterMaterial, characterParts } from './character-models.js';
import { createStormChannels } from './storm-channels.js';
import { thunderstorm } from '../domain/characters.js';

const {atan2} = Math;
const radius = thunderstorm.lightRadius;

function thorFigure(material, name) {
  const root = new T.Group(), joints = {};
  root.name = name;
  function joint(name, parent, x, y, z = 0) {
    const node = new T.Object3D();
    parent.add(node);
    node.position.set(x, y, z);
    joints[name] = node;
    return node;
  }
  const hips = joint('hips', root, 0, .927);
  const torso = joint('torso', hips, 0, .078);
  const chest = joint('chest', torso, 0, .211);
  const neck = joint('neck', chest, 0, .222);
  joint('head', neck, 0, .089);
  for (const side of [-1, 1]) {
    const leg = joint('leg' + side, hips, side * .092, 0);
    const shin = joint('shin' + side, leg, 0, -.426);
    joint('foot' + side, shin, 0, -.418);
    const arm = joint('arm' + side, chest, side * .188, .166);
    const elbow = joint('elbow' + side, arm, side * .047, -.284);
    joint('hand' + side, elbow, side * .011, -.248);
    leg.rotation.set(-.10 - (side > 0 ? .30 : 0), 0, side * .09);
    shin.rotation.x = side > 0 ? .65 : .20;
    arm.rotation.set(side > 0 ? -2.55 : -.28, 0, side * .32);
    elbow.rotation.x = side > 0 ? -.2 : -.35;
  }
  const hammer = joint('hammer', joints.hand1, 0, -.06, .026);
  hammer.rotation.x = 1.35;
  joints.head.rotation.x = -.10;
  for (const [name, geometry] of Object.entries(characterParts('thor', true))) {
    joints[name].add(new T.Mesh(geometry, material));
  }
  return {root, hammer};
}

export function createThorStormEffects() {
  const root = new T.Group();
  root.name = '雷暴天气 · 雷神升空';
  const bodyMaterial = characterMaterial.clone();
  bodyMaterial.emissive.setHex(0x177cff);
  const {root:body, hammer} = thorFigure(bodyMaterial, '雷神 · 腾空施法');
  const spectral = new T.ShaderMaterial({
    transparent:true, depthTest:false, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{strength:{value:0}, time:{value:0}},
    vertexShader:`
      varying vec3 normalView,eye;
      varying float height;
      void main() {
        vec4 p=modelViewMatrix*vec4(position,1.);
        normalView=normalize(normalMatrix*normal);
        eye=-p.xyz;
        height=(modelMatrix*vec4(position,1.)).y;
        gl_Position=projectionMatrix*p;
      }
    `,
    fragmentShader:`
      varying vec3 normalView,eye;
      varying float height;
      uniform float strength,time;
      void main() {
        float rim=pow(1.-abs(dot(normalize(normalView),normalize(eye))),1.6);
        float band=.43+.57*pow(.5+.5*sin(height*12.-time*3.5),4.);
        float alpha=(.065+.47*rim)*band*strength;
        gl_FragColor=vec4(mix(vec3(.025,.29,.95),vec3(.24,.78,1.),rim),alpha);
      }
    `,
  });
  const {root:spirit, hammer:giantHammer} = thorFigure(spectral, '雷神 · 透明巨像');
  const auraMaterial = new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending, side:T.DoubleSide,
    uniforms:{strength:{value:0}, time:{value:0}},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 p;
      uniform float strength,time;
      void main(){
        float d=length(p);
        float fill=pow(max(0.,1.-d),2.3);
        float edge=(1.-smoothstep(.012,.047,abs(d-.945)))*(.57+.43*cos(16.*atan(p.y,p.x)+time*3.));
        float pulse=1.-smoothstep(.012,.11,abs(d-fract(time*.63)));
        gl_FragColor=vec4(.046,.42,1.,strength*(fill*.18+edge*.36+pulse*.13)*(1.-smoothstep(.95,1.,d)));
      }
    `,
  });
  const halo = new T.Mesh(new T.PlaneGeometry(2 * radius, 2 * radius), auraMaterial);
  halo.name = '雷神 · 十米蓝光';
  halo.rotation.x = -Math.PI / 2;
  // The deferred light uses the scene depth pass. Changing the number of
  // Three.js lights mid-cast would recompile every lit material on the map.
  const light = {position:new T.Vector3(), intensity:0};
  root.add(body, spirit, halo);
  let carried;
  const lightning = createStormChannels(root);
  const away = new T.Vector3(), source = new T.Vector3();

  return {
    light,
    mount(scene) {
      if (root.parent !== scene) scene.add(root);
    },
    prune:lightning.prune,
    bolt:lightning.bolt,
    cloud:lightning.cloud,
    draw({age,caster,yaw,aura,apparition,physical,camera,pulse,soft,fade,hammerTip,actor,domainRadius}) {
      body.visible = !physical && age < 3.55;
      body.position.copy(caster);
      body.rotation.y = yaw;
      bodyMaterial.emissiveIntensity = .16 + .85 * aura;
      halo.visible = aura > 0;
      halo.position.copy(caster).y += .38;
      auraMaterial.uniforms.strength.value = aura;
      auraMaterial.uniforms.time.value = age;
      light.position.copy(caster).y += 1.19;
      light.radius = domainRadius;
      light.time = age;
      light.coverage = fade * (soft ? .54 : 1) * T.MathUtils.smoothstep(age,.04,.35);
      light.intensity = (soft ? .42 : 1) * (.31 * aura + 1.8 * pulse);
      spirit.visible = apparition > 0;
      if (spirit.visible) {
        // Frame the apparition behind the caster in the viewer's sightline.
        // Its translucent silhouette remains readable even against a wall.
        away.subVectors(caster,camera.position).setY(0);
        if (away.lengthSq() < .01) camera.getWorldDirection(away).setY(0);
        away.normalize();
        const x = away.x, z = away.z;
        spirit.position.copy(caster).addScaledVector(away,12.7);
        spirit.position.x += z * 2.15;
        spirit.position.z -= x * 2.15;
        spirit.position.y -= 2.4 + 2.0 * (1 - apparition);
        spirit.rotation.y = atan2(-x,-z) + .32;
        spirit.scale.setScalar(6.25);
        spectral.uniforms.strength.value = apparition;
        spectral.uniforms.time.value = age;
      }
      if (physical && actor && carried === undefined) carried = actor.getObjectByName('雷神 · 背锤') ?? null;
      const weapon = carried?.visible ? carried.localToWorld(source.set(0,.32,0)) : hammerTip?.(source);
      const emitter = body.visible ? hammer.localToWorld(source.set(0,.32,0)) : weapon ||
        (spirit.visible ? giantHammer.localToWorld(source.set(0,.32,0)) : null);
      lightning.draw(age, emitter, pulse, soft, fade);
    },
    clear() {
      carried = undefined;
      root.removeFromParent();
      lightning.clear();
    },
  };
}
