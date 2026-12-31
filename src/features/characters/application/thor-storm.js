import { smoothstep } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { lightningCue } from '../../../engine/resources/audio-events.js';
import { thunderstorm } from '../domain/characters.js';
import { createThorStormEffects } from '../rendering/thor-storm-effects.js';

const firstBolt = .86;
const interval = .082;
const auraAt = firstBolt + thunderstorm.bolts * interval;
const apparitionAt = auraAt + .48;
const finishAt = thunderstorm.seconds;
const lift = 6.2;

export function createThorStorm({ target, announce, clock = () => performance.now() * .001,
  makeEffects = createThorStormEffects, thunder = lightningCue.emit }) {
  const base = vec3(), caster = vec3(), air = vec3(), forward = vec3();
  let effects, cast;
  let status = null;

  function clear() {
    if (!cast) return;
    cast.appearance?.glow(0);
    endFlightView();
    cast = null;
    effects?.clear();
    status.phase = 'finished';
  }

  function endFlightView() {
    if (!cast.appearance?.restore) return;
    cast.appearance.restore();
    cast.appearance.restore = null;
  }

  function start(stage) {
    clear();
    const {scene, camera, origin, currentOrigin, direction, yaw, launch, wake} = stage;
    const facing = direction ? forward.copy(direction) : camera.getWorldDirection(forward);
    const angle = yaw ?? (Math.hypot(facing.x, facing.z) > .01 ? Math.atan2(facing.x, facing.z) : Math.PI);
    if (origin) base.copy(origin);
    else {
      base.copy(camera.position).addScaledVector(forward.setY(0).normalize(), 9);
      base.y -= 2.8;
    }
    cast = {scene, origin, currentOrigin, angle, appearance:launch?.(), wake, started:clock(), next:0, seen:new Set()};
    status = {phase:'rise', launched:0, hits:0, lightRadius:thunderstorm.lightRadius, spirit:false};
    wake?.();
  }

  function frame(scene, camera) {
    if (!cast) return false;
    if (scene !== cast.scene) {
      clear();
      return false;
    }
    const age = Math.max(0, clock() - cast.started);
    if (age >= finishAt) {
      clear();
      return false;
    }
    effects ??= makeEffects();
    effects.mount(scene);
    effects.prune(age);
    cast.wake?.();
    const origin = cast.currentOrigin?.() ?? cast.origin;
    if (origin) base.copy(origin);
    caster.copy(base);
    if (!cast.appearance) {
      caster.y += lift * smoothstep(age, 0, firstBolt) *
        (1 - smoothstep(age, auraAt + .7, auraAt + 2.1));
    }
    air.copy(caster).y += 1.9;

    while (cast.next < thunderstorm.bolts && age >= firstBolt + cast.next * interval) {
      cast.next++;
      const enemy = target(scene, base, cast.seen, thunderstorm.reach);
      if (!enemy) break;
      cast.seen.add(enemy.id);
      const point = enemy.strike();
      if (!point) continue;
      effects.bolt(air, point, age);
      status.launched++;
      status.hits++;
      if (status.hits === 1) {
        const distance = camera.position.distanceTo(air);
        thunder({x:air.x, z:air.z, distance, delay:distance / 343, intensity:.92, hostile:true});
      }
    }
    if (age >= auraAt && ['rise','bolts'].includes(status.phase) && status.hits) {
      announce?.(thunderstorm.name + ' · 落雷命中 ' + status.hits + ' 人');
    }
    if (age >= 3.1) endFlightView();
    const fade = 1 - smoothstep(age, finishAt - .9, finishAt);
    const aura = fade * smoothstep(age, auraAt, apparitionAt);
    const apparition = fade * smoothstep(age, apparitionAt, apparitionAt + .65);
    cast.appearance?.glow(aura);
    effects.draw({age, caster, yaw:cast.angle, aura, apparition, physical:!!cast.appearance, camera});
    status.phase = age < firstBolt ? 'rise' : age < auraAt ? 'bolts' : age < apparitionAt ? 'aura' : 'apparition';
    status.spirit = apparition > 0;
    return age < apparitionAt;
  }

  return {start, frame, clear, get status() { return status; }};
}
