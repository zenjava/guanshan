import { BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { profile } from '../strokes.js';

const {sin,cos,exp,min,max,PI,sqrt,hypot}=Math;
const V=()=>new Vector3(),Y=new Vector3(0,1,0);
const ember=new Color('#ff9a31'),hot=new Color('#fff2b2'),dust=new Color('#dbae72');
const silt=new Color('#93623f'),dark=new Color('#381c1a');
const sat=x=>max(0,min(1,x));
const ease=x=>(x=sat(x),x*x*(3-2*x));
const seed=i=>{const n=sin(i*93.371+17.15)*31337.92;return n-Math.floor(n)};
const capacity=240;

// A split slab has a sloping bedding plane, two freshly chipped shoulders,
// a proud seam and a smaller, broken crown. The same closed hull doubles
// as a tumbling clast. Per-instance shear keeps adjacent profiles distinct.
function slab(){
  const rim=[[-.8,-.41],[-.28,-.85],[.31,-.82],[.86,-.54],
    [1,.17],[.42,.68],[-.15,.86],[-.74,.6],[-1,.16]];
  const rings=[[-.16,.85,0],[.05,1,.016],[.255,.94,.091],[.316,.82,.08],
    [.377,.9,.075],[.66,.79,.097],[.777,.75,.116],[.92,.47,.102],[.95,.40,.094]];
  const xyz=[],idx=[],n=rim.length;
  for(let i=0;i<rings.length;i++){
    const [y,w,tilt]=rings[i];
    for(let j=0;j<n;j++){
      const [x,z]=rim[j],r=w*(.94+.12*seed(i*17+j));
      const u=tilt*(.67*x-.76*z+.24*(seed(j+18)-.5));
      xyz.push(x*r+y*y*.28,y+u,z*r-y*.24);
      if(!i)continue;
      const a=i*n+j,b=i*n+(j+1)%n;
      idx.push(a-n,a,b,b,b-n,a-n);
    }
  }
  const end=(rings.length-1)*n;
  for(let i=1;i<n-1;i++)idx.push(0,i,i+1,end,end+i+1,end+i);
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));
  g.setIndex(idx);
  return g;
}

// Mineral features live in the original stone, so a fleck of mica rotates
// with a loose chip and stays in the same place while a slab sinks again.
const vertexShader=`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 fault;
varying vec3 stone;
varying vec3 eye;
varying vec4 layer;
void main(){
  vec3 p=position;
  p.xz*=1.+.107*sin(vec2(4.1,3.9)*p.y+fault.xx+3.3*p.zx);
  p.xz+=p.y*vec2(.24*sin(fault.x),.23*cos(fault.x*1.61));
  p.y+=.071*sin(fault.x*3.4+p.x*1.6)*p.z;
  stone=p;
  vec4 rock=instanceMatrix*vec4(p,1.);
  vec4 v=modelViewMatrix*rock;
  eye=-v.xyz;
  layer=vec4(fault.x,fault.y,fault.z*smoothstep(.44,1.33,-v.z),rock.y-fault.w);
  gl_Position=projectionMatrix*v;
  #include <logdepthbuf_vertex>
}`;
const fragmentShader=`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 stone;
varying vec3 eye;
varying vec4 layer;
float grain(vec2 p){
  vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}
float grit(vec2 p) {
  vec2 g=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(grain(g),grain(g+vec2(1,0)),f.x),
    mix(grain(g+vec2(0,1)),grain(g+vec2(1,1)),f.x),f.y);
}
void main(){
  vec3 V=normalize(eye),N=normalize(cross(dFdx(eye),dFdy(eye)));
  if(dot(N,V)<0.)N=-N;
  vec2 p=vec2(stone.x+.48*stone.z,stone.y*1.45-.24*stone.z)+layer.x;
  float worn=grit(p*4.3),sand=grit(p*24.);
  float bed=stone.y-.073*stone.x+.083*stone.z+.027*worn+.008*sand;
  float seam=abs(fract(bed*2.97+layer.x*.6)-.5);
  float edge=max(.002,fwidth(bed)),fine=1.-smoothstep(.006,.054,edge);
  float strat=.5+.5*sin(bed*118.+sin(bed*33.)*3.+layer.x);
  float vein=abs(stone.x*.71+stone.z*.46+stone.y*.46-.31+
    .19*(worn-.5)+.071*(sand-.5)+.18*cos(layer.x));
  float aa=max(.006,fwidth(vein));
  float quartz=1.-smoothstep(.013,.018+aa,vein);
  float fissure=1.-smoothstep(.012,.041+edge*2.,seam);
  if(layer.w<-.028||layer.z<.01)discard;
  #include <logdepthbuf_fragment>
  vec3 sun=normalize(vec3(-.57,.84,.3));
  float lit=max(dot(N,sun),0.);
  float top=smoothstep(.67,.96,stone.y);
  float gloss=pow(max(dot(N,normalize(sun+V)),0.),28.);
  vec3 clay=mix(vec3(.073,.039,.041),vec3(.37,.198,.106),
    .17+.63*worn+.16*cos(16.*bed+layer.x));
  clay*=.88+.23*sand+.13*fine*strat;
  clay+=vec3(.25,.16,.085)*top+vec3(.093,.086,.069)*quartz;
  float contact=smoothstep(-.03,.29,layer.w);
  vec3 col=clay*(.46+.83*lit+.12*N.y)*(.43+.57*contact);
  col+=vec3(.29,.22,.14)*gloss*(.35+quartz);
  col+=vec3(.15,.13,.13)*pow(1.-clamp(dot(V,N),0.,1.),3.);
  float fire=layer.y*(.64+.36*worn);
  col+=fire*vec3(1.,.38,.047)*(.77*(1.-contact)+.47*fissure+1.2*quartz+.19*exp2(-12.*vein));
  col+=fire*quartz*vec3(1.,.74,.28)*.73;
  gl_FragColor=vec4(col,layer.z);
  #include <colorspace_fragment>
}`;

function makeBatch(scene){
  const geometry=slab();
  const vein=new InstancedBufferAttribute(new Float32Array(4*capacity),4).setUsage(DynamicDrawUsage);
  geometry.setAttribute('fault',vein);
  const mat=new ShaderMaterial({vertexShader,fragmentShader,
    side:DoubleSide,transparent:true,depthWrite:true,toneMapped:false,fog:false});
  mat.forceSinglePass=true;
  const mesh=new InstancedMesh(geometry,mat,capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.name='地脉突起 · 金矿断层';
  mesh.frustumCulled=mesh.visible=false;
  mesh.renderOrder=10;
  mesh.raycast=()=>{};
  scene.add(mesh);
  return {mesh,vein,dispose(){
    mesh.removeFromParent();mesh.dispose();geometry.dispose();mat.dispose();
  }};
}

export default function tuxing({add,beam,tint,glow,right,up,scene,models}){
  const batches=[];
  let active=0;
  models.push({id:'tuxing',
    reset(){while(active)batches[--active].mesh.visible=false},
    dispose(){for(const batch of batches)batch.dispose();batches.length=active=0}
  });
  const a=V(),b=V(),c=V(),d=V(),p=V(),axis=V(),scale=V(),rot=new Quaternion();
  const matrix=new Matrix4();
  let n=0,batch;
  function put(id,heat,brightness,ground){
    matrix.compose(p,rot,scale);
    batch.mesh.setMatrixAt(n,matrix);
    batch.vein.setXYZW(n++,id,heat,brightness,ground);
  }
  function card(layer,at,w,h,tone,alpha,shape){
    if(alpha<.004)return;
    a.copy(at).addScaledVector(right,-w).addScaledVector(up,-h);
    b.copy(at).addScaledVector(right,w).addScaledVector(up,-h);
    c.copy(at).addScaledVector(right,w).addScaledVector(up,h);
    d.copy(at).addScaledVector(right,-w).addScaledVector(up,h);
    layer.quad(a,b,c,d,tone,alpha,alpha,shape);
  }
  function shadow(at,w,alpha){
    a.set(at.x-w,at.y+.024,at.z-w);
    b.set(at.x+w,at.y+.024,at.z-w);
    c.set(at.x+w,at.y+.024,at.z+w);
    d.set(at.x-w,at.y+.024,at.z+w);
    tint.quad(a,b,c,d,dark,alpha,alpha,profile.bloom);
  }
  return (skill,from,to,cue,zones)=>{
    const yaw=Math.atan2(to.x-from.x,to.z-from.z);
    const length=hypot(to.x-from.x,to.z-from.z);
    const count=min(32,max(2,Math.ceil(length/1.01)));
    const blocks=[],cracks=[];
    function addCluster(foot,theta,w,h,run,span){
      const i=blocks.length+1;
      blocks.push({foot,theta,w,h,run,seed:i*13.73});
      // Each buried fracture has a core and two tapering splinters.
      for(let side=-1;side<=1;side+=2){
        const heading=theta+side*(1.23+seed(i+side)*.54);
        let last=foot.clone();last.y+=.047;
        for(let k=1;k<=5;k++){
          const turn=heading+.39*(seed(i*12+side*k)-.5);
          const r=span*k*.2;
          const next=V().set(foot.x+sin(turn)*r,foot.y+.052,foot.z+cos(turn)*r);
          cracks.push({from:last,to:next,run:run*.79+k*.036,width:.088-.012*k});
          if(k===3){
            const branch=next.clone();
            branch.x+=.34*span*sin(turn+.92*side);branch.z+=.34*span*cos(turn+.92*side);
            cracks.push({from:next,to:branch,run:run*.79+.15,width:.019});
          }
          last=next;
        }
      }
    }
    if(zones?.length){
      // Three simultaneous hostile circles. Do not connect them into a
      // larger rectangle or hide a safe lane outside the marked footprint.
      for(const zone of zones){
        const at=zone.origin,r=zone.radius;
        addCluster(at,yaw,.39*r,1.92,.7,.87*r);
        for(let j=0;j<4;j++){
          const angle=yaw+j*PI/2+.51;
          const foot=V().set(at.x+sin(angle)*r*.53,at.y,at.z+cos(angle)*r*.53);
          addCluster(foot,angle,r*.24,.79+.65*seed(17+j),.86,.38*r);
        }
      }
    }else{
      // A shallow fan behind the heel makes the near-field hit visible.
      for(let k=-1;k<=1;k++){
        const angle=yaw+PI+k*1.45;
        const foot=V().set(from.x+sin(angle)*.86,from.y,from.z+cos(angle)*.86);
        addCluster(foot,angle,.38,k ? .86 : .44,.07,.84);
      }
      for(let i=0;i<count;i++){
        const u=(i+1)/count;
        const foot=V().lerpVectors(from,to,u),offset=(2*seed(i+5)-1)*.43*(i===count-1?0:1);
        foot.x+=cos(yaw)*offset;foot.z-=sin(yaw)*offset;
        const width=.45+.17*seed(i+31),height=.74+.51*u+.56*seed(i+43)+(i===count-1?.55:0);
        addCluster(foot,yaw+1.01*(seed(i+82)-.5),width,height,u,min(1.57,skill.radius*.86));
        if(i){
          const prev=blocks[blocks.length-2].foot.clone(),end=foot.clone();
          prev.y+=.049;end.y+=.049;
          cracks.push({from:prev,to:end,run:u*.73,width:.078});
        }
      }
    }

    add(cue.duration,()=>{
      const {age,delay,fade}=cue;
      const dt=age-delay;
      const alpha=ease(age/.055)*fade;
      if(alpha<.004)return;
      batch=batches[active]??=makeBatch(scene);
      active++;
      const {mesh,vein}=batch;
      n=0;
      for(const crack of cracks){
        const burn=ease((age/max(.001,delay)-crack.run)*8);
        if(burn<=.001)continue;
        const f=burn*alpha;
        a.lerpVectors(crack.from,crack.to,burn);
        beam(crack.from,a,crack.width*1.9,dark,f,.89*f,false);
        beam(crack.from,a,crack.width,ember,f,.78*f);
        if(dt>-.064&&dt<.19)beam(crack.from,a,crack.width*.42,hot,f*(1-ease(dt/.19)),.31*f,false);
      }
      for(const stone of blocks){
        const {foot,w,h,run,theta,seed:k}=stone;
        // A travelling hairline precedes the heave. Neighbouring strata
        // break free in sequence, but every crest peaks at the damage beat.
        const span=zones?.length ? .118 : .169-.067*run;
        const lift=ease((dt+span)/span);
        const pressure=ease((dt+span+.096)/.091)*(1-lift);
        const settle=ease((dt-.126-.095*run)/.33);
        const rebound=dt>0 ? .052*sin(37*dt)*exp(-9*dt) : 0;
        const amount=(lift+rebound)*(1-settle);
        const heat=alpha*(.34*pressure+lift*(.16+.84*exp(-max(0,dt)*6.1)));
        const x=sin(theta),z=cos(theta);
        if(pressure+lift>.001){
          shadow(foot,w*(1.46+.67*pressure),alpha*(1-settle)*.87);
          p.copy(foot);p.y+=.115;
          card(glow,p,w*1.85,w*.89,ember,.94*heat,profile.bloom);
        }
        if(amount>.002||pressure>.005){
          // Translate each mass through the bed, so the actual bedding and
          // quartz seams rise intact instead of stretching with the motion.
          const heave=h*(1-amount)-.24*pressure*(1-pressure);
          p.copy(foot);p.y-=heave;
          scale.set(w,h,w*(.66+.21*seed(k)));
          rot.setFromAxisAngle(Y,theta);
          put(k,heat,alpha,foot.y);
          const phi=theta+(seed(k+18)>.5?1:-1)*1.62;
          const shoulder=.38+.28*seed(k+8);
          p.set(foot.x+sin(phi)*w*.91,foot.y-heave*shoulder,foot.z+cos(phi)*w*.91);
          scale.set(w*.59,h*shoulder,w*.45);
          rot.setFromAxisAngle(Y,phi);
          put(k+9,heat*.69,alpha,foot.y);
        }
        if(lift<=.001)continue;
        // Four chips leave the joint with angular momentum. Solve for the
        // first floor crossing, retain 27% vertical speed on the rebound,
        // then let friction arrest the roll. One instance stream, at most
        // (32 line + 3 heel) * (2 plates + 4 chips) = 210 solids.
        for(let i=0;i<4;i++){
          const j=k+i*14.39;
          const t=dt+span*.58-.048*seed(j+6);
          if(t<=0)continue;
          const phi=theta+i*1.571+seed(j+13),ox=sin(phi),oz=cos(phi);
          const size=.052+.108*seed(j+2);
          const vy=1.25+2.74*seed(j+3),y0=.18+.21*seed(j+11);
          const touch=(vy+sqrt(vy*vy+19.62*y0))/9.81;
          const later=max(0,t-touch),v2=.27*(9.81*touch-vy);
          const fly=t-later,slide=.13*(1-exp(-later*7));
          const y=later?max(0,later*(v2-4.905*later)):y0+t*(vy-4.905*t);
          const r=w*.63+(fly+slide)*(.69+1.42*seed(j+7));
          p.set(foot.x+r*ox,foot.y+size*.54+y,foot.z+r*oz);
          axis.set(oz,.31,-ox).normalize();
          rot.setFromAxisAngle(axis,j+(fly+slide)*(6+9*seed(j+1)));
          scale.set(size,size*1.27,size*.71);
          put(j+.37,.38*heat,alpha,foot.y);
          if(i%2===0){
            const drift=(1-exp(-4.7*t))*(.59+.26*seed(j+1));
            const cloud=.26+drift*.68;
            const calm=ease(t/.067)*(1-ease(t/.53));
            p.set(foot.x+(w+drift)*ox+.13*x*t,foot.y+.085+.46*drift,
              foot.z+(w+drift)*oz+.13*z*t);
            card(tint,p,cloud*1.38,cloud*.74,i?dust:silt,.54*calm*alpha,profile.smoke);
          }
        }
      }
      mesh.count=n;
      mesh.visible=n>0;
      if(n)mesh.instanceMatrix.needsUpdate=vein.needsUpdate=true;
    });
  };
}
