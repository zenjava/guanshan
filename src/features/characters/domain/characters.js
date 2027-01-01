import { marineForms } from './marine-forms.js';
import { gameSpecies } from '../../hunting/domain/wildlife-range.js';

export const heroCooldowns = { wukong: 24, thor: 16, zoro: 12 };
export const thunderstorm = { name: '雷暴天气', seconds: 30, damage: 72, bolts: 10, reach: 55, lightRadius: 10 };

export const characters = {
  default: { figure: 3, name: '默认访客', ability: '', weapon: 'rifle' },
  wukong: { figure: 4, name: '孙悟空', ability: '毫毛分身、七十二变', weapon: 'jingubang', unaidedFlight: true },
  thor: { figure: 5, name: '雷神', ability: '雷神重砸', shortcut: 'Z · ' + thunderstorm.name, weapon: 'mjolnir', unaidedFlight: true },
  zoro: { figure: 6, name: '三刀游侠', ability: '三刀流·裂风斩', weapon: 'jian' },
  yang: { name: '杨戬', ability: '法天象地', weapon: 'erlang', unaidedFlight: true },
};

export const animalForms = {
  monkey: '猴子',
  gorilla: '猩猩',
  giraffe: gameSpecies.giraffe.name,
  tiger: '老虎',
  lion: gameSpecies.lion.name,
  ...Object.fromEntries(Object.entries(gameSpecies).map(([id, animal]) => [id, animal.name])),
  swallow: '家燕',
  ...Object.fromEntries(Object.entries(marineForms).map(([id, form]) => [id, form.name])),
};

export const cloneCount = 300;
export const thunderRadius = 10;
