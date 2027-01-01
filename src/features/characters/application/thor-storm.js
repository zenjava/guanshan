import { smoothstep } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { lightningCue } from '../../../engine/resources/audio-events.js';
import { createStormDomain } from '../domain/storm-domain.js';
import { thunderstorm } from '../domain/characters.js';
import { createThorStormEffects } from '../rendering/thor-storm-effects.js';
import { thunderAt } from './thunder-cue.js';

const firstBolt = .86;
const interval = .082;
const auraAt = firstBolt + thunderstorm.bolts * interval;
const apparitionAt = auraAt + .48;
const finishAt = thunderstorm.seconds;
const lift = 6.2;
const cloudPeriod = 2.63, leaderTime = .086;

export function createThorStorm({target, domain, announce, weather, clock, liveStage, makeEffects = createThorStormEffects,
  cue = lightningCue.emit, thunder = cue}) {
  const base = vec3(), caster = vec3(), air = vec3(), forward = vec3();
  let effects, cast;
  let status = null;

  function clear() {
    if (!cast) return;
    cast.appearance?.glow(0);
    endFlightView();
    cast.wake?.();
    cast = null;
    effects?.clear();
    weather?.endStorm();
    cue({thor:'end'});
    status.phase = 'finished';
    status.spirit = false;
    status.lightRadius = 0;
  }

  function endFlightView() {
    if (!cast.appearance?.restore) return;
    cast.appearance.restore();
    cast.appearance.restore = null;
  }

  function start(stage) {
    clear();
    const {scene, camera, origin, currentOrigin, direction, yaw, launch, wake, floorAt, hammerTip, actor} = stage;
    const facing = direction ? forward.copy(direction) : camera.getWorldDirection(forward);
    const angle = yaw ?? (Math.hypot(facing.x, facing.z) > .01 ? Math.atan2(facing.x, facing.z) : Math.PI);
    if (origin) base.copy(origin);
    else {
      base.copy(camera.position).addScaledVector(forward.setY(0).normalize(), 9);
      base.y -= 2.8;
    }
    cast = {scene, camera, mode:stage.mode, origin, currentOrigin, angle, appearance:launch?.(), wake, floorAt, hammerTip, actor,
      started:clock?.(), paused:false, next:0, cloudIndex:-1, seen:new Set(), pending:[]};
    status = {phase:'rise', age:0, launched:0, hits:0, lightRadius:thunderstorm.lightRadius, spirit:false};
    if (domain) {
      cast.domain = createStormDomain(domain,firstBolt,finishAt);
      cast.announceAt = auraAt;
      Object.assign(status, {waves:0, affected:0, radius:domain.radius, intervalMs:domain.intervalMs,
        limit:domain.limit, damage:thunderstorm.damage});
    }
    cue({thor:'begin', independent:!!weather?.localStorm(scene)});
    wake?.();
  }

  // All maps supply the same skill tick. Menu time, hidden tabs and a second
  // render for a screenshot or resize cannot spend another combat interval.
  function advance(dt) {
    if (!cast) return;
    const stage = liveStage?.();
    if (stage && (stage.scene !== cast.scene || (stage.mode==='arena') !== (cast.mode==='arena'))) {
      clear();
      return;
    }
    const paused = !!liveStage && !stage;
    if (paused !== cast.paused) {
      cast.paused = paused;
      cue({thor:paused?'suspend':'resume'});
    }
    if (!(dt > 0) || paused) return;
    status.age += dt;
    if (cast.domain) {
      const origin = stage?.origin ?? cast.currentOrigin?.() ?? cast.origin;
      if (origin) base.copy(origin);
      cast.camera = stage?.camera ?? cast.camera;
      status.radius = domain.radius;
      status.intervalMs = domain.intervalMs;
      status.limit = domain.limit;
      while (cast.pending.length && status.age-cast.pending[0].at>.58) cast.pending.shift();
      cast.domain.advance(status.age, nearest, wave);
      status.lightRadius = thunderstorm.lightRadius + (domain.radius-thunderstorm.lightRadius) *
        smoothstep(status.age,.1,firstBolt);
    }
    if (status.age >= finishAt - 1e-8) {
      status.age = finishAt;
      clear();
    } else cast.wake?.();
  }

  function clouds(age, camera, soft) {
    const n = Math.floor((age-firstBolt+leaderTime) / cloudPeriod);
    if (n < 0) return 0;
    const t = age - firstBolt - n*cloudPeriod;
    if (n !== cast.cloudIndex) {
      cast.cloudIndex = n;
      // Keep the distant leader suspended above the horizon. It cannot
      // masquerade as a missed hit on the ground or strike a bystander.
      camera.getWorldDirection(forward).setY(0);
      if (forward.lengthSq() < .001) forward.set(0,0,-1);
      forward.normalize();
      const lateral = (n%2 ? -1 : 1) * (23 + Math.random()*32);
      const foot = camera.position.clone().addScaledVector(forward, 105+Math.random()*53);
      foot.x += lateral * forward.z;
      foot.z -= lateral * forward.x;
      foot.y += 3.1 + Math.random()*6;
      const head = foot.clone().add(vec3(-18 + Math.random()*36, 135, -27 + Math.random()*54));
      cast.sky = {head,foot,heard:false};
      effects.cloud(head,foot,age);
    }
    const {head,foot,heard} = cast.sky;
    if (!heard && t>=0) {
      const point = n===0 ? air : foot;
      cue(thunderAt(n===0 ? 'charge' : 'cloud', point, camera, weather?.soundSpeed()));
      cast.sky.heard = true;
    }
    const pulse = smoothstep(t,-leaderTime,soft?.19:.032) * Math.exp(-Math.max(0,t-(soft?.19:.085))*(soft?2.8:5.7));
    weather?.setStormLight(head, foot, pulse*(soft?.085:.49));
    return pulse;
  }

  function nearest(excluded, radius) {
    return target(cast.scene, base, excluded, radius);
  }

  // Commit damage on the simulation clock. The render pass may run twice or
  // skip frames, so it consumes only immutable positions for successful hits.
  function wave(at, enemies) {
    status.waves++;
    let sounded = false;
    for (const enemy of enemies) {
      const point = enemy.strike();
      if (!point) continue;
      status.launched++;
      status.hits++;
      cast.seen.add(enemy.id);
      status.affected = cast.seen.size;
      if (status.age-at > .58) continue;
      cast.pending.push({at, point:point.clone()});
      if (!sounded) {
        thunder(thunderAt('hit',point,cast.camera,weather?.soundSpeed()));
        sounded = true;
      }
    }
  }

  function opening(age, camera) {
    // The standalone opening without a sustained domain retains a single
    // pass over the ten nearest distinct targets.
    while (cast.next < thunderstorm.bolts && age >= firstBolt + cast.next * interval) {
      cast.next++;
      const enemy = nearest(cast.seen, thunderstorm.reach);
      if (!enemy) break;
      cast.seen.add(enemy.id);
      const point = enemy.strike();
      if (!point) continue;
      effects.bolt(air,point,age,cast.floorAt);
      status.launched++;
      status.hits++;
      const emit = status.hits===1 ? thunder : cue;
      emit(thunderAt('hit',point,camera,weather?.soundSpeed()));
    }
  }

  function frame(scene, camera) {
    if (!cast) return false;
    if (scene !== cast.scene) {
      clear();
      return false;
    }
    if (clock) advance(clock() - cast.started - status.age);
    if (!cast || cast.paused) return false;
    const age = status.age;
    if (age >= finishAt) {
      clear();
      return false;
    }
    effects ??= makeEffects();
    effects.mount(scene);
    effects.prune(age);
    cast.wake?.();
    if (!cast.domain) {
      const origin = cast.currentOrigin?.() ?? cast.origin;
      if (origin) base.copy(origin);
    }
    caster.copy(base);
    if (!cast.appearance) {
      caster.y += lift * smoothstep(age, 0, firstBolt) *
        (1 - smoothstep(age, auraAt + .7, auraAt + 2.1));
    }
    air.copy(caster).y += 1.9;
    const soft = weather?.softLightning() ?? false;
    const pulse = clouds(age,camera,soft);
    if (cast.domain) {
      for (const hit of cast.pending) {
        if (age-hit.at < .58) effects.bolt(air,hit.point,hit.at,cast.floorAt);
      }
      cast.pending.length = 0;
      if (age >= cast.announceAt && status.hits !== cast.announced) {
        cast.announced = status.hits;
        cast.announceAt = age + 3.2;
        announce?.('雷暴领域 · ' + domain.radius + ' 米 · ' +
          (status.hits ? '击中 ' + status.affected + ' 人，共 ' + status.hits + ' 次' : '每波至多 ' + domain.limit + ' 人'));
      }
    } else {
      opening(age,camera);
      if (age >= auraAt && ['rise','bolts'].includes(status.phase) && status.hits) {
        announce?.(thunderstorm.name + ' · 落雷命中 ' + status.hits + ' 人');
      }
    }
    if (age >= 3.1) endFlightView();
    const fade = 1 - smoothstep(age, finishAt - .9, finishAt);
    const aura = fade * smoothstep(age, auraAt, apparitionAt);
    const apparition = fade * smoothstep(age, apparitionAt, apparitionAt + .65);
    cast.appearance?.glow(.14*aura + (soft?.05:.19)*pulse);
    effects.draw({age, caster, yaw:cast.angle, aura, apparition, physical:!!cast.appearance, camera,
      pulse, soft, fade, hammerTip:cast.hammerTip, actor:cast.actor,
      domainRadius:cast.domain ? status.lightRadius : 0});
    status.phase = age < firstBolt ? 'rise' : age < auraAt ? 'bolts' : age < apparitionAt ? 'aura' : 'apparition';
    status.spirit = apparition > 0;
    return age < apparitionAt;
  }

  return {start, advance, frame, clear,
    get light() { return cast ? effects?.light : null; },
    get status() { return status; },
  };
}
