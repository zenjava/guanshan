import {
  BufferGeometry, Float32BufferAttribute, Color, DoubleSide, DynamicDrawUsage,
  Matrix4, ShaderMaterial, InstancedMesh, Vector3, Vector4
} from 'three';
import {sourceHeight, targetHeight} from '../accents.js';
import {profile} from '../strokes.js';

const V=()=>new Vector3(), C=hex=>new Color(hex);
const {PI,min,max,sin,cos,exp}=Math, tau=2*PI;
const clamp=t=>min(1,max(0,t)), smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const tipZ=2.23;
const dawn=C('#ff91bf'), dusk=C('#a794ff'), frost=C('#88f1ff'), sun=C('#ffd192'), white=C('#fffadb');
const streams=[[dawn,sun],[dusk,frost]];
const gilt='#ffcf77', amber='#bc642c', silver='#eefaff', dark='#15354d', teal='#19b4c6';

// One forged blank, instanced twice. Z runs from the guard to the point.
// 0 gilt, 1 folded steel, 2 honed edge, 3 enamel, 4 cabochon, 5 silk.
function forge(){
  const points=[],indices=[],colors=[],metal=[],color=new Color();
  function vertex(x,y,z,pigment,kind){
    const i=points.length/3;
    points.push(x,y,z);
    color.set(pigment);colors.push(color.r,color.g,color.b);metal.push(kind);return i;
  }
  function quad(a,b,c,d){indices.push(a,b,c,a,c,d)}
  // A band joining two closed rings. Cyclic indexing avoids a hard seam.
  function lathe(n,rows,pigment,kind=0){
    let base=points.length/3;
    for(let j=0;j<rows.length;j++){
      const [z,x,y]=rows[j];
      for(let i=0;i<n;i++){
        const a=tau*i/n;
        vertex(x*cos(a),y*sin(a),z,typeof pigment==='string'?pigment:pigment[j],kind);
        if(j){
          const k=base+i,l=base+(i+1)%n;
          quad(k-n,l-n,l,k);
        }
      }
      base+=n;
    }
  }
  // Swept round moulding perpendicular to a curve in XZ.
  function wire(n,segments,at,hue,kind=0){
    let base=points.length/3;
    for(let j=0;j<=segments;j++){
      const [x,y,z,r]=at(j/segments),a=at(max(0,j-1)/segments),b=at(min(segments,j+1)/segments);
      const yaw=Math.atan2(b[0]-a[0],b[2]-a[2]);
      for(let i=0;i<n;i++){
        const p=i*tau/n;
        vertex(x+r*cos(yaw)*cos(p),y+r*sin(p),z-r*sin(yaw)*cos(p),hue,kind);
        if(j){
          const k=base+i,l=base+(i+1)%n;
          quad(k-n,l-n,l,k);
        }
      }
      base+=n;
    }
  }
  // Each facet has an independent normal at the fuller and the cutting edge.
  const cross=[[-1,0],[-.859,.32],[-.254,.76],[-.169,.57],[-.062,.86],[0,1],
    [.062,.86],[.169,.57],[.254,.76],[.859,.32],[1,0]];
  const sections=[[-.015,.143,.045],[.154,.136,.039],[.218,.119,.035],[.308,.123,.034],
    [1.12,.102,.032],[1.77,.087,.031],[1.984,.078,.027],[2.116,.049,.017],[tipZ,.0004,.0002]];
  for(const side of [-1,1])for(let j=1;j<cross.length;j++){
    const type=(j===1||j===10)?2:1;
    const shade=[silver,'#97a7c9','#436488','#e2f5ff','#97bed9','#f5fdff','#536980','#adcdeb','#bdd4e2',silver][j-1];
    let pre;
    for(const [z,w,h] of sections){
      const [ax,ay]=cross[j-1],[bx,by]=cross[j];
      const v=vertex(w*ax,h*ay*side,z,shade,type);
      vertex(w*bx,h*by*side,z,shade,type);
      if(pre!==undefined)quad(pre,pre+1,v+1,v);
      pre=v;
    }
  }
  // Seated guard, two pairs of recurved cloud wings and openwork scrolls.
  lathe(20,[[-.116,.065,.057],[-.076,.157,.089],[-.038,.201,.102],[.024,.18,.094],
    [.076,.17,.076],[.115,.153,.06],[.143,.151,.053],[.154,.132,.042]],
    [amber,gilt,amber,gilt,dark,teal,gilt,amber]);
  for(const sign of [-1,1]){
    const wing=(t,k)=>[sign*(.056+.345*t),0,
      .004+.18*t*t-.075*sin(PI*t)+k*sin(PI*t),
      .003+.047*(1-t*t)*(.79+.21*sin(PI*t))];
    wire(10,18,t=>wing(t,.0),gilt);
    wire(10,18,t=>wing(t,.126),amber);
    for(const face of [-1,1]){
      wire(7,18,t=>{const [x,y,z,r]=wing(t,.015);return [x,face*r*.76,z,r*.39]},silver);
      wire(7,18,t=>{const [x,y,z,r]=wing(t,.118);return [x,face*r*.66,z,r*.42]},gilt);
      wire(6,24,t=>{
        const a=1.58*PI*t+.32,r=.065-.051*t;
        return [sign*(.22+r*cos(a)),face*.035,.035+r*sin(a),.007+.006*t];
      },gilt);
      // Feather cuts in the tang, repeated on the reverse.
      for(let i=0;i<4;i++)wire(5,6,t=>[sign*(.024+.055*t),face*(.039-.014*t),
        .20+.051*i+.097*t-.021*sin(t*PI),.0046*sin(PI*t)+.0004],gilt);
    }
  }
  // A translucent-looking stone in a milled gold bezel on each face.
  for(const face of [-1,1]){
    for(let k=0;k<2;k++)wire(8,24,t=>[
      (.107-.017*k)*cos(t*tau),face*(.089+.009*k),.004+(.131-.017*k)*sin(t*tau),.012-k*.004
    ],k?amber:gilt);
    let head=points.length/3;
    for(let j=0;j<=8;j++)for(let i=0;i<20;i++){
      const p=i*tau/20,q=j*PI/16;
      vertex(.085*cos(p)*cos(q),face*(.084+.057*sin(q)),.005+.113*sin(p)*cos(q),teal,4);
      if(j){
        const k=head+20*j+i,l=head+20*j+(i+1)%20;
        quad(k-20,l-20,l,k);
      }
    }
  }
  lathe(16,[[-.625,.055,.055],[-.573,.059,.059],[-.36,.051,.051],[-.135,.056,.056],[-.091,.061,.061]],dark,3);
  // Alternating knotted silk and raised brass bands on the jade grip.
  for(let j=0;j<11;j++){
    const z=-.575+j*.043,r=.058+.006*cos(j*PI*.2),band=j%5===0;
    lathe(12,[[z-.016,r*.88,r*.88],[z,r,r],[z+.017,r*.88,r*.88]],band?gilt:teal,band?0:3);
  }
  lathe(20,[[-.725,.003,.003],[-.707,.06,.06],[-.684,.102,.088],[-.642,.106,.089],
    [-.615,.079,.077],[-.593,.06,.06]], [amber,gilt,amber,gilt,teal,gilt]);
  wire(8,24,t=>[.057*cos(t*tau),0,-.757+.058*sin(t*tau),.014],gilt);
  lathe(14,[[-.924,.033,.033],[-.888,.064,.064],[-.862,.055,.055],[-.833,.042,.042],[-.794,.021,.021]],
    [gilt,teal,teal,gilt,amber]);
  // Separate strands share a fixed root. The free ends are bent on the GPU.
  for(let j=0;j<18;j++){
    const az=j*2.39996,length=.5+.225*(.5+.5*cos(j*7.17));
    wire(5,13,t=>{
      const radius=.017+.072*t+.019*sin(t*5.+az)*t,twist=az+t*.86;
      return [radius*cos(twist),radius*sin(twist),-.912-t*length,.013*(1-.96*t*t)];
    },j%4? '#ffe7e2':gilt,5);
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(points,3));
  g.setAttribute('tint',new Float32BufferAttribute(colors,3));
  g.setAttribute('alloy',new Float32BufferAttribute(metal,1));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

const vertexShader=`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 tint;
attribute float alloy;
uniform vec4 beat;
varying vec3 localP, viewP, N, dye, sunset;
varying float code;
void main(){
  float side=float(gl_InstanceID)*2.0-1.0;
  vec3 p=position;
  sunset=mix(vec3(1.,.145,.39),vec3(.35,.28,1.),.5+.5*side);
  if(alloy>4.5){
    // A wave takes time to reach the end of a silk strand. The impulse
    // at contact travels down the same cord with a smaller recoil.
    float u=clamp((-.91-p.z)/.72,0.,1.);
    float phase=beat.x*24.-u*5.2+side;
    float release=smoothstep(.0,.62,beat.y-.32*u);
    float recoil=exp(-120.*pow(abs(beat.z-.084*u-.028),2.));
    p.x+=(.095*sin(phase)+.107*side*(1.-release)+.13*side*recoil)*u*u;
    p.y+=u*u*(.072*cos(phase*.76)-.31*(1.-release)+.065*recoil);
    p.z+=u*u*(.087*(1.-release)+.032*recoil);
  }
  mat4 frame=modelViewMatrix*instanceMatrix;
  vec4 eye=frame*vec4(p,1.);
  N=mat3(frame)*normal;
  viewP=-eye.xyz;localP=p;dye=tint;code=alloy;
  gl_Position=projectionMatrix*eye;
  #include <logdepthbuf_vertex>
}`;
const fragmentShader=`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec4 beat;
varying vec3 localP, viewP, N, dye, sunset;
varying float code;
void main(){
  float opacity=beat.w*smoothstep(.34,1.26,viewP.z);
  if(opacity<.008)discard;
  #include <logdepthbuf_fragment>
  vec3 norm=normalize(N),V=normalize(viewP);
  if(dot(V,norm)<0.)norm=-norm;
  vec3 R=reflect(-V,norm);
  float rim=pow(1.-clamp(dot(V,norm),0.,1.),2.4);
  float spec=pow(max(0.,dot(R,normalize(vec3(-.64,.64,.36)))),41.);
  float soft=pow(max(0.,1.-abs(R.y-.39)*.75),9.);
  float edge=pow(max(0.,dot(R,normalize(vec3(.8,.31,.65)))),9.);
  float sun=.61+.3*norm.y+.15*norm.x;
  float flash=exp(-8.*abs(beat.z));
  vec3 rgb=dye*(sun+.48*soft+spec+rim*.4)+vec3(1.,.61,.22)*edge*.52;
  if(code>.5&&code<2.5){
    float axial=localP.z,x=abs(localP.x);
    float etch=x*260.+3.3*sin(axial*22.+2.1*cos(17.*x+axial*9.))+axial*24.;
    float hamon=.6+.4*sin(etch);
    float atten=1.-smoothstep(.6,3.2,fwidth(etch));
    float glint=exp(-40.*pow(abs(axial-2.58*beat.y+.12),2.));
    rgb*=1.+(.39*hamon-.195)*atten;
    rgb+=sunset*(.23+.35*rim+.45*flash)+vec3(1.,.91,.74)*(.25*soft+glint*.71);
    if(code>1.5)rgb+=vec3(.73,.72,.68)+sunset*.58;
    rgb+=mix(sunset,vec3(1.),.52)*.48*exp(-165.*x);
  }else if(code>4.5){
    rgb=dye*mix(sunset,vec3(1.,.62,.46),.36)*(.78+.23*norm.y)+sunset*.23;
  }else if(code>3.5){
    rgb=mix(dye,sunset,.61)*(.27+1.47*rim+edge+.48*soft)+vec3(1.,.91,.75)*spec*2.;
    rgb+=vec3(.21,.4,.28)*exp(-1100.*abs(localP.x*localP.z));
  }else if(code<.5){
    rgb+=vec3(1.,.57,.2)*(.14+.12*flash+spec+.27*rim);
  }
  gl_FragColor=vec4(rgb,opacity);
  #include <colorspace_fragment>
}`;

function lineFrame(source,goal,zone,side,index){
  const start=(zone?.origin??source).clone(),end=(zone?.end??goal).clone();
  start.y+=sourceHeight.qiong;end.y+=targetHeight.qiong;
  const z=V().subVectors(end,start),distance=z.length();
  if(distance<.00001)z.set(0,0,1);else z.divideScalar(distance);
  const x=new Vector3(z.z,0,-z.x);
  if(x.lengthSq()<1e-8)x.set(1,0,0);
  x.normalize();
  const y=V().crossVectors(z,x).normalize();
  if(!zone){
    start.addScaledVector(x,.64*side);
    end.addScaledVector(x,.64*side);
  }
  return {start,end,x,y,z,distance,side,index,size:min(2.3,.59+.41*min(1,distance/4)+.015*max(0,distance-10))};
}

export default function qiong({add,beam,tint,glow,camera,right,up,scene,models}){
  let geometry,active=0;
  const copies=[];
  function instance(){
    geometry??=forge();
    const beat=new Vector4();
    const material=new ShaderMaterial({vertexShader,fragmentShader,uniforms:{beat:{value:beat}},
      transparent:true,side:DoubleSide,depthWrite:true,toneMapped:false,fog:false});
    material.forceSinglePass=true;
    const mesh=new InstancedMesh(geometry,material,2);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.name='流霞双剑 · 绯云与青霭';
    mesh.frustumCulled=false;mesh.raycast=()=>{};mesh.renderOrder=10;
    scene.add(mesh);
    return {mesh,beat};
  }
  models.push({id:'qiong',
    reset(){
      for(let i=0;i<active;i++)copies[i].mesh.visible=false;
      active=0;
    },
    dispose(){
      for(const {mesh} of copies){
        mesh.removeFromParent();mesh.material.dispose();mesh.dispose();
      }
      geometry?.dispose();geometry=null;copies.length=active=0;
    }
  });
  const frame=new Matrix4(),dir=V(),wing=V(),lift=V(),cross=V(),nose=V(),guard=V();
  const a=V(),b=V(),c=V(),d=V(),p=V(),q=V(),r=V(),s=V(),line=V(),wave=V();
  const tintA=new Color(),tintB=new Color();
  function light(at,w,h,color,opacity,kernel=profile.bloom){
    if(opacity<.002)return;
    a.copy(at).addScaledVector(right,-w).addScaledVector(up,-h);
    b.copy(at).addScaledVector(right,w).addScaledVector(up,-h);
    c.copy(at).addScaledVector(right,w).addScaledVector(up,h);
    d.copy(at).addScaledVector(right,-w).addScaledVector(up,h);
    glow.quad(a,b,c,d,color,opacity,opacity,kernel);
  }
  function blade(pair,path,cue,f,after,opacity){
    const {x,y,z,start,end,distance,side,index,size}=path;
    const {charge,travel,impact}=cue;
    // The tip reaches the exact warning endpoint at the damage tick.
    // Its derivative is carried past that point, with drag limiting the
    // overrun to a fraction of the steel's length.
    const speed=1.16*distance/max(.01,cue.delay-cue.release);
    const run=max(0,after)*speed,carry=run/(1+run/(1.24*size));
    const open=(1-f)**2,scale=size*(.42+.58*charge);
    nose.lerpVectors(start,end,f).addScaledVector(z,carry)
      .addScaledVector(y,open*size*(.16+.34*charge))
      .addScaledVector(x,side*open*size*(.32*charge-.17));
    opacity*=smooth((camera.position.distanceTo(nose)-.25)/1.11);
    dir.copy(z).addScaledVector(x,-side*open*.66).addScaledVector(y,-open*.38).normalize();
    cross.crossVectors(y,dir).normalize();
    lift.crossVectors(dir,cross);
    const roll=side*(.15+.55*charge+1.59*smooth(travel)+.55*smooth(after/.22));
    wing.copy(cross).multiplyScalar(cos(roll)).addScaledVector(lift,sin(roll));
    lift.crossVectors(dir,wing);
    guard.copy(nose).addScaledVector(dir,-tipZ*scale);
    frame.makeBasis(wing,lift,dir).scale(p.setScalar(scale)).setPosition(guard);
    pair.mesh.setMatrixAt(index,frame);
    const [hue,edge]=streams[index];
    light(nose,.34*scale,.24*scale,hue,opacity*(.44+.24*impact));
    light(nose,.42*scale,.037*scale,white,opacity*.86,profile.glint);
    light(guard,.52*scale,.38*scale,edge,.27*opacity);
    // Edge fire remains bonded to the blade as the guard rolls over.
    for(let sign=-1;sign<=1;sign+=2){
      p.copy(guard).addScaledVector(wing,sign*.119*scale).addScaledVector(dir,.19*scale);
      q.copy(guard).addScaledVector(wing,sign*.085*scale).addScaledVector(dir,1.8*scale);
      beam(p,q,.022*scale,hue,.4*opacity,.91*opacity);
      beam(q,nose,.024*scale,edge,.94*opacity,.72*opacity);
    }
  }

  // Two rippling silk sheets behind each blade. Taper both ends to avoid
  // a flat terminal cap, preserve the empty space separating the two rays.
  function aurora(path,cue,f,after,opacity){
    if(f<.003||opacity<.002)return;
    const {start,end,x,y,side,size,index,distance}=path;
    const [hue,edge]=streams[index],slip=smooth(after/.54);
    const reach=min(1,size*.56),w=reach*(.86+.66*cue.impact);
    const segments=min(54,26+Math.ceil(distance*.31));
    for(let layer=0;layer<2;layer++){
      const phase=layer*1.82+side*.71,turn=side*(cue.age*8.5+phase);
      const weight=opacity*(layer?.52:.89);
      for(let j=0;j<=segments;j++){
        const t=j/segments,k=f*(slip*.71+(1-slip*.71)*t);
        const u=sin(t*PI),amp=u*(.76+.24*sin(6*k+phase)),angle=turn-side*k*(layer?5.94:4.4);
        const flare=.28*cue.impact+.72;
        line.lerpVectors(start,end,k)
          .addScaledVector(y,size*(1-k)**2*.48)
          .addScaledVector(x,side*size*(1-k)**2*.15);
        wave.copy(x).multiplyScalar(cos(angle)).addScaledVector(y,sin(angle));
        p.copy(line).addScaledVector(wave,w*amp*(.48+.31*layer));
        q.copy(p).addScaledVector(wave,w*amp*flare*(.63+.13*layer))
          .addScaledVector(y,.14*amp*cos(11*k+phase));
        const luminous=weight*amp;
        if(j){
          tintA.copy(hue).lerp(edge,.4+.33*cos(turn+4*t));
          tintB.copy(edge).lerp(white,.25+.17*sin(3*t));
          tint.quad(r,p,q,s,tintA,luminous*.42,0);
          glow.quad(r,p,q,s,tintB,luminous*.16,.006*luminous);
          beam(r,p,.027+.041*amp,tintA,.86*luminous,.87*luminous);
          beam(s,q,.016+.014*amp,tintB,.68*luminous,.68*luminous,false);
        }
        r.copy(p);s.copy(q);
      }
    }
    if(after>=0){
      beam(start,end,.021+.034*cue.impact,white,.13*opacity,.8*opacity);
      beam(start,end,.29,hue,.031*opacity,.18*opacity);
    }
  }

  // Faceted splinters inherit their depth from the struck ray. A second
  // caustic opens from its tip without suggesting a circular damage zone.
  function refract(path,cue,after,opacity){
    const {start,end,x,y,z,side,index,size}=path;
    const [hue,edge]=streams[index],t=after;
    const length=min(1.9,size*1.55);
    light(end,1.71*size,.074*size,edge,.86*opacity*cue.impact,profile.glint);
    for(let i=0;i<23;i++){
      const age=t-(i%5)*.012,life=.28+.17*(.5+.5*sin(i*8.91));
      if(age<0||age>life)continue;
      const f=age/life,alpha=opacity*(1-f*f);
      const origin=i%3===0?.2+.7*((.618*i)%1):1;
      const az=i*2.39996+side*.46,spread=length*(.72+.31*cos(i*7.11))*(1-exp(-5.2*age));
      line.lerpVectors(start,end,origin)
        .addScaledVector(z,spread*(.71+.7*cos(9.11*i)))
        .addScaledVector(x,cos(az)*spread)
        .addScaledVector(y,sin(az)*spread+age*(1.34-4.905*age));
      const roll=az+side*age*(9+i%8);
      const radius=size*(.031+.035*(i%4))*(1-f);
      wave.copy(y).multiplyScalar(cos(roll)).addScaledVector(x,sin(roll));
      p.copy(line).addScaledVector(wave,radius);
      q.copy(line).addScaledVector(z,.49*radius);
      r.copy(line).addScaledVector(wave,-.71*radius);
      s.copy(line).addScaledVector(z,-1.76*radius);
      tint.gouraud(p,q,r,s,white,edge,hue,hue,.78*alpha);
      beam(p,q,.018*size,edge,.89*alpha,.19*alpha);
      if(i%4===0)light(line,radius*3.4,radius*2.5,hue,.39*alpha);
    }
  }

  return (skill,from,to,cue,zones)=>{
    const paths=[lineFrame(from,to,zones?.[0],-1,0),lineFrame(from,to,zones?.[1],1,1)];
    add(cue.duration,()=>{
      const {age,travel,fade,delay}=cue,after=age-delay;
      const f=travel*travel*(1.84-.84*travel);
      const body=fade*smooth(age/.047)*(1-smooth((after-.095)/.22));
      let pair;
      if(body>.003){
        pair=copies[active]??=instance();active++;
        pair.mesh.visible=true;
        pair.beat.set(age,travel,after,body);
      }
      for(let i=0;i<paths.length;i++){
        const path=paths[i];
        if(pair)blade(pair,path,cue,f,after,body);
        aurora(path,cue,f,after,fade*(1-smooth((after-.1)/.53)));
        if(after>=0)refract(path,cue,after,fade);
      }
      if(pair)pair.mesh.instanceMatrix.needsUpdate=true;
    });
  };
}
