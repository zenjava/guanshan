import {createSaveStore} from '../src/engine/runtime/save-store.js';
import {createAudioSession} from '../src/engine/runtime/audio-session.js';
import {createPointerLock} from '../src/engine/runtime/pointer-lock.js';
import {createGestures,wheelScale} from '../src/engine/runtime/gestures.js';
import {inputScope} from '../src/engine/platform/browser/input.js';
import {defineCue} from '../src/engine/platform/browser/audio-events.js';
import {createBook,PRICE} from '../src/features/race/storage/tickets.js';
import {claimSurface} from '../src/engine/presentation/scene-surface.js';
import {borrowProjection} from '../src/engine/rendering/scene-state.js';
import {failedWrite,interrupted,retention} from '../tools/basketball-storage-scenarios.js';
import {savedIndex} from '../chick/src/village.js';
import {checkLayers} from '../tools/technical-layers.cjs';

function audioFixture() {
  const actions=[], saves=[];
  let hidden=false;
  const mixer={
    mix(levels,off){actions.push(off?'off':'mix')},
    stopVoices(){actions.push('stop')},
    resume(){actions.push('resume')},
    suspend(){actions.push('suspend')},
  };
  const session=createAudioSession({
    hidden:()=>hidden, open(){actions.push('open');return mixer},
    unavailable(e){throw e},clearEffects(){actions.push('clear')},
    render(){},persist:p=>saves.push(JSON.stringify(p)),
  },[70,30,80]);
  return {session,actions,saves,hide(on){hidden=on;session.visibility()}};
}
function lockFixture() {
  let on=false, ready=false;
  const log=[];
  const lock=createPointerLock({
    supported:true, coarse:()=>false, locked:()=>on, available:()=>ready,
    request(){log.push('request')},release(){log.push('release')},
  },{
    enabled:()=>true,clear(){},indicate(){},reject(){log.push('reject')},
    stop(){log.push('stop')},pause(){log.push('pause')},
  });
  return {log,lock,activate(){ready=true},change(v){on=v;lock.changed()}};
}

export function portChecks(equal){
  return {
    '实际目录约束玩法规则、引擎依赖与源码归属'(){
      const edge=(from,to)=>({[from]:{imports:[{path:to}]}});
      const rules='src/features/arena/domain/layout.js';
      equal(checkLayers(edge(rules,'src/engine/core/math.js')),1);
      equal(checkLayers(edge('src/world/water/domain/flow.js','three')),1);
      for(const [from,to] of [
        [rules,'src/features/arena/ui/hud.js'],
        [rules,'src/engine/resources/saves.js'],
        ['src/engine/runtime/a.js','src/engine/platform/browser/input.js'],
        ['src/engine/rendering/a.js',rules],
        ['src/app/input/x.js','src/main.js'],
        ['src/features/arena/flat.js','three'],
        ['src/engine/unknown/a.js','three'],
        ['src/flat.js','three'],
        ['flat.js','three'],
        ['src/world/water/rendering/flow.js','src/app/routing/navigation.js'],
        ['src/features/arena/application/arena.js','src/app/input/village-input.js'],
      ]){
        let rejected=false;
        try{checkLayers(edge(from,to))}catch(e){rejected=e.message.includes(from)}
        equal(rejected,true);
      }
    },
    '界面层不可引用 Three，渲染层不可回引界面层'(){
      for(const [from,to] of [['presentation/a.js','three'],['rendering/b.js','presentation/a.js']]){
        let rejected=false;
        try{checkLayers({[from]:{imports:[{path:to}]}})}catch{rejected=true}
        equal(rejected,true);
      }
    },
    '键鼠作用域关闭后不再接收事件，重进无重复'(){
      const target=new EventTarget();
      let seen=0;
      for(let i=0;i<3;i++){
        const scope=inputScope();
        scope.listen(target,'move',()=>seen++,{capture:true});
        target.dispatchEvent(new Event('move'));
        scope.close();scope.close();
        target.dispatchEvent(new Event('move'));
      }
      equal(seen,3);
    },
    '拖动阈值、双指中心缩放、失焦清空和滚轮限幅'(){
      const events=[];
      const g=createGestures({drag:(x,y)=>events.push([x,y]),zoom:(...args)=>events.push(args)});
      g.begin({pointerId:1,x:0,y:5});
      g.move({pointerId:1,x:3,y:5});
      equal(g.dragged,false);
      g.move({pointerId:1,x:4,y:5});
      g.begin({pointerId:2,x:14,y:5});
      g.move({pointerId:2,x:24,y:5});
      g.clear();g.move({pointerId:2,x:44,y:1});
      equal(events,[[4,0],[.5,14,5]]);
      equal(wheelScale(1,1,720,false),wheelScale(18,0,720,false));
      equal(wheelScale(-120,2,720,true),Math.exp(-1.33));
    },
    '直链等待激活，意外丢失鼠标锁仅暂停一次'(){
      const {lock,log,activate,change}=lockFixture();
      lock.enter();equal([lock.waiting,log.length],[true,0]);
      activate();lock.engage();change(true);change(false);change(false);
      equal(log,['request','stop','pause']);
    },
    '主动解锁及退出后迟到的授权不触发暂停'(){
      const {lock,log,activate,change}=lockFixture();
      activate();lock.enter();lock.release();change(true);change(false);
      equal(log,['request','release','stop']);
      lock.request();lock.denied();lock.denied();
      equal(log.slice(3),['request','reject']);
    },
    '音频按手势初始化，隐藏和对战暂停互不覆盖'(){
      const {session,actions,saves,hide}=audioFixture();
      equal(actions,[]);
      session.unlock();hide(true);session.pause(true);hide(false);
      equal(actions,['open','mix','resume','clear','off','stop','suspend','clear','suspend','mix']);
      equal([session.audible,saves.length],[false,0]);
      session.pause(false);equal([actions.at(-1),session.audible],['resume',true]);
    },
    '静音和主音量归零后恢复原有默认音量，不重复创建设备'(){
      const {session,actions,saves}=audioFixture();
      session.change(0,0);session.unlock();equal(session.silent,true);
      session.toggle();session.toggle();session.toggle();
      equal([session.silent,actions.filter(x=>x==='open').length],[false,1]);
      equal(JSON.parse(saves.at(-1)),{muted:false,levels:[65,30,80]});
    },
    '音效事件保留载荷，取消订阅后不再播放'(){
      const cue=defineCue('test-sound'), log=[];
      const off=cue.listen(detail=>log.push(detail));
      cue.emit({kind:'cast'});off();cue.emit({kind:'miss'});
      equal(log,[{kind:'cast'}]);
    },
    '存档读取旧版关卡、异常数据和跨页清空通知'(){
      const data=new Map([['guguchick.campaign','{"last":107}'],['bad','{']]);
      let notify,seen=0;
      const saves=createSaveStore({get:k=>data.get(k),set:(k,v)=>data.set(k,v),
        subscribe(fn){notify=fn;return ()=>notify=()=>{}}});
      equal(savedIndex(saves.load('guguchick.campaign'),108),107);
      equal(saves.load('bad',[]),[]);
      equal(saves.save('progress',{items:[1,2]}),true);
      equal(saves.load('progress'),{items:[1,2]});
      const off=saves.watch('progress',()=>seen++);
      notify('another');notify('progress');notify(null);off();notify(null);
      equal(seen,2);
    },
    '存储权限不足保留读默认值与写失败信号'(){
      const fail=()=>{throw Error('blocked')};
      const saves=createSaveStore({get:fail,set:fail});
      equal([saves.read('a','fallback'),saves.save('a',{})],['fallback',false]);
    },
    '赛马拒绝跨页覆盖，损坏数据不被初始化覆盖'(){
      let raw='{',writes=0,failed=false;
      const store={get:()=>raw,set(k,v){raw=v;writes++},exclusive:(k,fn)=>fn()};
      equal([createBook(false,store).saved,writes],[false,0]);
      raw=null;
      const first=createBook(false,store),second=createBook(false,store);
      const slip={race:1,id:1,pool:'win',amount:PRICE[0],distance:1200};
      first.buy(slip);
      try{second.buy(slip)}catch(e){failed=e.message.includes('另一页面')}
      equal([failed,writes,second.data.coins],[true,2,first.data.coins]);
    },
    '篮球记录保留 100 场、10 场回放及每场最近 20 球':async()=>{
      equal(await retention(),{matches:100,clips:10,practice:20});
    },
    '篮球写入失败切换内存并保留已有片段':async()=>{
      equal(await failedWrite(),{storage:'memory',matches:2});
    },
    '篮球中断恢复保留其他页面的进行中场次':async()=>{
      equal(await interrupted(),{active:'playing',interrupted:'abandoned',points:1});
    },
    '场景归还原始标签、交互状态和共享相机参数'(){
      const main=document.createElement('main'),canvas=document.createElement('canvas');
      const classes=document.createElement('div').classList;
      const restore=claimSurface('act',canvas,'A',main,classes);
      equal([main.inert,classes.contains('act'),canvas.getAttribute('aria-label')],[true,true,'A']);
      const nested=claimSurface('next',canvas,'B',main,classes);
      nested();equal([main.inert,canvas.getAttribute('aria-label')],[true,'A']);
      restore();restore();equal([main.inert,canvas.hasAttribute('aria-label')],[false,false]);
      let updates=0;
      const cam={near:1,far:20,fov:60,updateProjectionMatrix(){updates++}};
      const reset=borrowProjection(cam);
      Object.assign(cam,{near:3,far:4,fov:5});reset();
      equal([cam.near,cam.far,cam.fov,updates],[1,20,60,1]);
    },
  };
}
