// Run against an offline build, or supply a version URL to check a web pack.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const base = new URL(process.argv[2] || pathToFileURL('index.html'));
const writeShots = process.argv.includes('--shots');
async function run() {
  const args = ['--enable-gpu', '--enable-unsafe-swiftshader'];
  if (process.platform === 'darwin') args.push('--use-angle=metal');
  const browser = await chromium.launch({ args });
  try {
    const page = await browser.newPage({
      viewport: { width: 1130, height: 770 },
      deviceScaleFactor: 1,
      offline: base.protocol === 'file:',
    });
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', error => {
      console.error(error.message);
      errors.push(error.message);
    });
    page.on('console', m => {
      if (m.type() === 'error') {
        console.error(m.text());
        errors.push(m.text());
      }
    });
    const frame = async (actions, f, name) => {
      const result = await page.evaluate(
        ([actions, f]) => {
          const { ctl } = review;
          for (const cmd of actions) ctl.go(cmd);
          review.frame(f);
          const { face, root } = review.actor;
          const ear = face.parts.ear;
          const lip = face.parts.mouth.groups[0].children[0];
          return {
            visible: root.visible,
            area: ear.material.userData.show.value,
            mouth: lip.morphTargetInfluences[0],
            air: face.parts.nose.groups[0].children[0].morphTargetInfluences[0],
            angle: root.getObjectByName('下颌').rotation.x,
            ear: ear.groups[0].geometry.index.count / 3,
          };
        },
        [actions, f]
      );
      if (writeShots && name) await page.locator('#stage').screenshot({ path: 'checks/' + name + '.jpg', quality: 90 });
      return result;
    };
    await page.goto(new URL('?human=1&inspect=1#features', base).href);
    await page.waitForFunction(() => window.ready && window.review);
    const attached = await frame(['view:耳侧'], 65, 'face-ear');
    assert.equal(attached.ear, 41472);
    assert.ok(attached.visible);
    const solo = await frame(['separate:1', 'view:背面'], 65, 'face-back');
    assert.ok(!solo.visible);
    assert.equal((await frame(['view:正面', 'area:2'], 65, 'face-folds')).area, 2);
    const breathe = await frame(['part:nose', 'view:仰视'], 91, 'face-nose');
    assert.ok(breathe.visible && breathe.air > 0.99 && breathe.area === 0);
    const speak = await frame(['part:mouth'], 278, 'face-lips');
    assert.ok(speak.mouth > 0.7 && speak.angle > 0.08);
    assert.ok(!(await frame(['separate:1'], 278, 'face-oral')).visible);
    await frame(['part:face'], 177, 'face-smile');
    await page.locator('[data-range=open]').fill('70');
    await page.waitForFunction(
      () => Math.abs(review.actor.root.getObjectByName('下颌').rotation.x - 0.115 * 0.7) < 1e-6
    );
    await frame(['clay:1', 'bare'], 0);
    await frame(['features:0'], 0);
    assert.ok(
      await page.evaluate(
        () => !review.app.scene.overrideMaterial && review.actor.face.scalp.visible && review.actor.root.visible
      )
    );
    await page.evaluate(() => {
      location.hash = '#gaze';
    });
    await page.waitForFunction(() => review.ctl.S.view === '面部' && review.state.gaze.mode === 'natural');
    await page.locator('[data-range=gazeLight]').fill('-39');
    await page.waitForFunction(() => review.app.key.position.x < review.app.key.target.position.x);
    const blink = await page.evaluate(() => {
      review.ctl.go('blink');
      return [review.ctl.S.frame, review.ctl.S.playing];
    });
    assert.deepEqual(blink, [135, true]);
    await frame(['light:1', 'view:双眼'], 0);
    const gaze = page.locator('#gaze');
    await gaze.click({ position: { x: 12, y: 18 } });
    await page.waitForFunction(() => review.state.gaze.mode === 'target' && review.actor.stats.neck < -8);
    const startX = await page.evaluate(() => review.state.gaze.targetX);
    await gaze.press('ArrowRight');
    assert.ok(await page.evaluate(before => review.state.gaze.targetX > before, startX));
    const readTarget = async n => {
      await page.locator('[data-range=range]').fill(String(n));
      return page.evaluate(() => {
        review.frame(0);
        const eyes = review.actor.face.eyes;
        const uv = eyes[0].children[1].geometry.attributes.uv;
        return {
          single: ((eyes[0].rotation.y - eyes[1].rotation.y) * 90) / Math.PI,
          pupilUV: uv.getX(8 * 97 + 24),
          rim: uv.getX(22 * 97 + 24),
          neck: review.actor.neck.map(o => o.rotation.y),
        };
      });
    };
    const close = await readTarget(45);
    if (writeShots) await page.screenshot({ path: 'checks/face-near-gaze.jpg', quality: 90 });
    const far = await readTarget(400);
    assert.ok(close.single > 4 && far.single < 0.5);
    assert.ok(close.pupilUV > far.pupilUV && close.rim === far.rim);
    assert.ok(far.neck.every(y => y < 0));
    await frame(['eyeMode:natural', 'view:面部'], 101, 'face-follow');
    await frame(['view:双眼'], 140, 'face-blink');
    await frame([], 272, 'face-down');
    await page.locator('[data-range=closed]').fill('100');
    await page.waitForFunction(() => review.actor.blink === 1);
    await page.locator('#next').click();
    await page.waitForFunction(() => review.actor.blink === 0);
    console.log('鼠标与键盘指定目标、近远会聚、瞳孔、七节颈椎与眨眼恢复通过', { close, far });
    await page.setViewportSize({ width: 390, height: 844 });
    await frame(['features:1', 'part:mouth', 'separate:1'], 278, 'face-mobile');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log('五官试演、耳后、结构高亮、鼻翼、口腔、手动表情及退出恢复通过');
    await page.setViewportSize({ width: 1130, height: 770 });
    await page.goto(new URL('?inspect=1#person', base).href);
    await page.waitForFunction(
      () => window.villageStatus && !document.querySelector('#loading') && villageStatus().human
    );
    assert.equal(await page.evaluate(() => villageStatus().human.earTriangles), 2592);
    await page.locator('#walker-portrait').click();
    await page.waitForFunction(() => villageStatus().human.earTriangles === 41472);
    const air = await page.evaluate(() => villageStatus().human.breath);
    await page.waitForFunction(initial => Math.abs(villageStatus().human.breath - initial) > 0.05, air);
    await page.waitForFunction(() => Math.abs(villageStatus().human.headYaw) > 5);
    const focus = await page.evaluate(() => villageStatus().human);
    assert.ok(Math.abs((focus.gaze[0][0] - focus.gaze[1][0]) / 2 - focus.vergence) < 1e-6);
    if (writeShots) await page.screenshot({ path: 'checks/face-player.jpg', quality: 90 });
    await page.locator('#walker-portrait').click();
    await page.waitForFunction(() => villageStatus().human.earTriangles === 2592);
    assert.deepEqual(errors, []);
    console.log('村庄人物近景、呼吸、跟随镜头与低精度切换通过');
  } finally {
    await browser.close();
  }
}
run().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
