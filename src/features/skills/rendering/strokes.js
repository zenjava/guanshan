import * as T from 'three';

// Two streams per active stage. Solids read against the sun, emission is
// additive. Profiles, including soft light and dust, share one shader. No
// scene copy, postprocessing or additional transparent passes are needed.
export const profile = Object.freeze({
  solid: 0, ribbon: 1, fringe: 2, bloom: 3, glint: 4, smoke: 5,
});
const vertexShader = `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 rgba;
attribute vec3 shape;
varying vec4 ink;
varying vec3 profile;
void main(){
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  ink = vec4(rgba.rgb, rgba.a * smoothstep(.14,.87,-viewPosition.z));
  profile = shape;
  gl_Position = projectionMatrix * viewPosition;
  #include <logdepthbuf_vertex>
}
`;

const fragmentShader = `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec4 ink;
varying vec3 profile;
void main(){
  #include <logdepthbuf_fragment>
  vec2 p = abs(profile.xy);
  float k = profile.z;
  float mask = 1.0;
  if(k > 0.5){
    if(k < 1.5) mask = 1.0 - smoothstep(.51, 1., p.x);
    else if(k < 2.5) mask = max(0., exp2(-6.6*p.x*p.x) - .0103);
    else {
      float d = dot(p,p);
      float falloff = 1.0 - smoothstep(.28, 1., d);
      if(k < 3.5) mask = falloff * (.72*exp2(-8.*d) + .28*exp2(-2.3*d));
      else if(k < 4.5) mask = falloff * exp2(-9.*p.y - 4.*p.x);
      else {
        float wisps = sin(p.y*14. + 4.*sin(6.*p.x)) * cos(18.*p.x + 5.*p.y);
        mask = falloff * (.77 + .23*wisps) * exp2(-2.2*d);
      }
    }
  }
  gl_FragColor = vec4(ink.rgb, clamp(ink.a*mask, 0., 1.));
  #include <colorspace_fragment>
}
`;

// A spell normally fits in one page. Overlapping casts can use two extra
// pages, without retaining an unbounded buffer after a long CS session.
const PAGE = 18432;
function geometry(capacity) {
  const geo = new T.BufferGeometry();
  const indices = new Uint16Array(capacity * 1.5);
  for (let i = 0, n = 0; i < capacity; i += 4) {
    indices[n++] = i; indices[n++] = i + 1; indices[n++] = i + 2;
    indices[n++] = i + 2; indices[n++] = i + 3; indices[n++] = i;
  }
  geo.setIndex(new T.BufferAttribute(indices, 1));
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(capacity * 3),3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('rgba', new T.BufferAttribute(new Float32Array(capacity * 4),4).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('shape', new T.BufferAttribute(new Int8Array(capacity * 3),3).setUsage(T.DynamicDrawUsage));
  return geo;
}

export function surface(scene, emissive) {
  const mat = new T.ShaderMaterial({
    vertexShader, fragmentShader, transparent: true, side: T.DoubleSide, depthWrite: false,
    blending: emissive ? T.AdditiveBlending : T.NormalBlending, toneMapped: false, fog: false,
  });
  mat.forceSinglePass = true;
  const mesh = new T.Mesh(geometry(PAGE), mat);
  mesh.name = emissive ? '法术 · 灵光' : '法术 · 招式';
  mesh.renderOrder = emissive ? 12 : 11;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.raycast = () => {};
  scene.add(mesh);
  let { position, rgba, shape } = mesh.geometry.attributes;
  let used = 0, dropped = 0, previous = 0, overflow = 0;
  function grow() {
    if (position.count >= PAGE * 3) {
      dropped++;
      return false;
    }
    const next = geometry(position.count + PAGE);
    next.attributes.position.array.set(position.array);
    next.attributes.rgba.array.set(rgba.array);
    next.attributes.shape.array.set(shape.array);
    mesh.geometry.dispose();
    mesh.geometry = next;
    ({ position, rgba, shape } = next.attributes);
    return true;
  }
  function put(p, c, a, x, y, kernel) {
    position.setXYZ(used, p.x, p.y, p.z);
    shape.setXYZ(used, x, y, kernel);
    rgba.setXYZW(used++, c.r, c.g, c.b, a);
  }
  function quad(a,b,c,d,color,start,end = start,kernel = profile.solid) {
    if ((start <= .0001 && end <= .0001) || (used >= position.count && !grow())) return;
    put(a,color,start,-1,-1,kernel);
    put(b,color,start, 1,-1,kernel);
    put(c,color,end,   1, 1,kernel);
    put(d,color,end,  -1, 1,kernel);
  }
  function gouraud(a,b,c,d,ca,cb,cc,cd,alpha) {
    if (alpha <= .0001 || (used >= position.count && !grow())) return;
    put(a,ca,alpha,-1,-1,0);
    put(b,cb,alpha, 1,-1,0);
    put(c,cc,alpha, 1, 1,0);
    put(d,cd,alpha,-1, 1,0);
  }
  function upload(attr) {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, used * attr.itemSize);
    attr.needsUpdate = true;
  }
  function flush() {
    mesh.visible = used > 0;
    mesh.geometry.setDrawRange(0, used * 1.5);
    if (used) {
      upload(position);
      upload(rgba);
      upload(shape);
    }
    previous = used;
    overflow = dropped;
    used = dropped = 0;
  }
  return {
    quad, gouraud, flush,
    get vertices() { return previous; },
    get droppedQuads() { return overflow; },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mat.dispose();
    },
  };
}
