const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('url');
const fs=require('fs');
(async()=>{
 const b=await chromium.launch(process.env.OCEAN_CHROME?{channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=metal']}:{args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 try{
   const p=await b.newPage({deviceScaleFactor:.75,viewport:{width:960,height:660}}),errors=[];
   p.setDefaultTimeout(120000);
   await p.context().setOffline(true);
   p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
   p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,500));errors.push(m.text())}});
   const state=()=>p.evaluate(()=>villageStatus().ocean);
   const click=async(k,n)=>{console.log('control',k,n??'');return p.evaluate(([key,num])=>{
     const candidates=[...document.querySelectorAll('#blue-panel button,#blue-hud button')];
     const el=candidates.find(b=>b.dataset.act===key&&b.offsetWidth&&!b.disabled&&(num==null||+b.dataset.n===num));
     if(!el)throw Error('Control not available '+key+' '+num);
     el.click()
   },[k,n])};
   const menu=async key=>{await click('ocean');await click(key)};
   const shot=async s=>{
     await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
     await p.screenshot({path:'checks/ocean-'+s+'.jpg',quality:88});
     console.log(s,(await state()).mode)
   };
   fs.mkdirSync('checks',{recursive:true});
   await p.goto(pathToFileURL(process.cwd()+'/'+(process.argv[2]||'index.html')).href+'?inspect=1#ocean');
   await p.waitForFunction(()=>window.villageStatus?.().ocean.near&&!document.querySelector('main').hidden);
   console.log(await p.evaluate(()=>{
     const ctx=document.querySelector('canvas').getContext('webgl2');
     return ctx&&ctx.getParameter(ctx.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
   }));
   await p.locator('#loading').waitFor({state:'detached'});
   await shot('beach');
   assert(await p.evaluate(()=>villageStatus().people.every(({position:[x,,z]})=>Math.hypot(x,z)<3716)));
   assert((await state()).prints>0);
   await menu('shell');assert.equal((await state()).shells,1);
   await menu('surf');await p.waitForFunction(()=>villageStatus().ocean.ride>0);
   await shot('surf');
   await menu('boat');await p.keyboard.down('w');
   await p.waitForFunction(()=>villageStatus().ocean.speed>3);
   await p.keyboard.up('w');await shot('yacht');await menu('fish');
   await p.waitForFunction(()=>villageStatus().ocean.bite);await click('fish');assert.equal((await state()).fish,1);
   await menu('fleet');
   await p.locator('#blue-panel [data-act="device"][data-n="1"]').click();
   await p.locator('#blue-panel [data-go="1"] circle').last().click();
   assert.equal((await state()).fleet.target,1);
   await shot('radar');
   await click('start');assert.deepEqual((await state()).fleet.life,[100,100,100,100,100,100]);
   await click('send');await p.locator('#attack-monitor').waitFor();
   assert((await state()).fleet.following);await shot('fleet');
   await p.keyboard.press('Escape');assert(!(await state()).fleet.following);
   await click('flotilla');await click('close');
   await p.waitForFunction(()=>villageStatus().ocean.fleet.hp<100);
   await shot('return');
   assert.deepEqual((await state()).fleet.life,[100,58,100,100,100,100]);
   await menu('fleet');await click('stop');await click('close');
   await menu('go-carrier');
   await p.waitForFunction(()=>villageStatus().ocean.canTake);
   await click('take');
   const origin=(await state()).navigation;
   const chart=await p.locator('#course').boundingBox();
   await p.mouse.click(chart.x+chart.width*.55,chart.y+chart.height*.46);
   await click('sail');
   await p.waitForFunction(()=>villageStatus().ocean.navigation.remaining>0);
   await p.waitForFunction(()=>!villageStatus().ocean.navigation.target);
   const arrival=await state();
   assert.equal(arrival.speed,0);assert.equal(arrival.deck,'福建舰');
   assert(Math.hypot(arrival.navigation.x-origin.x,arrival.navigation.z-origin.z)>150);
   await p.keyboard.press('w');
   await p.waitForFunction(()=>villageStatus().ocean.speed===6);
   await click('release');
   assert((await state()).canTake);
   await menu('map');await click('go-reef');
   await p.waitForFunction(()=>villageStatus().ocean.submerged>5.9);
   await shot('reef');
   await menu('map');await click('island',0);await shot('island');assert.equal((await state()).island,'青屿');
   assert(await p.evaluate(()=>villageStatus().people.every(({position:[x,,z]})=>Math.hypot(x,z)<3716)));
   await menu('map');await click('go-village');
   await p.waitForFunction(()=>!villageStatus().ocean.near);
   await p.locator('#scene-open').click();await p.locator('#scene-fleet').click();
   await p.locator('#blue-panel').waitFor();assert.equal((await state()).near,false);
   await click('close');await p.locator('#scene-open').click();await p.locator('#scene-ocean').click();
   await p.waitForFunction(()=>villageStatus().ocean.near);
   await p.setViewportSize({width:390,height:844});await menu('fleet');await shot('mobile');
   assert(await p.evaluate(()=>document.querySelector('#blue-panel').getBoundingClientRect().right<=innerWidth));
   assert.deepEqual(errors,[]);console.log('Ocean browser flow passed');
 }finally{await b.close()}
})()
