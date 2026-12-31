import { clamp } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { erlangWaveMotion } from '../../equipment/domain/forms.js';
import { arenaCraters, craterLife, craterLimit, craterRadius } from '../domain/arena-craters.js';
import { erlangEffects } from '../rendering/erlang-effects.js';

export const erlangCooldown = 18;
const launchTimes = [.66, 1.17, 1.68];
const distanceXZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function erlangUltimate({ scene, terrain, walker, opponents, announce, impact }) {
  const shots = [];
  let effects, cast, cooldown = 0;
  const base = terrain.baseGround ?? terrain.ground;
  function targetFrom(origin) {
    let closest, rank = Infinity;
    for (const enemy of opponents.people) {
      if (!enemy.hp) continue;
      // Send successive waves at different groups when possible.
      const covered = shots.some(shot => distanceXZ(enemy.p, shot.goal) <= craterRadius);
      const distance = distanceXZ(origin, enemy.p) + (covered ? 10000 : 0);
      if (distance >= rank) continue;
      closest = enemy;
      rank = distance;
    }
    return closest;
  }
  function start(model, finish) {
    if (cast) return false;
    if (cooldown > 0) {
      announce('法天象地 · 冷却 ' + Math.ceil(cooldown) + ' 秒', .9);
      return false;
    }
    if (!opponents.remaining || !walker.vault(14)) return false;
    effects ??= erlangEffects(scene, terrain);
    cast = { model, finish, age:0, next:0, target:null, hits:[], launched:0, impacts:0, first:walker.firstPerson };
    cooldown = erlangCooldown;
    walker.setCombatView(false);
    announce('法天象地 · 腾空', 1.2);
    return true;
  }
  function launch(target) {
    const origin = cast.model.localToWorld(vec3().set(0, 0, erlangWaveMotion.tip));
    const goal = target.p.clone();
    const duration = clamp(.43 + distanceXZ(origin, goal) / 85, .46, 1.16);
    shots.push({ target, origin, goal, duration, age:0, mesh:effects.wave(),
      position:origin.clone(), previous:origin.clone() });
    cast.launched++;
  }
  function removeCrater(index) {
    const [crater] = arenaCraters.splice(index, 1);
    effects.removeCrater(crater.mesh);
  }
  function land({ goal }) {
    goal.y = base(goal.x, goal.z);
    if (arenaCraters.length >= craterLimit) removeCrater(0);
    arenaCraters.push({ center:goal, mesh:effects.crater(goal), age:0 });
    effects.syncCuts();
    impact();
    let hits = 0;
    for (const enemy of opponents.people) {
      if (!enemy.hp || distanceXZ(enemy.p, goal) > craterRadius) continue;
      cast.hits.push({ ...opponents.hurt(enemy, enemy.hp), point:enemy.p.clone() });
      enemy.p.y = terrain.ground(enemy.p.x, enemy.p.z);
      hits++;
    }
    cast.impacts++;
    announce('法天象地 · 剑气落地 · 淘汰 ' + hits, 1.3);
  }
  function finish(completed) {
    if (!cast) return;
    const previous = cast;
    cast = null;
    if (walker.attackForm === erlangWaveMotion) walker.clearStrike();
    walker.setCombatView(previous.first);
    previous.finish(completed ? { elapsed:previous.age, hits:previous.hits } : null);
  }
  function update(dt) {
    cooldown = Math.max(0, cooldown - dt);
    if (!cast && !arenaCraters.length) return;
    for (let i = arenaCraters.length - 1; i >= 0; i--) {
      const crater = arenaCraters[i];
      crater.age += dt;
      if (crater.age >= craterLife) {
        removeCrater(i);
        effects.syncCuts();
      } else effects.burn(crater);
    }
    if (cast) {
      cast.age += dt;
      const time = launchTimes[cast.next];
      if (walker.airborne && time !== undefined) {
        if (cast.age >= time - .23 && !cast.target) {
          cast.target = targetFrom(walker.position);
          if (cast.target) {
            const { x, z } = walker.position, target = cast.target.p;
            walker.faceView(Math.atan2(target.x - x, target.z - z), .45);
            walker.strike(erlangWaveMotion);
          }
        }
        if (cast.age >= time) {
          const target = cast.target?.hp ? cast.target : targetFrom(walker.position);
          if (target) launch(target);
          cast.target = null;
          cast.next++;
        }
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        const shot = shots[i];
        if (!shot.target.hp) shot.target = targetFrom(shot.position) ?? shot.target;
        if (shot.target.hp) shot.goal.copy(shot.target.p);
        shot.goal.y = base(shot.goal.x, shot.goal.z);
        shot.age += dt;
        const progress = Math.min(1, shot.age / shot.duration);
        shot.previous.copy(shot.position);
        shot.position.lerpVectors(shot.origin, shot.goal, progress);
        shot.position.y += 2.6 * Math.sin(progress * Math.PI);
        if (progress < 1) {
          shot.position.y = Math.max(shot.position.y, base(shot.position.x, shot.position.z) + (1 - progress) * 1.5);
          effects.fly(shot);
        } else {
          shot.mesh.removeFromParent();
          shots.splice(i, 1);
          land(shot);
        }
      }
      if (cast.age > .08 && !walker.airborne && !shots.length) finish(true);
    }
    effects.flush();
  }
  function clear(reset = false) {
    for (const shot of shots) shot.mesh.removeFromParent();
    shots.length = 0;
    finish(false);
    while (arenaCraters.length) removeCrater(arenaCraters.length - 1);
    if (reset) cooldown = 0;
    effects?.syncCuts();
    effects?.flush();
  }
  return { start, update, clear,
    get casting() { return !!cast; },
    get cooldown() { return cooldown; },
    get status() {
      return { cooldown, phase:cast ? 'airborne' : 'ready', launched:cast?.launched ?? 0,
        impacts:cast?.impacts ?? 0, hits:cast?.hits.length ?? 0,
        craters:arenaCraters.map(({ center, age }) => ({ center:center.toArray(), radius:craterRadius, age })) };
    },
  };
}
