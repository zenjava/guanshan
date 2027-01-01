import { clamp, smoothstep } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import { linearColor } from '../../../engine/rendering/scene-queries.js';
import {duelCue} from '../../../engine/resources/audio-events.js';
import { BREEZE_PALM as palm, awardSkyBook, getSkySkill, learnedSkySkill, currentSkySkill, skyRemaining, useSkySkill, spellPulses, spellFactor } from '../../skills/storage/sky-skills.js';
import { createSkyEffects } from '../rendering/sky-combat-effects.js';

const { sin, cos, atan2, hypot, min, max, PI } = Math;
const V = (x = 0, z = 0) => vec3(x, 0, z);
const centre = V(0, 2);
const radius = 11.45;
const distance = (a, b) => hypot(b.x - a.x, b.z - a.z);
const heading = (a, b) => atan2(b.x - a.x, b.z - a.z);
const ahead = (p, angle, d) => vec3(p.x + sin(angle) * d, p.y, p.z + cos(angle) * d);
const reduce = (t, dt) => max(0, t - dt);
// Use the existing action bus so muting, focus loss and volume sliders
// apply to the island too. The island uses its own local coordinates.
const sound = (name, index = 1, skill, detail) =>
  duelCue.emit({ name, index, skill, ...detail });
const spellSound = (id) => id === 'lei' || id === 'ziya' || id === 'rulai' ? 3 : id === 'nezha' || id === 'xianglong' ? 2 : 1;
const styles = {
  ziya:  { hp: 160, reach: 2.7,  speed: 2.6, range: 6,   windup: 1.14, power: 19, hint: '金印将落，离开红圈' },
  yang:  { hp: 205, reach: 3.15, speed: 4.0, range: 4.8, windup: 0.86, power: 25, hint: '神光突刺，向侧面闪避' },
  nezha: { hp: 186, reach: 2.95, speed: 4.5, range: 5.1, windup: 0.78, power: 22, hint: '双轮夹击，闪出交叉线' },
  lei:   { hp: 218, reach: 2.8,  speed: 3.5, range: 6.8, windup: 1.07, power: 26, hint: '三道落雷，沿前后方向避开' },
  yun:   { hp: 232, reach: 2.4,  speed: 3.3, range: 5.3, windup: 1.08, power: 28, hint: '金斗收阵，红环内外皆可躲避' },
};
// Each master also has a second pattern. Alternate between the two
// instead of repeating a single telegraph followed by a horizontal sweep.
function style(hp,reach,speed,range,windup,power,hint){
  return {hp,reach,speed,range,windup,power,hint};
}
Object.assign(styles,{
  taiyi:style(218,2.65,3.21,6.4,1.08,24,'神火落地，走出三座火阵'),
  jing:style(245,2.91,2.85,5.7,1.17,29,'金塔压下，离开塔基'),
  wenzhong:style(238,3.25,3.25,5.78,.94,26,'双鞭封路，沿对角闪避'),
  gongming:style(224,2.94,3.28,6.8,1.11,26,'定海珠合围，从珠阵间隙穿过'),
  qiong:style(211,2.85,4.36,5.37,.83,23,'双剑齐出，闪向两侧'),
  bi:style(207,2.69,4.14,5.8,.92,24,'金蛟合剪，离开交点'),
  longji:style(206,2.62,3.7,7.1,1.06,23,'潮汐将至，跳出水环或靠近施法者'),
  tuxing:style(192,2.3,4.84,4.03,.8,21,'石笋破土，侧移避开地脉'),
  huang:style(252,3.46,3.68,5.28,.93,26,'金枪冲阵，横向闪避'),
  deng:style(199,2.65,4.24,6.47,.87,22,'五色石散开，沿前后闪避'),
});
const secondary={
  ziya:['jing','翻天印'],yang:['qiong','分光剑'],nezha:['taiyi','燎原火'],
  lei:['wenzhong','滚雷阵'],yun:['gongming','九曲阵'],taiyi:['yun','乾坤圈'],
  jing:['huang','镇魔冲'],wenzhong:['lei','天罡雷'],gongming:['deng','散珠诀'],
  qiong:['bi','穿花剪'],bi:['yang','蛟龙破'],longji:['yun','水镜阵'],
  tuxing:['ziya','遁地印'],huang:['nezha','虎啸双锋'],deng:['tuxing','连珠石'],
};
const combo = [
  { duration: 0.42, damage: 11, side: 1 },
  { duration: 0.45, damage: 13, side: -1 },
  { duration: 0.58, damage: 20, side: 1 },
];

function constrain(p) {
  const d = distance(p, centre);
  if (d > radius) p.lerp(centre, 1 - radius / d);
  p.y = 0;
  return p;
}
function rest(body) {
  body.speed = body.attack = body.cast = body.hit = body.defeat = 0;
}
function line(origin, end, width) {
  return { kind: 'line', origin, end, width, length: max(0.001, distance(origin, end)) };
}
function circle(origin, radius, inner = 0) {
  return { kind: 'circle', origin, radius, inner };
}
export function skyZoneContains(zone, p) {
  const { origin, end, length } = zone;
  if (zone.kind === 'line') {
    const dx = p.x - origin.x, dz = p.z - origin.z;
    const ux = (end.x - origin.x) / length, uz = (end.z - origin.z) / length;
    const along = dx * ux + dz * uz;
    return along >= 0 && along <= length && Math.abs(dx * uz - dz * ux) <= zone.width;
  }
  const d = distance(p, origin);
  if (zone.kind === 'fan') {
    const delta = heading(origin, p) - (zone.start + zone.sweep / 2);
    return d <= zone.radius && cos(delta) >= cos(zone.sweep / 2);
  }
  return d >= zone.inner && d <= zone.radius;
}

export const skyRivalStyle = id => styles[id];

export function skyRivalAction(rival, from, at, melee, alternate) {
  const sub = !melee && alternate ? secondary[rival.id] : null;
  const id = melee ? 'melee' : sub?.[0] || rival.id;
  const style = styles[rival.id];
  const windup = melee ? (rival.id === 'nezha' ? 0.47 : 0.58) : style.windup;
  return {
    id, name:melee ? '横扫' : sub?.[1] || rival.name, from, at, melee,
    zones:zonesFor(id, from, at, style.reach), age:0, windup,
    duration:windup / (melee ? 0.48 : 0.62), progress:0,
    color:linearColor(rival.color), released:false, shown:false,
    hint:melee ? '横扫将至，闪出扇形' : sub ? sub[1]+' · '+styles[id].hint.split('，').at(-1) : style.hint,
  };
}

export function renderSkyRivalSpell(effects, action, delay) {
  const {id, from, at, zones, landing}=action;
  if(id==='lei')for(const zone of zones)effects.spell(id,from,zone.origin,delay,[],[zone]);
  else effects.spell(id,from,landing||at,delay,[],zones);
}

// Snapshot each dangerous area at the start of the tell. Neither the decal
// nor its collision follows the challenger after they start dodging.
export function zonesFor(id, from, at, reach) {
  const h = heading(from, at), side = h + PI / 2, gap = distance(from, at);
  if (id === 'melee') return [{ kind: 'fan', origin: from, radius: reach, start: h - 1.21, sweep: 2.42 }];
  if (id === 'yang') return [line(from, ahead(from, h, gap + 1.43), 1.18)];
  if (id === 'nezha') {
    return [-1, 1].map((s) => line(ahead(from, side, 1.48 * s), ahead(ahead(at, h, 2), side, -1.24 * s), 0.94));
  }
  if (id === 'lei') return [0, -3.15, 3.15].map((x) => circle(ahead(at, side, x), 1.86));
  if (id === 'yun') return [circle(from, gap + 2.15, max(0.55, gap - 2.1))];
  const across=(p,a,len,w)=>line(ahead(p,a,-len),ahead(p,a,len),w);
  if(id==='jing')return [circle(at,3.14)];
  if(id==='huang')return [line(from,ahead(at,h,3),1.07),circle(at,1.74)];
  if(id==='wenzhong')return [across(at,h,5.06,.96),across(at,side,5.06,.96)];
  if(id==='gongming')return [circle(at,1.72),...Array.from({length:6},(_,i)=>circle(ahead(at,h+i*PI/3,3.35),1.03))];
  if(id==='qiong')return [-1,1].map(k=>line(ahead(from,side,.72*k),ahead(ahead(at,h,2.35),side,.72*k),.84));
  if(id==='longji')return [circle(from,gap+1.72,max(.1,gap-1.9))];
  if(id==='bi')return [-1,1].map(k=>across(at,h+.57*k,4.65,.89));
  if(id==='tuxing')return [-1,0,1].map(k=>circle(ahead(at,h,k*2.6),1.58));
  if(id==='deng')return [-2,-1,0,1,2].map(k=>circle(ahead(at,side,k*2.1),1.26));
  if(id==='taiyi')return [circle(at,2.14),...[-1,1].map(k=>circle(ahead(at,h+1.08*k,2.75),1.64))];
  return [circle(at, 2.34)];
}

export function createSkyCombat({ scene, camera, player, opponent, onEnd, castPalm }) {
  const hero = player.position, foe = opponent.position;
  const motion = V(), dash = V(), recoil = V(), stagger = V(), beforeHero = V(), beforeFoe = V();
  const effects = createSkyEffects(scene, camera);
  const pending = [];
  let active = false, disposed = false, result = null;
  let style, rival, action, enemyAction, attacks, enemyWait, comboTime, invulnerable, hintTime, finishTime;
  let attackBuffer, castBuffer, bufferedSpell, dodgeBuffer, spells=0;
  let palmCd = 0, shieldSkill = null;
  const s = {
    phase: 'idle', id: '', enemyName: '', skill: palm, hp: 100, maxHp: 100, enemyHp: 0, enemyMaxHp: 0,
    attackCd: 0, attackMax: combo[0].duration, dodgeCd: 0, dodgeMax: 1.15, castCd: 0, castMax: palm.cooldown,
    warning: '', warningTime: 0, hint: '', stunned: 0, enemyStunned: 0, seconds: 0, combo: 0,
    shield: 0, shieldTime: 0, range: 0, dodging: false,
  };
  function hint(message, duration = 0.8) {
    s.hint = message;
    hintTime = duration;
  }
  function syncSkill() {
    const skill = currentSkySkill() || palm;
    if (s.skill.id !== skill.id) {
      // A wind-up is unspent until the release frame. Switching cancels it,
      // but never cancels a released strike, its recovery, or an active ward.
      castBuffer = 0;
      if (action?.kind === 'cast' && !action.released) {
        action = null;
        player.cast = 0;
      }
    }
    s.skill = skill;
    s.castMax = skill.cooldown;
    s.castCd = skill === palm ? palmCd : skyRemaining(skill.id);
  }
  function clearInput() {
    attackBuffer = castBuffer = dodgeBuffer = 0;
    motion.setScalar(0);
    if (active && !result) syncSkill();
  }
  function start(id) {
    const skill = getSkySkill(id);
    if (active || disposed || !skill || skill.innate) return false;
    rival = skill;
    style = styles[id];
    rest(player);
    rest(opponent);
    hero.set(0, 0, 6);
    foe.set(0, 0, -2);
    player.heading = PI;
    opponent.heading = 0;
    recoil.setScalar(0);
    stagger.setScalar(0);
    effects.clear();
    pending.length = 0;
    action = enemyAction = result = null;
    enemyWait = 0.83;
    s.enemySkill='';s.enemyCasts=spells=0;
    attacks = comboTime = invulnerable = finishTime = 0;
    clearInput();
    palmCd = 0;
    shieldSkill = null;
    syncSkill();
    Object.assign(s, {
      phase: 'fight', id, enemyName: rival.master, hp: 100, enemyHp: style.hp,
      enemyMaxHp: style.hp, attackCd: 0, attackMax: combo[0].duration, dodgeCd: 0,
      warning: '', warningTime: 0, stunned: 0, enemyStunned: 0,
      seconds: 0, combo: 0, shield: 0, shieldTime: 0, range: 8, dodging: false,
    });
    hint('按住攻击追击连招，红色预警出现时闪避', 2.9);
    active = true;
    return true;
  }
  function cancel() {
    if (disposed) return;
    active = false;
    s.phase = 'idle';
    action = enemyAction = result = null;
    pending.length = 0;
    effects.clear();
    rest(player);
    rest(opponent);
    s.warning = s.hint = '';
    s.stunned = s.enemyStunned = s.shield = s.shieldTime = 0;
    s.dodging = false;
  }
  function finish(won) {
    s.phase = 'finishing';
    s.warning = '';
    s.warningTime = 0;
    s.stunned = s.enemyStunned = s.shield = s.shieldTime = 0;
    s.dodging = false;
    pending.length = 0;
    action = enemyAction = null;
    player.speed = player.attack = player.cast = 0;
    opponent.speed = opponent.attack = opponent.cast = 0;
    const reward = won ? awardSkyBook(s.id) : { book: null, duplicate: false };
    result = { id: s.id, won, seconds: s.seconds, ...reward };
    s.hint = won ? '切磋获胜' : '惜败，再试一次';
    if (won && !reward.duplicate) effects.loot(foe, rival.color);
  }
  function interruptEnemy() {
    enemyAction = null;
    s.warning = '';
    s.warningTime = 0;
    opponent.attack = opponent.cast = 0;
    enemyWait = 0.42;
  }
  function damageEnemy(power, heavy, color) {
    if(!active||result||s.phase!=='fight')return;
    power=Math.round(power);
    s.enemyHp = max(0, s.enemyHp - power);
    opponent.hit = 1;
    effects.burst(foe, color, heavy ? 1.54 : 0.94);
    sound('tag');
    if (!s.enemyHp) return finish(true);
    const interrupted = heavy && enemyAction?.melee && !enemyAction.released;
    if (interrupted) interruptEnemy();
    // A spell with a visible tell has poise. Rapid light attacks cannot
    // indefinitely postpone the rival's turn or move an armed attack.
    if (!enemyAction && heavy) {
      s.enemyStunned = 0.28;
      stagger.subVectors(foe, hero).setLength(7.5);
    }
    hint((interrupted ? '破招' : s.enemyName) + '  −' + power, 0.55);
  }
  function damageHero(power, source) {
    if (invulnerable > 0) return hint('闪避成功', 0.66);
    const blocked = min(power, s.shield);
    power -= blocked;
    if (blocked) {
      s.shield -= blocked;
      if (!s.shield) s.shieldTime = 0;
      effects.burst(hero, shieldSkill.color, 1.5);
      sound('tag');
      if (!power) return hint('金斗护身 · 抵消 ' + blocked, 0.87);
    }
    s.hp = max(0, s.hp - power);
    player.hit = 1;
    effects.burst(hero, '#ff9263', 1.3);
    sound('hit');
    if (!s.hp) return finish(false);
    s.stunned = 0.31;
    recoil.subVectors(hero, source).setLength(power >= 20 ? 13.4 : 8.6);
    s.combo = 0;
    action = null;
    player.attack = player.cast = 0;
    hint('受击  −' + power, 0.58);
  }
  function launchSpell(skill) {
    if (skill === palm) palmCd = palm.cooldown;
    else if (!useSkySkill(skill)) { syncSkill(); return; }
    s.lastCast=skill.id;
    if (skill===s.skill) s.castCd = skill === palm ? palmCd : skyRemaining(skill.id);
    sound('art', spellSound(skill.id), skill.id, {delay:skill.delay});
    if(skill.innate)castPalm?.(skill.id);
    if (skill.shield) {
      shieldSkill = skill;
      s.shield = skill.shield;
      s.shieldTime = skill.duration;
      effects.spell(skill.id, hero, hero, 0);
      hint('金斗护身 · 可抵消 ' + skill.shield + ' 点伤害');
      return;
    }
    const at = foe.clone();
    const h=player.heading;
    // Keep linear visuals aligned with the full duel corridor, while
    // preserving the actual centre of techniques with a second splash.
    const corridor=ahead(hero,h,24);
    const ranged=(skill.linear||skill.id==='yang')&&!skill.splash;
    effects.spell(skill.id, hero, ranged?corridor:at, skill.delay);
    for(const pulse of spellPulses(skill)){
      let zone=circle(at,pulse.radius,pulse.inner);
      if(pulse.linear)zone=line(hero.clone(),skill.id==='xianglong'?at.clone():corridor.clone(),pulse.radius);
      if(pulse.cross){
        const axis=h+pulse.index*PI*.5;
        zone=line(ahead(at,axis,-5),ahead(at,axis,5),pulse.radius);
      }
      pending.push({at:s.seconds+pulse.delay,zone,pulse,centre:at,skill});
    }
    // A newly equipped, fast spell can land between two pulses of an old one.
    pending.sort((a, b) => a.at - b.at);
    hint(skill.name, 0.36);
  }
  function beginDodge() {
    dodgeBuffer = 0;
    s.dodgeCd = s.dodgeMax;
    s.dodging = true;
    invulnerable = 0.34;
    recoil.setScalar(0);
    if (motion.lengthSq() > 0.01) dash.copy(motion).normalize();
    else {
      const side = player.heading + PI / 2;
      dash.set(sin(side), 0, cos(side));
      if (dash.x * hero.x + dash.z * (hero.z - centre.z) > 0) dash.negate();
    }
    action = { kind: 'dodge', age: 0, duration: 0.29 };
    player.attack = player.cast = 0;
    effects.dash(hero, constrain(hero.clone().addScaledVector(dash, 3.74)));
  }
  function moveHero(dt) {
    player.heading = heading(hero, foe);
    if (s.stunned > 0) return;
    if (dodgeBuffer > 0 && !s.dodgeCd) beginDodge();
    const d = distance(hero, foe);
    const nextSpell=bufferedSpell || s.skill;
    const ready=nextSpell===s.skill ? !s.castCd : !skyRemaining(nextSpell.id);
    if (!action && castBuffer > 0 && ready) {
      castBuffer = 0;
      action = { kind: 'cast', skill: nextSpell, age: 0, duration: 0.52 };
    }
    if (!action && attackBuffer > 0 && !s.attackCd && d <= 3.16) {
      attackBuffer = 0;
      const step = combo[s.combo % 3];
      s.combo = s.combo % 3 + 1;
      comboTime = 1.16;
      s.attackCd = s.attackMax = step.duration;
      action = { kind: 'attack', age: 0, ...step };
      sound('art',s.combo,'fist',{delay:step.duration*.48});
    }
    if (action?.kind === 'dodge') {
      const t = min(1, (action.age + dt) / action.duration);
      const u = action.age / action.duration;
      hero.addScaledVector(dash, 3.74 * ((1 - u) ** 2 - (1 - t) ** 2));
    } else {
      const speed = action ? 2.45 : 5.89;
      if (motion.lengthSq() > 0.001) hero.addScaledVector(motion, dt * speed);
      else if (!action && attackBuffer > 0 && d > 2.3) {
        hero.lerp(foe, min(1, dt * speed / d));
      }
      if (action?.kind === 'attack' && !action.released && d > 1.85) {
        hero.lerp(foe, min(d - 1.85, dt * 4.85) / d);
      }
    }
    if (!action) return;
    const a = action;
    a.age += dt;
    const t = min(1, a.age / a.duration);
    if (a.kind !== 'dodge') player[a.kind] = t;
    if (a.kind === 'attack' && !a.released && t >= 0.48) {
      a.released = true;
      effects.slash(hero, player.heading, 2.5, '#90fff2', a.side);
      if (distance(hero, foe) <= 2.5) {
        sound('land',s.combo,'fist',{hit:true});
        damageEnemy(a.damage, s.combo === 3, '#ffdfa0');
      }
      else hint('距离过远，靠近后再出招', 0.5);
    } else if (a.kind === 'cast' && !a.released && t >= 0.62) {
      a.released = true;
      launchSpell(a.skill);
    }
    if (t >= 1) {
      action = null;
      s.dodging = false;
      player.attack = player.cast = 0;
    }
  }
  function prepareEnemy(melee) {
    enemyAction = skyRivalAction(rival, foe.clone(), hero.clone(), melee, spells%2===1);
    const {id,zones,name,windup,hint}=enemyAction;
    if(!melee){s.enemyCasts=++spells;s.enemySkill=name}
    if (id === 'yang'||id==='huang') enemyAction.landing = constrain(zones[0].end.clone());
    opponent.heading = heading(foe, hero);
    s.warning = hint;
    s.warningTime = windup;
    attacks++;
  }
  function moveEnemy(dt) {
    if (s.enemyStunned > 0) return;
    if (!enemyAction) {
      enemyWait -= dt;
      const d = distance(foe, hero), angle = heading(foe, hero);
      opponent.heading = angle;
      const wantsMelee = attacks % 2 === 1;
      const near = d < style.reach - 0.12;
      if (enemyWait <= 0 && (!wantsMelee || near || enemyWait < -1.62)) {
        prepareEnemy(wantsMelee && near);
        return;
      }
      const wanted = wantsMelee ? style.reach * 0.63 : style.range;
      const approach = clamp((d - wanted) / 1.35, -0.64, 1);
      const strafe = (s.id === 'nezha' ? 0.78 : 0.34) * (attacks % 4 < 2 ? 1 : -1);
      const step = style.speed * dt;
      foe.x += (sin(angle) * approach + cos(angle) * strafe) * step;
      foe.z += (cos(angle) * approach - sin(angle) * strafe) * step;
      return;
    }
    const a = enemyAction;
    a.age += dt;
    const t = min(1, a.age / a.duration);
    opponent[a.melee ? 'attack' : 'cast'] = t;
    a.progress = min(1, a.age / a.windup);
    s.warningTime = reduce(a.windup, a.age);
    if (!a.shown && s.warningTime <= 0.27) {
      a.shown = true;
      sound('art', spellSound(a.id), a.melee?'fist':a.id, {delay:s.warningTime,hostile:true});
      if(!a.melee)renderSkyRivalSpell(effects,a,s.warningTime);
    }
    if (a.landing && t > 0.51) {
      foe.lerpVectors(a.from, a.landing, smoothstep(t, 0.51, 0.74));
    }
    if (!a.released && a.age >= a.windup) {
      a.released = true;
      s.warning = '';
      if (a.melee) {
        effects.slash(a.from, opponent.heading, style.reach, rival.color, -1);
      }
      const inside = a.zones.some((zone) => skyZoneContains(zone, hero));
      sound('land',spellSound(a.id),a.melee?'fist':a.id,{hostile:true,hit:inside&&!invulnerable});
      if (inside) {
        damageHero(a.melee ? 15 : style.power, a.from);
      } else hint('避开了' + a.name, 0.6);
    }
    if (t >= 1) {
      interruptEnemy();
      enemyWait = s.id === 'nezha' ? 0.33 : 0.58;
    }
  }
  function step(dt) {
    player.hit = reduce(player.hit, dt * 3.9);
    opponent.hit = reduce(opponent.hit, dt * 3.9);
    if (result) {
      finishTime += dt;
      const loser = result.won ? opponent : player;
      loser.defeat = min(1, finishTime / 0.85);
      return;
    }
    s.seconds += dt;
    s.attackCd = reduce(s.attackCd, dt);
    palmCd = reduce(palmCd, dt);
    if (s.skill === palm) s.castCd = palmCd;
    s.dodgeCd = reduce(s.dodgeCd, dt);
    s.stunned = reduce(s.stunned, dt);
    s.enemyStunned = reduce(s.enemyStunned, dt);
    s.shieldTime = reduce(s.shieldTime, dt);
    if (!s.shieldTime) s.shield = 0;
    invulnerable = reduce(invulnerable, dt);
    if ((comboTime -= dt) <= 0) s.combo = 0;
    if ((hintTime -= dt) <= 0) s.hint = '';
    beforeHero.copy(hero);
    beforeFoe.copy(foe);
    hero.addScaledVector(recoil, dt);
    foe.addScaledVector(stagger, dt);
    recoil.multiplyScalar(Math.exp(-dt * 9));
    stagger.multiplyScalar(Math.exp(-dt * 9));
    moveHero(dt);
    attackBuffer = reduce(attackBuffer, dt);
    castBuffer = reduce(castBuffer, dt);
    dodgeBuffer = reduce(dodgeBuffer, dt);
    constrain(hero);
    if (result) return;
    while (pending.length && pending[0].at <= s.seconds) {
      const { skill, zone, pulse, centre } = pending.shift();
      sound('land', spellSound(skill.id), skill.id, {pulse:pulse.index});
      if (skyZoneContains(zone, foe)) damageEnemy(skill.damage * spellFactor(pulse, distance(centre, foe)), !pulse.index, skill.color);
      else hint('对手避开了' + skill.name, 0.51);
      if (result) return;
    }
    moveEnemy(dt);
    if (result) return;
    constrain(foe);
    const d = distance(hero, foe);
    if (d < 1.14 && !s.dodging && !enemyAction?.landing) {
      const angle = d > 0.001 ? heading(hero, foe) : player.heading;
      const half = (1.14 - d) / 2;
      hero.x -= half * sin(angle);
      hero.z -= half * cos(angle);
      foe.x += half * sin(angle);
      foe.z += half * cos(angle);
      constrain(hero);
      constrain(foe);
    }
    s.range = distance(hero, foe);
    const smoothing = 1 - Math.exp(-dt * 16);
    player.speed += (min(7, distance(beforeHero, hero) / dt) - player.speed) * smoothing;
    opponent.speed += (min(7, distance(beforeFoe, foe) / dt) - opponent.speed) * smoothing;
  }
  function update(dt, input = {}) {
    if (!active) return;
    if (!result) syncSkill();
    // The first frame after closing a menu may only redraw the HUD.
    if (input.cast && !result) {
      const direct=typeof input.cast==='string';
      bufferedSpell=direct ? learnedSkySkill(input.cast) : null;
      castBuffer=!direct||bufferedSpell ? .26 : 0;
    }
    if (!(dt > 0)) return;
    const delta = min(dt, 0.25);
    motion.set(input.x || 0, 0, input.z || 0).clampLength(0, 1);
    if (input.gearAttack) attackBuffer=0;
    else if (input.attack) attackBuffer = 0.19;
    if (input.dodge) dodgeBuffer = 0.13;
    const steps = Math.ceil(delta * 60);
    for (let i = 0; i < steps; i++) {
      effects.substep(delta * (i + 1) / steps);
      step(delta / steps);
    }
    effects.update(delta, enemyAction?.released ? null : enemyAction, hero, s.shieldTime);
    if (result && finishTime >= 1.05) {
      active = false;
      s.phase = result.won ? 'won' : 'lost';
      effects.clear();
      onEnd?.(result);
    }
  }
  return {
    start, update, cancel, clearInput,
    strike(power,heavy=false,color='#fce2a6'){
      if(!active||result)return false;
      damageEnemy(power,heavy,color);
      return true;
    },
    get dodgeProgress(){return action?.kind === 'dodge' && s.dodging ? action.age/action.duration : 0},
    get dodgeSide(){return dash.x*cos(player.heading) - dash.z*sin(player.heading)},
    get canUseGear(){return active&&!result&&!s.stunned&&!s.dodging&&!action},
    get status() { return s; },
    get active() { return active; },
    dispose() {
      if (disposed) return;
      cancel();
      effects.dispose();
      disposed = true;
    },
  };
}
