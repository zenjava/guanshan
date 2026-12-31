const { sin, cos, atan2, hypot, PI } = Math;
const fan = (radius, sweep, angle = 0) => ({ kind: 'fan', radius, sweep: sweep * PI / 180, angle: angle * PI / 180 });
const line = (length, width, side = 0, angle = 0) => ({ kind: 'line', length, width, side, angle: angle * PI / 180 });
const circle = (ahead, radius, side = 0, inner = 0) => ({ kind: 'circle', ahead, radius, side, inner });
const pulse = (offset, damage, ...zones) => ({ offset, damage, zones });
const skill = (description, sound, ...pulses) => ({ description, sound, pulses });

export const staffStrikes = [
  skill('', [1.1, 340], pulse(0, 29, fan(2.85, 126, -14))),
  skill('', [1.25, 420], pulse(0, 32, fan(3.05, 145, 19))),
  skill('', [1.43, 535], pulse(0, 37, line(4.1, .68))),
  skill('', [.96, 265], pulse(0, 41, circle(0, 2.85))),
  skill('', [.74, 184], pulse(0, 57, circle(2.05, 2.15))),
];

export function chargedStaffStrike(power) {
  const reach = 2.8 + 1.3 * power;
  const radius = 2.15 + 1.35 * power;
  return skill('', [.64, 155],
    pulse(0, Math.round(73 + 45 * power), circle(reach, radius)),
    pulse(.17, Math.round(24 + 22 * power), circle(reach, radius + 1.15 + power, 0, radius)));
}

export const formSkills = {
  dao: skill('扇形回斩，随后掠过近身侧翼', [1.25, 520], pulse(0, 37, fan(3.8, 135)), pulse(.16, 18, fan(2.7, 88, 86))),
  qiang: skill('直线枪芒贯穿沿途目标', [1.48, 670], pulse(0, 56, line(7.8, .95))),
  jian: skill('两道平行剑气，连续扫过两翼', [1.55, 870], pulse(0, 31, line(6.4, .76, -.92)), pulse(.14, 30, line(6.4, .76, .92))),
  ji: skill('向前劈出月牙，并在前方震开', [.88, 392], pulse(0, 62, fan(4.8, 112), circle(4.25, 1.9))),
  fu: skill('纵劈浪带，随后炸开浪头', [.76, 250], pulse(0, 41, line(5.3, 1.25)), pulse(.17, 29, circle(5.2, 2.1))),
  yue: skill('绕身一周，月刃从近身向外扩散', [.81, 312], pulse(0, 46, circle(0, 3.05)), pulse(.18, 38, circle(0, 5.2, 0, 3.05))),
  gou: skill('斜向双钩交叉，封住前方两侧', [1.34, 620], pulse(0, 54, line(4.9, .78, -1.2, 27), line(4.9, .78, 1.2, -27))),
  cha: skill('三道水劲分向刺出', [1.07, 418], pulse(0, 54, line(5.7, .62), line(4.7, .68, 0, -29), line(4.7, .68, 0, 29))),
  bian: skill('左前方落雷，随即在右前方再落一道', [1.71, 790], pulse(0, 34, circle(3.1, 1.65, -1.1)), pulse(.18, 34, circle(3.9, 1.65, 1.2))),
  mace: skill('宽扇横扫，覆盖正面和两侧', [.96, 345], pulse(0, 59, fan(3.65, 208))),
  chui: skill('重锤砸地，近处重击，外圈余震', [.63, 168], pulse(0, 76, circle(1.85, 2.3)), pulse(.24, 43, circle(1.85, 4.55, 0, 2.3))),
  zhua: skill('五道短爪交错，撕开近身弧面', [1.88, 1010], pulse(0, 48, ...[-48, -24, 0, 24, 48].map(angle => line(3.25, .58, 0, angle)))),
  tang: skill('左右同时展翅，双翼交叠处只结算一次', [1.16, 465], pulse(0, 58, fan(4.6, 70, -50), fan(4.6, 70, 50))),
  gun: skill('先扫身前，再转棍扫向身后', [1.03, 285], pulse(0, 31, fan(4.1, 164)), pulse(.22, 36, fan(3.55, 172, 180))),
  shuo: skill('重槊破阵，长直线贯穿并震开尽头', [.91, 206], pulse(0, 71, line(8.8, 1.2), circle(8.25, 1.6))),
  bang: skill('重棒扫出大扇面，外围棍风再扩一圈', [.70, 192], pulse(0, 62, fan(3.5, 154)), pulse(.18, 28, { ...fan(5.1, 154), inner: 3.5 })),
  guai: skill('先拂身后，再回身扫前', [1.41, 560], pulse(-.16, 27, fan(2.75, 156, 180)), pulse(0, 39, fan(3.25, 124))),
  liuxing: skill('甩出流星锤，沿线追击并在远处炸开', [.83, 375], pulse(0, 39, line(5.5, .86)), pulse(.19, 58, circle(6.3, 2.45))),
  jingubang: skill('点按普攻接续五段棍法，长按松手打出蓄力重击。真人 CS 可按 N 震击全场。', [.58, 146], pulse(0, 80, circle(3.2, 3.3)), pulse(.23, 46, circle(3.2, 5.9, 0, 3.3))),
  mjolnir: skill('挥锤引下闪电，击中前方圆形范围内的目标', [.69, 232], pulse(0, 72, circle(2.65, 2.4))),
  erlang: skill('四次双手向前突刺。真人 CS 步战按 N 巨化腾空 10 秒，持续追击和重炮轰击。', [1.32, 740],
    pulse(0, 24, line(2.75, .48)), pulse(.18, 27, line(2.95, .54)),
    pulse(.39, 31, line(3.12, .6)), pulse(.62, 42, line(3.45, .68))),
};

export function startFormSkill(form, origin, heading) {
  return { form, origin: origin.clone(), heading, next: 0 };
}

export function advanceFormSkill(cast, phase, impact) {
  const { form } = cast, { pulses } = form.skill;
  while (cast.next < pulses.length && phase >= form.impact + pulses[cast.next].offset) {
    impact(pulses[cast.next++]);
  }
  return cast.next === pulses.length;
}

export function formZoneContains(cast, zone, point) {
  const dx = point.x - cast.origin.x, dz = point.z - cast.origin.z;
  const yaw = cast.heading + (zone.angle ?? 0);
  const x = dx * cos(yaw) - dz * sin(yaw) - (zone.side ?? 0);
  const z = dx * sin(yaw) + dz * cos(yaw) - (zone.ahead ?? 0);
  if (zone.kind === 'line') return z >= 0 && z <= zone.length && Math.abs(x) <= zone.width;
  const d = hypot(x, z);
  if (d > zone.radius || d < (zone.inner ?? 0)) return false;
  return zone.kind === 'circle' || Math.abs(atan2(x, z)) <= zone.sweep / 2;
}

export function formZoneOutline(zone) {
  if (zone.kind === 'line') {
    const { width, length } = zone, n = Math.ceil(length / .45), points = [];
    for (let i = 0; i <= n; i++) points.push([-width, length * i / n]);
    for (let i = n; i >= 0; i--) points.push([width, length * i / n]);
    return [points];
  }
  const circle = zone.kind === 'circle';
  const sweep = circle ? 2 * PI : zone.sweep;
  const arc = radius => Array.from({ length: 41 }, (_, i) => {
    const angle = sweep * (i / 40 - .5);
    return [sin(angle) * radius, cos(angle) * radius];
  });
  const outer = arc(zone.radius);
  if (circle) return zone.inner ? [outer, arc(zone.inner)] : [outer];
  return [outer.concat(zone.inner ? arc(zone.inner).reverse() : [[0, 0]])];
}
