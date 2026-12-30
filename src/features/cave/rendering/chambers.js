import * as T from 'three';
import {kit,painted,randFor,tint} from '../../../world/atlas/rendering/statues/mesh.js';
import {halls,TAU} from '../domain/survey.js';
import {mineral} from './mineral.js';

const {sin,cos,min,max,PI}=Math;
const {lerp}=T.MathUtils;

// A soft shaft of light or a scatter of suspended mist. The tapered
// volume fades at both ends and along its silhouette in view space.
function beam(parent,f,x,z,y,h,dx,dz,r,w,tone,gain){
  const g=new T.CylinderGeometry(1,1,1,32,3,true);
  const m=new T.ShaderMaterial({
    uniforms:{clock:f.tick,ink:{value:new T.Color(tone)},gain:{value:gain},
      radius:{value:new T.Vector2(r,w)},slope:{value:new T.Vector2(dx,dz)}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying float side,height,turn;
      uniform vec2 radius,slope;
      void main(){
        height=position.y+.5;
        vec3 v=position;
        v.xz=v.xz*mix(radius.x,radius.y,height)+(height-.5)*slope;
        vec4 world=modelMatrix*vec4(v,1.);
        side=max(0.,dot(normalize(cameraPosition-world.xyz),normal));
        turn=uv.x;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      uniform float clock,gain;
      uniform vec3 ink;
      varying float side,height,turn;
      void main(){
        float angle=turn*6.2831853;
        float t=.74+.12*sin(7.*angle+clock*.126)+.13*sin(21.*angle+.3*height);
        float glow=smoothstep(.0,.37,height)*(1.-smoothstep(.82,1.,height));
        gl_FragColor=vec4(ink,gain*side*side*glow*t);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const s=new T.Mesh(g,m);
  s.scale.y=h;s.position.set(x,y+h*.5,z);s.frustumCulled=false;
  parent.add(s);
}

function grotto(group,f,world,rng){
  const fringe=kit(),roots=kit();
  for(let i=0;i<86;i++){
    const side=i%2?-1:1;
    const z=-10-rng()*22,x=side*(4.56+3.4*rng());
    const cap=world.vault(x,z);
    const end=i<23?3.6+8*rng():cap-3.11-4.57*rng();
    const a=rng()*TAU;
    const anchor=t=>[x+.44*cos(1.54*t+a)+.081*cos(t*14),lerp(cap+.27,end,t),z+.37*sin(t*2.32+a)];
    const c=tint(0x585433,.61+.67*rng());
    const chain=Array.from({length:8},(_,j)=>anchor(j/7));
    roots.path(chain,.031+rng()*.027,c,4,12);
    for(let j=0;j<13;j++){
      const u=rng();
      const [ox,oy,oz]=anchor(u);
      const yaw=a+Math.PI*j+.35*rng();
      const len=.26+.36*rng(),s=.061+.076*rng();
      const hue=tint(j%3===1?0x76af67:0x9dbe60,.67+.61*rng());
      fringe.sheet(2,4,(q,v)=>{
        const d=(q-.5)*2*s*sin(v*PI),stem=len*v;
        return [ox+d*cos(yaw)+stem*sin(yaw),oy-.42*v*v-.048*Math.abs(q-.5),
          oz-d*sin(yaw)+stem*cos(yaw)];
      },hue);
    }
  }
  roots.make(painted({roughness:.94}),'天窗 · 气根',group);
  fringe.make(painted({roughness:.61}),'天窗 · 石苔藤蔓',group);
  beam(group,f,-4.7,-14.1,.5,24.2,-4.65,-.6,4.96,1.52,0x99ffea,.15);
  beam(group,f,-4.7,-15.1,.5,24.2,-5.4,-.6,2.42,.67,0x90eaff,.16);
  beam(group,f,7.1,-28.8,0,27.2,-7.1,-2.3,5.92,2.7,0xe7fbbd,.074);
}

function terraces(group,f,world,rng,solid){
  const stone=kit();
  for(const side of [-1,1])for(let j=0;j<8;j++){
    const x=side*(6.91+.84*j),z=-16.6-1.24*j;
    const w=.89+.61*rng(),h=.71+(j*.72)**1.3;
    const bottom=world.rock(x,z);
    const tone=j%2?0xff9239:0xffcf78;
    const profile=(u,v)=>{
      const a=u*TAU,r=w*(.79+.25*v+.096*sin(6*a)+.041*cos(20*a)+.038*sin(v*h*12));
      return [x+r*sin(a),lerp(bottom-.41,h,v)+.07*sin(4*a),z+3.15*r*cos(a)];
    };
    stone.sheet(32,12,profile,(u,v)=>tint(tone,.79+.36*v+.21*sin(32*v)));
    stone.sheet(32,3,(u,v)=>{
      const q=profile(u,1);
      return [lerp(q[0],x,v),q[1]-.11*sin(PI*v),lerp(q[2],z,v)];
    },0xffd895);
    solid.push({x,z,r:w*.98,h,y:bottom});
  }
  stone.make(mineral(f,true),'铁染 · 赤色层台',group);
  for(let i=0;i<4;i++)beam(group,f,7.1+i*.72,-14.-1.17*i,1.53,4.7+rng()*2.4,
    .57,.87,.47,3.39,0xff983e,.12);
}

function drapery(group,f,world,rng){
  const art=kit();
  for(const side of [-1,1]){
    for(let j=0;j<5;j++){
      const x=side*(4.58+1.77*j),z=-16.1-3.55*j;
      const top=world.vault(x,z)+3.31,bottom=2.45+2.1*rng();
      const w=4.76+1.34*rng();
      art.sheet(63,16,(u,v)=>{
        const bend=u*TAU*4+.66*v-.21*sin(4*v);
        const y=lerp(bottom+.83*sin(u*TAU)+.47*cos(bend*.5),top,v);
        const r=.46*(1.-.24*v)*cos(bend);
        return [x+side*(r+1.03*v+.34*sin(v*6.3)),y,z+(u-.5)*w+.096*sin(bend)];
      },(u,v)=>tint(j%2===0?0xffe9bc:0xd1f6ff,.81+.41*cos(v*27+u*TAU)+.09*sin(93*v)));
    }
  }
  art.make(mineral(f,true),'垂帘 · 条带状方解石',group);
  beam(group,f,-5.7,-16.3,1.,21,2.4,1.2,3.15,.98,0xe2f7ff,.22);
}

function amethyst(group,f,world,rng,solid){
  const cluster=kit(),points=kit();
  for(const side of [-1,1]){
    for(let j=0;j<17;j++){
      const x=side*(6.9+2.36*rng()),z=-11-rng()*27;
      const h=2.7+9*rng()**1.6,w=.42+.84*rng();
      const y=world.rock(x,z);
      const x1=x+side*(rng()-.38)*h*.46,z1=z+(rng()-.5)*h*.73;
      const a=[x,y-.68,z],b=[x1,y+h,z1],c=[lerp(x,x1,1.15),y+h+w*1.29,lerp(z,z1,1.15)];
      cluster.pole(a,b,w,tint(j%2?0x9b56dc:0x7278fb,.51+.73*rng()),6,w*.84);
      points.pole(b,c,w*.84,tint(0xeeb9ff,.76+.39*rng()),6,.01);
      solid.push({x,z,r:w*.93,h,y});
    }
  }
  cluster.make(painted({metalness:.31,roughness:.18,emissive:0x260b4f,flatShading:true}),'紫水晶 · 六方柱',group);
  points.make(painted({metalness:.23,roughness:.29,emissive:0x662c8a,flatShading:true}),'紫水晶 · 晶尖',group);
  beam(group,f,7.6,-21.3,1.,21,2.4,1.2,4.1,1.23,0xff7ef1,.16);
}

function starlight(group,f,world,rng){
  const p=[],threads=kit();
  for(let j=0;j<650;j++){
    const a=rng()*TAU,d=9+76*rng();
    const x=d*sin(a),z=d*cos(a);
    const y=world.vault(x,z);
    const length=2.85+rng()**2*min(y-6.66,13.5);
    if(j%5===0){
      threads.pole([x,y+.21,z],[x,y-length,z],.013,0x29779a,4);
    }
    for(let k=0;k<7;k++)p.push(x,y-.28-rng()*length,z);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  const m=new T.ShaderMaterial({uniforms:f,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float tick;
      varying float gain;
      void main(){
        float a=sin(dot(position,vec3(7.,13.,5.)));
        float scintillation=.87+.22*sin(tick*.67+a*252.);
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(scintillation*(78.+a*26.)/max(1.,-v.z),1.7,6.);
        gain=(.71+.15*a)*scintillation*(1.-smoothstep(26.,84.,length(v.xyz)));
      }`,
    fragmentShader:`
      varying float gain;
      void main(){
        float a=1.-smoothstep(.06,.5,distance(vec2(.5),gl_PointCoord));
        gl_FragColor=vec4(.18,.71,1.,a*gain);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const stars=new T.Points(g,m);stars.name='星海 · 微光';group.add(stars);
  threads.make(painted({roughness:.69}),'星海 · 泉丝',group);
  beam(group,f,-4.65,-15.7,1.,21,-1.4,1.2,2.13,3.39,0x32d5ff,.12);
  beam(group,f,6.46,-22.2,.36,17.5,1.,1.6,2.56,4.,0x3caeff,.18);
}
export function landmarks(group,f,world,l,solid){
  const rng=randFor(1999+l*447);
  [grotto,terraces,drapery,amethyst,starlight][l](group,f,world,rng,solid);
}
