// Build index.html first. The default run stays offline. A version URL can
// also be supplied to exercise the split web bundles against the same checks.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const base = new URL(process.argv[2] || pathToFileURL('index.html'));
const frame = page =>
  page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
async function run() {
  const args = ['--enable-gpu', '--enable-unsafe-swiftshader'];
  if (process.platform === 'darwin') args.push('--use-angle=metal');
  const browser = await chromium.launch({ args });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 730 }, deviceScaleFactor: 1 });
    if (base.protocol === 'file:') await ctx.setOffline(true);
    const errors = [];
    ctx.on('page', p => {
      p.on('pageerror', e => errors.push(e.message));
      p.on('console', msg => {
        if (msg.type() === 'error') errors.push(msg.text().slice(0, 240));
      });
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(90000);
    const go = async route => {
      console.log('打开', route);
      const url = new URL(route, base);
      const res = await page.goto(url.href, { waitUntil: 'domcontentloaded' });
      assert.ok(res.ok());
      if (url.searchParams.has('human')) await page.waitForFunction(() => window.ready && window.review);
      else
        await page.waitForFunction(
          () => window.villageStatus && !document.querySelector('#loading') && villageStatus().human
        );
    };
    await go('?human=1&inspect=1#eyes');
    console.log('逐一检查眼球与身体动画');
    const roles = await page.evaluate(() => {
      const stats = [];
      const r = window.review;
      if (r.ctl.S.end !== 480 || r.state.gaze.mode !== 'natural') throw Error('Default eight-second gaze missing');
      const sample = f => {
        r.frame(f);
        const { eyes } = r.actor.face;
        return {
          x: ((eyes[0].rotation.y + eyes[1].rotation.y) * 90) / Math.PI,
          convergence: ((eyes[0].rotation.y - eyes[1].rotation.y) * 90) / Math.PI,
          yaw: r.actor.stats.neck,
          blink: r.actor.blink,
          gap: eyes[0].userData.state.eyelids.value.x - eyes[1].userData.state.eyelids.value.x,
        };
      };
      const lead = sample(67),
        follow = sample(101),
        near = sample(280);
      if (!(lead.x < -20 && Math.abs(lead.yaw) < 1 && follow.yaw < -12 && near.convergence > 3))
        throw Error('Gaze did not lead the neck or converge ' + JSON.stringify({ lead, follow, near }));
      if (!(sample(140).blink > 0.98 && Math.abs(sample(137).gap) > 0.1)) throw Error('Asynchronous lids');
      // Exercise the established four-second eye study at its original frames as well.
      r.ctl.go('eyeMode:sequence');
      for (const id of [0, 3, 4, 5, 6, 9, 10, 11]) {
        r.ctl.go('person:' + id);
        r.ctl.go('view:双眼');
        r.frame(31);
        const a = r.actor,
          eyes = a.face.eyes;
        const left = eyes[0].rotation.y;
        r.frame(78);
        const moves = left * eyes[0].rotation.y < 0;
        r.ctl.go('view:眼球分层');
        r.frame(0);
        const layers = document.querySelectorAll('.eyeTag').length;
        r.ctl.go('view:面部');
        r.frame(199);
        const closes = a.blink > 0.9 && a.root.visible;
        r.frame(0);
        if (!moves || !closes || layers !== 3 || a.blink !== 0 || a.bones.length !== 71)
          throw Error('Eye or joint regression on ' + id);
        r.ctl.go('eyeMode:natural');
        if (!(sample(67).x < -20 && sample(178).x > 5 && sample(140).blink > 0.98))
          throw Error('Natural gaze regression on ' + id);
        r.ctl.go('eyeMode:sequence');
        stats.push(id);
      }
      r.ctl.go('eyeMode:natural');
      r.ctl.go('tab:3');
      r.ctl.go('weather:2');
      r.frame(90);
      if (r.hair.geo.instanceCount !== 100000 || r.hair.object.material.uniforms.wet.value < 0.8)
        throw Error('Hair or rain');
      r.ctl.go('tab:4');
      r.ctl.go('grip:2');
      r.frame(85);
      const skin = r.actor.skin.geometry.attributes.position.array;
      const fist = skin.slice();
      r.ctl.go('grip:0');
      r.frame(85);
      if (!skin.some((x, i) => Math.abs(fist[i] - x) > 0.012)) throw Error('Skin did not follow the fingers');
      r.ctl.go('tab:5');
      r.ctl.go('speed:0.25');
      r.frame(11);
      r.ctl.go('view:侧面');
      if (r.ctl.S.frame !== 11 || r.ctl.S.speed !== 0.25) throw Error('View change reset playback');
      return stats;
    });
    assert.equal(roles.length, 8);
    console.log('角色检查完成', roles.length);
    await page.locator('#next').click();
    assert.equal(await page.locator('#scrub').inputValue(), '12');
    await page.setViewportSize({ width: 390, height: 844 });
    await frame(page);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await go('?human=1&inspect=1&figure=0#cast');
    assert.equal(await page.evaluate(() => window.review.actor.id), 0);
    assert.equal(await page.locator('.portraits img').count(), 5);
    await page.locator('[data-act="breeze:2"]').click();
    await frame(page);
    assert.ok(await page.evaluate(() => review.hair.object.material.uniforms.wet.value > 0.8));
    await page.locator('[data-act="person:6"]').click();
    await page.locator('#side [data-act="tab:6"]').click();
    await page.locator('[data-act="exercise:guard"]').click();
    assert.equal(
      await page.evaluate(() => {
        review.frame(80);
        return review.actor.weapon.children[0]?.name;
      }),
      '白鞘弯刀'
    );
    await go('?inspect=1#person');
    await page.locator('#walker-portrait').click();
    for (const [id, figure] of [
      ['yang', 0],
      ['wukong', 4],
      ['thor', 5],
      ['zoro', 6],
      ['default', 3],
    ]) {
      console.log('切换', id);
      await page.selectOption('#walker-avatar', id);
      await page.waitForFunction(n => villageStatus().human?.id === n, figure);
      const link = page.locator('#character-studio');
      assert.ok(await link.isVisible());
      assert.equal(new URL(await link.getAttribute('href'), base).searchParams.get('figure'), String(figure));
      const state = await page.evaluate(() => villageStatus().human);
      assert.ok(state.near);
      assert.equal(state.strands, id === 'wukong' ? 0 : 100000);
      if (id === 'wukong') {
        await page.selectOption('#walker-animal', 'tiger');
        await page.waitForFunction(() => !villageStatus().human);
        await page.selectOption('#walker-animal', '');
        await page.waitForFunction(() => villageStatus().human?.id === 4);
      }
    }
    await page.locator('#walker-portrait').click();
    console.log('奔跑');
    await page.keyboard.down('Space');
    await page.waitForFunction(() => villageStatus().human.swing > 0.7);
    await page.keyboard.up('Space');
    await page.setViewportSize({ width: 1100, height: 730 });
    await go('?inspect=1&hour=12#arena-heaven-1000');
    const d = await page.evaluate(() => villageStatus().duel);
    assert.equal(d.participants, 1000);
    assert.equal(d.targets.filter(a => a.type === 'deity').length, 15);
    assert.ok(d.targets.some(t => t.name.startsWith('镇门天将')));
    assert.equal(d.guards.instanced.reduce((n, k) => n + k, 0) + d.guards.detailed.length, d.guards.visible);
    for (const first of [true, false, true]) {
      if ((await page.evaluate(() => villageStatus().human.first)) !== first) await page.keyboard.press('v');
      await page.waitForFunction(v => villageStatus().human.first === v, first);
      const status = await page.evaluate(() => villageStatus());
      assert.equal(status.duel.view, first ? 'first' : 'third');
      assert.equal(status.human.strands, first ? 0 : 100000);
    }
    assert.deepEqual(errors, []);
    console.log('人物试演、八套造型、风雨、手部与跑姿、变身和天庭千人局视角检查通过');
  } finally {
    await browser.close();
  }
}
run().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
