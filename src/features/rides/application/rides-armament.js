import {projectileImpact} from '../../../world/village/application/projectile-impact.js';
import {groundContact} from '../../../world/flora/application/vegetation-damage.js';
import { clamp } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import {practiceRange} from './rides-range.js';
import {createRideProjectiles} from './rides-projectiles.js';

const reload={tank:1.45,qi:.89,ground:1.65,air:1.35};
const names={tank:'开炮',qi:'元气炮',ground:'空对地',air:'空对空'};
const {sin,cos,atan2,hypot}=Math;

// Each session owns its targets and in-flight effects. No shot can finish
// in a different activity, and training targets never enter the village AI.
export function createArmament({scene,ground,camera,hunt,sound,lens,ui,people}){
  const primary=practiceRange(scene,ground),plates=practiceRange(scene,ground,true),fx=createRideProjectiles(scene);
  const impacts=projectileImpact(scene);
  let range=primary;
  const projected=vec3(),muzzle=vec3(),local=vec3();
  const direction=vec3(),aim=vec3(),source=vec3();
  const hud={};
  let ride,kind,hunting,pinned,mark,manual,clock=0,nextScan=0,ready=0,period=1;
  const rail=vec3();
  let lastLaunch=null,focusUntil=0;
  let fired=-1,hits=0,shots=0,lastTarget='',locked=null;
  function reset(){
    fx.reset();primary.reset();plates.reset();range=primary;
    if(ride?.state.id==='jet')ride.model.arm('air',true);
    ride=kind=pinned=mark=locked=lastLaunch=null;
    clock=ready=nextScan=shots=hits=focusUntil=0;fired=-1;manual=hunting=false;lastTarget='';
  }
  function bind(next,expedition){
    reset();
    const s=next.state;
    kind=s.id==='dragon'?'qi':s.id==='jet'?'air':s.id==='tank'?'tank':null;
    if(!kind)return;
    ride=next;hunting=!!expedition&&s.id==='dragon';
    if(kind==='air')ride.model.arm(kind,true);
    if(kind==='qi')return;
    pinned=range.enter(s);
    if(kind==='tank'){
      s.turretYaw=s.gunPitch=s.recoil=0;
      lens.face(s,pinned.point,true);
    }
  }
  function mouth(){return ride.model.muzzle.getWorldPosition(muzzle)}
  function visible(t){
    if(!t||t.rest>0)return false;
    projected.copy(t.trackingPoint||t.point).project(camera);
    return Math.abs(projected.x)<.97&&Math.abs(projected.y)<.94&&Math.abs(projected.z)<=1;
  }
  function acquire(force=false){
    if(hunting){
      if(clock>=nextScan||force){
        mark=hunt.aim(mouth());
        nextScan=clock+.087;
      }
      return visible(mark)?mark:null;
    }
    if(kind==='qi')return null;
    if(!manual){
      // Keep showing the target the player fired at. A deliberate target
      // change or the next trigger pull may still select a different one.
      if(pinned?.pending){
        if(!force)return pinned;
        return null;
      }
      if(ride.state.id==='jet'&&pinned&&pinned.rest<=0&&clock<focusUntil)return pinned;
      if(visible(pinned))return pinned;
      if(pinned?.rest>0)pinned=null;
      for(const t of range.targets)if(!t.pending&&visible(t)){pinned=t;return t}
    }
    // After dragging, only assist if the player actually lines up the sight.
    let best=.105*.105,result=null;
    for(const t of range.targets)if(!t.pending&&visible(t)){
      const d=(projected.x*camera.aspect)**2+(projected.y-.20)**2;
      if(d<best){result=t;best=d}
    }
    return result;
  }
  function freeAim(distance){
    direction.set(0,.20,.5).unproject(camera).sub(camera.position).normalize();
    return aim.copy(camera.position).addScaledVector(direction,distance);
  }
  function endPoint(from){
    const range=kind==='tank'?128:kind==='qi'?160:420;
    freeAim(range);
    const sight=people?.trace({kind,origin:camera.position,direction,distance:range});
    if(sight)aim.copy(sight.point);
    direction.subVectors(aim,from).normalize();
    const distance=from.distanceTo(aim);
    for(let d=1;d<distance;d+=1.25){
      const x=from.x+d*direction.x,y=from.y+d*direction.y,z=from.z+d*direction.z;
      if(y<=ground.shotHeight(x,z))return aim.set(x,y,z);
    }
    return aim;
  }
  function turret(dt){
    const s=ride.state;
    local.copy(locked?locked.point:freeAim(128));
    ride.model.group.worldToLocal(local);
    local.z-=.113;local.y-=2.12;
    const a=atan2(local.x,local.z)-s.turretYaw;
    const b=clamp(atan2(local.y,hypot(local.x,local.z)-1.49),-.19,.49);
    const f=dt?1-Math.exp(-15*dt):1;
    s.turretYaw+=atan2(sin(a),cos(a))*f;
    s.gunPitch+=(b-s.gunPitch)*f;
    s.recoil*=Math.exp(-10*dt);
  }
  function cycle(){
    pinned=range.pick(pinned,true);manual=false;
    focusUntil=clock+1.1;
    if(pinned)lens.face(ride.state,pinned.point);
    else ui.hint('训练靶正在复位',1);
  }
  function fire(){
    if(!kind||clock<ready)return;
    let target=acquire(true);
    const round=kind,targets=range,jet=round==='air'||round==='ground';
    const rack=jet?ride.model.racks[shots%2].pin:null;
    if(jet&&!target&&!manual){
      cycle();
      target=pinned;
      if(!target)return;
    }
    const from=rack?rack.getWorldPosition(muzzle).clone():mouth().clone();
    if(jet){
      rail.set(0,0,1).transformDirection(rack.matrixWorld).multiplyScalar(53).add(ride.state.velocity);
    }
    const prey=hunting&&target?{...target,point:target.point.clone()}:null;
    const version=target?.generation;
    const to=target?target.point:endPoint(from);
    const follow=prey?prey.trackingPoint:target?.point;
    function sweep(a,b){
      const cover=impacts.trace(a,b,groundContact(a,b,ground.shotHeight));
      const length=direction.subVectors(b,a).length();
      const person=people?.trace({kind:round,origin:a,direction:direction.normalize(),distance:length*(cover?.t??1)});
      if(person && (!cover || person.distance < cover.t*length))
        return {t:person.distance/length,person:person.id,direction:direction.clone()};
      if(cover)cover.direction=direction.clone();
      return cover;
    }
    if(!fx.fire(round,from,to,(impact,contact,radius)=>{
      sound.shot(round,'impact');
      if(jet&&target)target.pending=false;
      const direct=contact?.person && people.hit({kind:round,id:contact.person,point:impact,direction:contact.direction});
      // Start the blast on the approaching side of the contact face.
      const centre=contact ? impact.clone().addScaledVector(contact.direction,-.04) : impact;
      const nearby=people?.blast(round,centre,radius)??0;
      if(direct || nearby){
        hits++;
        ui.hint('击中蒙面黑衣人 · '+(Number(!!direct)+nearby)+' 人倒地',1.35);
      }
      if(!contact?.person && (contact||!target||round==='ground'))impacts.hit(impact,contact);
      if(contact||!target)return;
      if(prey){
        const result=hunt.hit(prey,from,impact);
        mark=null;nextScan=0;
        if(!result.hit)return;
        if(!nearby)hits++;
        ui.hint('命中'+prey.name+' · 靠近后按 F 拾取',1.8);
      }else if(targets.hit(target,version,impact)){
        if(!nearby)hits++;
        if(pinned===target)pinned=null;
        ui.hint(target.name+' · 命中',1.15);
      }
    },follow,round==='qi'?mouth:null,jet?rail:null,sweep))return;
    sound.shot(round,'fire');
    if(round==='qi')ride.model.charge();
    if(round==='tank')ride.state.recoil=1;
    if(jet){
      if(target)target.pending=true;
      if(!manual)pinned=target;
      const wing=shots%2;
      lastLaunch={kind:round,wing:rack.name,aircraft:ride.state.position.toArray(),
        offset:rack.position.toArray(),target:target?.name||'',flight:ride.state.flying};
      ride.model.release(wing);
      ui.hint((wing?'右翼':'左翼')+'发射 · '+names[round]+'导弹',.94);
    }
    lastTarget=target?.name||'';source.copy(from);
    fired=clock;shots++;period=reload[round];ready=clock+period;
  }
  function action(id){
    if(!kind)return;
    if(id==='look'){manual=true;pinned=null;nextScan=0}
    if(id==='fire')fire();
    if(id==='target'&&kind!=='qi')cycle();
    if(id==='round'&&ride.state.id==='jet'){
      kind=kind==='air'?'ground':'air';
      range=kind==='air'?primary:plates;
      if(!range.targets.length)range.enter(ride.state);
      ride.model.arm(kind);
      pinned=locked=null;cycle();
      ui.hint(names[kind]+'导弹 · '+(kind==='air'?'巡航靶机':'山地靶台'),1.6);
    }
    if(id==='take'&&hunting){
      const loot=hunt.take(ride.state);
      ui.hint(loot.ok?'拾取'+loot.name+' · 肉 +'+loot.amount:'落到猎物旁再拾取',1.4);
    }
  }
  function update(dt,held){
    if(!kind)return;
    clock+=dt;primary.update(dt);plates.update(dt);
    if(fx.active)fx.update(dt);
    locked=acquire();
    if(kind==='tank')turret(dt);
    if(held)fire();
    const cooldown=Math.max(0,ready-clock);
    hud.locked=visible(locked);
    hud.left=hud.locked?.5+projected.x*.5:.5;
    hud.top=hud.locked?.5-projected.y*.5:.40;
    hud.text=hud.locked?locked.name+' · '+Math.round(ride.state.position.distanceTo(locked.point))+' m':
      hunting?'瞄准猎物':kind==='qi'?'龙息':kind==='tank'||manual?'自由瞄准':kind==='ground'?'搜索地面靶':'搜索靶机';
    hud.score=hunting?'猎获 '+hunt.score+' · 肉 '+hunt.meat:kind==='qi'?'已发射 '+shots:'命中 '+hits+' / '+shots;
    hud.label=names[kind];hud.cooldown=cooldown;hud.ratio=1-cooldown/period;
    hud.canTake=hunting&&!!hunt.nearest(ride.state);
    hud.swapLabel=kind==='air'?'换空对地':'换空对空';
    ui.sight(hud);
  }
  // Spell effects get their own anchor and counters. Their callback is
  // bound to one version of one target, even after K/T or leaving a ride.
  const spellOrigin=vec3();
  const spells={
    get carrier(){return ride?.state.position},
    get origin(){
      const model=ride.model;
      return (model.racks?.[shots%2]?.pin||model.muzzle).getWorldPosition(spellOrigin);
    },
    pick(){
      if(!ride||kind==='qi')return null;
      const target=acquire(true);
      if(!target||target.pending||target.rest>0)return null;
      const owner=ride,targets=range,version=target.generation;
      return {name:target.name,point:target.point,hit(at){
        if(ride!==owner||target.pending||!targets.hit(target,version,at))return false;
        if(pinned===target)pinned=null;
        return true;
      }};
    },
  };
  return {bind,reset,update,action,spells,get status(){
    return kind?{kind,hunting,shots,hits,count:fx.count,age:fired<0?-1:clock-fired,
      cooldown:Math.max(0,ready-clock),lock:locked?.name||'',lastTarget,
      origin:shots?source.toArray():null,score:hunting?hunt.score:null,meat:hunting?hunt.meat:null,
      launch:lastLaunch,trace:lastLaunch?fx.trace:null,canTake:!!hud.canTake}:null;
  }};
}
