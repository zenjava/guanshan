import { clamp } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import {duelCue} from '../../../engine/resources/audio-events.js';
import {formById,goldenStaff} from '../../equipment/domain/forms.js';
import {advanceFormSkill,formZoneContains,startFormSkill} from '../../equipment/domain/form-skills.js';
import {contactCue} from '../../equipment/application/form-cues.js';
import {staffAttack} from '../../equipment/domain/staff-attack.js';
import {formSkillEffects} from '../../equipment/rendering/form-skill-effects.js';
import {glint} from '../../equipment/rendering/armoury/trail.js';
import {createSwordArts} from '../../skills/rendering/immortal-sword.js';
import {makeProjectiles} from '../../equipment/rendering/equipment-projectiles.js';

const {sin,cos,PI,min,max,hypot}=Math;
const V=()=>vec3();
const skillNames=['横斩','七剑','天剑'];
const damage={rifle:14,sniper:54,bow:39};
const effect=(name,index)=>duelCue.emit({name,index});

// Inventory and cooldowns belong to the traveller. Only collision, active
// projectiles and the hand socket are tied to the palace's local coordinates.
export function skyWeapons({scene,camera,gear,player,opponent,combat,palace,grip,sword,people,pick}){
  const hero=player.position,foe=opponent.position;
  const delta=V(),forward=V(),sight=V();
  const areas=formSkillEffects(scene,(x,z)=>palace.floorAt(x,z));
  const staffInput=staffAttack();
  let arts,fx,trail,formCast,formPhase=-1,aiming=false,fighting=false,aim=0,draw=0,kick=0,swipe=0;
  let shots=0,hits=0,impacts=0,delay=0,pending=0,shortNotice='',messageTime=0,engaged=false;
  let triggered=false,active=false;
  const say=(str,time=1.1)=>{shortNotice=str;messageTime=time};
  const ranged=()=>!!gear.specs[gear.kind]?.capacity;
  const usesGear=()=>ranged()||!!gear.form;
  const available=()=>active&&(!fighting||combat.canUseGear);
  function clear(){
    fx?.reset();arts?.clear();
    clearForm();
    aiming=fighting=engaged=triggered=false;
    swipe=kick=draw=aim=pending=delay=messageTime=0;
    shortNotice='';
    if(gear.model)gear.model.visible=true;
    sword.visible=false;
  }
  function clearForm(){
    staffInput.cancel();
    formCast=null;formPhase=-1;
    if(trail){trail.dispose();trail=null}
    areas.clear();
  }
  function enter(){clear();gear.attach(grip);shots=hits=impacts=0;active=true}
  function leave(){clear();gear.detach();active=false}
  function select(slot){
    const item=formById.has(slot)?slot:gear.slots[slot];
    if(!active||!item)return;
    gear.select(item);
    clearForm();
    pending=draw=kick=swipe=0;aiming=false;triggered=false;
    say(gear.form?.name||gear.specs[gear.kind]?.name||'已收起装备',.72);
  }
  function toggleAim(){
    if(!active||!ranged())return;
    aiming=!aiming;
  }
  // The other fourteen guests stay outside the fight. The small capsule
  // around the active opponent is queried during the actual projectile step.
  const layer={
    trace({origin,direction,distance}){
      if(!fighting||combat.status.phase!=='fight')return null;
      delta.subVectors(foe,origin);delta.y+=1.02;
      const t=clamp(delta.dot(direction),0,distance);
      delta.addScaledVector(direction,-t);
      const vertical=max(0,Math.abs(delta.y)-.58);
      if(delta.x**2+delta.z**2+vertical**2>.56**2)return null;
      return {distance:t,id:combat.status.id,point:origin.clone().addScaledVector(direction,t)};
    },
    hit({kind,id}){
      if(!fighting||combat.status.id!==id)return {hit:false};
      const hit=combat.strike(damage[kind],kind!=='rifle','#ffdf94');
      if(hit)hits++;
      return {hit};
    },
  };
  function projectile(){
    const id=shots+1;
    if(!gear.spend(id))return;
    const origin=hero.clone();origin.y+=1.39;
    if(fighting){
      sight.copy(foe);sight.y+=1.05;
      const targetTime=hero.distanceTo(foe)/(gear.kind==='bow'?31:gear.kind==='sniper'?71:53);
      sight.addScaledVector(foeVelocity,min(.28,targetTime)*.8);
      forward.subVectors(sight,origin).normalize();
    }else{
      camera.getWorldDirection(forward);
      sight.copy(camera.position).addScaledVector(forward,58);
      if (gear.kind==='sniper') {
        origin.copy(camera.position);
        const cover=pick?.(.5,.5);
        if (cover) sight.copy(cover);
      } else forward.subVectors(sight,origin).normalize();
    }
    fx??=makeProjectiles({scene,camera,duel:layer,people,terrain:{
      ground(x,z){return palace.floorAt(x,z)??-60},
    },settle(shot,result){
      impacts++;
      if(shot.kind==='bow'&&result.hit)duelCue.emit({name:'weapon-impact',form:'bow',hit:true});
      if (result.fallen) say('击中'+result.name+' · 已倒地');
    }});
    fx.launch({kind:gear.kind,id,origin,direction:forward,model:gear.model,point:sight,draw:1});
    shots++;kick=1;draw=0;pending=0;delay=.27;
  }
  const previous=V(),foeVelocity=V();
  function cast(index,yaw){
    const j=index-1;
    if(!available()||!gear.skills.use(j))return;
    const origin=hero.clone(),direction=V().set(sin(yaw),0,cos(yaw));
    let target=origin.clone().addScaledVector(direction,[3.6,17,12][j]);
    if(fighting){
      direction.subVectors(foe,origin).setY(0).normalize();
      if(index===1)target.copy(origin).addScaledVector(direction,3.6);
      else target.copy(foe);
    }
    if(!fighting)player.heading=yaw;
    clearForm();
    pending=0;swipe=.48;draw=0;aiming=false;
    effect('art',index);say(skillNames[j],.65);
    (arts??=createSwordArts({scene,camera})).cast(index,origin,direction,target,()=>{
      effect('land',index);
      people.blade(index,origin,direction,target);
      if(!fighting||combat.status.phase!=='fight')return;
      const d=delta.subVectors(foe,origin);
      const lands=index===1?d.length()<4.05&&d.dot(direction)>-.15:foe.distanceTo(target)<(index===2?2.45:3.85);
      if(lands)combat.strike([32,48,72][j],true,index===3?'#ffcd76':'#98fff0');
      else say('对手已离开剑阵',.8);
    });
  }
  function beginForm(yaw,form=gear.form){
    if(!gear.spendForm(form))return false;
    if(!fighting)player.heading=yaw;
    formCast=startFormSkill(form,hero,player.heading);
    formCast.age=0;
    formPhase=0;
    say(form.stage?`${form.stage} / 5 · ${form.action}`:form.action,.9);
    return true;
  }
  function staffTrigger(source,down,cancelled){
    if(gear.form!==goldenStaff)return false;
    if(cancelled||!available())staffInput.cancel(source);
    else if(down)staffInput.press(source,performance.now());
    else staffInput.release(source,performance.now());
    return true;
  }
  function formAction(id,yaw) {
    if (!available() || !gear.form?.basic || swipe || gear.cooldown) return false;
    if (formCast && formCast.form.id!==gear.form.id) clearForm();
    if (formCast) return false;
    return beginForm(yaw,id==='basic'?gear.form.basic:gear.form);
  }
  function action(id,yaw){
    if(id==='basic'||id==='weapon')return formAction(id,yaw);
    const [op,key]=id.split('-');
    if(op==='art')cast(Number(key),yaw);
    else if(op==='aim')toggleAim();
    else if(op==='reload'){gear.reload();say('箭矢和弹药已补满')}
    else if(op==='slot')select(Number(key));
    else if(op==='form')select(key);
    else return false;
    return true;
  }
  function update(dt,time,fight,trigger,yaw,pitch,pose){
    if(!active)return;
    if(fight&&!fighting){previous.copy(foe);foeVelocity.setScalar(0)}
    fighting=fight;
    if(fight&&dt>0){
      foeVelocity.subVectors(foe,previous).divideScalar(dt).clampLength(0,6);
      previous.copy(foe);
    }
    messageTime=max(0,messageTime-dt);swipe=max(0,swipe-dt);
    kick*=Math.exp(-14*dt);delay=max(0,delay-dt);
    const kind=gear.kind,bow=kind==='bow',gun=ranged();
    if(formCast&&(formCast.form.id!==gear.form?.id || fighting&&combat.status.phase!=='fight'))clearForm();
    if(formCast){
      formCast.age+=dt;
      formPhase=min(1,formCast.age/formCast.form.seconds);
    }
    if(gear.form===goldenStaff){
      if(!available()||swipe)staffInput.cancel();
      else staffInput.update(dt,!formCast&&!gear.cooldown?form=>beginForm(yaw,form):null);
    }else if(trigger&&available()&&!swipe){
      if(gun){
        if(!gear.ammo[kind])say('弹药已用完 · T 补给',.65);
        else if(gear.cooldown<.14)pending=.56;
      }else if(gear.form){
        if(!triggered&&!formCast)beginForm(yaw);
      }else if(!fight&&kind==='sword')cast(1,yaw);
      else if(!fight&&kind==='knife'&&!triggered){swipe=.48;player.heading=yaw}
    }
    triggered=!!trigger;
    pending=max(0,pending-dt);
    const aimWanted=gun&&!swipe&&(fight||aiming||pending>0||delay>0);
    aim+=(Number(aimWanted)-aim)*(1-Math.exp(-17*dt));
    if(!fight&&(aimWanted||swipe))player.heading=yaw;
    draw=bow&&aimWanted&&!gear.cooldown?min(1,draw+dt*3.9):0;
    engaged=!!(pending&&available()&&aim>.78&&(!bow||draw>=.98)&&!gear.cooldown);
    const customSword=swipe>0&&(kind!=='knife'||!!gear.form)||kind==='none'&&fight;
    sword.visible=customSword;
    if(gear.model)gear.model.visible=!customSword;
    grip.visible=player.defeat===0&&(customSword||kind!=='none');
    pose.kind=customSword||kind==='sword'?'knife':kind;
    pose.aim=aim;pose.kick=kick;pose.draw=draw;
    pose.locked=fight||aimWanted;
    if (gear.form && !customSword) {
      pose.form=formCast?.form??gear.form;
      pose.phase=formPhase;
      pose.swing=sin(PI*max(0,pose.phase));
      gear.model.userData.swing?.(pose.phase);
    } else if(swipe)pose.swing=sin(PI*swipe/.48);
    if(gun&&!customSword)pose.pitch=fight?.04:pitch;
    if(bow)gear.model.userData.update(draw,gear.ammo.bow>0&&gear.cooldown<.4);
    if(kind==='sword')gear.blade.userData.flutter(time,7*pose.swing,3);
    if(customSword)sword.userData.flutter(time,7*pose.swing,3);
  }
  function afterPose(dt){
    if(engaged)projectile();
    arts?.update(dt);fx?.update(dt);
    areas.update(dt);
    if(!formCast)return;
    const {form}=formCast;
    trail??=glint(scene);
    trail.update(dt,gear.model,form,formPhase);
    advanceFormSkill(formCast,formPhase,pulse=>{
      // A final strike can end the encounter and retire the live cast.
      const cast=formCast;
      const strikes=people.strikeForm(cast,pulse);
      if(strikes.length)say('击中蒙面黑衣人 · 已倒地');
      if(fighting&&combat.status.phase==='fight'){
        if(pulse.zones.some(zone=>formZoneContains(cast,zone,foe))){
          if(combat.strike(pulse.damage*.61,pulse.damage>=56,'#'+form.color.toString(16).padStart(6,'0'))){
            hits++;strikes.push({point:foe.clone().setY(foe.y+.95)});
          }
        }else say('对手避开了'+form.action,.8);
      }
      areas.show(cast,pulse,gear.model,strikes);
      duelCue.emit(contactCue(cast,strikes.length>0));
    });
    if(formPhase>=1){formCast=null;formPhase=-1;trail.clear()}
  }
  return {
    enter,leave,clear,update,afterPose,action,formAction,staffTrigger,
    cancelStaffInput(){staffInput.cancel()},
    get ranged(){return ranged()},get usesGear(){return usesGear()},get aiming(){return aiming&&ranged()},
    get formHeading(){return formCast?.heading},
    get staffCharge(){return staffInput.charge(performance.now())},
    get staffEquipped(){return gear.form===goldenStaff},
    get status(){return {
      move:formCast?.form.action||null, phase:formPhase,
      kind:gear.kind,form:gear.form?.id||null,aiming,ammo:gear.ammo,shots,hits,impacts,visible:grip.visible,
      cooldown:gear.cooldown,skills:gear.skills.cooldown,casts:gear.skills.count,
      flight:fx?.count||0,note:messageTime?shortNotice:'',
      staffCharge:staffInput.charge(performance.now()),
      staffMove:formCast?.form.stage||formCast?.form.heavy?formCast.form.action:null,
    }},
  };
}
