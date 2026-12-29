const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const base = process.argv[2] || require('node:url').pathToFileURL(process.cwd() + '/index.html').href;
const version = base.match(/\/v\/([a-f0-9]+)/)?.[1] || 'local';
(async () => {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const errors = [];
    async function open(hash, mobile, inspect = false) {
      const page = await browser.newPage({
        viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        hasTouch: mobile,
        isMobile: mobile,
      });
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 300));
      });
      const res = await page.goto(base + (inspect ? '?inspect=1' : '') + '#' + hash, {
        timeout: 90000,
        waitUntil: 'domcontentloaded',
      });
      assert.equal(res.status(), 200);
      if (version !== 'local') assert.equal(res.headers()['x-scene-version'], version);
      await page.locator('main').waitFor({ timeout: 80000 });
      return page;
    }
    const shot = async (page, key) => {
      await page.waitForTimeout(410);
      await page.screenshot({ path: 'checks/live-' + version + '-' + key + '.jpg', quality: 90 });
    };
    const layout = async (page, label) => {
      const conflict = await page.evaluate(() => {
        const list = document.querySelectorAll(
          '#arena-look,#arena-view,#arena-reverse,#arena-pause,#arena-leave,#gear-fire,#gear-aim,#gear-toggle,#gear-hunt,#gear-birds,#gear-arena,#scope-rate,#walker-jump,#walker-stick,[data-art],#crouch,#prone,#gear-scale button',
        );
        const hit = [];
        for (const el of list) {
          const r = el.getBoundingClientRect(),
            c = getComputedStyle(el);
          if (!r.width || !r.height || c.visibility !== 'visible' || c.pointerEvents === 'none') continue;
          const cover = document.elementFromPoint(r.left + r.width * 0.5, r.top + r.height * 0.5);
          if (!el.contains(cover))
            hit.push([
              el.id || el.textContent.trim().slice(0, 6),
              cover?.closest('button')?.id || cover?.id || cover?.tagName || 'out',
            ]);
        }
        const life = document.querySelector('#arena-vital');
        if (life && life.getBoundingClientRect().width && getComputedStyle(life).visibility === 'visible') {
          const hp = life.getBoundingClientRect();
          for (const id of ['gear-toggle', 'arena-pause', 'arena-leave', 'arena-view', 'arena-reverse', 'stance-keys']) {
            const button = document.getElementById(id);
            const r = button.getBoundingClientRect();
            if (!r.width || getComputedStyle(button).visibility !== 'visible') continue;
            if (r.left < hp.right && r.right > hp.left && r.top < hp.bottom && r.bottom > hp.top)
              hit.push(['life', id]);
          }
        }
        return hit;
      });
      console.log(label, JSON.stringify(conflict));
      assert.deepEqual(conflict, [], label + ' has overlapping controls');
      return conflict;
    };
    // Exercise the same public URL, without diagnostics, as a visitor
    // starting a match from the village. Do not request pointer lock here.
    let p = await open('roof', false);
    await p.keyboard.press('g');
    await p.locator('#gear-arena').click();
    await p.waitForFunction(() =>
      document.pointerLockElement === document.querySelector('canvas') &&
      document.querySelector('#arena-view').getAttribute('aria-pressed') === 'true');
    await shot(p, 'from-roof');
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.pointerLockElement && document.querySelector('#arena-result').open);
    await p.getByRole('button',{name:'继续游戏',exact:true}).click();
    await p.waitForFunction(() => document.pointerLockElement===document.querySelector('canvas'));
    await p.keyboard.press('Escape');
    await p.locator('#arena-exit').click();
    await p.waitForFunction(() => location.hash === '#roof' && !document.body.classList.contains('in-arena'));
    await shot(p, 'back-on-roof');
    console.log('public URL: automatic first person and lock, pause, relock, return to roof OK');
    await p.close();
    p = await open('arena-16', false);
    await p.locator('#arena-pause').waitFor();
    assert.match(await p.locator('#arena-pause').innerText(), /16\/16/);
    await shot(p, 'direct');
    if (!await p.evaluate(()=>!!document.pointerLockElement)) await p.mouse.click(650, 424);
    await p.waitForFunction(() => document.pointerLockElement === document.querySelector('canvas'));
    await p.keyboard.down('d');
    await p.mouse.click(620, 420, { button: 'right' });
    await p.mouse.down();
    await p.waitForTimeout(650);
    await p.mouse.up();
    await p.keyboard.up('d');
    await p.keyboard.press('p');
    await p.waitForFunction(() => !document.pointerLockElement);
    await shot(p, 'direct-move');
    await p.close();
    p = await open('sky-hunt', true);
    await p.locator('#gear-scope').waitFor();
    await p.locator('#scope-rate').tap();
    assert.equal(await p.locator('#scope-rate').getAttribute('aria-pressed'), 'true');
    await layout(p, 'sky-phone');
    await shot(p, 'sky-phone');
    await p.setViewportSize({ width: 844, height: 390 });
    await layout(p, 'sky-wide');
    await shot(p, 'sky-wide');
    await p.close();
    p = await open('arena', true, true);
    await p.waitForFunction(() => window.villageStatus().duel.remaining === 8);
    const state = () => p.evaluate(() => window.villageStatus());
    const touch = await p.context().newCDPSession(p);
    const send = (type, touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
    const centre = async (sel, id) => {
      const b = await p.locator(sel).boundingBox();
      return { id, x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 };
    };
    const stick = await centre('#walker-stick', 1),
      trigger = await centre('#gear-fire', 2);
    await send('touchStart', [stick]);
    stick.x += 50;
    await send('touchMove', [stick]);
    await p.waitForTimeout(270);
    const before = await state();
    console.log('thumbstick', before.speed);
    await send('touchStart', [stick, trigger]);
    await p.waitForTimeout(730);
    const mid = await state();
    console.log('mobile aiming', mid.speed, mid.gear.aiming, mid.gear.fired);
    await send('touchEnd', [stick]);
    await send('touchEnd', []);
    assert(
      before.running && mid.gear.aiming && mid.gear.fired >= 2 && Math.hypot(mid.speed.x, mid.speed.z) > 2.5,
    );
    await p.waitForTimeout(380);
    const end = await state();
    assert(end.gear.aiming && !end.gear.repeating && Math.hypot(end.speed.x, end.speed.z) < 0.1);
    for (const [width, height] of [
      [390, 844],
      [360, 740],
      [320, 568],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(420);
      await layout(p, 'arena-' + width);
      await shot(p, 'screen-' + width);
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator('#prone').tap();
    await p.waitForFunction(
      () => window.villageStatus().stance === 'prone' && window.villageStatus().duel.active,
    );
    await p.locator('#arena-pause').tap();
    await p.locator('#arena-resume').tap();
    await p.locator('#arena-leave').tap();
    assert(!(await state()).duel.active);
    await p.close();
    console.log('errors', errors);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
