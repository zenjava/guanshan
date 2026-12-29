// Live DOM inputs, not calls to the game controller. The baseline mode
// records the same movement on an older release without a view switch.
const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const [file='index.html',label='local',record]=process.argv.slice(2);
const online=/^https?:/.test(file),base=online?file:pathToFileURL(path.resolve(file)).href;
const dir='checks/sculta/arena-camera-'+label;
fs.mkdirSync(dir,{recursive:true});
const errors=[];
(async()=>{
  const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const result=[];
  try{
    const p=await b.newPage({viewport:{width:1280,height:760},offline:!online});
    const m=p.mouse,k=p.keyboard;
    p.on('pageerror',e=>{errors.push(e.message);console.error(e)});
    p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
    const res=await p.goto(base+'?inspect=1#arena-12',{timeout:100000,waitUntil:'domcontentloaded'});
    if(online)assert.equal(res.headers()['x-scene-version'],new URL(base).pathname.split('/')[2]);
    const raf=n=>p.evaluate(async n=>{for(let j=0;j<n;j++)await new Promise(requestAnimationFrame)},n);
    const get=()=>p.evaluate(()=>{const s=villageStatus(),pt=s.character;return {
      yaw:s.viewYaw,heading:s.heading,pitch:s.pitch,aim:s.gear.aiming,held:s.gear.repeating,
      shots:s.gear.fired,active:s.duel.active,mode:s.duel.mode,hp:s.duel.hp,
      fov:s.fov,view:s.duel.view,dist:Math.hypot(s.eye.x-pt.x,s.eye.z-pt.z),pointer:s.gear.mouseLook,
      facing:s.facing,armed:s.gear.kind,air:s.active,lock:s.locked,paused:s.duel.frozen
    }});
    const shot=key=>p.screenshot({path:dir+'/'+key+'.jpg',quality:89});
    async function delta(name,fn){
      const a=await get();await fn();await raf(3);
      const z=await get(),dy=z.yaw-a.yaw,dp=z.pitch-a.pitch;
      result.push({name,a,z,dy,dp});
      console.log(name,'Δyaw',dy.toFixed(3),'Δpitch',dp.toFixed(3),'aim',z.aim,'held',z.held,'view',z.view,'active',z.active,'dist',z.dist.toFixed(2));
      return {a,z,dy,dp};
    }
    await p.waitForFunction(()=>window.villageStatus?.().duel.active,undefined,{timeout:95000});
    await raf(6);
    if(!record) {
      const entry=await get();
      assert(entry.active&&entry.view==='first'&&entry.dist<.15);
      await require('./arena-free-pointer.cjs')(p);
      await k.press('v');await raf(3);
      assert.equal((await get()).view,'third');
    }
    await m.move(580,361);
    await shot('begin');
    const hover=await delta('free mouse',()=>m.move(754,388,{steps:8}));
    const drag=await delta('drag',async()=>{await m.down();await m.move(498,360,{steps:4});await m.up()});
    if(!record){
      const flick=await delta('single motion after release',()=>m.move(518,360));
      assert(Math.abs(flick.dy+.112)<.002,'first motion after releasing a drag');
      await m.move(498,360);
    }
    await m.down();await p.waitForFunction(()=>villageStatus().gear.repeating,undefined,{timeout:3500});
    await raf(8);
    const fire=await delta('burst turn',()=>m.move(748,382,{steps:7}));
    const fast=await delta('fast sweep',()=>m.move(80,364));
    await m.up();
    const reach=await delta('edge hold',async()=>{await m.down();await m.move(1,358,{steps:3});await p.waitForTimeout(380);await m.up()});
    await m.move(612,385,{steps:3});
    await p.locator('#gear-aim').click();await raf(12);
    const swap=await delta('V view',async()=>{await k.press('v');await raf(5)});
    await shot('view');
    const quick=await delta('quick reverse',async()=>{await k.press('r');await raf(6)});
    if(!record){
      assert(Math.abs(hover.dy)>.12&&Math.abs(hover.dp)>.03,'free mouse');
      assert(Math.abs(drag.dy)>.5&&!drag.z.aim,'drag');
      assert(Math.abs(fire.dy)>.08&&fire.z.held&&fire.z.aim,'burst');
      assert(Math.abs(fast.dy)>.3,'fast sweeps dropped');
      assert(Math.abs(reach.dy)>.26&&!reach.z.held,'drag at screen edge');
      assert.equal(swap.z.view,'first');assert(swap.z.dist<.15&&swap.z.active&&!swap.z.air);
      assert(Math.abs(Math.abs(quick.dy)-Math.PI)<.002&&quick.z.active);
      await m.move(608,377);await m.down();
      await p.waitForFunction(()=>villageStatus().gear.repeating,undefined,{timeout:3500});
      await raf(13);await shot('aim');
      const hold=await delta('switch while firing',async()=>{
        await k.press('v');
        const count=(await get()).shots;
        await p.waitForFunction(n=>villageStatus().gear.fired>n,count,{timeout:1800});
      });
      assert.equal(hold.z.view,'third');assert(hold.z.aim&&hold.z.held&&hold.z.shots>hold.a.shots);
      await m.up();await raf(3);
      await k.press('v');await k.press('4');await m.click(608,377,{button:'right'});
      await p.waitForFunction(()=>villageStatus().fov<15,undefined,{timeout:3500});
      await shot('scope');
      const scoped=await delta('move scoped',async()=>{await m.move(678,391,{steps:6});await raf(6)});
      assert(scoped.z.aim&&scoped.z.view==='first'&&scoped.dy<-.005);
      await m.down({button:'right'});
      await m.move(640,391,{steps:3});
      await k.press('v');
      const scopedDrag=await delta('drag through view switch',async()=>{
        await m.move(740,399,{steps:4});await raf(4);
      });
      const reverseScoped=await delta('reverse while scoped',()=>k.press('r'));
      const followScoped=await delta('continue after reverse',async()=>{
        await m.move(620,399,{steps:4});await raf(4);
      });
      assert(Math.abs(reverseScoped.dy-Math.PI)<.003&&followScoped.dy>.01&&followScoped.z.aim);
      await m.up({button:'right'});
      await p.locator('#arena-view').click();
      const buttonScope=await get();
      console.log('Scope drag after switching',scopedDrag.dy,'scope after view button',buttonScope.aim);
      await p.locator('#arena-pause').click();
      const pause=await delta('pause',async()=>{await k.press('v');await k.press('r');await m.move(490,388,{steps:4})});
      assert.equal(pause.a.view,pause.z.view);assert.equal(pause.dy,0);assert.equal(pause.z.mode,'pause');
      await p.locator('#arena-exit').click();await raf(4);
      assert.equal((await get()).view,'third');
      assert(!(await get()).active);await k.press('v');await raf(8);
      assert((await get()).air,'flight restored after leaving');
      await p.close();
      const phone=await b.newPage({viewport:{width:390,height:844},offline:!online,isMobile:true,hasTouch:true});
      phone.on('pageerror',e=>errors.push(e.message));
      await phone.goto(base+'?inspect=1#arena-12',{timeout:100000,waitUntil:'domcontentloaded'});
      await phone.waitForFunction(()=>window.villageStatus?.().duel.active,undefined,{timeout:95000});
      const touch=await phone.context().newCDPSession(phone);
      const send=(type,points)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:points});
      const phoneState=()=>phone.evaluate(()=>{const s=villageStatus();return {yaw:s.viewYaw,mode:s.duel.view,aim:s.gear.aiming,held:s.gear.repeating,shots:s.gear.fired,active:s.duel.active}});
      const checkControls=async(key)=>{
        const missing=await phone.evaluate(()=>{
          const list=['#arena-view','#arena-reverse','#arena-leave','#arena-pause','#gear-fire','#gear-aim','#walker-stick','#crouch','#prone'];
          return list.filter(sel=>{
            const button=document.querySelector(sel);
            const b=button.getBoundingClientRect();
            return b.left<0||b.right>innerWidth||b.top<0||b.bottom>innerHeight||!button.contains(document.elementFromPoint(b.left+b.width*.5,b.top+b.height*.5));
          });
        });
        await phone.screenshot({path:dir+'/'+key+'.jpg',quality:91});
        assert.deepEqual(missing,[],key+' buttons '+missing.join());
      };
      await checkControls('phone');
      const first=await phoneState();assert.equal(first.mode,'first');
      assert.equal(await phone.evaluate(()=>!!document.pointerLockElement),false);
      await phone.locator('#arena-reverse').tap();
      const turned=await phoneState();assert(Math.abs(Math.abs(turned.yaw-first.yaw)-Math.PI)<.01);
      const btn=await phone.locator('#gear-fire').boundingBox();
      const x=btn.x+btn.width*.5,y=btn.y+btn.height*.5;
      await send('touchStart',[{x,y,id:1}]);
      await phone.waitForTimeout(250);
      for(let j=1;j<=6;j++)await send('touchMove',[{x:x-j*19,y:y-j*5,id:1}]);
      await phone.waitForTimeout(200);
      const burst=await phoneState();
      const switchButton=await phone.locator('#arena-view').boundingBox();
      const switchPoint={x:switchButton.x+switchButton.width*.5,y:switchButton.y+switchButton.height*.5,id:2};
      const finger={x:x-114,y:y-30,id:1};
      await send('touchStart',[finger,switchPoint]);
      await phone.waitForTimeout(70);
      await send('touchEnd',[switchPoint]);
      await phone.waitForTimeout(310);
      const dual=await phoneState();
      console.log('Touch view while firing',JSON.stringify(dual));
      await send('touchEnd',[]);await phone.waitForTimeout(80);
      assert(burst.active&&burst.held&&burst.shots>0&&Math.abs(burst.yaw-turned.yaw)>.2,'touch fire turn '+JSON.stringify(burst));
      assert(!(await phoneState()).held);
      const next=dual.mode==='first'?'third':'first';
      await phone.locator('#arena-view').tap();await phone.waitForTimeout(100);
      const buttonView=await phoneState();assert.equal(buttonView.mode,next);
      await phone.locator('#arena-reverse').tap();
      const buttonTurn=await phoneState();
      console.log('Touch aim after switch, reverse',buttonView.aim,buttonTurn.aim);
      await phone.setViewportSize({width:844,height:390});await phone.waitForTimeout(300);
      await checkControls('landscape');
      const beforeDrag=await phoneState();
      await send('touchStart',[{x:491,y:171,id:5}]);
      for(let j=1;j<=6;j++)await send('touchMove',[{x:491-25*j,y:171+j,id:5}]);
      await send('touchEnd',[]);await phone.waitForTimeout(180);
      const afterDrag=await phoneState();
      assert(afterDrag.active&&Math.abs(afterDrag.yaw-beforeDrag.yaw)>.2,'landscape drag');
      console.log('Touch, fire-and-drag, portrait and landscape',burst.shots,(burst.yaw-turned.yaw).toFixed(3),(afterDrag.yaw-beforeDrag.yaw).toFixed(3));
      result.push({name:'touch',first,turned,burst,dual,buttonView,buttonTurn,beforeDrag,afterDrag});
      assert(dual.mode==='third'&&dual.held&&dual.aim&&dual.shots>burst.shots,'switch with second finger');
      assert(buttonView.aim&&buttonTurn.aim,'camera controls dropped aim');
      assert(scopedDrag.dy<-.009&&scopedDrag.z.aim,'lost scoped drag after switching view');
      assert(buttonScope.aim&&buttonScope.view==='first'&&buttonScope.fov<15,'view button dropped scope');
    }
    assert.deepEqual(errors,[]);
  }finally{
    fs.writeFileSync(dir+'/report.json',JSON.stringify({result,errors},null,2));await b.close()
  }
})().catch(e=>{console.error(e);process.exitCode=1});
