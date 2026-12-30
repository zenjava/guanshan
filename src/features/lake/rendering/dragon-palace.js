import * as T from 'three';
import {lake} from '../../../world/water/domain/watershed.js';
import {bedY,gateZ} from '../domain/palace.js';
import {palaceKit} from './palace-kit.js';
import {architecture} from './palace-architecture.js';
import {courtFinish} from './palace-sculpt.js';
import {dragonKing} from './palace-king.js';
import {retinue} from './palace-retinue.js';
import {palaceGarden} from './palace-garden.js';
import {ornament} from './palace-ornament.js';

import {dragonGate} from './palace-gate.js';

const {sin,PI}=Math;
// Thin, additive cones of scattered light over the two beacons. Intensity
// tapers at both ends and across silhouettes, including from within.
function beams(root,time){
  const geo=new T.CylinderGeometry(.77,4.9,29,26,1,true);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{clock:time},
    vertexShader:`
      varying vec2 st; varying float facing;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        st=uv; facing=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 st; varying float facing; uniform float clock;
      void main(){
        float a=sin(st.y*3.14159)*facing;
        float tint=.71+.21*sin(st.x*50.265+st.y*2.1+clock*.419)+.08*sin(st.x*106.81-clock*.33);
        gl_FragColor=vec4(.22,.86,1.,a*a*tint*.107);
      }`,
  });
  for(const s of [-1,1]){
    const m=new T.Mesh(geo,mat);
    m.position.set(s*7.4,14.58,gateZ);m.rotation.z=-s*.19;
    m.name='龙宫 · 水中分光';root.add(m);
  }
}

export function dragonPalace(scene,time){
  const root=new T.Group();
  root.name='五千米龙宫';root.position.set(lake.x,bedY,lake.z);
  const kit=palaceKit(root,time);
  const finish=courtFinish(time);
  architecture(kit,root);dragonGate(root,finish);
  const king=dragonKing(root,finish,kit),court=retinue(root,finish);
  ornament(root,finish,kit);
  const garden=new T.Group();
  root.add(garden);palaceGarden(garden,finish,kit);
  kit.finish();
  beams(root,time);
  const glow=new T.PointLight(0x41ffec,8,9,1.58);
  glow.position.set(1.19,3.9,-10.84);root.add(glow);
  const key=new T.PointLight(0xffdfaf,39,11,1.62);
  key.position.set(-2.65,6.48,-8.89);root.add(key);
  scene.add(root);root.updateMatrixWorld(true);
  function dispose(){
    const owned=new Set();
    root.traverse(o=>{
      if(o.isInstancedMesh)owned.add(o);
      if(o.geometry)owned.add(o.geometry);
      if(o.material){owned.add(o.material);if(o.material.map)owned.add(o.material.map)}
    });
    root.removeFromParent();
    for(const item of owned)item.dispose();
  }
  return {dispose,update(t,audience){
    const who=audience?.person.id,age=audience?t-audience.started:0;
    const line=audience?audience.person.lines[audience.line]:'';
    const duration=line.length*.17;
    let speech=Math.min(1,age*6,Math.max(0,(duration-age)*4));
    if(speech>0){
      const syllable=age/.17,index=Math.floor(syllable);
      for(let i=Math.max(0,index-1);i<Math.min(index+2,line.length);i++){
        if('，。！？'.includes(line[i]))speech*=Math.min(1,Math.abs(i+.5-syllable)**2);
      }
    }
    const nod=age<1.6?sin(PI*age/1.6)**2:0;
    garden.visible=who!=='king'&&who!=='turtle'&&who!=='lady';
    glow.intensity=7.6+1.6*sin(1.4*t);
    king(t,who==='king'?audience:null,speech,nod);court(t,who,nod,speech,age);
  }};
}
