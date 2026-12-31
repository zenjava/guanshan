// Local visible control panel. All scenarios enter via the application's
// own buttons or keyboard handlers. No clock rewrites, no saved-game writes
// outside the sandbox and no background request to the deployed viewer.
exports.acceptance=function(){
 const $=s=>document.querySelector(s),iframe=$('iframe'),w=iframe.contentWindow;
 const qa=$('#snowcheck'),out=$('#trace'),detail=$('pre');
 const status=()=>w.villageStatus(),snapshot=()=>status().snow;
 const frame=()=>new Promise(r=>w.requestAnimationFrame(r));
 const tap=(code,down)=>{
    for(const dir of down===undefined?[true,false]:[down]){
      const e=new w.KeyboardEvent(dir?'keydown':'keyup',{code,key:code==='Space'?' ':code,
        bubbles:true,cancelable:true});
      (w.document.getElementById('snow')||w.document.body).dispatchEvent(e);
    }
 };
 const click=q=>{
    const scene=w.document.querySelector(q)?.closest('[data-scene]');
    if(scene&&!w.document.querySelector('#scene-menu').open)w.document.querySelector('#scene-open').click();
    const el=[...w.document.querySelectorAll(q)].find(n=>!n.disabled&&n.getClientRects().length&&!n.closest('[inert]'));
    if(!el)throw Error('按钮不可用 '+q);
    el.click();
 };
 const act=key=>click('#snow [data-sn="'+key+'"]');
 const check=(ok,label)=>{if(!ok)throw Error(label)};
 const errors=()=>check(!w.sceneErrors.length,w.sceneErrors[0]);
 async function until(pass,seconds=10){
    const t=performance.now();
    for(;;){
      await frame();
      errors();
      if(pass())return;
      if(performance.now()-t>seconds*1000)throw Error('等待超时 '+String(pass));
    }
 }
 const frames=async n=>{while(n-->0)await frame()};
 const capture=(a)=>JSON.parse(JSON.stringify(a,(k,v)=>typeof v==='number'?+v.toFixed(5):v));
 let record,running=false,cancel=false;
 function report(message){out.textContent=message}
 const snow=()=>snapshot().active;
 async function returnToVillage(){
   const describe=()=>{
     const {mode,active,site,comparison,stance,match,character,eye,facing,gear}=status();
     return capture({hash:w.location.hash,mode,active,site,comparison,stance,match,
       character,eye,facing,gear:gear?.kind,panels:w.document.querySelectorAll('#snow,#ridge-loading').length});
   };
   await frames(18);
   check(!snow(),'请从村庄进入');
   record={before:describe()};
   if(!w.document.querySelector('#scene-menu')&&(record.before.active||record.before.site||w.location.hash==='#guide')){
     if(w.document.querySelector('#tour-guide').hidden)click('#tour-open');
     click('#tour-tabs button:last-child');click('#tour-options [data-id=snow]');
   }else click('#snow-open');
   await until(()=>snow()&&snapshot().frames>5,22);
   act('map');act('warp-1');await frames(3);
   act('board');await until(()=>snapshot().lift.active);
   act('exit');await frames(12);
   record.after=describe();
   const {before,after}=record;
   check(!after.panels&&!snapshot().active,'退出未清理雪场');
   for(const k of ['mode','hash','active','site','stance','comparison','match','gear'])
     check(after[k]===before[k],'恢复失败 '+k);
   errors();
 }
 async function lifecycle(){
   record=[];
   if(snow())act('exit');
   await frames(20);
   const base=status();
   const home=w.location.hash;
   const initial=w.snowListeners?.();
   for(let n=0;n<10&&!cancel;n++){
     report('进出雪场 '+(n+1)+' / 10');
     const t=performance.now();
     if(w.document.querySelector('#scene-menu')||n%2&&!base.active)click('#snow-open');
     else{
       click('#tour-open');click('#tour-tabs button:last-child');click('#tour-options [data-id=snow]');
     }
     await until(()=>snow()&&snapshot().frames>5,22);
     const load=performance.now()-t;
     const before=snapshot().memory;
     const opened=w.snowListeners?.();
     act('map');act('warp-2');await frames(3);
     act('board');await frames(3);
     check(snapshot().lift.active,'未上车');
     act('exit');await frames(10);
     const a=status();
     const summary=capture({n,load,before,after:a.snow.memory,location:w.location.hash,
       initial,opened,closed:w.snowListeners?.(),
       restored:home===w.location.hash&&a.active===base.active&&a.mode===base.mode&&a.site===base.site,
       ui:w.document.querySelectorAll('#snow').length,errors:w.sceneErrors.slice()});
     record.push(summary);
     check(!snow()&&summary.restored&&!summary.ui&&!a.snow.error,'未正确恢复进场前状态');
     check(initial===summary.closed,'雪场退出后监听未释放');
     errors();
   }
 }
 async function journey(){
   const start=performance.now();
   if(!snow())click('#snow-open');
   await until(()=>snow());
   check(snapshot().phase==='ready'&&snapshot().station===0,'请通过雪道图返回峰顶');
   const startState=snapshot();
   const sprint=startState.sprint;
   record={board:startState.board,plan:{...startState.plan},weather:startState.weather,steps:[],interruptions:[],faults:[]};
   const stamp=()=>performance.now();
   const samples=[];let previous=0,n=0,lastS=-1000,last=0,peakPressure=0,minRoom=Infinity;
   const percentile=(a,k)=>a[Math.min(a.length-1,Math.floor(a.length*k))];
   let jump=0;
   act('start');
   let settled=false;
   while(!cancel){
     const now=await frame();
     errors();
     if(previous&&w.worldFrames>last&&n>18)samples.push(now-previous);
     previous=now;last=w.worldFrames;n++;
     if(n%12!==0)continue;
     const a=snapshot();
     check(a.active,'意外离开雪场');
     if(a.panel==='pause'){
       // Keep the run intact when visibility has paused the real game. The
       // observer never clicks Continue. Do not count a suspended interval
       // as a drawn frame, and retain the interruption in the report.
       const stopped=stamp(),paused=capture({s:a.s,time:a.race.time});
       record.interruptions.push(paused);
       report('滑降暂停 · '+Math.round(a.s)+' m · 等待继续');
       while(!cancel&&snapshot().panel==='pause'){
          await frame();
          const frozen=snapshot();
          if(frozen.panel==='pause')check(frozen.s===a.s&&frozen.race.time===a.race.time,'暂停状态移动');
       }
       paused.observedSeconds=(stamp()-stopped)/1000;
       previous=0;
       continue;
     }
     check(a.panel==='','中途打开面板');
     check(Number.isFinite(a.x+a.y+a.z+a.s+a.speed+a.edge+a.lean+a.pressureL+a.pressureR),'非有限数');
     if(!a.grounded)jump=Math.max(jump,a.airTime);
     if(a.phase==='slide'&&a.parked)record.faults.push('意外停下');
     peakPressure=Math.max(peakPressure,a.pressureL,a.pressureR);
     minRoom=Math.min(minRoom,a.room??999);
     if(a.s-lastS>(sprint?17:95)){
       lastS=a.s;
       record.steps.push(capture({s:a.s,x:a.x,y:a.y,z:a.z,speed:a.speed,lane:a.lane,d:a.d,
         slope:a.slope*180/Math.PI,kmh:a.speed*3.6,
         elapsed:a.race.time,surface:a.surface.length,spray:a.climate.spray,climate:a.weather,
         draws:a.draws,tris:a.triangles,memory:a.memory,perf:a.stats}));
       report((sprint?'陡槽挑战 '+Math.round(a.speed*3.6)+' km/h · '+Math.min(490,Math.round((a.s-1530)*49/60))+' / 490 m':'全程滑降 '+a.board+' '+Math.round(a.s)+' / 4650 m')+' · '+a.race.time.toFixed(2)+' s');
     }
     if(a.phase==='finish'){settled=true;break}
     if(stamp()-start>465000)throw Error('超出完整滑降时长');
   }
   const finish=snapshot();
   const total=samples.reduce((a,b)=>a+b,0);
   samples.sort((a,b)=>a-b);
   Object.assign(record,capture({settled,wallSeconds:(stamp()-start)/1000,surface:finish.surface,
      stats:finish.stats,cost:finish.cost,race:finish.race,frameCount:samples.length,peakPressure,minRoom,jump,
      fps:1000*samples.length/total,p50:percentile(samples,.5),p95:percentile(samples,.95),
      p99:percentile(samples,.99),max:samples.at(-1),errors:w.sceneErrors.slice()}));
   const correct=sprint?record.race.splits.length===1&&record.race.splits[0].segment===2&&record.race.practice&&
      record.race.chute.peak>=120&&record.race.chute.longest>1.5&&record.race.chute.distance>50:
      record.race.splits.length===6&&!record.race.practice;
   check(settled&&correct&&record.race.falls===0&&
      !record.faults.length,'未完成干净计时');
 }
 async function skiControls(){
   record={};
   if(!snow())click('#snow-open');
   await until(()=>snow()&&snapshot().frames>1,22);
   if(snapshot().phase!=='ready'){act('map');act('warp-0')}
   act('ski');act('start');await until(()=>snapshot().speed>7);
   tap('KeyD',true);await until(()=>snapshot().d>.9);record.right=capture(snapshot());tap('KeyD',false);
   tap('KeyA',true);await until(()=>snapshot().d<-.4);tap('KeyA',false);
   tap('Space',true);await until(()=>snapshot().charge>.95);tap('Space',false);
   await until(()=>snapshot().airTime>.23);record.jump=capture(snapshot());await until(()=>snapshot().grounded);
   record.landing=capture(snapshot());
   tap('KeyX',true);await until(()=>snapshot().parked);tap('KeyX',false);record.stop=capture(snapshot());
   await frames(9);check(snapshot().speed<.1,'刹车后溜坡');
   tap('KeyW',true);await until(()=>snapshot().speed>3);tap('KeyW',false);
   tap('Escape');const s=snapshot();await frames(12);
   check(snapshot().panel==='pause'&&snapshot().race.time===s.race.time&&snapshot().s===s.s,'暂停未冻结');
   tap('Escape');tap('KeyR');await frames(4);record.reset=capture(snapshot());
   check(snapshot().race.practice&&snapshot().s<4,'检查点复位异常');
   act('map');act('warp-2');await frames(3);record.warp=capture(snapshot());
   check(snapshot().s===4650&&snapshot().speed===0,'山谷站瞬移');
   for(const name of ['chair','cabin']){
     act('board');await until(()=>snapshot().lift.progress>.028,25);record[name]=capture(snapshot());
     tap('Escape');const left=snapshot().lift.remaining;await frames(8);
     check(snapshot().lift.remaining===left,'索道暂停');
     tap('Escape');act('skip');await until(()=>snapshot().phase==='ready');
   }
   record.top=capture(snapshot());
   check(record.top.station===0&&record.top.s===0&&record.top.surface.length===record.warp.surface.length,'跨山残痕');
 }
 async function jet(){
   record={};
   const read=()=>status().ride;
   check(read()?.id==='jet'&&read().weapon.kind==='air','请从战机进入');
   tap('Space',true);await until(()=>read().altitude>60);tap('Space',false);
   tap('KeyW',true);await until(()=>read().speed>28);tap('KeyW',false);
   const first=read().weapon.shots;
   for(let n=0;n<4;n++){
     const kind=n%2?'ground':'air';
     await until(()=>!read().weapon.cooldown);
     const turn=n===1?'KeyD':n===2?'KeyA':null;
     if(turn){
       tap(turn,true);
       await until(()=>Math.abs(read().roll)>.095);
     }
     const operate=(action,key)=>n<2?tap(key):click('#rides [data-goto='+action+']');
     operate('target','KeyT');await frames(10);
     operate('fire','KeyJ');
     const r=read(),p=r.weapon,launch=p.launch;
     if(turn)tap(turn,false);
     check(p.shots===first+n+1&&launch?.kind===kind&&launch.flight,'飞行中发射失败');
     // Independently rotate the store's local offset in the aircraft's
     // YXZ model frame. A radius-only check misses reversed wings.
     const {cos,sin}=Math,{pitch,roll,heading}=r,[x,y,z]=launch.offset;
     const bx=x*cos(roll)-y*sin(roll),by=x*sin(roll)+y*cos(roll);
     const up=by*cos(pitch)+z*sin(pitch),forward=z*cos(pitch)-by*sin(pitch);
     const expected=[r.x+bx*cos(heading)+forward*sin(heading),r.y+up,
       r.z-bx*sin(heading)+forward*cos(heading)];
     const offsetError=Math.hypot(...p.origin.map((v,i)=>v-expected[i]));
     check(offsetError<1e-5&&p.trace.start.every((v,i)=>v===p.origin[i]),'离架位置与挂点不符');
     check(x*(n%2?-1:1)>0&&launch.wing===(n%2?'右翼挂点':'左翼挂点'),'未交替使用两侧机翼');
     check(launch.target.includes(n%2?'地面靶':'靶机'),'目标类型错误');
     const report=record[n]=capture({launch,origin:p.origin,expected,offsetError,input:n<2?'keys':'buttons',
       pitch,roll,heading,speed:r.speed,altitude:r.altitude,first:p.trace});
     await until(()=>read().weapon.trace?.progress>.18);report.trail=capture(read().weapon.trace);
     check(read().weapon.lock===launch.target,'飞行中意外转移准星');
     operate('round','KeyK');await frames(2);
     check(read().weapon.kind!==kind&&read().weapon.trace.kind===kind,'在途改弹');
     await until(()=>read().weapon.hits===n+1,5);
     report.hit=capture(read().weapon);
   }
 }
 async function combat(turns=false){
   const duel=()=>status().duel;
   const original=duel();
   check(original.active,'请先启动对战');
   record={initial:capture(original),start:status().gear};
   const positions=new Set(original.targets.map(a=>a.position.join(',')));
   check(positions.size===original.total&&original.participants===original.total+1,'实际人数或位置不符');
   if(original.mode==='pause')click('#arena-resume');
   if(status().gear.waitingForMouse)click('#arena-look');
   await frames(4);
   const start=duel(),t=performance.now(),n=w.worldFrames;
   let age=0,prev=t;
   const times=[];let labels=0,maxPins=0;
   if(!turns){
     tap('KeyO');await frames(2);
     check(status().skills.open&&duel().mode==='pause','选择技能未暂停');
     if(status().skills.learned.includes('taiyi')){
       click('#spell-picker [data-id=taiyi]');click('#spell-picker .sp-focus button');
     }else tap('Escape');
     check(!duel().mode,'未恢复对战');
     record.afterMenu=capture({ability:status().skills,sight:status().gear.mouseLook});
     await frames(6);tap('KeyY');await frames(2);
     const cast=()=>capture({sky:duel().sky,character:status().character,eye:status().eye,facing:status().facing,first:duel().targets[0],sign:w.document.querySelector('#arena-sign')?.textContent,locked:status().gear.mouseLook});
     record.cast=cast();
     if(!duel().sky.casts&&status().skills.learned.includes('yun')){
       tap('KeyO');await frames(3);click('#spell-picker [data-id=yun]');click('#spell-picker .sp-focus button');await frames(3);tap('KeyY');await frames(3);record.ward=cast();
     }
     if(original.mounted)tap('KeyJ');
   }
   let threshold=.48;
   while(age<8&&!cancel){
     await frame();
     const now=performance.now();
     age=(now-t)/1000;
     if(age>=threshold){
       if(turns)tap('KeyR');
       labels=Math.max(labels,w.document.querySelectorAll('.rival-tag:not([hidden]):not([data-far])').length);
       maxPins=Math.max(maxPins,w.document.querySelectorAll('.rival-tag:not([hidden])').length);
       if(!turns&&original.mounted)tap('KeyJ');
       if(!turns&&threshold>4&&threshold<4.41)tap('KeyV');
       threshold+=.48;
     }
     if(age>2)times.push(now-prev);
     prev=now;
   }
   const end=duel(),dt=(performance.now()-t)/1000;
   times.sort((a,b)=>a-b);
   const moved=end.targets.filter((a,i)=>a.position.some((q,j)=>Math.abs(q-start.targets[i].position[j])>.05));
   const hit=end.targets.filter(a=>a.hp<100).length;
   const percentile=p=>times[Math.min(times.length-1,Math.floor(times.length*p))];
   Object.assign(record,{labels,maxPins,end:capture(end),fps:(w.worldFrames-n)/dt,
     median:percentile(.5),p95:percentile(.95),max:percentile(1),moved:moved.length,hit,secs:dt});
   if(!end.active)throw Error('对战已中止');
   if(original.total>16)check(labels<=(w.innerWidth<740?4:7),'姓名过多');
   if(!turns&&status().skills.learned.includes('yun'))check(end.sky.casts>0,'未施放技能');
   tap('Escape');await frames(3);
   const pause=duel();
   check(pause.mode==='pause','未暂停');
   click('#arena-select-skill');await frames(2);tap('Escape');await frames(2);
   check(duel().mode==='pause'&&pause.age===duel().age,'技能窗覆盖暂停状态');
   if(!turns)check(end.fire>0&&moved.length>0,'未交火或对手没有移动');
   if(original.mounted&&!turns)check(end.dragon.shots>start.dragon.shots,'元气炮没有发射');
   record.paused=capture({age:duel().age,locked:status().gear.mouseLook});
   errors();
 }
 const lake=()=>status().water;
 const waterState=()=>{
   const {mode,depth,bottom,x,z,y,zone,fish,book,under,edge,automatic,area,maximum,speed,clock}=lake();
   return capture({mode,depth,bottom,x,z,y,zone,fish,book,under,edge,automatic,area,maximum,speed,clock,hash:w.location.hash,eye:status().eye});
 };
 async function water(){
   record={initial:waterState(),zones:[]};
   const start=lake();
   check(start.active&&!['lake','fishing'].includes(start.mode),'请先进入水中');
   check(Math.abs(start.area-200000/3)<.01&&start.maximum===5000,'水面或水深参数不符');
   tap('KeyG');
   let last='';
   await until(()=>{
      const s=lake();
      check(s.depth<=s.bottom+.001&&s.depth>=0,'载具穿底');
      if(last!==s.zone){
        last=s.zone;
        record.zones.push(waterState());
        report('下潜经过 '+last);
      }
      return !s.automatic;
   },start.mode==='dive'||start.mode==='swim'?112:42);
   await frames(12);record.bottom=waterState();
   check(lake().depth===5000&&lake().under,'未到深底');
   tap('KeyA',true);
   await until(()=>lake().clock-record.bottom.clock>.44,3);
   tap('KeyA',false);record.move=waterState();
   check(Math.hypot(lake().x-record.bottom.x,lake().z-record.bottom.z)>.42,'触底不能平移');
   report('潭底平移完成');
   tap('KeyZ',true);
   await until(()=>lake().depth===0,96);
   tap('KeyZ',false);await frames(20);
   record.surface=waterState();
   check(!lake().under&&lake().active,'出水失败');
 }
 async function fish(){
   const fishing=()=>lake().catching;
   record={initial:waterState()};
   tap('KeyR');await frames(3);
   const all=[];
   for(let i=0;i<6;i++){
     click('#lake-book [data-list="'+i+'"]');
     [...w.document.querySelectorAll('#lake-book [data-f]')].forEach(el=>all.push(el.getAttribute('aria-label')));
   }
   record.names=all;
   check(new Set(all).size===120,'鱼谱重复或不足120种');
   click('#lake-book [data-f="119"]');click('#lake-book [data-command=target]');
   await frames(5);
   record.ready=capture(fishing());
   check(fishing().band===5&&fishing().target===all.at(-1),'选饵错误');
   tap('KeyF');await until(()=>fishing().phase==='bite',12);
   record.bite=capture(fishing());
   tap('KeyF',true);let releases=0;
   await until(()=>{
     const c=fishing();
     if(c.phase!=='reel')return true;
     if(c.tension>.69&&c.held){tap('KeyF',false);releases++}
     else if(c.tension<.28&&!c.held)tap('KeyF',true);
     return false;
   });
   tap('KeyF',false);
   record.catch=capture(fishing());record.releases=releases;record.book=lake().book;
   check(fishing().caught===all.at(-1)&&lake().book.caught===record.initial.book.caught+1,'鱼获未记录');
   report('收线完成');
   await until(()=>lake().clock-record.initial.clock>12);
   tap('KeyF');await until(()=>fishing().phase==='lost',12);
   record.lost=capture(fishing());
   check(lake().book.caught===record.book.caught,'脱钩误记');
   tap('KeyR');await frames(4);
   check(lake().catalog,'鱼谱未打开');
 }
 async function shore(){
   record={initial:waterState()};
   if(!lake().active)click('#lake-open');
   await until(()=>lake().active);
   tap('Digit3');await frames(5);
   record.swim=waterState();
   tap('KeyW',true);await until(()=>lake().clock-record.swim.clock>1.1);tap('KeyW',false);
   record.paddle=waterState();
   tap('KeyQ',true);await until(()=>lake().depth>2.3);tap('KeyQ',false);
   record.dive=waterState();
   check(lake().mode==='dive'&&w.location.hash==='#dive','潜水状态错误');
   tap('Space',true);await until(()=>lake().mode==='swim');tap('Space',false);
   tap('Digit1');await frames(4);record.back=waterState();
   check(lake().mode==='lake','未返回码头');
   tap('Escape');await frames(5);
   record.returned=capture({hash:w.location.hash,water:lake().active,mode:status().mode,eye:status().eye,ride:status().ride?.kind});
   check(!lake().active&&!w.document.querySelector('main').inert,'未回村');
 }
 async function breach(){
   const flight=()=>status().ride;
   const resumed=()=>flight().active&&flight().id==='dragon'&&flight().flying;
   record={before:waterState()};
   tap('KeyN');await until(()=>resumed()&&!lake().active,32);
   await frames(15);record.flight=capture(flight());
   check(Math.hypot(record.before.x-flight().x,record.before.z-flight().z)<.02,'出水偏移');
   tap('KeyQ',true);await until(()=>lake().mode==='dragon-dive');tap('KeyQ',false);await frames(12);
   record.returned=waterState();
   check(Math.hypot(record.before.x-lake().x,record.before.z-lake().z)<.02,'潜水偏移');
   tap('KeyN');await until(resumed);
   await frames(12);record.again=capture(flight());
   tap('KeyN');await until(()=>lake().mode==='dragon-dive');
   tap('Escape');await until(resumed);
   await frames(12);record.exit=capture(flight());
   check(!lake().active&&w.location.hash==='#dragon'&&flight().active,'骑乘未恢复');
 }
 async function side(){
   const realm=!!status().realm.active,ride=!!status().ride.active;
   record={mode:realm?'sky':ride?status().ride.id:'sword'};
   function at(){
     const s=status();
     const a=realm?s.realm:ride?s.ride:s.flying;
     const {x,y,z}=realm?a.position:a;
     return capture({x,y,z,yaw:ride?a.heading:a.yaw,dir:a.heading,speed:a.speed,side:a.sideSpeed,t:s.time,alt:a.altitude,phase:a.phase});
   }
   if(realm){await until(()=>at().alt>250);tap('KeyX');await until(()=>at().phase==='hover')}
   else{
     const init=at();
     tap('Space',true);await until(()=>at().y>init.y+30);tap('Space',false);
   }
   const hold=async t=>{const b=at().t;await until(()=>at().t>b+t,4)};
   const project=(b,a)=>Math.cos(b.yaw)*(a.x-b.x)-Math.sin(b.yaw)*(a.z-b.z);
   await hold(1.04);record.start=at();
   tap('KeyA',true);await hold(1.04);record.left=at();
   tap('KeyA',false);await hold(.88);record.stop=at();
   tap('KeyD',true);await hold(1.02);record.right=at();
   tap('KeyD',false);await hold(.85);record.release=at();
   tap('KeyA',true);tap('Space',true);await hold(.83);
   record.climb=at();tap('KeyA',false);tap('Space',false);
   record.dx=[project(record.start,record.left),project(record.stop,record.right),project(record.release,record.climb)];
   check(record.dx[0]>2&&record.dx[1]<-2&&record.dx[2]>1&&record.climb.y>record.release.y+.5,'悬停或升空平移错误');
   check(Math.abs(record.left.yaw-record.start.yaw)<.05,'横移变成转向');
   check(Math.abs(record.stop.side||0)<.2,'松手仍横移');
 }
 async function magic(){
   const skills=()=>status().skills;
   const pause=()=>status().time;
   const pick=id=>{
     click('#spell-picker [data-id="'+id+'"]');
     click('#spell-picker .sp-focus button');
   };
   record={before:capture(skills())};
   tap('KeyO');await frames(4);const t=pause();
   check(skills().open,'选择窗口没有打开');
   await frames(5);check(pause()===t,'技能窗口没有暂停');
   pick('yun');await frames(3);
   check(!skills().open&&skills().equipped==='yun','护盾未装备');
   tap('KeyY');await frames(4);
   record.after=capture(skills());
   check(skills().outdoor?.casts===1&&skills().outdoor.shield>0,'没有施放护盾');
   tap('KeyO');await frames(3);
   if(!skills().learned.includes('lei')){pick('lei');await frames(3)}
   else pick('taiyi');
   if(skills().open)tap('Escape');
   await frames(3);record.learned=capture(skills());
   check(skills().learned.includes('lei'),'新技能未学习');
   tap('KeyO');await frames(3);pick('yun');await frames(2);tap('KeyY');await frames(3);
   record.repeat=capture(skills());
   check(skills().outdoor.casts===1&&skills().cooldown>0,'切换技能绕过冷却');
 }
 async function species(){
   const names=new Set();
   record={index:[],rows:[],initial:waterState(),rendered:w.worldFrames};
   tap('KeyR');await frames(3);
   const sources=new Set();
   for(let group=0;group<6;group++){
     click('#lake-book [data-list="'+group+'"]');
     const cards=[...w.document.querySelectorAll('#lake-book [data-f]')];
     check(cards.length===20,'分组鱼数错误');
     await until(()=>cards.every(c=>c.querySelector('img')?.naturalWidth>0),6);
     const list=w.document.querySelector('#lake-book .lc-species');
     const inside=cards.every(c=>{
       const box=c.getBoundingClientRect();
       sources.add(c.querySelector('img').src);
       return [...c.children].every(n=>{
         const r=n.getBoundingClientRect();
         return r.left>=box.left-.6&&r.right<=box.right+.6&&r.top>=box.top-.6&&r.bottom<=box.bottom+.6;
       });
     });
     record.rows.push({group,inside,shown:list.clientHeight,all:list.scrollHeight,overflow:list.scrollWidth-list.clientWidth});
     check(inside&&list.clientHeight>64&&list.scrollWidth-list.clientWidth<2,'鱼谱卡片内容溢出');
   }
   record.previews=sources.size;
   check(sources.size===120,'缩略图出现重复');
   click('#lake-book [data-list="0"]');
   click('#lake-book [data-f="0"]');click('#lake-book [data-command=study]');
   for(let i=0;i<120;i++){
     const frameId=w.worldFrames;
     await until(()=>lake().observeId===i&&w.worldFrames>frameId+1,3);
     const s=lake();names.add(s.observe);
     check(!s.catalog&&s.under&&s.depth<=s.bottom&&Number.isFinite(status().eye.y),'观察状态或水深异常');
     record.index.push([s.observe,s.zone,s.depth]);
     if(i%20===0)report('观察第 '+(i+1)+' 种 · '+s.observe);
     click('#lake-ui [data-command=next]');
   }
   await frames(4);
   record.draws=w.worldFrames-record.rendered;
   record.after=waterState();
   check(lake().observeId===0&&names.size===120&&lake().book.seen===120,'鱼谱条目或已见数不符');
   tap('ArrowLeft');await frames(3);check(lake().observeId===119,'上一种错误');
   tap('Escape');await frames(4);check(lake().active&&lake().mode==='dive'&&!lake().observe,'结束观察未返回潜水');
 }
 async function bank(){
   check(lake().mode==='swim','请从游泳进入');
   record={initial:waterState()};
   tap('ShiftLeft',true);tap('KeyS',true);
   await until(()=>lake().bottom<1.6,15);
   tap('KeyS',false);tap('ShiftLeft',false);await frames(18);
   record.edge=waterState();
   click('#lake-ui [data-command=ashore]');await frames(8);
   const s=status();record.dry=capture({p:s.character,mode:s.mode,hash:w.location.hash});
   check(!s.water.active&&s.mode===5&&s.character.y> -10.64,'上岸位置不正确');
   click('#lake-open');await frames(6);record.splash=waterState();
   check(lake().mode==='swim'&&lake().bottom<6,'重新下水未在岸边');
   tap('Digit5');await frames(4);
   record.vessel=waterState();
   tap('KeyG');await until(()=>lake().depth>40,7);tap('KeyG');await frames(2);
   record.clearance=waterState();
   check(!lake().automatic&&record.vessel.bottom>record.vessel.depth+1.56,'艇底余量不足');
   tap('Escape');await frames(5);
   record.return=capture(status().character);
   check(Math.hypot(status().character.x-s.character.x,status().character.z-s.character.z)<.1,'返回位置改变');
 }
 async function rematch(){
   check(status().ride?.id==='dragon','请先在村庄骑龙');
   const view=()=>{
     const {duel:d,ride:r,gear:g}=status();
     return capture({hash:w.location.hash,lobby:d.lobby,active:d.active,map:d.map,mounted:d.mounted,
       pause:d.mode,count:d.participants,angle:d.age,weapon:g.kind,lock:!!w.document.pointerLockElement,
       riding:r?.active,ride:r?.id,x:r?.x,z:r?.z});
   };
   const pick=q=>click('#match-lobby '+q);
   const match=(map,n,mount)=>{
     pick('[data-map="'+map+'"]');pick('[data-n="'+(n-1)+'"]');
     pick('[data-choice="'+(mount?'dragon':'foot')+'"]');
     pick('.match-start');
   };
   record={start:view()};tap('KeyC');await frames(3);
   record.pick=view();
   check(record.pick.lobby&&w.document.querySelector('#match-lobby [data-choice=dragon][aria-pressed=true]'),'未从骑龙进入选图');
   tap('Escape');await frames(3);
   check(!view().lobby&&view().ride==='dragon','取消选图未恢复骑龙');
   tap('KeyC');await frames(2);
   match('wharf',100,true);await frames(8);
   record.first=view();
   check(record.first.mounted&&record.first.map==='wharf'&&record.first.count===100,'骑龙百人局未开启');
   tap('Escape');await frames(3);const frozen=view();
   check(frozen.pause==='pause'&&!frozen.lock,'暂停状态错误');
   click('#arena-options');await frames(2);pick('[data-map=alleys]');tap('Escape');await frames(3);
   record.cancel=view();
   check(!view().lobby&&view().map==='wharf'&&view().angle===frozen.angle&&view().pause==='pause','取消选图导致旧局变化');
   click('#arena-options');await frames(2);
   match('alleys',64,false);await frames(8);
   record.second=view();
   check(record.second.active&&!record.second.mounted&&record.second.map==='alleys'&&record.second.count===64,'无法换为步战');
   tap('Escape');await frames(4);click('#arena-resume');await frames(7);
   record.resume=view();
   check(!record.resume.pause&&record.resume.active,'恢复步战失败');
   tap('Escape');await frames(4);click('#arena-options');await frames(2);
   match('meadow',9,true);await frames(8);record.third=view();
   check(record.third.mounted&&record.third.map==='meadow'&&record.third.count===9,'换回骑龙未生效');
   tap('Escape');await frames(4);click('#arena-exit');await frames(10);record.exit=view();
   check(!record.exit.active&&record.exit.ride==='dragon'&&record.exit.hash==='#dragon','未返回村庄神龙');
   check(Math.hypot(record.start.x-record.exit.x,record.start.z-record.exit.z)<.2,'返回村庄位置改变');
   errors();
 }
 const cases={rematch,species,bank,side,magic,breach,water,fish,shore,life:lifecycle,full:journey,keys:skiControls,jet,restore:returnToVillage,combat,turns:()=>combat(true)};
 qa.onclick=async e=>{
   const id=e.target.dataset.check;if(!id)return;
   if(id==='read'){detail.textContent=JSON.stringify(record);return}
   if(id==='stop'){cancel=true;return}
   if(running)return;
   running=true;cancel=false;record=null;
   report('执行中 '+id);
   try{
     await cases[id]();report('验收完成 '+id);
   }catch(error){report('验收故障 '+id+' '+String(error.message));detail.textContent=JSON.stringify(record)}
   finally{running=false;for(const code of ['KeyW','KeyD','KeyA','KeyX','Space','KeyZ','KeyQ','KeyF'])tap(code,false)}
 };
 qa.onpointerdown=e=>e.preventDefault();
};
