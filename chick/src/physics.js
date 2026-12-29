// SI units. X is the line of play, Y is up, +Z points toward the viewer.
import {World,Body,Vec3,Sphere,Box,Cylinder,Material,ContactMaterial,Quaternion} from 'cannon-es';
export const STEP=1/120, G=12.8, PULL=1.94, K=7.16, R=.755, EAR=.46, A={x:-4.47,y:2.60,z:0};
import {stages} from './levels';
import {ITEMS,IDS,drawPair,stock} from './items';
export {stages};
export const BOOST=1.30;
// Tokens occupy real locations behind the fork, reachable from the release disk.
// They are acquired along the *drag segment*, never by a flying chick or a timer.
export const FORK_TICKS=24,CHILD=.435,BLAST=2.38;
export const sockets=[
 {x:A.x-1.493,y:A.y-1.055,z:0},{x:A.x-1.539,y:A.y+.928,z:0}
];
export function placeItems(ids){
 return ids.map((id,i)=>({...sockets[i],id,name:ITEMS[id].name,index:i}));
}
function passesToken(a,b,p){
 const dx=b.x-a.x,dy=b.y-a.y;
 const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
 return Math.hypot(a.x+dx*t-p.x,a.y+dy*t-p.y)<=.458;
}
export const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const v=(x=0,y=0,z=0)=>new Vec3(x,y,z);
const GROUP={floor:1,box:2,corn:4,chick:8,log:16,wall:32};
const MASK={floor:30,box:63,corn:55,chick:19,log:63,wall:22};
export function pull(dx,dy){
 dx=Math.max(0,dx);
 const k=Math.min(1,PULL/(Math.hypot(dx,dy)||1));
 dx*=k;dy=clamp(dy*k,-1.65,A.y-R-.07);
 return {x:A.x-dx,y:A.y-dy,z:0,vx:dx*K,vy:dy*K,power:Math.hypot(dx,dy)/PULL,valid:dx>.18};
}
// Use the same dispersal and collision rules for the aiming dots and bodies.
export const canPierce=b=>b.kind==='box'&&b.mass>0&&b.skin!=='roof';
function wingShot(p,vx,vy,side){
 return {x:p.x,y:Math.max(CHILD+.015,p.y+side*.24),vx:vx*(side>0?.923:1.033),vy:vy+side*3.42};
}
function touches(p,corn,r){
 const dx=p.x-corn.x,dy=p.y-corn.y;
 const u=clamp(((dx+.04)*.16+(dy+.10)*.635)/(.16*.16+.635*.635),0,1);
 return Math.hypot(dx+.04-.16*u,dy+.10-.635*u)<=r+.446;
}
export function predict(shot,bodies,r=R) {
 const path=[],p=v(shot.x,shot.y),q=v(),local=v(),inv=new Quaternion();
 let speed=shot.vy,vx=shot.vx,dist=.36;
 const tests=bodies.filter(o=>!o.removed&&(o.kind==='box'||o.kind==='log'));
 const ears=shot.bomb?bodies.filter(o=>o.kind==='corn'&&!o.removed):[];
 const crossed=new Set();
 for(let i=1;i<=368;i++){
  speed-=G*STEP;vx+=(shot.wind||0)*STEP;p.x+=vx*STEP;p.y+=speed*STEP;
  dist+=Math.hypot(speed,vx)*STEP;
  let hit=p.y<=r,pierced=false;
  for(const b of tests){
   if(crossed.has(b)||hit)continue;
   const bp=b.position;p.vsub(bp,q);
   if(b.kind==='log')hit=q.length()<=r+b.rad;
   else{
    b.quaternion.conjugate(inv);inv.vmult(q,local);
    const h=b.half;
    hit=Math.hypot(Math.max(0,Math.abs(local.x)-h.x),Math.max(0,Math.abs(local.y)-h.y),Math.max(0,Math.abs(local.z)-h.z))<=r;
    if(hit&&shot.pierce&&canPierce(b)&&crossed.size<2){
     crossed.add(b);hit=false;pierced=true;
    }
   }
  }
  if(shot.bomb&&ears.some(b=>touches(p,b.position,r)))hit=true;
  if(Math.abs(p.x)>7.85)break;
  if((dist>.315&&i*STEP*Math.hypot(speed,vx)>.85)||hit||pierced){
   path.push({x:p.x,y:Math.max(r,p.y),z:0,hit,pierced});dist=0;
  }
  if(hit)break;
  if(i===FORK_TICKS&&shot.split){
   path.branches=[-1,1].map(side=>predict({...shot,...wingShot(p,vx,speed,side),split:false},bodies,CHILD));
  }
 }
 return path;
}
export class Match {
 constructor(level=0,notify=()=>{},bag=stock(),offers=drawPair()) {
  Object.assign(this,{level,notify,shots:3,score:0,status:'idle',elapsed:0,settled:0,shotTime:0,
   chick:null,bodies:[],corn:[],pending:[],cool:new Map(),opened:false,rolled:false,landed:false,celebrate:0,flight:0});
  const world=this.world=new World({gravity:v(0,-G),allowSleep:true});
  world.solver.iterations=14;world.solver.tolerance=1e-5;
  world.defaultContactMaterial.friction=.43;world.defaultContactMaterial.restitution=.08;
  this.mats={};
  for(const kind of Object.keys(GROUP))this.mats[kind]=new Material(kind);
  const pair=(a,b,friction,restitution)=>world.addContactMaterial(new ContactMaterial(this.mats[a],this.mats[b],{friction,restitution,contactEquationStiffness:2e6,contactEquationRelaxation:3}));
  pair('chick','floor',.45,.38);pair('chick','box',.36,.31);pair('chick','log',.68,.24);
  pair('box','floor',.62,.15);pair('box','box',.55,.09);pair('log','floor',.58,.04);
  pair('corn','floor',.65,.28);pair('corn','box',.52,.03);pair('corn','log',.16,.05);
  this.add('floor',0,-1,new Box(v(30,1,14)),0);
  for(const x of [-7.68,7.68])this.add('wall',x,3,new Box(v(.26,5,7)),0);
  const design=this.design=stages[level];
  this.taken=new Set();this.tokens=placeItems(offers);this.bag=bag;
  for(const id of IDS)this.bag[id]??=0;
  this.extra=false;this.selected=new Set();this.shot=null;this.flock=[];
  this.powered=false;this.springs=new Set();
  for(const p of design.layout){
   if(p.kind==='log'){
    this.log=this.add('log',p.x,p.y,new Cylinder(p.r,p.r,1.22,32),2.3);
    this.log.quaternion.setFromAxisAngle(v(1,0,0),Math.PI/2);
    this.log.rad=p.r;
    this.log.angularFactor.set(0,0,1);
    this.log.linearFactor.set(1,1,0);
   }else if(p.kind==='corn')this.ear(p.x,p.y,p.float);
   else{
    const body=this.crate(p.x,p.y,p.w,p.h,p.d,p.m,p.yaw);
    body.skin=p.skin;
    if(p.skin==='gate'){this.gate=body;this.gate.strap=true}
    if(p.skin==='roof')this.roof=body;
   }
  }
  // Stable layout indices let a local save refer to removed cartons and cobs.
  this.layoutBodies=this.bodies.slice();
  world.addEventListener('beginContact',e=>this.contact(e.bodyA,e.bodyB));
  this.bodies.forEach(b=>{if(b.mass)b.sleep()});
 }
 add(kind,x,y,shape,mass){
  const b=new Body({position:v(x,y),shape,mass,material:this.mats[kind],collisionFilterGroup:GROUP[kind],
   collisionFilterMask:MASK[kind],linearDamping:kind==='chick'?0:.06,angularDamping:.15,
   sleepSpeedLimit:.12,sleepTimeLimit:.28});
  b.kind=kind;this.world.addBody(b);
  if(kind!=='floor'&&kind!=='wall')this.bodies.push(b);
  return b;
 }
 remove(b){
  if(!b||b.removed)return;
  b.removed=true;this.world.removeBody(b);this.bodies=this.bodies.filter(x=>x!==b);
 }
 crate(x,y,w,h,d,m,yaw=0){
  const half=v(w*.5,h*.5,d*.5),b=this.add('box',x,y,new Box(half),m);
  b.quaternion.setFromAxisAngle(v(0,1,0),yaw); b.half=half;
  return b;
 }
 ear(x,y,floating=false){
  const b=this.add('corn',x,y,new Sphere(EAR),floating?0:.135);
  b.float=floating;
  if(floating)b.collisionFilterMask=0;
  b.linearFactor.set(1,1,0);b.angularDamping=.65;b.fixedRotation=true;b.updateMassProperties();this.corn.push(b);
 }
 // Preview, release, keyboard and touch all go through the same velocity calculation.
 prepare(s){
  const multiplier=this.charged?BOOST:1;
  return {...s,vx:(A.x-s.x)*K*multiplier,vy:(A.y-s.y)*K*multiplier,
   boost:this.charged,split:this.active('split'),pierce:this.active('pierce'),bomb:this.active('bomb'),wind:this.design.wind};
 }
 aim(dx,dy,last=null){
  const s=pull(dx,dy);
  if(this.status==='idle'){
   for(const p of this.tokens){
    if(this.taken.has(p.id)||!passesToken(last||A,s,p))continue;
    this.taken.add(p.id);
    this.bag[p.id]++;
    this.notify('pickup',p);
   }
  }
  return this.prepare(s);
 }
 // A selected item is reserved, not spent. Drawing, cancelling, switching
 // levels and winning on a basic shot must never consume an unused item.
 get charged(){return this.selected.has('bolt')}
 active(id){return id==='heart'?this.extra:this.selected.has(id)}
 available(id){return this.bag[id]-Number(this.active(id))}
 select(id){
  if(!IDS.includes(id))return false;
  const revive=this.status==='lost'&&id==='heart';
  if((this.status!=='idle'&&!revive)||this.bag[id]<=0)return false;
  if(revive){
   this.clearBirds();this.status='idle';
   this.landed=false;this.resting=false;
  }
  if(id!=='heart'){if(this.selected.has(id))this.selected.delete(id);else this.selected.add(id)}
  else{
   this.extra=!this.extra;this.shots+=this.extra?1:-1;
   if(!this.shots)this.status='lost';
  }
  this.notify('equip',{id,active:this.active(id),revive});
  return true;
 }
 stow(){
  this.selected.clear();
  if(this.extra){this.shots--;this.extra=false}
  if(this.status==='idle'&&!this.shots)this.status='lost';
 }
 clearBirds(){
  for(const c of this.flock)this.remove(c);
  this.flock=[];this.chick=null;
 }
 bird(p,r,mass){
  const b=this.add('chick',p.x,p.y,new Sphere(r),mass);
  b.linearFactor.set(1,1,0);b.angularFactor.set(0,0,1);
  b.velocity.set(p.vx,p.vy,0);b.rad=r;
  b.gust=this.shot.wind;b.bomb=this.shot.bomb;b.layers=this.shot.pierce?2:0;
  this.flock.push(b);return b;
 }
 launch(shot){
  if(!shot.valid||this.status!=='idle'||!this.shots)return false;
  const s=this.prepare(shot),bonus=this.flight>=3;
  if((bonus&&(!this.extra||!this.bag.heart))||[...this.selected].some(id=>this.bag[id]<1))return false;
  if(bonus){this.bag.heart--;this.extra=false}
  for(const id of this.selected)this.bag[id]--;
  this.selected.clear();
  this.shot=s;this.powered=s.boost;this.ticks=0;this.springs.clear();
  this.chick=this.bird(s,R,s.boost?2.75:1.94);
  Object.assign(this,{status:'flight',settled:0,shotTime:0,landed:false,flight:this.flight+1,shots:this.shots-1});
  this.notify('launch',s);return true;
 }
 splitFlight(){
  const c=this.chick,p=c.position,u=c.velocity;
  if(c.removed||this.status!=='flight')return;
  for(const side of [-1,1]){
   const bud=this.bird(wingShot(p,u.x,u.y,side),CHILD,this.powered?1.19:.86);
   bud.gust=c.gust;bud.side=side;
  }
  this.notify('split',{...p});
 }
 contact(a,b){
  if(!a||!b)return;
  const key=a.id<b.id?a.id+'_'+b.id:b.id+'_'+a.id;
  const pair=(u,w)=>(a.kind===u&&b.kind===w)||(b.kind===u&&a.kind===w);
  const speed=a.velocity.distanceTo(b.velocity);
  const bird=a.kind==='chick'?a:b.kind==='chick'?b:null;
  const box=a.kind==='box'?a:b.kind==='box'?b:null;
  if(bird&&box&&bird.layers&&canPierce(box)&&!box.ripped){
   box.ripped=true;bird.layers--;
   this.pending.push({cut:box,bird,vx:bird.velocity.x,vy:bird.velocity.y});
   return;
  }
  if(bird){
   bird.gust=0;
   if(bird.bomb){
    bird.bomb=false;
    this.pending.push({blast:bird.position.clone()});
   }
  }
  const springKey=bird&&box?box.id+'-'+bird.id:'';
  if(box?.skin==='spring'&&bird&&!this.springs.has(springKey)&&
    bird.position.y>box.position.y+bird.rad*.71&&bird.velocity.y<-.72){
   this.springs.add(springKey);
   this.pending.push({bounce:box,bird,vx:bird.velocity.x,vy:bird.velocity.y});
   return;
  }
  if(box?.skin==='fragile'&&!box.ripped&&(pair('box','chick')||pair('box','log'))&&speed>1.25){
   box.ripped=true;
   const mover=a===box?b:a;
   this.pending.push({tear:box,mover,vx:mover.velocity.x,vy:mover.velocity.y});
   return;
  }
  if(pair('chick','log')&&speed>.27) this.rolled=true;
  if(pair('chick','floor')&&!bird.landed) {
   bird.landed=true;
   if(bird===this.chick){this.landed=true;this.notify('land',{...bird.position,speed})}
  }
  if(pair('box','log')&&(a===this.gate||b===this.gate)&&this.rolled&&!this.opened){
   this.opened=true;this.pending.push('unlock');
  }
  if(pair('chick','box')&&speed>2){
   const hit=a.kind==='box'?a:b;
   if(hit.mass && !hit.tipped && bird.velocity.x>1){
    const off=bird.position.y-hit.position.y;
    // Transfer the eccentric blow into a tip around the lower edge.
    this.pending.push({hit,off,speed});hit.tipped=true;
   }
  }
  if(speed<1.45||this.elapsed-(this.cool.get(key)??-5)<.32)return;
  this.cool.set(key,this.elapsed);
  const p=a.kind==='floor'||a.kind==='wall'?b:a;
  const at=p.position.clone();
  if(a.kind==='floor'||b.kind==='floor')at.y=.04;
  else if(pair('chick','box')||pair('chick','log')){
   const q=a.kind==='chick'?b:a;
   bird.position.lerp(q.position,.53,at);
  }
  this.notify('impact',{...at,kind:a.kind==='box'||b.kind==='box'?'paper':pair('chick','log')?'wood':'soft',speed});
 }
 resolve(){
  for(const event of this.pending) {
   if(event.cut){
    this.remove(event.cut);
    const {bird,vx,vy}=event;
    bird.wakeUp();bird.velocity.set(vx,vy,0);bird.angularVelocity.setZero();
    this.notify('pierce',{...event.cut.position});
    this.wakeNear(event.cut.position);
   }else if(event.blast){
    this.explode(event.blast);
   }else if(event.bounce){
    const c=event.bird;
    c.wakeUp();c.velocity.set(Math.max(2.2,event.vx*.86),clamp(-event.vy*.88+3.2,6.3,10.1),0);
    c.landed=false;if(c===this.chick)this.landed=false;
    this.notify('bounce',{...event.bounce.position});
   }else if(event.tear){
    this.remove(event.tear);
    const {mover,vx,vy}=event;
    mover.wakeUp();mover.velocity.set(vx*(this.powered?.88:.68),vy*.74+.46,0);
    this.notify('burst',{...event.tear.position});
    this.wakeNear(event.tear.position);
   }else if(event==='unlock'){
    const {gate,log,roof}=this;
    this.remove(gate); this.notify('burst',{...gate.position});
    log.wakeUp();
    log.velocity.x=Math.max(3.48,log.velocity.x);
    log.angularVelocity.z=-log.velocity.x/log.rad;
    for(const b of this.corn)if(!b.removed&&b.mass)b.wakeUp();
    roof.wakeUp();roof.velocity.set(1.14,2.18,-2.8);roof.angularVelocity.set(-1.1,.5,1.17);
   }else{
    const {hit,off,speed}=event;
    if(hit.removed)continue;
    hit.wakeUp();
    hit.angularVelocity.z-=Math.min(3.8,speed*.4)*clamp((off+.62)*1.08,-.4,1);
    if(this.powered){hit.velocity.x+=1.92;hit.velocity.y+=.68;hit.angularVelocity.z-=1.23}
    hit.angularVelocity.y-=.51;hit.velocity.z-=.33;hit.velocity.y+=.55;
   }
  }
  this.pending.length=0;
 }
 wakeNear(p){
  for(const b of this.bodies)if(b.mass&&b.position.distanceTo(p)<3.5)b.wakeUp();
 }
 explode(p){
  this.notify('blast',{...p,rad:BLAST});
  for(const b of this.bodies){
   if(b.removed||!b.mass||b.kind==='chick'||b.kind==='corn')continue;
   const dist=b.position.distanceTo(p);
   if(dist>BLAST+1.2)continue;
   if(canPierce(b)&&dist<=BLAST){
    this.remove(b);this.notify('burst',{...b.position});this.wakeNear(b.position);
   }else{
    const k=clamp((BLAST+1.2-dist)/BLAST,0,1);
    b.wakeUp();
    if(b.kind==='log'){
     this.rolled=true;
     b.velocity.x+=Math.sign(b.position.x-p.x||1)*5.12*k;
     b.angularVelocity.z=-b.velocity.x/b.rad;
    }else{
     b.velocity.x+=Math.sign(b.position.x-p.x||1)*2.7*k;
     b.velocity.y+=2.74*k;b.angularVelocity.z+=1.7*k;
    }
   }
  }
  for(const b of this.corn)if(!b.removed&&b.position.distanceTo(p)<=BLAST)this.pickCorn(b);
 }
 pickCorn(b,carried=false){
  if(b.removed||this.status!=='flight')return;
  this.remove(b);this.score++;
  this.notify('get',{...b.position,carried});
  if(this.score===this.corn.length){
   this.status='happy';this.stow();this.celebrate=0;
   this.notify('happy',{...this.chick.position});
  }
 }
 collect(){
  const l=this.log;
  for(const b of this.corn){
   if(b.removed)continue;
   const caught=this.flock.find(c=>!c.removed&&touches(c.position,b.position,c.rad));
   if(caught?.bomb){
    caught.bomb=false;this.explode(caught.position.clone());
   }
   const carried=l&&this.rolled&&!l.removed&&b.position.distanceTo(l.position)<EAR+l.rad+.055;
   if(caught||carried)this.pickCorn(b,!caught);
  }
 }
 slowOnBoard(c,dt){
  c.resting=false;
  if(c.removed||Math.abs(c.velocity.y)>=.65)return;
  for(const contact of this.world.contacts){
   if(contact.bi!==c&&contact.bj!==c)continue;
   const other=contact.bi===c?contact.bj:contact.bi;
   const up=contact.bi===c?-contact.ni.y:contact.ni.y;
   if(up<.74||other.kind!=='box'||other.removed)continue;
   c.resting=true;
   const slip=c.velocity.x-other.velocity.x;
   const friction=1-Math.exp(-dt*(Math.abs(slip)<1.5?3.7:1.2));
   if(up>.962&&Math.abs(slip)<.53&&other.velocity.lengthSquared()<.012){
    c.velocity.x=other.velocity.x;c.angularVelocity.z=0;
   }else{
    c.velocity.x-=slip*friction;c.angularVelocity.z*=1-friction;
   }
   if(!c.landed){
    c.landed=true;
    if(c===this.chick){this.landed=true;this.notify('land',{...c.position,speed:c.velocity.length()})}
   }
   break;
  }
 }
 step(dt=STEP){
  if(this.status!=='flight'&&this.status!=='happy')return;
  this.elapsed+=dt;this.shotTime+=dt;this.ticks++;
  const c=this.chick;
  for(const bird of this.flock)if(bird.gust&&!bird.removed)bird.velocity.x+=bird.gust*dt;
  this.world.step(dt);this.resolve();
  if(this.shot.split&&this.ticks===FORK_TICKS)this.splitFlight();
  for(const bird of this.flock)this.slowOnBoard(bird,dt);
  this.resting=c.resting;
  let quiet=true;
  for(const b of this.bodies){
   if(!b.mass||b.sleepState===Body.SLEEPING)continue;
   const p=b.position,u=b.velocity,w=b.angularVelocity;
   if(b.kind!=='box'){p.z=0;u.z=0;w.x=0;w.y=0;}
   if(b.kind==='box'&&Math.abs(p.z)>3.9){
    u.z=-Math.sign(p.z)*Math.abs(u.z)*.3;p.z=Math.sign(p.z)*3.9;
   }
   if(b.kind==='chick'&&(p.x>8.45||p.x< -8.45||p.y< -1.5)){this.remove(b);continue;}
   const base=b.rad||EAR;
   if(b.kind!=='box'&&p.y<base+.045&&Math.abs(u.y)<.57){
    const drag=b.kind==='chick'?2.65:b.kind==='log'?(this.rolled&&!this.opened ? .39 : 1.09):2.88;
    const k=Math.exp(-drag*dt);
    u.x*=k;w.z*=k;
    if(b.kind==='log'&&Math.abs(u.x)<.22) {w.z*=.82;u.x*=.82;}
   }
   if(b.kind==='box'||b.kind==='corn'){
    // Felt damps residual spin as the carton reaches the grass.
    const d=Math.exp(-dt*(p.y<(b.half?.y||EAR)+.22 ? .95 : .21));w.x*=d;w.y*=d;w.z*=d;
   }
   // A cob resting on a flexible, tilted lid can get tiny single-frame
   // impulses from the contact solver. Measure the energy of that wobble
   // over 90 ms, without ever ignoring a real impact or an ongoing slide.
   const energy=Math.max(u.lengthSquared()/.016,w.lengthSquared()/.025);
   if(energy>4){
    b.wobble=0;b.slowFor=0;quiet=false;
   }else{
    b.wobble=energy+((b.wobble??energy)-energy)*Math.exp(-dt/.09);
    b.slowFor=(b.slowFor||0)+dt;
    // Only filter isolated spikes after sustained low-speed contact.
    if(energy>1&&(b.slowFor<.8||b.wobble>1))quiet=false;
   }
  }
  if(this.status==='flight')this.collect();
  if(this.status==='happy'){
   this.celebrate+=dt;
   if(this.celebrate>1.17){this.status='won';this.notify('won',{});}
   return;
  }
  this.settled=quiet?this.settled+dt:0;
  if(this.settled>.46) {
   this.bodies.forEach(b=>{if(b.mass)b.sleep()});
   if(this.shots>0){
    this.clearBirds();this.status='idle';this.notify('ready',{});
   }else{
    this.status='lost';this.notify('lost',{});
   }
  }
 }
}

