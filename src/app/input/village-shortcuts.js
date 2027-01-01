import {createKeyboardBindings} from '../../engine/platform/browser/keyboard-bindings.js';
import {ALL_SKILLS} from '../../features/skills/storage/sky-skills.js';
import {allDestinations} from '../routing/scene-destinations.js';

const village = ['view','walk','flight'];
const ground = ['view','walk'];
const actors = ['walk','arena'];
const equipment = [...actors,'city'];
const air = ['flight','high','dragon'];
const all = [...village,'gallery','arena','dragon','high','city','rides','basketball','race','drift','cave','snow','lake','raft'];
const action = (id,label,keys,scopes=village) => ({id,label,keys,scopes});
const native = (...args) => ({...action(...args),native:true});
const control = (...args) => ({...native(...args),control:true});
const views = ['全景环视','一层拱廊','二层回廊','高空俯瞰','小路漫游'];
const playable=all.filter(mode=>mode!=='gallery');
const movement = [
  control('forward','前进',['KeyW','ArrowUp'],playable),
  control('back','后退',['KeyS','ArrowDown'],playable),
  control('left','向左',['KeyA','ArrowLeft'],playable),
  control('right','向右',['KeyD','ArrowRight'],playable),
  control('sprint','跑步',['Space'],actors),
  control('pace','快走',['ShiftLeft','ShiftRight'],actors),
  control('jump','跳跃',['KeyK'],actors),
  control('crouch','蹲下／起身',['KeyC'],actors),
  control('prone','趴下／起身',['KeyZ'],actors),
  action('flight','起飞／落地',['KeyV']),
  control('lift','飞行上升',['Space','KeyE'],air),
  control('sink','飞行下降',['KeyQ'],air),
  control('liftFast','快速上升',['KeyZ'],air),
  control('sinkFast','快速下降',['KeyB'],air),
  control('boost','飞行加速',['ShiftLeft','ShiftRight'],air),
];

// Controls sharing the same physical key in different modes stay independent.
// These codes route to each venue's original down/up and hold handlers.
const venues = [
  ['gallery','植物资源展',{ArrowLeft:'上一种',ArrowRight:'下一种',ArrowUp:'上一镜',ArrowDown:'下一镜',R:'重置镜头',H:'显示界面'}],
  ['rides','载具',{E:'离开',R:'切换载具',H:'狩猎',C:'真人 CS',N:'神龙下潜',F:'拾取',T:'靶场',K:'切换弹种',J:'开火',
    X:'刹车',Space:'上升／制动',Q:'下降',Z:'快升',B:'快降',Shift:'加速'}],
  ['basketball','篮球',{Space:'投篮',J:'起跳',E:'抢断',F:'扣篮',C:'蹲下',Z:'趴下',K:'腾跃',Shift:'跑步'}],
  ['race','赛马',{C:'切换视角',Space:'冲刺',Shift:'冲刺辅助键'}],
  ['drift','漂移赛车',{C:'切换视角',R:'复位',P:'暂停',Space:'手刹'}],
  ['raft','皮筏漂流',{P:'暂停',R:'重试',Space:'加力'}],
  ['lake','青潭',{R:'鱼谱',E:'对话／上岸',F:'钓鱼／收线',G:'巡航',N:'骑龙飞起',Q:'下潜',Space:'上浮',Z:'快升',B:'快潜',
    7:'龙宫',8:'龙王殿',Shift:'加速'}],
  ['snow','滑雪',{M:'地图',R:'重置',E:'换板',V:'视角',H:'辅助',C:'天气',F:'回正',1:'主道',2:'支道',Space:'起跳',X:'刹车',Shift:'收身'}],
  ['cave','岩洞',{F:'头灯',V:'视角',E:'互动',R:'藏品',C:'蹲下',Z:'趴下',K:'跳跃',Space:'跑步',Shift:'快走'}],
  ['city','天宫',{C:'蹲下',Z:'趴下',N:'腾跃',K:'跳跃／闪避',J:'擂台／攻击',B:'秘籍',R:'拜访',V:'返回',F:'瞄准',
    L:'擂台施法',Shift:'跑步',Space:'闪避／跑步'}],
  ['high','登云',{F:'观察',V:'返航',P:'悬停',X:'停止'}],
  ['arena','真人 CS',{P:'锁定鼠标',R:'重置视角',V:'切换视角'}],
];
function venueGroup() {
  return venues.flatMap(([mode,name,commands])=>Object.entries(commands).map(([key,label])=>{
    const keys=key==='Shift'?['ShiftLeft','ShiftRight']:[key==='Space'||key.startsWith('Arrow')?key:(/\d/.test(key)?'Digit':'Key')+key];
    return native('mode:'+mode+':'+key,name+' · '+label,keys,[mode]);
  }));
}

export function shortcutScope(state) {
  const current=state.world?.current;
  const mode = state.gallery?.active ? 'gallery' : state.activities?.current?.id || (state.journeys?.cave?.active ? 'cave' :
    current?.id==='sky' ? (['highflight','ascent'].includes(state.world.skillContext)?'high':'city') :
    current?.id==='arena' && state.duel.mounted ? 'dragon' :
    current?.id || (state.flight?.active ? 'flight' : state.mode===5 ? 'walk':'view'));
  return mode+(state.avatar==='thor'?':thor':'')+(state.equipment?.travellingGear?.form?.basic?':armed':'');
}

export function createVillageShortcuts() {
  const groups = [
    {label:'移动', actions:movement},
    {label:'视角', actions:[
      action('reset','重置视角',['KeyR']),
      action('lock','锁定人物朝向',['KeyL']),
      action('cycle','切换视角',['Shift+KeyF']),
      action('zoomIn','拉近',['Equal']),
      action('zoomOut','拉远',['Minus']),
      action('turnLeft','向左环视',['Shift+Comma'],['view']),
      action('turnRight','向右环视',['Shift+Period'],['view']),
      action('auto','自动漫游',['Space'],['view']),
      ...views.map((label, i) => action('view:'+i,label,['Digit'+(i+1)],['view'])),
    ]},
    {label:'菜单', actions:[
      action('menu','场景与玩法',['Backquote']),
      action('keys','快捷键设置',['Shift+KeyP'],all),
      native('skills','技能与装备',['KeyO'],all),
      native('gear','装备栏',['KeyG'],['view',...equipment]),
      native('audio','音效开关',['KeyU'],all),
      action('map','空投地图',['KeyJ']),
      action('terrain','地形总览／人物地图',['KeyM']),
      action('hide','隐藏或显示界面',['KeyH']),
      action('fullscreen','拾取物品／全屏',['KeyF']),
      action('previous','上个场景',['Backspace']),
    ]},
    {label:'战斗', actions:[
      action('basic','十八般兵器 · 普攻',['KeyJ'],all),
      action('weaponSkill','十八般兵器 · 技能',['KeyK'],all),
      native('weapon','使用武器',['BracketLeft'],all),
      native('hero','角色绝技',['BracketRight'],all),
      native('ultimate','神兵大招',['KeyN'],all.filter(id=>!['lake','rides','city'].includes(id))),
      action('ultimateShared','神兵大招 · 青潭、载具、天宫',['Shift+KeyN'],['lake','rides','city']),
      native('weather','雷暴天气',['KeyZ'],all),
      native('transform','七十二变',['Period'],all),
      native('cast','施展主招',['KeyY'],all),
      ...['横斩','七剑','天剑'].map((label,i)=>native('blade:'+(i+1),label,['Key'+'QEX'[i]],['view',...equipment])),
      native('reload','补给／装填',['KeyT'],equipment),
      ...['空手','山刀','弓箭','步枪','狙击枪','仙剑'].map((label,i)=>native('equip:'+i,'装备 · '+label,['Digit'+i],equipment)),
    ]},
    {label:'招式', actions:[
      ...ALL_SKILLS.map(({id,name},i)=>({
        ...action('spell:'+id,name,[i<10?'Shift+Digit'+(i+1)%10:'Shift+Key'+'GHTLOYU'[i-10]],all),optional:true,
      })),
      ...['横斩','七剑','天剑'].map((name,i)=>({
        ...action('sword:'+(i+1),name+' · 全场景',['Shift+'+['BracketLeft','BracketRight','Backslash'][i]],all),optional:true,
      })),
    ]},
    {label:'专属玩法',actions:venueGroup()},
    {label:'直达场景', actions:allDestinations.map(({id,name,parent,description}) => {
      if (id === 'guide') return action('scene:guide',name,['KeyB'],ground);
      if (id === 'rides') return action('scene:rides',name,['KeyI']);
      if (id === 'person') return action('scene:person',name,['Digit6']);
      return action('scene:'+id,parent?description+' · '+name:name,[]);
    })},
  ];
  // Thor owns Z while selected. Keep his storm independently configurable
  // without taking away prone, fast ascent, etc. from the other characters.
  for (const group of groups) group.actions=group.actions.map(item=>{
    const modes=item.scopes.flatMap(mode=>item.id==='weather'?[mode+':thor']:
      item.keys.includes('KeyZ')?[mode]:[mode,mode+':thor']);
    const armament=item.id==='basic'||item.id==='weaponSkill';
    const shared=!armament && ['KeyJ','KeyK'].includes(item.keys[0]);
    // While a martial weapon is drawn, its two primary keys have priority.
    // The displaced action keeps Shift+J/K, or an explicit replacement.
    return {...item,
      scopes:modes.flatMap(mode=>armament?[mode+':armed']:[mode,mode+':armed']),
      inScope:shared?(code,scope)=>scope.endsWith(':armed')&&code===item.keys[0]?'Shift+'+code:code:null,
    };
  });
  const reserved = {};
  for (const id of all) {
    let extra=[];
    if(id==='rides')extra=Array.from({length:6},(_,i)=>'Digit'+(i+1));
    if(id==='view'||id==='flight')extra=['Digit0','KeyP','KeyT'];
    if(id==='flight')extra.push('KeyX','Digit1','Digit2','Digit3','Digit4','Digit5');
    reserved[id]=reserved[id+':thor']=reserved[id+':armed']=reserved[id+':thor:armed']=extra;
  }
  return createKeyboardBindings('guanshan.keyboard.v1',groups,reserved);
}
