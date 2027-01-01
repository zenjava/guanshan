import * as T from 'three';
import { V, seed } from '../../rendering/human/sculpt.js';
export function precipitation(scene, wide = false) {
  const count = wide ? 3700 : 1450,
    s = wide ? 48 : 2.35,
    rng = seed(321),
    pts = [];
  for (let i = 0; i < count; i++) {
    let x = (rng() - 0.5) * s,
      y = rng() * s,
      z = (rng() - 0.5) * s;
    pts.push(x, y, z, x, y + 1, z);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  const uniforms = { t: { value: 0 }, span: { value: s }, drift: { value: V() }, volume: { value: 0 } };
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `uniform float t,span,volume;uniform vec3 drift; varying float bright;
 void main(){float f=mod(float(gl_VertexID),2.);vec3 p=position;p.y-=f;
 float seed=fract(abs(p.x*12.735+p.z*4.326));
 vec3 velocity=vec3(drift.x,-7.-seed*4.,drift.z);
 p+=velocity*t;
 p=mod(p+vec3(.5*span,0.,.5*span),span)-.5*span+velocity*f*(span>5.?.058:.004);
 bright=volume*(.06+.29*seed)*(1.-f*.81);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: 'varying float bright;void main(){gl_FragColor=vec4(.64,.81,1.,bright);}',
  });
  const o = new T.LineSegments(g, mat);
  o.frustumCulled = false;
  o.renderOrder = 8;
  scene.add(o);
  return (t, center, wind, rain) => {
    o.visible = rain > 0;
    if (!o.visible) return;
    o.position.copy(center);
    uniforms.t.value = t;
    uniforms.drift.value.copy(wind);
    uniforms.volume.value = rain;
    g.setDrawRange(0, 2 * Math.round(count * rain));
  };
}
