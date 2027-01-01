const { chromium } = require('playwright-core');
const { pathToFileURL } = require('url');
const assert = require('node:assert/strict');
const errors = [];
// Sample the full walk independently of the browser's animation speed.
function checkWalk() {
  const code = require('esbuild').buildSync({
    entryPoints: ['src/world/terrain/application/land.js'],
    platform: 'node',
    bundle: true,
    write: false,
  }).outputFiles[0].text;
  const m = { exports: {} };
  new Function('module', 'require', code)(m, require);
  const { walkingPose, stages } = m.exports;
  let last;
  for (let i = 0; i < stages.at(-1); i += 0.05) {
    const [p, v] = walkingPose(i);
    assert(Number.isFinite(p.length() + v.length()));
    if (last) assert(p.distanceTo(last) < 0.1);
    assert(!(Math.abs(p.x) < 8.84 && Math.abs(p.z) < 8.84), 'In main building at ' + i);
    assert(!(p.x > -14.9 && p.x < -10 && Math.abs(p.z - 1.1) < 7.5), 'In annex at ' + i);
    last = p;
  }
}
checkWalk();
(async () => {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    await page.context().setOffline(true);
    page.on('console', (m) => {
      if (m.type() === 'error') {
        console.log(m.text().slice(0, 1300));
        errors.push(m.text());
      }
    });
    page.on('pageerror', (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    require('fs').mkdirSync('checks', { recursive: true });
    await page.goto(pathToFileURL(process.cwd() + (process.argv.includes('baseline')?'/checks/171befe5c4a2.html':'/index.html')).href+'?inspect=1');
    const el = (s) => page.locator(s),
      click = async (s) => {
        if (s === '#tour-open' && await el('#scene-open').count()) await el('#scene-open').click();
        await el(s).click({ timeout: 12000 });
        if (s === '#arena-ready' || s === '#arena-resume') {
          await page.waitForFunction(()=>villageStatus().gear.mouseLook);
          await require('./tools/arena-free-pointer.cjs')(page);
        }
      };
    await el('main').waitFor({ timeout: 55000 });
    const wait = async () => page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
    const shot = async (name) => {
      await wait();
      await page.screenshot({
        path: name === 'preview' ? 'preview.jpg' : 'checks/' + name + '.jpg',
        quality: 93,
      });
    };
    const mode = async (i) => {
      await page.locator('nav button').nth(i).click();
      await wait();
      assert.equal(await page.locator('nav button').nth(i).getAttribute('aria-pressed'), 'true');
    };
    const drag = async (a, b, x, y) => {
      await page.mouse.move(a, b);
      await page.mouse.down();
      await page.mouse.move(x, y, { steps: 6 });
      await page.mouse.up();
      await wait();
    };
    const state=()=>page.evaluate(()=>window.villageStatus());
    async function advance(t=.4){
      await page.evaluate(length=>new Promise(resolve=>{
        const end=window.villageStatus().time+length;
        const cb=()=>window.villageStatus().time>=end?resolve():requestAnimationFrame(cb);
        requestAnimationFrame(cb);
      }),t)
    }
    async function go(id){
      const baseline=process.argv.includes('baseline');
      if (id==='arena' && !baseline) id='arena-8';
      const match=/^arena(?:-(8|12|16))?$/.exec(id);
      const duel=match && (await state()).duel;
      if(duel?.active){
        if(!duel.mode)await page.evaluate(()=>document.querySelector('#arena-pause').click());
        const count=match[1]||8;
        if(baseline){
          await click('[data-rivals="'+count+'"]');
          await el('#arena-ready').click();
        }else{
          await click('#arena-options');
          const size='#match-lobby [data-n="'+count+'"]';
          await click(size);
          assert.equal(await el(size).getAttribute('aria-pressed'),'true');
          await click('#match-lobby .match-start');
          await page.waitForFunction(()=>villageStatus().gear.mouseLook);
        }
      }else await page.evaluate(id=>{
        if(location.hash==='#'+id)dispatchEvent(new HashChangeEvent('hashchange'));
        else location.hash=id;
      },id);
      await wait();await wait();
      if (match && !process.argv.includes('control') && !baseline)
        await require('./tools/arena-free-pointer.cjs')(page);
    }
    if(process.argv.includes('shortcuts')){
      const press=key=>page.keyboard.press(key);
      const settings=async()=>{
        await click('#scene-open');
        await click('#shortcut-tab');
      };
      const mapKey=page.getByRole('button',{name:/^空投地图，当前/});
      const atlasKey=page.getByRole('button',{name:/^山河图，当前/});
      await press('Backquote');
      await el('#scene-menu').waitFor();
      assert.equal(await el('#scene-list [data-scene="arena"]').isVisible(),true);
      await press('Escape');
      await el('#scene-menu').waitFor({state:'hidden'});
      await settings();
      await mapKey.click();
      await press('KeyW');
      assert.match(await el('#shortcut-status').textContent(),/已绑定.*前进/);
      await press('Comma');
      assert.equal(await mapKey.textContent(),',');
      await atlasKey.click();
      await press('Digit7');
      await click('#scene-close');
      await press('KeyJ');
      assert.equal(await el('#jump-map').isVisible(),false);
      await press('Comma');
      await el('#jump-map').waitFor();
      await press('Comma');
      await el('#jump-map').waitFor({state:'hidden'});
      await press('Digit7');
      await el('#shanhe-map').waitFor();
      await press('Escape');
      await el('#shanhe-map').waitFor({state:'hidden'});
      await page.reload();
      await el('main').waitFor({timeout:55000});
      await settings();
      assert.equal(await mapKey.textContent(),',');
      assert.equal(await atlasKey.textContent(),'7');
      await click('#shortcut-reset');
      assert.equal(await mapKey.textContent(),'J');
      assert.equal(await atlasKey.textContent(),'未设置');
      assert.deepEqual(errors,[]);
      console.log('场景入口、改键、冲突、持久化和恢复默认通过');
      return;
    }
    if(process.argv.includes('locomotion')){
      await require('./tools/locomotion-checks.cjs')({page});
      assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes('control')){
      await require('./tools/combat-control.cjs')({page,go,state,click,shot,advance});
      assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes('mobility')){
      const checks=require('./tools/mobility.cjs');
      await checks({page,go,state,click,shot,advance,baseline:process.argv.includes('baseline')});
      assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes('gates')){
      const fs=require('fs');fs.mkdirSync('checks/gates',{recursive:true});
      for(const id of ['H19','H01','H12','H04','H05','H11','H21','H22']){
        await go(id);await advance(.27);await click('#tour-study');await advance(.4);
        await shot('gates/'+id+'-closed');
        await click('#tour-walk');await advance(.36);
        const start=await state(),door=start.gates.find(d=>d.id===id);
        assert(door&&!door.open);
        const measure=await page.evaluate(id=>new Promise(ok=>{
          const k=()=>window.villageStatus(),from=k(),p=from.character;
          let rows=[];
          window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w'}));
          function sample(){
            const q=k(),t=q.time-from.time,d=Math.hypot(q.character.x-p.x,q.character.z-p.z);
            const a=q.gates.find(d=>d.id===id);
            rows.push([+t.toFixed(3),+d.toFixed(3),a?.t,q.character.y]);
            if(t>7.4||d>7.63){
              window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w'}));
              ok(rows);
            }else requestAnimationFrame(sample);
          }requestAnimationFrame(sample);
        }),id);
        const end=measure.at(-1),open=measure.filter(q=>q[2]>.96)?.[0];
        console.log('Entry',id,open?.[1],end[1]);
        fs.writeFileSync('checks/gates/'+id+'.json',JSON.stringify(measure));
        await advance(.32);await shot('gates/'+id+'-inside');
        if(!open||end[1]<6.7||open[1]>4.16)errors.push(id+' gate blocked');
      }
      assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes('round')){
      const log=async label=>{const p=await state(),m=p.duel;
        console.log(label,m.total,m.hp,m.age.toFixed(2),m.remaining,m.mode,m.fire,m.art);return m};
      await go('arena-16');await advance(.35);
      await page.setViewportSize({width:390,height:844});
      const death=await page.waitForFunction(()=>window.villageStatus().duel.mode==='loss',null,{timeout:90000});
      await advance(1.34);let s=await log('idle');assert.equal(s.hp,0);
      await shot('arena/end');assert(await el('#arena-result').isVisible());
      await go('arena-8');await advance(.39);
      s=await log('retry');assert.equal(s.hp,100);assert.equal(s.remaining,8);
      await page.setViewportSize({width:1260,height:720});
      await page.keyboard.press('5');
      const result=await page.evaluate(()=>new Promise(ok=>{
       const start=window.villageStatus().time;
       const list=[];
       const frame=()=>{
        const p=window.villageStatus(),m=p.duel;
        if(m.mode||m.intermission>0||p.time-start>47){ok(list);return}
        const candidates=m.targets.filter(t=>t.hp>0&&t.visible);
        const byDist=t=>Math.hypot(t.position[0]-p.character.x,t.position[2]-p.character.z);
        const near=candidates.sort((a,b)=>byDist(a)-byDist(b))[0];
        if(near){
         const dx=near.position[0]-p.character.x,dz=near.position[2]-p.character.z;
         const delta=Math.atan2(dx,dz)-p.viewYaw;
         const ang=Math.atan2(Math.sin(delta),Math.cos(delta));
         const c=document.querySelector('canvas');
         const send=(type,x)=>c.dispatchEvent(new PointerEvent(type,{pointerType:'mouse',pointerId:1,buttons:1,button:0,bubbles:true,clientX:x,clientY:285}));
         if(Math.abs(ang)>.06){send('pointerdown',312);send('pointermove',312-ang/.0056);send('pointerup',312-ang/.0056)}
         const which=byDist(near)<3.5&&!m.cooldown[0]?1:!m.cooldown[1]?2:!m.cooldown[2]?3:0;
         if(which){document.querySelector('[data-art="'+which+'"]').click()}
        }
        if(!list.length||p.time-list.at(-1)[0]>2)list.push([p.time,m.remaining,m.hp,m.art,candidates.length]);
        requestAnimationFrame(frame);
       };frame();
      }));
      console.log('route',result.slice(-4));await advance(.38);s=await log('wave cleared');
      assert(s.active && !s.mode && s.wave===1 && s.intermission>0 && s.hp>0 && s.remaining===0);
      await shot('arena/finish');
      const beforeWave=await state();
      await click('#arena-pause');await page.waitForTimeout(230);
      const countdown=(await state()).duel.intermission;
      await page.waitForTimeout(500);assert.equal((await state()).duel.intermission,countdown);
      await click('#arena-resume');
      await page.waitForFunction(()=>window.villageStatus().duel.wave===2,null,{timeout:30000});
      const nextWave=await state();
      const next=await log('wave 2');
      assert(next.active && !next.mode && next.remaining===8 && next.hp>=s.hp && next.age>s.age);
      assert.equal(nextWave.gear.kind,beforeWave.gear.kind);
      assert.deepEqual(nextWave.character,beforeWave.character);
      assert.deepEqual(nextWave.gear.ammo,beforeWave.gear.ammo);
      assert(nextWave.duel.targets.every(t=>Math.hypot(t.position[0]-nextWave.character.x,t.position[2]-nextWave.character.z)>=12));
      assert(!(await el('#arena-result').isVisible()));
      await shot('arena/second-wave');
      await page.waitForFunction(count=>window.villageStatus().duel.fire>count,next.fire,{timeout:40000});
      await click('#arena-leave');await advance(.24);assert(!(await state()).duel.active);
      assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes('arena')){
     require('fs').mkdirSync('checks/arena',{recursive:true});
     const shotD=n=>shot('arena/'+n);
     const key=code=>page.keyboard.press(code);
     const report=async step=>{const p=await state(),s=p.duel;
       console.log(step,[s.active,s.hp,s.remaining,s.mode,s.shots,s.fire,...s.art],p.character,p.gear.kind,p.gear.last?.name,p.gear.last?.hit,s.targets.filter(q=>q.hp!==100).map(q=>[q.name,q.hp]));return p};
     // The opening rifle and scope both sight red-0 straight down the centre
     // lane. Let a passing patrol clear the line before the single test shot.
     const clearLane=()=>page.waitForFunction(()=>{
       const {duel,gear,character}=villageStatus();
       return duel.people.every(({position:[x,,z],kind,downAt,speed=0,heading=0})=>{
         if(downAt!==null || (kind!=='masked' && gear.kind!=='sniper'))return true;
         if(z>=character.z || z<=duel.targets[0].position[2])return true;
         const now=x-character.x, ahead=now+Math.sin(heading)*speed*.45;
         return now*ahead>0 && Math.min(Math.abs(now),Math.abs(ahead))>.45;
       });
     },null,{timeout:10000});
     // #arena opens the map chooser, whose simulation clock stays paused.
     await go('arena-8');await advance(.42);
     let p=await report('start');assert(p.duel.active&&p.duel.remaining===8);await shotD('field');
     await click('#gear-aim');await advance(.41);await shotD('aim');await clearLane();
     await click('#gear-fire');await advance(.57);p=await report('shot');console.log('first shot',p.gear.last,p.eye,p.facing);assert.equal(p.gear.last?.target,'red-0');assert.equal(p.duel.targets[0].hp,52);
     await shotD('tags');await key('5');await advance(.28);await shotD('sword');
     await key('q');await advance(.079);await shotD('slash');
     await advance(.65);await key('e');await advance(.16);await shotD('fan');
     await advance(.75);p=await report('swords');
     // Seven Swords can turn toward a nearby masked patrol. Face the opposite
     // red flank before casting Sky Sword, using the actual free mouse cursor.
     const {width,height}=page.viewportSize();
     await page.mouse.move(width/2,height/2);
     const {duel,character,viewYaw}=await state();
     const patrol=duel.people.find(a=>a.kind==='masked'&&a.downAt===null&&
       Math.hypot(a.position[0]-character.x,a.position[2]-character.z)<23);
     // The classic spawn faces -Z. Aim 55 degrees off centre so the patrol
     // on the other side is outside the 52-degree auto-target half-angle.
     const side=patrol && patrol.position[0]<character.x?-1:1;
     const yaw=Math.PI+side*55*Math.PI/180;
     const delta=Math.atan2(Math.sin(yaw-viewYaw),Math.cos(yaw-viewYaw));
     const sensitivity=Number(await el('#arena-sensitivity').inputValue())/100;
     await page.mouse.move(width/2-delta/(.0056*sensitivity),height/2);
     assert(Math.cos((await state()).viewYaw-yaw)>.999,'Free cursor did not turn to the red flank');
     await key('x');await advance(.35);await shotD('sky');
     await advance(.46);await shotD('sky2');await advance(.75);p=await report('land');
     assert(p.duel.remaining<8&&p.duel.art.every(n=>n>0));
     await page.waitForFunction(()=>window.villageStatus().duel.hp<100,null,{timeout:40000});await shotD('hurt');await report('hp');
     await click('#arena-pause');await page.waitForTimeout(340);await shotD('pause');
     const paused=await state();await page.waitForTimeout(320);assert.equal(paused.duel.age,(await state()).duel.age);
     await go('arena-16');await advance(.42);p=await report('16');assert(p.duel.remaining===16&&p.duel.hp===100);
     await shotD('crowd');await page.setViewportSize({width:390,height:844});await shotD('phone');await click('#gear-toggle');await shotD('bag');
     await click('[data-gear=sword]');await advance(.35);await click('[data-art="3"]');await advance(.19);await shotD('phone-blade');await advance(1.3);p=await report('phone finisher');assert.equal(p.duel.art[2],1);
     await page.setViewportSize({width:844,height:390});await shotD('wide');await click('#arena-leave');await advance(.36);p=await report('exit');assert(!p.duel.active);
     await page.setViewportSize({width:1366,height:768});await go('arena-12');await advance(.26);p=await report('12');assert(p.duel.remaining===12);
     await key('4');await click('#gear-aim');await advance(.55);await shotD('scope');await clearLane();await click('#gear-fire');await advance(.57);p=await report('scoped');console.log('scoped',p.gear.last,p.eye,p.facing);assert.equal(p.gear.last?.target,'red-0');assert.equal(p.duel.targets[0].hp,0);await shotD('sniper-impact');
     await click('#gear-aim');await advance(.32);
     await key('g');await advance(.12);await shotD('fullpack');await key('Escape');
     await el('#arena-resume').waitFor({state:'visible'});await click('#arena-resume');await advance(.19);
     console.log('errors',errors);assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes('huntplay')){
     const fs=require('fs');
     fs.mkdirSync('checks/game',{recursive:true});
     const capture=async()=>page.evaluate(()=>{
       window.snapshots={};
       const cn=document.querySelector('canvas'),log=window.snapshots;
       const snap=name=>{
         if(log[name])return;
         const cvs=document.createElement('canvas');
         cvs.width=900;cvs.height=506;cvs.getContext('2d').drawImage(cn,0,0,cvs.width,cvs.height);
         log[name]=cvs.toDataURL('image/jpeg',.94).split(',')[1];
       };
       window.probe=true;
       const frame=()=>{
          if(!window.probe)return;
          const p=window.villageStatus();
          const bolt=p.gear.projectiles[0];
          if(bolt&&bolt.distance>2&&bolt.distance<12)snap('bolt');
          if(p.wildlife.splashes>0)snap('burst');
          if(p.wildlife.falling)snap('fall');
          if(p.wildlife.drops.some(q=>q.landed))snap('rest');
          requestAnimationFrame(frame);
       };requestAnimationFrame(frame);
     });
     const save=async(label)=>{
       const shots=await page.evaluate(()=>{window.probe=false;return window.snapshots});
       console.log(label,Object.keys(shots));for(const [key,val] of Object.entries(shots))fs.writeFileSync('checks/game/'+label+'-'+key+'.jpg',Buffer.from(val,'base64'));
     };
     const run=()=>page.evaluate(()=>new Promise((ok,no)=>{
       const emit=(type,key)=>window.dispatchEvent(new KeyboardEvent(type,{code:key,key:key==='KeyW'?'w':' ',bubbles:true}));
       const before=window.villageStatus();let down=true;
       emit('keydown','KeyW');emit('keydown','Space');
       const loop=()=>{
         const p=window.villageStatus(),drop=p.wildlife.drops[0],pos=p.character;
         if(!drop||p.time-before.time>14){emit('keyup','Space');emit('keyup','KeyW');return no(Error('No drop in walking range '+JSON.stringify([pos,drop])))}
         const d=Math.hypot(drop.point[0]-pos.x,drop.point[2]-pos.z);
         if(d<5.3&&down){emit('keyup','Space');down=false}
         if(d<1.65){
           emit('keyup','KeyW');emit('keyup','Space');return ok(p.character);
         }
         requestAnimationFrame(loop);
       };requestAnimationFrame(loop);
     }));
     await go('hunt');await page.keyboard.press('3');await click('#gear-aim');await advance(.52);
     await capture();await click('#gear-fire');await advance(1.56);await save('boar');
     let p=await state();console.log('ground hit',p.gear.last,p.wildlife.drops);
     assert(p.gear.last?.hit&&p.wildlife.drops[0].landed&&p.wildlife.stains>0);
     await page.keyboard.press('0');await advance(.36);await shot('game/guide');
     await run();await advance(.4);await shot('game/pick');assert(await el('#game-pick').isVisible());
     await page.keyboard.press('f');await advance(.21);p=await state();assert.equal(p.wildlife.meat,4);assert(!p.wildlife.drops.length);
     await page.keyboard.press('g');await shot('game/inventory');await page.keyboard.press('Escape');
     for(const t of [.97,1.16,1.38,.73,1.66,1.93,2.18]){
       await capture();
       await page.evaluate(t=>new Promise(ok=>{
         if(location.hash==='#sky-hunt')dispatchEvent(new HashChangeEvent('hashchange'));else location.hash='sky-hunt';
         const start=window.villageStatus().time;
         const loop=()=>{
           if(window.villageStatus().time-start>=t){
             document.getElementById('gear-fire').click();return ok();
           }
           requestAnimationFrame(loop);
         };requestAnimationFrame(loop);
       }),t);
       await advance(1.85);p=await state();
       console.log('bird attempt',t,p.gear.fired,p.gear.last?.name,p.wildlife.drops[0]?.point);
       if(p.gear.last?.name==='家燕'&&p.gear.last?.hit){await save('bird');break}
       await page.evaluate(()=>{window.probe=false});await advance(.08);
       await page.keyboard.press('t');
     }
     assert.equal(p.gear.last?.name,'家燕');
     await page.keyboard.press('0');await advance(.5);await shot('game/locator');
     console.log('bird fall',p.gear.last,p.wildlife.drops);await run();await advance(.14);
     await page.setViewportSize({width:390,height:844});await shot('game/near-bird');await click('#game-pick');
     await advance(.15);p=await state();assert.equal(p.wildlife.meat,5);assert(!p.wildlife.drops.length);assert(!errors.length);
     console.log('success',p.wildlife.meat,p.wildlife.score);return;
    }
    if(process.argv.includes('scope')){

     const log=async(label)=>{const p=await state(); console.log(label,'fov,aim,dir,shots',p.fov,p.gear.aiming,p.viewYaw,p.pitch,p.gear.fired);return p};
     await page.keyboard.press('g');await advance(.3);await click('#gear-birds');await advance(.65);
     let p=await log('initial');console.log('branch',p.birds.filter(q=>q.visible).map(q=>[q.id,q.support,q.position]));
     assert.equal(p.gear.kind,'sniper');assert(p.gear.aiming);
     await shot('release/sky-hunt');
     await page.keyboard.down('Shift');
     assert.equal(await el('#scope-rate').getAttribute('aria-pressed'),'true');
     await drag(508,390,608,390);await advance(.12);
     await page.keyboard.up('Shift');assert.equal(await el('#scope-rate').getAttribute('aria-pressed'),'false');
     let fine=await state();
     const units=(p.viewYaw-fine.viewYaw)*Math.cos(p.pitch)*768/(2*Math.tan(p.fov*Math.PI/360));
     console.log('precision Shift 100px',units);
     assert(Math.abs(units-36)<.5);
     await click('#scope-rate');await drag(608,390,508,390);await advance(.12);
     await click('#scope-rate');fine=await state();assert(Math.abs(p.viewYaw-fine.viewYaw)<.00008);
     p=fine;
     assert(p.birds.some(b=>b.visible&&b.perched&&b.support==='branch'));
     assert(p.birds.some(b=>b.visible&&b.perched&&b.support==='ground'));
     assert(p.birds.some(b=>b.visible&&b.flying));
     await page.mouse.move(500,372);await page.mouse.down();
     const slow=await page.evaluate(async()=>{
       const canvas=document.getElementById('world')||document.querySelector('canvas');
       const pulse=()=>new Promise(requestAnimationFrame);
       const p=window.villageStatus(), rate=2*Math.tan(p.fov*Math.PI/360)/innerHeight;
       let start=500;const history=[],now=[];
       const read=()=>{const q=window.villageStatus();history.push((p.viewYaw-q.viewYaw)*Math.cos(q.pitch)/rate);now.push(performance.now())};
       for(let i=0;i<44;i++){
         if(i<28)canvas.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',buttons:1,pointerId:1,clientX:start+=.5,clientY:372}));
         await pulse();read();
       }
       return {history,now}
     }).catch(()=>null);

     await page.mouse.up();await advance(.22);
     if(slow){
       const d=slow.history.map((x,i)=>x-(slow.history[i-1]||0));
       console.log('precision',slow.history.slice(0,6),slow.history.at(-1),'backsteps',d.filter(x=>x<-.01).length,'fps',43000/(slow.now.at(-1)-slow.now[0]));
       require('fs').writeFileSync('checks/arena/scope-movement.json',JSON.stringify(slow));
       assert(Math.abs(14-slow.history.at(-1))<.28);assert(d.every(x=>x>=-.012));
     }
     p=await state();
     await page.mouse.move(385,345);await wait();let q=await log('no drag');assert.equal(q.viewYaw,p.viewYaw);
     await drag(385,345,686,318);q=await log('drag');
     const rate=2*Math.tan(p.fov*Math.PI/360)/768;
     assert(Math.abs((p.viewYaw-q.viewYaw)*Math.cos(p.pitch)/301/rate-1)<.075);
     assert(Math.abs((p.pitch-q.pitch)/27/rate-1)<.05);assert.equal(q.gear.fired,0);
     await page.mouse.wheel(0,-143);await advance(.61);p=await log('wheel');assert(p.fov<q.fov-1.5);
     await click('#gear-scale button:first-child');await advance(.59);q=await log('button');assert(q.fov>p.fov+.8);
     await page.mouse.move(605,323);await page.mouse.down({button:'right'});await page.mouse.move(681,280);await page.mouse.up({button:'right'});
     p=await log('right');assert(p.gear.aiming&&p.pitch<q.pitch);
     await page.mouse.move(572,299);await page.mouse.down();await page.mouse.move(1365,300);await advance(.2);
     q=await state();await advance(.45);await page.mouse.up();p=await log('edge');assert(p.viewYaw<q.viewYaw-.2);
     await page.mouse.click(672,304);await advance(.3);q=await log('shot');assert.equal(q.gear.fired,1);
     await page.mouse.click(680,320,{button:'right'});await advance(.38);
     assert(!(await state()).gear.aiming);
     await page.setViewportSize({width:375,height:812});await go('sky-hunt');await advance(.42);await shot('release/mobscope');p=await state();
     const cdp=await page.context().newCDPSession(page);
     const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
     await touch('touchStart',[[164,340]]);await touch('touchMove',[[230,220]]);await touch('touchEnd',[]);
     await advance(.24);q=await log('touch');assert(q.pitch<p.pitch-.025&&q.viewYaw<p.viewYaw-.011);assert.equal(p.gear.fired,q.gear.fired);
     await touch('touchStart',[[119,344],[214,357]]);await touch('touchMove',[[73,331],[261,365]]);await touch('touchEnd',[]);await advance(.6);p=await log('pinch');assert(p.fov<q.fov-3);
     assert.deepEqual(errors,[]);return
    }
    if(process.argv.includes('courts')||process.argv.includes('guide-check')){
      const fs=require('fs');fs.mkdirSync('checks/tour',{recursive:true});
      await page.setViewportSize({width:1120,height:690});
      await shot('tour/welcome');
      await click('#tour-open');await shot('tour/guide');
      const ids=await el('#tour-options button').evaluateAll(bs=>bs.map(b=>b.dataset.id));
      console.log('Sites',ids.join(' '));assert.equal(ids.length,23);
      await click('#tour-options [data-id=H01]');await wait();
      assert.equal((await state()).site,'H01');
      await click('#tour-info');await el('#tour-zoom img').evaluate(el=>el.decode());await shot('tour/proof');await click('#tour-zoom');
      await el('#light img').evaluate(el=>el.decode());await shot('tour/actual');await page.keyboard.press('Escape');await click('#tour-info');
      if(process.argv.includes('courts')){
        for(const id of ids){
          await go(id);
          assert.equal((await state()).site,id);
          await shot('tour/'+id);
          await click('#tour-study');await shot('tour/'+id+'-close');
          if(await el('#tour-info').textContent()==='实拍'){
            await click('#tour-info');await el('#tour-zoom img').evaluate(el=>el.decode());
          }
          await el('#tour-walk').evaluate(b=>b.click());await wait();
          const p=await state();
          assert.equal(p.mode,5);assert(Number.isFinite(p.character.y));
          console.log('walk',id,p.character.y.toFixed(2),p.ground.toFixed(2));
          await shot('tour/'+id+'-walk');
        }
      }
      for(const id of ['hill-courts','school','court-ground','swallow','pheasant','tea','pine','ivy','animals','hunt','clouds']){
        await go(id);await advance(.45);await shot('tour/'+id);
      }
      await page.setViewportSize({width:390,height:844});await go('H06');
      await shot('tour/phone-H06');await click('#tour-info');await shot('tour/phone-info');
      await click('#tour-open');await shot('tour/phone-list');
      await click('#tour-tabs button:nth-child(2)');await shot('tour/phone-extra');
      await click('#tour-options [data-id="hunt"]');await advance(.5);await shot('tour/phone-hunt');
      console.log('tour-complete',errors);assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes('complete')){
      require('fs').mkdirSync('checks/release',{recursive:true});
      const key=async k=>{await page.keyboard.press(k);await wait()};
      await go('gongcang');await click('#tour-walk');await advance(.65);await shot('release/old-neighbor');
      let p=await state();console.log('Gongcang',p.character,p.ground);
      assert(Math.abs(p.character.y-8.003)<.18);
      for(const id of ['H06','H17','pine','animals']){await go(id);await advance(.3);await shot('release/'+id)}
      await key('j');await click('#jump-houses');await shot('release/map');
      await el('#jump-labels [data-plot=H01]').click();await shot('release/selection');
      await click('#jump-view');await wait();assert.equal((await state()).site,'H01');
      await click('#tour-walk');await advance(.5);p=await state();assert.equal(p.mode,5);
      await key('l');assert((await state()).locked);
      await page.keyboard.down('a');await advance(.45);await page.keyboard.up('a');
      p=await state();assert(Math.abs(Math.sin(p.heading-p.viewYaw))<.06);
      await key('c');await advance(.65);assert.equal((await state()).stance,'crouch');await shot('release/crouch');
      await key('z');await advance(.84);assert.equal((await state()).stance,'prone');await shot('release/prone');
      await click('#prone');await advance(.5);assert.equal((await state()).stance,'stand');
      await key('v');await advance(2.1);p=await state();assert(p.active);
      assert(Math.cos(p.heading-p.viewYaw)>.999);
      await key('v');await page.waitForFunction(()=>!window.villageStatus().active,null,{timeout:35000});await advance(.62);
      p=await state();console.log('View lock and landing',p.character,p.locked);
      assert(p.locked);await key('l');assert(!(await state()).locked);
      await key('g');await shot('release/gear');
      await click('[data-gear=rifle]');await advance(.45);assert.equal((await state()).gear.kind,'rifle');
      await key('g');await click('#gear-hunt');await advance(1.1);await shot('release/aim');
      p=await state();assert(p.gear.aiming&&p.wildlife.nearCamp);await click('#gear-fire');await advance(.51);await shot('release/result');
      p=await state();console.log('shot',p.gear.last,p.gear.score,p.sound.lastAction);assert(p.gear.last?.hit);assert.equal(p.gear.score,1);assert.equal(p.sound.lastAction,'rifle');
      await key('4');await click('#gear-aim');await advance(.79);p=await state();
      console.log('scope',p.fov,p.gear.kind);assert(p.fov<14);await shot('release/marksman');await key('0');
      await page.setViewportSize({width:320,height:568});await shot('release/tiny');
      await click('#tour-open');await shot('release/tiny-tour');await click('#tour-options [data-id=H10]');await shot('release/tiny-house');
      await click('#tour-walk');await advance(.34);await shot('release/tiny-walker');await click('#jump-open');await click('#jump-houses');await shot('release/tiny-map');await click('#jump-close');
      assert.deepEqual(errors,[]);console.log('Integrated scene OK');return;
    }
    if(process.argv.includes('transition')){
      await page.setViewportSize({width:1088,height:660});
      const suffix=process.argv.includes('before')?'before':'after';
      const all=await page.evaluate(async()=>{
        const logs=[],pt=()=>window.villageStatus();
        const step=()=>new Promise(r=>requestAnimationFrame(r));
        const keys=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true}));
        let last=await step();
        const log=async (label,t=.35,n=4)=>{
          const start=pt().time;let i=0;
          while(pt().time-start<t||i<n){
            let time=await step(),p=pt();
            logs.push({label,i:i++,dt:+(time-last).toFixed(2),fov:p.fov,eye:p.eye,pos:p.character,angle:p.heading,active:p.active,mode:p.mode,speed:p.flying.speed,frame:p.frame});
            last=time;if(i>300)break;
          }
        };
        await log('initial',.4,5);document.querySelector('#fly').click();
        await log('fly',2.05,14);
        keys('KeyW',true);await log('W',.88,6);keys('KeyD',true);await log('turn',.77,6);
        keys('KeyD',false);keys('KeyW',false);await log('float',1.2,7);
        document.querySelector('#fly').click();
        await log('land',.1,4);let n=0;while(pt().active&&n++<50)await log('land',.28,2);
        await log('walk',.73,8);
        document.querySelector('#fly').click();
        await log('again',1.45,11);
        document.querySelector('#fly').click();
        n=0;while(pt().active&&n++<40)await log('land2',.2,2);
        await log('walk2',.55,10);
        keys('Space',true);await log('run',1.7,13);keys('Space',false);
        return logs;
      });
      const fs=require('fs');fs.writeFileSync('checks/transitions-'+suffix+'.json',JSON.stringify(all));
      const dist=(a,b)=>Math.hypot(...['x','y','z'].map(k=>a[k]-b[k]));
      all.forEach((v,i)=>{let last=all[i-1]||v;v.cam=dist(v.eye,last.eye);v.avatar=dist(v.pos,last.pos);v.zoom=Math.abs(v.fov-last.fov);});
      const quantile=(a,f)=>a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*f)];
      for(const label of new Set(all.map(a=>a.label))){
        const a=all.filter(r=>r.label===label);
        console.log(label,a.length,'median/p95/max ms',...[.5,.95,1].map(t=>quantile(a.map(r=>r.dt),t)),'cam/move/fov',...['cam','avatar','zoom'].map(k=>quantile(a.map(r=>r[k]),1).toFixed(3)));
      }
      for(let i=1;i<all.length;i++)if(all[i].active!==all[i-1].active){
        const p=all[i];console.log('switch',p.label,p.dt,p.cam.toFixed(3),p.avatar.toFixed(3),p.zoom.toFixed(3));
      }
      assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes('climatetest')){
      const status=()=>page.evaluate(()=>window.villageStatus());
      const until=fn=>page.waitForFunction(fn,null,{timeout:85000});
      await page.setViewportSize({width:936,height:576});
      await shot('climate-default');
      await click('#audio');await until(()=>window.villageStatus().sound.ready);
      let s=await status();console.log('audio',s.sound);assert.equal(s.sound.loops,5);assert.equal(s.sound.context,'running');
      await shot('audio');await click('#mute');assert((await status()).sound.muted);
      await page.keyboard.press('u');assert(!(await status()).sound.muted);
      await click('#sound-close');await click('#weather');await click('#watchClouds');await shot('aim-clouds');
      await click('#weather');
      await page.evaluate(()=>{window.strikes=[];window.addEventListener('guanshan-lightning',e=>window.strikes.push({...e.detail,t:window.villageStatus().sound.time}))});
      await click('.presets button:nth-child(4)');await shot('thunder-panel');
      await click('#shutWeather');
      await until(()=>window.villageStatus().sound.counter>0);
      await shot('thunder-sky');
      const events=await page.evaluate(()=>window.strikes);
      s=await status();console.log('strike',events,s.sound);
      assert(Math.abs(s.sound.lastThunder-events[0].t-events[0].delay)<.08);
      await until(()=>window.villageStatus().sound.time>window.villageStatus().sound.lastThunder+.23);
      await shot('after-strike');
      await click('#weather');await click('#normalDay');await click('#shutWeather');
      await mode(5);
      await el('#walker-places select').selectOption('lane');
      await page.keyboard.down('Space');await until(()=>window.villageStatus().sound.steps>=3);await page.keyboard.up('Space');
      console.log('steps', (await status()).sound);
      await page.setViewportSize({width:390,height:844});await shot('climate-phone');await click('#audio');await shot('audio-phone');
      await click('#sound-close');await click('#weather');await click('.presets button:nth-child(4)');await shot('thunder-phone');
      assert(!errors.length);return;
    }
    if(process.argv.includes('velocity')){
      await page.setViewportSize({width:824,height:512});
      await page.evaluate(()=>location.hash='roof-flight');await wait();
      const read=()=>page.evaluate(()=>window.villageStatus());
      const frames=async n=>page.evaluate(async n=>{while(n-->0)await new Promise(requestAnimationFrame)},n);
      await page.waitForFunction(()=>window.villageStatus().flying.age>1,null,{timeout:50000});
      await page.keyboard.down('Shift');
      let last=await read(),max=0,prior=0,k=0;
      const report=[];
      while(k++<540&&last.flying.age<23){
       await frames(3);const next=await read(),f=next.flying;
       const delta=Math.hypot(f.x-last.flying.x,f.z-last.flying.z);
       max=Math.max(max,f.speed*3.6);
       assert(f.speed*3.6<=800.0001);assert(delta<225*(f.age-last.flying.age+.001));
       if(f.age>prior+1){report.push([+f.age.toFixed(1),Math.round(f.speed*3.6),Math.round(f.y),Math.round(f.z)]);prior=f.age}
       last=next;
       if(max>=799.5)break;
      }
      await shot('flight-800');
      console.log('Actual world speed',max,report);
      await page.keyboard.up('Shift');
      const slow=await read();
      await frames(11);const slow2=await read();
      console.log('Coasting',slow.flying.speed,slow2.flying.speed);
      assert(slow2.flying.speed<slow.flying.speed);
      await mode(0);await click('#compare');await el('#angles').selectOption('28');await shot('pairing');
      await el('#angles').selectOption('4');await click('#relate');await shot('select-house');
      await click('#houseMarks button:nth-child(1)');
      assert.equal(await el('#angles').inputValue(),'30');await shot('by-house');
      await click('#leave');await click('#weather');await click('#watchClouds');await shot('wind-clouds');
      await page.setViewportSize({width:375,height:720});await click('#weather');await shot('phone-check');
      assert(await el('#climate').isVisible());assert(!errors.length);assert(max>=799.5);return;
    }
    if(process.argv.includes('roofs')){
     await page.setViewportSize({width:888,height:530});
     const next=async(n=1)=>page.evaluate(async n=>{while(n-->0)await new Promise(requestAnimationFrame);return window.villageStatus()},n);
     const change=async k=>{await page.evaluate(k=>{location.hash=k},k);return next(3)};
     const until=async fn=>{await page.waitForFunction(fn,null,{timeout:80000});return next()};
     const s=await change('roof');
     console.log('roof start',s.character,s.under,s.roof,s.roofStats);
     assert(s.roof&&s.under);await shot('rooftop');
     await page.keyboard.press('v');await until(()=>window.villageStatus().flying.age>1.9);
     let a=await next();console.log('flight start',a.flying);await shot('roof-flight');
     await page.keyboard.down('q');
     let b=await until(()=>!window.villageStatus().active);await page.keyboard.up('q');
     console.log('Q lands',b.roof,b.character);
     assert(b.roof&&Math.hypot(b.character.x-a.flying.x,b.character.z-a.flying.z)<.2);
     await shot('roof-release');
     await page.keyboard.press('k');const j=await next();
     console.log('K',j.jumping,j.character.y);
     assert(j.jumping);await shot('roof-jump');
     b=await until(()=>!window.villageStatus().jumping);assert(b.roof);
     await page.keyboard.press('v');await until(()=>window.villageStatus().flying.age>1.5);
     a=await page.evaluate(()=>{const a=window.villageStatus();document.querySelector('#fly').click();return a});
     b=await until(()=>!window.villageStatus().active);console.log('V lands',b.character);
     assert(Math.hypot(b.character.x-a.flying.x,b.character.z-a.flying.z)<.0002&&b.roof);
     await page.keyboard.press('v');
     await page.keyboard.down('Space');await until(()=>window.villageStatus().flying.age>3.4);await page.keyboard.up('Space');
     await page.keyboard.down('w');await until(()=>window.villageStatus().flying.speed>10);
     const cruise=await next();
     await page.keyboard.down('Shift');await until(()=>window.villageStatus().flying.speed>31);
     const dash=await next();await shot('accelerate');await page.keyboard.up('Shift');await page.keyboard.up('w');
     const drift=await next();
     console.log('speed',cruise.flying.speed,dash.flying.speed,drift.flying.speed,'fov',cruise.fov,dash.fov);
     assert(dash.flying.speed>30&&drift.flying.speed>12);
     await mode(0);await click('#jump-open');await click('#jump-origin');await page.mouse.click(444,265);await shot('map-roof');
     console.log('marker',await el('#jump-readout').textContent());await click('#jump-go');b=await next(3);assert(b.roof);
     console.log('roof from map',b.character,b.under);
     assert.equal(errors.length,0);return;
    }
    if(process.argv.includes('character-flight')){
      await go('person');
      for (const [avatar, sword] of [['yang',false],['default',true],['thor',false],['zoro',true],['wukong',false]]) {
        await el('#walker-avatar').selectOption(avatar);
        await page.keyboard.press('v');
        await page.waitForFunction(()=>villageStatus().active && villageStatus().flying.age > .3);
        const airborne = await state();
        assert(airborne.character.y > airborne.ground);
        assert.equal(airborne.flying.swordVisible, sword, avatar);
        assert.equal(airborne.flying.cloudVisible, avatar === 'wukong');
        if (avatar === 'wukong') {
          await page.keyboard.down('Shift');
          await page.keyboard.press('Space');
          await page.keyboard.up('Shift');
          await page.waitForFunction(()=>villageStatus().realm.layer === 'sky' && villageStatus().realm.phase === 'ascent');
          assert.equal((await state()).flying.swordVisible, false);
          await page.waitForFunction(()=>villageStatus().realm.phase === 'walk');
          await page.keyboard.press('v');
          await page.waitForFunction(()=>villageStatus().realm.phase === 'hover');
          assert.equal((await state()).flying.swordVisible, false);
          await page.keyboard.press('v');
          await page.waitForFunction(()=>!villageStatus().realm.active && villageStatus().active);
          assert.equal((await state()).flying.swordVisible, false);
        }
        await click('#fly');
        const landed = await state();
        assert(!landed.active && !landed.flying.swordVisible && !landed.flying.cloudVisible, avatar);
        if (avatar === 'yang') {
          await click('#scene-open');
          await click('#atlas-open');
          await click('.aw-pins [data-go="putuo"]');
          const direct = await state();
          assert(direct.active && direct.flying.direct && !direct.flying.swordVisible);
          await page.waitForFunction(()=>!villageStatus().active);
        }
        if (avatar === 'default') {
          await page.keyboard.press('i');
          await click('[data-goto="nimbus"]');
          await page.waitForFunction(()=>villageStatus().flying.cloudVisible);
          assert.equal((await state()).flying.swordVisible, false);
          await click('#fly');
          await page.keyboard.press('v');
          await page.waitForFunction(()=>villageStatus().flying.swordVisible);
          await click('#fly');
        }
        console.log(avatar, avatar === 'wukong' ? '筋斗云' : sword ? '御剑' : '直接飞行', '起降通过');
      }
      assert.deepEqual(errors,[]);
      return;
    }
    if(process.argv.includes('flight')){
     await page.setViewportSize({width:1140,height:710});
     const frames=async n=>page.evaluate(async n=>{while(n-->0)await new Promise(requestAnimationFrame)},n);
     await mode(5);await shot('beforeflight');await click('#fly');
     await frames(13);await shot('flying-up');
     assert.equal(await el('#fly').getAttribute('aria-pressed'),'true');
     const atStart=await el('#flight-height').textContent();
     await page.keyboard.down('Space');await frames(17);await page.keyboard.up('Space');
     await shot('flying-high');
     const high=await el('#flight-height').textContent();
     console.log('Hover, ascend:',atStart,high);
     assert(parseInt(high)>parseInt(atStart));
     await drag(430,320,89,341);await shot('flying-profile');
     await drag(330,319,641,296);
     await page.keyboard.down('w');await frames(17);await shot('flying-ahead');await page.keyboard.up('w');
     console.log('W:',await el('#flight-height').textContent());
     await page.keyboard.down('q');await frames(11);await page.keyboard.up('q');await shot('flying-descend');
     await page.keyboard.press('v');await el('#fly[aria-pressed="false"]').waitFor({timeout:27000});await shot('flying-land');
     await click('#home');await page.setViewportSize({width:390,height:844});await click('#fly');await frames(11);
     await shot('flying-mobile');
     await page.locator('#flight-control button').nth(0).hover();await page.mouse.down();await frames(7);await page.mouse.up();await shot('flying-mobile-up');
     await click('#fly');await el('#fly[aria-pressed="false"]').waitFor({timeout:27000});
     await shot('flying-mobile-down');
     assert.equal(errors.length,0);console.log('takeoff, ascent, flight, descent, landing, mobile flight ok');return;
    }
    if(process.argv.includes('movement')){
      await page.setViewportSize({width:1080,height:680});
      await wait();await mode(5);
      await shot('man');
      await click('#walker-portrait');await shot('portrait-detail');
      await click('#walker-portrait');
      await el('#walker-places select').selectOption('lane');
      await shot('holding-idle');
      await page.keyboard.down('Space');
      for(let i=0;i<6;i++)await shot('holding-'+i);
      await page.keyboard.up('Space');await shot('stopped');
      await click('#jump-open');await el('#jump-map').waitFor();
      await shot('choose');
      await page.mouse.click(648,345);await shot('choice');
      await click('#jump-go');await shot('landed');
      assert(!await el('#jump-map').isVisible());
      await page.keyboard.press('j');await click('#jump-all');await shot('choose-world');
      await page.mouse.click(423,254);await shot('choice-world');await click('#jump-go');
      await shot('landed-world');
      assert(!await el('#jump-map').isVisible());
      await page.keyboard.down('Space');await wait();await wait();await page.keyboard.up('Space');
      await shot('landed-world-running');
      await page.setViewportSize({width:390,height:844});
      await click('#jump-open');await click('#jump-origin');
      await shot('mobile-jump');
      await page.mouse.click(143,416);await click('#jump-go');await shot('mobile-landing');
      await click('#home');await shot('mobile-man');
      assert.equal(errors.length,0);console.log('map drop, run, portrait OK');return;
    }
    if(process.argv.includes('terrain')){
      await shot('summit-start');await page.keyboard.press('m');await shot('summit');
      await page.mouse.move(680,382);await page.mouse.wheel(0,-760);await shot('summit-near');
      await page.mouse.wheel(0,-620);await shot('summit-down');
      await mode(0);await click('#compare');
      for(let k of [4,0,5,6,8,9,10,14,24,27]){
        await el('#angles').selectOption(String(k));await shot('summit-'+k);
      }
      assert.equal(errors.length,0);console.log('terrain and current photo views ok');return;
    }
    if(process.argv.includes('focus')){
      await shot('zoom-start');
      await page.mouse.move(357,324);
      await page.mouse.wheel(0,-460);
      await shot('zoom-at');
      await page.mouse.wheel(0,460);
      await shot('zoom-back');
      await page.mouse.dblclick(357,324);await shot('zoom-centre');
      await click('#home');await click('#compare');
      await el('#angles').selectOption('8');
      await shot('zoom-leaf');
      await page.mouse.move(494,299);
      await page.mouse.wheel(0,-650);await shot('zoom-leaf-in');
      await page.mouse.dblclick(494,299);await shot('zoom-leaf-lock');
      await click('#home');
      await mode(5);await shot('person');
      await page.keyboard.down('w');await wait();await wait();await page.keyboard.up('w');
      await shot('person-step');
      const choice=el('#walker-places select');
      for(let k of ['upper','stairs','bridge','rear','lane']){
         await choice.selectOption(k);await shot('person-'+k);
      }
      await click('#home');
      await page.setViewportSize({width:390,height:844});await shot('person-mobile');
      let stick=await el('#walker-stick').boundingBox();
      await drag(stick.x+stick.width*.5,stick.y+stick.height*.5,stick.x+stick.width*.54,stick.y-22);await shot('person-mobile-step');
      await mode(0);await shot('focused-mobile-home');
      assert.equal(errors.length,0);console.log('focus and walk OK');return;
    }
    if(process.argv.includes('wind')){
      const frames=(n)=>page.evaluate(async(n)=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame)},n);
      const slider=(s,v)=>el(s).evaluate((b,x)=>{b.value=x;b.dispatchEvent(new Event('input',{bubbles:true}))},String(v));
      await page.setViewportSize({width:1000,height:630});
      await click('#weather');
      await shot('controlsWind');
      // Measurements use only the GL layer, excluding UI and compression artifacts.
      const probe=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
        const c=document.querySelector('canvas'),x=document.createElement('canvas');
        x.width=c.width;x.height=c.height;
        const ctx=x.getContext('2d',{willReadFrequently:true});ctx.drawImage(c,0,0);
        const d=ctx.getImageData(0,0,x.width,x.height).data;
        let tiles=[];
        if(window.lastBytes){
          for(let v=0;v<6;v++){
            let row=[];
            for(let u=0;u<10;u++){
              let hit=0;for(let y=Math.floor(v*x.height/6);y<Math.floor((v+1)*x.height/6);y++)
              for(let i=Math.floor(u*x.width/10);i<Math.floor((u+1)*x.width/10);i++){
                let j=(x.width*y+i)*4;
                if(Math.abs(d[j+1]-window.lastBytes[j+1])>8)hit++;
              }
              row.push(hit)
            }
            tiles.push(row);
          }
        }
        window.lastBytes=d;
        resolve(tiles)
      })));
      for(let v of [0,2.2,7]){
        await slider('#breeze',v);
        await frames(2);
        await probe();await frames(5);
        const data=await probe();console.log('wind',v,JSON.stringify(data));
      }
      await slider('#timeOfDay',8);
      await frames(11);await shot('sunrise');
      await slider('#timeOfDay',16.25);
      await frames(11);await shot('sunset');
      await el('.presets button').nth(1).click();
      await frames(9);await shot('cloudy');
      await el('.presets button').nth(2).click();await frames(11);
      await shot('rain');
      await click('#normalDay');
      await click('#shutWeather');
      await frames(11);
      assert.equal(errors.length,0);
      return;
    }
    if(process.argv.includes('study')){
       await shot('study');
       await click('#compare');
       const keys=process.argv.slice(3);
       for(let i of keys.length?keys:['8','9','10','11','12','13','14','15','16','17','18']){
         await el('#angles').selectOption(i);await el('#enlarge img').evaluate(m=>m.decode());await shot('study-'+i);
       }
       assert.equal(errors.length,0);return;
    }
    if(process.argv.includes('look')){
      await shot('draft');
      for(let i of [1,2,3,4]){await mode(i);await shot('draft-'+i)}
      await click('#compare');
      for(let i of [0,1,2,4,6,7]){
        await el('#angles').selectOption(String(i));await shot('draftp-'+i);
      }
      assert.equal(errors.length,0);
      return
    }
    await shot('preview');
    for (let i = 1; i <= 4; i++) {
      await mode(i);
      await shot('view-' + i);
    }
    await mode(0);
    if (process.argv.includes('ui')) {
      for (let i = 0; i < 3; i++) {
        await el('.pin').nth(i).click();
        assert(await el('dialog:has(#visit)').isVisible());
        await click('#visit');
        await shot('detail-' + i);
        await mode(0);
      }
      await click('#auto');
      assert.equal(await el('#auto').getAttribute('aria-pressed'), 'true');
      const marker = await el('.pin').nth(1).boundingBox();
      await drag(marker.x + 20, marker.y + 20, 330, 340);
      assert.equal(await el('#auto').getAttribute('aria-pressed'), 'false');
      await shot('reverse');
      await click('#home');
      await click('#auto');
      await drag(775, 427, 330, 463);
      assert.equal(await el('#auto').getAttribute('aria-pressed'), 'false');
      await click('#home');
      await click('#plus');
      await click('#minus');
      await page.mouse.wheel(0, -200);
      await click('#home');
      await click('#info');
      await page.keyboard.press('Escape');
      await click('#hide');
      assert(!(await el('main').isVisible()));
      await click('#restore');
      await click('#full');
      await page.waitForFunction(() => !!document.fullscreenElement);
      await page.keyboard.press('f');
      await page.waitForFunction(() => !document.fullscreenElement);
      await mode(1);
      await page.keyboard.down('w');
      await page.waitForTimeout(850);
      await page.keyboard.up('w');
      await shot('moved');
      await click('#forward');
      await click('#back');
      await click('#auto');
      await click('#auto');
      await mode(0);
    }
    if (process.argv.includes('ui') || process.argv.includes('photos')) {
      await mode(4);
      await click('#forward');
      await click('#auto');
      await page.waitForTimeout(950);
      await click('#auto');
      await shot('on-path');
      for (let i = 0; i < 7; i++) {
        const stop = el('#stops button').nth(i);
        await stop.click();
        await wait();
        await el('#stops button[aria-current=true]').nth(0).waitFor();
        assert.equal(await stop.getAttribute('aria-current'), 'true');
        await shot('leg-' + i);
      }
      await click('#compare');
      const count=await page.locator('#angles option').count();assert(count>=27);
      for (let i = 0; i < count; i++) {
        await el('#enlarge img').evaluate((im) => im.decode());
        assert.equal(await el('#angles').inputValue(), String(i));
        await shot('photo-' + i);
        if (!i) {
          await click('#enlarge');
          assert(await el('#light').isVisible());
          await page.keyboard.press('Escape');
          assert(!(await el('#light').isVisible()));
        }
        await click('#next');
      }
      await click('#prev');
      assert.equal(await el('#angles').inputValue(), String(count-1));
      await el('#angles').selectOption('4');
      await click('#home');
      assert.equal(await el('#angles').inputValue(), '4');
      await click('#leave');
      assert(!(await el('#match').isVisible()));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await shot('portrait');
    for (let i = 1; i <= 4; i++) {
      await mode(i);
      await shot('portrait-' + i);
    }
    await click('#compare');
    await shot('mobile-match');
    await click('#next');
    await click('#leave');
    assert.equal(errors.length, 0);
    console.log('Offline scene and controls OK');
  } finally {
    await browser.close();
  }
})();
