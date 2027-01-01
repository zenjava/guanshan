import { vec3 } from '../../../engine/spatial/coordinates.js';
import {duelCue} from '../../../engine/resources/audio-events.js';
import { currentSkySkill, skyRemaining, useSkySkill, spellPulses, spellFactor } from '../storage/sky-skills.js';
import { createRideHunt } from '../../rides/application/rides-hunt.js';
import { outdoorEffects } from '../rendering/outdoor-skill-effects.js';
import { createSwordArts } from '../rendering/immortal-sword.js';

const hunting = mode => mode === 'hunt' || mode === 'dragon-hunt' || mode === 'fly';
const valid = p => p?.isVector3 && Number.isFinite(p.x + p.y + p.z);
function sound(skill, name, pulse=0) {
  const index = skill.id === 'lei' || skill.id === 'ziya' || skill.id === 'rulai' ? 3 :
    skill.id === 'nezha' || skill.id === 'xianglong' ? 2 : 1;
  duelCue.emit({ name, index, skill:skill.id, delay:skill.delay, pulse });
}

// Animals have one authoritative alive/down transition, not a second copy of
// their health. Only the hunting systems may create a carcass or credit food.
export function createOutdoorSkills({ scene, camera, walker, wildlife, birds, people, terrain, notice }) {
  const art = outdoorEffects(scene, camera);
  const active = [], direction = vec3(), offset = vec3();
  let mode = '', hunt, blades, bladeStage, last = null, casts = 0, hits = 0, lastHit = '', shield = 0, shieldTime = 0;

  function source(kind, provider, ward, stage, p = vec3()) {
    if (stage) {
      if (valid(stage.origin)) {
        p.copy(stage.origin);
        p.y += (stage.lift ?? 1.15) - (ward ? .96 : 0);
      } else {
        // Scenic, first-person and high-zoom views have no visible rig.
        // Place the casting hand just inside the camera's lower frustum.
        const d = Math.max(3, camera.near * 1.3);
        p.copy(camera.position).addScaledVector(camera.getWorldDirection(direction),d);
        p.y -= ward ? 1 : .35;
      }
      return p;
    }
    if (kind === 'hunt' || kind === 'fly') {
      p.copy(walker.position);
      if (!ward) p.y += walker.stance === 'prone' ? .32 : walker.stance === 'crouch' ? .84 : 1.25;
      return p;
    }
    const attach = provider?.origin;
    if (!valid(attach)) return null;
    p.copy(attach);
    if (ward) p.y -= .87;
    return p;
  }

  // Terrain and roofs stop practice shots as well as the extension of a
  // piercing ray. Hunt.hit performs the authoritative cover check again.
  function reach(from, dir, limit) {
    let distance = limit;
    if (Math.abs(from.x) < 83 && Math.abs(from.z) < 101) {
      distance = Math.min(distance, walker.clearance(from, dir, distance));
    }
    const n = Math.ceil(distance / .54);
    for (let i = 1; i <= n; i++) {
      const d = distance*i/n, x = from.x + dir.x*d, z = from.z + dir.z*d, y = from.y + dir.y*d;
      if (terrain.ground(x, z) > y || terrain.roofAt(x, z)?.y > y) return d;
    }
    return distance;
  }

  function pick(kind, provider, origin) {
    if (kind === 'range') return provider?.pick?.();
    if (kind === 'dragon') {
      // The ride's free-aim reticle is 40% from the top of the viewport.
      const aim = vec3(0, .2, .5).unproject(camera).sub(camera.position).normalize();
      aim.multiplyScalar(58).add(camera.position).sub(origin).normalize();
      return { name:'自由演练', practice:true, point:origin.clone().addScaledVector(aim, reach(origin, aim, 30)) };
    }
    hunt ??= createRideHunt({ wildlife, birds, terrain, camera, walker });
    const mark = hunt.aim(origin);
    // aim() reuses its HUD record. Keep only this launch's identity and the
    // live chest vector; aiming at another target cannot redirect the spell.
    return mark && { id:mark.id, name:mark.name, bird:mark.bird, visit:mark.visit, point:mark.trackingPoint };
  }
  function practice(origin,stage) {
    const dir=camera.getWorldDirection(direction);
    const range=stage?.range??(stage?14:18);
    if(stage&&!valid(stage.origin)){
      // Avoid clipping the mark in a narrow telephoto view.
      const distance=Math.max(camera.near*1.9,range,6/Math.tan(camera.fov*Math.PI/360));
      return {name:'自由演练',practice:true,point:camera.position.clone().addScaledVector(dir,distance)};
    }
    if(valid(stage?.direction)&&stage.direction.lengthSq()>.001&&dir.dot(stage.direction)>.45)
      dir.lerp(stage.direction,.33).normalize();
    if(stage&&!stage.freePitch){
      // The third-person camera looks down at the traveller. Aim over the
      // shoulder, never at a point under the court or the lake surface.
      dir.y=Math.max(-.24/Math.max(1,range),dir.y);
      dir.normalize();
    }
    const point=origin.clone().addScaledVector(dir,stage?range:reach(origin,dir,range));
    if(stage?.floorAt){
      const floor=stage.floorAt(point.x,point.z);
      if(Number.isFinite(floor))point.y=Math.max(point.y,floor+.62);
    }
    return {name:'自由演练',practice:true,point};
  }

  function candidates(visit, includePrey) {
    const list = [];
    function add(id, name, point, bird) { list.push({ id, name, point, bird, visit }); }
    if (includePrey) {
      for (const a of wildlife.animals) {
        if (a.huntable && a.alive && a.root.visible) add(a.id, a.name, a.point, false);
      }
      birds.forEachPrey(add);
    }
    people?.forEachMasked(({id,name,point}) => list.push({id,name,point,masked:true}));
    return list;
  }
  function chain(first, includePrey) {
    const list = [first], nearby = candidates(first.visit,includePrey);
    while (list.length < 3) {
      const previous = list[list.length-1].point;
      let best = 9.5, next = null;
      for (const p of nearby) {
        if (list.some(a => a.id === p.id)) continue;
        const d = direction.subVectors(p.point, previous).length();
        if (d >= best || d < .001 || reach(previous, direction.normalize(), d) < d - .03) continue;
        best = d;
        next = p;
      }
      if (!next) break;
      list.push(next);
    }
    return list;
  }

  function cast(kind, provider, stage) {
    if (mode && mode !== kind) clear();
    if (!kind) return false;
    const skill = currentSkySkill();
    if (!skill) {
      notice('先选择一门已学技能');
      return false;
    }
    const wait = skyRemaining(skill.id);
    if (wait > 0) {
      notice(skill.name + ' · 还需 ' + wait.toFixed(1) + ' 秒');
      return false;
    }
    camera.updateMatrixWorld();
    const origin = source(kind, provider, !!skill.shield, stage);
    if (!valid(origin)) return false;
    let target = skill.shield ? { name:'护身', point:origin } : !stage && pick(kind, provider, origin);
    if (skill.damage && people) {
      const dir = provider ? vec3(0,.2,.5).unproject(camera).sub(camera.position).normalize() : camera.getWorldDirection(direction);
      const range = stage?.range ?? (kind === 'dragon' ? 30 : 126);
      const aimed = people.trace({kind:'spell',origin:camera.position,direction:dir,distance:range+camera.position.distanceTo(origin)});
      if (aimed && origin.distanceTo(aimed.point)<=range && people.exposed(origin,aimed.point) && people.exposed(camera.position,aimed.point)) {
        target = { ...aimed, masked:true, visit:hunt?.visit };
      }
    }
    if (!valid(target?.point)) target=practice(origin,stage);
    // Free practice never generates a synthetic victim. A seated visitor
    // can cast in a new world without touching the village hunting state.
    if (!valid(target.point)) return false;
    if (!useSkySkill(skill)) return false;
    if(skill.innate){
      if(kind==='hunt'||kind==='fly')walker.castPalm?.(skill.id);
      else stage?.castPalm?.(skill.id);
    }
    mode = kind;
    const initial = target.point.clone();
    const pulses = skill.shield ? [] : spellPulses(skill);
    const shot = {
      skill, origin, initial, centre:initial.clone(), target, pulses,
      stage,
      age:0, next:0, hits:0, lastHit:'', foot:0, end:null,
      lifetime:skill.shield ? skill.duration : pulses[pulses.length-1].delay + .68,
    };
    if (skill.shield) {
      shot.provider = provider;
      shield = skill.shield;
      shieldTime = skill.duration;
    } else if (target.practice) {
      shot.foot=stage?(stage.freePitch ? .26 : Math.min(.81,Math.max(.08,(stage.lift??1.15)-.32))):
        Math.min(.82,Math.max(0,initial.y-terrain.ground(initial.x,initial.z)-.05));
      const anchor=stage?.origin??(kind==='fly'?walker.position:provider?.carrier);
      if(valid(anchor)&&(stage?.follow??(kind!=='hunt'))){
        shot.anchor=anchor;shot.startAnchor=anchor.clone();
      }
    } else if (hunting(kind) || target.masked) {
      shot.foot = Math.min(.78, Math.max(0, initial.y - terrain.ground(initial.x, initial.z) - .04));
      if (skill.id === 'lei') shot.links = chain(target,hunting(kind));
      if (pulses[0].linear && !skill.splash) {
        const d = direction.subVectors(initial, origin).length();
        direction.normalize();
        const far = reach(origin, direction, Math.min(126, d + 24));
        shot.end = origin.clone().addScaledVector(direction, Math.max(d, far));
      }
    } else if (!skill.shield) shot.foot = .63;
    art.launch(shot);
    active.push(shot);
    last = shot;
    casts++;
    sound(skill, 'art');
    notice(skill.name + ' · ' + (skill.shield ? '护身 ' + skill.duration + ' 秒' : target.name));
    return true;
  }

  // Instant sword demonstrations share the traveller's blade timers. They
  // never manufacture an enemy in a peaceful scene or mutate a sports sim.
  function blade(kind,provider,stage,index,timers){
    const j=index-1;
    if(!timers.ready(j))return false;
    camera.updateMatrixWorld();
    const origin=source(kind,provider,false,stage);
    if(!valid(origin))return false;
    const forward=camera.getWorldDirection(vec3());
    if(!stage?.origin&&stage){
      const front=Math.max(4.9,camera.near*1.42);
      origin.copy(camera.position).addScaledVector(forward,front);
    }
    origin.y-=1.05;
    forward.y=0;
    if(forward.lengthSq()<1e-5)forward.z=-1;
    forward.normalize();
    const target=origin.clone().addScaledVector(forward,[3.6,15,11][j]);
    const anchor=stage?.origin??(kind==='fly'?walker.position:provider?.carrier);
    if(!timers.use(j))return false;
    mode=kind;
    bladeStage=stage;
    blades??=createSwordArts({scene,camera});
    const cue=name=>duelCue.emit({name,index});
    cue('art');
    return blades.cast(index,origin,forward,target,(start,centre)=>{
      cue('land');
      people?.blade(index,start,forward,centre);
    },valid(anchor)?anchor:null);
  }
  function inside(shot, pulse, point) {
    const { centre, origin } = shot;
    if (pulse.linear || pulse.cross) {
      direction.subVectors(centre, origin).normalize();
      if (pulse.cross) {
        offset.subVectors(point, centre);
        direction.setY(0);
        if (direction.lengthSq() < 1e-7) direction.z = 1;
        if (pulse.index) direction.set(-direction.z, 0, direction.x);
        direction.normalize();
      } else {
        offset.subVectors(point, origin);
        if (shot.skill.id === 'tuxing' && offset.lengthSq() < 1.95 ** 2) return true;
      }
      const along = offset.dot(direction);
      const far = centre.distanceTo(origin) * (shot.end ?
        shot.end.distanceTo(origin)/Math.max(.001, shot.initial.distanceTo(origin)) : 1);
      if (pulse.cross ? Math.abs(along) > 5 : along < 0 || along > far + .15) return false;
      return offset.addScaledVector(direction, -along).lengthSq() <= pulse.radius ** 2;
    }
    const distance = point.distanceTo(centre);
    return distance >= pulse.inner && distance <= pulse.radius;
  }

  function landed(shot, pulse, name, point) {
    hits++;
    shot.hits++;
    lastHit = shot.lastHit = name;
    art.impact(shot, point, 1.38*spellFactor(pulse, point.distanceTo(shot.centre)));
  }
  function impact(shot, pulse) {
    const { target, centre, origin, links } = shot;
    sound(shot.skill, 'land', pulse.index);
    if (target.practice) art.impact(shot, centre, 1.36);
    if (mode === 'range' && target.hit) {
      // A training prop is a single life. The provider validates its original
      // generation and owns the reset. Later pulses must not hit its respawn.
      if (!pulse.index && target.hit(centre.clone())) landed(shot, pulse, target.name, centre);
    }
    const shift = shot.anchor && vec3().subVectors(shot.anchor,shot.startAnchor);
    let previous = shift ? origin.clone().add(shift) : origin;
    for (const candidate of links || candidates(target.visit,!target.practice && hunting(mode))) {
      const at = candidate.point;
      const local = shift ? at.clone().sub(shift) : at;
      if (links) {
        if (previous !== origin && previous.distanceToSquared(at) > 9.5 ** 2) break;
      } else if (!inside(shot, pulse, local)) continue;
      const result = candidate.masked
        ? people.exposed(previous,at) && people.hit({kind:'spell',id:candidate.id,point:at,direction:direction.subVectors(at,previous)})
        : hunt.hit(candidate, previous, at.clone());
      if (!result?.hit) {
        if (links) break;
        continue;
      }
      landed(shot, pulse, candidate.name, local);
      if (!candidate.masked && hunting(mode)) shot.loot = true;
      if (links) previous = at;
    }
    if (shot.next === shot.pulses.length && (!target.practice || shot.hits) && (mode !== 'dragon' || shot.hits)) {
      const result = !shot.hits ? '未命中' : shot.hits === 1 ? '命中' + shot.lastHit : '命中 ' + shot.hits + ' 个目标';
      notice(shot.skill.name + ' · ' + result + (shot.loot ? ' · 靠近后拾取' : ''));
    }
  }

  function update(dt, kind) {
    if (!mode) return;
    if (mode !== kind) { clear(); return; }
    if(blades?.active&&dt>0){
      blades.update(dt);
      bladeStage?.wake?.();
      if(!blades.active)bladeStage=null;
    }
    if (!active.length || !(dt > 0)) return;
    for (let i = 0; i < active.length; ) {
      const shot = active[i];
      shot.age += dt;
      if (shot.skill.shield) {
        shieldTime = Math.max(0, shot.lifetime - shot.age);
        if (!shieldTime) shield = 0;
        source(kind, shot.provider, true, shot.stage, shot.centre);
      } else if (!shot.next) {
        // Follow the moving target only until contact. The remaining waves
        // and traps stay at that exact point and query the current occupants.
        const point = shot.target.point;
        if (valid(point) && point.distanceToSquared(shot.initial) <= (2 + 32*shot.age) ** 2) {
          shot.centre.copy(point);
        }
      }
      while (shot.next < shot.pulses.length && shot.pulses[shot.next].delay <= shot.age + 1e-8) {
        impact(shot, shot.pulses[shot.next++]);
      }
      shot.stage?.wake?.();
      if (shot.age >= shot.lifetime) {
        art.finish(shot);
        active.splice(i, 1);
        // Inspection keeps the last landing, never the rig or a live target.
        shot.frame = shot.provider = shot.links = shot.stage = shot.anchor = null;
        shot.target = { name:shot.target.name,practice:!!shot.target.practice };
      } else {
        art.update(shot, dt, shieldTime);
        i++;
      }
    }
  }

  function clear() {
    for (const shot of active) art.finish(shot);
    active.length = 0;
    blades?.dispose();
    blades=bladeStage=null;
    art.dispose();
    last = hunt = null;
    lastHit = mode = '';
    shield = shieldTime = hits = casts = 0;
  }
  return {
    cast, blade, update, clear,
    get status() {
      const skill = currentSkySkill();
      return {
        mode, id:skill?.id || '', name:skill?.name || '', cooldown:skill ? skyRemaining(skill.id) : 0,
        casts, hits, shield, shieldTime, lastHit, target:last?.target.name || '',
        lastSkill:last?.skill.id || '', origin:last?.origin.toArray() || null, point:last?.centre.toArray() || null,
        pending:active.reduce((sum, a) => sum + a.pulses.length - a.next, 0),
        active:active.length,age:last?.age||0,pulses:last?.next||0,practice:!!last?.target.practice,
        effects:last?.frame?.fx.status||null,
        swordActive:!!blades?.active,swordCue:blades?.current??null,
      };
    },
  };
}
