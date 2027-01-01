import { smoothstep } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { duelCue } from '../../../engine/resources/audio-events.js';
import { createDeity } from '../../sky/rendering/sky-deities.js';
import { createSkyEffects } from '../../sky/rendering/sky-combat-effects.js';
import { skyRivalAction, renderSkyRivalSpell, skyZoneContains } from '../../sky/application/sky-combat.js';
import { atField, openPath } from './arena-field.js';

const {atan2,hypot,max,min}=Math;
const up=vec3(0,1,0);
const soundIndex=id=>['lei','ziya','wenzhong'].includes(id)?3:id==='nezha'?2:1;

export function arenaDeities({scene,camera,terrain,onDamage,onCast}) {
  const models=new Map();
  let effects, action, caster, nextCast=0;

  function show(a) {
    const id=a.deity.id;
    if(!models.has(id)){
      const model=createDeity(id,true);
      scene.add(model.group);
      models.set(id,model);
    }
    return models.get(id);
  }

  function update(roster,dt,time,fight,player,rider,sight) {
    if (fight && !action && time>=nextCast) {
      caster=roster.find(a=>a.hp && a.visible && a.fireAt<=time &&
        hypot(a.p.x-player.x,a.p.z-player.z)<=a.style.range &&
        (!rider || rider.y-a.p.y<=9));
      if (caster) {
        const {p,style,deity}=caster, at=player.clone();
        at.y=terrain.ground(at.x,at.z);
        const melee=caster.actions%2===1 && !rider && p.distanceTo(at)<=style.reach;
        action=skyRivalAction(deity,p.clone(),at,melee,caster.casts%2===1);
        caster.lastSkill=action.name;
        caster.actions++;
        if(!melee)caster.casts++;
        caster.fireAt=time+deity.cooldown;
        caster.yaw=atan2(at.x-p.x,at.z-p.z);
        caster.stationary=time+action.duration;
        if(action.id==='yang'||action.id==='huang'){
          const end=action.zones[0].end;
          if(atField(end.x,end.z,-.4)&&openPath(p,end,.51))action.landing=end.clone();
        }
        effects??=createSkyEffects(scene,camera);
        onCast(caster,action);
      }
    }
    if ((!fight && action) || (action && !caster.hp)) {
      action=null;
      nextCast=time+.65;
      effects.clear();
    }
    if(action){
      action.age+=dt;
      action.progress=min(1,action.age/action.windup);
      const t=min(1,action.age/action.duration);
      const remaining=max(0,action.windup-action.age);
      if(!action.melee&&!action.shown&&remaining<=.27){
        action.shown=true;
        duelCue.emit({name:'art',index:soundIndex(action.id),skill:action.id,delay:remaining,
          hostile:true,x:caster.p.x,z:caster.p.z});
        renderSkyRivalSpell(effects,action,remaining);
      }
      if(action.landing&&t>.51){
        caster.p.lerpVectors(action.from,action.landing,smoothstep(t,.51,.74));
        caster.p.y=terrain.ground(caster.p.x,caster.p.z);
      }
      if(!action.released&&!remaining){
        action.released=true;
        if(action.melee)effects.slash(action.from,caster.yaw,caster.style.reach,caster.deity.color,-1);
        else duelCue.emit({name:'land',index:soundIndex(action.id),skill:action.id,
          hostile:true,x:action.at.x,z:action.at.z});
        const target=rider||player;
        const floor=terrain.ground(target.x,target.z);
        const height=target.y-floor;
        if(height<(rider?8:1.05)&&action.zones.some(zone=>skyZoneContains(zone,target))&&
           sight(caster.p.clone().addScaledVector(up,1.2),target.clone().addScaledVector(up,rider?0:1.02))){
          onDamage(action.melee?15:caster.style.power,caster);
        }
      }
      if(t===1){action=null;nextCast=time+.62}
    }
    effects?.update(dt,action&&!action.released?action:null);
    const nearest=roster.filter(a=>a.hp||a.hit<=3.2).map(a=>[a,a.p.distanceToSquared(camera.position)]).sort((a,b)=>a[1]-b[1]);
    const close=new Set(nearest.slice(0,4).map(([a])=>a));
    for(const a of roster) {
      const model=show(a);
      const visible=!!a.hp||a.hit<=3.2, group=model.group;
      group.visible=visible;
      if(!visible)continue;
      group.position.copy(a.p);
      group.rotation.y=a.yaw;
      const progress=action&&caster===a?min(1,action.age/action.duration):0;
      model.update(dt,time,{
        speed:a.speed, defeat:a.down, hit:max(0,1-a.hit*3.9),
        attack:action?.melee?progress:0,cast:action?.melee?0:progress,
      },close.has(a)?a.p.distanceToSquared(camera.position):Infinity);
    }
  }

  function clear() {
    caster=action=null;
    nextCast=0;
    effects?.dispose();
    effects=null;
    for(const model of models.values())model.dispose();
    models.clear();
  }
  return {update,clear};
}
