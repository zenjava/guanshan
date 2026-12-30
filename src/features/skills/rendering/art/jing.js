import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3, Vector4,
} from 'three';
import { profile } from '../strokes.js';

const { PI, sin, cos, max, min, exp, abs }=Math;
const oct=PI/4, tau=2*PI;
const V=()=>new Vector3();
const amber=new Color('#ffbd4a'), ivory=new Color('#fff3c7');
const shade=new Color('#3c1622'), dust=new Color('#c28e4a');
const sat=x=>min(1,max(0,x));
const ease=x=>(x=sat(x),x*x*(3-2*x));
const reach=i=>1.49-.144*i;
const height=i=>.735-.044*i;
const level=i=>.265+i*(.735-.022*(i-1));
const peak=level(7)+.86;

// An open, octagonal timber frame. The roof, bell pivots and gilded edges
// are actual relief so the underside of a falling storey also reads clearly.
function carveTower(){
  const pos=[],paint=[],hinge=[],indices=[];
  const ochre=0x97400f, umber=0x4b1c15, vermilion=0xd34420, lacquer=0x791d17;
  const honey=0xf3a128, gilt=0xffcd58, lip=0xffea98, washed=0xfffbda;
  const verdigris=0x0c5450, jade=0x30a99a, inlay=0x73f5dd;
  const shades=new Map();
  let hx=0,hy=0,hz=0;
  function point(x,y,z,color,light=0){
    let rgb=shades.get(color);
    if(!rgb){rgb=new Color(color);shades.set(color,rgb)}
    pos.push(x,y,z);
    paint.push(rgb.r,rgb.g,rgb.b,light);
    hinge.push(hx,hy,hz);
  }
  function surface(n,m,put){
    const start=pos.length/3;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      put(i,j);
      if(i&&j){
        const k=start+i+j*(n+1);
        indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
      }
    }
  }
  // Each profile row is [height, radius, colour, internal light].
  function turn(x,y,z,n,rows,angle=0){
    surface(n,rows.length-1,(i,j)=>{
      const a=angle+i*tau/n,[h,r,c,e]=rows[j];
      point(x+sin(a)*r,y+h,z+cos(a)*r,c,e);
    });
  }
  function petals(y,r,h,n){
    for(let k=0;k<n;k++){
      const az=tau*k/n;
      surface(4,4,(i,j)=>{
        const v=j/4,u=(i-2)*.5,a=az+u*PI/n*(.22+.85*sin(PI*v));
        const d=r*(.79+.18*v+.117*sin(PI*v)*(1-u*u));
        point(d*sin(a),y+h*(v-.12*u*u),d*cos(a),j===4?lip:i===2?gilt:i%2?honey:ochre);
      });
    }
  }
  turn(0,0,0,8,[
    [0,0,ochre],[0,1.12,umber],[.034,1.19,lip],[.074,1.19,honey],
    [.098,1.04,ochre],[.12,1.03,verdigris],[.194,1.04,jade],
    [.22,1.09,gilt],[.24,1.09,lip],[.266,.94,honey],[.266,0,ochre],
  ]);
  petals(.073,1.105,.153,24);
  // Sunburst engraved on the underside, caught by the camera during descent.
  for(let i=0;i<16;i++){
    const a=i*PI/8;
    surface(2,2,(u,v)=>{
      const d=v===1?.49:v===2?(i%2?.72:.98):.09;
      const phi=a+(u-1)*(v===1?.157:.002);
      point(d*sin(phi),-.008-(u===1?.013:0),d*cos(phi),u===1?lip:honey,.2);
    });
  }
  for(let k=0;k<7;k++){
    const y=level(k),r=reach(k),h=height(k),post=.572*r;
    const attic=k===6?.085:.495*reach(k+1)/r;
    turn(0,y,0,8,[
      [0,.67*r,ochre],[.035*h,.69*r,lip],[.085*h,.69*r,honey],
      [.13*h,post,vermilion],[.13*h,0,umber],
    ]);
    // A faceted lamp in the empty central bay. The pillars and intermediate
    // gold lattice remain opaque, with holes to see the light on both sides.
    turn(0,y,0,12,[
      [.09*h,0,honey],[.18*h,.24*r,vermilion,.38],[.38*h,.32*r,gilt,1],
      [.55*h,.31*r,washed,1],[.69*h,.17*r,0xfa7821,.51],[.82*h,0,ochre],
    ],k*.19);
    turn(0,y,0,8,[
      [.62*h,post,umber],[.66*h,.65*r,gilt],[.71*h,.71*r,verdigris],
      [.75*h,.71*r,inlay,.15],[.77*h,.74*r,honey],
    ]);
    for(let j=0;j<8;j++){
      const a=j*oct,sa=sin(a),ca=cos(a);
      const x=post*sa,z=post*ca,w=.055*r;
      turn(x,y,z,6,[
        [.08*h,w*1.29,ochre],[.16*h,w*1.31,lip],[.202*h,w,gilt],
        [.22*h,w,vermilion],[.55*h,w*.88,lacquer],[.56*h,w*1.08,honey],
        [.61*h,w*1.25,lip],[.749*h,w*1.81,verdigris],
      ],a);
      // A gilded moon arch and two narrow lattice bars on each face.
      const front=a+.5*oct, sx=sin(front),cz=cos(front),wall=post*cos(oct/2);
      surface(12,2,(i,t)=>{
        const angle=i*PI/12,dx=.15*r*cos(angle)*(1+.104*t);
        const depth=wall+(t===1?.022:0)*r;
        point(sx*depth+cz*dx,y+h*(.307+(.254+.042*t)*sin(angle)),cz*depth-sx*dx,
          t===1?lip:ochre,t===1?.09:0);
      });
      for(const sign of [-1,1]){
        const dx=sign*r*.166;
        turn(sx*wall+cz*dx,y,cz*wall-sx*dx,4,[
          [.095*h,.021*r,gilt],[.31*h,.019*r,honey],
        ],front);
      }
      // Corbel under each hip, supporting the projecting soffit.
      surface(3,2,(i,v)=>{
        const lateral=(v-1)*.06*r,d=r*(.57+i*.132);
        point(sa*d+ca*lateral,y+h*(.48+.156*i-.047*abs(v-1)),ca*d-sa*lateral,
          v===1?gilt:i===2?jade:verdigris);
      });
      // Eight corrugated tiles between each pair of hips. The underside
      // follows the same lifted corners as the upper roof for a closed rim.
      const sb=sin(a+oct),cb=cos(a+oct);
      surface(16,9,(i,jj)=>{
        const u=i/16,bend=(2*u-1)**4,v=jj<=5?jj/5:jj<9?1:0;
        const d=r*(attic+(1-attic)*v)*(1+.064*bend*v);
        const edge=.625+.267*bend;
        const h0=1.04-.415*v-.184*v*(1-v)+.267*bend*v*v;
        const up=jj<6?h0+(i%2?.015:-.012):jj===9?.77:edge-.048*(jj-5);
        const tone=jj===0?ochre:jj<5?(i%2?gilt:ochre):jj===5?honey:
          jj===6?lip:jj===7?vermilion:jj===8?gilt:umber;
        point(d*(sa+(sb-sa)*u),y+h*up,d*(ca+(cb-ca)*u),tone,jj===6?.14:0);
      });
      // Swept ridge ending in a raised, pointed finial.
      surface(9,4,(i,t)=>{
        const v=i/9,m=max(0,5*v-4),d=r*(attic+(1.109-attic)*v);
        const w=(t-2)*.016*r*(1-.94*m);
        const top=1.068-.462*v-.186*v*(1-v)+.328*v*v+.155*m*m;
        point(sa*d+ca*w,y+h*(top+.062*(1-abs(t-2))),ca*d-sa*w,
          t===2?lip:t%2?honey:ochre,.092);
      });
      // All vertices of a bell have the same hinge. The vertex shader
      // swings these rigidly, leaving the narrow suspension pin fixed.
      hx=sa*r*1.041;hy=y+.787*h;hz=ca*r*1.041;
      turn(hx,hy,hz,7,[
        [0,.011*r,lip],[-.094*h,.011*r,ochre],[-.12*h,.041*r,gilt],
        [-.205*h,.049*r,honey],[-.24*h,.068*r,lip,.15],[-.252*h,.067*r,ochre],
        [-.244*h,.014*r,umber],[-.289*h,.013*r,vermilion],
        [-.318*h,.021*r,lip,.17],[-.389*h,0,vermilion],
      ],a);
      hx=hy=hz=0;
    }
  }
  const top=level(7);
  turn(0,top,0,16,[
    [0,.075,umber],[.07,.185,gilt],[.15,.128,honey],[.23,.063,lip],
    [.54,.041,gilt],[.59,.085,ochre],[.635,.029,honey],[.682,.097,vermilion,.36],
    [.737,.105,gilt,1],[.811,.05,washed,.98],[.86,0,gilt,.76],
  ]);
  petals(top+.043,.186,.132,12);
  for(let i=0;i<5;i++){
    const r=.148-.016*i;
    turn(0,top+.205+i*.076,0,14,[[0,.036,ochre],[.025,r,honey],[.048,r,lip],[.057,.04,ochre]]);
  }
  const mesh=new BufferGeometry();
  mesh.setAttribute('position',new Float32BufferAttribute(pos,3));
  mesh.setAttribute('pigment',new Float32BufferAttribute(paint,4));
  mesh.setAttribute('hinge',new Float32BufferAttribute(hinge,3));
  mesh.setIndex(indices);
  return mesh;
}

const vertexShader=`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform vec4 beat;
attribute vec3 hinge;
attribute vec4 pigment;
varying vec4 tint;
varying vec3 view;
varying float along;
void main(){
  vec3 p=position;
  if(hinge.y>.0){
    vec3 bias=normalize(vec3(hinge.z,0.,-hinge.x));
    float t=max(0.,beat.x-.016*hinge.y);
    float a=.11*cos(8.*beat.x+hinge.x*3.)+
      .85*sin(t*(16.+1.24*hinge.y))*exp(-4.2*t);
    vec3 d=p-hinge;
    p+=bias*(dot(bias,d)*(cos(a)-1.)-d.y*sin(a));
    p.y+=dot(bias,d)*sin(a)+d.y*(cos(a)-1.);
  }
  vec4 mv=modelViewMatrix*vec4(p,1.);
  view=-mv.xyz;
  along=position.y;
  tint=pigment;
  gl_Position=projectionMatrix*mv;
  #include <logdepthbuf_vertex>
}
`;
const fragmentShader=`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec4 beat;
varying vec4 tint;
varying vec3 view;
varying float along;
void main(){
  // Each short pressure wave climbs the open windows after ground contact.
  vec3 n=normalize(cross(dFdx(view),dFdy(view)));
  vec3 v=normalize(view);
  if(dot(n,v)<0.)n=-n;
  float mask=beat.w*smoothstep(.35,1.32,view.z);
  if(mask<.012)discard;
  #include <logdepthbuf_fragment>
  vec3 r=reflect(-v,n);
  float sun=max(dot(n,normalize(vec3(-.63,.82,.48))),0.);
  float cloud=pow(max(0.,1.-abs(r.y-.4)*.76),10.);
  float glint=pow(max(0.,dot(normalize(vec3(-.71,.5,.49)),r)),27.);
  float rim=pow(1.-clamp(dot(n,v),.0,1.),2.);
  float flare=exp(-abs(beat.x-.057*along)*21.);
  vec3 color=tint.rgb*(.51+.77*sun+.49*cloud+1.67*glint);
  vec3 gold=vec3(1.,.54,.13);
  color+=gold*(.088*rim+.16*flare+.18*beat.y);
  color+=tint.a*mix(gold,vec3(1.,.92,.52),flare)*(.56+1.23*flare+.48*beat.y);
  color+=gold*(1.-beat.z)*.34;
  gl_FragColor=vec4(color,mask);
  #include <colorspace_fragment>
}
`;

// Copies are checked out only while their own track is active. The combined
// geometry is shared between the player, a duel and any transient CS layers.
let template=null,users=0;
function build(scene){
  template??=carveTower();
  users++;
  const beat=new Vector4();
  const mat=new ShaderMaterial({
    uniforms:{beat:{value:beat}},vertexShader,fragmentShader,side:DoubleSide,
    transparent:true,depthWrite:true,toneMapped:false,fog:false,
  });
  mat.forceSinglePass=true;
  const mesh=new Mesh(template,mat);
  mesh.frustumCulled=false;
  mesh.name='玲珑镇塔 · 七重金阙';mesh.renderOrder=10;mesh.raycast=()=>{};
  scene.add(mesh);
  return {mesh,beat,dispose(){
    mesh.removeFromParent();mat.dispose();
    if(!--users){template.dispose();template=null}
  }};
}

export default function jing({add,beam,polar,tint,glow,scene,models,right,up}){
  const a=V(),b=V(),c=V(),d=V(),tip=V(),end=V();
  const copies=[];
  let active=0;
  models.push({
    id:'jing',
    reset(){for(let i=0;i<active;i++)copies[i].mesh.visible=false;active=0},
    dispose(){for(const copy of copies)copy.dispose();copies.length=active=0},
  });
  function gleam(p,w,h,color,alpha,kind=profile.bloom){
    if(alpha<.002)return;
    a.copy(p).addScaledVector(right,-w).addScaledVector(up,-h);
    b.copy(p).addScaledVector(right,w).addScaledVector(up,-h);
    c.copy(p).addScaledVector(right,w).addScaledVector(up,h);
    d.copy(p).addScaledVector(right,-w).addScaledVector(up,h);
    glow.quad(a,b,c,d,color,alpha,alpha,kind);
  }
  // Fractures run to the exact radius of the struck disc or annulus.
  // The second impulse does not send new cracks back into the centre.
  function shock(origin,phase,inner,radius,elapsed,fade,outer){
    if(elapsed<0||elapsed>=.58)return;
    const fadeOut=fade*(1-ease(elapsed/.58));
    const width=radius-inner, front=1-(1-sat(elapsed/.198))**3;
    for(let j=0;j<16;j++){
      const phi=phase+j*PI/8;
      const r0=inner+(outer?.03:.39)*width;
      const size=radius-width*(.07+.056*sin(j*11));
      polar(a,origin,phi,r0,.052);
      for(let m=1;m<=6;m++){
        const u=min(front,m/6);
        const angle=phi+.055*sin(16*u+2*j);
        const dist=r0+(size-r0)*u;
        polar(b,origin,angle,dist,.059);
        const w=(.067-.044*u)*(outer?.91:1);
        beam(a,b,w,amber,.93*fadeOut,.77*fadeOut,true);
        if(m===3&&front>.53){
          polar(c,origin,angle+.126,dist+.19,.058);
          beam(b,c,w*.68,ivory,.81*fadeOut,0,false);
        }
        a.copy(b);
        if(u>=front)break;
      }
      // Each detached chip is thrown from the advancing edge with a
      // finite initial velocity. Stop drawing on contact with the ground.
      for(let k=0;k<3;k++){
        const seed=j*13+k*2,dt=elapsed-.027*k-.014*(1+cos(seed*3.81));
        if(dt<=0)continue;
        const launch=1.26+.75*cos(seed*1.92)+.6*(k===0);
        const y=.079+dt*(launch-4.905*dt);
        if(y<=0)continue;
        const r=min(radius,r0+(.58+.22*k)*dt*width*2);
        const angle=phi+.075*sin(seed*3.44),spin=dt*(15+seed%7)+seed;
        const w=.043+.026*cos(seed*7.13);
        polar(tip,origin,angle,r,y);
        polar(a,tip,spin,w,-.49*w);
        polar(b,tip,spin+2.14,w,.26*w);
        polar(c,tip,spin+4.26,w,-.68*w);
        d.copy(tip);d.y+=w*1.78;
        tint.gouraud(a,b,d,d,shade,dust,k===0?ivory:amber,amber,fadeOut);
        tint.gouraud(b,c,d,d,dust,shade,amber,amber,fadeOut);
        tint.gouraud(c,a,d,d,shade,dust,ivory,ivory,fadeOut);
        if(k===0)gleam(d,w*3,w*2,amber,fadeOut*.63);
      }
    }
  }
  return function cast(skill,from,to,cue,zones){
    const at=zones?.[0]?.origin??to,first=cue.pulses[0],second=cue.pulses[1];
    const radius=zones?.[0]?.radius??first.radius;
    const phase=Math.atan2(from.x-at.x,from.z-at.z)+oct*.47;
    const fullScale=min(1.09,.91*radius/skill.radius);
    add(cue.duration,()=>{
      const {age,charge,travel,impact,fade}=cue;
      const after=age-first.delay, settled=max(0,after);
      const opacity=fade*ease(age/.083);
      if(opacity<.003)return;
      const travel2=travel*travel;
      const bounce=settled<.168?.139*4*(settled/.168)*(1-settled/.168):0;
      const h=.036+3.21*(1-travel2)+.15*sin(PI*charge)+bounce;
      const yaw=phase-.57*(1-travel)**2-.26*(1-charge)+.018*sin(39*settled)*exp(-12*settled);
      const scale=fullScale*(.266+.31*charge+.424*ease(travel))*(.72+.28*fade);
      const copy=copies[active]??=build(scene);
      active++;
      const mesh=copy.mesh;
      mesh.visible=true;mesh.rotation.y=yaw;mesh.position.copy(at);mesh.position.y+=h;
      mesh.scale.setScalar(scale);
      copy.beat.set(after,impact,charge,opacity);
      polar(tip,mesh.position,0,0,scale*(peak-.119));
      gleam(tip,.46,.46,amber,.83*opacity);
      gleam(tip,.67,.069,ivory,.64*opacity,profile.glint);
      // The trailing lines are shed by the corners of the lowest eave.
      // Linger briefly on the way down but stop at the first ground strike.
      if(after<0){
        const length=travel*(1.6+travel*.78);
        const alpha=opacity*.48*ease(travel/.33);
        for(let i=0;i<8;i++){
          const f=yaw+i*oct;
          polar(a,mesh.position,f,1.646*scale,.75*scale);
          polar(b,mesh.position,f-.093,1.69*scale,.75*scale+length);
          beam(a,b,.047,amber,alpha,0);
        }
      }
      for(let i=0;i<7;i++){
        const elapsed=after-.057*level(i);
        const strength=opacity*(.08+.73*exp(-abs(elapsed)*19));
        const ringRadius=.52*scale*reach(i);
        for(let j=0;j<8;j++){
          polar(tip,mesh.position,yaw+(j+.5)*oct,ringRadius,(level(i)+.37*height(i))*scale);
          gleam(tip,ringRadius*.62,ringRadius*.54,amber,strength);
        }
      }
      if(after<0)return;
      shock(at,phase,0,radius,after,opacity,false);
      if(!second)return;
      // Carry the impulse under the surface between the two actual hits.
      // The advancing ridge stops precisely at the inner limit of the echo.
      const dt=age-second.delay, inner=second.inner||0;
      if(dt<0&&inner>0){
        const u=sat(after/(second.delay-first.delay));
        for(let i=0;i<24;i++){
          const phi=phase+i*tau/24;
          const r=1.12*scale+(inner-1.12*scale)*u;
          polar(tip,at,phi,r,.074);
          polar(end,at,phi+.012,r,.085+.15*sin(u*PI)*(.66+.34*cos(i*29)));
          beam(tip,end,.083,amber,opacity*.71,opacity*.21);
        }
      }
      shock(at,phase+PI/16,inner,second.radius,dt,opacity,true);
    });
  };
}
