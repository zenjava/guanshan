import {PerspectiveCamera, Vector3} from 'three';
import {createArenaMarkers} from '../src/features/arena/ui/arena-markers.js';
import {createWorldModes} from '../src/app/routing/world-modes.js';
import {createSkillSession} from '../src/features/skills/application/skill-session.js';
import {directMatch} from '../src/features/arena/domain/arena-layouts.js';

// Live test doubles let these checks exercise the real transitions without
// starting another renderer or requesting pointer lock.
export function worldChecks(equal) {
  function setup({village, log, controller, host}) {
    const rides = controller('rides'), journey = controller('sky');
    const basketball = controller('court'), duel = controller('arena');
    const flight = {active:false, start(){this.active=true}};
    const equipment = {aiming:false, pauseInput(){}, engageMouse:()=>log.push('lock'),
      update:()=>log.push('gear')};
    const systems = {rides, journey, basketball, duel, equipment, flight};
    Object.assign(rides, {
      start(id) { this.active=true; log.push(id); return true },
      open:()=>false, stop(){this.active=false;log.push('stop')},
      suspend(temp=false) {this.active=false; return temp?'temporary':'borrowed'},
    });
    Object.assign(duel, {
      lobby:{visible:false}, frozen:false, paused:false,
      start(n,origin,token,map) {this.active=true;log.push([n,token,map])},
      key:()=>false,
      changeView:key=>log.push(key), pilot:()=>log.push('pilot'),
      pause(on) { this.paused=on;log.push(['pause',on]) },
      refreshSkill:()=>log.push('refresh'), update:()=>log.push('combat'),
    });
    Object.assign(journey, {
      start(dragon) {this.active=true;if(dragon)rides.suspend();log.push(['sky',dragon])},
      clearSkillInput:on=>log.push(['skyInput',on]),
    });
    const world=createWorldModes(systems,{
      ...village,directMatch,rideRoute:key=>['dragon','dragon-arena','horse'].includes(key),
      pacing:{busy:ms=>ms<11,submit:()=>log.push('submit'),clear:()=>log.push('clearFence')},
      audio:{step:()=>log.push('audio')},drawCourt:(dt,t)=>log.push(['court',dt,t]),
    });
    const session=createSkillSession({
      ...systems, world, activities:host, journeys:{cave:{}}, blocked:()=>false, villageMode:()=>'hunt',
      walker:{clearInput(){}},focus:()=>log.push('focus'),pauseWorld:on=>log.push(['world',on]),
    });
    return {...systems,world,session,log};
  }
  const cases = {
    '百人名牌遮挡、锁定与换波后复用'() {
      const camera=new PerspectiveCamera(45,1,.1,100);
      camera.updateMatrixWorld();
      const pins=document.createElement('div');
      const draw=createArenaMarkers(camera,pins);
      const roster=Array.from({length:99},(_,i)=>({
        p:new Vector3(0,-1.99,-10),id:i,index:i,name:'对手'+i,hp:100,showLabel:true,low:0,
      }));
      draw(roster,55);
      equal([pins.childElementCount,pins.firstChild.firstChild.textContent], [1,'对手55']);
      draw();
      equal([pins.firstChild.hidden,pins.firstChild.hasAttribute('data-target')],[true,false]);
      roster[55].name='新对手';roster[55].hp=73;
      draw([roster[55]]);
      equal([pins.childElementCount,pins.firstChild.hidden,pins.firstChild.firstChild.textContent],[1,false,'新对手 73']);
      roster[55].showLabel=false;draw([roster[55]]);equal(pins.firstChild.hidden,true);
    },
    '球场静止菜单、重绘与实时时钟'({basketball,world,log}) {
      basketball.active=true;
      const steps=[-1,0,.04];
      basketball.update=()=>steps.shift();
      const mode=world.current;
      equal(mode.ownClock,true);
      mode.frame(0,0,true);mode.frame(1,0,false);mode.frame(2,0,false);mode.frame(3,0,false);
      equal(log,[['skills',0],['skills',0],['court',0,0],['skills',.04],['court',.04,.04]]);
    },
    '球场菜单拦截技能和外部导航'({world,basketball,session,log}) {
      basketball.active=true;basketball.skillContext='';
      equal(session.getMode(),'');equal(world.holdRoute('#sky'),true);equal(log,['keep']);
      basketball.skillContext='court';equal(session.getMode(),'court');
    },
    '神龙升空让出驾驶权、落地时不重复播放音效'({world,journey,rides,log}) {
      rides.active=true;equal(world.occupied,false);
      world.enter('sky',{dragon:true});
      equal([world.current.id,world.occupied,rides.active],['sky',true,false]);
      journey.update=()=>{journey.active=false;rides.active=true};
      world.current.frame(50,.1,false);
      equal([world.current.id,log],['rides',['clear',['sky',true]]]);
    },
    '天宫隐藏不推进，活跃时推进一次并锁定地址'({world,journey,log}) {
      journey.active=true;world.current.frame(1,.1,true);world.current.frame(2,.1,false);
      world.holdRoute('#sky');
      equal(log,[['sky',.1,.1],'audio','#sky']);
    },
    '飞行中打开和关闭技能的输入顺序'({session,journey,log}) {
      journey.active=true;session.pause('ascent');session.resume('ascent');
      equal(log,[['skyInput',true],['world',true],['skyInput',false],'focus',['world',false]]);
    },
    '车辆选择失败回到原视角'({world,log}) {
      equal(world.enter('rides'),false);equal(log,['clear','walk','#person']);
    },
    '骑龙对战使用已有坐骑'({world,log}) {
      world.follow('dragon-arena','#person');
      equal(log,['clear','walk','dragon',[8,'borrowed',undefined]]);
    },
    '百人对战直链借临时神龙并选中货场'({world,log}) {
      world.follow('dragon-arena-wharf-100','#person');
      equal(log,[[99,'temporary','wharf']]);
    },
    '暂停中切换技能不擅自继续'({duel,session,log}) {
      duel.active=duel.paused=duel.frozen=true;
      equal(session.getMode(),'arena');equal(session.pause('arena'),true);session.resume('arena');
      equal(log,['refresh']);
    },
    '正常交火切换技能成对暂停恢复'({duel,session,log}) {
      duel.active=true;session.pause('arena');session.resume('arena');
      equal(log,[['pause',true],'refresh',['pause',false]]);
    },
    '对战移动、切换相机、Esc 与冻结输入'({world,duel,log}) {
      duel.active=true;
      const press=code=>world.key({code,isTrusted:true,preventDefault(){},stopImmediatePropagation(){log.push('stop')}});
      press('KeyW');press('KeyV');press('Escape');duel.frozen=true;press('KeyW');
      equal(log,['lock','lock','stop','KeyV','stop',['pause',true],'stop']);
    },
    '瞄准仅在繁忙时跳帧并保留 GPU 栅栏'({world,equipment,duel,log}) {
      duel.active=true;equipment.aiming=true;
      equal([world.current.busy(5),world.current.busy(20)],[true,false]);
      world.afterDraw();equipment.aiming=false;world.afterDraw();
      equal(log,['submit','clearFence']);
    },
    '村庄、骑乘对战与冻结时的装备更新'({world,duel,log}) {
      world.updateCombat(.1,.1,false);duel.active=true;duel.mounted=true;
      equal(world.current.pilot(.1,.2),true);world.updateCombat(.1,.2,false);
      duel.mounted=false;duel.frozen=true;world.updateCombat(.1,.3,false);
      equal(log,['combat','gear','pilot','combat','combat']);
    },
  };
  return Object.fromEntries(Object.entries(cases).map(([name,run])=>[name,fixture=>run(setup(fixture))]));
}
