import { marineForms, marineRange } from '../../characters/domain/marine-forms.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { clamp, smoothstep } from '../../../engine/core/scalars.js';
import { duelCue } from '../../../engine/resources/audio-events.js';
import { characters, animalForms, heroCooldowns } from '../../characters/domain/characters.js';
import { arenaCharacters } from '../../arena/application/arena-characters.js';
import { erlangCooldown, erlangUltimate } from '../../arena/application/erlang-ultimate.js';
import { arenaStaffEffect, staffAftermath } from '../../arena/rendering/arena-staff.js';
import { goldenStaff, erlangSpear, staffUltimateMotion } from '../../equipment/domain/forms.js';
import { advanceFormSkill, formZoneContains, startFormSkill } from '../../equipment/domain/form-skills.js';
import { contactCue, formCue } from '../../equipment/application/form-cues.js';
import { staffAttack } from '../../equipment/domain/staff-attack.js';
import { formSkillEffects } from '../../equipment/rendering/form-skill-effects.js';
import { stageSkillActor } from '../rendering/stage-skill-actor.js';

const shapes = ['', ...Object.keys(animalForms)];
const staffDelay = 14, staffAirTime = 2.39;
const melee = {id:'knife', action:'挥刀', seconds:.48, color:0xffd89b, impact:.45,
  skill:{pulses:[{offset:0,damage:48,zones:[{kind:'fan',sweep:1.55,radius:1.81}]}],sound:[.89,360]}};
const shotType = {
  bow: {length:34,width:.33,damage:39,color:0xffd88b},
  rifle: {length:62,width:.27,damage:14,color:0xffc777},
  sniper: {length:110,width:.28,damage:54,color:0xffedd1},
};
const cue = (name, detail) => duelCue.emit({name,...detail});

export function createStageCombat({walker, equipment, targets, notice, selectShape}) {
  const gear = equipment.travellingGear, remaining = new Map(), charge = staffAttack();
  const foot = vec3(), origin = vec3(), facing = vec3(), focus = vec3(), offset = vec3();
  let stage, fx, actor, heroes, giants, staff, weapon, heroGear, targetsHere = [], elapsed = 0, liftStart = -10;
  let yaw = 0, authoredYaw = 0, followsView = true, last = null;
  const isActive = () => !!(weapon || staff || heroes?.active || giants?.active || walker.animal && stage?.projection);
  const castBusy = () => !!(weapon || staff || heroes?.casting || giants?.casting);
  const floor = (x,z) => {
    const y = stage?.floorAt?.(x,z);
    return Number.isFinite(y) ? y : foot.y;
  };
  const targetsPort = {
    get people() { return targetsHere; },
    get remaining() { return targetsHere.length; },
    hurt(enemy,power,from=foot) { return enemy.hurt(from,power) || {hit:false}; },
  };
  function locate(slot) {
    const {camera, direction} = slot;
    if (slot.origin) foot.copy(slot.origin);
    else {
      foot.copy(camera.position).addScaledVector(camera.getWorldDirection(facing),Math.max(6,camera.near*1.6));
      foot.y-=1;
    }
    if (direction?.lengthSq() > .001) facing.copy(direction);
    else camera.getWorldDirection(facing);
    authoredYaw = slot.yaw ?? (Math.hypot(facing.x,facing.z) > .001 ? Math.atan2(facing.x,facing.z) : Math.PI);
  }
  function skillActor() {
    actor ??= stageSkillActor(stage.scene,floor);
    actor.mount(stage.scene);
    actor.select(walker.avatar,walker.animal);
    return actor;
  }
  function takeoffHeight() {
    const t = elapsed-liftStart;
    if (giants?.casting) return 6.3*smoothstep(t,0,.68);
    return t<staffAirTime ? 7.6*Math.sin(Math.PI*Math.max(0,t)/staffAirTime) : 0;
  }
  function drawActor(dt) {
    if (!actor) return;
    actor.draw(dt,foot,yaw,castBusy() || !!walker.animal&&stage.projection,takeoffHeight(),
      stage.swimmer && marineForms[walker.animal] ? stage.swimSpeed : null);
  }
  const heroWalker = {
    get avatar() { return walker.avatar; },
    get animal() { return walker.animal; },
    get position() { return origin.copy(foot).setY(foot.y+takeoffHeight()); },
    get heading() { return yaw; },
    get attackForm() { return actor?.attackForm; },
    get firstPerson() { return false; },
    transform:selectShape,
    characterCast(on) { skillActor().cast(on); },
    clearStrike() { actor?.resetStrike(); },
    strike(form) { return skillActor().strike(form); },
    vault() { liftStart = elapsed; return true; },
    faceView(angle) { yaw = angle; followsView = false; },
    setCombatView() {},
    setCombatGiant(size,hover) { skillActor().lift(size,hover); },
  };
  const effect = () => fx ??= formSkillEffects(stage.scene,floor);
  function strikeForm(cast,pulse) {
    const from = cast.origin.clone();
    from.y += .95;
    const hits=[];
    for (const enemy of targetsHere) {
      if (!enemy.hp || Math.abs(enemy.p.y - cast.origin.y) > (cast.form.range ? 5 : 1.85) ||
          !pulse.zones.some(zone=>formZoneContains(cast,zone,enemy.p)) || enemy.exposed && !enemy.exposed(from)) continue;
      const hit=targetsPort.hurt(enemy,pulse.damage,from);
      if (hit.hit) hits.push({...hit,id:enemy.id,point:hit.point??enemy.p});
      if (cast.form.range && hits.length) break;
    }
    return hits;
  }
  function clear() {
    heroes?.dispose();
    giants?.dispose();
    staff?.effect.dispose();
    fx?.clear();
    actor?.clear();
    heroes=giants=staff=fx=weapon=heroGear=null;
    stage=null;
    targetsHere=[];
    charge.cancel();
    liftStart=-10;
  }
  function enter(slot, refreshTargets = true) {
    if (stage && (stage.scene!==slot.scene || stage.mode!==slot.mode)) clear();
    stage=slot;
    locate(slot);
    if(refreshTargets)targetsHere=targets(slot);
    slot.wake?.();
  }
  function ready(key,name) {
    const time=(remaining.get(key)??0)-elapsed;
    if (time<=0) return true;
    notice(name+' · 冷却 '+Math.ceil(time)+' 秒');
    return false;
  }
  function beginWeapon(move) {
    if (!stage || castBusy() || (move.id!=='knife' && !gear.spendForm(move,stage.mode))) return false;
    yaw=authoredYaw;
    followsView=false;
    skillActor().strike(move);
    if(move.id==='knife')cue('art',formCue(move));
    weapon={...startFormSkill(move,foot,yaw),age:0,hits:new Set()};
    last={name:move.action,form:move.id,basic:!!move.isBasic,hits:0};
    notice(move.action);
    return true;
  }
  function rangeShot(kind) {
    if (!stage || castBusy() || !gear.spend(elapsed,stage.mode)) return false;
    // Preserve the equipment's own ammo and cooldown. Independent maps use
    // the same line tests and damage endpoints as travelling melee.
    const {length,width,damage,color}=shotType[kind];
    const form={id:kind,color,range:true};
    const cast={form,origin:foot.clone(),heading:authoredYaw};
    const pulse={damage,zones:[{kind:'line',length,width}]};
    targetsHere.sort((a,b)=>a.p.distanceToSquared(foot)-b.p.distanceToSquared(foot));
    const hits=strikeForm(cast,pulse);
    if(kind==='bow'&&hits.length)cue('weapon-impact',{form:kind,hit:true});
    effect().show(cast,pulse);
    last={name:gear.specs[kind].action,form:kind,hits:hits.length};
    notice(gear.specs[kind].action+(hits.length?' · 命中':''));
    return true;
  }
  function ultimate(id) {
    if (castBusy() || !ready(id,id==='erlang'?'法天象地':'擎天镇山')) return false;
    const rig=skillActor();
    yaw=authoredYaw;
    followsView=false;
    if (id==='jingubang') {
      const model=rig.model(id);
      const staffFx=arenaStaffEffect(stage.scene,stage.camera,model,foot.clone(),43,yaw,floor,false);
      rig.strike(staffUltimateMotion);
      cue('art',{form:id,ultimate:true});
      liftStart=elapsed;
      staff={effect:staffFx,landed:false};
      remaining.set(id,elapsed+staffDelay);
      last={name:'擎天镇山',form:id,hits:0};
      notice('擎天镇山 · 腾空蓄力');
      return true;
    }
    rig.strike(erlangSpear);
    drawActor(0);
    giants ??= erlangUltimate({scene:stage.scene,terrain:{ground:floor},walker:heroWalker,opponents:targetsPort,
      announce:notice,impact:()=>cue('weapon-impact',{form:id,ultimate:true}),travel:true});
    if (!giants.start(rig.model(id), result=>{
      if(result) last={name:'法天象地',form:id,hits:result.hits.length};
    })) return false;
    cue('art',{form:id,ultimate:true});
    remaining.set(id,elapsed+erlangCooldown);
    last={name:'法天象地',form:id,hits:0};
    return true;
  }
  function hero() {
    const id=walker.avatar, skill=characters[id];
    if (id==='yang') {
      if(castBusy() || !ready('erlang','法天象地')) return false;
      if (gear.form!==erlangSpear && !gear.select(erlangSpear.id)) return false;
      return ultimate(erlangSpear.id);
    }
    if (!heroCooldowns[id] || castBusy() || !ready(id,skill.ability)) return false;
    yaw=authoredYaw;
    followsView=false;
    heroes ??= arenaCharacters({scene:stage.scene,camera:stage.camera,terrain:{ground:floor},walker:heroWalker,opponents:targetsPort,
      announce:notice,strikeForm,sound:cue,travel:true});
    const gearPort={beginCharacterStrike:move=>skillActor().strike(move),get model(){return actor?.model(skill.weapon);}};
    if(!heroes.start(gearPort))return false;
    heroGear=gearPort;
    remaining.set(id,elapsed+heroCooldowns[id]);
    last={name:skill.ability,hero:id,hits:0};
    if (id!=='wukong') notice(skill.ability);
    return true;
  }
  function supports(action,slot) {
    if(!slot)return false;
    if(action==='basic')return !slot.nativeWeapon && !!gear.form?.basic;
    if(action==='transform')return walker.avatar==='wukong' && !slot.nativeArena;
    if(action==='hero')return walker.avatar!=='default' && !slot.nativeArena;
    if(action==='ultimate')return !slot.nativeArena && (gear.form===goldenStaff || gear.form===erlangSpear);
    return action==='weapon' && !slot.nativeWeapon && gear.kind!=='none';
  }
  function use(action,slot,animal) {
    if (!supports(action,slot)) return false;
    enter(slot);
    if(action==='transform') {
      if(castBusy())return false;
      const id=animal ?? shapes[(shapes.indexOf(walker.animal)+1)%shapes.length];
      if(!selectShape(id))return false;
      cue('art',{skill:'transform'});
      if(stage.projection)skillActor();
      notice(id?'七十二变 · '+animalForms[id]:'七十二变 · 恢复本体');
      return true;
    }
    if(action==='basic')return beginWeapon(gear.form.basic);
    if(action==='hero')return hero();
    if(action==='ultimate')return ultimate(gear.form.id);
    if(gear.kind==='sword')return false;
    if(shotType[gear.kind] && !gear.form)return rangeShot(gear.kind);
    if(gear.form===goldenStaff){charge.tap();return true}
    return beginWeapon(gear.form??melee);
  }
  function staffKey(slot,down,time) {
    if(!supports('weapon',slot)||gear.form!==goldenStaff)return false;
    if(down) {
      enter(slot);
      charge.press('weapon',time);
    } else charge.release('weapon',time);
    return true;
  }
  function frame(dt,slot) {
    if (dt<=0) return;
    elapsed+=dt;
    if (slot?.tickWeapon) gear.tickWeapon(dt);
    if (!slot) return;
    if (stage && (slot.scene!==stage.scene || slot.mode!==stage.mode)) clear();
    if (!stage && !walker.animal) return;
    if (!stage && !slot.projection) return;
    const active=isActive();
    const waiting=!!stage && gear.form===goldenStaff && !slot.nativeWeapon;
    if(!active && !waiting && !fx && !heroes && !giants && !(slot.projection&&walker.animal))return;
    enter(slot,active || waiting);
    if (followsView) yaw=authoredYaw;
    if (stage.projection && walker.animal) skillActor();
    charge.update(dt,beginWeapon);
    if (weapon && weapon.form.id!=='knife' && gear.form?.id!==weapon.form.id) {
      weapon=null;
      actor?.resetStrike();
      fx?.clear();
    }
    if (weapon) {
      const cast=weapon;
      cast.age+=dt;
      const phase=Math.min(1,cast.age/cast.form.seconds);
      advanceFormSkill(cast,phase,pulse=>{
        const strikes=strikeForm(cast,pulse);
        effect().show(cast,pulse,actor?.model(cast.form.id),strikes);
        for (const hit of strikes) cast.hits.add(hit.id);
        last.hits=cast.hits.size;
        duelCue.emit(contactCue(cast,strikes.length>0));
      });
      if (phase>=1) { weapon=null; actor?.resetStrike(); }
    }
    if (staff) {
      const t=elapsed-liftStart, landed=Math.max(0,t-staffAirTime);
      staff.effect.update(t,heroWalker.position,Math.min(1,t/staffAirTime),landed>0?landed:null);
      if(landed>0 && !staff.landed) {
        staff.landed=true;
        cue('weapon-impact',{form:'jingubang',ultimate:true});
        last.hits=targetsHere.filter(enemy=>targetsPort.hurt(enemy,160).hit).length;
        notice('擎天镇山 · 命中 '+last.hits+' 人');
      }
      if(landed>=staffAftermath) {staff.effect.dispose();staff=null;actor?.resetStrike();}
    }
    if(!castBusy())followsView=true;
    drawActor(dt);
    heroes?.update(dt,true,heroGear);
    if (heroes?.active && last?.hero) last.hits=heroes.status.hits;
    giants?.update(dt);
    fx?.update(dt);
  }
  function prepareRender(scene,camera) {
    if (scene!==stage?.scene || camera!==stage.camera || !actor?.group.visible) return;
    const body=marineForms[walker.animal] && stage.swimmer || stage.actor, visible=body?.visible;
    if(body)body.visible=false;
    let putCameraBack;
    // Use a wider shot for an exterior giant, keeping the local stage
    // camera's tracking and collision state intact after the render.
    const form=stage.projection && marineForms[walker.animal];
    const framing=marineRange(form,camera.aspect);
    if (form && camera.isPerspectiveCamera && camera.position.distanceTo(foot)<framing) {
      const position=camera.position.clone(), rotation=camera.quaternion.clone();
      focus.copy(foot);if(!stage.swimmer)focus.y+=form.lift;
      camera.getWorldDirection(offset).negate();
      camera.position.copy(focus).addScaledVector(offset,framing);
      camera.updateMatrixWorld();
      putCameraBack=()=>{
        camera.position.copy(position);camera.quaternion.copy(rotation);camera.updateMatrixWorld();
      };
    } else if (giants?.casting && stage.wideView && camera.isPerspectiveCamera) {
      const position=camera.position.clone(), rotation=camera.quaternion.clone();
      focus.copy(foot);focus.y+=takeoffHeight()*.6+4.9;
      offset.subVectors(position,foot).setY(0);
      if (offset.lengthSq() < .1) camera.getWorldDirection(offset).negate().setY(0);
      offset.normalize().multiplyScalar(clamp(position.distanceTo(foot)*2.35,17,25));
      offset.add(focus);offset.y+=2.9;
      const blend=smoothstep(elapsed-liftStart,0,.78) * smoothstep(giants.remaining,0,.55);
      camera.position.lerp(offset,blend);
      camera.lookAt(focus);
      camera.quaternion.slerp(rotation,1-blend);
      camera.updateMatrixWorld();
      putCameraBack=()=>{
        camera.position.copy(position);
        camera.quaternion.copy(rotation);
        camera.updateMatrixWorld();
      };
    }
    return ()=>{
      if(body)body.visible=visible;
      putCameraBack?.();
    };
  }
  return {use,supports,frame,clear,prepareRender,staffKey,cooldown:id=>Math.max(0,(remaining.get(id)??0)-elapsed),cancelCharge:()=>charge.cancel(),get charging(){return charge.holding},get status(){return last;}};
}
