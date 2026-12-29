import * as T from 'three';
import {createHeat,field,point,limit} from './meet.js';
import {createBook} from './tickets.js';
import {stadium} from './stadium.js';
import {makeRunners} from './runners.js';
import {hud} from './ui.js';
import {hoofbeats} from './hoof.js';

const codes={
  KeyW:'push',ArrowUp:'push',KeyS:'rest',ArrowDown:'rest',
  KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
  Space:'sprint',ShiftLeft:'sprint',ShiftRight:'sprint'
};
const neutral=()=>({push:false,rest:false,left:false,right:false,sprint:false});
const route=()=>history.replaceState(null,'',location.pathname+location.search+'#race');

function createStage({canvas,environment,render,renderer},inspect){
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(44,1,.065,2630);
  const pos=new T.Vector3(),direction=new T.Vector3(),aim=new T.Vector3();
  const show=point(-84,12);
  scene.environment=environment;scene.environmentIntensity=.33;
  const gate=stadium(scene),runners=makeRunners(scene);
  const metrics={draws:0,triangles:0};
  if(inspect)scene.onAfterRender=()=>{
    metrics.draws=renderer.info.render.calls;
    metrics.triangles=renderer.info.render.triangles;
  };
  // Only dispose what was built here. Cross-world effects own their meshes.
  const owned=scene.children.slice();
  let viewKey='';
  function paint(state){
    const {heat,rider,distance,phase,count}=state;
    const preview=phase==='lobby',h=heat.player;
    const p=preview?show:h.p;
    pos.set(p.x,p.y,p.z);direction.set(-p.nz,0,p.nx);
    const w=canvas.clientWidth||innerWidth,H=canvas.clientHeight||innerHeight;
    const portrait=w<=560||w<=690&&w<=H;
    const firstPerson=state.view&&!preview&&count<=0;
    // Keep looking back at the horses as the doors swing. Cutting to the
    // chase view before the hind legs are clear would film through the roof.
    const launching=!preview&&!firstPerson&&h.s<10;
    const view=[w,H,preview,firstPerson,launching].join(':');
    if(view!==viewKey){
      viewKey=view;
      camera.clearViewOffset();
      camera.aspect=w/H;
      if(preview){
        const card=document.querySelector('#gs-race .racecard')?.getBoundingClientRect();
        camera.fov=portrait?54:31;
        camera.setViewOffset(w,H,portrait?0:-(card?.right||w*.35)/2,
          portrait?H*.5-(card?.top||H*.44)*.5:0,w,H);
      }else camera.fov=firstPerson?74:launching?40:portrait?60:48;
      camera.updateProjectionMatrix();
    }
    const at=(out,x,y,z)=>out.set(p.x+x*p.nx-z*p.nz,p.y+y,p.z+x*p.nz+z*p.nx);
    if(preview){
      at(camera.position,portrait?-7.75:-5.75,1.41,portrait?4.97:3.44);
      at(aim,0,1.08,.085);
    }else if(launching){
      at(camera.position,2.6,2.1,7.4+.44*count);
      at(aim,0,1.41,.01);
    }else if(firstPerson){
      // Look between the ears, with the moving reins low in the frame.
      at(camera.position,0,2.21+.018*Math.sin(h.phase*6.28),.22);
      at(aim,h.side*.4,.68,8.4);
    }else{
      at(camera.position,h.side*-.31,3.27,-6.3);
      at(aim,h.side*.18,1.18,3.66);
    }
    camera.lookAt(aim);
    gate(distance,heat.elapsed,!preview&&h.s<49);
    for(const runner of heat.pack){
      const old=runner.p;
      if(preview)runner.p=show;
      runners(runner,preview?rider:0,firstPerson&&runner===h);
      runner.p=old;
    }
    render(camera,scene);
  }
  function dispose(){
    const resources=new Set();
    for(const node of owned)node.traverse(m=>{
      if(m.geometry)resources.add(m.geometry);
      if(m.skeleton)resources.add(m.skeleton);
      if(m.customDepthMaterial)resources.add(m.customDepthMaterial);
      if(m.isInstancedMesh)resources.add(m);
      if(m.material)for(const mat of Array.isArray(m.material)?m.material:[m.material]){
        if(mat.map)resources.add(mat.map);
        resources.add(mat);
      }
    });
    for(const resource of resources)resource.dispose();
    scene.environment=null;scene.clear();
  }
  return {paint,dispose,metrics,context:{scene,camera,origin:pos,lift:1.96,direction}};
}

// The village creates only this inexpensive gateway. Geometry, race saves,
// controls and listeners belong to an active visit.
export function createRaceWorld(shared){
  const {canvas,renderer,notice}=shared;
  let state=null,stage=null,ui=null,book=null,restore=null,isolatedBook=null;
  let previousLabel,previousInert,beats,dirty=false;
  const main=document.querySelector('main');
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
  function hidden(){if(document.hidden)pause()}
  function enter(onLeave){
    if(state)return;
    restore=onLeave;
    previousLabel=canvas.getAttribute('aria-label');previousInert=main.inert;
    main.inert=true;document.body.classList.add('gs-racing');
    canvas.setAttribute('aria-label','沙田赛马日 · 三维赛马场');
    canvas.focus({preventScroll:true});
    route();
    try{
      book=inspect?(isolatedBook??=createBook(true)):createBook(false);
      stage=createStage(shared,inspect);
      // Fade the shared outdoor loops while village updates are suspended.
      shared.audio.mountain(null);
      beats=hoofbeats(shared.audio);
      reset();
      // Focus moves into the outer preview toolbar when capturing a frame.
      // The QA tab still freezes on visibilitychange like the real game.
      if(!qa)window.addEventListener('blur',pause);
      document.addEventListener('visibilitychange',hidden);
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
    window.removeEventListener('blur',pause);document.removeEventListener('visibilitychange',hidden);
    if(qa)delete window.villageRaceAdvance;
    clearInput();ui?.remove();stage?.dispose();
    if(previousLabel===null)canvas.removeAttribute('aria-label');
    else canvas.setAttribute('aria-label',previousLabel);
    main.inert=previousInert;document.body.classList.remove('gs-racing');
    renderer.shadowMap.needsUpdate=true;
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
      state.view=!state.view;ui.camera();canvas.focus({preventScroll:true});dirty=true;return;
    }
    if(cmd==='close'||cmd==='resume'){
      state.modal='';canvas.focus({preventScroll:true});
    }else if(cmd==='start'){
      return transaction(()=>book.start(state.serial,state.rider,state.distance),()=>{
        clearInput();
        state.heat=createHeat(state.card,state.distance,state.rider);
        state.phase='running';state.modal='';state.count=3;
        canvas.focus({preventScroll:true});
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
  function frame(dt){
    const playing=state.phase==='running'&&!state.modal;
    if(playing){advance(dt);ui.update()}
    if(playing||dirty){
      stage.paint(state);dirty=false;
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
      return {active:true,phase:state.phase,paused:state.modal==='pause',screen:state.modal,
        busy:state.busy,count:state.count,serial:state.serial,rider:state.rider,distance:state.distance,
        time:elapsed,metres:h.s,rank:order.indexOf(h)+1,lane:h.d,energy:h.energy,speed:h.speed,
        firstPerson:state.view,order:order.map(x=>x.id),coins:book.data.coins,isolated:inspect,
        slips:book.data.slips,history:book.data.history.length,last:book.data.history[0],
        ...stage.metrics};
    }
  };
}
