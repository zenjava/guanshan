import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Mesh, Quaternion,
  ShaderMaterial, Vector3, Vector4 } from 'three';
import { sourceHeight, targetHeight } from '../accents.js';
import { profile } from '../strokes.js';

const {sin,cos,PI,sqrt,max,min,abs} = Math, TAU = PI*2;
const V = () => new Vector3(), sat = x => min(1,max(0,x));
const ease = x => (x=sat(x), x*x*(3-2*x));
const colors = ['#ff5432','#30f4ac','#ffc54d','#ce9aff','#43c5ff'].map(x=>new Color(x));
const pearl = new Color('#fff9df'), honey = new Color('#ffc75a');

// A flame cabochon, a fluted green bamboo cut, a perforated bi, a double
// terminated crystal, and a river pebble. Each has its own connected rings.
// All five share one draw, with one rigid transform per stone.
function carve() {
  const xyz=[], index=[], kind=[], tint=[];
  const sectors=48, rows=28;
  for(let k=0;k<5;k++){
    const first=kind.length;
    const inner=k===2;
    for(let j=0;j<=(inner?rows-1:rows);j++){
      const f=j/rows, t=(f-.5)*PI, h=sin(t), w=cos(t);
      for(let i=0;i<sectors;i++){
        const a=i*TAU/sectors, b=TAU*(i%8-4)/sectors;
        let r,y,x=0,z=1;
        if(k===0){
          r=w*(.88-.31*h)*(1+.057*w*cos(5*a-1.7*h));
          y=h*1.17; x=.14*h*h;
        }else if(k===1){
          r=.81*(1-.25*abs(h)**5)*w**.43*(1+.087*cos(8*a));
          y=1.18*h;
        }else if(inner){
          r=.63+.36*cos(t*2)+.024*cos(8*a);
          y=.36*sin(t*2);
        }else if(k===3){
          r=.787*min(1,(1-abs(h))*2.19)/cos(b);
          y=1.32*h;
        }else{
          r=w*(1+.11*h+.054*w*cos(3*a+.4*h));
          y=.75*h; x=.14*h; z=.89;
        }
        // A single vertex at either pole avoids degenerate bevel normals.
        if(!inner&&(j===0||j===rows)&&i>0)continue;
        if(!inner&&(j===0||j===rows))r=0;
        xyz.push(x+r*cos(a),y,z*r*sin(a));kind.push(k);colors[k].toArray(tint,tint.length);
      }
    }
    const at=(j,i)=>inner?first+(j%rows)*sectors+i%sectors:
      j===0?first:first+1+(j-1)*sectors+(j===rows?0:i%sectors);
    for(let j=0;j<rows;j++)for(let i=0;i<sectors;i++){
      const a=at(j,i),b=at(j+1,i),c=at(j+1,i+1),d=at(j,i+1);
      if(b!==c)index.push(a,b,c);
      if(a!==d)index.push(a,c,d);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('mineral',new Float32BufferAttribute(kind,1));
  geo.setAttribute('hue',new Float32BufferAttribute(tint,3));
  geo.setIndex(index);geo.computeVertexNormals();
  return geo;
}

const vertexShader = `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float mineral;
attribute vec3 hue;
uniform mat4 pose[5];
uniform vec4 state[5];
varying vec3 localP;
varying vec3 shade;
varying vec3 normalV;
varying vec3 eye;
varying vec4 detail;
void main(){
  int k=int(mineral+.5);
  mat4 m=pose[k];
  vec4 p=modelViewMatrix*m*vec4(position,1.);
  eye=-p.xyz;
  normalV=normalMatrix*mat3(m)*normal;
  shade=hue;
  localP=position;
  detail=state[k];
  detail.w*=smoothstep(.26,.95,-p.z);
  gl_Position=projectionMatrix*p;
  #include <logdepthbuf_vertex>
}`;
const fragmentShader = `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 localP;
varying vec3 shade;
varying vec3 normalV;
varying vec3 eye;
varying vec4 detail;
void main(){
  if(detail.w<.009) discard;
  #include <logdepthbuf_fragment>
  vec3 p=localP;
  vec3 n=normalize(normalV), v=normalize(eye), r=reflect(-v,n);
  float phase=detail.x, k=detail.y, crack=detail.z;
  float rim=pow(1.-clamp(dot(n,v),0.,1.),2.3);
  float diffuse=.52+.42*dot(n,normalize(vec3(-.52,.72,.49)));
  float edge=length(fwidth(p));
  // Silk threads, agate striations and gold inclusions are locked to the
  // cut, whereas the long specular reflection glides over the moving stone.
  float stratum=p.y*8.+2.5*p.z+2.8*sin(p.x*2.+k+1.8*p.y)
    +1.24*sin(4.*p.z-3.1*p.y+k)+.27*cos(9.*p.x+3.*p.y);
  float cloudy=.5+.5*cos(stratum);
  float vein=pow(cloudy,16.)*(1.-smoothstep(.05,.23,edge));
  float silk=.5+.5*sin(5.*stratum+3.*p.x+sin(13.*p.z));
  float inner=.5+.5*cos(phase+stratum*.51+2.*dot(n,v));
  vec3 body=shade*(.19+.53*diffuse+.36*cloudy+.2*inner)
    +sqrt(shade)*(.17*inner+.15*vein+.37*rim);
  body+=vec3(.83,.7,.4)*vein*(.18+.52*silk);
  float phi=atan(p.z,p.x+.00001);
  float carving=abs(p.y-.084*sin(5.*phi+k));
  float band=min(abs(carving-.126),abs(carving-.196)*1.42);
  float wire=1.-smoothstep(.011,.025+min(.19,edge)*.4,band);
  wire*=1.-smoothstep(.08,.27,edge);
  body=mix(body,vec3(1.,.52,.084)*(.61+diffuse),wire);
  float highlight=pow(max(dot(r,normalize(vec3(-.5,.72,.8))),0.),49.);
  float gleam=exp2(-21.*abs(r.y-.34))*(.55+.45*r.z);
  body+=vec3(1.,.96,.86)*(highlight*2.4+.7*gleam);
  body+=sqrt(shade)*crack*(.18+1.3*vein+.76*rim);
  gl_FragColor=vec4(body,detail.w);
  #include <colorspace_fragment>
}`;

function makeBatch(scene,geo){
  const pose=Array.from({length:5},()=>new Matrix4());
  const state=Array.from({length:5},()=>new Vector4());
  const mat=new ShaderMaterial({vertexShader,fragmentShader,
    uniforms:{pose:{value:pose},state:{value:state}},transparent:true,depthWrite:true,
    toneMapped:false,fog:false});
  const mesh=new Mesh(geo,mat);
  mesh.frustumCulled=false;mesh.raycast=()=>{};mesh.visible=false;mesh.renderOrder=10;
  mesh.name='五色飞石 · 流纹五玉';scene.add(mesh);
  return {mesh,pose,state,dispose(){mesh.removeFromParent();mat.dispose()}};
}

function flightPlan(from,to,cue,zones){
  const start=from.clone();start.y+=sourceHeight.deng;
  const side=V().set(to.z-from.z,0,from.x-to.x);
  if(side.lengthSq()<1e-6)side.x=1;
  side.normalize();
  return colors.map((hue,k)=>{
    const zone=zones?.[k], pulse=cue.pulses[k]??cue.pulses[0];
    const at=zone?.origin??to, target=at.clone();target.y+=targetHeight.deng;
    const extent=zone?.radius??pulse.radius;
    const hit=pulse.delay, span=max(.001,min(.43,hit*.87));
    const scale=.262+(k===2?.067:k===4?.033:0);
    const axis=V().set(cos(k*2.9),.49,sin(k*2.9)+.3).normalize();
    const distance=start.distanceTo(target);
    const reach=min(1,.19+distance*.145);
    const lift=reach*(1.04+.36*k+(.18+.12*k)*cos(k*PI));
    const fan=reach*(zone?.41:.94)*(k-2);
    return {start,target,extent,side,axis,k,hue,hit,span,scale,lift,fan};
  });
}

// The initial pressure bends each path into its own lane. The guide force
// drops away at the apex. Past it only inertia and gravity move the stone.
// Cubic Hermite on approach matches both position and launch velocity.
function point(out,path,t){
  const {start,target,side,hit,span,lift,fan}=path;
  const x=sat(1+(t-hit)/span), v=1-x;
  const bend=x<.5?x*x*(16-24*x):2*v;
  out.lerpVectors(start,target,x).addScaledVector(side,fan*bend);
  out.y+=lift*bend+4.905*span*span*x*v;
  return out;
}

export default function deng({add,beam,polar,tint,glow,right,up,scene,models}){
  let geo,active=0;
  const batches=[];
  models.push({id:'deng',
    reset(){for(let i=0;i<active;i++)batches[i].mesh.visible=false;active=0},
    dispose(){for(const batch of batches)batch.dispose();geo?.dispose();geo=null;batches.length=active=0}
  });
  const p=V(),a=V(),b=V(),c=V(),d=V(),prev=V(),next=V(),tip=V(),s=V(),spin=new Quaternion();
  function light(at,w,h,tone,alpha,mode=profile.bloom){
    a.copy(at).addScaledVector(right,-w).addScaledVector(up,-h);
    b.copy(at).addScaledVector(right,w).addScaledVector(up,-h);
    c.copy(at).addScaledVector(right,w).addScaledVector(up,h);
    d.copy(at).addScaledVector(right,-w).addScaledVector(up,h);
    glow.quad(a,b,c,d,tone,alpha,alpha,mode);
  }
  function trail(path,time,alpha){
    const {span,hit,hue,k,scale}=path;
    const strength=alpha*(1-ease((time-hit)/.132));
    if(strength<=.002)return;
    const length=min(span*.67,.158);
    point(prev,path,min(time,hit));
    for(let j=1;j<=18;j++){
      const f=j/18,age=time-f*length;
      if(age>=hit)continue;
      point(next,path,age);
      const life=(1-f)*strength;
      beam(prev,next,scale*(.59-.5*f),hue,.79*life,.68*life);
      if(j%3===1){
        tip.copy(next).addScaledVector(path.side,.18*sin(k*2.71+j+age*15)*f);
        tip.y+=.124*cos(j+k)*f;
        light(tip,.105,.105,j%2?hue:pearl,life);
      }
      prev.copy(next);
      if(age<hit-span)break;
    }
  }

  // Each flake has a deterministic ejection velocity. Stop at the local
  // foot plane, allowing one small dissipative rebound, never a second hit.
  function burst(path,t,alpha){
    const {target,extent,k,hue}=path;
    const flash=1-ease(t/.14);
    if(flash>.001){
      light(target,.96,.96,hue,alpha*flash*.76);
      light(target,1.13,.098,pearl,alpha*flash,profile.glint);
    }
    // Five little tongues of reflected light mark the reach of each hit.
    // They stay inside the original circle even on the teacher's narrow row.
    if(t<.196){
      const u=t/.196;
      const radius=extent*(1-.79*(1-u)**3);
      const strength=alpha*(1-u)*(.36+.64*sin(PI*u));
      for(let j=0;j<5;j++){
        const base=(j+.382*k)*TAU/5+.15*u;
        for(let q=0;q<=10;q++){
          const angle=base+(q-5)*.106, peak=sin(PI*q*.1);
          const edge=radius*(.82+.18*peak);
          polar(a,target,angle,edge*(1-.43*peak*(1-u)),.049-targetHeight.deng);
          polar(b,target,angle,edge,.05-targetHeight.deng+.18*peak*strength);
          if(q){
            tint.gouraud(c,d,b,a,hue,pearl,hue,hue,.4*strength);
            beam(d,b,.039,hue,strength*peak,strength*peak);
          }
          c.copy(a);d.copy(b);
        }
      }
    }
    const life=alpha*(1-ease((t-.21)/.395));
    for(let j=0;j<13;j++){
      const turn=k*3.73+j*2.399963;
      const vy=-.41+1.48*sin(j*8.77+k);
      const g=9.81, drop=targetHeight.deng;
      const down=sqrt(vy*vy+2*g*drop);
      const contact=(vy+down)/g,post=t-contact;
      if(post>down*.36/g)continue;
      const y=post>0?post*(.18*down-.5*g*post)-drop:t*(vy-.5*g*t);
      const speed=extent*(.65+.31*cos(j*1.84+k));
      polar(p,target,turn,speed*(t-min(.56,max(0,post))*.68),y+.033);
      const radius=(.038+.029*sin(2.52*j+k))*(.41+.59*life);
      const angle=turn+(.55+j%3)*t*11;
      polar(a,p,angle,radius*1.3,radius*.31);
      polar(b,p,angle+2.14,radius,-radius*.86);
      polar(c,p,angle+4.31,radius*.75,-radius*.76);
      d.copy(p);d.y+=radius*(1.63+.45*sin(angle));
      tint.gouraud(a,b,d,d,hue,hue,pearl,pearl,life);
      tint.gouraud(c,a,d,d,hue,hue,honey,honey,life*.89);
      tint.quad(b,c,d,d,hue,life*.76);
      if(j%3===0&&post<0){
        tip.copy(p);tip.y-=(vy-t*g)*.029;
        tip.x-=sin(turn)*speed*.029;tip.z-=cos(turn)*speed*.029;
        beam(tip,p,.028,hue,0,life);
      }
    }
  }
  return (skill,from,to,cue,zones)=>{
    const paths=flightPlan(from,to,cue,zones);
    add(cue.duration,()=>{
      const age=cue.age;
      if(age>cue.last+.605)return;
      let batch=null;
      if(age<cue.last+.105){
        batch=batches[active]??=makeBatch(scene,geo??=carve());
        active++;
        for(let j=0;j<5;j++)batch.state[j].w=0;
      }
      for(let i=0;i<5;i++){
        const path=paths[i],dt=age-path.hit;
        const alpha=cue.fade*ease((dt+path.span)/min(.053,path.span*.36));
        if(alpha<.002||dt>.605)continue;
        if(batch&&dt<.105){
          const dissolve=ease(max(0,dt)/.105);
          point(p,path,age);
          const radius=path.scale*(.42+.58*alpha)*(1-.96*dissolve);
          s.setScalar(radius);
          spin.setFromAxisAngle(path.axis,i*1.79+age*(8.1+i*.85));
          batch.pose[i].compose(p,spin,s);
          batch.state[i].set(i*3.1+age*7,i,ease((dt+.062)/.062),alpha*(1-dissolve));
          batch.mesh.visible=true;
          light(p,radius*2.51,radius*2.51,path.hue,.49*alpha);
        }
        trail(path,age,alpha);
        if(dt>=0)burst(path,dt,alpha);
      }
    });
  };
}
