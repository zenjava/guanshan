const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');

(async()=>{
  const {berths}=await import('../src/world/ocean/domain/berths.js');
  const {islands,radial}=await import('../src/world/ocean/domain/geography.js');
  const browser=await chromium.launch(process.env.OCEAN_CHROME?
    {channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=metal']}:
    {args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try{
    const p=await browser.newPage({deviceScaleFactor:.75,viewport:{width:1320,height:820}}),errors=[];
    p.setDefaultTimeout(45000);
    await p.context().setOffline(true);
    p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
    p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,500));errors.push(m.text())}});
    const inspect=()=>p.evaluate(()=>{
      const {character,active,ocean:{mode,depth,deck,surfaces,island}}=villageStatus();
      return {character,active,mode,depth,deck,surfaces,island};
    });
    const near=async({x,z},tolerance=3)=>{
      const s=await inspect();
      console.log(s.mode,s.deck||s.island,s.character);
      assert(Math.hypot(s.character.x-x,s.character.z-z)<tolerance);
      return s;
    };
    const onDeck=async i=>{
      const ship=berths[i];
      await p.waitForFunction(name=>{
        const {active,ocean}=villageStatus();return !active&&ocean.deck===name&&ocean.mode==='walk';
      },ship.name);
      const s=await near({x:ship.x,z:ship.z+ship.pad});
      assert(Math.abs(s.character.y-s.surfaces[i])<.38);
    };
    const drop=async expected=>{
      const readout=await p.textContent('#jump-readout');console.log(readout);
      assert.match(readout,expected);
      await p.click('#jump-go');
      await p.locator('#jump-map').waitFor({state:'hidden'});
    };
    await p.goto(pathToFileURL(resolve(process.argv[2]||'index.html')).href+'?inspect=1#drop');
    await p.waitForFunction(()=>window.villageStatus&&!document.querySelector('#loading'));
    if(!await p.isVisible('#jump-map'))await p.keyboard.press('j');
    await p.click('#jump-fleet');
    assert.match(await p.textContent('#point-summary'),/WMO [0-9]有效波高/);
    await drop(/福建舰.*甲板步行.*WMO/);
    await onDeck(0);
    await p.keyboard.press('j');
    await p.click('#jump-all');
    await p.click('[data-ocean="trench"]');
    await drop(/海沟.*入水游泳/);
    await p.waitForFunction(()=>villageStatus().ocean.mode==='swim');
    assert((await near(radial(30000))).depth>7000);
    await p.keyboard.press('j');
    await p.click('#jump-origin');
    await p.mouse.click(660,410);
    await drop(/番仔楼/);
    await p.waitForFunction(()=>!villageStatus().ocean.near);
    assert.equal((await near({x:0,z:0},18)).mode,'walk');
    await p.click('#scene-open');
    await p.click('#atlas-open');
    await p.locator('.aw-pins [data-go="putuo"]').waitFor();
    await p.click('#shanhe-map [data-zoom="1"]');
    assert.equal(await p.locator('.aw-pins [data-landmark]').count(),10);
    await p.click('#shanhe-map [data-chart="river"]');
    assert.equal(await p.locator('.aw-pins [data-go]').count(),6);
    await p.click('#shanhe-map [data-chart="world"]');
    await p.click('#shanhe-map .sailmenu [data-go="deck1"]');
    await onDeck(1);
    await p.setViewportSize({width:390,height:810});
    await p.keyboard.press('j');
    await p.click('#jump-all');
    await p.selectOption('#marine-list','island15');
    await drop(/暮帆洲.*陆地步行/);
    await p.waitForFunction(()=>villageStatus().ocean.island==='暮帆洲');
    assert.equal((await near(islands[15])).mode,'walk');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
