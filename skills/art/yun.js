import { Color, Vector3 } from 'three';
import { profile } from '../strokes.js';

const { sin,cos,PI,max,min,atan2,exp } = Math, TAU=2*PI;
const V=()=>new Vector3(), C=s=>new Color(s);
const clamp=x=>max(0,min(1,x));
function smooth(t){t=clamp(t);return t*t*(3-2*t)}
const gold=C('#ffbf49'), pale=C('#ffe8a0'), white=C('#fffde1'), brass=C('#b96920');
const jade=C('#3ef4bd'), ice=C('#baffeb'), deep=C('#07585e');
const metal=[C('#602515'),gold,white], glass=[C('#032634'),C('#168f80'),ice];

// A dou is a square measure, splayed at the lip. The section runs from
// the underside of its foot over the rolled lip into a real open cavity.
// Entries are elevation, half-width, reflectance and enamel flag.
const section=[
  [0,0,.09],[0,.204,.45],[.025,.232,.9],[.07,.232,.28],
  [.087,.212,.19],[.116,.255,.95],[.134,.255,.26],
  [.153,.274,.47,1],[.49,.496,.80,1],[.507,.522,.16],
  [.535,.54,.71],[.551,.54,.29],[.564,.573,.89],
  [.593,.573,.38],[.612,.553,1],[.612,.498,.68],
  [.591,.477,.24],[.55,.477,.54,1],[.175,.217,.25,1],[.175,0,.07,1],
];
const contour=[];
for(let face=0;face<4;face++){
  const t=face*PI/2,dx=cos(t),dz=-sin(t);
  for(let j=0;j<10;j++){
    const a=max(0,j-6)*PI/8;
    const x=j<6 ? .84*(j/3-1) : .84+.16*sin(a),z=.84+.16*cos(a);
    contour.push({x:x*dx-z*dz,z:x*dz+z*dx,nx:sin(t+a),nz:cos(t+a)});
  }
}
// Curled gold wires follow the slope of the enamel. Place their ends
// under the gemstone bezel, so that even a close shot has no free ends.
const scroll=[
  [.056,.31],[.115,.344],[.148,.384],[.195,.413],[.249,.418],
  [.285,.4],[.299,.369],[.283,.347],[.252,.346],[.241,.364],
  [.25,.379],[.265,.379],
];
const bezel=[
  [.105,.142,.006,brass],[.096,.133,.023,white],[.084,.119,.027,gold],
  [.076,.112,.024,deep],[.066,.097,.046,jade],[.036,.053,.063,ice],[0,0,.07,white],
];

export default function yun({add,beam,ring,polar,tint,glow,camera,right,up}){
  const a=V(),b=V(),c=V(),d=V(),e=V(),f=V(),tip=V(),base=V(),eye=V(),spark=V();
  const card0=V(),card1=V(),card2=V(),card3=V();
  function light(p,w,h,color,alpha,shape=profile.bloom){
    if(alpha<.004)return;
    card0.copy(p).addScaledVector(right,-w).addScaledVector(up,-h);
    card1.copy(p).addScaledVector(right,w).addScaledVector(up,-h);
    card2.copy(p).addScaledVector(right,w).addScaledVector(up,h);
    card3.copy(p).addScaledVector(right,-w).addScaledVector(up,h);
    glow.quad(card0,card1,card2,card3,color,alpha,alpha,shape);
  }

  const axisX=V(),axisZ=V(),axisY=V(),view=V(),outer=V(),along=V();
  const rows=section.map(()=>contour.map(()=>({p:V(),color:new Color()})));
  // Tint is a transparent, shared batch. Cull the invisible wall ourselves
  // and paint the well first so the far enamel cannot bleed through the lip.
  function shell(first,last,alpha,stride){
    for(let j=first;j<last;j++){
      const low=rows[j],high=rows[j+1];
      for(let i=0;i<low.length;i+=stride){
        const k=(i+stride)%low.length,p=low[i],q=low[k],r=high[k],s=high[i];
        along.subVectors(r.p,p.p);
        outer.subVectors(s.p,q.p).cross(along);
        if(outer.dot(eye.subVectors(camera.position,p.p))>=0)continue;
        tint.gouraud(p.p,q.p,r.p,s.p,p.color,q.color,r.color,s.color,alpha);
      }
    }
  }
  function panel(out,x,y,z){
    return out.copy(base).addScaledVector(along,x).addScaledVector(axisY,y)
      .addScaledVector(outer,.274+(y-.153)*(.222/.337)+z);
  }
  function stone(out,j,theta){
    const band=bezel[j];
    return panel(out,band[0]*cos(theta),.324+band[1]*sin(theta),band[2]);
  }
  const ca=new Color(),cb=new Color();
  function cloisonne(face,alpha,seconds,size,range,compact){
    const t=face*PI/2;
    outer.copy(axisZ).multiplyScalar(cos(t)).addScaledVector(axisX,sin(t));
    along.copy(axisX).multiplyScalar(cos(t)).addScaledVector(axisZ,-sin(t));
    // Offset the plane test from the centre to the actual sloping wall.
    const front=(outer.dot(view)-.659*axisY.dot(view))/size-.173*size/range;
    if(front<=0)return;
    alpha*=smooth(front*5);
    for(let sign=-1;sign<=1;sign+=2){
      panel(a,.056*sign,.31,.003);
      for(let i=1;i<scroll.length;i++){
        const node=scroll[i];
        panel(b,sign*node[0],node[1],.004);
        if(!compact)beam(a,b,.022*size,brass,alpha,alpha,false);
        beam(a,b,(compact ? .017 : .011)*size,i<7?gold:pale,alpha,alpha,false);
        a.copy(b);
      }
      // Small cloisonné leaves below the ruyi curls.
      panel(a,.085*sign,.292,.004);panel(b,.192*sign,.302,.004);
      panel(c,.257*sign,.266,.004);panel(d,.157*sign,.244,.004);
      tint.gouraud(a,b,c,d,brass,pale,gold,brass,alpha);
      beam(a,c,.012*size,deep,alpha,.23*alpha,false);
      panel(a,.207*sign,.164,.004);panel(b,.392*sign,.484,.004);
      beam(a,b,.022*size,gold,alpha,alpha,false);
    }
    const n=compact?8:14,step=compact?2:1;
    const shift=.45*sin(seconds+face);
    for(let j=0;j<bezel.length-1;j+=step){
      stone(a,j,0);stone(d,j+step,0);
      for(let i=1;i<=n;i++){
        const theta=i*TAU/n;
        stone(b,j,theta);stone(c,j+step,theta);
        const k=cos(theta-2.02+shift);
        ca.copy(bezel[j][3]).multiplyScalar(.69+.29*k);
        cb.copy(bezel[j+step][3]).multiplyScalar(.74+.24*k);
        tint.gouraud(a,b,c,d,ca,ca,cb,cb,alpha);
        a.copy(b);d.copy(c);
      }
    }
    panel(spark,-.023,.363,.065);
    const glint=alpha*(.43+.56*cos(3*seconds+face)**8);
    light(spark,.076*size,.021*size,white,glint,profile.glint);
    light(spark,.014*size,.078*size,white,glint,profile.glint);
  }

  function vessel(origin,height,size,yaw,tilt,t,alpha,compact=false){
    base.copy(origin);base.y+=height;
    view.subVectors(camera.position,base);
    const range=view.length(),stride=compact?2:1;
    alpha*=smooth((range-.72)/1.06);
    if(alpha<.004||size<.02)return;
    view.normalize();
    axisX.set(cos(yaw),0,-sin(yaw));
    axisZ.set(sin(yaw)*cos(tilt),sin(tilt),cos(yaw)*cos(tilt));
    axisY.crossVectors(axisZ,axisX);
    const above=view.dot(axisY);
    axisX.multiplyScalar(size);axisY.multiplyScalar(size);axisZ.multiplyScalar(size);
    for(let i=0;i<contour.length;i+=stride){
      const p=contour[i];
      outer.copy(axisX).multiplyScalar(p.nx).addScaledVector(axisZ,p.nz).normalize();
      const facing=view.dot(outer),side=cos(yaw+i*TAU/40-.74);
      const highlight=max(0,.65*facing+.35*side)**9;
      for(let j=0;j<(above>0?rows.length:16);j++){
        const level=section[j],node=rows[j][i],tones=level[3]?glass:metal;
        node.p.copy(base).addScaledVector(axisX,p.x*level[1])
          .addScaledVector(axisY,level[0]).addScaledVector(axisZ,p.z*level[1]);
        const v=clamp(level[2]*(.63+.28*side+.34*highlight));
        node.color.copy(tones[0]).lerp(tones[1],clamp(v*1.42))
          .lerp(tones[2],.89*max(0,(v-.59)/.41));
      }
    }
    if(above>0){
      shell(15,19,alpha,stride);
      // A luminous whirlpool deep in the flared mouth. Hide it as the
      // camera approaches the rim to keep it inside the walls.
      const open=alpha*smooth((above-.14)*2.4);
      if(open>.004){
        const n=compact?26:46;
        for(let i=0;i<=n;i++){
          const q=i/n,r=.356*q,theta=t*3.6+q*TAU*2.4;
          b.copy(base).addScaledVector(axisY,.43+.13*q)
            .addScaledVector(axisX,r*cos(theta)).addScaledVector(axisZ,r*sin(theta));
          if(i)beam(a,b,.033*size,q>.7?gold:jade,open*(1-.57*q));
          a.copy(b);
        }
      }
    }
    shell(0,15,alpha,stride);
    for(let i=0;i<4;i++)cloisonne(i,alpha,t,size,range,compact);
    // The underside and the foot remain visible from a low chase camera.
    if(above<0){
      const strength=alpha*smooth(-above*5);
      for(let i=0;i<8;i++){
        const u=i*PI/4;
        a.copy(base).addScaledVector(axisY,-.004);
        b.copy(a).addScaledVector(axisX,.094*cos(u-.35)).addScaledVector(axisZ,.094*sin(u-.35));
        c.copy(a).addScaledVector(axisX,.18*cos(u)).addScaledVector(axisZ,.18*sin(u));
        d.copy(a).addScaledVector(axisX,.094*cos(u+.35)).addScaledVector(axisZ,.094*sin(u+.35));
        tint.gouraud(a,b,c,d,ice,jade,brass,gold,strength);
      }
    }
    light(base,.45*size,.28*size,jade,.39*alpha);
    tip.copy(base).addScaledVector(axisY,.61);
    light(tip,.88*size,.38*size,gold,.17*alpha);
  }

  // The combat clock owns the whole four seconds, including an early
  // break. Never keep a second, stationary copy at the launch position.
  let duration=4,started;
  function ward(p,time,alpha,remaining){
    if(started===undefined)started=time;
    const t=remaining===undefined?time-started:max(0,duration-remaining);
    const open=smooth(t/.34),close=1-smooth((t-duration+.42)/.42);
    const inhale=.5-.5*cos(t*PI),flutter=sin(t*TAU*1.5)*exp(-5*t);
    const yaw=.66+1.25*open+.63*t+.14*sin(t*PI);
    const height=1.93+.21*open+.09*flutter+.09*inhale+.13*(1-close);
    const size=(.44+.57*open+.14*flutter)*(.42+.58*close);
    eye.copy(p);eye.y+=1.28;
    const visibility=smooth((camera.position.distanceTo(eye)-.49)/1.38);
    const life=alpha*(.04+.96*visibility);
    if(life<=.001)return;
    const facing=atan2(camera.position.x-p.x,camera.position.z-p.z);
    const spread=(.70+.3*open)*(.77+.23*close);
    // A breathing cage of eight leaf-shaped, hollow jade lamellae.
    // A narrow crest moves from the foot to the vessel with each intake.
    for(let i=0;i<8;i++){
      const start=TAU*i/8+t*.46,direction=i%2?1:-1;
      for(let j=0;j<=14;j++){
        const u=j/14,h=height*u+.045*(1-u);
        const arc=sin(PI*u),phi=start+.41*u+.08*direction*arc;
        const r=.146+spread*(1.04+.081*inhale-.11*direction)*arc**.68;
        const width=.314*arc**.79;
        const crest=max(0,cos(5.42*u-PI*t-.18*i))**12;
        const gain=life*(1-.84*smooth((cos(phi-facing)-.40)/.58));
        polar(c,p,phi-width,r,h);polar(d,p,phi+width,r,h);
        if(j){
          tint.quad(a,b,d,c,jade,gain*(.035+.074*crest));
          beam(a,c,.015+.021*crest,jade,gain*(.55+.4*crest));
          beam(b,d,.013+.013*crest,gold,gain*(.43+.51*crest),gain*.54,false);
          if(crest>.53)light(c,.094,.128,ice,crest*gain*.58);
        }
        a.copy(c);b.copy(d);
      }
    }
    // Flecks rise on spirals, accelerating as the funnel narrows.
    for(let i=0;i<30;i++){
      const k=(t*(.56+.12*cos(i*14))+i*.618034)%1;
      const u=k*k,phi=i*2.4+t*.91+2*u;
      const radius=(.94+.18*sin(i*7))*(1-u)+.11;
      const gain=life*sin(k*PI)*(.49-.41*cos(phi-facing));
      polar(e,p,phi,radius,.08+(height-.08)*u);
      polar(f,p,phi-.044,radius+.012,e.y-p.y-.036-.11*u);
      beam(f,e,.02,i%3?jade:pale,0,gain);
      light(e,.06,.078,i%3?ice:gold,.85*gain);
    }
    vessel(p,height,size,yaw,.071*sin(2.3*t)+.18*flutter,t,alpha*visibility);
  }

  // Both flows move *within* the notified annulus. The basin hangs over
  // its far bank, leaving the centre and the player's line of sight open.
  function vortex(zone,heading,cue){
    const {origin,inner,radius}=zone,{age,fade,impact,travel,charge}=cue;
    const width=radius-inner;
    if(width<=.002)return;
    const alpha=fade*smooth(age/.042),lift=.23*charge+.77*travel;
    const spin=age*1.71+.83*travel;
    const middle=(inner+radius)*.5;
    const edge=min(.074,.078*width);
    ring(origin,radius,edge,.084,gold,alpha);
    ring(origin,inner+edge,edge,.084,jade,alpha);
    for(let i=0;i<8;i++){
      const outerBank=i%2===0,sign=outerBank?1:-1;
      const start=TAU*i/8+spin*sign,ink=outerBank?gold:jade;
      for(let j=0;j<=14;j++){
        const u=j/14,crest=sin(PI*u),phi=start+sign*(.86*u+.44*u*u);
        const r=middle+sign*width*(.456-.414*u*u);
        const y=.092+lift*u*(1.56+.43*impact+.24*cos(start));
        const w=min(width*.089,.209)*crest;
        polar(c,origin,phi,r,y);polar(d,origin,phi,r-sign*w,y+.11*crest);
        if(j){
          tint.quad(a,b,d,c,ink,.17*crest*alpha);
          beam(a,c,.025+.076*crest,ink,alpha*(.21+.66*crest));
          if(crest>.76)beam(b,d,.023,white,.46*crest*alpha,.27*crest*alpha,false);
        }
        a.copy(c);b.copy(d);
      }
    }
    const after=max(0,age-cue.delay);
    for(let i=0;i<28;i++){
      const u=clamp(after*(1.47+.13*cos(i*7))),phi=i*2.4+spin*.41;
      const r=middle+width*.43*u*sin(i*31);
      const h=.13+u*(1-u)*(2.4+.94*sin(i*6.2));
      polar(e,origin,phi,r,h);polar(f,origin,phi-.046,r,h-.046);
      beam(f,e,.036,i%2?gold:ice,0,alpha*sin(u*PI));
    }
    polar(spark,origin,heading,middle,0);
    // The second dou is always across the arena. It shares the original
    // silhouette and metalwork, sampling alternate facets around its rim.
    vessel(spark,1.48+.64*lift+.22*impact,min(1,width*.44),-.86-spin,.17*lift,age,alpha,true);
  }
  function cast(skill,from,to,cue,zones){
    if(zones?.length){
      const heading=atan2(from.x-to.x,from.z-to.z)+.44;
      add(cue.duration,()=>vortex(zones[0],heading,cue));
      return;
    }
    duration=skill.duration;started=undefined;
    // Also support isolated cast previews without a combat-owned ward.
    add(cue.duration,()=>{
      if(started!==undefined)return;
      ward(to,cue.age,cue.fade,duration-cue.age);
      started=undefined;
    });
  }
  cast.ward=ward;
  return cast;
}
