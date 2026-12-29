// The local hydro preview injects this function into the outer document.
// Advance only the active integrator. Neither the GPU nor a timer is used
// to simulate the several minutes required by a full source-to-lake run.
module.exports=function installRaftChecks(){
  const fixture=document.querySelector('iframe'),nav=document.querySelector('nav');
  const result=document.createElement('div');
  result.id='raft-results';result.style.whiteSpace='pre-wrap';
  result.setAttribute('aria-live','polite');document.body.append(result);
  const w=fixture.contentWindow;
  const status=()=>w.villageStatus?.().rafting;
  const check=(ok,reason)=>{if(!ok)throw Error(reason)};
  const press=name=>fixture.contentDocument.querySelector('#raft-ui [data-do="'+name+'"]').click();
  function key(code,on){
    w.dispatchEvent(new w.KeyboardEvent(on?'keydown':'keyup',{code,key:code,bubbles:true,cancelable:true}));
  }
  function bind(name,fn){
    const b=document.createElement('button');b.textContent=name;
    b.onclick=()=>{
      try{
        check(typeof w.raftStep==='function','请先在新版普通预览载入场景');
        fn();
        w.wakeFrames?.(2);
      }catch(e){result.textContent='漂流检查中止  '+e.message+'\n'+JSON.stringify(status())}
    };
    nav.append(b);
  }
  function board(){
    check(status()?.active,'请先点「漂流入口」或用 ?view=raft 进入');
    if(status().mode==='run')press('pause');
    if(status().mode!=='ready')press('choose');
    check(status().mode==='ready','没有起点选择');
  }
  const report=data=>result.textContent=JSON.stringify(data,null,2);
  for(const [label,hash] of [['漂流入口','raft'],['瀑顶','raft-fall'],['过桥','raft-bridge'],['入潭','raft-inlet']]){
    bind(label,()=>{w.location.hash=hash});
  }
  bind('读漂流',()=>report(status()));
  bind('漂流 +2秒',()=>{w.raftStep(2);report(status())});
  bind('漂流 +10秒',()=>{w.raftStep(10);report(status())});
  // Advance the same playable runs in bounded steps, then let the outer
  // fixture request two normal frames at the chosen section. No extra
  // routes or checkpoint controls are part of the player-facing build.
  for(const [name,start,x] of [['第四瀑','source',-374],['旧泉口','source',-260],['桥下','pool',-31.8]]){
    bind(name,()=>{
      board();press(start);
      let p=status();
      for(let i=0;i<120&&p.x<x&&p.mode==='run';i++){
        const delta=Math.min(4,Math.max(.08,(x-p.x)/12));
        const frames=w.raftStep(delta);
        p=frames[frames.length-1];
      }
      if(name==='第四瀑'&&p.air?.drop===54){
        const frames=w.raftStep(.94);
        p=frames[frames.length-1];
      }
      check(p.x>=x&&p.x<x+8,'错过机位 '+name);
      report(p);
    });
  }
  bind('验收操艇',()=>{
    board();press('start');
    key('KeyD',true);key('KeyW',true);w.raftStep(.79);
    const burst=status();
    key('KeyD',false);key('KeyW',false);
    key('KeyS',true);w.raftStep(.57);key('KeyS',false);
    const brake=status();
    check(burst.offset>.15&&brake.speed<burst.speed,'右划或刹桨没有生效');
    key('Escape',true);key('Escape',false);w.raftStep(3);
    check(status().time===brake.time&&status().mode==='paused','暂停没有冻结赛程');
    press('start');w.raftStep(.4);check(status().time>brake.time,'未继续');
    press('retry');check(status().time===0&&status().drops===0,'重来没有复位');
    result.textContent='操艇通过  右划 '+burst.offset+' m  加速 '+burst.speed+' m/s  刹桨 '+brake.speed+' m/s  暂停、继续、重来通过';
  });
  bind('验收五瀑',()=>{
    board();press('source');
    const route=w.raftStep(415);
    const drops=[],splash=[];
    let bridge=false,waterError=0,old=null,fastest=0;
    for(const p of route){
      check(Number.isFinite(p.x+p.y+p.z+p.time+p.speed),'非有限数');
      check(!old||p.x>=old.x-.001,'倒流 '+p.x);
      if(p.air){
        if(!old?.air)drops.push(p.air.drop);
        check(p.y>=p.air.base-.025,'跌出潭底');
        check(!old?.air||p.y<old.y,'瀑降方向错误');
      }else{
        if(old?.air)splash.push(+p.x.toFixed(1));
        const err=Math.abs(p.y-p.waterY);
        waterError=Math.max(waterError,err);
        check(err<=.15,'浮力误差 '+err);
        check(Math.abs(p.offset)+.55<p.width*.5,'船身超出岸线 '+p.x);
      }
      if(Math.abs(p.x+30.5)<1&&p.folded>.97)bridge=true;
      fastest=Math.max(fastest,p.speed);
      old=p;
    }
    const end=status();
    check(drops.join(',')==='192,151,108,54,98'&&splash.length===5,'瀑降段不完整 '+drops);
    check(bridge&&end.done&&end.progress===1&&end.passed===end.gates,'石桥、旗门或终点未抵达');
    check(!w.sceneErrors?.length,'浏览器错误 '+w.sceneErrors[0]);
    result.textContent='漂流通过  五瀑 → 石桥 → 青潭\n'+JSON.stringify({
      drops,splash,bridge,peakMS:fastest,maxWaterError:+waterError.toFixed(3),finish:end
    },null,2);
  });
};
