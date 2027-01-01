const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');

(async()=>{
  const input=process.argv[2]||'checks/ocean-preview.html';
  const online=/^https?:/.test(input);
  const url=online?input:pathToFileURL(resolve(input)).href;
  const browser=await chromium.launch(process.env.OCEAN_CHROME?
    {channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=metal']}:
    {args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try{
    const page=await browser.newPage({viewport:{width:1320,height:820}});
    if(!online)await page.context().setOffline(true);
    page.setDefaultTimeout(38000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{
      if(message.type()==='error')errors.push(message.text().slice(0,1200));
    });
    const entry=await page.goto(url+'?inspect=1#drop',{waitUntil:'domcontentloaded',timeout:90000});
    if(online&&process.env.GUANSHAN_VERSION){
      assert.equal(entry.headers()['x-scene-version'],process.env.GUANSHAN_VERSION);
    }
    await page.waitForFunction(()=>window.villageStatus&&!document.querySelector('#loading'),null,{timeout:120000});
    const status=()=>page.evaluate(()=>villageStatus().ocean);
    const shot=(name)=>page.screenshot({path:'checks/island-'+name+(online?'-live':'')+'.jpg',quality:87});
    async function drop(id,name){
      if(!await page.isVisible('#jump-map')){
        if(await page.locator('#jump-open').isVisible())await page.locator('#jump-open').click();
        else await page.keyboard.press('j');
        await page.locator('#jump-map').waitFor({state:'visible'});
      }
      await page.locator('#jump-all').click();
      await page.selectOption('#marine-list','island'+id);
      assert.match(await page.locator('#jump-readout').innerText(),new RegExp(name+' .*陆地步行'));
      await page.click('#jump-go');
      await page.waitForFunction(name=>{
        const {ocean}=villageStatus();
        return ocean.forest?.name===name&&ocean.island===name&&ocean.mode==='walk';
      },name);
      const {forest}=await status();
      console.log(name,forest);
      return forest;
    }
    const green=await drop(0,'青屿');
    assert(green.forestCover>.88&&green.landCover>.75&&green.species>=26);
    await shot('qingyu-ground');
    await page.locator('#blue-hud [data-act=ocean]').click();
    await page.locator('#blue-panel [data-act=life]').click();
    await page.getByText('青屿 · 岛上植被').waitFor();
    await shot('qingyu-data');
    await page.locator('#blue-panel [data-act=close]').click();

    await page.locator('#fly').click();
    await page.waitForFunction(()=>villageStatus().active);
    await page.keyboard.down('Space');
    await page.waitForTimeout(1700);
    await page.keyboard.up('Space');
    await shot('qingyu-flight');
    await page.locator('#fly').click();
    await page.waitForFunction(()=>!villageStatus().active);

    await page.setViewportSize({width:390,height:810});
    const stream=await drop(14,'溪岛');
    assert(stream.forestCover>.85&&stream.landCover>.65&&stream.species>=26);
    await shot('xidao-mobile');
    const rocks=await drop(3,'赤礁');
    assert.equal(rocks.trees,0);
    assert(rocks.stems>500&&rocks.species>=6);
    assert.deepEqual(errors,[]);
    console.log('island cover, ecology UI, flight, mobile and rocky shore passed');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
