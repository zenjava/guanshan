// A rank changes the ceremonial kit and name only. Fire, damage and sight
// continue to use the existing weapon type. Named deities own their own rigs.
export const RIFLEMAN = 1,
  ARCHER = 2,
  GENERAL = 3;
export const guardTitles = ['', '持枪天兵', '持弓天兵', '镇门天将'];
export function guardRank(type, index) {
  if (type === 'bow') return ARCHER;
  if (type === 'rifle') return index % 24 === 0 ? GENERAL : RIFLEMAN;
  return 0;
}
