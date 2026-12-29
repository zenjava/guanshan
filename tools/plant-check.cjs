const { chromium } = require('playwright-core');
const assert = require('node:assert').strict;
const fs = require('node:fs'),
  crypto = require('node:crypto'),
  base = process.cwd() + '/checks/plant-library/',
  { sources, packedModels } = JSON.parse(fs.readFileSync(base + 'sources.json'));
for (const item of [...Object.values(sources).flatMap((f) => f.files), ...packedModels]) {
  assert.equal(
    crypto
      .createHash('sha256')
      .update(fs.readFileSync(base + item.file))
      .digest('hex'),
    item.sha256,
  );
}
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await b.newPage({ viewport: { width: 1240, height: 820 } });
    await p.context().setOffline(true);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(require('url').pathToFileURL(base + 'index.html').href);
    await p.evaluate(() =>
      Promise.all(
        [...document.images]
          .filter((i) => i.src)
          .map((i) => {
            i.loading = 'eager';
            return i.decode();
          }),
      ),
    );
    const samples = p.locator('article .sample');
    assert.equal(await samples.count(), 11);
    await p.waitForTimeout(520);
    await p.screenshot({ path: 'checks/plant-library-wide.jpg', quality: 89, fullPage: true });
    for (let i = 0; i < 11; i++) {
      await samples.nth(i).click();
      await p.locator('dialog img').evaluate((i) => i.decode());
      await p.keyboard.press('Escape');
    }
    await p.setViewportSize({ width: 360, height: 780 });
    await p.evaluate(() => scrollTo(0, 0));
    await p.screenshot({ path: 'checks/plant-library-mobile.jpg', quality: 90 });
    console.log(
      'plant samples',
      await samples.count(),
      'width',
      await p.evaluate(() => document.documentElement.scrollWidth),
      errors,
    );
    assert.deepEqual(errors, []);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 360);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
