import * as T from 'three';
import {sculpt,metal} from './palace-sculpt.js';
import {dragonFeatures} from './palace-king-face.js';
import {royalTail} from './palace-king-tail.js';
import {aureole,lotusLamp} from './palace-throne.js';
import {royalRobes} from './palace-king-regalia.js';
const {sin,cos,PI}=Math,TAU=2*PI,S=[-1,1];
const brass=0xe5a44a,gold=0xffd584,copper=0xa4481f,black=0x0c1b26,ink=0x132839,
  teal=0x206f73,azure=0x4bfce4,cinnabar=0xb8382d;

function diadem({oval,band,form,tube,surface}){
  form(black,[[5.526,.583,.453],[5.778,.549,.409],[5.884,.471,.351],[6.052,.42,.286]],36);
  for(const [y,w,d] of [[5.535,.592,.461],[5.77,.568,.424],[6.036,.445,.31]])band(brass,0,y,0,w,d,.025);
  for(let i=-5;i<=5;i++){
    const a=i*.305,x=.575*sin(a),z=.444*cos(a);
    const petal=(u,v)=>[x+.073*sin(TAU*u)*sin(v*PI)**.739,5.552+v*.207,z+.046*cos(u*TAU)*sin(v*PI)];
    surface(gold,10,6,petal,metal);
    oval(i?teal:cinnabar,x,5.659,z+.037,.037,.065,.022,0,metal,8);
    if(i===5)continue;
    tube(brass,Array.from({length:8},(_,j)=>{
      const t=j/7,b=a+.305*t;
      return [.548*sin(b),5.795+.127*sin(PI*t),.425*cos(b)];
    }),.014,metal,5,8);
  }
  // Enamelled finial, with a raised mount spilling over the brow.
  for(const s of S){
    tube(gold,[[0,5.405,.476],[s*.083,5.477,.48],[s*.13,5.531,.466],
      [s*.222,5.519,.416],[s*.332,5.552,.358]],[.009,.019,.023,.014,.003],metal,7,13);
  }
  oval(0x9b2921,0,5.495,.476,.047,.079,.032,0,metal,11);
  // One continuous, gently bowed board with a lacquered underside. The
  // double gilt moulding follows the rim instead of four disconnected rods.
  const power=x=>Math.sign(x)*Math.abs(x)**.316;
  function board(u,r,h){
    const x=r*power(sin(TAU*u)),z=r*power(cos(TAU*u));
    return [.587*x,6.036-.069*z+.034*x*x+h,.774*z];
  }
  surface((u,v,j)=>j===1||j===4?gold:j===2?copper:ink,48,5,
    (u,v)=>board(u,1+.018*sin(PI*v),.132*v),metal);
  for(const h of [0,.132])surface(black,48,2,(u,v)=>board(u,v,h));
  for(let i=-4;i<=4;i++){
    const x=i*.12,y=6.021+.033*(i/4)**2,count=5+Math.floor(Math.abs(i)/2),drop=y-count*.057;
    tube(brass,[[x,y,.778],[x,drop-.045,.797]],.008,metal,5);
    for(let j=0;j<count;j++)oval(j%3===1?gold:0x6bbda6,x,y-.032-j*.057,.788,.023,.027,.022,0,metal,6);
    oval(i?0x76d8c5:cinnabar,x,drop-.023,.799,.026,.046,.027,0,metal,8);
  }
}
function regalHead(root,mat){
  const head=sculpt(),eyes=sculpt(),irises=sculpt(),jaw=sculpt();
  dragonFeatures(head,eyes,irises,jaw);
  diadem(head);
  const skull=head.mesh(root,mat,'澜衡 · 角冠与龙首',[0,4.443,.003]);
  const gaze=eyes.mesh(skull,mat,'眼睑',[0,5.147,.387]);
  const pupils=irises.mesh(gaze,mat,'琥珀瞳',[0,5.147,.387]);
  pupils.position.set(0,0,0);
  const chin=jaw.mesh(skull,mat,'颌骨与银髯',[0,4.709,.327]);
  gaze.position.sub(skull.position);chin.position.sub(skull.position);
  return (t,viewer,breath,speech,nod)=>{
    const blink=(t+1.3)%4.71;
    gaze.scale.y=1-.967*Math.exp(-((blink-.19)**2)/.0046);
    pupils.position.x=.024*(viewer?.yaw||0)+.003*sin(t*1.72);
    pupils.position.y=.014*(viewer?.pitch||0)+.002*sin(t*1.11);
    skull.rotation.y=.067*sin(.59*t)+.046*sin(.91*t)+(viewer?.yaw||0)*.34;
    skull.rotation.x=.043+.018*sin(1.14*t)+(viewer ? .037+.06*nod-.18*viewer.pitch : 0);
    skull.position.y=4.443+breath;
    chin.rotation.x=.008+.008*cos(1.8*t)+(viewer?speech*.047*(1+sin(t*13.8)*.73+sin(t*7.3)*.22):0);
  };
}

// A single translucent shell. The current is evaluated in pearl space,
// while specular spots and edge reflection stay fixed in view space. No
// additional scene render, refraction target or shared material mutation.
function tidePearl(palm,kit){
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{tide:{value:0}},
    vertexShader:`
      varying vec3 vOrb, vShell, vToEye;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vOrb=normalize(position);
        vShell=normalMatrix*normal;
        vToEye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float tide;
      varying vec3 vOrb, vShell, vToEye;
      void main(){
        vec3 n=normalize(vShell),p=normalize(vOrb);
        float mu=clamp(dot(n,normalize(vToEye)),0.,1.);
        float rim=pow(1.-mu,2.7);
        float arc=p.y+.31*sin(3.2*p.x+1.9*p.z)+.14*sin(p.z*6.1-p.x*3.);
        float wave=sin(arc*11.+p.z*2.3+tide*.43);
        float thread=smoothstep(.941,1.,wave)*(.43+.3*p.z);
        float glow=pow(mu,6.)*(.71+.27*sin(arc*4.2));
        vec3 color=mix(vec3(.007,.048,.101),vec3(.029,.343,.338),.5-.45*n.y);
        color+=vec3(.077,.289,.284)*glow+vec3(.137,.342,.232)*thread;
        float swirl=sin(arc*19.+p.x*2.7+p.z*1.8+tide*.579);
        color+=vec3(.29,.536,.484)*rim+vec3(.06,.1,.095)*smoothstep(.88,1.,swirl)*(.7-.3*p.z);
        color+=vec3(.087,.31,.236)*pow(mu,19.)*(.84+.16*sin(tide*1.43));
        color+=vec3(.77,.72,.531)*pow(max(0.,dot(n,normalize(vec3(-.38,.56,.786)))),125.);
        color+=vec3(.134,.214,.198)*pow(max(0.,dot(n,normalize(vec3(.51,-.64,.674)))),26.);
        float transmission=1.-smoothstep(19.,68.,length(vToEye));
        gl_FragColor=vec4(color,(.817+.181*rim)*transmission);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const gem=new T.Mesh(new T.SphereGeometry(.341,31,20),mat);
  gem.name='潮生珠 · 碧潮与金辉';gem.position.set(-.005,.515,.497);
  palm.add(gem);
  kit.halo(0x49d5cd,1.096,3.777,-10.814,1.84,.121);
  return gem;
}
function throne(kit,tail){
  const {block,orb,stroke,halo}=kit,z=-12.69;
  royalTail(tail);
  block(ink,0,2.04,z+.019,2.91,1.53,1.671);
  block(cinnabar,0,2.762,z-.085,2.82,.244,1.612);
  for(const y of [1.33,1.47,2.642,2.873])block(brass,0,y,z-.024,2.977,.061,y>2.7?1.504:1.82);
  // A dark scalloped backing gives the silver whiskers a clean silhouette.
  orb(ink,0,4.098,z-.892,2.071,2.611,.265);
  for(const r of [2.144,2.241,2.456]){
    stroke(r===2.241?azure:brass,u=>[r*sin(TAU*u),4.287+r*cos(TAU*u),z-.893],70,.048,r===2.241);
  }
  aureole(tail);
  for(const s of S){
    const x=s*1.255;
    block(copper,x,2.767,z+.279,.351,.806,1.546);
    block(gold,x,3.097,z+.34,.408,.081,1.748);
    orb(brass,x,2.958,z+1.079,.233,.228,.259);
    orb(azure,x,2.978,z+1.29,.114,.114,.058,true);
    lotusLamp(tail,s*2.297);
    halo(0xff9238,s*2.297,4.276,z+.2,2.183,.7);
  }
}
export function dragonKing(root,mat,kit){
  const king=new T.Group();king.position.set(0,0,-12.69);king.name='澜衡 · 青潭龙王';root.add(king);
  const lower=sculpt(),body=sculpt(),raised=sculpt();
  throne(kit,lower);royalRobes(body,lower,raised);lower.mesh(king,mat,'金浪裳与龙尾');
  const chest=body.mesh(king,mat,'水纹衮服与扶座左手',[0,3.071,0]);
  const palm=raised.mesh(chest,mat,'托珠掌',[1.101,3.258,1.046]);
  palm.position.y-=3.071;
  const head=regalHead(king,mat);
  const gem=tidePearl(palm,kit);
  return (t,viewer,speech,nod)=>{
    const breath=.022*sin(t*1.681);
    chest.scale.y=1+breath/1.391;
    // Lift from the wrist on 潮生珠 and on its reply. Absolute line time
    // also makes a manual skip and a direct route produce the same pose.
    const age=viewer?t-viewer.started:0;
    const beat=viewer?.line===0?2.881:viewer?.line===1?.87:-5;
    const lift=Math.exp(-(((age-beat)/.746)**2));
    palm.rotation.x=-.024-.018*sin(t*1.59)-.232*lift;
    palm.rotation.y=-.117*lift;
    palm.rotation.z=.046*lift+.014*cos(t*1.18);
    gem.position.y=.515+.033*sin(t*1.814)+.037*lift;gem.rotation.y=t*.385;
    gem.material.uniforms.tide.value=t;
    head(t,viewer,breath,speech,nod);
  };
}
