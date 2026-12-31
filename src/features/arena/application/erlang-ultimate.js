import { clamp, smoothstep } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { erlangWaveMotion } from '../../equipment/domain/forms.js';
import { arenaCraters, craterLife, craterLimit, craterRadius } from '../domain/arena-craters.js';
import { erlangEffects } from '../rendering/erlang-effects.js';

export const erlangCooldown = 18;
export const erlangDuration = 10;
const giantSize = 9;
const volleys = [
  [.66, 1], [1.17, 1], [1.68, 1], [2.55, 3], [3.35, 1], [4.12, 1],
  [4.95, 3], [5.72, 1], [6.48, 1], [7.22, 3], [8, 1], [8.78, 1],
];
const distanceXZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function erlangUltimate({ scene, terrain, walker, opponents, announce, impact, travel = false }) {
  const shots = [], craters = travel ? [] : arenaCraters;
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
    if ((!travel && !opponents.remaining) || !walker.vault(14)) return false;
    effects ??= erlangEffects(scene, terrain, craters, !travel);
    cast = { model, finish, age:0, next:0, target:null, prepared:false, lastGoal:null,
      hits:[], launched:0, impacts:0, heavyVolleys:0, scale:1, first:walker.firstPerson };
    if (travel) {
      const angle = walker.heading;
      cast.lastGoal = walker.position.clone().add(vec3(Math.sin(angle)*9,0,Math.cos(angle)*9));
    }
    cooldown = erlangCooldown;
    walker.setCombatView(false);
    walker.setCombatGiant(1, true);
    announce('法天象地 · 巨化腾空 · 10 秒', 1.2);
    return true;
  }
  function launch(target, heavy) {
    const destination = target?.p ?? cast.lastGoal;
    if (!destination) return;
    const origin = cast.model.localToWorld(vec3().set(0, 0, erlangWaveMotion.tip));
    const goal = destination.clone();
    cast.lastGoal = goal.clone();
    const duration = clamp(.43 + distanceXZ(origin, goal) / 85, .46, 1.16);
    shots.push({ target, heavy, origin, goal, duration, age:0, mesh:effects.wave(),
      position:origin.clone(), previous:origin.clone() });
    cast.launched++;
  }
  function removeCrater(index) {
    const [crater] = craters.splice(index, 1);
    effects.removeCrater(crater.mesh);
  }
  function land({ goal, heavy }) {
    goal.y = base(goal.x, goal.z);
    cast.lastGoal = goal.clone();
    const overlapping = craters.findIndex(({center}) => distanceXZ(center, goal) < .24);
    if (overlapping >= 0) removeCrater(overlapping);
    else if (craters.length >= craterLimit) removeCrater(0);
    craters.push({ center:goal, mesh:effects.crater(goal), age:0 });
    effects.syncCuts();
    impact();
    let hits = 0;
    for (const enemy of opponents.people) {
      if (!enemy.hp || distanceXZ(enemy.p, goal) > craterRadius) continue;
      cast.hits.push({ ...opponents.hurt(enemy, enemy.hp, goal), point:enemy.p.clone() });
      if (!travel) enemy.p.y = terrain.ground(enemy.p.x, enemy.p.z);
      hits++;
    }
    cast.impacts++;
    announce('法天象地 · ' + (heavy ? '重炮轰击' : '剑气落地') + ' · 淘汰 ' + hits, 1.3);
  }
  function finish(completed) {
    for (const shot of shots) shot.mesh.removeFromParent();
    shots.length = 0;
    if (!cast) return;
    const previous = cast;
    cast = null;
    if (walker.attackForm === erlangWaveMotion) walker.clearStrike();
    walker.setCombatGiant(1, false);
    walker.setCombatView(previous.first);
    previous.finish?.(completed ? { elapsed:previous.age, hits:previous.hits } : null);
  }
  function fireVolleys() {
    while (cast.next < volleys.length) {
      const [time, count] = volleys[cast.next];
      if (!cast.prepared && cast.age >= time - .23) {
        cast.prepared = true;
        cast.target = targetFrom(walker.position);
        const goal = cast.target?.p ?? cast.lastGoal;
        if (goal) {
          const { x, z } = walker.position;
          walker.faceView(Math.atan2(goal.x - x, goal.z - z), .45);
          walker.strike(erlangWaveMotion);
        }
      }
      if (cast.age < time) return;
      const heavy = count > 1;
      if (heavy) cast.heavyVolleys++;
      for (let i = 0; i < count; i++) {
        const target = i === 0 && cast.target?.hp ? cast.target : targetFrom(walker.position);
        launch(target, heavy);
      }
      cast.target = null;
      cast.prepared = false;
      cast.next++;
    }
  }
  function update(dt) {
    cooldown = Math.max(0, cooldown - dt);
    if (!cast && !craters.length) return;
    for (let i = craters.length - 1; i >= 0; i--) {
      const crater = craters[i];
      crater.age += dt;
      if (crater.age >= craterLife) {
        removeCrater(i);
        effects.syncCuts();
      } else effects.burn(crater);
    }
    if (cast) {
      const remaining = erlangDuration - cast.age;
      const step = remaining <= dt + 1e-8 ? remaining : dt;
      cast.age = step === remaining ? erlangDuration : cast.age + step;
      cast.scale = 1 + (giantSize - 1) * smoothstep(cast.age, 0, .55) *
        (1 - smoothstep(cast.age, 9.5, erlangDuration));
      walker.setCombatGiant(cast.scale, true);
      fireVolleys();
      for (let i = shots.length - 1; i >= 0; i--) {
        const shot = shots[i];
        if (!shot.target?.hp) shot.target = targetFrom(shot.position);
        if (shot.target?.hp) shot.goal.copy(shot.target.p);
        shot.goal.y = base(shot.goal.x, shot.goal.z);
        shot.age += step;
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
      if (cast.age >= erlangDuration) finish(true);
    }
    effects.flush();
  }
  function clear(reset = false) {
    finish(false);
    while (craters.length) removeCrater(craters.length - 1);
    if (reset) cooldown = 0;
    effects?.syncCuts();
    effects?.flush();
  }
  function dispose() {
    clear(true);
    effects?.dispose();
    effects = null;
  }
  return { start, update, clear, dispose,
    get active() { return !!cast || craters.length > 0; },
    get casting() { return !!cast; },
    get cooldown() { return cooldown; },
    get remaining() { return cast ? erlangDuration - cast.age : 0; },
    get status() {
      return { cooldown, phase:cast ? 'airborne' : 'ready', launched:cast?.launched ?? 0,
        remaining:cast ? erlangDuration - cast.age : 0, scale:cast?.scale ?? 1,
        heavyVolleys:cast?.heavyVolleys ?? 0,
        impacts:cast?.impacts ?? 0, hits:cast?.hits.length ?? 0,
        craters:craters.map(({ center, age }) => ({ center:center.toArray(), radius:craterRadius, age })) };
    },
  };
}
