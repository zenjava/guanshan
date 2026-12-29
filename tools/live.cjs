const { chromium } = require('playwright-core');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const url = process.argv[2] || process.env.GUANSHAN_URL || 'http://127.0.0.1:3817/';
const expected = process.argv[3];
(async () => {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1320, height: 760 } });
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.log(e.message.slice(0, 500));
    });
    page.on('console', (m) => {
      if (m.type() === 'error') {
        errors.push(m.text());
        console.log(m.text().slice(0, 440));
      }
    });
    const response = await page.goto(url + '?inspect=1', { timeout: 95000, waitUntil: 'domcontentloaded' });
    const version = response.headers()['x-scene-version'];
    console.log(url, response.status(), version, response.headers()['content-encoding']);
    assert.equal(response.status(), 200);
    const file = await fetch(url, { redirect: 'error' });
    const hash = createHash('sha256');
    for await (const bytes of file.body) hash.update(bytes);
    const sum = hash.digest('hex');
    console.log('sha256', sum);
    assert.equal(version, sum.slice(0, 12));
    if (expected) assert.equal(version, expected);
    await page.locator('main').waitFor({ timeout: 80000 });
    assert.equal(await page.title().then((s) => s.includes('观山村番仔楼')), true);
    const shot = async (suffix) => {
      await page.waitForTimeout(400);
      await page.screenshot({ path: 'checks/live-' + version + '-' + suffix + '.jpg', quality: 90 });
    };
    await shot('desktop');
    await page.locator('#weather').click();
    assert(await page.locator('#climate').isVisible());
    await page.locator('.presets button').nth(1).click();
    await page.locator('#normalDay').click();
    await page.locator('#shutWeather').click();
    await page.locator('nav button').nth(2).click();
    assert.equal(await page.locator('nav button').nth(2).getAttribute('aria-pressed'), 'true');
    await page.locator('#compare').click();
    await page.locator('#next').click();
    await page.locator('#enlarge img').evaluate((el) => el.decode());
    await page.locator('#leave').click();
    await page.setViewportSize({ width: 390, height: 844 });
    await shot('portrait');
    await page.locator('nav button').nth(4).click();
    await page.locator('#stops button').nth(3).click();
    await page.locator('#stops button:nth-child(4)[aria-current=true]').waitFor({ timeout: 11000 });
    await shot('path');
    const scene = async (id, test) => {
      await page.evaluate((key) => {
        location.hash = key;
      }, id);
      await page.waitForFunction(test, null, { timeout: 30000 });
    };
    await scene(
      'sky-hunt',
      () =>
        window.villageStatus().gear.aiming &&
        window.villageStatus().birds.some((b) => b.visible && b.support === 'branch'),
    );
    await page.waitForFunction(() =>
      window.villageStatus().birds.some((b) => b.visible && b.support === 'ground'),
    );
    await page.keyboard.down('Shift');
    assert.equal(await page.locator('#scope-rate').getAttribute('aria-pressed'), 'true');
    await page.keyboard.up('Shift');
    assert.equal(await page.locator('#scope-rate').getAttribute('aria-pressed'), 'false');
    await shot('twig');
    await page.locator('#gear-fire').click();
    await page.waitForFunction(() => window.villageStatus().wildlife.drops.some((d) => d.landed), null, {
      timeout: 25000,
    });
    assert.equal(await page.evaluate(() => window.villageStatus().gear.last.name), '家燕');
    await scene('arena-16', () => window.villageStatus().duel.remaining === 16);
    await require('./arena-free-pointer.cjs')(page);
    await shot('sixteen');
    await page.locator('[data-art="2"]').click();
    await page.waitForFunction(() => window.villageStatus().duel.remaining < 16, null, { timeout: 22000 });
    await page.setViewportSize({ width: 1376, height: 840 });
    await page.locator('#arena-pause').click();
    await page.locator('[data-rivals="8"]').click();
    await page.locator('#arena-ready').click();
    await page.waitForFunction(()=>villageStatus().gear.mouseLook);
    await require('./arena-free-pointer.cjs')(page);
    await page.locator('#gear-aim').click();
    await page.waitForTimeout(576);
    await page.locator('#gear-fire').click();
    await page.waitForFunction(() => window.villageStatus().duel.targets[0]?.hp < 100, null, {
      timeout: 12000,
    });
    await shot('tag');
    await page.keyboard.down('d');
    await page.waitForFunction(
      () => Math.hypot(window.villageStatus().speed.x, window.villageStatus().speed.z) > 3.4,
      null,
      { timeout: 6000 },
    );
    await page.keyboard.up('d');
    await page.waitForFunction(
      () => Math.hypot(window.villageStatus().speed.x, window.villageStatus().speed.z) < 0.03,
    );
    await page.keyboard.press('p');
    await page.waitForFunction(() => window.villageStatus().gear.mouseLook, null, { timeout: 6000 });
    await page.keyboard.press('p');
    await page.waitForFunction(() => !window.villageStatus().gear.mouseLook);
    await page.locator('#arena-leave').click();
    await scene('H19', () => window.villageStatus().site === 'H19');
    await shot('stone-house');
    await page.locator('#tour-walk').click();
    await page.keyboard.down('w');
    await page.waitForFunction(
      () => window.villageStatus().gates.some((g) => g.id === 'H19' && g.t > 0.96),
      null,
      { timeout: 11000 },
    );
    await page.keyboard.up('w');
    await shot('doors');
    console.log(
      'Both perches, scope fine adjustment, lateral movement, pointer lock + release, H19 doors OK',
    );
    assert.deepEqual(errors, []);
    console.log(
      'Live page, weather, gallery, photos, desktop and portrait walk, swallow, 16 NPCs, sword arts and hit, heritage OK',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
