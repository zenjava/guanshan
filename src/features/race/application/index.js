import {watchFocus,focusCanvas} from '../../../engine/platform/browser/input.js';
import {invalidateShadows} from '../../../engine/rendering/scene-state.js';
import {claimSurface} from '../../../engine/presentation/scene-surface.js';
import {createStage} from '../rendering/stage.js';
import {createHeat,field,limit} from '../domain/meet.js';
import {createBook} from '../storage/tickets.js';
import {hud,raceViewport} from '../ui/ui.js';
import {hoofbeats} from '../audio/hoof.js';

const codes={
  KeyW:'push',ArrowUp:'push',KeyS:'rest',ArrowDown:'rest',
  KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
  Space:'sprint',ShiftLeft:'sprint',ShiftRight:'sprint'
};
const neutral=()=>({push:false,rest:false,left:false,right:false,sprint:false});
const route=()=>history.replaceState(null,'',location.pathname+location.search+'#race');

// The village creates only this inexpensive gateway. Geometry, race saves,
// controls and listeners belong to an active visit.
export function createRaceWorld(shared){
  const {canvas,renderer,notice}=shared;
  let state=null,stage=null,ui=null,book=null,restore=null,isolatedBook=null;
  let releaseSurface,stopFocus,beats,dirty=false;
  const viewport=raceViewport(canvas);
  const params=new URLSearchParams(location.search);
  const inspect=params.has('inspect');
  const qa=inspect&&params.has('qa');
  const held=new Set(),touch=new Set();
  let keys=neutral();
  function syncKeys(){
    keys=neutral();
    for(const code of held)keys[codes[code]]=true;
    for(const name of touch)keys[name]=true;
    ui?.keys(keys);
  }
  function clearInput(){held.clear();touch.clear();beats?.stop();ui?.reset();syncKeys()}
  function onHold(id,on){
    if(on)touch.add(id);else touch.delete(id);
    syncKeys();
  }
  function reset(){
    const data=book.data;
    state={phase:'lobby',modal:'',count:0,card:field(data.seed),serial:data.race,
      rider:data.started||state?.rider||1,distance:data.distance,view:false,busy:false,result:null,
      muted:shared.audio.silent};
    state.heat=createHeat(state.card,state.distance,state.rider);
    ui?.remove();ui=hud(state,book,act,onHold);
    ui.paint();dirty=true;
  }
  function pause(){
    if(!state||state.modal||state.busy||state.phase!=='running')return;
    clearInput();state.modal='pause';ui.paint();
  }
  function enter(onLeave){
    if(state)return;
    restore=onLeave;
    releaseSurface=claimSurface('gs-racing',canvas,'沙田赛马日 · 三维赛马场');
    focusCanvas(canvas);
    route();
    try{
      book=inspect?(isolatedBook??=createBook(true)):createBook(false);
      stage=createStage(shared,inspect,viewport);
      // Fade the shared outdoor loops while village updates are suspended.
      shared.audio.mountain(null);
      beats=hoofbeats(shared.audio);
      reset();
      // Focus moves into the outer preview toolbar when capturing a frame.
      // The QA tab still freezes on visibilitychange like the real game.
      stopFocus=watchFocus(qa?null:pause,hidden=>{if(hidden)pause()});
      if(qa)window.villageRaceAdvance=seconds=>{
        if(!Number.isFinite(seconds))return;
        advance(limit(seconds,0,190));ui?.update(true);dirty=true;
      };
      if(!book.saved&&!inspect)ui.message('本地存档不可用，本次马币和票据仅保存在内存');
    }catch(error){
      console.error('赛马场启动失败',error);
      leave();notice('赛马场未能加载，请稍后再试');
    }
  }
  function leave(){
    stopFocus?.();stopFocus=null;
    if(qa)delete window.villageRaceAdvance;
    clearInput();ui?.remove();stage?.dispose();
    releaseSurface?.();
    invalidateShadows(renderer);
    state=stage=ui=book=beats=null;
    const callback=restore;restore=null;callback?.();
  }
  async function transaction(change,success,settling=false){
    if(!state||state.busy)return;
    state.busy=true;
    const active=state;
    try{
      const result=await change();
      if(state===active)success(result);
    }catch(error){
      if(state!==active)return;
      if(book.data.race!==state.serial||book.data.started&&book.data.started!==state.rider){
        reset();
      }else if(settling){
        state.problem='无法保存本场赛果，请检查本地存储后再试。';
        state.modal='retry';
      }
      ui.message(error.message||'未能完成操作',true);
    }finally{
      if(state===active){
        state.busy=false;ui.paint();ui.update(true);dirty=true;
      }
    }
  }
  function settle(){
    clearInput();state.phase='settling';
    transaction(()=>book.settle(state.serial,state.heat),result=>{
      state.phase='result';state.modal='result';state.result=result;
    },true);
  }
  function advance(dt){
    if(state?.phase!=='running'||state.modal||state.busy)return;
    const delay=Math.min(dt,state.count);
    state.count-=delay;
    const before=state.heat.player.phase;
    state.heat.advance(dt-delay,keys);
    if(dt<.2)beats.hit(before,state.heat.player);
    if(state.heat.done)settle();
  }
  function act(action){
    if(state.busy)return;
    const [cmd,raw]=action.split('-'),n=Number(raw);
    if(cmd==='leave')return leave();
    if(cmd==='again')return reset();
    if(cmd==='pause')return pause();
    if(cmd==='mute'){
      shared.audio.toggle();state.muted=shared.audio.silent;
      ui.paint();ui.message(state.muted?'已静音':'已开启声音');
      return;
    }
    if(cmd==='retry')return settle();
    if(cmd==='camera'){
      state.view=!state.view;ui.camera();focusCanvas(canvas);dirty=true;return;
    }
    if(cmd==='close'||cmd==='resume'){
      state.modal='';focusCanvas(canvas);
    }else if(cmd==='start'){
      return transaction(()=>book.start(state.serial,state.rider,state.distance),()=>{
        clearInput();
        state.heat=createHeat(state.card,state.distance,state.rider);
        state.phase='running';state.modal='';state.count=3;
        focusCanvas(canvas);
      });
    }else if(cmd==='trip'){
      state.distance=n;
    }else if(cmd==='horse'){
      state.rider=n;
    }else if(cmd==='ticket'){
      state.draft={race:state.serial,distance:state.distance,pool:'win',id:state.rider,amount:10};
      state.modal='ticket';
    }else if(cmd==='pick')state.draft.id=n;
    else if(cmd==='pool')state.draft.pool=raw;
    else if(cmd==='price')state.draft.amount=n;
    else if(cmd==='confirm'){
      return transaction(()=>book.buy(state.draft),()=>{
        state.modal='receipts';ui.message('出票成功，已记入本场马票');
      });
    }else if(cmd==='refund'){
      return transaction(()=>book.refund(state.serial,n),()=>ui.message('已退回票款'));
    }else state.modal=cmd;
    ui.paint();dirty=true;
  }
  function key(e){
    if(e.ctrlKey||e.metaKey||e.altKey||e.code==='KeyO'||e.code==='KeyY')return;
    e.stopImmediatePropagation();
    const down=e.type==='keydown';
    if(e.code==='KeyU'&&down&&!e.repeat)return act('mute');
    if(e.code==='Escape'){
      e.preventDefault();
      if(!down||e.repeat||state.busy)return;
      if(state.modal==='pause')return act('resume');
      if(state.modal==='result'||state.modal==='retry')return;
      if(state.modal)return act('close');
      if(state.phase==='lobby')return leave();
      return pause();
    }
    if(state.phase!=='running'||state.modal)return;
    if(e.code==='KeyC'){
      if(down&&!e.repeat)act('camera');
      return;
    }
    if(!codes[e.code])return;
    e.preventDefault();
    if(e.repeat)return;
    if(down)held.add(e.code);else held.delete(e.code);
    syncKeys();
  }
  let previewTime=0;
  function frame(dt){
    const playing=state.phase==='running'&&!state.modal;
    if(playing){advance(dt);ui.update()}
    const preview=state.phase==='lobby'&&!state.modal;
    previewTime=preview ? previewTime+dt : 0;
    if(playing||dirty||previewTime>=1/18){
      stage.paint(state,playing?dt:previewTime);
      previewTime=0;
      dirty=false;
    }
  }
  return {
    enter,frame,key,keepRoute:route,clearInput,resize(){dirty=true},
    get active(){return !!state},
    get skillContext(){return state?.phase==='running'&&!state.modal&&state.count<=0?'race':''},
    get skillStage(){return stage?.context},
    get status(){
      if(!state)return {active:false};
      const {player:h,order,elapsed}=state.heat;
      return {active:true,people:stage.people,phase:state.phase,paused:state.modal==='pause',screen:state.modal,
        busy:state.busy,count:state.count,serial:state.serial,rider:state.rider,distance:state.distance,
        time:elapsed,metres:h.s,rank:order.indexOf(h)+1,lane:h.d,energy:h.energy,speed:h.speed,
        firstPerson:state.view,order:order.map(x=>x.id),coins:book.data.coins,isolated:inspect,
        slips:book.data.slips,history:book.data.history.length,last:book.data.history[0],
        ...stage.metrics};
    }
  };
}
