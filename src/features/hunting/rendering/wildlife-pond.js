import * as T from 'three';
import { pond, meadowHeight } from '../domain/wildlife-range.js';
import { tiles } from '../../../world/graphics/surfaces.js';
import { air, gustGLSL } from '../../../world/weather/application/weather.js';
import { hydroUniforms } from '../../../world/water/application/basin.js';
import { disturbance, DX, WAKE_SIDE } from '../../../world/water/domain/disturbance.js';
import { wetOptics } from '../../../world/water/rendering/optics.js';
import { angularFrequency } from '../../../world/water/domain/mechanics.js';
import { recordPlant } from '../../gallery/domain/catalogue.js';

const { abs, min, max, atan2, hypot, sin, cos, PI, sqrt, round, floor, ceil } = Math;
const { smoothstep:S, lerp, clamp } = T.MathUtils;
const tau = 2*PI;
export const pondReedCount = 27;
const level = Math.fround(meadowHeight(pond.x,pond.z)-.16);
export function pondLevel() { return level; }

// Angular perturbations are small enough to retain at least 9 m of open
// water on the short axis. Only the mean water level is horizontal.
const ledge = a => 1+.031*sin(3*a+.45)+.021*cos(5*a+1.6)+.009*sin(11*a+.327);
const radial = (x,z) => hypot(x/pond.rx,z/pond.rz);
function height(x,z,old) {
  const dx=x-pond.x,dz=z-pond.z;
  const r=radial(dx,dz)/ledge(atan2(dz/pond.rz,dx/pond.rx));
  const ripple = .029*sin(dx*1.17+dz*.73)*cos(dz*1.36-dx*.48);
  if (r<=1) {
    return pondLevel()-.85+.31*S(r,.15,.79)+.54*r**3.7+ripple*S(r,.14,.44)*(1-S(r,.78,1));
  }
  const margin=hypot(dx,dz)*(1-1/r);
  const rise=(.396+ripple)*(1-Math.exp(-.50*margin));
  return lerp(pondLevel()+rise,old,S(margin,1.27,15.8));
}

// Keep the original ring vertices first. The forest sampler addresses them
// by row and column, whereas walkers use the final indexed mountain faces.
// The split rule depends on the edge alone so neighbours share each new
// vertex, even where the fine mesh meets the unmodified coarse triangles.
export function carvePond(p,uv,ix) {
  const original=p.length/3, mids=new Map(), radius=new Map(), fine=[];
  for (let i=0;i<original;i++) {
    const x=p[3*i], z=p[3*i+2];
    if (abs(x-pond.x)>pond.rx+18 || abs(z-pond.z)>pond.rz+18) continue;
    p[3*i+1]=height(x,z,p[3*i+1]);
    radius.set(i,radial(x-pond.x,z-pond.z));
  }
  function midpoint(a,b) {
    const key=max(a,b)*1048576+min(a,b);
    if (mids.has(key)) return mids.get(key);
    const i=p.length/3;
    for(let j=0;j<3;j++) p.push((p[3*a+j]+p[3*b+j])*.5);
    for(let j=0;j<2;j++) uv.push((uv[2*a+j]+uv[2*b+j])*.5);
    radius.set(i,radial(p[3*i]-pond.x,p[3*i+2]-pond.z));
    mids.set(key,i);
    return i;
  }
  function refine(a,b,c,steps,fringe=false) {
    if (!steps) { fine.push(a,b,c); return; }
    const ab=midpoint(a,b);
    if (fringe) {
      // Fan the eight fine segments into a single unchanged outer vertex.
      refine(a,ab,c,steps-1,true);
      refine(ab,b,c,steps-1,true);
      return;
    }
    const bc=midpoint(b,c), ca=midpoint(c,a);
    refine(a,ab,ca,steps-1);
    refine(ab,b,bc,steps-1);
    refine(ca,bc,c,steps-1);
    refine(ab,bc,ca,steps-1);
  }
  let start=0;
  for(let i=0;i<ix.length;i+=3) {
    const a=ix[i], b=ix[i+1], c=ix[i+2];
    if (abs(p[3*a]-pond.x)<43 && abs(p[3*a+2]-pond.z)<40) {
      const A=radius.get(a)<1.97, B=radius.get(b)<1.97, C=radius.get(c)<1.97;
      if (A && B) { refine(a,b,c,3,!C); continue; }
      if (B && C) { refine(b,c,a,3,true); continue; }
      if (C && A) { refine(c,a,b,3,true); continue; }
    }
    ix[start++]=a;
    ix[start++]=b;
    ix[start++]=c;
  }
  ix.length=start;
  for(const k of fine) ix.push(k);
  // Outside the clearing, interpolate the *same* coarse faces supporting
  // the woodland. Inside, resample the basin shape on the finer grid.
  for(let i=original;i<p.length/3;i++) {
    const y=p[3*i+1], r=radius.get(i);
    if (r<1.418) p[3*i+1]=lerp(height(p[3*i],p[3*i+2],y),y,S(r,1.115,1.418));
  }
  return {start,end:ix.length};
}

// Clip each wetted triangle at the waterline. Depth is linear over exactly
// the same faces as terrain.ground, including the last centimetre of sand.
function waterMesh(source) {
  const p=source.attributes.position.array, ix=source.index.array;
  const {start,end}=source.userData.pond;
  const level=pondLevel(), cache=new Map(), positions=[], depths=[], triangles=[];
  function vertex(a,b) {
    const key=max(a,b)*1048576+min(a,b);
    if (cache.has(key)) return cache.get(key);
    const h=level-p[3*a+1];
    const u=a===b ? 0 : h/(p[3*b+1]-p[3*a+1]);
    const x=lerp(p[3*a],p[3*b],u)-pond.x;
    const z=lerp(p[3*a+2],p[3*b+2],u)-pond.z;
    const i=depths.length;
    positions.push(x,0,z);
    depths.push(a===b?h:0);
    cache.set(key,i);
    return i;
  }
  for(let i=start;i<end;i+=3) {
    const a=ix[i];
    if (radial(p[3*a]-pond.x,p[3*a+2]-pond.z)>1.162) continue;
    const poly=[];
    for (let k=0;k<3;k++) {
      const u=ix[i+k], v=ix[i+(k+1)%3];
      const first=p[3*u+1]<level, last=p[3*v+1]<level;
      if (first) poly.push(vertex(u,u));
      if (first!==last) poly.push(vertex(u,v));
    }
    for(let j=2;j<poly.length;j++) triangles.push(poly[0],poly[j-1],poly[j]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('column',new T.Float32BufferAttribute(depths,1));
  g.setIndex(triangles);
  g.computeBoundingSphere();
  g.boundingSphere.radius+=.13;
  return g;
}

// Fit the whole small basin into a single fixed grid. Froude similarity:
// scaling distance and depth by L scales gravity wave time by sqrt(L).
const L=.615, speedScale=sqrt(L), n=WAKE_SIDE;
const gridScale=L/DX, gridCentre=n/2;
function waves(geometry) {
  // Rasterise the exact clipped triangle depths once, not terrain.ground
  // thousands of times and not a separately fitted analytic bathymetry.
  const p=geometry.attributes.position, d=geometry.attributes.column;
  const idx=geometry.index.array, depths=new Float32Array(n*n);
  const X=i=>gridCentre+p.getX(i)*gridScale, Z=i=>gridCentre+p.getZ(i)*gridScale;
  for(let i=0;i<idx.length;i+=3) {
    const a=idx[i], b=idx[i+1], c=idx[i+2];
    const x=X(a), z=Z(a), u=X(b)-x, v=Z(b)-z, r=X(c)-x, s=Z(c)-z;
    const area=u*s-r*v;
    if (abs(area)<1e-8) continue;
    const x0=max(0,ceil(x+min(u,r,0))), x1=min(n-1,floor(x+max(u,r,0)));
    const z0=max(0,ceil(z+min(v,s,0))), z1=min(n-1,floor(z+max(v,s,0)));
    for(let j=z0;j<=z1;j++) for(let k=x0;k<=x1;k++) {
      const f=((k-x)*s-(j-z)*r)/area, h=((j-z)*u-(k-x)*v)/area;
      if (f>=-1e-6 && h>=-1e-6 && f+h<=1.000001) {
        depths[j*n+k]=L*(d.getX(a)*(1-f-h)+d.getX(b)*f+d.getX(c)*h);
      }
    }
  }
  const grid=disturbance((x,z)=>depths[(round(z/DX)+gridCentre)*n+round(x/DX)+gridCentre],
    undefined,false);
  grid.focus(0,0);
  return grid;
}

function wakeField(geo,uniforms) {
  let water, texture, last, version=-1, visible=false;
  const tracks=[], history=new Map();
  function pressure(fraction,step,impulse) {
    for (let i=0;i<tracks.length;i++) {
      const {actor,fromX,fromZ,turn}=tracks[i];
      const {position,speed}=actor;
      const reach=actor.scale||1;
      const angle=actor.angle-(1-fraction)*turn;
      const ax=cos(angle), az=-sin(angle);
      const x=lerp(fromX,position.x,fraction)-pond.x, z=lerp(fromZ,position.z,fraction)-pond.z;
      const swing=.34*sin((actor.phase||0)+.73)*reach;
      const load=L*min(.0065,.207*step*speed/speedScale)*clamp(+actor.swim,0,1);
      // Bow pressure, the following trough, then a lower, lateral tail beat.
      // The shared finite-volume solver conserves each displaced footprint.
      impulse(L*(x+ax*reach),L*(z+az*reach),L*.87*reach,load*.73);
      impulse(L*(x-.113*ax),L*(z-.113*az),L*.97*reach,-load*.59);
      impulse(L*(x-1.29*ax*reach-az*swing),L*(z-1.29*az*reach+ax*swing),
        L*.661*reach,-load*.82,min(.059,.026*speed));
    }
  }
  return (distance,animals,time)=>{
    if (distance>92 || !Number.isFinite(time)) {
      if (visible) {
        water?.clear();
        uniforms.wakeOn.value=0;
        tracks.length=0;
        history.clear();
        visible=false;
      }
      return;
    }
    if (!visible) { last=time; visible=true; }
    const dt=clamp(time-last,0,.128);
    if (dt<1/42) return;
    last=time;
    tracks.length=0;
    for (const a of animals) {
      if (a.kind!=='croc') continue;
      if (!a.alive || !a.swim || a.speed<=.025) { history.delete(a); continue; }
      const {x,z}=a.position;
      let track=history.get(a);
      if (!track) {
        track={actor:a,x,z,angle:a.angle};
        history.set(a,track);
      }
      // Teleports should not lay a pressure line across the whole pond.
      const jumped=(x-track.x)**2+(z-track.z)**2>1.44;
      track.fromX=jumped?x:track.x;
      track.fromZ=jumped?z:track.z;
      const turn=a.angle-track.angle;
      track.turn=jumped?0:atan2(sin(turn),cos(turn));
      track.x=x; track.z=z; track.angle=a.angle;
      tracks.push(track);
    }
    if (!tracks.length && !water?.active) return;
    if (!water) {
      water=waves(geo);
      texture=new T.DataTexture(water.packed,n,n,T.RGBAFormat);
      texture.minFilter=texture.magFilter=T.LinearFilter;
      uniforms.wake.value=texture;
    }
    water.tick(dt*speedScale,pressure);
    uniforms.wakeOn.value=water.active?1:0;
    if (version!==water.revision) {
      texture.needsUpdate=true;
      version=water.revision;
    }
  };
}

// Record the visible elevation of the surrounding ridges, not a second
// rendering of the village. Reflection therefore costs no extra scene pass.
function skyline(terrain) {
  const width=128, rgba=new Uint8Array(width*4);
  for(let i=0;i<width;i++) {
    const a=tau*(i+.5)/width;
    let rise=0;
    for (const r of [19,26,37,51,77,113,166,261,442]) {
      const y=terrain.ground(pond.x+r*cos(a),pond.z+r*sin(a));
      if (Number.isFinite(y)) rise=max(rise,(y-pondLevel())/r);
    }
    rgba[4*i]=round(min(1,rise/hypot(1,rise))*255);
    rgba[4*i+3]=255;
  }
  const tex=new T.DataTexture(rgba,width,1,T.RGBAFormat);
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.wrapS=T.RepeatWrapping;
  tex.needsUpdate=true;
  return tex;
}

const flow=`
  uniform sampler2D wake;
  uniform float wakeOn,flowTime,uWind;
  uniform vec2 flowDrift;
  varying vec3 world;
  varying vec2 basinUV;
  varying float depth;
  vec4 disturbanceAt(vec2 p){
    if(wakeOn<.5)return vec4(0.);
    vec4 packet=texture2D(wake,p*${(gridScale/n).toFixed(9)}+${((n/2+.5)/n).toFixed(9)});
    vec3 field=(packet.rgb*255.-128.)/127.;
    return vec4(field.r/(6.*${L}),field.gb*.5,packet.a);
  }
  // Centimetric chop builds with wind speed. The short wind fetch of the
  // pond damps the longer lake waves. Frequencies follow finite-depth
  // gravity dispersion at the mean depth of the swimmable area.
  vec3 swell(vec2 p){
    vec2 d=p-flowDrift;
    float a=dot(d,vec2(2.58,1.29))-flowTime*${angularFrequency(hypot(2.58,1.29),.58).toFixed(6)};
    float b=dot(d,vec2(-1.9,3.76))-flowTime*${angularFrequency(hypot(1.9,3.76),.58).toFixed(6)};
    vec2 slope=.009*cos(a)*vec2(2.58,1.29)+.004*cos(b)*vec2(-1.9,3.76);
    return vec3(.009*sin(a)+.004*sin(b),slope)*min(1.7,.19*uWind);
  }
`;

function surfaceMaterial(terrain) {
  return new T.ShaderMaterial({
    uniforms:{...air, flowTime:hydroUniforms.flowTime,flowDrift:hydroUniforms.flowDrift,
      cloudMap:hydroUniforms.cloudMap, ridge:{value:skyline(terrain)},
      ripples:{value:tiles['valley-river-n']},wake:{value:null},wakeOn:{value:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`${flow}
      attribute float column;
      void main(){
        depth=column;
        basinUV=position.xz;
        world=(modelMatrix*vec4(position,1.)).xyz;
        float displacement=disturbanceAt(position.xz).x+swell(position.xz).x;
        world.y+=displacement*smoothstep(.012,.24,column);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`${flow}
      ${wetOptics}
      uniform sampler2D ripples,ridge,cloudMap;
      uniform vec2 uSkyOffset;
      uniform vec3 uHorizon,uSunColor,uLight,uMoonDir,uNightZenith;
      uniform float uSunPower,uRain,uCloud,uNight,uMoonPower,uFlash,uHazeDensity;
      vec3 reflected(vec3 ray){
        float az=atan(ray.z,ray.x+.00001)*.159154943;
        float crest=texture2D(ridge,vec2(az,.5)).r;
        vec2 direction=normalize(ray.xz+vec2(.00001));
        vec2 foliage=texture2D(cloudMap,direction*.493+basinUV*.0023).rg;
        float hill=crest+.057+.124*foliage.x;
        // Distant rock and tree reflections break up at different scales.
        vec2 branches=texture2D(cloudMap,vec2(az*4.,ray.y*1.46)+basinUV*.005).rg;
        vec3 forest=mix(vec3(.013,.037,.027),vec3(.103,.188,.128),smoothstep(.15,.77,foliage.y+.33*(branches.x-.51)));
        forest=mix(forest,.64*uHorizon*vec3(.78,.89,.94),smoothstep(.04,.56,crest)*(.23+.52*branches.y));
        forest*=mix(.38,1.,min(uSunPower,1.))*(1.-.864*uNight);
        vec2 shadow=(world.xz+ray.xz*(165.-world.y)/max(.085,ray.y)-uSkyOffset)*.00156;
        float cloud=smoothstep(.46-.14*uCloud,.692-.14*uCloud,texture2D(cloudMap,shadow).r);
        vec3 sky=mix(uHorizon,vec3(.151,.333,.526),smoothstep(.04,.94,ray.y));
        sky=mix(sky,vec3(.91,.944,.976),cloud*.77);
        sky=mix(sky,uNightZenith,uNight);
        return mix(forest,sky,smoothstep(hill-.03,hill+.057,ray.y));
      }
      void main(){
        vec3 view=cameraPosition-world;
        float range=length(view);
        view/=max(range,.001);
        vec4 trace=disturbanceAt(basinUV);
        vec2 pattern=basinUV-flowDrift;
        vec2 rip=texture2D(ripples,.51*pattern).xy-.5;
        rip+=(texture2D(ripples,vec2(-pattern.y,pattern.x)*1.476).yx-.5)*.507;
        vec2 slope=swell(basinUV).yz+trace.yz+rip*min(.24,.05+uWind*.036)+rainfall(basinUV,flowTime,uRain);
        slope*=smoothstep(.0,.115,depth)*(1.-.87*smoothstep(42.,170.,range));
        vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
        float facing=clamp(dot(normal,view),0.,1.);
        vec3 ray=reflect(-view,normal);
        float reflectance=fresnelWater(facing);
        float path=depth/max(.301,facing);
        float murk=1.-exp(-2.34*path);
        vec3 pool=mix(vec3(.128,.252,.204),vec3(.014,.112,.124),murk);
        pool*=mix(.43,1.,min(1.,uSunPower))*(1.-.89*uNight)+.51*uFlash;
        vec3 color=mix(pool,reflected(ray),.112+.81*reflectance);
        float sun=pow(max(0.,dot(uLight,ray)),272.);
        float moon=pow(max(0.,dot(uMoonDir,ray)),203.);
        color+=uSunColor*uSunPower*sun*1.76+uMoonPower*moon*vec3(.182,.233,.292);
        color=mix(color,vec3(.734,.882,.82)*(.15+.69*uSunPower),trace.a*.687);
        color=mix(uHorizon,color,exp(-uHazeDensity*max(0.,range-72.)));
        float alpha=smoothstep(.0,.045,depth)*(.212+.538*murk+.205*reflectance);
        gl_FragColor=vec4(color,clamp(alpha+trace.a*.121,0.,.95));
      }`,
  });
}

function shorePlants(group,terrain,random) {
  const xyz=[],rgb=[],ix=[],flex=[];
  const root=(x,z)=>terrain.ground(pond.x+x,pond.z+z)-pondLevel();
  // Leave the eastern observation approach and two animal crossings open.
  const pockets=[.77,1.37,2.45,2.84,3.81,4.64,5.21];
  let count=0;
  for(let i=0;i<pondReedCount;i++) {
    const a=pockets[i%pockets.length]+(random()-.5)*.417;
    const r=ledge(a)*(.923+.179*random());
    const x=cos(a)*pond.rx*r, z=sin(a)*pond.rz*r;
    const y=root(x,z)-.046;
    if (!Number.isFinite(y)) continue;
    count++;
    const height=.391+.532*random(), green=.77+.35*random();
    for(let k=0;k<13;k++) {
      const b=k*2.4+i*.26, h=height*(.67+.47*random());
      const bend=.091+.484*random(), w=.009+.013*random();
      const straw=k%6===5;
      for(let j=0;j<=5;j++) {
        const u=j/5, len=h*(.048+bend*u*u), rise=h*(u-.86*bend*u*u*u);
        const width=w*(.59+.613*sin(PI*u)-.562*u);
        const light=(.44+.72*u)*green;
        for(const s of [-1,1]) {
          xyz.push(x+cos(b)*len-sin(b)*width*s,y+rise,z+sin(b)*len+cos(b)*width*s);
          rgb.push((straw ? .39 : .123)*light,(straw ? .276 : .238)*light,.042*light);
          flex.push(h*u*u);
        }
        const q=flex.length-1;
        if (j) ix.push(q-3,q-2,q,q-3,q,q-1);
      }
    }
  }
  recordPlant('pond-reeds',count);
  const g=new T.BufferGeometry();
  g.setIndex(ix);
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setAttribute('bend',new T.Float32BufferAttribute(flex,1));
  g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78});
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,air);
    shader.vertexShader='attribute float bend;\n'+gustGLSL+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed+=flutter((modelMatrix*vec4(position,1.)).xyz,bend*.058,bend*.019);`);
  };
  const reeds=new T.Mesh(g,m);
  reeds.receiveShadow=true;
  reeds.name='鳄鱼潭 · 岸边挺水草';
  group.add(reeds);
}

function stones(group,terrain,random) {
  const base=new T.IcosahedronGeometry(1,1);
  const mat=new T.MeshStandardMaterial({map:tiles.rock||null,roughness:.716});
  const stone=new T.InstancedMesh(base,mat,216);
  const frame=new T.Object3D();
  let count=0;
  for(let j=0;j<27;j++) {
    const phi=tau*(j+random())/27;
    const radial=ledge(phi)*(.887+.241*random());
    for(let k=0;k<8;k++) {
      const x=cos(phi)*radial*pond.rx+(random()-.5)*1.8;
      const z=sin(phi)*radial*pond.rz+(random()-.5)*1.8;
      const y=terrain.ground(pond.x+x,pond.z+z)-pondLevel();
      if (!Number.isFinite(y)) continue;
      const size=(k===0 ? .142 : .034)+(k===0 ? .203 : .085)*random();
      frame.position.set(x,y-size*.116,z);
      frame.scale.set(1.283*size,(.42+.386*random())*size,.847*size);
      frame.rotation.set(.479*(random()-.5),tau*random(),.431*(random()-.5));
      frame.updateMatrix();
      stone.setMatrixAt(count,frame.matrix);
      const light=(.74+.671*random())*(.686+.314*S(y,-.05,.161));
      stone.setColorAt(count++,new T.Color(1.12,.968,.829).multiplyScalar(light));
    }
  }
  stone.count=count;
  stone.receiveShadow=true;
  stone.name='鳄鱼潭 · 浅滩卵石';
  group.add(stone);
}

export function createPond(scene,terrain) {
  const source=scene.getObjectByName('真实高程 · 观山村山脊与林地')?.geometry;
  if (!source?.userData.pond) return ()=>{};
  const g=waterMesh(source), m=surfaceMaterial(terrain);
  const surface=new T.Mesh(g,m), details=new T.Group();
  surface.name='鳄鱼潭 · 风浪与游迹';
  surface.position.set(pond.x,pondLevel(),pond.z);
  surface.raycast=()=>{};
  details.position.copy(surface.position);
  details.name='鳄鱼潭 · 泥岸';
  let seed=16997;
  const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  shorePlants(details,terrain,random);
  stones(details,terrain,random);
  scene.add(surface,details);
  const wake=wakeField(g,m.uniforms);
  return (cameraPosition,animals,elapsed)=>{
    const distance=surface.position.distanceTo(cameraPosition);
    details.visible=distance<164;
    wake(distance,animals,elapsed);
  };
}
