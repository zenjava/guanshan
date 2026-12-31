import {palaceChecks} from './palace.browser.js';
import {competitionChecks} from './drift-competition.browser.js';
import {visibilityChecks} from './indexed-visibility.browser.js';
import {spatialChecks} from './spatial.browser.js';
import {framePathChecks} from './frame-path.browser.js';
import {portChecks} from './ports.browser.js';
import {technicalChecks} from './technical-layers.browser.js';
import {peopleDamageChecks} from './people-damage.browser.js';
import {vegetationChecks} from './vegetation.browser.js';
import {worldChecks} from './world-modes.browser.js';
import {createActivityHost} from '../src/engine/runtime/activity-host.js';
import {venues, waterways} from '../src/app/routing/activity-adapters.js';
import {createNavigation} from '../src/app/routing/navigation.js';
import {readPack, binary, eachLimit} from '../src/engine/resources/pack-reader.js';

const report = document.querySelector('pre');
let passed = 0, failed = 0;
function equal(actual, expected) {
  if (JSON.stringify(actual) !== JSON.stringify(expected))
    throw Error(JSON.stringify(actual) + ' ≠ ' + JSON.stringify(expected));
}
function fixture() {
  const log = [];
  let time = 0;
  const village = {
    rides:{active:false}, walker:{}, hash:()=>'#person', blocked:()=>false,
    skills:dt=>log.push(['skills',dt]), advance:dt=>time+=dt, time:()=>time,
    clearPanels:()=>log.push('clear'), resetInput:()=>log.push('reset'),
    snapshot:hash=>()=>log.push(hash), resume:focus=>log.push(['resume',focus]),
    home:()=>log.push('home'), resetMode:()=>log.push('mode'), notice:()=>{},
    walk:()=>log.push('walk'), replace:hash=>log.push(hash),
  };
  function controller(id) {
    return {
      active:false, skillContext:id, skillStage:id,
      enter(...args) {
        this.active=true;
        this.exit=args.find(v=>typeof v==='function');
        this.args=args;
      },
      leave(result) { this.active=false; this.exit(result) },
      update(dt, t) {
        if (typeof t==='function') { log.push([id,dt]); t() }
        else log.push([id,dt,t]);
      },
      frame(dt) { log.push([id,dt]) },
      key:e=>log.push(e.type), resize:()=>log.push('resize'), clearInput:()=>log.push('input'),
      navigate:target=>log.push(target), keepRoute:()=>log.push('keep'),
    };
  }
  const snow=controller('snow'), race=controller('race'), drift=controller('drift');
  const lake=controller('lake'), raft=controller('raft');
  const snowTarget=key=>key.startsWith('snow')?{weather:key==='snow'?'clear':'storm'}:null;
  const items=[
    ...venues({snow,race,drift,snowTarget},village),
    ...waterways({lake,raft,isLakeRoute:k=>['swim','dragon-dive'].includes(k),isRaftRoute:k=>k==='raft-run'},village),
  ];
  const host=createActivityHost(items,village);
  return {host,village,log,snow,race,drift,lake,raft,items,controller};
}

const cases = {
  ...competitionChecks(equal),
  ...palaceChecks(equal),
  ...framePathChecks(equal),
  ...portChecks(equal),
  ...technicalChecks(equal),
  ...spatialChecks(equal),
  ...visibilityChecks(equal),
  ...worldChecks(equal),
  ...vegetationChecks(equal),
  ...peopleDamageChecks(equal),
  '未注册和受限入口不改动现场'({host,village,log}) {
    equal(host.enter('missing'),false);
    village.blocked=()=>true;
    equal(host.enter('snow'),false);
    equal(log,[]);
  },
  '互斥、按键、窗口、技能与单次返回'({host,race,log}) {
    equal(host.enter('race'),true);
    equal(host.enter('drift'),false);
    host.key({type:'keyup'}); host.resize(); host.clearInput();
    race.skillStage='changed';
    equal([host.skillContext,host.skillStage],['race','changed']);
    race.leave(); race.exit(); host.key({type:'keydown'});
    equal(log,['clear','keyup','resize','input','reset','#person',['resume',true]]);
  },
  '雪山按钮、直链、子路由和长帧'({host,snow,log}) {
    host.enter('snow'); equal(snow.args[1].weather,'snow'); snow.leave();
    host.enter('snow',{fromHash:true}); equal(snow.args[1].weather,'clear');
    log.length=0; host.tick(.6,false);host.tick(1,true);host.navigate('snow-storm');
    equal(log,[['skills',.2],['snow',.6,undefined],{weather:'storm'}]);
  },
  '漂移的技能在车辆回调内更新'({host,log}) {
    host.enter('drift');host.tick(.5,false);host.navigate('race');host.tick(.2,true);
    equal(log,['clear',['drift',.5],['skills',.16],'keep']);
  },
  '赛马负时间、长帧与隐藏'({host,log}) {
    host.enter('race');host.tick(-1,false);host.tick(.9,false);host.tick(1,true);
    equal(log,['clear',['skills',0],['race',0],['skills',.16],['race',.16],['skills',0]]);
  },
  '漂流转青潭沿用同一时间与返回点'({host,raft,lake,log}) {
    host.enter('raft-run',{hash:'#roof'});host.tick(.2,false);raft.leave('lake');
    equal(host.current.id,'lake');host.tick(.16,false);lake.leave();
    equal(log,['clear','mode',['skills',.16],['raft',.16,.16],'reset','clear','mode',['resume',false],
      ['skills',.16],['lake',.16,.32],'reset','#roof',['resume',true]]);
  },
  '骑龙下潜与回到同一坐骑'({host,village,lake,log}) {
    const mount={position:27,group:{visible:true},resume:(t,r)=>log.push([t,r])};
    Object.assign(village.rides,{active:true,suspend:()=>mount});
    equal(host.enter('swim'),false);host.enter('dragon-dive');
    equal([mount.group.visible,...lake.args.slice(2)],[false,27,false]);
    lake.leave('shore');equal(log,['clear','reset',[0,'shore'],['resume',true]]);
  },
  '上岸落点不可用时返回'({host,village,lake,log}) {
    village.walker.dropAt=()=>false;host.enter('swim');lake.leave({shore:{x:1,z:2}});
    equal(log.slice(-3),['walk','#person',['resume',true]]);
  },
  '拒绝进入后恢复且不重复退出'({host,raft,log}) {
    raft.enter=()=>false;equal(host.enter('raft'),false);
    equal(log,['clear','mode','reset','#person',['resume',true]]);
  },
  '初始直链没有快照时回首页'({host,village,race,log}) {
    village.snapshot=()=>null;host.enter('race');race.leave();
    equal(log.slice(-2),['home',['resume',true]]);
  },
  '扩展活动及重复标识保护'({village,controller,log}) {
    const demo={id:'demo',controller:controller('demo'),tick:t=>log.push(t)};
    const host=createActivityHost([demo],village);
    host.enter('demo');host.tick(.1,false);equal(log,['clear',.1]);
    let rejected=false;
    try {createActivityHost([demo,demo],village)} catch {rejected=true}
    equal(rejected,true);
  },
  '导航锁定、地图底图和普通路由'({host,log}) {
    let locked=true;
    const route=createNavigation({activities:host,battleSkills:{},duel:{lobby:{}},world:{holdRoute:()=>false,follow:()=>false},
      gallery:{},locked:()=>locked,replace:v=>log.push(v),hunt:()=>false,
      journeys:{handle:k=>k==='atlas'},prime:()=>log.push('prime'),visit:(k,h)=>log.push([k,h])});
    const old='https://example.test/#roof';
    route('race',old);locked=false;route('atlas');route('person',old);
    equal(log,[old,'prime',['person','#roof']]);
  },
  async '嵌入资源与分包共享字节'() {
    const bytes=await binary('AQIDBA==');
    const rows=await readPack([bytes,[['a',1],['b',3]]]);
    equal(rows.map(([k,v])=>[k,...v]),[['a',1],['b',2,3,4]]);
    equal(rows[1][1].buffer===bytes.buffer,true);
  },
  async '解码并发上限'() {
    let current=0,peak=0,done=0;
    await eachLimit([1,2,3,4,5],2,async()=>{
      peak=Math.max(peak,++current);await Promise.resolve();current--;done++;
    });
    equal([peak,done],[2,5]);
  },
};
async function run() {
  const lines=[];
  for (const [name,check] of Object.entries(cases)) {
    try {await check(fixture());passed++;lines.push('✓ '+name)}
    catch (e) {failed++;lines.push('✗ '+name+' '+e.message)}
  }
  report.textContent=[passed+' 项通过，'+failed+' 项失败',...lines].join('\n');
}
run();
