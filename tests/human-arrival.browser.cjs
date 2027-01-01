// Run after npm run build:web. Hold the real character pack while the world
// loads; a lightweight replacement must never be the first accepted frame.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { once } = require('node:events');
const { chromium } = require('playwright-core');
const host = require('../tools/host.cjs');
const root = path.resolve('checks/web');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const manifest = JSON.parse(html.match(/<script[^>]*id="human-assets"[^>]*>(.+?)<\/script>/)[1]);
const human = manifest.body[0];
const server = http.createServer((req, res) => {
  if (req.url.split('?')[0] !== '/') return host(req, res, root);
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(html);
});

async function run() {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ args: ['--enable-gpu', '--use-angle=metal', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1120, height: 760 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(85000);
    await page.addInitScript(() => {
      const observed = (window.entrance = { first: [], missing: 0, failures: 0 });
      window.addEventListener('guanshan:failed', () => observed.failures++);
      window.addEventListener('guanshan:ready', () => {
        let count = 0;
        function sample() {
          const h = window.villageStatus?.().human;
          if (!h) observed.missing++;
          observed.first.push(h?.id ?? null);
          if (++count < 8) requestAnimationFrame(sample);
        }
        sample();
      });
    });
    let pending,
      attempts = 0;
    const wait = new Promise(resolve => (pending = resolve));
    const requested = page.waitForRequest(req => new URL(req.url()).pathname === human);
    await page.route('**' + human, async route => {
      attempts++;
      await wait;
      await route.continue();
    });
    try {
      await page.goto(base + '/?inspect=1#person', { waitUntil: 'domcontentloaded' });
      await requested;
      await page.waitForFunction(
        () =>
          document.querySelector('#loading')?.dataset.awaiting === 'human' || entrance.first.length || entrance.failures
      );
      const exposure = await page.evaluate(() => [
        !!document.querySelector('#loading'),
        document.querySelector('main').hidden,
        entrance.first.length,
      ]);
      assert.deepEqual(exposure, [true, true, 0], 'The village was exposed before the skin pack was released');
    } finally {
      pending();
    }
    await page.waitForFunction(() => entrance.first.length === 8);
    assert.equal(attempts, 1);
    const first = await page.evaluate(() => entrance);
    assert.deepEqual(first.first, Array(8).fill(3));
    await page.locator('#walker-portrait').click();
    for (const [id, model] of [
      ['thor', 5],
      ['wukong', 4],
      ['default', 3],
      ['zoro', 6],
    ]) {
      await page.selectOption('#walker-avatar', id);
      await page.waitForFunction(model => villageStatus().human?.id === model, model);
    }
    assert.equal(attempts, 1, 'Changing clothes fetched an additional body pack');
    await page.unroute('**' + human);
    let failures = 0;
    await page.route('**' + human, route =>
      ++failures <= 3 ? route.fulfill({ status: 503, body: 'unavailable' }) : route.continue()
    );
    await page.goto(base + '/?inspect=1&recover=1#portrait', { waitUntil: 'domcontentloaded' });
    await page.locator('#loading[data-awaiting="retry"] .gs-retry').waitFor();
    assert.equal(failures, 3);
    assert.equal(await page.evaluate(() => entrance.first.length), 0);
    await page.locator('.gs-retry').click();
    await page.waitForFunction(() => entrance.first.length === 8);
    const recovered = await page.evaluate(() => entrance);
    assert.equal(failures, 4);
    assert.equal(recovered.failures, 0);
    assert.equal(recovered.missing, 0);
    failures = 0;
    await page.goto(base + '/?human=1&inspect=1#eyes', { waitUntil: 'domcontentloaded' });
    await page.locator('#loading[data-awaiting="retry"] .gs-retry').waitFor();
    assert.equal(failures, 3);
    await page.locator('.gs-retry').click();
    await page.waitForFunction(() => window.ready && window.review);
    assert.equal(failures, 4);
    assert.deepEqual(errors, []);
    console.log(
      'First 8 frames',
      first.first.join(' '),
      'switches 4, body fetch 1, retry recovered on request',
      failures
    );
  } finally {
    await browser.close();
  }
}
run()
  .catch(e => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.close());
