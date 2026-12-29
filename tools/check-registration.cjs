// Exercises the photographic overlay with the live canvas, camera controls,
// keyboard and URL hashes. Capture the right side with the photograph hidden.
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [source='index.html',folder='registration']=process.argv.slice(2);
const base=source.startsWith('http')?source:pathToFileURL(path.resolve(source)).href;
const target='checks/sculta/'+folder;
fs.mkdirSync(target,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
 const page=await browser.newPage({viewport:{width:1560,height:944},hasTouch:true});
 if(!source.startsWith('http'))await page.context().setOffline(true);
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,480))}});
 await page.goto(base+'?inspect=1&cloudSeed=237#sculta',{timeout:100000});
 await page.locator('main:not([hidden])').waitFor({state:'attached',timeout:95000});
 const visible=id=>page.locator('#'+id).isVisible(),click=selector=>page.locator(selector).click({timeout:10000});
 const status=()=>page.evaluate(()=>window.villageStatus());
 const paint=()=>page.evaluate(async()=>{await document.getElementById('registration-image').decode();for(let i=0;i<6;i++)await new Promise(requestAnimationFrame)});
 const shot=async id=>{await paint();await page.screenshot({path:target+'/'+id+'.jpg',quality:94,timeout:18000})};
 const report=[];
 for(const [i,key] of ['8-2','3-8','xin','3-7'].entries()){
   await page.locator('#registration-views button').nth(i).click();
   assert.equal((await status()).comparison,key);
   await click('[data-cut="42"]');await shot(key+'-split');
   await click('[data-cut="0"]');await shot(key+'-web');
   const r=await page.locator('#registration-plate').boundingBox();
   report.push({key,rect:r,status:await page.evaluate(()=>{const {eye,fov}=villageStatus();return {eye,fov}})});
   const helper=await page.addStyleTag({content:'.plate-model,.plate-photo,.split-rule{visibility:hidden}'});
   await page.screenshot({clip:r,path:target+'/'+key+'-model.jpg',quality:96});
   await helper.evaluate(e=>e.remove());
   await page.mouse.move(r.x+r.width*.1,r.y+r.height*.55);await page.mouse.down();
   await page.mouse.move(r.x+r.width*.735,r.y+r.height*.4,{steps:4});await page.mouse.up();
   const cut=+await page.inputValue('#registration-range');
   assert(Math.abs(cut-73.5)<.6);
   await page.keyboard.press('ArrowLeft');
   assert(Math.abs(+await page.inputValue('#registration-range')-cut+2)<.11);
 }
 await page.keyboard.press('Escape');assert(!(await visible('registration')));assert(await visible('match'));
 await click('#register-open');assert.equal((await status()).comparison,'3-7');
 await click('#registration-orbit');assert.equal((await status()).match,-1);
 assert(!await page.locator('main').evaluate(e=>e.inert));
 await page.evaluate(()=>location.hash='sculta-xin');await page.waitForFunction(()=>villageStatus().comparison==='xin');
 for(const [width,height,label] of [[390,844,'phone'],[844,390,'landscape'],[320,568,'compact']]){
   await page.setViewportSize({width,height});await shot(label);
   for(const btn of await page.locator('#registration button, #registration a').all()){
     const hit=await btn.evaluate(e=>{
       const r=e.getBoundingClientRect();
       return e.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5));
     });
     assert(hit,label+' unreachable '+await btn.innerText());
   }
   await page.locator('#registration-views button').first().tap();
   assert.equal((await status()).comparison,'8-2');
   await page.locator('[data-cut="0"]').tap();assert.equal(await page.inputValue('#registration-range'),'0');
   const b=await page.locator('#registration-plate').boundingBox();
   await page.touchscreen.tap(b.x+b.width*.66,b.y+b.height*.52);
   assert(Math.abs(+await page.inputValue('#registration-range')-66)<1);
   await page.locator('#registration-views button').nth(2).tap();
   await page.locator('[data-cut="42"]').tap();
 }
 await page.evaluate(()=>location.hash='host-fanzai');await page.waitForFunction(()=>villageStatus().hosts.talking==='fanzai');
 assert(!await visible('registration'));await page.keyboard.press('Escape');
 await page.evaluate(()=>location.hash='person');await page.waitForFunction(()=>villageStatus().mode===5);
 assert(!await page.locator('main').evaluate(e=>e.inert));
 assert.deepEqual(errors,[]);console.log('Photo registration OK',report.map(r=>r.key));
 fs.writeFileSync(target+'/report.json',JSON.stringify({errors,report},null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
