// Run through real menu buttons and check the owning camera after several
// rendered frames. A direct URL has no previous camera and no user activation.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const input = process.argv[2] || 'index.html';
const online = /^https?:/.test(input);
const url = online ? input : pathToFileURL(path.resolve(input)).href;
const tag = url.match(/\/v\/([a-f0-9]{12})\//)?.[1] || process.argv[3] || 'local';
const output = 'checks/arena/auto/'+tag;
fs.mkdirSync(output,{recursive:true});
const errors=[],checks=[];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  let page;
  const read=()=>page.evaluate(()=>{
    const s=window.villageStatus();
    return {hash:location.hash,mode:s.mode,site:s.site,match:s.match,view:s.duel.view,duel:s.duel.active,
      lock:document.pointerLockElement===document.querySelector('canvas'),pending:s.gear.waitingForMouse,
      paused:s.duel.mode==='pause',
      headingLock:s.locked,heading:s.heading,yaw:s.viewYaw,pitch:s.pitch,eye:s.eye,facing:s.facing,
      point:s.character,roof:s.roof,flight:s.active,stance:s.stance,zoom:s.fov,shots:s.gear.fired,
      weapon:s.gear.kind,aiming:s.gear.aiming,repeating:s.gear.repeating,hp:s.duel.hp,pre:s.duel.pre,opponents:s.duel.fire};
  });
  const shot=name=>page.screenshot({path:output+'/'+name+'.jpg',quality:90});
  const key=k=>page.keyboard.press(k);
  const click=sel=>page.locator(sel).click();
  const wait=ms=>page.waitForTimeout(ms);
  const lock=async on=>page.waitForFunction(on=>(document.pointerLockElement===document.querySelector('canvas'))===on,on);
  const enter=async label=>{
    await page.waitForFunction(()=>window.villageStatus().duel.active);
    await lock(true);
    await wait(140);
    const s=await read();
    assert(s.duel&&s.lock&&!s.pending&&s.view==='first',label+' default');
    assert(Math.hypot(s.point.x-s.eye.x,s.point.z-s.eye.z)<.01);
    checks.push({label,state:s});
    console.log(label,'first-person lock OK');
    return s;
  };
  const free=async (k='p')=>{
    await key(k);await lock(false);await wait(80);
    assert((await read()).duel,'unlock must not quit');
  };
  const view=async id=>{
    await page.evaluate(id=>{location.hash=id},id);
    await wait(490);
  };
  const tour=async()=>{
    await key('b');
    await click('#tour-tabs button:last-child');
    await click('#tour-options [data-id="arena"]');
  };
  const drag=async()=>{
    await page.mouse.move(615,399);
    await page.mouse.down();
    await page.mouse.move(787,451,{steps:6});
    await page.mouse.up();
    await page.mouse.wheel(0,-207);
    await wait(520);
  };
  const exit=async (label,before,paused=false)=>{
    if((await read()).lock)await free();
    await click(paused?'#arena-exit':'#arena-leave');
    await page.waitForFunction(()=>!villageStatus().duel.active);
    await wait(before.aiming?850:470);
    const after=await read();
    const shift=dist(after.eye,before.eye),angular=dist(after.facing,before.facing);
    console.log(label,'return',after.hash,'mode',after.mode,'camera',shift.toFixed(5),'direction',angular.toFixed(5));
    checks.push({label,before,after,shift,angular});
    assert(!after.lock&&!after.pending&&!after.duel&&after.view==='third');
    for(const k of ['mode','site','hash','match','roof','flight','headingLock','stance'])assert.equal(after[k],before[k],label+' '+k);
    if(before.mode===5)for(const k of ['weapon','aiming'])assert.equal(after[k],before[k],label+' '+k);
    if(!before.flight){
      assert(dist(after.point,before.point)<.018,label+' position');
      assert(shift<.04&&angular<.004&&Math.abs(after.zoom-before.zoom)<.06,label+' lens');
      if(before.mode===5)for(const k of ['heading','yaw','pitch'])assert(Math.abs(after[k]-before[k])<.001,label+' '+k);
    }else assert(shift<.75&&angular<.02,label+' flight view');
  };
  const open=async (fragment,kind='desktop')=>{
    const phone=kind==='phone';
    page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1280,height:760},
      isMobile:phone,hasTouch:phone,offline:!online});
    page.setDefaultTimeout(6500);
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))});
    // Playwright evaluation can activate the page. Observe its first frame
    // internally and wait for console output before interacting at all.
    await page.addInitScript(kind=>{
      if(kind==='denied')HTMLCanvasElement.prototype.requestPointerLock=function(){
        return Promise.reject(new DOMException('Test refusal','NotAllowedError'));
      };
      if(kind==='missing')Object.defineProperty(HTMLCanvasElement.prototype,'requestPointerLock',{value:undefined});
      const obs=new MutationObserver(()=>{
        const main=document.querySelector('main');
        if(!main||main.hidden)return;
        obs.disconnect();
        const s=window.villageStatus();
        console.info('entry-ready '+JSON.stringify({active:navigator.userActivation.isActive,
          pending:s.gear.waitingForMouse,view:s.duel.view,pre:s.duel.pre}));
      });
      obs.observe(document,{attributes:true,subtree:true,attributeFilter:['hidden']});
    },kind);
    const boot=page.waitForEvent('console',{predicate:m=>m.text().startsWith('entry-ready '),timeout:105000});
    const res=await page.goto(url+'?inspect=1#'+fragment,{timeout:100000,waitUntil:'domcontentloaded'});
    if(online)assert.equal(res.headers()['x-scene-version'],tag);
    const s=JSON.parse((await boot).text().slice(12));
    console.log('boot',kind,s);
    checks.push({kind,boot:s});
    return s;
  };
  try{
    await open('8-2');await drag();
    const photo=await read();assert(photo.match>=0);
    await key('g');await click('#gear-arena');await enter('G from photo');await exit('reference photo',photo);
    await view('sky-hunt');
    await page.mouse.move(641,386);await page.mouse.wheel(0,-180);await wait(790);
    const scope=await read();assert(scope.aiming&&scope.weapon==='sniper');
    await click('#gear-toggle');await click('#gear-arena');await enter('gear from scoped view');
    await key('4');await page.mouse.click(610,340,{button:'right'});await wait(400);
    await page.mouse.wheel(0,100);await wait(170);
    await exit('scoped view',scope);
    await tour();await enter('tour from scoped view');
    await exit('scoped view after tour',scope);
    await click('#gear-aim');await wait(600);
    await view('person');await key('g');await click('#gear-arena');await enter('second entry');
    await free();await click('#arena-leave');
    assert.equal((await read()).hash,'#person','second entry must replace the previous return address');
    await page.close();
    const waiting=await open('arena');
    assert(waiting.pending&&!waiting.active);
    await page.evaluate(()=>{
      window.dispatchEvent(new Event('blur'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await wait(220);
    const untouched=await read();
    assert(untouched.pending&&untouched.pre===3,'losing focus before the first input must not start play');
    await key('Escape');await wait(180);
    const manual=await read();
    assert(manual.duel&&manual.paused&&!manual.pending&&!manual.lock&&manual.view==='first'&&manual.weapon==='rifle',
      'Escape must pause before initial capture without holstering the rifle');
    await key('w');await wait(120);
    const playing=await read();
    assert(!playing.lock&&playing.pre===3&&playing.paused,'moving keys must not skip pause');
    await click('#arena-resume');await enter('resume before first click');
    checks.push({label:'Escape before first click',state:playing});
    console.log('Escape before first click OK');
    await page.close();
    const boot=await open('arena-12');
    assert.equal(boot.view,'first');
    assert(boot.pending&&!boot.active,'fresh navigation should wait for input');
    await wait(3300);
    const begin=await read();
    assert(begin.hp===100&&begin.pre===3&&!begin.opponents);
    await shot('direct');
    await page.mouse.click(632,355);
    const joined=await enter('first canvas click');
    assert.equal(joined.shots,0,'the activation click must not shoot');
    await shot('locked');
    await key('v');await wait(210);
    assert.equal((await read()).view,'third');
    await free();
    await key('w');await wait(110);
    assert(!(await read()).lock,'explicit release must stick');
    await click('#arena-leave');await wait(280);
    let s=await read();
    assert(!s.duel&&!s.lock&&s.hash==='#person'&&s.mode===5&&!s.roof);

    await view('roof');await drag();
    await key('l');await wait(450);await key('c');await wait(440);
    const roof=await read();
    assert(roof.roof&&roof.headingLock&&roof.stance==='crouch');
    await shot('roof-before');
    await key('g');await click('#gear-arena');await enter('gear on roof');
    await key('v');await key('r');
    await page.keyboard.down('d');await wait(280);await page.keyboard.up('d');
    await free();
    await click('#arena-pause');await click('[data-rivals="16"]');await click('#arena-ready');
    await enter('restart with 16');
    await free();await click('#arena-pause');
    await exit('roof after restart',roof,true);
    await shot('roof-after');
    await key('c');await key('l');await wait(520);

    await view('orbit');await drag();
    const orbit=await read();
    await tour();await enter('tour from orbit');
    await key('v');await key('r');await exit('custom orbit',orbit);
    await view('H01');await click('#tour-study');await drag();
    const house=await read();assert.equal(house.site,'H01');
    await tour();await enter('tour from H01');await exit('house detail',house);
    await view('path');await drag();
    const pathView=await read();
    await key('g');await click('#gear-arena');await enter('G from path');await exit('path',pathView);
    await view('person');
    assert((await read()).roof,'hidden player lost the original support');
    await key('3');
    await view('portrait');await drag();
    const portrait=await read();assert.equal(portrait.weapon,'rifle');
    await tour();await enter('tour from portrait');await exit('portrait',portrait);
    await view('fly');await wait(2700);await drag();await wait(1200);
    const fly=await read();assert(fly.flight);
    await tour();await enter('tour while hovering');await exit('flight',fly);
    await page.close();

    await open('arena-16');
    await page.keyboard.down('w');const walking=await enter('W on direct URL');
    await wait(250);await page.keyboard.up('w');
    assert(dist(walking.point,(await read()).point)>.2,'first movement key lost');
    await page.close();
    await open('arena','phone');
    s=await read();assert(s.view==='first'&&!s.lock&&!s.pending);
    await shot('phone');await page.locator('#arena-view').tap();await wait(180);
    assert.equal((await read()).view,'third');await page.close();
    for(const kind of ['denied','missing']){
      await open('person',kind);
      const start=await read();
      await tour();await wait(300);
      s=await read();assert(s.duel&&s.view==='first'&&!s.lock&&!s.pending);
      await page.mouse.move(515,350);await page.mouse.move(750,350,{steps:6});
      assert(Math.abs((await read()).yaw-s.yaw)>.5,kind+' free turn');
      await exit(kind,start);
      await page.close();
    }
    assert.deepEqual(errors,[]);
    console.log('PASS arena entry, return and pointer-lock fallbacks');
  }catch(e){
    if(page&&!page.isClosed()){
      await shot('failure').catch(()=>{});
      console.log('failed state',await read().catch(()=>null));
    }
    throw e;
  }finally{
    fs.writeFileSync(output+'/report.json',JSON.stringify({url,checks,errors},null,2));
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
