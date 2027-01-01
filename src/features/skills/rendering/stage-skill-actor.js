import { Group } from 'three';
import { clamp } from '../../../engine/core/scalars.js';
import { createVisitor } from '../../player/rendering/walker-visitor.js';
import { glint } from '../../equipment/rendering/armoury/trail.js';
import { racks } from '../../equipment/rendering/armoury/models.js';

// A separate casting body gives vehicle, underwater and sport stages the
// same clips without intercepting their movement or rig controllers.
export function stageSkillActor(scene, floor) {
  const socket = new Group(), rack = racks();
  const actor = createVisitor({floorAt:floor}, socket);
  const {group,appearance} = actor;
  group.name = '跨场景技能 · 施法动作';
  group.visible = false;
  let avatar, animal, attackForm, equipped, trail, attackAge = 0, flying = false;
  const pose = {kind:'none',firstPerson:false,eye:1.6,low:0,prone:0,aim:0,draw:0,kick:0,
    swing:0,pitch:0,locked:false,forward:1,side:0,watch:0,phase:-1};
  const calm = {x:0,z:0};
  scene.add(group);
  function select(id, shape) {
    if (id !== avatar) appearance.select(avatar = id);
    if (shape !== animal) appearance.transform(animal = shape);
  }
  function model(id) {
    const weapon = rack.get(id);
    if (equipped !== weapon) {
      equipped?.removeFromParent();
      equipped = weapon;
      if (weapon) socket.add(weapon);
    }
    return weapon;
  }
  return {
    select, model,
    mount(scene) {
      if (group.parent!==scene) scene.add(group);
    },
    cast(on) { appearance.cast(on); },
    strike(form) {
      attackForm = form;
      model(form.id);
      attackAge = 0;
      return true;
    },
    resetStrike() { attackForm = null; attackAge = 0; trail?.clear(); },
    get attackForm() { return attackForm; },
    get group() { return group; },
    lift(size, airborne) {
      group.scale.setScalar(size);
      flying = airborne;
    },
    draw(dt, origin, heading, show, elevation = 0, swimSpeed = null) {
      group.visible = show;
      if (!show) return;
      pose.kind = attackForm ? 'knife' : 'none';
      pose.form = attackForm?.frames ? attackForm : null;
      pose.phase = attackForm ? clamp((attackAge += dt) / attackForm.seconds,0,1) : -1;
      pose.swing = pose.phase > 0 ? Math.sin(pose.phase*Math.PI) : 0;
      if (equipped) {
        equipped.visible = !!attackForm;
        equipped.userData.swing?.(pose.phase);
      }
      const p = origin.clone();
      p.y += elevation;
      if (swimSpeed != null) actor.swim(dt,p,heading,swimSpeed,calm,0,true);
      else if (flying && !attackForm) actor.fly(dt,p,heading,0,0,0,calm,true);
      else actor.animate(dt,p,heading,0,calm,false,false,0,0,pose);
      group.updateMatrixWorld(true);
      if (equipped && (attackForm?.isBasic || attackForm?.basic)) {
        trail ??= glint(scene);
        trail.update(dt,equipped,attackForm,pose.phase);
      } else trail?.clear();
    },
    clear() {
      trail?.dispose();trail=null;
      group.visible=false;
      group.removeFromParent();
      group.scale.setScalar(1);
      flying=false;
      attackForm=null;
      appearance.cast(false);
    },
  };
}
