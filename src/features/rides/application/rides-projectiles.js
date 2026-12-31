import { clamp, smoothstep } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { sceneLayer } from '../../../engine/rendering/scene-queries.js';
import {projectileLayers} from '../rendering/rides-projectile-batch.js';
import {projectileRig} from '../rendering/rides-projectile-rig.js';
import {createRideBlastPainter, rideBlastDuration, rideBlastRadius} from '../rendering/rides-blast.js';

const {sin,cos,PI,min,max,abs,sqrt}=Math;
const V = vec3;
const X=V(1,0,0), Y=V(0,1,0), Z=V(0,0,1);
const TAU=2*PI, steps=64;
const pearl=[1.64,2.32,2.19],sun=[2.76,1.84,.82],fire=[2.6,.52,.054];
const gold=[2.21,1.12,.19],jade=[.049,1.21,1.04],azure=[.04,.34,1.43],teal=[.003,.28,.29];
const cloud=[.576,.577,.562];
const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);

// Cinematic times for this game. The charge/deployment time is included.
export function rideShotDuration(kind,distance){
  const d=max(0,distance);
  switch(kind){
    case 'tank':return .18+1.07*d/(d+115);
    case 'ground':return .67+1.58*d/(d+290);
    case 'air':return .48+1.77*d/(d+260);
    case 'qi':return .4+1.15*d/(d+100);
    default:return 0;
  }
}

function slot(){
  return {
    origin:V(),start:V(),end:V(),release:V(),lastMark:V(),mark:V(),pos:V(),dir:V(),side:V(),up:V(),
    points:Array.from({length:steps+1},()=>V()),
  };
}
function basis(s,dir){
  if(dir.lengthSq()<1e-10)dir.copy(Z);
  dir.normalize();
  s.side.crossVectors(abs(dir.y)>.98?Z:Y,dir).normalize();
  s.up.crossVectors(dir,s.side);
}
function follow(source,dest){
  if(!source)return;
  const p=typeof source==='function'?source():source;
  if(valid(p))dest.copy(p);
}
function along(s,f,out,end=s.end){
  const hump=4*f*(1-f);
  if(s.jet){
    // A short visual hand-off from the moving wing to the animated trail.
    // Its first tangent is the aircraft pose at release, never the sight.
    const t=1-f;
    out.lerpVectors(s.start,end,f*f*(2-f));
    out.addScaledVector(s.release,f*t*t);
    out.y+=s.crest*hump*hump;
  }else{
    out.lerpVectors(s.start,end,f);
    out.y+=s.crest*hump;
  }
  return out;
}
function position(s){
  if(s.hit)return;
  const prev=s.progress;
  s.lastMark.copy(s.end);
  follow(s.tracking,s.end);
  if(s.kind==='qi'&&s.progress===0){
    follow(s.charge,s.origin);
    s.start.copy(s.origin);s.points[0].copy(s.start);
  }
  s.progress=clamp((s.age-s.delay)/(s.duration-s.delay),0,1);
  const n=Math.floor(s.progress*steps);
  // Only append points that have already been crossed. For moving targets
  // the wake should hang in space, not swivel with the point of impact.
  while(s.used<n){
    s.used++;
    const f=s.used/steps;
    s.mark.lerpVectors(s.lastMark,s.end,(f-prev)/(s.progress-prev));
    along(s,f,s.points[s.used],s.mark);
  }
  along(s,s.progress,s.pos);
  const tangent=s.progress>0?s.dir.subVectors(s.pos,s.points[max(0,n-1)]):s.jet?s.dir.copy(s.release):s.dir.subVectors(s.end,s.start);
  basis(s,tangent);
}

function painter(parent){
  const {vapor,light}=projectileLayers(parent),rig=projectileRig(parent);
  const blast=createRideBlastPainter(vapor,light);
  const a=V(),b=V(),p=V(),q=V(),r=V(),u=V(),dir=V();
  function at(out,center,ux,uy,t,radius){
    return out.copy(center).addScaledVector(ux,cos(t)*radius).addScaledVector(uy,sin(t)*radius);
  }
  function ring(center,x,y,radius,width,col,alpha,angle=0,sweep=TAU,petals=0){
    if(alpha<.005||radius<.005)return;
    const count=max(8,Math.ceil((petals?84:39)*sweep/TAU));
    at(a,center,x,y,angle,radius);
    for(let i=1;i<=count;i++){
      const f=i/count,rad=radius*(1-petals*sin(PI*f*6)**2);
      at(b,center,x,y,angle+f*sweep,rad);
      light.line(a,b,width,col,alpha);
      a.copy(b);
    }
  }
  function qiSparks(s,center,age,life,size){
    const f=clamp(age/life,0,1),alpha=(1-f)**1.3;
    for(let j=0;j<26;j++){
      const phase=s.spin+j*2.4,k=.33+.67*(j*47%29)/29;
      const h=j/13-.95;
      dir.set(cos(phase)*sqrt(1-h*h),h,sin(phase)*sqrt(1-h*h));
      const distance=size*k*(1-(1-f)**2);
      p.copy(center).addScaledVector(dir,distance);
      q.copy(center).addScaledVector(dir,distance*(.57+.39*f));
      const tint=j%3===0?gold:jade;
      light.line(p,q,size*.011,tint,alpha,alpha*.08,size*.004);
      light.sprite(p,size*.019,tint,alpha*1.4);
    }
  }
  function muzzle(s){
    const t=s.age-s.delay;
    if(t<0||t>.79)return;
    const from=s.start,brief=1-smoothstep(t,.025,.18);
    // Leave smoke at the actual firing point even if the vehicle moves.
    const tank=s.kind==='tank';
    if(brief>0){
      const scale=tank?1:.56;
      q.copy(from).addScaledVector(s.dir,(2.3-brief)*scale);
      light.line(from,q,scale*.58,sun,brief*1.6,0,scale*.87);
      light.sprite(from,scale*2.29,fire,brief*1.28);
      light.sprite(from,scale*.71,sun,brief*1.71);
    }
    if(!tank)return;
    const f=t/.79,grow=1-(1-f)**2;
    for(let j=0;j<11;j++){
      const angle=s.spin+j*2.4;
      at(p,from,s.side,s.up,angle,grow*(1+(j%4)*.29));
      p.addScaledVector(s.dir,grow*(.47+1.55*(j%3)));
      p.y+=f*f*.71;
      vapor.sprite(p,.4+grow*(j%2?.89:1.33),cloud,(1-f)*.39,1,angle+.68*f);
    }
  }
  function charge(s){
    const f=s.age/s.delay,phase=s.spin+f*2.8;
    const rad=.24+.28*f;
    light.sprite(s.start,1.27+.64*f,jade,.48+f*.53);
    vapor.sprite(s.start,rad,teal,.94,2);
    for(let j=0;j<3;j++){
      const t=phase+j*TAU/3;
      at(q,s.start,s.side,s.up,t,1.26-.54*f);
      for(let i=1;i<=9;i++){
        const u=i/9;
        at(p,s.start,s.side,s.up,t+u*1.68,(1.26-.54*f)*(1-.88*u));
        p.addScaledVector(s.dir,.38*sin(u*PI));
        light.line(q,p,.056,j===0?gold:jade,(.12+.85*u)*f);
        q.copy(p);
      }
    }
  }
  function ribbon(s,fade){
    const qi=s.kind==='qi',tank=s.kind==='tank',n=s.used;
    const length=qi?22:tank?28:47;
    const size=s.scale;
    const first=s.hit?n:n+1;
    q.copy(s.pos);
    for(let i=1;i<=min(length,first);i++){
      const node=s.points[first-i],w=1-i/length;
      const intensity=fade*w*w;
      if(tank){
        light.line(node,q,size*.061,sun,intensity*.87);
        light.line(node,q,size*.17,fire,intensity*.41);
      }else if(qi){
        light.line(node,q,size*.16*w,pearl,intensity*.62);
        light.line(node,q,size*.49*w,jade,intensity*.51);
      }else{
        light.line(node,q,size*.25*w,s.kind==='air'?azure:fire,intensity*intensity*.61);
        light.line(node,q,size*.1*w,s.kind==='air'?pearl:sun,intensity*intensity);
        p.copy(node);
        p.y+=size*(1-w)*1.4;
        p.x+=size*.26*sin(i*.5+s.spin)*(1-w);
        vapor.sprite(p,size*(.38+(1-w)*1.53),cloud,.39*w*fade,1,s.spin+i*.56);
      }
      q.copy(node);
    }
    if(!qi)return;
    // Two intertwined strands spiral around the recorded centre line.
    for(let j=0;j<2;j++){
      q.copy(s.pos);
      for(let i=1;i<=min(first,length);i++){
        const f=i/length,w=1-f;
        const angle=s.spin+j*PI+(first-i)*.62+s.age*9;
        const width=size*(.16+.25*sin(f*PI))*w;
        at(p,s.points[first-i],s.side,s.up,angle,width);
        light.line(q,p,.071*size,j?jade:gold,fade*w,w*w*fade);
        if(i%3===1)light.sprite(p,size*.18,j?pearl:gold,fade*w*.75);
        q.copy(p);
      }
    }
  }
  function moving(s){
    const c=s.pos,size=s.scale;
    const qi=s.kind==='qi',tank=s.kind==='tank';
    if(qi){
      const rad=size*(.44+.037*sin(s.age*22));
      vapor.sprite(c,rad,teal,.98,2);
      light.sprite(c,rad*4.1,jade,.54);
      light.sprite(c,rad*.86,pearl,.88);
      const angle=s.spin+s.age*10;
      ring(c,s.side,s.up,rad*1.17,.065*size,gold,.92,angle,4.2);
      u.copy(s.side).addScaledVector(s.dir,.81*sin(angle)).normalize();
      ring(c,u,s.up,rad*1.38,.053*size,jade,.82,-angle,4.9);
    }else if(tank){
      p.copy(c).addScaledVector(s.dir,-.37*size);
      light.line(c,p,size*.15,sun,1.47,.6,size*.08);
      light.sprite(c,size*.39,sun,1.4);
      light.sprite(c,size*.91,fire,.58);
    }else{
      dir.copy(s.dir);
      rig.rocket(c,dir,1,s.kind==='ground');
      p.copy(c).addScaledVector(dir,-.99);
      q.copy(p).addScaledVector(dir,-2.43*size);
      light.line(p,q,.36*size,sun,1.42,.06,.12*size);
      light.sprite(p,1.35*size,fire,.91);
      light.sprite(p,.48*size,sun,1.28);
    }
  }
  function impact(s){
    const age=s.age-s.duration,f=age/s.linger;
    if(s.kind!=='qi'){blast(s,age);return}
    const size=rideBlastRadius(s.kind,s.scale);
    const center=s.end;
    const spread=1-(1-f)**3,alpha=(1-f)**1.8;
    const core=1-smoothstep(f,.03,.39);
    light.sprite(center,size*(.53+spread*1.95),jade,1.05*alpha);
    light.sprite(center,size*(.52+spread*.48),pearl,1.43*core);
    ring(center,s.side,s.up,size*spread,size*.032,jade,alpha,s.spin+f,TAU,.154);
    ring(center,s.side,s.up,size*spread*.79,size*.018,gold,alpha,s.spin-f);
    u.copy(s.up).addScaledVector(s.dir,.85).normalize();
    ring(center,s.side,u,size*spread*1.18,size*.022,azure,alpha,s.spin+f*3,4.38);
    r.copy(center);r.y+=.109;
    ring(r,X,Z,size*spread*1.18,size*.047,jade,alpha*.74);
    qiSparks(s,center,age,s.linger*.88,size*1.61);
  }
  return {
    paint(s){
      if(s.burst){impact(s);return}
      if(s.kind==='qi'&&s.age<s.delay){charge(s);return}
      if(s.kind!=='qi')muzzle(s);
      if(s.age>=s.delay){
        const fade=1-smoothstep(s.age-s.duration,0,s.kind==='qi' ? .24 : .46);
        if(fade>0)ribbon(s,fade);
        if(s.hit)impact(s);
        else moving(s);
      }
    },
    flush(){vapor.flush();light.flush();rig.flush()},
    reset(){vapor.reset();light.reset();rig.reset()},
  };
}

// All positions are world coordinates. Optional live providers can be a
// Vector3 or a getter. The point passed to done is detached from the pool.
export function createRideProjectiles(scene){
  const parent=sceneLayer('载具 · 飞行中的光焰');
  const active=[],vacant=[],previous=V();
  let fx,count=0,serial=0,epoch=0;
  function release(s){
    s.done=s.tracking=s.charge=s.sweep=null;
    vacant.push(s);
  }
  function clearVisuals(){
    fx?.reset();
    parent.removeFromParent();
  }
  function reset(){
    epoch++;count=0;
    for(const s of active)release(s);
    active.length=0;
    clearVisuals();
  }
  function add(s){
    if(!active.length){
      fx??=painter(parent);
      scene.add(parent);
      fx.paint(s);
      fx.flush();
    }
    active.push(s);
  }
  function burst(point,direction){
    const s=vacant.pop()||slot();
    s.burst=true;s.hit=true;s.jet=false;s.kind='ground';
    s.age=s.duration=0;s.linger=rideBlastDuration('crash');s.groundImpact=true;
    s.end.copy(point);
    s.scale=2.2;s.spin=(++serial*2.399963)%TAU;
    basis(s,s.dir.copy(direction));
    add(s);
    return rideBlastRadius('crash',s.scale);
  }
  function fire(kind,from,to,done,trackingPoint,chargePoint,rail,sweep){
    if(!valid(from)||!valid(to))return false;
    const distance=Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z);
    const duration=rideShotDuration(kind,distance);
    if(!Number.isFinite(duration)||!duration)return false;
    const s=vacant.pop()||slot();
    s.kind=kind;s.duration=duration;s.burst=false;
    s.jet=kind==='air'||kind==='ground';
    s.delay=kind==='qi'?.16:0;
    s.linger=kind==='qi' ? .66 : rideBlastDuration(kind);
    s.origin.copy(from);s.start.copy(from);s.end.copy(to);
    if(s.jet){
      if(valid(rail))s.release.copy(rail);
      else s.release.subVectors(to,from).normalize().multiplyScalar(45);
      s.release.multiplyScalar(duration);
    }
    s.points[0].copy(s.start);
    s.age=s.used=s.progress=0;s.hit=false;
    s.done=typeof done==='function'?done:null;
    s.sweep=sweep;
    s.pos.copy(s.start);
    s.tracking=trackingPoint;s.charge=kind==='qi'?chargePoint:null;
    s.scale=1+min(kind==='qi'||kind==='tank' ? .86 : 2.57,distance/197);
    s.spin=(++serial*2.399963)%TAU;
    s.crest=kind==='ground'?min(15,distance*.08):
      kind==='air'?min(4,distance*.026):
      kind==='qi'?min(.36,distance*.012):min(2.85,distance*.009);
    if(!active.length){
      // A trigger may arrive after this frame's update. Give that first
      // frame a muzzle flash or charging pearl without advancing the clock.
      basis(s,s.jet?s.dir.copy(s.release):s.dir.subVectors(s.end,s.start));
    }
    add(s);
    count++;
    return true;
  }
  function update(dt){
    if(!active.length||!Number.isFinite(dt)||dt<0)return;
    const frameEpoch=epoch;
    // A hit can leave the current game mode, call reset or fire another
    // shot. Mark the old one settled and detach its callback first.
    const n=active.length;
    for(let i=0;i<n;i++){
      const s=active[i];
      const used=s.used,progress=s.progress;
      previous.copy(s.pos);
      s.age+=dt;
      position(s);
      let contact;
      if(!s.hit&&s.sweep&&s.progress>progress){
        let a=progress===0?s.start:previous;
        for(let j=used+1;j<=s.used+1;j++){
          const b=j<=s.used?s.points[j]:s.pos;
          if(a.distanceToSquared(b)>1e-10)contact=s.sweep(a,b);
          if(contact){
            s.pos.lerpVectors(a,b,contact.t);
            s.end.copy(s.pos);
            s.used=j-1;
            s.duration=s.age;
            break;
          }
          a=b;
        }
      }
      if(!s.hit&&s.age>=s.duration){
        const done=s.done;
        s.done=s.tracking=s.charge=s.sweep=null;
        s.groundImpact=s.kind==='ground'||s.kind==='tank'||!!(contact&&!contact.plant&&!contact.person);
        s.hit=true;count--;
        done?.(s.end.clone(),contact,rideBlastRadius(s.kind,s.scale));
        if(frameEpoch!==epoch)return;
      }
    }
    let survivors=0;
    for(let i=0;i<active.length;i++){
      const s=active[i];
      if(s.age>=s.duration+s.linger){release(s);continue}
      active[survivors++]=s;
      // A projectile spawned by a callback starts on the next game tick.
      if(i<n)fx.paint(s);
    }
    active.length=survivors;
    if(survivors)fx.flush();
    else clearVisuals();
  }
  return {fire,burst,update,reset,get trace(){
    const s=active[active.length-1];
    return s?.jet?{kind:s.kind,start:s.start.toArray(),position:s.pos.toArray(),
      end:s.end.toArray(),age:s.age,progress:s.progress,hit:s.hit}:null;
  },get count(){return count},get active(){return active.length>0}};
}
