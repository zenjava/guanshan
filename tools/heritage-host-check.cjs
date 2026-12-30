// Usage: node tools/heritage-host-check.cjs [path/to/index.html or preview URL]
// All browser resources run from the local bundle. No HTTP server is needed.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const path=require('node:path');
const source=process.argv[2]||'index.html',online=/^https?:\/\//.test(source);
const url=online?source:pathToFileURL(path.resolve(source)).href;
const output=online?'checks/hosts-live':'checks/hosts';
fs.mkdirSync(output,{recursive:true});

// Exercise the public cleanup hook with the real rig, away from the game.
// No inspection methods are added to the shipped website for this test.
async function lifecycle(browser){
  const context=await browser.newContext({offline:true});
  const page=await context.newPage();
  const script=require('esbuild').buildSync({
    stdin:{resolveDir:path.resolve(__dirname,'..'),contents:`
      import * as T from 'three';
      import {createVisitor} from './src/features/player/rendering/walker-visitor.js';
      import {createHeritageHosts} from './src/features/tour/application/heritage-hosts.js';
      window.fixture=()=>{
        const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1.6,.05,150);
        const canvas=document.querySelector('canvas');
        const weaponSocket=new T.Group(),visitor=createVisitor({},weaponSocket);
        const walker={active:true,weaponSocket,position:new T.Vector3(0,0,10.77),
          supportAt:()=>0,clearance:(_,__,d)=>d};
        const terrain={ground:()=>0,isBlocked:()=>false};
        const guide={bindHost(fn){this.visit=fn}};
        const hosts=createHeritageHosts({scene,camera,canvas,walker,terrain,guide,duel:{},
          equipment:{cancel(){}},flight:{},enterWalk(){}});
        camera.position.set(0,1.9,15);camera.lookAt(0,1,10);camera.updateMatrixWorld();
        const root=scene.children[0];
        hosts.update(.016,0,0,-1);
        const initial=root.children.length;
        hosts.update(.016,1,5,-1);
        const model=root.children[0];
        const mesh=model.children.find(c=>c.isSkinnedMesh);
        const before=mesh.skeleton.getBoneByName('Head').rotation.y;
        const yaw=model.rotation.y;
        let disposed=0,sourceDisposed=0;
        mesh.geometry.addEventListener('dispose',()=>disposed++);
        visitor.mesh.geometry.addEventListener('dispose',()=>sourceDisposed++);
        hosts.update(.016,2,5,-1);
        const motion=before!==mesh.skeleton.getBoneByName('Head').rotation.y&&yaw!==model.rotation.y;
        walker.position.x=-60;
        hosts.update(.016,3,5,-1);
        const away=root.children.length;
        walker.position.x=0;
        hosts.update(.016,4,5,-1);
        const reused=root.children[0]===model;
        document.querySelector('#host-greet').click();
        hosts.update(.016,5,5,-1);
        const active=hosts.status.talking==='fanzai'&&!visitor.group.visible;
        hosts.dispose();
        const input=new KeyboardEvent('keydown',{code:'KeyN',key:'n',cancelable:true});
        window.dispatchEvent(input);
        return {initial,away,motion,reused,active,disposed,sourceDisposed,
          released:!document.querySelector('main').inert&&visitor.group.visible&&
            !input.defaultPrevented&&!guide.visit&&!scene.children.length&&
            !document.querySelector('#host-dialog,#host-greet,body.host-chat')};
      };`},
    bundle:true,write:false,target:'es2020',
  }).outputFiles[0].text;
  try{
    await page.setContent('<canvas tabindex="-1"></canvas><main></main>');
    await page.addScriptTag({content:script});
    assert.deepEqual(await page.evaluate(()=>window.fixture()),{
      initial:0,away:0,motion:true,reused:true,active:true,disposed:1,sourceDisposed:0,released:true,
    });
  }finally{await context.close()}
}

(async()=>{
  const {sites}=await import('../src/features/tour/application/tour-places.js');
  const {stories}=await import('../src/features/tour/domain/heritage-host-stories.js');
  const names=new Set(),topics=new Set();
  assert.deepEqual(Object.keys(stories).sort(),sites.map(s=>s.id).sort());
  for(const site of sites){
    const [name,topic,line1,line2]=stories[site.id];
    assert(name&&topic&&line1.length>25&&line2.length>25&&line1!==line2,site.id);
    names.add(name);topics.add(topic);
  }
  assert.equal(names.size,sites.length);assert.equal(topics.size,sites.length);
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const errors=[],report={sites:[],phoneSites:[],checks:[]};
  let page;
  const describe=msg=>{console.log(msg);report.checks.push(msg)};
  const state=()=>page.evaluate(()=>window.villageStatus());
  const wait=async(fn,data)=>page.waitForFunction(fn,data,{timeout:16000});
  const visible=sel=>page.locator(sel).isVisible();
  const key=k=>page.keyboard.press(k);
  const click=sel=>page.locator(sel).click();
  const shot=async name=>{
    await page.waitForTimeout(300);
    await page.screenshot({path:output+'/'+name+'.jpg',quality:90});
  };
  async function start(hash,phone=false){
    const ctx=await browser.newContext({
      viewport:phone?{width:390,height:844}:{width:1280,height:800},
      isMobile:phone,hasTouch:phone,offline:!online,
    });
    page=await ctx.newPage();page.setDefaultTimeout(18000);
    page.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack)});
    page.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text().slice(0,480));console.error(errors.at(-1))}});
    await page.goto(url+'?inspect=1#'+hash,{waitUntil:'domcontentloaded',timeout:90000});
    await page.locator('main:not([hidden])').waitFor({state:'attached',timeout:90000});
    assert.ok((await state()).hosts,'Missing hosts in ?inspect=1. Rebuild the bundle first.');
  }
  const change=async hash=>page.evaluate(h=>{location.hash=h},hash);
  async function talk(id){
    await wait(k=>{
      const {hosts}=window.villageStatus();
      return hosts.talking===k&&hosts.visible===1&&hosts.sites.find(s=>s.id===k).visible;
    },id);
    assert.equal(await page.locator('#host-place').textContent(),sites.find(s=>s.id===id).title);
    assert.equal(await page.locator('#host-story').textContent(),stories[id][2]);
    assert(await page.locator('main').evaluate(e=>e.inert));
    assert(!await visible('#host-greet'));
    const status=await state();
    const site=status.hosts.sites.find(s=>s.id===id);
    assert(site.visible&&Number.isFinite(site.yaw)&&!site.blocked,id+' missing visible host');
    const [x,y,z]=site.position, p=status.character;
    const gap=Math.hypot(p.x-x,p.z-z);
    assert(gap>.72&&gap<3.3&&Math.abs(p.y-y)<.36,id+' entry blocked or floating '+JSON.stringify([gap,p.y-y]));
  }
  async function walking(id){
    await wait(k=>{
      const s=window.villageStatus();
      return s.mode===5&&s.hosts.near===k&&!s.hosts.talking&&!document.querySelector('main').inert;
    },id);
    assert(await visible('#host-greet'));
    assert(!await visible('#host-dialog'));
  }
  async function auditControls(){
    const collisions=await page.evaluate(()=>{
      const errors=[];
      for(const node of document.querySelectorAll('#host-card button:not([hidden])')){
        const rect=node.getBoundingClientRect();
        const target=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
        if(!node.contains(target))errors.push([node.id,target?.id]);
        if(rect.top<0||rect.bottom>innerHeight||rect.left<0||rect.right>innerWidth)errors.push([node.id,'outside']);
      }
      return errors;
    });
    assert.deepEqual(collisions,[]);
  }
  try{
    await lifecycle(browser);
    describe('Idle motion, turning, lazy rig reuse, disposal and input release');
    await start('host-fanzai');
    const initial=await state();
    assert.equal(initial.hosts.total,sites.length);
    const blocked=initial.hosts.sites.filter(h=>h.blocked).map(h=>h.id);
    assert.deepEqual(blocked,[],'No safe standing position at '+blocked.join(', '));
    await talk('fanzai');await auditControls();await shot('desktop');
    describe('All '+sites.length+' sites have unique stories and walkable host positions');
    const startPos=(await state()).character;
    for(const k of ['g','b','v','j','k','h','5','w'])await key(k);
    const after=await state();
    assert.deepEqual(after.character,startPos);
    assert(after.hosts.talking==='fanzai'&&!after.active&&!after.jumping&&!after.gear.open&&after.gear.kind==='none');
    await key('n');
    assert.equal(await page.locator('#host-story').textContent(),stories.fanzai[3]);
    await key('Escape');
    await walking('fanzai');await shot('walking');
    await click('#host-greet');await talk('fanzai');
    await click('#host-close');await walking('fanzai');
    const r=await page.locator('#host-greet').boundingBox();
    await page.mouse.click(r.x+r.width/2,r.y+r.height+65);
    await talk('fanzai');
    await key('Escape');await walking('fanzai');
    await key('n');await talk('fanzai');
    await key('Enter');
    assert.equal((await state()).hosts.page,2);
    await key('Space');await walking('fanzai');
    await key('n');await talk('fanzai');
    await key('Tab');
    assert(await page.evaluate(()=>document.activeElement.closest('#host-dialog')!==null));
    await click('#host-study');
    await wait(()=>window.villageStatus().site==='fanzai'&&window.villageStatus().hosts.visible===0);
    assert(!await visible('#host-dialog'));
    assert(await visible('#tour-host'));
    await click('#tour-host');await talk('fanzai');
    await click('#host-next');await click('#host-next');await walking('fanzai');
    describe('Hotkeys, focus, direct body click, prompt, preview and close');
    await key('g');
    await wait(()=>window.villageStatus().gear.open&&!window.villageStatus().hosts.near);
    await key('n');assert(!(await state()).hosts.talking);
    await key('Escape');await walking('fanzai');
    await key('3');
    await wait(()=>window.villageStatus().gear.kind!=='none'&&!window.villageStatus().hosts.visible);
    await key('n');assert(!(await state()).hosts.talking);
    await key('Escape');await walking('fanzai');
    await key('j');await page.locator('#jump-map').waitFor();
    await wait(()=>!window.villageStatus().hosts.near);
    await key('n');assert(!(await state()).hosts.talking);
    await key('Escape');await walking('fanzai');
    await page.locator('#walker-place').selectOption('bridge');
    await wait(()=>!window.villageStatus().hosts.near);
    await page.locator('#walker-place').selectOption('court');
    await walking('fanzai');
    await change('3-8');
    await wait(()=>window.villageStatus().match===0&&!window.villageStatus().hosts.visible);
    await change('school');
    await wait(()=>window.villageStatus().site==='school');
    assert(!await visible('#tour-host'));
    describe('No prompt over equipment, airdrop map, a distant bridge, a photo or the school');
    for(const site of sites){
      await change('host-'+site.id);
      await talk(site.id);
      if(['gongcang','H01','H12','H15','H18','H22'].includes(site.id))await shot(site.id);
      await key('n');
      assert.equal(await page.locator('#host-story').textContent(),stories[site.id][3]);
      await key('n');await walking(site.id);
      report.sites.push(site.id);
    }
    describe('Every host opens both pages and returns to the correct forecourt');
    await change('host-H01');await talk('H01');
    await change('roof');
    await wait(()=>window.villageStatus().roof&&!window.villageStatus().hosts.talking);
    assert(!await page.locator('main').evaluate(e=>e.inert));
    await change('fly');
    await wait(()=>window.villageStatus().active&&!window.villageStatus().hosts.visible);
    await change('arena');
    await wait(()=>window.villageStatus().duel.active&&!window.villageStatus().hosts.visible);
    await change('host-H04');await key('n');
    const cs=await state();
    assert(cs.duel.active&&!cs.hosts.talking&&!cs.hosts.visible);
    describe('Hash change releases the UI. Roof, flight and combat have no host prompts');
    await page.context().close();
    await start('H10',true);
    await page.locator('#tour-host').tap();await talk('H10');await auditControls();await shot('phone');
    await page.locator('#host-next').tap();
    assert.equal(await page.locator('#host-story').textContent(),stories.H10[3]);
    await page.locator('#host-close').tap();await walking('H10');await shot('phone-walk');
    await page.locator('#host-greet').tap();await talk('H10');
    await page.setViewportSize({width:844,height:390});
    await page.waitForTimeout(300);await auditControls();await shot('landscape');
    await page.locator('#host-study').tap();
    await wait(()=>window.villageStatus().site==='H10');
    await page.locator('#tour-walk').tap();await walking('H10');
    describe('Touch, portrait, landscape, study and walking checked');
    await page.setViewportSize({width:390,height:844});
    for(const site of sites){
      await change('host-'+site.id);
      await talk(site.id);
      await auditControls();
      await page.locator('#host-close').tap();await walking(site.id);
      const hit=await page.locator('#host-greet').evaluate(btn=>{
        const r=btn.getBoundingClientRect();
        return btn.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      });
      assert.ok(hit,'Mobile host prompt unavailable at '+site.id);
      report.phoneSites.push(site.id);
    }
    describe('All '+sites.length+' portrait prompts are visible and tappable');
    assert.deepEqual(errors,[]);
    report.passed=true;
    if(fs.existsSync(output+'/failure.jpg'))fs.unlinkSync(output+'/failure.jpg');
  }catch(e){
    if(page&&!page.isClosed()){
      await shot('failure').catch(()=>{});
      const s=await state().catch(()=>null);
      if(s)console.error('Failed state',JSON.stringify({mode:s.mode,host:s.hosts?.talking,near:s.hosts?.near,site:s.site,gear:s.gear?.kind,at:s.character,inert:await page.locator('main').evaluate(e=>e.inert)}));
    }
    throw e;
  }finally{
    report.errors=errors;
    fs.writeFileSync(output+'/report.json',JSON.stringify(report,null,2)+'\n');
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
