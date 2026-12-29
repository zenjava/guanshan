import * as T from 'three';

// Packed per star. The vertices describe both a hot point and a tapered ribbon
// of its recent positions. They share a single draw into the linear HDR target.
export const STAR = 0, GLITTER = 1, ROCKET = 2, FLASH = 3, SMOKE = 4;
const stride = 20;
const vertexShader = `
  attribute vec4 originTime, speedLife, ignitionSize, emberTrail, windDrag;
  uniform float clockTime, haze, soft;
  uniform vec4 viewport;
  varying vec4 flux;
  varying vec4 shape;
  varying vec2 detail;
  void main(){
    float elapsed=clockTime-originTime.w;
    float kind=floor(windDrag.w), seed=fract(windDrag.w);
    bool head=position.z>.5;
    bool foglet=kind>3.5;
    if(elapsed<0. || elapsed>=speedLife.w || (!head && (kind>2.5 || elapsed<.005))){
      gl_Position=vec4(2.,2.,2.,1.);
      flux=vec4(0.); shape=vec4(0.); detail=vec2(0.); return;
    }
    float u=elapsed/speedLife.w;
    float along=head?0.:position.y;
    float t=elapsed-min(elapsed*.96,emberTrail.w)*along;
    // Linear drag, constant gravity. The same closed form is used for fuse
    // times and the origins of the next generation of stars in fireworks.js.
    float k=windDrag.z;
    vec3 terminal=vec3(windDrag.x,foglet ? .45 : -9.81/k,windDrag.y);
    float decay=exp(-k*t);
    vec3 diff=speedLife.xyz-terminal;
    vec3 p=originTime.xyz+terminal*t+diff*((1.-decay)/k);
    vec4 clip=projectionMatrix*viewMatrix*vec4(p,1.);
    if(clip.w<.1){
      // Keep the homogeneous endpoint for correct clipping when a trail
      // crosses behind the viewer in the middle of an orbit.
      gl_Position=clip;
      flux=vec4(0.); shape=vec4(0.); detail=vec2(0.); return;
    }
    vec2 pixels=max(viewport.zw,vec2(1.));
    float optical=.5*pixels.y*projectionMatrix[1][1]/clip.w;
    float scale=clamp(min(pixels.x,pixels.y)/975.,.86,1.55);
    float radius=clamp(ignitionSize.w*optical,.93*scale,5.5*scale);
    vec2 offset;
    float strength=exp(-haze*length(p-cameraPosition));
    vec3 tint=mix(ignitionSize.rgb,emberTrail.rgb,smoothstep(.34,.79,t/speedLife.w+seed*.08));
    if(kind>2.5){
      float grow=foglet ? .22+.95*sqrt(u) : .48+.52*sqrt(u);
      offset=position.xy*min(ignitionSize.w*optical*grow,pixels.y*.39);
      strength*=foglet?smoothstep(0.,.21,u)*pow(1.-u,1.46):exp(-5.*u)*(1.-u);
      strength*=1.-soft*.42;
    }else{
      bool motor=kind>1.5;
      float burn=1.-smoothstep(motor ? .91 : .54+seed*.17,1.,u);
      float glint=sin(elapsed*(21.+seed*31.)+seed*187.);
      float hot=1.-smoothstep(.02,.15,t);
      tint=mix(tint,vec3(1.,.84,.6),hot*.38);
      float sparkle=(kind>.5 && !motor)?mix(.54,1.75,smoothstep(.39,1.,glint)):.94+.14*glint;
      strength*=burn*mix(sparkle,1.,soft*.88);
      if(head){
        offset=position.xy*radius*5.6;
        strength*=motor?2.7:1.33;
      }else{
        vec4 v=projectionMatrix*viewMatrix*vec4(terminal+diff*decay,0.);
        vec2 tangent=(v.xy-clip.xy*(v.w/clip.w))*pixels;
        vec2 normal=vec2(-tangent.y,tangent.x)/max(length(tangent),.0001);
        float width=mix(max(.56*scale,.7*radius),.31*scale,along);
        offset=normal*position.x*width*2.9;
        float scatter=sin(seed*274.+t*154.)*sin(seed*61.-t*47.);
        float sparks=kind<.5 ? .94 : mix(.84+scatter*.73,.9,soft);
        strength*=sparks*(motor?1.43:.89)*pow(max(0.,1.-along),1.47);
      }
    }
    clip.xy+=offset*(2.*clip.w/pixels);
    gl_Position=clip;
    flux=vec4(tint,strength);
    shape=vec4(position.xy,position.z,kind);
    detail=vec2(seed,u);
  }`;
const fragmentShader = `
  varying vec4 flux;
  varying vec4 shape;
  varying vec2 detail;
  // Only the small, slow clouds of lit powder pay for the density field.
  float grain(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float billow(vec2 p){
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),
               mix(grain(i+vec2(0.,1.)),grain(i+vec2(1.)),f.x),f.y);
  }
  void main(){
    vec2 q=shape.xy;
    float power;
    if(shape.z<.5){
      power=exp(-q.x*q.x*10.)+.064*exp(-q.x*q.x*2.95);
    }else{
      float d=dot(q,q);
      if(d>1.)discard;
      if(shape.w>3.5){
        vec2 p=q*2.78+detail.x*77.+vec2(-.45,.89)*detail.y;
        float vapor=.64*billow(p)+.25*billow(p*2.75)+.11*billow(p*6.);
        power=smoothstep(.14,.84,vapor)*(1.-d)*(1.-d);
      }else if(shape.w>2.5){
        power=(12.*exp(-d*414.)+.89*exp(-d*44.)+.115*exp(-d*4.))*(1.-d);
      }else{
        power=1.43*exp(-d*34.)+.155*exp(-d*7.)+.037*(1.-d)*(1.-d);
      }
    }
    gl_FragColor=vec4(flux.rgb*(power*flux.w),1.);
  }`;

function geometry(steps) {
  const geo = new T.InstancedBufferGeometry();
  const points = [-1,-1,1, 1,-1,1, 1,1,1, -1,1,1], indices = [0,1,2, 2,3,0];
  for (let i=0; i<=steps; i++) {
    const a = points.length/3;
    points.push(-1,i/steps,0, 1,i/steps,0);
    if (i) indices.push(a-2,a-1,a, a-1,a+1,a);
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(points,3));
  geo.setIndex(indices);
  geo.instanceCount = 0;
  return geo;
}

export function starStream(small) {
  const limit = small ? 2600 : 4100;
  const values = new Float32Array(limit*stride);
  const buffer = new T.InstancedInterleavedBuffer(values,stride).setUsage(T.DynamicDrawUsage);
  const geo = geometry(small ? 6 : 9);
  ['originTime','speedLife','ignitionSize','emberTrail','windDrag'].forEach((name,i) => {
    geo.setAttribute(name,new T.InterleavedBufferAttribute(buffer,4,i*4));
  });
  const uniforms = {
    clockTime:{value:0}, viewport:{value:new T.Vector4()}, haze:{value:.00041},
    soft:{value:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 1 : 0},
  };
  const mat = new T.ShaderMaterial({
    transparent:true, depthTest:true, depthWrite:false, blending:T.AdditiveBlending,
    side:T.DoubleSide, uniforms, vertexShader, fragmentShader,
  });
  mat.forceSinglePass = true;
  const mesh = new T.Mesh(geo,mat);
  mesh.name = '观山焰火 · 升空、花火与烟尘';
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.renderOrder = 5;
  mesh.onBeforeRender = (renderer) => renderer.getCurrentViewport(uniforms.viewport.value);
  // A batch lives from the moment its fuse lights until its last ember dies.
  // Compact on emission only. No buffer uploads on ordinary animation frames.
  const batches = [];
  let count = 0, start = 0, expiry = 0;
  function begin(time) {
    let keep = 0, at = 0;
    for (const batch of batches) {
      if (batch.until <= time) continue;
      if (at !== batch.from) values.copyWithin(at*stride,batch.from*stride,(batch.from+batch.length)*stride);
      batch.from = at;
      at += batch.length;
      batches[keep++] = batch;
    }
    batches.length = keep;
    start = count = at;
    expiry = time;
  }
  function add(p,v,born,life,wind,drag,base,end,radius,trail,kind,seed) {
    if (count >= limit || born+life <= uniforms.clockTime.value) return;
    let i = count++*stride;
    values[i++]=p.x; values[i++]=p.y; values[i++]=p.z; values[i++]=born;
    values[i++]=v.x; values[i++]=v.y; values[i++]=v.z; values[i++]=life;
    values[i++]=base[0]; values[i++]=base[1]; values[i++]=base[2]; values[i++]=radius;
    values[i++]=end[0]; values[i++]=end[1]; values[i++]=end[2]; values[i++]=trail;
    values[i++]=wind.x; values[i++]=wind.z; values[i++]=drag; values[i]=kind+seed*.995;
    expiry = Math.max(expiry,born+life);
  }
  function commit() {
    if (count > start) batches.push({from:start,length:count-start,until:expiry});
    geo.instanceCount = count;
    if (!count) return;
    buffer.clearUpdateRanges();
    buffer.addUpdateRange(0,count*stride);
    buffer.needsUpdate = true;
  }
  function clear() {
    mesh.removeFromParent();
    batches.length = count = geo.instanceCount = 0;
  }
  return {
    mesh, add, begin, commit, clear,
    tick(time,haze) { uniforms.clockTime.value = time; uniforms.haze.value = haze; },
    dispose() { clear(); geo.dispose(); mat.dispose(); },
  };
}
