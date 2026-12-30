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

const {cos,sin,PI}=Math,TAU=2*PI;
const gilt=0xffcf77,antique=0xab582c,azure=0x2eb9b3,pale=0xeaffff;
function dragons({rod,stroke,disc,orb,halo}){
  for(const side of [-1,1]){
    const x=side*6.25;
    // Matched but handed reliefs. The spines follow a helix on the shaft,
    // then the heads turn in towards the central processional path.
    const body=(t,r=.768)=>{
      const a=t*TAU*2.28-.76;
      return [x-side*r*sin(a),.75+7.14*t,gateZ+r*cos(a)];
    };
    stroke(antique,u=>body(u),68,u=>.075+.191*Math.sqrt(u));
    stroke(gilt,u=>body(u,.891),68,u=>.033+.152*Math.sqrt(u));
    for(let i=0;i<40;i++){
      const t=i/40;
      rod(i%3?gilt:azure,body(t,.89),body(t-.018,.991+t*.37),.047+t*.074,false,true);
    }
    const [X,Y,Z]=body(1);
    orb(gilt,X,Y,Z,.73,.49,.541);
    orb(gilt,X-side*.57,Y-.17,Z+.16,.636,.239,.326);
    orb(antique,X-side*.55,Y-.43,Z+.16,.599,.077,.279);
    orb(gilt,X-side*.51,Y-.548,Z+.143,.516,.111,.246);
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){
        rod(i===1?azure:gilt,[X,Y,Z+s*.179],[X+side*(.91+.101*i),Y+.644-i*.502,Z+s*.57],.272,false,true);
      }
      const a=[X+side*.29,Y+.27,Z+s*.284],b=[X+side*.602,Y+.942,Z+s*.38];
      rod(gilt,a,b,.091);rod(gilt,b,[X+side*1.05,Y+1.33,Z+s*.53],.071,false,true);
      rod(gilt,b,[X+side*.512,Y+1.34,Z+s*.495],.06,false,true);
      orb(0x362725,X-side*.337,Y+.097,Z+s*.456,.178,.126,.135);
      orb(pale,X-side*.372,Y+.096,Z+s*.519,.097,.079,.089,true);
      rod(pale,[X-side*.898,Y-.32,Z+s*.354],[X-side*.947,Y-.589,Z+s*.314],.052,false,true);
      stroke(gilt,u=>[X-side*(1.024+u*1.24),Y-.128-.62*sin(PI*u)+.237*u,Z+s*(.292+.387*u)],17,u=>.032*(1.18-u));
    }
    disc(gilt,x,.813,gateZ,1.11,.161);
  }
}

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
  architecture(kit,root);dragons(kit);
  const finish=courtFinish(time),king=dragonKing(root,finish,kit),court=retinue(root,finish);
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
    king(t,who==='king'?audience:null,speech,nod);court(t,who,nod);
  }};
}
