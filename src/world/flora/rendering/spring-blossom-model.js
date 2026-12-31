import * as T from 'three';
import {protectRideView} from '../../../features/rides/rendering/rides-view.js';
import {gustGLSL} from '../../weather/application/weather.js';
import {tiles} from '../../graphics/surfaces.js';
import {randomStream} from '../domain/spring-blossom-plots.js';
import {barkMap,flowerMap} from './spring-blossom-paint.js';
import {peachPetalMap,peachPetalShader} from './spring-peach-flower.js';
import {peachShootAtlas} from './spring-peach-branch.js';
import {peachTree} from './spring-peach-tree.js';
import {distantPeachMap} from './spring-peach-distance.js';
import {cherryUV} from './spring-cherry-branch.js';
import {leafCoverage,leafRelief} from './plant-optics.js';

const {sin,cos,PI}=Math, tau=2*PI;
const v=(...a)=>new T.Vector3(...a), up=v(0,1,0);
const polar=(a,r,y)=>v(cos(a)*r,y,sin(a)*r);
const paint=(rgb,k=1)=>new T.Color(rgb).multiplyScalar(k);
const mix=(a,b,t)=>a.clone().lerp(b,t);
const offset=(p,a,r,h)=>p.clone().add(polar(a,r,h));

export function blossomBuffer(){
  const p=[], c=[], tex=[], index=[],seams=[];
  function put(point,col,u=0,w=0) {
    p.push(point.x,point.y,point.z);c.push(col.r,col.g,col.b);tex.push(u,w);
    return p.length/3-1;
  }
  function done(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
    g.setIndex(index);g.computeVertexNormals();
    if(seams.length){
      const n=g.attributes.normal,a=v(),b=v();
      for(let i=0;i<seams.length;i+=2){
        const start=seams[i],end=seams[i+1];
        a.fromBufferAttribute(n,start).add(b.fromBufferAttribute(n,end)).normalize();
        n.setXYZ(start,a.x,a.y,a.z);n.setXYZ(end,a.x,a.y,a.z);
      }
    }
    return g;
  }
  return {put,index,done,seams};
}

// Parallel-transport a ridged, tapering cross-section through each bend. A
// separate UV seam preserves the direction of the bark on a horizontal limb.
function wood(buf,points,radii,n,tone=1) {
  if(n>=5&&points.length>2) {
    const curve=new T.CatmullRomCurve3(points,false,'centripetal');
    const steps=n>=8?4:2, rings=steps*(points.length-1);
    const profile=[];
    for(let k=0;k<rings;k++){
      const i=Math.floor(k/steps);
      profile.push(T.MathUtils.lerp(radii[i],radii[i+1],(k%steps)/steps));
    }
    profile.push(radii[radii.length-1]);
    points=curve.getPoints(rings);
    radii=profile;
  }
  const phase=points[0].y*13+points[0].x*7;
  const width=buf.peach?T.MathUtils.clamp(radii[0]*8.4,.07,1):T.MathUtils.clamp(radii[0]*6,.05,1);
  const vertical=buf.peach?1.42:.71;
  const age=T.MathUtils.smoothstep(radii[0],.008,.10);
  let normal,arc=0;
  for(let j=0;j<points.length;j++){
    const p=points[j], next=points[Math.min(j+1,points.length-1)],last=points[Math.max(0,j-1)];
    const d=next.clone().sub(last).normalize();
    if(!normal) normal=Math.abs(d.y)<.9?up.clone():v(1,0,0);
    const across=d.clone().cross(normal).normalize();
    normal=across.clone().cross(d);
    arc+=p.distanceTo(last);
    for(let i=0;i<=n;i++){
      const a=tau*i/n, ridge=sin(5*a+phase+.53*arc)+.58*sin(a*3+arc);
      const radius=radii[j]*(1+ridge*.046);
      const q=p.clone().addScaledVector(normal,cos(a)*radius).addScaledVector(across,sin(a)*radius);
      const tint=paint(0xfff4e8,tone*(.95+.08*ridge)*(.63+.37*T.MathUtils.smoothstep(p.y,0,.61)));
      if(buf.peach){
        tint.r*=1.22-.36*age;
        tint.g*=.68+.17*age;
        tint.b*=.73+.21*age;
      }else {
        tint.r*=1.33-.36*age;
        tint.g*=.86+.08*age;
        tint.b*=.78+.24*age;
      }
      const k=buf.put(q,tint,i/n*width+.33*phase,vertical*arc+.18*phase);
      if(i===n){
        buf.seams.push(k-n,k);
        // Seal the tapered ends and roots visible at an open branch crotch.
        if(buf.peach&&n>=4&&j===points.length-1){
          for(let s=k-n+1;s<k-1;s++){
            buf.index.push(k-n,s,s+1);
          }
        }
      }
      if(j&&i)buf.index.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
    }
  }
  return points;
}

// Each fork opens into several bent, twisting sprays anchored to its wood.
// A coarse spray follows the same scaffold and the same growing direction.
function spray(buf,base,tip,width,roll,row,tone,r){
  const d=tip.clone().sub(base),axis=d.clone().normalize();
  width=Math.min(width,d.length()*1.36);
  const across=axis.clone().cross(Math.abs(axis.y)>.97?v(0,0,1):up).normalize().applyAxisAngle(axis,roll);
  const normal=across.clone().cross(axis).normalize();
  const tile=(r()*3)|0, twist=r(-.83,.81), hook=r(-.35,.32);
  const rows=row===0?3:2;
  const blush=sin(3.11*base.x+.87*base.z+roll*2.2);
  const wash=blush<-.5?0xffedf0:blush>.57?0xfff8ed:0xfffaf9;
  for(let j=0;j<=rows;j++){
    const s=j/rows, bend=across.clone().applyAxisAngle(axis,twist*s);
    for(let i=-1;i<=1;i++){
      const h=i*.5*(.59+.56*sin(PI*s)+.093*s+.089*i*cos(roll+5.*s));
      const q=base.clone().addScaledVector(d,s*(1.+.31*i*hook-.117*i*i)).addScaledVector(bend,width*(h+hook*s*(1-s)))
        .addScaledVector(normal,width*((.61+.29*hook)*s*(1-s)-.58*h*h+.1*i*s))
        .addScaledVector(up,-width*(.15*h*h+.08+.047*blush)*s*s);
      const k=buf.put(q,paint(wash,tone*(.58+.46*s-.053*i*i+.061*blush*i)),(tile+.5+.487*i)/3,(2-row+.012+.976*s)/3);
      if(j&&i!==-1)buf.index.push(k-4,k-3,k,k-4,k,k-1);
    }
  }
}

const basePink=[0xca4563,0xbc3255], gold=paint(0xf7ac3b), silk=paint(0xffdfbf);
function flower(buf,centre,axis,rad,cherry,r) {
  const a=axis.clone().cross(Math.abs(axis.y)>.97?v(0,0,1):up).normalize();
  const b=axis.clone().cross(a);
  const tip=paint(cherry?(r()<.55?0xfff8ef:0xffe5eb):(r()<.6?0xffb8c8:0xf98daa));
  const core=paint(basePink[+!cherry]);
  const blush=tip.clone().lerp(core,.27);
  const point=(angle,u,w,h)=>centre.clone().addScaledVector(a,rad*(u*cos(angle)-w*sin(angle)))
    .addScaledVector(b,rad*(u*sin(angle)+w*cos(angle))).addScaledVector(axis,rad*h);
  const phase=r(0,tau);
  for(let j=0;j<5;j++){
    const t=phase+j*tau/5+r(-.06,.06), curl=r(.21,.52);
    // The shallow notch is an actual break in the rim, also in silhouette.
    const petal=(u,w,z,col)=>buf.put(point(t,u,w,z),col,...cherryUV(u,2.23*w,j));
    const mid=petal(.53,.022*sin(t),.136,blush);
    const rim=[petal(0,0,0,core),petal(.32,-.229,.12,blush),petal(.613,-.396,.243,tip),
      petal(.876,-.304,curl,tip),petal(.98,-.089,curl-.037,tip),
      petal(cherry?.874:1.011,.012,curl-.097,tip),petal(1.012,.126,curl-.011,tip),
      petal(.869,.322,curl+.061,tip),petal(.548,.391,.27,blush),petal(.32,.199,.129,blush)];
    for(let i=0;i<rim.length;i++)buf.index.push(mid,rim[i],rim[(i+1)%rim.length]);
  }
  for(let j=0;j<14;j++){
    const t=phase+j*2.39996,h=r(.22,.5),d=r(.15,.39);
    const k=buf.put(point(t,.043,-.022,.01),core);
    buf.put(point(t,.043,.022,.01),core);
    buf.put(point(t,d,0,h),silk);
    buf.put(point(t,d,-.051,h),gold);
    buf.put(point(t,d,.049,h),gold);
    buf.put(point(t,d+.033,0,h+.086),gold);
    buf.index.push(k,k+1,k+2,k+3,k+4,k+5);
  }
}

function leaf(buf,p,a,cherry,r){
  const len=r(.068,.143), side=polar(a+PI/2,len*(cherry?.26:.139),0);
  const base=paint(0x657132),edge=paint(r()<.5?0x93a049:0xadb759);
  const mid=offset(p,a,len*.48,len*.37);
  const k=buf.put(p,base);
  buf.put(mid.clone().add(side),edge);
  buf.put(mid.clone().addScaledVector(up,len*.11),paint(0xb5ab54));
  buf.put(mid.clone().sub(side),base);
  buf.put(offset(p,a,len,len*.41),edge);
  buf.index.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3);
}

// A flowering spur has a stalk per blossom. Cherry flowers hang in loose
// umbels, while peach opens close to the shoot, interspersed with new leaves.
function spur(buf,branch,p,a,cherry,r){
  const q=offset(p,a,r(.26,.48),r(-.17,.22)),m=offset(mix(p,q,.5),a+.85,.076,.052);
  wood(branch,[p,m,q],[.009,.005,.0018],4);
  for(let j=0;j<6;j++){
    const u=r(j/6,(j+1)/6);
    const root=u<.5?mix(p,m,u*2):mix(m,q,u*2-1);
    const side=a+j*2.39996;
    if(j%2===0)leaf(buf,root,side-.36,cherry,r);
    for(let i=0;i<(cherry?3:2);i++){
      const dir=polar(side+i*1.72,r(.73,1.1),r(cherry?-1.16:-.5,.67)).normalize();
      const centre=root.clone().addScaledVector(dir,cherry?r(.032,.066):r(.012,.023));
      wood(branch,[root,centre],[.0021,.003],3,.91);
      flower(buf,centre,dir,r(.018,.029),cherry,r);
    }
  }
}

// Local +X faces into the lane. Mature cherry trees reach across it, their
// scaffold branches turning upwards before sending smaller shoots back down.
// Old peach trees fork lower and have a conspicuously open centre.
function scaffold(cherry,variant){
  const r=randomStream((cherry?214711:128913)+variant*9319);
  const scale=cherry?1.48:1, h=(cherry?1.82:1.03)*r(.88,1.12);
  const lean=r(.08,.29)*scale, bow=r(-.22,.25)*scale;
  const trunk=[v(0,-.66,0),v(0,.03,0),v(-.088,h*.27,bow*.51),
    v(lean*.08,h*.66,bow*.87),v(lean,h,bow),v(lean*.84,h+.34*scale,bow+.15)];
  const limbs=[], count=4+variant%2;
  for(let j=0;j<count;j++){
    const a=(j===0?-.12:j*tau/count)+r(-.28,.25);
    const start=trunk[3+(j%3)], spread=scale*r(1.48,2.04)*(cherry&&j===0?1.13:1);
    const lift=scale*r(1.18,2.03)+(j===0?(cherry?.61:.41):0);
    const bend=r(-.51,.49), end=offset(start,a,spread,lift);
    const path=[start,offset(start,a+bend,.19*spread,.31*lift),offset(start,a+bend*.36,.45*spread,.54*lift),
      offset(start,a-bend*.08,.8*spread,.73*lift),end];
    const forks=[];
    for(let i=0;i<4;i++){
      const base=path[i+1],angle=a+(i%2?1:-1)*r(.56,1.21);
      const reach=scale*r(.59,1.09), rise=scale*r(.32,1.22);
      const tip=offset(base,angle,reach,rise);
      const fork=[base,offset(base,angle+.18,.33*reach,.41*rise),
        offset(base,angle-.065,.72*reach,.65*rise),tip];
      forks.push({fork,angle});
    }
    limbs.push({path,forks,a});
  }
  return {scale,trunk,limbs};
}

export function treeModel(cherry,variant,level) {
  if(!cherry)return peachTree(variant,level,blossomBuffer,wood);
  const r=randomStream(7857+variant*918+level*117);
  const {scale:s,trunk,limbs}=scaffold(cherry,variant);
  const branch=blossomBuffer(),flowers=blossomBuffer(),details=blossomBuffer();
  const near=level===0,far=level===2;
  let joint;
  const radius=cherry?.292:.205;
  wood(branch,trunk,[1.06,1.31,1.02,.88,.75,.43].map(k=>k*radius),[14,7,4][level]);
  if(near)for(let i=0;i<7;i++){
    const a=tau*i/7+r(-.27,.3),p=trunk[1], reach=r(.51,.91)*s, thick=s*r(.54,1.04),turn=r(-.29,.29);
    wood(branch,[trunk[2],offset(p,a,.21*s,r(.088,.18)),offset(p,a+turn,reach*.64,r(-.064,.018)),
      offset(p,a+turn*.7,reach,-.33*s)],[.082*thick,.106*thick,.058*thick,.005],7,.87);
  }
  for(const {path,forks,a} of limbs) {
    wood(branch,path,[.117,.091,.064,.037,.012].map(k=>k*s),[9,5,3][level]);
    for(const {fork,angle} of forks){
      const end=fork[3];
      const trace=far?null:wood(branch,fork,[.043*s,.031*s,.016*s,.006*s],near?5:3);
      // Give the same part of the crown the same maturity and hue at
      // every distance. Advance the old stream to keep its branch layout.
      r();
      const tone=.946+.083*sin(angle*3.1+end.y*1.59)+.06*cos(end.z*.94+end.x*1.9);
      if(far){
        const tip=offset(end,angle,.78*s,.48*s);
        spray(flowers,fork[0],tip,2.04*s,r(-1.14,1.14),2,tone,r);
        // Both fans must start on a retained limb. The higher fork itself
        // has no timber at this distance, so a shoot there would float.
        if(r()<.78){
          const side=angle+(r()<.5?1:-1)*r(.58,1.42);
          spray(flowers,fork[0],offset(end,side,1.03*s,r(-.18,.66)*s),1.72*s,r(-.77,.77),2,tone*.94,r);
        }
        continue;
      }
      const count=near?5:4;
      for(let j=0;j<count;j++){
        const u=(.38+j*.58/count)*(trace.length-1), i=Math.floor(u);
        const base=mix(trace[i],trace[i+1],u-i);
        const b=angle+j*2.39996+r(-.34,.34);
        const shoot=offset(base,b,s*r(.22,.48),s*r(.13,.43));
        if(near)wood(branch,[base,shoot],[.009*s,.0028*s],3);
        for(let k=0;k<(near?3:1);k++){
          const az=b+k*2.095+r(-.31,.31);
          const tip=offset(shoot,az,s*r(.27,.69),s*r(cherry?-.37:-.04,.74));
          const w=near?s*r(.53,.87):s*r(1.03,1.48);
          const joint=near?mix(base,shoot,.73):base;
          if(near&&k===0)wood(branch,[joint,mix(joint,tip,.69)],[.0048*s,.0016*s],3);
          spray(flowers,joint,tip,w,r(-1.31,1.31),level,tone*r(.86,1.11),r);
        }
      }
    }
    if(far){
      spray(flowers,path[2],offset(path[4],a,.33*s,1.13*s),s*2.04,r(-1.4,1.4),2,.98,r);
    }else{
      const p=path[1], angle=a+r(-.59,.55);
      const low=offset(p,angle,.86*s,.13*s),q=offset(low,angle+.32,.31*s,cherry?-.39:.25);
      wood(branch,[p,offset(p,angle-.28,.47*s,.28*s),low,q],[.023*s,.018*s,.013*s,.006*s],near?5:4);
      for(let k=0;k<3;k++){
        const tip=offset(low,angle+(k-1)*1.05,.64*s,r(-.17,.43)*s);
        spray(flowers,low,tip,.45*s,r(-1,1),0,1,r);
      }
      if(near){
        joint??=q;
        spur(details,branch,q,angle,cherry,r);
        spur(details,branch,low,angle-1.22,cherry,r);
      }
    }
  }
  return {joint,parts:[branch.done(),flowers.done(),...(near?[details.done()]:[])]};
}

// Exactly the same branch displacement is used in the camera and in the
// directional shadow map. Petal tips gain a small secondary crosswind motion.
function movingMaterial(air,kind,map,height,observer,cherry){
  const bark=kind===0, spray=kind===1;
  const mask={map,side:T.DoubleSide,alphaTest:spray?.245:0};
  const mat=new T.MeshStandardMaterial({...mask,vertexColors:true,roughness:bark?.94:.81,
    normalMap:bark?tiles['bark-n']??null:null,normalScale:new T.Vector2(.64,.64)});
  const depth=new T.MeshDepthMaterial({...mask,depthPacking:T.RGBADepthPacking});
  if(spray)mat.alphaToCoverage=true;
  for(const m of [mat,depth]){
    m.customProgramCacheKey=()=>'guanshan-spring-'+kind+'-'+(m===depth)+'-'+cherry+'-'+!!observer;
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,air,{treeHeight:{value:height}});
      if(observer)shader.uniforms.peachEye={value:observer};
      shader.vertexShader=gustGLSL+'\nuniform float treeHeight;attribute float springMix;varying float springFade;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`#include <begin_vertex>
          springFade=springMix;
          vec3 wp=(instanceMatrix*vec4(position,1.)).xyz;
          mat3 frame=mat3(instanceMatrix);
          float weight=smoothstep(.08,1.,position.y/treeHeight);
          vec3 sway=flutter(wp,.045*weight,${spray?'.009*fract(uv.y*3.)':'.0'});
          vec3 basisSq=vec3(dot(frame[0],frame[0]),dot(frame[1],frame[1]),dot(frame[2],frame[2]));
          transformed+=transpose(frame)*sway/basisSq;`);
      // The lens follows most of a nearby twig's movement in a close-up.
      // Use the same eye in the shadow pass to avoid sliding contact shadows.
      if(observer)shader.vertexShader='uniform vec3 peachEye;\n'+shader.vertexShader.replace(
        'float weight=smoothstep(.08,1.,position.y/treeHeight);',
        'float weight=smoothstep(.08,1.,position.y/treeHeight)*mix(.073,1.,smoothstep(.22,.78,distance(wp,peachEye)));');
      if(cherry)shader.fragmentShader='varying float springFade;\n'+shader.fragmentShader.replace(
        '#include <alphatest_fragment>',`#include <alphatest_fragment>
          if(springFade<.9999){
            float pixel=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if(springFade<0.?pixel<(-springFade):pixel>=springFade)discard;
          }`);
      if(m===depth)return;
      protectRideView(shader);
      // The detailed low spurs keep their individual petals in macro views.
      // Ease away the larger, layered canopy sprays as the eye passes them.
      if(spray)shader.fragmentShader=shader.fragmentShader.replace(
        '#include <map_fragment>',`#include <map_fragment>
          float nearSpray=smoothstep(.34,1.31,dot(vViewPosition,vViewPosition));
          ${observer?`
          // Thin layers nearly parallel to the eye disappear behind
          // crossing shoots instead of drawing a straight opaque streak.
          float eyeSq=max(dot(vViewPosition,vViewPosition),.001);
          float angle=abs(dot(vViewPosition,vNormal))*inversesqrt(eyeSq);
          diffuseColor.a*=mix(smoothstep(.014,.16,angle),1.,smoothstep(9.,57.,eyeSq));`:''}
          if(nearSpray<.999&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>nearSpray)discard;`);
      shader.fragmentShader='uniform float uWet,uSunPower;uniform vec3 uLight;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          diffuseColor.rgb*=1.-uWet*${bark?'.28':'.12'};`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          roughnessFactor*=1.-.31*uWet;`);
      if(!bark)shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
         vec3 sunDir=(viewMatrix*vec4(uLight,0.)).xyz;
         float through=pow(max(0.,dot(-sunDir,normalize(vViewPosition))),3.);
         float thin=.12+.21*max(0.,dot(-sunDir,normal))+.33*through;
         reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.93,.91)*thin*uSunPower;`);
      if(spray){
        // Light a group of buds as many small surfaces around a bough.
        // This removes the hard triangular highlights of the support sheet.
        shader.vertexShader='varying vec3 crownNormal;\n'+shader.vertexShader.replace(
          'springFade=springMix;',`springFade=springMix;
            vec3 radial=position-vec3(0.,treeHeight*.54,0.);
            radial.y=max(.47,.64*radial.y+.83);
            crownNormal=normalize(mat3(viewMatrix)*mat3(instanceMatrix)*radial);`);
        shader.fragmentShader='varying vec3 crownNormal;\n'+shader.fragmentShader
          .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
            float farBough=smoothstep(5.,42.,length(vViewPosition));
            vec3 branchLight=normalize(crownNormal);
            normal=normalize(mix(normal,branchLight,.39+.426*farBough));
            diffuseColor.rgb*=mix(1.,.923,farBough);`);
        leafCoverage(shader);
      }
      if(!cherry&&!bark&&!spray)peachPetalShader(shader);
      if(cherry&&kind===2){
        // A pale wash of vascular pigment with only a few microns of
        // relief. Mipmaps filter the fine branches as the eye pulls back.
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          vec3 petalFan = texture2D(map, vMapUv).rgb;
          float tissue=step(.5,max(vMapUv.x,vMapUv.y));
          vec3 ink=vec3(1.)-petalFan;
          diffuseColor.rgb*=1.-ink*vec3(.17,.286,.213)*tissue;
          float veinLift=.000021*ink.g*tissue;`);
        leafRelief(shader,'veinLift');
      }
    };
  }
  return {mat,depth};
}
export function treeMaterials(air,cherry,observer){
  const petals=cherry?peachPetalMap():peachShootAtlas(peachPetalMap());
  const height=cherry?6.1:4.21;
  const bark=movingMaterial(air,0,barkMap(cherry),height,observer,cherry);
  const blossoms=movingMaterial(air,2,petals,height,observer,cherry);
  if(cherry)return {parts:[bark,movingMaterial(air,1,flowerMap(),height,observer,cherry),blossoms]};
  return {parts:[bark,blossoms,blossoms],farCanopy:movingMaterial(air,1,distantPeachMap(),height,observer,cherry)};
}
