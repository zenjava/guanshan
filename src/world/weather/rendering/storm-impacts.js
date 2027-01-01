import * as T from 'three';

// One point batch for the channel core, the mist lit around it and the
// ballistic drops kicked up by each return stroke. All positions are in metres.
export function createStormImpacts(root, count = 16, gold = false) {
  const drops = 68, stride = drops + 2;
  const g = new T.BufferGeometry();
  const emitter = new T.BufferAttribute(new Float32Array(count * stride * 3), 3).setUsage(T.DynamicDrawUsage);
  const phase = new T.BufferAttribute(new Float32Array(count * stride * 2), 2).setUsage(T.DynamicDrawUsage);
  const velocity = new T.BufferAttribute(new Float32Array(count * stride * 3), 3);
  for (let i = 0; i < count * stride; i++) {
    const a = Math.random() * 2 * Math.PI, v = 1.2 + 6.7 * Math.random();
    velocity.setXYZ(i, Math.cos(a) * v, 1.7 + 4.2 * Math.random(), Math.sin(a) * v);
  }
  g.setAttribute('position', emitter);
  g.setAttribute('phase', phase);
  g.setAttribute('velocity', velocity);
  const material = new T.ShaderMaterial({
    uniforms: {tint: {value:gold ? new T.Color(1,.48,.09) : new T.Color(.26,.53,1)}},
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec2 phase;
      attribute vec3 velocity;
      varying float power, mote;
      void main(){
        vec3 p=position;
        float t=phase.x;
        mote=step(0.,t);
        if(t>=0.) p+=velocity*t-vec3(0.,4.905*t*t,0.);
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        float size=t<0.?-t:1.35+velocity.y*.36;
        gl_PointSize=clamp(size*13./max(1.,-view.z),1.2,180.);
        power=phase.y*(1.-smoothstep(.105,.58,t))*step(position.y-.025,p.y);
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying float power, mote;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float d=dot(p,p);
        vec3 c=mix(tint,vec3(.92,.98,1.),exp(-160.*d)+.38*mote);
        gl_FragColor=vec4(c, power*max(0.,exp(-19.*d)-.009));
      }`,
  });
  const mesh = new T.Points(g, material);
  mesh.name = '雷击 · 地面水雾与电火花';
  mesh.frustumCulled = mesh.visible = false;
  mesh.renderOrder = 8;
  root.add(mesh);
  let n = 0;
  function point(p, age, power) {
    if (n === emitter.count) return;
    emitter.setXYZ(n, p.x, p.y, p.z);
    phase.setXY(n++, age, power);
  }
  return {
    begin() { n = 0; },
    glow(p, size, power) { point(p, -size, power); },
    impact(p, age, power) {
      const energy = power * Math.exp(-age * 7);
      point(p, -86, .92 * energy);
      point(p, -23, 1.31 * energy);
      for (let j = 0; j < drops; j++) point(p, age, power * (.45 + j / drops));
    },
    finish() {
      mesh.visible = !!n;
      g.setDrawRange(0,n);
      for (const attribute of [emitter, phase]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, n * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    },
    dispose() {
      mesh.removeFromParent();
      g.dispose();
      material.dispose();
    },
  };
}
