import {vegetationDamage} from '../application/vegetation-damage.js';
import {plantFallGLSL} from './plant-fall.js';
import * as T from 'three';
import { protectRideView } from '../../../features/rides/rendering/rides-view.js';
import { bambooLeaves } from './spring-bamboo-leaves.js';
import { tiles } from '../../graphics/surfaces.js';
import {leafCoverage,leafRelief,filterLeafGloss} from './plant-optics.js';
import {foliage,plantWindGLSL,plantSurfaceGLSL} from '../domain/plant-response.js';

const tau = Math.PI*2;
const {sin,cos} = Math;

function geometry(p,n,uv,index) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  if (n) g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  return g;
}

// A short lower internode and a longer upper one share their node number
// with the fragment shader. Only a handful of close stems get two raised
// lips and a furrow. Each new vertex remembers the parent triangle so the
// whole surface can settle exactly onto the cheaper one as the eye retreats.
function culm(detail,coarse=null) {
  const p=[], n=[], uv=[], index=[], sides=coarse?44:detail?11:6;
  const baseP=[],baseN=[];
  let parentRow=-1;
  function project(attribute,output,row,u){
    const a=Math.floor(row),b=Math.ceil(row);
    const l=Math.floor(u),r=Math.ceil(u);
    const tx=u-l,ty=row-a;
    const data=attribute.array;
    for(let axis=0;axis<3;axis++){
      const i=(a*12+l)*3+axis,j=(b*12+l)*3+axis,delta=3*(r-l);
      output.push(data[i]*(1-Math.max(tx,ty))+data[j]*Math.max(ty-tx,0)
        +data[j+delta]*Math.min(tx,ty)+data[i+delta]*Math.max(tx-ty,0));
    }
  }
  function loop(y,r,lift=0,centre=null,step=1) {
    const radius = r*(1-.92*Math.max(0,y/16)**1.67);
    const node = y<2.8 ? y/.35 : 8+(y-2.8)/.425;
    const row=parentRow+step;
    if(step===1)parentRow++;
    const ref=centre??y;
    for (let j=0;j<=sides;j++) {
      const a=j*tau/sides, x=cos(a), z=sin(a), k=p.length/3;
      const rind=1+.013*sin(a*3+.47*y)+.009*cos(a*5-.3*y);
      const lip=centre===null?0:.115*sin(a*3+.91*ref)+.084*cos(a*5-.57*ref);
      const r0=radius*rind*(1+(r-1)*lip);
      const edge=.0057*sin(a*2+ref*2.7)+.0021*sin(a*3-.91*ref)+.00073*cos(7*a+.51*ref);
      const y0=centre===null?y:y+(y-centre)*lip;
      p.push(x*r0,y0+edge,z*r0);
      const slope=.039*cos(a*3+.47*y)-.045*sin(a*5-.3*y);
      n.push(x+slope*z,lift*(1+.18*lip),z-slope*x);
      uv.push(j/sides,node);
      if(coarse){
        project(coarse.attributes.position,baseP,row,j*.25);
        project(coarse.attributes.normal,baseN,row,j*.25);
      }
      if (j && k>sides+1) index.push(k-sides-2,k-1,k, k-sides-2,k,k-sides-1);
    }
  }
  loop(-.78,1.51);
  loop(-.014,1.23);
  if (detail) {
    loop(.083,1.094,.21);
    loop(.213,1.019,.06);
    for (let i=1;i<20;i++) {
      const y = i<8 ? .35*i : 2.8+(i-8)*.425;
      const fine=coarse&&i<=12;
      loop(y-.024,1,-.039,y);
      if(fine){
        loop(y-.014,1.007,-.156,y, .556);
        loop(y-.009,1.043,-.703,y, .833);
      }
      loop(y-.006,1.066,fine?-.104:-.313,y);
      if(fine){
        loop(y-.003,1.057,.477,y,.25);
        loop(y,1.036,.123,y,.5);
        loop(y+.003,1.042,-.364,y,.75);
      }
      loop(y+.006,1.061,fine?-.118:.307,y);
      if(fine){
        loop(y+.009,1.052,.421,y,.176);
        loop(y+.016,1.011,.214,y,.588);
      }
      loop(y+.023,1,.046,y);
    }
    loop(9.6,1); loop(12.4,1); loop(14.5,1);
  } else {
    for (const v of [.15,1.4,2.8,5,8,11,14]) loop(v,1);
  }
  loop(16.1,.33);
  // Slender, broken-off buds alternate around the nodes beneath the leaf
  // line. The whole stem (including these scars) rotates per instance.
  if (detail) for (const i of [2,5,7,10,11,15,17]) {
    const a=i*3.38+.65*cos(i*5.3), x=cos(a), z=sin(a);
    const y=i<8?.35*i:2.8+(i-8)*.425;
    const k=p.length/3;
    for (let j=0;j<3;j++) {
      const f=j*.5, r=(.91+.24*j)*(1-.92*(y/16)**1.67), width=.147*(1-.9*f);
      const dy=f*(.064+.033*sin(a));
      for (const hand of [-1,1]) {
        p.push(x*r+hand*z*width,y+dy,z*r-hand*x*width);
        n.push(.69*x+hand*z,.51,.69*z-hand*x);
        if(coarse){
          baseP.push(x*r+hand*z*width,y+dy,z*r-hand*x*width);
          baseN.push(.69*x+hand*z,.51,.69*z-hand*x);
        }
        uv.push(a/tau+hand*.04,i+.3+dy);
      }
    }
    for (const j of [k,k+2]) index.push(j,j+1,j+3,j,j+3,j+2,j+3,j+1,j,j+2,j+3,j);
  }
  const g=geometry(p,n,uv,index);
  if(coarse){
    g.setAttribute('parentCulm',new T.Float32BufferAttribute(baseP,3));
    g.setAttribute('parentNormal',new T.Float32BufferAttribute(baseN,3));
  }
  return g;
}

// Paired branchlets at alternating nodes, split around the culm. Sprays
// twist about the branch as they droop. No close branch faces the camera.
function branches() {
  const p=[], n=[], uv=[], index=[], node=[];
  for (let i=0;i<27;i++) {
    const f=i/26, y=i<3 ? 2.38+1.19*i : 4.62+10.85*f;
    const angle=i*2.42 + .72*sin(i*5.8);
    const x=cos(angle), z=sin(angle), tilt=.75*sin(i*2.71);
    const len=(1.38+.77*sin(f*2.8)+.36*sin(7.2*i))*(1-.62*f**5)*(i<3?.68:1);
    const width=len*(.52+.08*sin(i));
    const tile = i%4;
    for (let row=0;row<=3;row++) {
      const t=row/3, extent=len*t;
      const up = len*((.79+.62*f*f)*t - (.91-.62*f*f)*t*t);
      const roll=tilt+.64*t-.31;
      for (const hand of [-1,1]) {
        const side=hand*width*(.69+.31*t);
        const k=p.length/3;
        p.push(x*extent-z*side*cos(roll), y+up+side*sin(roll), z*extent+x*side*cos(roll));
        node.push(y);
        n.push(.18*x+z*sin(roll),cos(roll),.18*z-x*sin(roll));
        uv.push(((tile%2)+(hand+1)*.5)*.5,(1-(tile>>1)+t)*.5);
        if (row && hand>0) index.push(k-3,k-2,k, k-3,k,k-1);
      }
    }
  }
  return geometry(p,n,uv,index).setAttribute('axil',new T.Float32BufferAttribute(node,1));
}

// One compact draw for the entire distant slope. A leaning stem reaches
// into every crown, so even a view across the slope has no floating foliage.
function slope() {
  const p=[],uv=[],index=[];
  for (const leaf of [0,1,2]) {
    const rows=leaf?1:3;
    for (let i=0;i<=rows;i++) for (const hand of [-1,1]) {
      const k=p.length/3;
      p.push(hand,i/rows,leaf); uv.push((hand+1)*.5,i/rows);
      if (i && hand>0) index.push(k-3,k-2,k,k-3,k,k-1);
    }
  }
  return geometry(p,null,uv,index);
}

const movement = plantWindGLSL+plantFallGLSL+`
attribute vec4 basePoint,habit,traits;
uniform float uWindClock,uWind,uWet;
uniform vec2 uVelocity;
float distanceToPlant(){
  float dy=clamp(cameraPosition.y-basePoint.y,0.,basePoint.w);
  return distance(cameraPosition,basePoint.xyz+vec3(0.,dy,0.));
}
float crownLimit(){return 27.+3.*sin(traits.x);}
vec3 archAt(float t){
  vec2 dir=uVelocity/max(.01,length(uVelocity));
  vec2 across=vec2(-dir.y,dir.x);
  float a=.115*dot(basePoint.xz,dir), b=.19*dot(basePoint.xz,across);
  float gust=.46+.71*sin(uWindClock*1.18-a+b*.43)+.43*sin(2.2*uWindClock-a*1.64+b+.37*traits.x);
  float drift=.23*sin(uWindClock*1.67-a*1.28-b);
  vec2 wind=(dir*gust+across*drift)*basePoint.w*.008*min(8.,uWind);
  // Each lower culm starts with its own lean before the heavy crown
  // bends it toward the light. Keep the root stationary in every wind.
  vec2 lean=vec2(cos(traits.x),sin(traits.x));
  float bow=(.22+.48*habit.w)*sin(3.14159*t)+.087*sin(7.25*t);
  vec3 sway=plantBend(vec3(wind.x,0.,wind.y)*t*t,${foliage.cane.flex},uWet,0.);
  sway.xz+=habit.xy*(.11+.89*t)*t+lean*bow*(basePoint.w/16.);
  return sway;
}
vec3 stemTone(){
  vec3 young=mix(vec3(.043,.167,.071),vec3(.114,.246,.067),habit.w*1.32);
  vec3 mature=mix(young,vec3(.216,.270,.108),smoothstep(.68,.90,habit.w));
  return mix(mature,vec3(.24,.171,.083),smoothstep(.953,1.,habit.w));
}`;
const fade = `
float maskNoise(){
  return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
}`;

function distant(air,map,plantTime) {
  return new T.ShaderMaterial({
    side:T.DoubleSide, alphaToCoverage:true, uniforms:{...air,plantTime,canopy:{value:map}},
    vertexShader: movement+`
    uniform vec3 uLight,uSunColor,uHorizon,uMoonDir;
    uniform float uHazeDensity,uSunPower,uTwilight,uNight,uMoonPower,uFlash;
    varying vec4 tex,lighting;
    varying vec3 fogLight;
    void main(){
      float d=distanceToPlant(), limit=crownLimit();
      if(d<limit-7.){
        gl_Position=vec4(2.,2.,2.,1.); return;
      }
      float h=basePoint.w, t=position.y;
      bool leader=position.z>1.5;
      float tier=leader?.887:.711;
      vec3 centre=basePoint.xyz+vec3(0.,h*tier,0.);
      centre+=archAt(tier);
      vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
      vec3 facing=normalize(cameraPosition-centre);
      vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
      float head=projectionMatrix[3][3]>.5?1.:smoothstep(.16,.76,abs(facing.y));
      vec3 tint,p;
      if(position.z>.5){
        vec3 rise=normalize(mix(vec3(0.,1.,0.),up,head));
        float phase=traits.x*3.+position.z;
        float width=(.123+.014*sin(phase))*h+.53;
        width*=leader?.84:1.04;
        float freeTip=.108*sin(phase+position.x*2.46);
        float stir=.025*min(uWind,7.)*sin(2.83*uWindClock+phase+basePoint.z*.31);
        vec3 spread=vec3(cos(phase),0.,sin(phase));
        p=centre+right*position.x*width + rise*(t-.5+freeTip)*mix((leader?.341:.375)*h,width*1.84,head);
        p.xz+=spread.xz*width*(.28+(t-.5)*(.23+stir));
        p.y+=stir*position.x;
        float tile=floor(traits.x*.636617);
        tex.xy=(vec2(mod(tile,2.)+(leader?2.:0.),1.-floor(tile*.5))+.01+.98*uv)*vec2(.25,.5);
        tint=vec3(.61+.38*habit.w,.717+.26*habit.w,1.27-.29*habit.w);
        tint*=(leader?.77:.53)+.37*t+.116*position.x*cos(traits.x);
      }else{
        p=basePoint.xyz+vec3(0.,t*(h*.938+.58)-.58,0.);
        p+=archAt(.938*t);
        p+=right*position.x*habit.z*(1.-.7*t);
        tint=stemTone()*(.33+.31*t);
        tex.xy=vec2(0.);
      }
      vec2 ripple=.25*vec2(cos(basePoint.x*.16+basePoint.z*.064),sin(basePoint.z*.11-basePoint.x*.07));
      vec3 surface=normalize(vec3(traits.z+ripple.x,1.,traits.w+ripple.y));
      float nl=max(.0,dot(surface,uLight));
      vec3 day=vec3(.32,.407,.46)*(1.-.26*uTwilight)+1.16*nl*uSunPower*uSunColor;
      vec3 moon=vec3(.031,.054,.094)+max(.0,dot(surface,uMoonDir))*vec3(.062,.101,.161)*uMoonPower;
      float tr=exp(-uHazeDensity*max(0.,d-45.)*.91);
      lighting=vec4(tint*traits.y*mix(day,moon+vec3(.43,.61,.95)*uFlash,uNight)*tr*(1.-.2*uWet),
                    smoothstep(limit-7.,limit,d));
      fogLight=uHorizon*vec3(.76,.85,.91)*(1.-tr);
      tex.zw=vec2(position.z,d);
      p=basePoint.xyz+tiltPlant(p-basePoint.xyz);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader: fade+`
    uniform sampler2D canopy;
    varying vec4 tex,lighting;
    varying vec3 fogLight;
    void main(){
      vec3 base=vec3(1.);
      float alpha=1.;
      if(tex.z>.5) {
        vec4 tap=texture2D(canopy,tex.xy);
        float cut=mix(.263,.185,smoothstep(90.,540.,tex.w));
        float footprint=clamp(.49*fwidth(tap.a),.035,.202);
        alpha=smoothstep(cut-footprint,cut+footprint,tap.a);
        if(alpha<.013)discard;
        base=tap.rgb/max(.54,.13+.87*tap.a);
      }
      if(lighting.w<.999 && maskNoise()<1.-lighting.w)discard;
      gl_FragColor=vec4(base*lighting.rgb+fogLight,alpha);
    }`,
  });
}

const nearVertex = movement+`
varying vec4 bambooUv;
varying vec3 bambooTone;
#ifdef LEAFY
  attribute float axil;
#endif
#ifdef CLOSE_CULM
  attribute vec3 parentCulm,parentNormal;
  uniform vec4 bambooEye;
  float studyWeight(){
    float dy=clamp(bambooEye.y-basePoint.y,0.,basePoint.w);
    float d=distance(bambooEye.xyz,basePoint.xyz+vec3(0.,dy,0.));
    float limit=max(.01,bambooEye.w*(.55+5.4*habit.z));
    return 1.-smoothstep(.52,.91,d/limit);
  }
#endif
mat2 azimuth(){
  float a=traits.x;
  return mat2(cos(a),sin(a),-sin(a),cos(a));
}`;
const placeVertex = `
  vec3 stalkPoint=position;
  #ifdef CLOSE_CULM
    stalkPoint=mix(parentCulm,position,studyWeight());
  #endif
  float rise=stalkPoint.y;
  #ifdef LEAFY
    rise+=(.36+.95*sin(traits.x*2.4+axil))*(1.-smoothstep(2.3,6.7,axil));
  #endif
  float fraction=(rise+.046*sin(rise*1.62+traits.x)*smoothstep(.0,1.2,rise))/16.;
  vec3 transformed=basePoint.xyz+vec3(0.,fraction*basePoint.w,0.);
  transformed+=archAt(max(0.,fraction));
  #ifdef LEAFY
    transformed.xz+=azimuth()*position.xz*(.35+.65*basePoint.w/16.);
    float flare=sin(4.82*uWindClock+dot(position,vec3(.56,1.3,1.7))+traits.x);
    transformed.y+=min(uWind,8.)*flare*.011*length(position.xz)/(1.+.19*uWet);
    bambooTone=vec3(.79+.25*habit.w,.94,1.03-.21*habit.w) *(.51+.63*fraction);
  #else
    transformed.xz+=azimuth()*stalkPoint.xz*habit.z;
    bambooTone=stemTone()*(.33+.67*smoothstep(0.,.079,fraction)+.21*fraction);
  #endif
  transformed=basePoint.xyz+tiltPlant(transformed-basePoint.xyz);
  bambooTone*=traits.y;
  bambooUv=vec4(uv.x+traits.x,uv.y,distanceToPlant(),crownLimit());`;
const stemSkin = `
  // The two pale silica rings flank a dark lower scar. Filter them
  // analytically to avoid flicker on thin culms beyond the first row.
  float a=bambooUv.x*6.2831853,v=bambooUv.y;
  float h=v+.008*sin(a*3.+v*.56)+.003*sin(a*9.+v*.9);
  float dist=fract(h+.5)-.5;
  float w=max(.003,fwidth(h)*.52);
  float rib=1.-smoothstep(.018-w,.037+w,abs(dist));
  float shadow=1.-smoothstep(.007-w,.022+w,abs(dist+.037));
  float bloom=1.-smoothstep(.018-w,.146+w,abs(dist-.056));
  float grain=sin(a*43.+v*.83)*.034+sin(a*17.-v*.41)*.054;
  float band=1.-smoothstep(.18,.48,w);
  vec3 skin=bambooTone*(1.+grain*(1.-smoothstep(.03,.36,fwidth(a)))-.13*cos(a*2.+v*.069));
  vec3 speckle=texture2D(bambooMottle,vec2(bambooUv.x*2.,v*.63)).rgb;
  float scar=smoothstep(.27,.6,speckle.g+.13*cos(7.*a+v*.6));
  skin*=.93+.36*speckle.g;
  skin=mix(skin,vec3(.195,.145,.066),scar*(.13+.23*bloom));
  skin=mix(skin,vec3(.33,.37,.21),.18*bloom*band);
  skin*=1.+(.18*rib-.48*shadow)*band;
  skin*=.45+.55*smoothstep(-.04,1.05,v+.24*speckle.r);
  diffuseColor.rgb*=skin*(1.-.17*uWet);`;

function closeMaterial(air,map,plantTime) {
  const options=map?{map,side:T.DoubleSide,alphaTest:.305}:{side:T.FrontSide};
  const mat=map ? new T.MeshLambertMaterial(options) :
    new T.MeshStandardMaterial({...options,roughness:.56});
  const depth=new T.MeshDepthMaterial({...options,depthPacking:T.RGBADepthPacking});
  mat.alphaToCoverage=!!map;
  for (const m of [mat,depth]) {
    const shadow=m===depth;
    m.customProgramCacheKey=()=>`bamboo-${map?'blades':'culm'}-${shadow}`;
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,air,{plantTime});
      shader.vertexShader=(map?'#define LEAFY\n':'')+nearVertex+'\n'+shader.vertexShader
        .replace('#include <begin_vertex>',placeVertex);
      if (!shadow) shader.vertexShader=shader.vertexShader.replace(
        '#include <beginnormal_vertex>','#include <beginnormal_vertex>\n objectNormal.xz=azimuth()*normal.xz; objectNormal=tiltPlant(objectNormal);');
      if (shadow) return;
      protectRideView(shader);
      if (!map) shader.uniforms.bambooMottle={value:tiles.stain};
      shader.fragmentShader=fade+`
        uniform float uWet,uSunPower;
        uniform sampler2D bambooMottle;
        varying vec4 bambooUv;
        varying vec3 bambooTone;
      `+shader.fragmentShader.replace('#include <alphatest_fragment>',`
        #include <alphatest_fragment>
        float farMix=smoothstep(bambooUv.w-7.,bambooUv.w,bambooUv.z);
        if(farMix>.001 && maskNoise()>=1.-farMix)discard;
        ${map?'diffuseColor.rgb*=bambooTone*(1.-.2*uWet);':stemSkin}
      `).replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*${map?'.214':'.089'}*uSunPower;
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor*=1.-.37*uWet;
      `);
      if(map)leafCoverage(shader,true);
      leafRelief(shader,map?'.00022*diffuseColor.g':'.00117*band*(rib-.5*shadow)+.00053*speckle.g+.00053*grain');
    };
  }
  return {mat,depth};
}

// Pack a root once and reuse the layout at all three levels. Dynamic
// attributes change only after the eye moves, never to animate the wind.
function batch(scene,g,material,capacity,name,depth,dynamic=!!depth) {
  const attributes=['basePoint','habit','traits','fallPose'].map(key=>{
    const a = new T.InstancedBufferAttribute(new Float32Array(4*capacity),4);
    if (dynamic) a.setUsage(T.DynamicDrawUsage);
    g.setAttribute(key,a);
    return a;
  });
  const mesh = new T.Mesh(g,material);
  mesh.name=name; mesh.matrixAutoUpdate=false;
  mesh.raycast=()=>{};
  mesh.frustumCulled=!dynamic;
  if (material.transparent) mesh.renderOrder=2;
  if (depth) {
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.customDepthMaterial=depth;
  }
  mesh.visible=false;
  scene.add(mesh);
  let size=0;
  return {
    setFall(i,fall){
      const a=attributes[3];
      a.setXYZW(i,fall.dx,fall.dz,fall.angle,fall.start);
      a.addUpdateRange(i*4,4);a.needsUpdate=true;
    },
    append(s) {
      if (size>=capacity) return;
      attributes[0].setXYZW(size,s.x,s.y,s.z,s.h);
      attributes[1].setXYZW(size,s.dx,s.dz,s.radius,s.age);
      attributes[2].setXYZW(size,s.spin,s.light,s.sx,s.sz);
      const f=s.fall;
      attributes[3].setXYZW(size,f?.dx??0,f?.dz??0,f?.angle??0,f?.start??0);
      size++;
    },
    commit() {
      g.instanceCount=size;
      mesh.visible=size>0;
      if (size && dynamic) for (const a of attributes) {
        a.clearUpdateRanges();
        a.addUpdateRange(0,size*4);
        a.needsUpdate=true;
      }
      size=0;
    },
  };
}

// Root occlusion also covers the part of the regional terrain that has
// no real-time shadow receiver. Follow the local slope and cover the
// raised path shoulder with the same soft, continuous footprint.
function rootContact(scene) {
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2));
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 basePoint,habit,traits;
      varying vec2 footprint;
      varying float strength;
      void main(){
        footprint=position.xy;
        vec2 d=position.xy*(.23+4.22*habit.z);
        vec3 p=basePoint.xyz+vec3(d.x,.055-dot(d,traits.zw),d.y);
        strength=1.-smoothstep(14.,21.,distance(cameraPosition,basePoint.xyz));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 footprint;
      varying float strength;
      void main(){
        float r=dot(footprint,footprint);
        float shade=.56*exp(-21.*r)+.29*(1.-smoothstep(.01,.94,r));
        gl_FragColor=vec4(.005,.006,.0025,shade*strength);
      }`
  });
  return batch(scene,g,material,900,'毛竹 · 竹蔸投影',null,true);
}

export function bambooStand(scene,stems,air) {
  const maps=bambooLeaves(), bounds=new T.Box3(), point=new T.Vector3();
  const damage=vegetationDamage(scene), plantTime=damage.clock;
  const hill=slope();
  const far=batch(scene,hill,distant(air,maps.tree,plantTime),stems.length,'四川竹海 · 层峦');
  for (const [i,s] of stems.entries()) {
    s.kind='bamboo';s.trunk=s.radius+.14;s.crown=s.h*.14;
    s.setFall=fall=>far.setFall(i,fall);
    damage.add(s);
    far.append(s);
    bounds.expandByPoint(point.set(s.x,s.y,s.z));
  }
  far.commit();
  hill.boundingSphere=bounds.clone().expandByScalar(28).getBoundingSphere(new T.Sphere());
  const wood=closeMaterial(air,null,plantTime), leaf=closeMaterial(air,maps.twig,plantTime);
  const close=batch(scene,culm(true),wood.mat,256,'毛竹 · 节与箨环',wood.depth);
  const mid=batch(scene,culm(false),wood.mat,1440,'毛竹 · 长竿',wood.depth);
  const tips=batch(scene,branches(),leaf.mat,1580,'毛竹 · 垂枝与细叶',leaf.depth);
  const roots=rootContact(scene);
  const last=new T.Vector3(Infinity,0,0);
  bounds.expandByScalar(34); bounds.max.y+=22;
  let active=false,revision=damage.revision;
  return eye=>{
    if (last.distanceToSquared(eye)<.36 && revision===damage.revision) return;
    revision=damage.revision;
    last.copy(eye);
    const inside=bounds.containsPoint(eye);
    if (!inside && !active) return;
    active=inside;
    if (inside) for (const s of stems) {
      const x=s.x-eye.x,z=s.z-eye.z;
      if (Math.abs(x)>31 || Math.abs(z)>31) continue;
      const dy=Math.max(0,s.y-eye.y,eye.y-s.y-s.h), d=x*x+z*z+dy*dy;
      if (d>(27.8+3*sin(s.spin))**2)continue;
      if (d<(10.6+1.3*cos(s.spin))**2) close.append(s);
      else mid.append(s);
      if (!s.fall && d<22*22) roots.append(s);
      tips.append(s);
    }
    close.commit(); mid.commit(); tips.commit(); roots.commit();
  };
}
