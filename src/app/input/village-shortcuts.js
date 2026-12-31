import {createKeyboardBindings} from '../../engine/platform/browser/keyboard-bindings.js';
import {sceneGroups} from '../routing/scene-catalog.js';

const village = ['view','walk','flight'];
const ground = ['view','walk'];
const action = (id, label, keys, scopes = village) => ({id,label,keys,scopes});
const control = (id, label, keys, scopes) => ({...action(id,label,keys,scopes),control:true});
const views = ['全景环视','一层拱廊','二层回廊','高空俯瞰','小路漫游','人物行走'];

export function createVillageShortcuts() {
  const groups = [
    {label:'村庄界面', actions:[
      action('menu','打开场景与玩法',['Backquote']),
      action('reset','重置视角',['KeyR']),
      action('map','空投地图',['KeyJ']),
      action('terrain','地形总览／人物地图',['KeyM']),
      action('lock','锁定人物朝向',['KeyL']),
      action('hide','隐藏或显示界面',['KeyH']),
      action('fullscreen','拾取物品／全屏',['KeyF']),
      action('auto','自动漫游',['Space'],['view']),
      ...views.slice(0,5).map((label, i) => action(`view:${i}`,label,[`Digit${i+1}`],['view'])),
    ]},
    {label:'移动与飞行', actions:[
      control('forward','前进',['KeyW','ArrowUp'],village),
      control('back','后退',['KeyS','ArrowDown'],village),
      control('left','向左',['KeyA','ArrowLeft'],village),
      control('right','向右',['KeyD','ArrowRight'],village),
      control('sprint','跑步',['Space'],['walk']),
      control('pace','快走',['ShiftLeft','ShiftRight'],['walk']),
      control('jump','跳跃',['KeyK'],['walk']),
      control('crouch','蹲下／起身',['KeyC'],['walk']),
      control('prone','趴下／起身',['KeyZ'],['walk']),
      action('flight','御剑起飞／落地',['KeyV']),
      control('lift','御剑上升',['Space','KeyE'],['flight']),
      control('sink','御剑下降',['KeyQ'],['flight']),
      control('liftFast','御剑快升',['KeyZ'],['flight']),
      control('sinkFast','御剑快降',['KeyB'],['flight']),
      control('boost','御剑加速',['ShiftLeft','ShiftRight'],['flight']),
    ]},
    {label:'直达场景', actions:sceneGroups.flatMap(({scenes}) => scenes.map(([id,label]) => {
      if (id === 'guide') return action('scene:guide',label,['KeyB'],ground);
      if (id === 'rides') return action('scene:rides',label,['KeyI']);
      if (id === 'person') return action('scene:person',label,['Digit6']);
      return action('scene:'+id,label,[]);
    }))},
  ];
  // Existing equipment, skill, audio and guide interactions also receive keys
  // in the village. Keep their bindings free when validating a new shortcut.
  const shared = ['KeyG','KeyO','KeyY','KeyU','KeyN','KeyT','KeyP'];
  const weapons = ['KeyQ','KeyE','KeyX','Digit0'];
  return createKeyboardBindings('guanshan.keyboard.v1',groups,{
    view:[...shared,...weapons],
    walk:[...shared,...weapons,'BracketLeft','Digit1','Digit2','Digit3','Digit4','Digit5'],
    flight:[...shared,'KeyX','Digit0','Digit1','Digit2','Digit3','Digit4','Digit5'],
  },{walk:['KeyV','KeyR','KeyJ','KeyM','KeyB','KeyH','Digit6']});
}
