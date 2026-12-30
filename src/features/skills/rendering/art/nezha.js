import { Color, Vector3 } from 'three';
import { sourceHeight, targetHeight } from '../accents.js';
import { profile } from '../strokes.js';

const { sin, cos, min, max, PI, exp } = Math;
const TAU = 2 * PI;
const V = () => new Vector3();
const C = hex => new Color(hex);
const clamp = x => min(1, max(0, x));
function smooth(x) {
  x = clamp(x);
  return x*x*(3-2*x);
}
const soot = C('#56231e'), copper = C('#b65a24'), gilt = C('#ffb439');
const edge = C('#ffe092'), ivory = C('#fffbd8'), hot = C('#ff7123');
const red = C('#c51c17'), rose = C('#ff5435'), wine = C('#771822');
const enamel = C('#cc4027'), ruby = C('#ff3717'), jade = C('#36b9ad');
const wind = C('#fff5bd'), fire = C('#ff791c');

// One relief shared by both wheels. Angles are fixed to the hub. Keep the
// internal windows open all the way through the wheel, including in daylight.
let relief;
function forge() {
  const vertices = [], faces = [];
  function pin(a, r, z, color, roll = 0, gloss = .38) {
    const x = cos(a), y = sin(a);
    const index = vertices.length;
    vertices.push({
      x:r*x, y:r*y, z, color, gloss,
      nx:x*sin(roll), ny:y*sin(roll), nz:cos(roll),
      point:V(), shade:new Color(),
    });
    return index;
  }
  function join(a,b,c,d) {
    faces.push([vertices[a],vertices[b],vertices[c],vertices[d]]);
  }
  function lathe(count, levels) {
    let prev;
    for (const [radius,z,color,roll,gloss] of levels) {
      const row=[];
      for (let i=0; i<count; i++) row.push(pin(TAU*i/count,radius,z,color,roll,gloss));
      if (prev) {
        for (let i=0; i<count; i++) {
          const j=(i+1)%count;
          join(prev[i],prev[j],row[j],row[i]);
        }
      }
      prev=row;
    }
  }

  // Convex copper tread, cinnabar channel and two raised gilded lips.
  // Negative depth only appears on the back edge of the milled openings.
  lathe(48,[
    [.742,-.055,soot,-1.5],[.742,.055,copper,-1.5],
    [.778,.092,edge,-.55],[.817,.061,copper,.42],
    [.925,.061,enamel,0],[.958,.09,edge,-.38],
    [1,.052,gilt,.82],[1,-.052,soot,1.5],
  ]);
  for (let i=0; i<8; i++) {
    const a=i*TAU/8;
    let last;
    // A cupped lotus petal, with a pale raised midrib. Both outer edges
    // terminate inside the rim or the drum, leaving no floating tips.
    for (const [r,bend,w,h] of [
      [.207,-.08,.13,.057],[.338,-.11,.218,.080],[.47,-.071,.24,.094],
      [.585,.006,.195,.087],[.684,.078,.119,.068],[.768,.151,.026,.053],
    ]) {
      const row = [
        pin(a+bend-w,r,.007,wine,-1.1),pin(a+bend-w*.82,r,h*.64,red,-.52),
        pin(a+bend-.017,r,h,rose,-.28), pin(a+bend+.017,r,h,edge,.3),
        pin(a+bend+w*.79,r,h*.5,ruby,.7),pin(a+bend+w,r,.007,copper,1.1),
      ];
      if(last)for(let k=1;k<6;k++)join(last[k-1],last[k],row[k],row[k-1]);
      last=row;
    }
    // Curved flame tooth peeking through the scalloped outer rim.
    last=null;
    for(const [r,angle,w,z] of [
      [.95,.15,.142,.077],[1.034,.166,.104,.079],
      [1.109,.116,.058,.048],[1.17,.005,.002,.013],
    ]) {
      const row=[pin(a+angle-w,r,.018,copper,-.68),pin(a+angle,r,z,edge,-.24),
        pin(a+angle+w,r,.017,hot,.69)];
      if(last)for(let k=1;k<3;k++)join(last[k-1],last[k],row[k],row[k-1]);
      last=row;
    }
    // Brass dome fastener over a blackened oval seat, centered on a spoke.
    const angle=a+.15;
    const crown=pin(angle,.87,.131,ivory,0,.65);
    let outer,inner;
    for(let j=0;j<=8;j++){
      const t=TAU*j/8;
      const b=pin(angle+.081*cos(t),.87+.061*sin(t),.068,soot,.7);
      const c=pin(angle+.061*cos(t),.87+.044*sin(t),.101,gilt,.43*sin(t),.61);
      if(j){
        join(outer,b,c,inner);
        join(inner,c,crown,crown);
      }
      inner=c;outer=b;
    }
  }
  lathe(24,[
    [.265,-.084,soot,1.48],[.265,.089,copper,1.41],
    [.228,.143,edge,.61],[.192,.139,gilt,.14],
    [.169,.12,soot,-.54],[.126,.17,gilt,.78],
    [.109,.174,ruby,.57],[.07,.207,null,.38,.71],[0,.218,ivory,0,.88],
  ]);
  return {vertices,faces};
}

// Freeze the strike points and the unit frame just once per cast. In a
// duel both wheels must traverse the exact criss-cross warning strips.
function track(from,to,cue,zone,index) {
  const origin = (zone?.origin ?? from).clone(), end = (zone?.end ?? to).clone();
  origin.y += sourceHeight.nezha;
  end.y += targetHeight.nezha;
  const front = end.clone().sub(origin);
  const length = front.length();
  if(length<1e-5)front.set(0,0,1);
  else front.multiplyScalar(1/length);
  const side=V().set(front.z,0,-front.x);
  if(side.lengthSq()<1e-6)side.set(1,0,0);
  side.normalize();
  const lift=V().crossVectors(front,side);
  const pulse=cue.pulses[index]??cue.pulses[0], hit=pulse.delay;
  const hold=min(hit*.72,cue.release+(hit-cue.delay)*.63);
  return {
    origin,end,front,side,lift,zone,index,hit,hold,sign:index*2-1,
    span:max(.001,hit-hold),splay:zone?0:min(2.46,.75+length*.145),
    reach:zone?.width??pulse.radius,
  };
}

function path(out,t,w) {
  const u=clamp((t-w.hold)/w.span);
  const k=u*u*(1.72-.72*u);
  const opening=smooth(t/max(.001,w.hold));
  const arc=sin(PI*k), after=max(0,t-w.hit);
  out.lerpVectors(w.origin,w.end,k);
  if(!w.zone) {
    const wing=w.splay*arc+.82*opening*(1-k)**2;
    out.addScaledVector(w.side,w.sign*wing);
    // Glance past the contact point with a little residual angular momentum.
    out.addScaledVector(w.side,-w.sign*.83*(1-exp(-13*after)));
    out.addScaledVector(w.front,.64*(1-exp(-9*after)));
  }
  out.addScaledVector(w.lift,arc*(.57+.27*w.sign)+.13*sin(TAU*k)+after*(2.5-4.905*after));
  return k;
}

// Radians integrated from a smooth acceleration during the wind-up,
// then a constant speed and exponential braking on contact.
function spin(t,w) {
  const a=max(.001,w.hold), h=min(t,a), hit=min(t,w.hit);
  return w.sign*(.37+5*h+7*h*h/a+19*max(0,hit-a)+
    (19/12)*(1-exp(-12*max(0,t-w.hit))));
}

export default function nezha({add,beam,tint,glow,camera,right,up}) {
  const a=V(),b=V(),c=V(),d=V(),p=V(),q=V(),tail=V(),head=V(),pos=V();
  const x=V(),y=V(),z=V(),u=V(),v=V(),sight=V(),half=V();
  const sun=V().set(-.43,.84,.36).normalize();
  const span=(out,s,t,n=0)=>out.copy(pos).addScaledVector(x,s)
    .addScaledVector(y,t).addScaledVector(z,n);

  function body(w,opacity,radius) {
    // Both faces bear the same relief. Show the near face and the thickness
    // of the drilled openings without alpha-sorting a second transparent disc.
    const {vertices,faces}=relief;
    half.addVectors(sun,sight).normalize();
    const dx=u.dot(sun)/radius,dy=v.dot(sun)/radius,dz=z.dot(sun)/radius;
    const hx=u.dot(half)/radius,hy=v.dot(half)/radius,hz=z.dot(half)/radius;
    for(let i=0;i<vertices.length;i++){
      const r=vertices[i],{point,shade,nx,ny,nz}=r;
      point.copy(pos).addScaledVector(u,r.x).addScaledVector(v,r.y).addScaledVector(z,r.z);
      const diffuse=max(0,dx*nx+dy*ny+dz*nz);
      const glint=max(0,hx*nx+hy*ny+hz*nz)**18;
      shade.copy(r.color??(w.index?ruby:jade)).multiplyScalar(.79+.54*diffuse)
        .lerp(ivory,min(.9,r.gloss*glint));
    }
    for(let i=0;i<faces.length;i++){
      const f=faces[i],l=f[0],m=f[1],n=f[2],o=f[3];
      tint.gouraud(l.point,m.point,n.point,o.point,l.shade,m.shade,n.shade,o.shade,opacity);
    }
  }

  // Wake sampling uses simulation time, so the ribbons and flicker freeze
  // with their respective wheels and still meet the launch hand in a replay.
  function wake(w,t,opacity) {
    const past=min(.17,t);
    if(past<.005)return;
    for(let n=0;n<2;n++){
      for(let i=0;i<=18;i++){
        const k=i/18,age=t-past*(1-k),phase=spin(age,w)+n*PI+.55;
        path(head,age,w);
        const r=(.24+.47*k)*smooth(age/.078);
        const dx=cos(phase),dy=sin(phase);
        p.copy(head).addScaledVector(w.side,r*dx).addScaledVector(w.lift,r*dy);
        q.copy(head).addScaledVector(w.side,(r-.205*k)*dx).addScaledVector(w.lift,(r-.205*k)*dy);
        if(i){
          const alpha=opacity*k*k;
          tint.quad(a,p,q,b,n?red:hot,.57*alpha,.08*alpha);
          beam(a,p,k*.038,n?gilt:ivory,.66*alpha,.71*alpha);
        }
        a.copy(p);b.copy(q);
      }
    }
  }

  function flames(w,t,angle,opacity,k) {
    const hue=w.index?fire:wind;
    for(let i=0;i<8;i++){
      const start=angle+w.sign*(i*PI*.25+.12);
      const length=.45+.115*sin(i*9.71+24*t)+.21*k;
      for(let j=0;j<=8;j++){
        const f=j/8,bend=sin(PI*f);
        const phi=start-w.sign*(.47*f+.28*f*f)*length;
        const r=1.035+length*(.13*bend+.53*f)+.036*f*sin(5*i+12*f-27*t);
        const halfWidth=.079*(1-f)*(1+.91*bend);
        const depth=.035+.12*f*cos(7*f-16*t+i);
        span(p,(r-halfWidth)*cos(phi), (r-halfWidth)*sin(phi),depth);
        span(q,(r+halfWidth)*cos(phi), (r+halfWidth)*sin(phi),depth);
        p.y+=.078*f*f;q.y+=.078*f*f;
        if(j){
          const alpha=opacity*(1-f*.91);
          tint.quad(a,b,q,p,j<3?gilt:hot,alpha,max(0,alpha-.11));
          beam(a,p,.034*(1-f*f),j<5?ivory:hue,alpha,.8*alpha);
        }
        a.copy(p);b.copy(q);
      }
      // Each hot fleck peels off along the tangent of its own moving tooth.
      const f=(t*4.1+i*.617)%1, phi=start-w.sign*.81*f;
      const r=1.14+.47*f;
      span(p,r*cos(phi),r*sin(phi),.08);
      span(q,r*cos(phi-.086*w.sign),r*sin(phi-.086*w.sign),.08);
      p.y+=.23*f*f;q.y+=.23*f*f;
      beam(p,q,.023,hue,opacity*sin(f*PI),0);
    }
  }

  function wheel(w,t,opacity) {
    const k=path(pos,t,w),after=max(0,t-w.hit);
    const alpha=opacity*(1-smooth(after/.26))*smooth((camera.position.distanceTo(pos)-.27)/1.25);
    if(alpha<.002)return;
    const radius=(.28+.38*smooth(t/.105)+.11*k)*(1-.78*smooth(after/.28));
    const bank=w.sign*(.36+.31*sin(k*PI)+.24*k-.53*smooth(after/.21));
    const nod=w.sign*(.12+.21*sin(k*TAU))+.41*smooth(after/.21);
    x.copy(w.side).multiplyScalar(cos(bank)).addScaledVector(w.front,sin(bank));
    z.crossVectors(x,w.lift);
    y.copy(w.lift).multiplyScalar(cos(nod)).addScaledVector(z,sin(nod));
    z.crossVectors(x,y);
    sight.subVectors(camera.position,pos).normalize();
    if(z.dot(sight)<0)z.negate();
    const angle=spin(t,w);
    // Reverse the chirality of the stamped blades on the counter-rotating wheel.
    u.copy(x).multiplyScalar(cos(angle)).addScaledVector(y,sin(angle)).multiplyScalar(radius);
    v.copy(y).multiplyScalar(cos(angle)).addScaledVector(x,-sin(angle)).multiplyScalar(radius*w.sign);
    wake(w,t,alpha);
    x.multiplyScalar(radius);y.multiplyScalar(radius);z.multiplyScalar(radius);
    flames(w,t,angle,alpha,k);
    body(w,alpha,radius);
    span(p,0,0,.22);
    const flare=radius*(.45+.13*cos(angle*2));
    a.copy(p).addScaledVector(right,-flare).addScaledVector(up,-.083);
    b.copy(p).addScaledVector(right,flare).addScaledVector(up,-.083);
    c.copy(p).addScaledVector(right,flare).addScaledVector(up,.083);
    d.copy(p).addScaledVector(right,-flare).addScaledVector(up,.083);
    glow.quad(a,b,c,d,edge,alpha*.74,alpha*.74,profile.glint);
  }

  function impact(w,t,opacity) {
    if(t<0||t>=.62)return;
    const fade=opacity*(1-smooth(t/.62)),reach=w.reach;
    if(w.zone){
      // The NPC hits a strip once. Trace its length at that instant rather
      // than painting damage discs beyond the ends of the warning.
      const strength=fade*(1-smooth(t/.26));
      for(let i=-1;i<=1;i++){
        p.copy(w.origin).addScaledVector(w.side,i*reach*.83);
        q.copy(w.end).addScaledVector(w.side,i*reach*.83);
        beam(p,q,i ? .052 : .12,i?hot:edge,.81*strength,.74*strength);
      }
    }else if(t<.28){
      const k=t/.28,r=reach*(.6+.4*(1-(1-k)**3));
      for(let j=0;j<8;j++){
        for(let i=0;i<=6;i++){
          const f=i/6,angle=j*TAU/8+w.sign*(.39*k+.65*f);
          p.copy(w.end).addScaledVector(w.side,r*cos(angle)).addScaledVector(w.front,r*sin(angle));
          p.y+=.11-targetHeight.nezha+.38*k*sin(PI*f);
          if(i)beam(q,p,.049*(1-f*.67),j%2?gilt:hot,fade*(1-k),fade*(1-k));
          q.copy(p);
        }
      }
    }
    // Ballistic hot metal fan. Wind and fire have complementary emission
    // angles; each particle's launch velocity is fixed throughout its life.
    for(let i=0;i<24;i++){
      const f=i/24,seed=.5+.5*sin(i*37+w.sign*2);
      const age=t-.039*seed;
      if(age<0)continue;
      const angle=i*2.399963+w.sign*.82;
      const speed=reach*(.78+1.17*seed);
      const lift=.7+3.76*(.5+.5*cos(51*i));
      if(w.zone)pos.lerpVectors(w.origin,w.end,f);
      else pos.copy(w.end);
      for(let j=0;j<2;j++){
        const dt=max(0,age-(j ? 0 : .043));
        const travel=(1-exp(-2.5*dt))*speed/2.5;
        const point=j?head:tail;
        point.copy(pos).addScaledVector(w.side,travel*cos(angle))
          .addScaledVector(w.front,travel*sin(angle));
        point.y+=dt*(lift-4.905*dt);
      }
      if(head.y<pos.y-.8)continue;
      beam(tail,head,.015+.031*seed,i%3?hot:ivory,0,fade);
    }
  }

  return (skill,from,to,cue,zones)=>{
    relief??=forge();
    const one=track(from,to,cue,zones?.[0],0),two=track(from,to,cue,zones?.[1],1);
    add(cue.duration,()=>{
      const t=cue.age,opacity=cue.fade*smooth(t/.05);
      if(opacity<.001)return;
      wheel(one,t,opacity);
      wheel(two,t,opacity);
      impact(one,t-one.hit,opacity);
      impact(two,t-two.hit,opacity);
    });
  };
}
