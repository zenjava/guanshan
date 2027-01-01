import { degToRad } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { coverDepth } from './arena-field.js';
import { createSkyEffects } from '../../sky/rendering/sky-combat-effects.js';
import { sourceHeight, targetHeight } from '../../skills/rendering/accents.js';
import { currentSkySkill, learnedSkySkill, skyRemaining, useSkySkill, spellPulses, spellFactor } from '../../skills/storage/sky-skills.js';

const V = () => vec3();
const { min, max } = Math;
const chest = (a) => a.p.clone().setY(a.p.y + 1.24 - .36 * a.low);
const soundIndex = id => id === 'lei' || id === 'ziya' || id === 'rulai' ? 3 : id === 'nezha' || id === 'xianglong' ? 2 : 1;
function clearPath(from, to) {
  const dir = V().subVectors(to, from);
  const d = dir.length();
  return d < .001 || coverDepth(from, dir.multiplyScalar(1 / d), d) >= d - .03;
}

// The equipment slot can change mid-match. A cast, its delayed impacts and
// its ward each keep the original book, independently of the current slot.
export function createArenaSky({ scene, camera, walker, terrain, mounted, red, announce, sound }) {
  const reach = mounted ? 65 : 46;
  const s = {
    id:'', name:'', color:'', description:'', cooldown:0, cooldownMax:0,
    shield:0, shieldTime:0, shieldId:'', casts:0, hits:0, damage:0, absorbed:0,
  };
  const pending = [], wardAt = V();
  let elapsed = 0, selected = null, ward = null, fx = null;

  function refresh() {
    const skill = currentSkySkill();
    if (skill !== selected) {
      selected = skill;
      s.id = skill?.id || '';
      s.name = skill?.name || '';
      s.color = skill?.color || '';
      s.description = skill?.description || '';
      s.cooldownMax = skill?.cooldown || 0;
    }
    s.cooldown = skill ? skyRemaining(skill.id) : 0;
    return skill ? s : null;
  }
  refresh();

  function shieldPoint() {
    if (!mounted) return walker.position;
    wardAt.copy(mounted.rider);
    wardAt.y -= .84;
    return wardAt;
  }
  function source() {
    if (mounted) return mounted.rider.clone();
    const p = walker.position.clone();
    p.y += walker.stance === 'prone' ? .29 : walker.stance === 'crouch' ? .78 : 1.14;
    return p;
  }
  function groundPoint(p) {
    return p.clone().setY(terrain.ground(p.x,p.z) + .15);
  }

  // Resolve the actual crosshair, including a magnified scope and the long
  // third-person boom. A dragon casts from the seated rider, not the ground.
  function target(skill, origin) {
    const eye = camera.getWorldPosition(V()), forward = camera.getWorldDirection(V());
    const cone = Math.tan(degToRad(min(19, camera.fov * .32)));
    const ground = skill.id === 'tuxing' ? groundPoint(origin) : null;
    let best = Infinity, chosen = null;
    for (const a of red.people) {
      if (!a.hp) continue;
      const at = chest(a), dir = at.clone().sub(eye);
      if (at.distanceToSquared(origin) > reach * reach) continue;
      const depth = dir.dot(forward);
      if (depth < .01) continue;
      const miss = dir.addScaledVector(forward,-depth).length();
      const locked = mounted && mounted.lockId === a.id;
      if (!locked && miss > (mounted ? min(2.9, .48 + depth * .047) : .32 + depth * cone)) continue;
      const rank = locked ? -1 : miss / depth + depth * .001;
      if (rank >= best || !clearPath(eye,at) || !clearPath(origin,at)) continue;
      if (ground && !clearPath(ground,groundPoint(a.p))) continue;
      chosen = a;
      best = rank;
    }
    return chosen;
  }
  function chain(first, origin) {
    const list = [first];
    while (list.length < 3) {
      const last = chest(list[list.length-1]);
      let next = null, range = 9.5;
      for (const a of red.people) {
        if (!a.hp || list.includes(a)) continue;
        const at = chest(a), d = last.distanceTo(at);
        if (d >= range || !clearPath(origin,at) || !clearPath(last,at)) continue;
        next = a;
        range = d;
      }
      if (!next) break;
      list.push(next);
    }
    return list;
  }
  // A downward beam must end at the first ground contact, even when the
  // rider is looking nearly straight down over the dragon's head.
  function beamLength(from, dir) {
    const end = coverDepth(from,dir,reach);
    if (dir.y >= -.001) return end;
    const p = V();
    for (let d = 0; d < end;) {
      let lo = d;
      d = min(end,d + .75);
      p.copy(from).addScaledVector(dir,d);
      if (p.y > terrain.ground(p.x,p.z)) continue;
      for (let j=0;j<6;j++) {
        const mid = .5 * (lo+d);
        p.copy(from).addScaledVector(dir,mid);
        if (p.y > terrain.ground(p.x,p.z)) lo = mid;
        else d = mid;
      }
      return lo;
    }
    return end;
  }
  function hurt(a, amount, skill) {
    const actual = min(a.hp,amount);
    if (!actual || !red.hurt(a,amount).hit) return;
    s.hits++;
    s.damage += actual;
    fx.burst(a.p,skill.color,1.36);
  }
  function schedule(skill, delay, impact, pulse=0) {
    // A newly equipped quick spell may land between two pulses of an older
    // one. Keep insertion order for impacts at the same simulation time.
    const time = elapsed + delay;
    let i = pending.length;
    while (i && pending[i-1].time > time) i--;
    pending.splice(i,0,{time,impact,skill,pulse,roster:red.people});
  }

  function launch(skill, first, origin) {
    const id = skill.id, spot = first.p.clone(), centre = chest(first);
    if (id === 'lei') {
      const from = origin.clone().setY(origin.y - .9);
      if (first.practice) {
        fx.spell(id,from,spot,skill.delay);
        schedule(skill,skill.delay,()=>fx.burst(spot,skill.color,1.1));
        return;
      }
      const targets = chain(first,origin);
      fx.spell(id,from,spot,skill.delay,targets.slice(1).map(a => a.p));
      schedule(skill,skill.delay,() => {
        let previous = origin;
        for (const [i,a] of targets.entries()) {
          const at = chest(a);
          if (!clearPath(previous,at) || !clearPath(origin,at)) break;
          hurt(a,[114,88,72][i],skill);
          previous = at;
        }
      });
      return;
    }

    const earth = id === 'tuxing';
    const ray = earth ? groundPoint(origin) : origin;
    const aim = earth ? groundPoint(spot) : centre;
    const dir = aim.clone().sub(ray).normalize();
    const linear = id === 'yang' || skill.linear;
    const length = linear ? min(beamLength(ray,dir),id==='xianglong'?ray.distanceTo(aim)+.15:reach) : 0;
    const flat = dir.clone().setY(0);
    if (flat.lengthSq() < 1e-7) flat.set(Math.sin(walker.viewYaw),0,Math.cos(walker.viewYaw));
    flat.normalize();
    const across = V().set(-flat.z,0,flat.x);
    const from = origin.clone(), end = spot.clone();
    // The shared effects use feet as the anchor for each specific weapon.
    // Match the art's offsets to the 3-D collision ray and keep ground
    // eruptions on the terrain at any mount altitude.
    if (earth) {
      from.copy(ray); from.y -= .15;
      end.copy(ray).addScaledVector(dir,length);
      end.y = terrain.ground(end.x,end.z);
    } else {
      from.y -= sourceHeight[id] ?? .9;
      if (linear && !skill.splash) {
        end.copy(ray).addScaledVector(dir,length);
        end.y -= targetHeight[id] ?? .96;
      }
    }
    fx.spell(id,from,end,skill.delay);
    const power = id === 'yang' ? 118 : id === 'nezha' ? 61 : id === 'ziya' ? 120 :
      Math.round(skill.damage * 2.62);
    for (const pulse of spellPulses(skill)) {
      schedule(skill,pulse.delay,() => {
        for (const a of red.people) {
          if (!a.hp) continue;
          const at = chest(a), d = a.p.distanceTo(spot);
          if (pulse.linear) {
            const point = earth ? groundPoint(a.p) : at;
            const off = point.clone().sub(ray), along = off.dot(dir);
            const nearFeet = earth && off.lengthSq() <= 1.95 ** 2;
            if (!nearFeet && (along < 0 || along > length + .03 ||
                off.addScaledVector(dir,-along).length() > pulse.radius)) continue;
            if (earth && !clearPath(ray,point)) continue;
          } else {
            if (pulse.cross) {
              // A cross is laid across the ground, even for an aerial cast.
              const off = a.p.clone().sub(spot).setY(0), axis = pulse.index ? across : flat;
              const along = off.dot(axis);
              if (Math.abs(along) > 5 || off.addScaledVector(axis,-along).length() > pulse.radius) continue;
            } else if (d > pulse.radius || d < pulse.inner) continue;
            if (!clearPath(centre,at)) continue;
          }
          if (clearPath(origin,at)) hurt(a,Math.round(power * spellFactor(pulse,d)),skill);
        }
      },pulse.index);
    }
  }

  function cast(id) {
    refresh();
    const skill = id ? learnedSkySkill(id) : selected;
    if (!skill) {
      announce('请先在技能窗口学习并装备一项技能',1.05);
      return false;
    }
    const remaining=skyRemaining(skill.id);
    if (remaining > 0) {
      announce(skill.name + ' · 还需 ' + remaining.toFixed(1) + ' 秒',.7);
      return false;
    }
    const origin = source();
    let first = skill.shield ? null : target(skill,origin);
    if (!skill.shield && !first) {
      // An empty reticle still fires down the sight line. Clamp to the
      // first obstruction; only the real, current roster can receive damage.
      const dir=camera.getWorldDirection(V());
      const far=mounted?27:15;
      const aim=camera.getWorldPosition(V()).addScaledVector(dir,far+camera.position.distanceTo(origin));
      dir.subVectors(aim,origin).normalize();
      const p=origin.clone().addScaledVector(dir,min(far,beamLength(origin,dir)));
      p.y=Math.max(p.y-1.24,terrain.ground(p.x,p.z)+.04);
      first={practice:true,name:'自由瞄准',p,low:0};
    }
    if (!useSkySkill(skill)) {
      refresh();
      return false;
    }
    fx ??= createSkyEffects(scene,camera);
    if(skill.innate&&!mounted)walker.castPalm?.(skill.id);
    s.cooldown = skyRemaining(selected?.id);
    s.lastCast=skill.id;
    if (skill.shield) {
      ward = skill;
      s.shieldId = skill.id;
      s.shield = skill.shield;
      s.shieldTime = skill.duration;
      const foot = shieldPoint();
      fx.spell(skill.id,foot,foot,0);
      announce('金斗护身 · 可抵消 ' + s.shield + ' 点伤害',1.05);
    } else {
      launch(skill,first,origin);
      announce(skill.name + ' · ' + first.name,.78);
    }
    sound('art',{index:soundIndex(skill.id),skill:skill.id,delay:skill.delay});
    s.casts++;
    return true;
  }
  function clearWard() {
    ward = null;
    s.shield = s.shieldTime = 0;
    s.shieldId = '';
  }
  function absorb(loss) {
    const stopped = min(loss,s.shield);
    if (!stopped) return loss;
    s.shield -= stopped;
    s.absorbed += stopped;
    fx.burst(shieldPoint(),ward.color);
    if (!s.shield) clearWard();
    announce('金斗抵挡 ' + stopped + ' · 护盾剩余 ' + s.shield,.62);
    return loss - stopped;
  }
  function update(dt) {
    refresh();
    if (!fx) return;
    elapsed += dt;
    if (ward) {
      s.shieldTime = max(0,s.shieldTime-dt);
      if (!s.shieldTime) clearWard();
    }
    while (pending.length && pending[0].time <= elapsed) {
      const hit = pending.shift();
      if (hit.roster !== red.people) continue;
      sound('land',{index:soundIndex(hit.skill.id),skill:hit.skill.id,pulse:hit.pulse});
      hit.impact();
    }
    fx.update(dt,null,shieldPoint(),s.shieldTime);
  }
  return {
    cast, absorb, update, refresh,
    get status() { return selected ? s : null; },
    dispose() {
      pending.length = 0;
      clearWard();
      fx?.dispose();
      fx = null;
    },
  };
}
