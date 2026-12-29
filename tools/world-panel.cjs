// An opt-in extension fixture served by arena-extension.cjs. It does not open
// windows, drive a desktop, enable pointer lock or change the sound setting.
function observe(){
  const reports=window.sceneErrors=[];
  const trial=new URLSearchParams(location.search).get('qa');
  // A single low-duty-cycle extension tab. No animation loop in the gaps
  // between inspections. The actual game never includes this fixture.
  if(new URLSearchParams(location.search).has('eco')){
    const request=window.requestAnimationFrame.bind(window);
    const short=/^(plants|alps)-/.test(trial);
    let queue=new Map(),id=0,pending=false,budget=short?5:21;
    function schedule(){
      if(pending||!queue.size||budget<=0||document.hidden)return;
      pending=true;
      setTimeout(()=>request(t=>{
        pending=false;
        if(document.hidden)return;
        const next=queue;queue=new Map();
        if(window.worldFrames>0&&--budget<=0)window.resting=true;
        for(const fn of next.values())fn(t);
        schedule();
      }),short?155:86);
    }
    window.requestAnimationFrame=fn=>{queue.set(++id,fn);schedule();return id};
    window.cancelAnimationFrame=i=>queue.delete(i);
    window.wakeFrames=(n=short?5:14)=>{budget=Math.max(budget,n);window.resting=false;schedule()};
    for(const event of ['pointerdown','keydown','pointerup','wheel','hashchange','visibilitychange','resize'])
      addEventListener(event,()=>window.wakeFrames(),{capture:true,passive:true});
  }
  if(/^skills-[\w-]+$/.test(trial)&&new URLSearchParams(location.search).has('inspect')){
    const key='guanshan-sky-skills-v1:inspect:'+trial;
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      learned:['ziya','yun','taiyi','yang'],books:['lei','nezha'],equipped:'yun',
    }));
  }
  if(new URLSearchParams(location.search).get('qa')?.includes('life')){
    // Only count the listeners the snow scene attaches to persistent roots.
    const listeners=[];
    for(const [node,type] of [[window,'blur'],[document,'visibilitychange']]){
      const add=node.addEventListener,remove=node.removeEventListener,set=new Set();
      listeners.push(set);
      node.addEventListener=function(name,handler,...options){
        if(this===node&&name===type)set.add(handler);
        return add.call(this,name,handler,...options);
      };
      node.removeEventListener=function(name,handler,...options){
        if(this===node&&name===type)set.delete(handler);
        return remove.call(this,name,handler,...options);
      };
    }
    window.snowListeners=()=>listeners.map(set=>set.size).join('/');
  }
  // Optional, frame-accurate stops for comparing the same choreography on
  // different aspect ratios. Production never loads this extension fixture.
  const cues=(new URLSearchParams(location.search).get('cues')||'').split(',').map(Number).filter(n=>n>0);
  if(cues.length){
    const frame=window.requestAnimationFrame.bind(window);
    let held=null;
    window.showCue=0;
    window.continueCue=()=>{if(!held)return;const fn=held;held=null;window.showCue=0;frame(fn)};
    window.requestAnimationFrame=fn=>frame(stamp=>{
      if(cues.length&&!held){
        const s=window.villageStatus?.();
        const value=s?.snow?.active?s.snow.race.time:s?.ride?.weapon?.shots?s.ride.weapon.age:s?.basketball?.active?(s.basketball.tick-(window.fired??Infinity)):(s?.sky?.fireworks??s?.realm?.seconds??0);
        if(value>=cues[0]){window.showCue=cues.shift();held=fn;return}
      }
      fn(stamp);
    });
  }
  // Track the final two-triangle resolve, never offscreen draws. A paused
  // game still schedules callbacks, so rAF alone is not a frame counter.
  let screen=true;
  window.worldFrames=0;
  const gl=WebGL2RenderingContext.prototype, bind=gl.bindFramebuffer, elements=gl.drawElements;
  gl.bindFramebuffer=function(target, framebuffer){
    if(target===this.FRAMEBUFFER||target===this.DRAW_FRAMEBUFFER)screen=!framebuffer;
    return bind.apply(this,arguments);
  };
  gl.drawElements=function(mode,count){
    if(screen&&mode===this.TRIANGLES&&count===6)window.worldFrames++;
    return elements.apply(this,arguments);
  };
  const error=console.error;
  console.error=function(...args){reports.push(args.map(String).join(' ').slice(0,2200));error.apply(console,args)};
  addEventListener('error',event=>reports.push(String(event.error?.stack||event.message||event.type)));
  addEventListener('unhandledrejection',event=>reports.push(String(event.reason?.stack||event.reason)));
}
function controls(){
  const $=q=>document.querySelector(q),screen=$('iframe'),w=screen.contentWindow,report=$('output'),details=$('pre');
  const visibility=document.createElement('span');
  const updateVisibility=()=>{visibility.textContent=document.hidden?'后台 · 暂停绘制　':'前台　'};
  document.addEventListener('visibilitychange',updateVisibility);
  $('header').prepend(visibility);
  updateVisibility();
  const fit=()=>{
    const scale=Math.min(innerWidth/screen.width,(innerHeight-screen.offsetTop)/screen.height);
    screen.style.transform='scale('+Math.max(.05,scale)+')';
  };
  fit();addEventListener('resize',fit);
  const snapshot=()=>w.villageStatus?.();
  const frame=()=>new Promise(r=>w.requestAnimationFrame(r));
  const held=new Set();
  function key(code,down){
    if(held.has(code)===down)return;
    if(down)held.add(code);else held.delete(code);
    const e=new w.KeyboardEvent(down?'keydown':'keyup',{
      code,key:code==='Escape'?'Escape':code==='Space'?' ':code.slice(-1).toLowerCase(),
      bubbles:true,cancelable:true,
    });
    (w.document.querySelector('#basketball')||w.document.body).dispatchEvent(e);
  }
  function release(){for(const code of held)key(code,false)}
  let run=0;
  async function exercise(mode){
    const token=++run;
    const score=$('#trace');
    score.textContent='准备输入';
    const start=performance.now();
    release();
    if(mode==='stop'){score.textContent='已停止';return}
    if(mode==='cue'){w.continueCue?.();score.textContent='继续';return}
    if(mode==='pause'){key('Escape',true);key('Escape',false);score.textContent='Esc';return}
    if(mode==='trial'){
      // Only in the local, sandboxed extension page. Use normal menus, input
      // and game time throughout, with no simulation or storage overrides.
      const cases=[],clock=performance.now();
      const save=()=>{details.textContent=JSON.stringify(cases)};
      const state=()=>snapshot().realm;
      const steps=async(pass,maxSeconds=24)=>{
        const from=performance.now();
        do {
          await frame();
          if(token!==run)throw Error('已停止');
          if(w.sceneErrors.length)throw Error(w.sceneErrors[0]);
          if(pass(state()))return;
        }while(performance.now()-from<maxSeconds*1000);
        throw Error('等待超时 '+state().phase+' '+state().battle?.id);
      };
      const tap=code=>{key(code,true);key(code,false)};
      const click=act=>{
        const button=[...w.document.querySelectorAll('#cloud-city [data-act="'+act+'"]')]
          .find(el=>el.getClientRects().length);
        if(!button)throw Error('未显示 '+act);
        button.click();
      };
      try{
        if(!w.location.search.includes('qa=')||state()?.phase!=='walk'||state().skills.learned.length)
          throw Error('需要新的天宫隔离存档');
        for(const [i,id] of ['ziya','yang','nezha','lei','yun','taiyi','jing','wenzhong','gongming','qiong','bi','longji','tuxing','huang','deng'].entries()){
          score.textContent='擂台 '+(i+1)+' / 15 · '+id;
          tap('Digit3');tap('KeyT');click('arena');click('fight-'+id);
          await steps(s=>s.phase==='fight'&&s.battle.id===id);
          const r={id,attacks:[],casts:[],shots:state().gear.shots,hits:state().gear.hits};
          cases.push(r);
          await steps(s=>{
            const a=s.battle;
            if(a.enemySkill&&!r.attacks.includes(a.enemySkill))r.attacks.push(a.enemySkill);
            if(a.castCd>0&&!r.casts.length)r.casts.push(a.skill.id);
            if(s.phase==='result')return true;
            if(a.seconds>2&&!r.casts.length)tap('KeyL');
            if(a.seconds>1.9&&a.seconds<3.5)key('KeyJ',true);
            else if(a.enemyCasts<2||a.seconds<5)key('KeyJ',false);
            else{
              key('KeyJ',true);
              if(!a.stunned&&!a.dodging&&!r.sword){
                const n=1+(i%3),before=s.gear.casts[n-1];
                tap(['KeyQ','KeyE','KeyX'][n-1]);
                if(state().gear.casts[n-1]>before)r.sword=n;
              }
              if(!s.gear.ammo.rifle)tap('KeyT');
            }
            return false;
          },39);
          key('KeyJ',false);
          const s=state();
          r.outcome=s.battle.phase;r.hp=s.battle.hp;r.t=+s.battle.seconds.toFixed(2);
          r.shots=s.gear.shots-r.shots;r.hits=s.gear.hits-r.hits;
          save();
          if(r.outcome!=='won'||!s.skills.books.includes(id))throw Error('未获技能书 '+id);
          click('learn-'+id);
          r.book=state().skills.equipped;
          if(r.book!==id)throw Error('装备失败 '+id);
          save();
          if(i===14){
            click('cs');
            await steps(()=>w.document.querySelector('.match-start')?.getClientRects().length);
            w.document.querySelector('.match-start').click();
            await steps(()=>snapshot().duel?.sky?.id===id);
            const ready=w.document.querySelector('#arena-ready');
            if(ready?.getClientRects().length)ready.click();
            await steps(()=>{tap('KeyY');return snapshot().duel.sky.casts>0},6);
            r.arena=snapshot().duel.sky;
            tap('Escape');save();
          }else click('close');
        }
        score.textContent='天宫核对完成 '+cases.length+' 人 · '+Math.round((performance.now()-clock)/1e3)+' 秒';
      }catch(e){save();score.textContent='天宫核对中断 '+e.message}
      finally{if(token===run)release()}
      return;
    }
    if(mode==='liftTest'||mode==='liftNormal'){
      const fast=mode==='liftTest',sample=[];
      function read(){
        const s=snapshot();
        const p=s.realm?.active?s.realm:s.ride?.active?s.ride:s.flying;
        return {t:s.time,x:p.x,y:p.y??p.altitude,z:p.z,v:p.vy??p.climb,flying:p.flying??s.active,errors:w.sceneErrors.length};
      }
      function capture(phase){sample.push({phase,...read()})}
      async function phase(name,sec,code){
        if(code)key(code,true);
        const t=read().t;
        while(token===run&&read().t-t<sec){await frame();if(performance.now()-start>38000)throw Error('升降测试超时')}
        if(token!==run)return;
        capture(name);release();
      }
      try{
        capture('initial');
        for(const step of [['up',2.45,fast?'KeyZ':'Space'],['coast',1.5],['down',1.45,fast?'KeyB':'KeyQ'],['stop',1.2]]){
          if(token!==run)return;
          await phase(...step);
        }
        details.textContent=JSON.stringify(sample);
        score.textContent=fast?'快速升降完成':'普通升降完成';
      }finally{if(token===run)release()}
      return;
    }
    if(mode==='gpu'){
      // Inspect the village's active WebGL drawing buffer, never a stand-in canvas.
      const canvas=w.document.querySelector('canvas'),gl=canvas?.getContext('webgl2');
      if(!gl||!w.worldFrames){score.textContent='等待场景绘制';return}
      const dbg=gl.getExtension('WEBGL_debug_renderer_info');
      const gpu={version:gl.getParameter(gl.VERSION),renderer:gl.getParameter(gl.RENDERER),
        driver:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):null,
        vendor:dbg?gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL):null,
        preference:gl.getContextAttributes()?.powerPreference,
        width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,
        frames:w.worldFrames,lost:gl.isContextLost(),error:gl.getError()};
      details.textContent=JSON.stringify(gpu);
      score.textContent='图形设备';return;
    }
    if(mode==='rideProof'){
      if(!w.requestRideProof||!snapshot()?.ride?.active)throw Error('请打开载具校验页');
      try{
        w.requestRideProof();
        key('KeyA',true);
        while(token===run&&performance.now()-start<55000){
          await frame();if(token!==run)return;
          const a=w.rideProofCases;
          if(a.length>=6){
            score.textContent='载具校验完成 '+JSON.stringify(a);
            return;
          }
          score.textContent='载具校验中 '+a.length+' / 6';
        }
        if(token===run)throw Error('载具校验超时');
      }finally{if(token===run)release()}
      return;
    }
    if(mode==='manual'||mode==='depart'){
      const state=snapshot()?.realm;
      if(!state||state.phase!=='hover')throw Error('请先进入悬停');
      const forced=mode==='depart';
      let last=state.position,lastHigh=last;
      try{
        if(forced){key('KeyV',true);key('KeyV',false)}
        else{key('ShiftLeft',true);key('KeyQ',true)}
        while(token===run&&performance.now()-start<40000){
          await frame();if(token!==run)return;
          const s=snapshot(),r=s.realm;
          if(!r?.active){
            const here=state.dragon?s.ride:s.flying;
            const delta=Math.hypot(here.x-last.x,here.z-last.z);
            score.textContent='接管完成 '+JSON.stringify({dragon:state.dragon,delta,from:state.position,lastHigh,last,now:[here.x,here.y,here.z]});
            return;
          }
          if(r.position.y>=10000)lastHigh=r.position;
          if(forced&&r.position.y<9999.9&&r.position.y>9920&&Math.hypot(r.position.x,r.position.z)<85)
            throw Error('返航穿过主岛 '+JSON.stringify(r.position));
          last=r.position;
        }
        if(token===run)throw Error('接管超时');
      }finally{if(token===run)release()}
      return;
    }
    if(mode==='hill'){
      const initial=snapshot()?.ride;
      if(!initial?.driving||initial.flying)throw Error('请从田边村道开车出发');
      const {id}=initial, pivot=['horse','tank','dragon'].includes(id);
      const target=2.45,lead=({tank:.087,horse:.131,dragon:.122})[id]||.122;
      let stop=false,straight=false,offroad=0,grade=0,peak=0,dist=initial.distance,wet=0;
      const report=label=>score.textContent=label+' '+JSON.stringify({
        id,metres:+(dist-initial.distance).toFixed(2),soilMetres:+offroad.toFixed(2),
        steepest:+(grade*180/Math.PI).toFixed(2),climbed:+peak.toFixed(2),wet:+wet.toFixed(2)
      });
      try{
        key('KeyA',true);
        if(!pivot)key('KeyW',true);
        while(token===run&&performance.now()-start<15000){
          await frame();if(token!==run)return;
          const r=snapshot()?.ride;
          if(r?.id!==id||!r.driving||r.flying)throw Error('本次越野中断');
          if(![r.distance,r.heading,r.speed,r.y,r.pitch,r.wet].every(Number.isFinite))throw Error('行车读数异常');
          if(r.surface==='earth'&&r.grounded)offroad+=r.distance-dist;
          dist=r.distance;grade=Math.max(grade,r.pitch);peak=Math.max(peak,r.y-initial.y);wet=Math.max(wet,r.wet);
          if(!straight&&r.heading>=target-lead){
            straight=true;key('KeyA',false);key('KeyW',true);key('ShiftLeft',true);
          }
          if(!stop&&(dist-initial.distance>=14||r.blocked)){
            stop=true;release();key('KeyX',true);
          }
          if(stop&&Math.abs(r.speed)<.03&&r.grounded){report('越野停车');return}
        }
        if(token===run)report('越野超时');
      }finally{if(token===run)release()}
      return;
    }
    if(mode==='once'){key('KeyJ',true);key('KeyJ',false);score.textContent='单发';return}
    const codes={rifle:['Digit3'],sniper:['Digit4'],blade:['Digit5'],bow:['Digit2'],knife:['Digit1'],slash:['KeyQ'],seven:['KeyE'],celestial:['KeyX'],kit:['KeyG'],supply:['KeyT'],firegun:['KeyJ'],spell:['KeyL'],shoot:['KeyJ'],ordnance:['KeyK'],collect:['KeyF'],area:['KeyH'],mounted:['KeyC'],lock:['KeyT'],mountLock:['KeyP'],fastRise:['KeyZ'],fastSink:['KeyB'],boost:['ShiftLeft','Space'],go:['KeyW'],dash:['ShiftLeft','KeyW'],left:['KeyA'],down:['KeyQ'],fire:['KeyY'],strike:['KeyJ','KeyL'],roll:['KeyK'],up:['Space'],getoff:['KeyE'],mute:['KeyU'],ride:['KeyI'],arc:['KeyW','KeyD'],brake:['KeyX'],reverse:['KeyS'],hold:['KeyX'],look:['KeyF'],returning:['KeyV'],fastdrop:['ShiftLeft','KeyQ'],sink:['KeyQ'],strafe:['KeyD']};
    if(codes[mode]){
      const keys=codes[mode],duration={firegun:90,shoot:3500,fastRise:3800,fastSink:1700,go:1400,dash:3200,left:850,strike:25000,up:3800,arc:1450,brake:3100,reverse:2300,sink:1700,fastdrop:3200,strafe:1700}[mode]||210;
      for(const code of keys)key(code,true);
      score.textContent='按住 '+keys.join(' + ');
      try{while(token===run&&performance.now()-start<duration){
        await frame();
        if(mode==='strike'&&snapshot()?.realm?.phase!=='fight')break;
      }}finally{if(token===run){release();score.textContent='已释放 '+keys.join(' + ')}}
      return;
    }
    if(mode==='gain'){
      const canvas=w.document.querySelector('canvas'),gain=w.document.getElementById('arena-sensitivity');
      if(!gain||!snapshot()?.duel?.active)throw Error('需要开启真人 CS');
      const trials=[];
      try{
        for(const v of [gain.value,100,20,120]){
          if(w.document.getElementById('arena-result').open)w.document.getElementById('arena-resume').click();
          if(!w.document.pointerLockElement){key('KeyP',true);key('KeyP',false)}
          await frame();
          if(!w.document.pointerLockElement)throw Error('隔离页未模拟锁定');
          gain.value=String(v);
          gain.dispatchEvent(new w.Event('input',{bubbles:true}));
          const s=snapshot();
          for(const n of [1,-1]){
            canvas.dispatchEvent(new w.MouseEvent('mousemove',{bubbles:true,movementX:n*100,movementY:n*20}));
            const p=snapshot();
            if(n===1)trials.push([v,+(p.viewYaw-s.viewYaw).toFixed(6),+(p.pitch-s.pitch).toFixed(6)]);
            else if(Math.abs(p.viewYaw-s.viewYaw)+Math.abs(p.pitch-s.pitch)>.0001)throw Error('往返偏移');
          }
          key('Escape',true);key('Escape',false);await frame();
          if(w.document.pointerLockElement)throw Error('暂停未释放');
        }
        score.textContent=JSON.stringify(trials);
      }finally{w.document.getElementById('arena-default').click()}
      return;
    }
    if(mode==='load'){
      const rec=w.arenaRecorder;
      if(!rec)throw Error('此机位未开启几何统计');
      score.textContent='采集 160 帧';
      rec.reset();
      let t=await frame();
      const before={...snapshot().shadows};
      for(let n=1;n<=160;n++){
        rec.begin(n,'');
        const next=await frame();
        rec.end(next-t);t=next;
        if(token!==run)return;
      }
      const profile=rec.result();
      const top=Object.fromEntries(Object.entries(profile.objects).map(([key,bag])=>[key,Object.entries(bag).sort((a,b)=>b[1]-a[1]).slice(0,24)]));
      details.textContent=JSON.stringify({summary:profile.summary,before,after:snapshot().shadows,top});
      score.textContent='几何统计完成';return;
    }
    if(mode==='fps'||mode==='pivot'){
      if(mode==='pivot')key('KeyA',true);
      try{
      const readings=[];
      for(let round=0;round<3;round++){
        score.textContent='采集帧间隔 '+(round+1)+' / 3';
        const t=[];
        let last=w.worldFrames,idle=0;
        while(t.length<211){
          const a=await frame();if(token!==run)return;
          if(w.worldFrames===last){
            if(++idle>90)throw Error('未检测到连续画面');
            continue;
          }
          if(w.worldFrames-last!==1)throw Error('最终绘制计数异常');
          last=w.worldFrames;idle=0;t.push(a);
        }
        const spans=t.slice(31).map((v,i)=>v-t[i+30]).sort((a,b)=>a-b);
        readings.push([+(180000/(t[210]-t[30])).toFixed(2),+spans[170].toFixed(2),+spans[179].toFixed(2)]);
      }
      score.textContent='三轮绘制完成 · FPS / P95 / 最慢帧 '+JSON.stringify(readings);
      }finally{if(token===run)release()}
      return;
    }
    let first=null,pressed=null,done=false,attempts=0,last=-1,peak=0,auto=0,wasAuto=false,frames=0;
    let outcomes=[],outcomeNo=-1;
    const match=mode==='match';
    while(token===run&&performance.now()-start<(match?235000:20000)){
      await frame();
      if(token!==run)return;
      const b=snapshot()?.basketball;
      if(!b?.active||!b.mode||b.screen==='pause'){score.textContent='未在比赛中';break}
      if(b.screen==='result'){
        score.textContent='比赛结束 '+JSON.stringify({score:b.score,attempts:b.attempts,goals:b.goals,clips:b.clips,auto,outcomes});
        break;
      }
      if(b.possessions!==last){
        if(last!==-1&&!match){score.textContent='完成 '+JSON.stringify({outcomes,peak,auto,attempts});break}
        last=b.possessions;first=pressed=null;done=false;
      }
      if(b.replay?.auto&&!wasAuto)auto++;
      wasAuto=!!b.replay?.auto;
      if(b.last&&outcomeNo!==last){outcomes.push(b.last);outcomeNo=last}
      peak=Math.max(peak,b.net||0);
      if(b.screen!=='live'||b.phase!=='live'){
        release();continue;
      }
      if(first==null)first=b.tick;
      if(mode==='dunk'){
        if(!pressed){
          if(b.dunkReady){
            key('KeyW',false);w.fired=pressed=b.tick;key('KeyF',true);
          }else key('KeyW',true);
        }else key('KeyF',false);
        score.textContent='扣篮 '+(b.action||b.phase)+' '+(b.tick-(pressed??b.tick));
        continue;
      }
      if(b.attacker==='ai'){
        key('Space',true);
        continue;
      }
      const age=b.tick-first,move=mode==='drive'||match;
      if(move){
        key('KeyD',age<62);
        key('KeyW',age>=44&&age<147);
        if(age<147)continue;
      }
      const shot=mode==='jump'||match?'KeyJ':'Space';
      if(pressed==null){pressed=b.tick;key(shot,true);attempts++}
      if(mode==='cancel'&&b.tick-pressed>=26){key('Escape',true);release();score.textContent='锁力前已暂停';break}
      if(!done&&b.tick-pressed>=(mode==='short'?12:60)){key(shot,false);done=true}
      if(!(frames++%15))score.textContent='输入中 '+JSON.stringify({last,age,auto,H:b.H,outcomes});
    }
    if(token===run)release();
  }
  for(const btn of document.querySelectorAll('[data-qa]')){
    btn.onpointerdown=e=>e.preventDefault();
    btn.onclick=()=>exercise(btn.dataset.qa).catch(e=>$('#trace').textContent=e.message);
  }
  setInterval(()=>{
    if(w.resting&&report.textContent.startsWith('已停绘'))return;
    const s=snapshot(),b=s?.basketball;
    if(w.sceneErrors?.length)details.textContent=w.sceneErrors.slice(-2).join(' ').slice(-2330);
    if(!s){report.textContent=w.document.querySelector('#loading')?.textContent||'加载中';return}
    const sky=s.sky||{};
    report.textContent=[w.showCue?'定帧 '+w.showCue:s.site||s.mode, '时刻 '+sky.hour?.toFixed(2),'日/月高度 '+sky.sun?.toFixed(1)+' / '+sky.moon?.toFixed(1),
      '夜色 '+sky.night?.toFixed(2),'云 '+sky.cloud?.toFixed(2),'主灯 '+sky.moonPower?.toFixed(3),
      '时钟 '+s.time.toFixed(1),'绘制 '+w.worldFrames,'故障 '+w.sceneErrors?.length,s.water?.active?'青潭 '+s.water.mode+' '+s.water.depth.toFixed(1)+' m '+s.water.catching.phase:s.duel?.lobby?'选图窗口':s.duel?.active?'对战 '+s.duel.map+' '+s.duel.remaining+'/'+s.duel.total+' 模拟锁 '+Number(s.gear.mouseLook)+' '+s.duel.mode:'',b?.active?JSON.stringify(b).slice(0,380):
      (s.snow?.active?'雪山 '+s.snow.phase+' '+s.snow.s.toFixed(1)+' m '+s.snow.race.time.toFixed(2)+' s '+s.snow.board+' '+s.snow.stats.fps.toFixed(1)+' FPS ':'')+
      (s.realm?.active?'空岛 '+s.realm.phase+' '+s.realm.altitude.toFixed(1)+' m '+s.realm.seconds.toFixed(2)+' s ':'')+
      (s.ride?.active?'载具 '+JSON.stringify(s.ride).slice(0,200)+' 音源 '+JSON.stringify(s.ride.sound)+' 音频 '+(s.sound?.context||'未激活'):'')+
      (sky.meteor?'流星 '+sky.meteor.toFixed(1):'')+(sky.fireworks!=null?'烟花 '+sky.fireworks.toFixed(1)+' '+sky.display+' '+sky.drones:'')+
      (s.strike?.active?' 雷击 '+s.strike.age.toFixed(1):s.strike?.warned?' 预警 '+s.strike.wait.toFixed(1):'')].join(' · ');
    if(w.resting)report.textContent='已停绘 · '+report.textContent;
    fit();
  },350);
  $('#wake')?.addEventListener('click',()=>w.wakeFrames?.(42));
  $('select').onchange=e=>{
    if(w.wakeFrames){report.textContent='切换机位';w.wakeFrames()}
    w.location.hash=e.target.value;
  };
  $('input').onchange=e=>{
    const t=w.document.querySelector('#timeOfDay');
    if(t){t.value=e.target.value;t.dispatchEvent(new w.Event('input',{bubbles:true}))}
  };
  for(const n of document.querySelectorAll('[data-sky]'))n.onclick=()=>{
    w.document.querySelectorAll('.presets button')[n.dataset.sky]?.click();
  };
  $('#restore').onclick=()=>w.document.querySelector('#normalDay')?.click();
  for(const b of [$('#log'),$('#hide')])b.onpointerdown=e=>e.preventDefault();
  $('#log').onclick=()=>{
    const s=snapshot();
    if(!s)return;
    const {mode,site,active,match,comparison,stance,locked,roof,character,eye,facing,fov,viewYaw,sky,basketball}=s;
    details.textContent=JSON.stringify({section:w.waterSection,mode,site,active,match,comparison,stance,locked,roof,character,eye,
      facing,fov,viewYaw,sky,basketball,snow:s.snow,shadows:s.shadows,calls:s.calls,sound:s.sound,strike:s.strike,realm:s.realm,ride:s.ride,duel:s.duel,inventory:s.gear,water:s.water,skills:s.skills,skill:s.duel?.sky,ground:s.ground,flying:s.flying,route:w.location.hash,errors:w.sceneErrors?.length},
      (k,v)=>typeof v==='number'?+v.toFixed(4):v);
  };
  $('#hide').onclick=()=>{details.textContent='';fit()};
}
function panel(id,params){
  if(params.get('world')==='snow-plan'){
    return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>霁雪岭 · 规划图</title>'+
      '<style>body{margin:0;background:#f1f7fb}svg{display:block;width:100vw;height:100vh}</style>'+
      require('node:fs').readFileSync('docs/snow-route.svg','utf8')+'</html>';
  }
  if(params.get('world')==='specimen'){
    const js=require('esbuild').buildSync({entryPoints:['tools/peach-study.js'],bundle:true,write:false,
      format:'iife',platform:'browser',target:'es2020',minify:true}).outputFiles[0].text;
    return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body><script>'+js+'</script>';
  }
  if(params.get('world')==='cases'){
    const js=require('esbuild').buildSync({entryPoints:['tools/basketball-scenarios.js'],bundle:true,write:false,
      format:'iife',globalName:'basketballQA',platform:'browser',target:'es2020',minify:true}).outputFiles[0].text;
    return '<!doctype html><meta charset="utf-8"><title>球场场景核对</title>'+
      '<style>body{padding:24px;background:#0c2019;color:#eee;font:18px system-ui}button{padding:12px;font-size:18px} pre{font-size:14px;white-space:pre-wrap}</style>'+
      '<button>运行球场场景</button> <output>待运行</output><pre></pre><script>'+js+'</script>'+
      '<script>const b=document.querySelector("button"),o=document.querySelector("output"),s=document.querySelector("pre");'+
      'b.onclick=async()=>{b.disabled=true;s.textContent="";try{const r=await basketballQA.runScenarios(t=>o.textContent=t);'+
      'o.textContent="通过 "+r.pass+" / "+r.total+" · "+r.ticks+" 模拟步 · "+r.ms+" ms";s.textContent=JSON.stringify(r.failures)+"\\n"+r.cases.map(v=>JSON.stringify(v)).join("\\n")}'+
      'catch(e){o.textContent="运行失败";s.textContent=e.stack}finally{b.disabled=false}}</script>';
  }
  const routes=['stars','moon','galaxy','fireworks','drones','random-fireworks','thunder','streetlamp','clouds','orbit','roof','fly','court-ground','basketball','guide','person','hunt','arena-12','sculta','drop','canola','peach','sakura','bamboo','peach-air','canola-air','sakura-air','bamboo-air','sky','rides','motorcycle','horse','dragon','car','tank'];
  routes.push('snow','snow-fast','snow-pines','snow-needles','snow-rocks','snow-forest','fanzai','peach-flower','jet','dragon-hunt','dragon-arena');
  routes.push('snow-fall','snow-storm','snow-pines-fall','snow-forest-fall','snow-fast-fall');
  routes.push('snow-crystal','snow-crystal-fall');
  routes.push('pine','tea','ivy','hill-courts','terrain','snow-needles-fall','snow-rocks-fall','lily','sakura-flower');
  routes.push('snow-peaks','snow-peaks-fall','snow-peaks-storm');
  routes.push('pond','falls','headwater','inlet','lake','fishing','swim','dive','submarine','dragon-dive','arena','arena-16','cs','arena-100','dragon-arena-100');
  const view=routes.includes(params.get('world'))?params.get('world'):'stars';
  const [width,height]=params.get('size')==='phone'?[390,844]:params.get('size')==='wide'?[844,390]:
    params.has('eco')&&!params.has('large')?[960,540]:[1366,768];
  const options=new URLSearchParams({inspect:'1',world:'1',cloudSeed:'237',old:params.get('old')==='1'?'1':'0'});
  if(params.has('qa'))options.set('qa',params.get('qa'));
  if(params.has('eco'))options.set('eco','1');
  if(params.has('rideProof'))options.set('rideProof','1');
  if(params.has('inventory')){options.set('inventory','1');options.set('profile','1')}
  if(params.has('hour'))options.set('hour',Number(params.get('hour')));
  if(params.has('cues'))options.set('cues',params.get('cues'));
  const alpine=params.has('qa')&&params.get('old')!=='1';
  if(alpine)delete require.cache[require.resolve('./snow-acceptance.cjs')];
  return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>观山村扩展隔离页</title>'+
   '<style>body{margin:0;background:#101d1a;color:#f1f1e8;font:12px system-ui;overflow:hidden}header{padding:6px}output{display:block;white-space:nowrap;overflow:hidden}pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}iframe{display:block;border:0;transform-origin:top left}a{color:#aff9e4}input{width:64px}</style>'+
   '<header>'+id+' · '+width+'×'+height+(params.has('eco')?' · <button id="wake">播放 42 帧</button>':'')+'　<select aria-label="机位">'+routes.map(r=>'<option '+(r===view?'selected':'')+'>'+r+'</option>').join('')+'</select>'+
   '　<label>时刻 <input type="number" step=".25" min="0" max="23.75"></label> '+
   ['晴天','多云','小雨','雷雨'].map((name,i)=>'<button data-sky="'+i+'">'+name+'</button>').join('')+
   '<button id="restore">复原晴天</button> <button id="log">状态</button> <button id="hide">收起</button> <button data-qa="cue">下一幕</button> <button data-qa="gpu">GPU 信息</button> '+
   (params.has('qa')?'<button data-qa="trial">逐位切磋</button>':'')+
   (alpine?'<span id="snowcheck">'+Object.entries({life:'进出十次',restore:'原路返回',full:'滑降实测',keys:'雪场交互',jet:'机翼挂弹',combat:'交火验收',turns:'百人转向',side:'悬停横移',magic:'施法验收',water:'潜水巡航',fish:'垂钓验收',shore:'码头往返',breach:'神龙出水',species:'全鱼谱近看',bank:'游泳靠岸',rematch:'骑龙换图',read:'导出记录',stop:'结束测量'}).map(([k,v])=>'<button data-check="'+k+'">'+v+'</button>').join('')+'</span>':'')+
   (params.has('rideProof')?'<button data-qa="rideProof">检查阴影残留</button>':'')+
   '<a href="/?world='+view+'&size=phone">竖屏</a>　<a href="/?world='+view+'&size=wide">横屏</a>　<a href="/?world='+view+'">桌面</a>　<a href="/?profile=1">交火</a>　<a href="/?proof=1">画面对比</a> <button data-qa="hill">越野上坡</button> <button data-qa="load">采样几何</button>'+
   Object.entries({rifle:'装备步枪',sniper:'装备狙击枪',blade:'装备仙剑',knife:'装备山刀',bow:'装备弓箭',slash:'施放横斩',seven:'施放七剑',celestial:'施放天剑',kit:'按 G',supply:'弹药补给',firegun:'按 J',spell:'按 L',liftTest:'快升对照',liftNormal:'普通对照',once:'单发',shoot:'长按 J',ordnance:'按 K',area:'按 H',mounted:'按 C',lock:'按 T',mountLock:'按 P',fastRise:'快速爬升',fastSink:'快速下潜',hold:'按 X',look:'按 F',returning:'按 V',strafe:'向右',sink:'手控下降',fastdrop:'加速下降',pivot:'采样盘旋',manual:'手动接管',depart:'岛边返航'}).map(([k,t])=>'<button data-qa="'+k+'">'+t+'</button>').join('')+
   '<output></output><div>'+Object.entries({free:'定点站投',jump:'定点跳投',short:'短按',drive:'跑动投篮',dunk:'跑动灌篮',match:'连赛',cancel:'暂停蓄力',pause:'按 Esc',stop:'停止输入',gain:'灵敏度核对',fps:'采样帧率',boost:'加速升空',up:'垂直上升',go:'向前',dash:'加速前进',left:'向左',down:'下降',strike:'攻击施法',roll:'闪避测试',fire:'发法术',getoff:'下车',mute:'按 U',ride:'按 I',arc:'右弯行进',brake:'停止制动',reverse:'倒退'}).map(([k,t])=>'<button data-qa="'+k+'">'+t+'</button>').join('')+' <span id="trace"></span></div><pre></pre></header>'+
   '<iframe title="观山村" width="'+width+'" height="'+height+'" sandbox="allow-scripts allow-same-origin" src="/scene?'+options+'#'+view+'"></iframe>'+
   '<script>('+controls+')();'+(alpine?'('+require('./snow-acceptance.cjs').acceptance+')();':'')+'</script>';
}
module.exports={panel,observe};
