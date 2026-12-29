// Run against a standalone HTML file or the deployed preview. --before
// samples the previous release through its existing pause button.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const input = process.argv[2] || 'index.html';
const online = /^https?:/.test(input);
const before = process.argv.includes('--before');
const url = online ? input : pathToFileURL(path.resolve(input)).href;
const version = url.match(/\/v\/([a-f0-9]{12})\//)?.[1];
const name = version || (before ? 'baseline' : 'local');
const dir = 'checks/arena/pause-' + name;
fs.mkdirSync(dir, { recursive:true });

(async () => {
  const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const report = {url, before, errors:[], cases:[]};
  const page = await browser.newPage({viewport:{width:1366,height:768},offline:!online});
  page.setDefaultTimeout(6500);
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,160))});
  // Count actual GPU submissions, not animation callbacks or game clock ticks.
  await page.addInitScript(()=>{
    window.draws=0;
    const gl=WebGL2RenderingContext.prototype;
    for(const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
      const draw=gl[key];
      gl[key]=function(){window.draws++;return draw.apply(this,arguments)};
    }
  });
  const k=key=>page.keyboard.press(key), m=page.mouse;
  const click=id=>page.locator('#arena-'+id).click();
  const wait=ms=>page.waitForTimeout(ms);
  const shot=id=>page.screenshot({path:dir+'/'+id+'.jpg',quality:90});
  const lock=on=>page.waitForFunction(on=>(document.pointerLockElement===document.querySelector('canvas'))===on,on);
  const read=()=>page.evaluate(()=>{
    const s=window.villageStatus(),d=s.duel,g=s.gear;
    return {active:d.active,mode:d.mode,lock:g.mouseLook,view:d.view,stance:s.stance,
      point:s.character,eye:s.eye,yaw:s.viewYaw,pitch:s.pitch,fov:s.fov,scope:s.scopeFov,headingLock:s.locked,
      kind:g.kind,aim:g.aiming,held:g.repeating,pending:g.pending,ammo:g.ammo,shots:g.fired,
      elapsed:s.time,pre:d.pre,age:d.age,hp:d.hp,wave:d.wave,fire:d.fire,cooldown:d.cooldown,
      targets:d.targets.map(a=>a.position),draws:window.draws,now:performance.now(),audio:s.sound.context};
  });
  const sameCamera=(a,b,label)=>{
    for(const key of ['view','stance','headingLock','kind','aim'])assert.deepEqual(b[key],a[key],label+' '+key);
    for(const key of ['yaw','pitch','scope','fov'])
      assert(Math.abs(a[key]-b[key])<.0001,label+' '+key+' '+a[key]+' / '+b[key]);
    for(const key of ['point','eye'])for(const axis of ['x','y','z'])
      assert(Math.abs(a[key][axis]-b[key][axis])<.002,label+' '+key+'.'+axis);
  };
  const frozen=async()=>{
    await page.locator('#arena-result').waitFor();
    await lock(false);
    const state=await read();
    assert(state.active&&state.mode==='pause'&&!state.held&&!state.pending);
    return state;
  };
  const resume=async()=>{
    await page.getByRole('button',{name:'继续游戏',exact:true}).click();
    await lock(true);
    await wait(180);
    const state=await read();
    assert(state.active&&state.mode===''&&!state.held&&!state.pending&&state.lock);
    return state;
  };
  const sample=async()=>{
    const a=await read();
    await wait(1100);
    const b=await read();
    const row={intervalMs:b.now-a.now,webgl:b.draws-a.draws,clock:b.elapsed-a.elapsed,
      audio:b.audio,ageChange:b.age-a.age,shots:b.shots-a.shots,opponentShots:b.fire-a.fire};
    report.samples.push(row);
    console.log('sample',row.webgl,'draws',row.clock.toFixed(3),'s of simulation',row.audio);
    return row;
  };
  try {
    const response=await page.goto(url+'?inspect=1&cloudSeed=237#arena-12',{timeout:100000,waitUntil:'domcontentloaded'});
    if(version)assert.equal(response.headers()['x-scene-version'],version);
    await page.waitForFunction(()=>window.villageStatus?.().duel.total===12,null,{timeout:85000});
    if(!await page.evaluate(()=>!!document.pointerLockElement))await k('p');
    await lock(true);
    await k('p');await lock(false);
    await wait(200);
    assert.equal((await read()).mode,'','P must only unlock');
    report.samples=[];
    const live=await sample();
    assert(live.webgl>0&&live.clock>0);
    await click('pause');await frozen();await wait(160);
    const idle=await sample();
    await shot('menu');
    if(before){
      await click('resume');await wait(190);
      report.oldResume=await read();
      await k('Escape');await wait(180);
      report.oldEscape=await read();
      console.log('baseline resume lock',report.oldResume.lock,'Escape mode',report.oldEscape.mode||'in game');
      return;
    }
    assert.equal(idle.webgl,0);assert.equal(idle.clock,0);
    if(live.audio==='running')assert.equal(idle.audio,'suspended');
    await resume();
    await page.waitForFunction(()=>villageStatus().duel.fire>0,undefined,{timeout:28000});
    await m.move(676,358);
    await m.move(801,327,{steps:5});
    await m.down();
    await page.waitForFunction(()=>villageStatus().gear.fired>=2);
    await k('Escape');
    const during=await frozen();assert(during.aim);
    await m.up();await wait(250);
    const continued=await resume();
    assert(continued.aim&&continued.shots===during.shots&&!continued.held);
    assert.equal(continued.yaw,during.yaw);
    assert.equal(continued.pitch,during.pitch);
    if(live.audio==='running')assert.equal(continued.audio,'running');
    report.cases.push({label:'held trigger',during,continued});
    console.log('Esc during live fire: locked again, no queued shot');
    await k('Escape');await frozen();
    await click('ready');await lock(true);
    await wait(240);
    for(const label of ['first','third','scoped','native unlock','free pointer']){
      if(label==='third'){await k('v');await k('c')}
      if(label==='scoped'){
        await k('v');await k('4');await m.click(636,381,{button:'right'});
        await wait(370);await m.wheel(0,-148);
      }
      if(label==='free pointer'){await k('p');await lock(false)}
      await m.move(682,349,{steps:3});
      await m.move(780,371,{steps:6});
      await wait(640);
      const a=await read();
      if(label==='scoped')assert(a.view==='first'&&a.aim&&a.kind==='sniper'&&a.fov<15);
      if(label==='third')assert(a.view==='third'&&a.stance==='crouch');
      if(label==='native unlock')await page.evaluate(()=>document.exitPointerLock());
      else await k('Escape');
      const b=await frozen();
      sameCamera(a,b,label+' on pause');
      for(const key of ['Escape','w','Space','v','r','g','p','l','4','q','c']) {
        await k(key);
      }
      await m.move(1180,624,{steps:5});await m.wheel(0,400);
      await wait(220);
      const c=await frozen();
      sameCamera(b,c,label+' while paused');
      for(const key of ['elapsed','pre','age','ammo','shots','hp','wave','fire','cooldown','targets','draws'])
        assert.deepEqual(c[key],b[key],label+' frozen '+key);
      if(label==='scoped')await shot('scope-pause');
      const d=await resume();
      sameCamera(c,d,label+' on resume');
      assert(d.elapsed>c.elapsed&&d.draws>c.draws&&d.shots===c.shots);
      assert.equal(d.wave,c.wave);
      if(label==='scoped')await shot('scope-resume');
      report.cases.push({label,before:a,paused:b,continued:d});
      console.log(label,'view and magnification retained',d.view,d.fov.toFixed(2));
    }
    await k('Escape');const atResize=await frozen();
    for(const [width,height] of [[390,844],[844,390],[320,568],[1366,768]]){
      await page.setViewportSize({width,height});await wait(200);
      const bounds=await page.locator('#arena-resume').boundingBox();
      assert(bounds&&bounds.y>=0&&bounds.y+bounds.height<=height);
      await shot('menu-'+width);
    }
    sameCamera(atResize,await resume(),'resize');
    await k('g');await lock(false);
    assert(await page.locator('#gear-pouch').isVisible());
    await k('Escape');await frozen();
    assert(!(await page.locator('#gear-pouch').isVisible()));
    await click('exit');await wait(260);
    const end=await read();
    assert(!end.active&&!end.lock&&end.elapsed>atResize.elapsed);
    assert.deepEqual(report.errors,[]);
    console.log('PASS pause, resume, resize, equipment, exit');
  }catch(e){
    await shot('failure').catch(()=>{});
    report.failure=await read().catch(()=>null);
    console.error(e.message.split('\n')[0],report.failure?.mode,report.failure?.view,report.failure?.lock);
    throw e;
  }finally{
    fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2));
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
