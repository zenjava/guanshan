const assert = require('node:assert/strict');

module.exports = async function locomotion({ page }) {
  const entry = new URL(page.url());
  const status = () => page.evaluate(() => villageStatus());
  const select = async route => {
    entry.searchParams.set('locomotion', route);
    entry.hash = route;
    await page.goto(entry.href);
    await page.waitForFunction(() => typeof window.villageStatus === 'function');
  };
  const wait = (match, args) => page.waitForFunction(match, args, { timeout: 45000 });
  const press = key => page.keyboard.press(key);
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

  async function actions({ label, read, jumpKey = 'k', buttons, move = 'w' }) {
    const snapshot = async () => read(await status());
    const clock = async duration => {
      const end = (await status()).time + duration;
      await wait(t => villageStatus().time >= t, end);
    };
    const click = key => page.locator(buttons[key]).click();
    await (buttons ? click('crouch') : press('c'));
    await clock(.28);
    assert.equal((await snapshot()).stance, 'crouch', label);
    await (buttons ? click('prone') : press('z'));
    await clock(.64);
    const before = await snapshot();
    assert.equal(before.stance, 'prone', label);
    await page.keyboard.down(move);
    await clock(.77);
    await page.keyboard.up(move);
    const crawl = await snapshot();
    assert.equal(crawl.stance, 'prone', label);
    assert(distance(crawl.position, before.position) > .13, label + ' crawl');
    await (buttons ? click('leap') : press(jumpKey));
    const start = (await status()).time;
    let peak = 0, flying = false;
    do {
      const current = await snapshot();
      flying ||= current.jumping;
      peak = Math.max(peak, current.position[1] - crawl.position[1]);
      if (flying && !current.jumping) break;
      await clock(.03);
    } while ((await status()).time < start + 2);
    assert(flying && peak > .23, label + ' jump height ' + peak.toFixed(2));
    assert.equal((await snapshot()).stance, 'stand', label);
    console.log(label, 'crawl', distance(crawl.position, before.position).toFixed(2),
      'jump', peak.toFixed(2));
  }

  const walker = s => ({ ...s, position: [s.character.x, s.character.y, s.character.z] });
  await select('person');
  await wait(() => villageStatus().mode === 5);
  await actions({ label: '村庄', read: walker });

  await select('arena-12');
  await wait(() => villageStatus().duel.active);
  await actions({ label: '地面对战', read: walker, move: 's' });

  await page.setViewportSize({ width: 390, height: 844 });
  await select('cave');
  await wait(() => villageStatus().cave?.active);
  const selectors = (base, attr) => Object.fromEntries(
    ['crouch','prone','leap'].map(key => [key, `${base} [${attr}="${key}"]`]),
  );
  await actions({ label: '岩洞', read: s => s.cave, buttons: selectors('#cavern-hud', 'data-cv') });

  await select('basketball');
  await page.locator('#basketball [data-act=practice]').click();
  await wait(() => villageStatus().basketball?.phase === 'live');
  await actions({ label: '篮球', buttons: selectors('#basketball', 'data-play'), read: s => ({
    stance: s.basketball.stance, jumping: s.basketball.jump, position: s.basketball.player,
  }) });
  assert.notEqual((await status()).basketball.ball, 'free', '篮球动作后保有球权');

  await select('island');
  await wait(() => villageStatus().realm?.phase === 'walk');
  const sky = s => ({ stance: s.realm.stance, jumping: s.realm.jumping,
    position: [s.realm.position.x, s.realm.position.y + s.realm.jumpHeight, s.realm.position.z] });
  const buttons = selectors('#cloud-city .ground-posture', 'data-act');
  await actions({ label: '云城', read: sky, buttons });
  await page.locator('#cloud-city [data-act=arena]').click();
  await page.locator('#cloud-city [data-act=fight-ziya]').click();
  await wait(() => villageStatus().realm?.battle?.phase === 'fight');
  await actions({ label: '八卦擂台', read: sky, jumpKey: 'n', move: 'd' });
};
