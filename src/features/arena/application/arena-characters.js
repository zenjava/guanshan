import { lightningCue } from '../../../engine/resources/audio-events.js';
import { thunderAt } from '../../characters/application/thunder-cue.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { animalForms, cloneCount, heroCooldowns, thunderRadius } from '../../characters/domain/characters.js';
import { wukongCloneMeshes } from '../../characters/rendering/wukong-clones.js';
import { formById } from '../../equipment/domain/forms.js';
import { formSkillEffects } from '../../equipment/rendering/form-skill-effects.js';
import { atField, inCover, openPath, arenaSite } from './arena-field.js';
import { worldArenaTerrain } from './arena-world.js';

const animals = ['', ...Object.keys(animalForms)];
const distanceXZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const goldenSlam = { ...formById.get('mjolnir'), color: 0xffc94d, goldLightning: true };
const cyclone = { ...formById.get('jian'), color: 0x70ffc2, cyclone: true };
const slashes = [-.28, .28, 0].map((angle, i) => ({
  offset: i * .16, damage: [40, 40, 46][i],
  zones: [{ kind: 'fan', radius: 8, sweep: Math.PI * .58, angle }],
}));
const slam = { zones: [{ kind: 'circle', radius: thunderRadius }] };
const cloneLife = 15;

export function arenaCharacters({ scene, camera, terrain, walker, opponents, announce, strikeForm, sound, travel = false }) {
  const clones = [], motion = worldArenaTerrain(terrain), targetRay = vec3(), from = vec3(), to = vec3();
  const effects = formSkillEffects(scene, (x, z) => terrain.ground(x, z));
  let cloneMeshes, cloneAge = 0, cooldown = 0, cast, hits = 0;
  function transform(id) {
    if (!walker.transform(id)) return false;
    sound('art', {skill:'transform'});
    announce(id ? '七十二变 · ' + animalForms[id] : '七十二变 · 恢复本体');
    return true;
  }
  function nextAnimal() {
    return transform(animals[(animals.indexOf(walker.animal) + 1) % animals.length]);
  }
  function groundFrom(p, x, z) {
    if (travel) return terrain.ground(x,z);
    if (!atField(x, z, -.25) || inCover(x, z, .23)) return NaN;
    return arenaSite.whole ? motion.step(p, x, z) : terrain.ground(x, z);
  }
  function summon() {
    cloneMeshes ??= wukongCloneMeshes(scene);
    cloneAge = 0;
    for (let i = 0; i < cloneCount; i++) {
      const p = walker.position.clone();
      const angle = walker.heading + (travel ? i * 2.399963 : i / cloneCount * 2 * Math.PI);
      const spread = travel ? 3.6 + Math.sqrt(i / cloneCount) * 9 : i % 2 ? 2.9 : 1.8;
      for (const radius of [spread, travel ? 3.4 : 1.2, .54]) {
        const x = p.x + Math.sin(angle) * radius, z = p.z + Math.cos(angle) * radius;
        const y = groundFrom(p, x, z);
        if (!Number.isFinite(y) || (!travel && !openPath(p, { x, z }, .23))) continue;
        p.set(x, y, z);
        break;
      }
      p.y = terrain.ground(p.x, p.z);
      clones.push({ p, yaw: angle, stride: i * 1.15, moving: 0, swing: 1,
        strikeIn: .42 + .07 * (i % 5), rethink: 0, preference: i % 2 ? 1 : -1, target: null });
    }
    cloneMeshes.update(clones, 0);
    announce(`毫毛分身 · ${cloneCount} 名分身参战`);
  }
  function approach(clone, enemy, dt) {
    const { p } = clone;
    const dx = enemy.p.x - p.x, dz = enemy.p.z - p.z;
    const yaw = Math.atan2(dx, dz), step = (4.4 + .36 * clone.preference) * dt;
    // Try either side of cover when the shortest step is obstructed.
    for (const angle of [0, .86 * clone.preference, -.86 * clone.preference, 1.5 * clone.preference]) {
      const x = p.x + Math.sin(yaw + angle) * step, z = p.z + Math.cos(yaw + angle) * step;
      const y = groundFrom(p, x, z);
      if (!Number.isFinite(y)) continue;
      p.set(x, y, z);
      clone.stride += step * 5.1;
      clone.yaw = yaw + angle;
      clone.moving = 1;
      break;
    }
  }
  function updateClones(dt, fighting) {
    if (!clones.length) return;
    cloneAge += dt;
    if (cloneAge >= cloneLife) {
      clearClones();
      return;
    }
    if (!fighting) return;
    for (const clone of clones) {
      const { p } = clone;
      clone.moving = 0;
      clone.swing += dt;
      clone.strikeIn -= dt;
      clone.rethink -= dt;
      if (clone.rethink <= 0 || (clone.target && !clone.target.hp)) {
        let nearest = 72;
        clone.target = null;
        for (const enemy of opponents.people) {
          if (!enemy.hp) continue;
          const distance = distanceXZ(p, enemy.p);
          if (distance >= nearest) continue;
          clone.target = enemy;
          nearest = distance;
        }
        clone.rethink = .22;
      }
      const enemy = clone.target;
      if (!enemy) continue;
      const reach = distanceXZ(p, enemy.p);
      if (reach > 1.95) {
        approach(clone, enemy, dt);
        continue;
      }
      clone.yaw = Math.atan2(enemy.p.x - p.x, enemy.p.z - p.z);
      from.copy(p).y += .98;
      to.copy(enemy.p).y += 1.05;
      const span = targetRay.subVectors(to, from).length();
      const blocked = Math.abs(p.y - enemy.p.y) > 1.34 ||
        (travel ? enemy.exposed && !enemy.exposed(from) :
          span > .02 && opponents.clearance(from, targetRay.multiplyScalar(1 / span), span) < span - .055);
      if (blocked) {
        approach(clone, enemy, dt);
      } else if (clone.strikeIn <= 0) {
        clone.swing = 0;
        clone.strikeIn = .86 + (clone.preference > 0 ? .14 : 0);
        if (opponents.hurt(enemy, 15, from).hit) hits++;
      }
    }
    cloneMeshes.update(clones, cloneAge);
  }
  function clearClones() {
    clones.length = 0;
    cloneMeshes?.update(clones, 0);
  }
  function start(gear) {
    const id = walker.avatar;
    if (!heroCooldowns[id] || cast || (!travel && (cooldown > 0 || !opponents.remaining))) return false;
    if (id === 'wukong') {
      summon();
      sound('art', {skill:'clones'});
    }
    else {
      const form = id === 'thor' ? goldenSlam : cyclone;
      if (!gear.beginCharacterStrike(form)) return false;
      sound('art', {form:form.id, delay:form.seconds*form.impact, ultimate:id==='thor'});
      walker.characterCast(id === 'zoro');
      cast = { form, age: 0, next: 0, origin: walker.position.clone(), heading: walker.heading };
    }
    cooldown = heroCooldowns[id];
    hits = 0;
    return true;
  }
  function crash(gear) {
    cast.origin.copy(walker.position);
    cast.origin.y = terrain.ground(cast.origin.x, cast.origin.z);
    for (const enemy of opponents.people) {
      if (!enemy.hp || distanceXZ(cast.origin, enemy.p) > thunderRadius) continue;
      if (opponents.hurt(enemy, enemy.hp, cast.origin).hit) hits++;
    }
    effects.show(cast, slam, gear.model);
    if (camera) lightningCue.emit(thunderAt('slam',cast.origin,camera));
    sound('weapon-impact', { form: 'mjolnir', formSound: [.56, 140], ultimate: true, hit:hits>0 });
    announce('雷神重砸 · 淘汰 ' + hits);
  }
  function update(dt, fighting, gear) {
    effects.update(dt);
    cooldown = Math.max(0, cooldown - dt);
    updateClones(dt, fighting);
    if (!cast) return;
    cast.age += dt;
    if (cast.form === goldenSlam) {
      if (cast.next === 0 && cast.age >= goldenSlam.seconds * goldenSlam.impact) {
        cast.next++;
        crash(gear);
      }
    } else {
      while (cast.next < slashes.length &&
          cast.age >= cyclone.seconds * cyclone.impact + slashes[cast.next].offset) {
        const pulse = slashes[cast.next++];
        const count = strikeForm(cast, pulse).length;
        hits += count;
        effects.show(cast, pulse);
        sound('weapon-impact', { form: 'jian', formSound: [1.5, 700 + cast.next * 80], hit:count>0, pulse:cast.next-1, pulses:slashes.length });
        announce('三刀流·裂风斩 · 命中 ' + hits + ' 次');
      }
    }
    if (cast.age >= cast.form.seconds + (cast.form === cyclone ? .27 : 0)) stopCast();
  }
  function stopCast() {
    if (!cast) return;
    if (walker.attackForm === cast.form) walker.clearStrike();
    walker.characterCast(false);
    cast = null;
  }
  function clear() {
    clearClones();
    stopCast();
    effects.clear();
    cooldown = hits = 0;
    if (!travel && !walker.marine) walker.transform('');
  }
  function dispose() {
    clear();
    cloneMeshes?.dispose();
    cloneMeshes = null;
  }
  return { clear, dispose, start, transform, nextAnimal, update,
    get casting() { return !!cast; },
    get active() { return !!cast || clones.length > 0; },
    get cooldown() { return cooldown; },
    get status() { return { avatar: walker.avatar, animal: walker.animal, clones: clones.length, cooldown, hits,
      casting: !!cast }; },
  };
}
