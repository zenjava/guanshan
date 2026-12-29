// Sample the actual play loop with a held trigger. Replay an identical mouse
// path once per animation frame, independent of the automation transport.
const {chromium} = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const input = process.argv[2] || 'index.html';
const online = /^https?:/.test(input);
const liveFire = process.argv.includes('--live-fire');
const url = online ? input : pathToFileURL(path.resolve(input)).href;
const version = url.match(/\/v\/([0-9a-f]{12})\//)?.[1];
const viewport = {width:1366, height:768};
const runName = process.argv.find(arg=>/^--run=[a-z0-9-]+$/.test(arg))?.slice(6);
const dir = 'checks/sculta/arena-turn-' + (version||'local') + (liveFire?'-live-fire':'') + (runName?'-'+runName:'');
fs.mkdirSync(dir,{recursive:true});

(async () => {
  const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const runs = [], errors = [];
  const report = {url,viewport,liveFire,errors,runs};
  try {
    const page = await browser.newPage({viewport,offline:!online});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    const res = await page.goto(url+'?inspect=1&cloudSeed=237#arena-12',{timeout:100000});
    if(version)assert.equal(res.headers()['x-scene-version'],version);
    await page.waitForFunction(()=>window.villageStatus?.().duel.total===12,undefined,{timeout:75000});
    report.renderer = await page.evaluate(()=>{
      const gl=document.querySelector('canvas').getContext('webgl2');
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
    });
    for(let run=0;run<3;run++) {
      if(run) {
        await require('./arena-free-pointer.cjs')(page);
        await page.locator('#arena-pause').click();
        await page.locator('#arena-ready').click();
      }
      if(await page.evaluate(()=>villageStatus().gear.waitingForMouse))await page.mouse.click(683,384);
      await page.waitForFunction(()=>document.pointerLockElement===document.querySelector('canvas'));
      assert.equal(await page.evaluate(()=>villageStatus().duel.view),'first');
      if(liveFire)await page.waitForFunction(()=>villageStatus().duel.fire>0,undefined,{timeout:27000});
      await page.mouse.down();
      await page.waitForFunction(()=>villageStatus().gear.repeating && villageStatus().fov<39,undefined,{timeout:6000});
      const row = await page.evaluate(require('./arena-input-replay.cjs'));
      await page.mouse.up();
      runs.push(row);
      console.log(run+1,row.fps.toFixed(1)+' FPS','P95 '+row.p95.toFixed(1)+' ms',
        row.travel.toFixed(1)+' m',row.shots+' shots',row.redShots+' opposing shots',row.actions.map(a=>a.view).join('/'));
      if(liveFire)assert(row.redStart>0 && row.redShots>0,'no opponents firing');
      assert.deepEqual(row.actions.map(a=>a.view),['third','third','first','first','third']);
      assert(row.shots>3 && row.travel>1 && row.turn>10);
      assert(Math.abs(row.yawChange-2*Math.PI)<.01,'cumulative mouse yaw');
      assert.deepEqual(errors,[]);
    }
  } finally {
    fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2));
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
