const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const scenarios = ['sustained', 'handoff', 'stay'];
const base =
  (!scenarios.includes(process.argv[2]) && process.argv[2]) ||
  require('node:url').pathToFileURL(process.cwd() + '/index.html').href;
const version = base.match(/\/v\/([a-f0-9]+)/)?.[1] || base.match(/\/checks\/([a-f0-9]{12})\.html/)?.[1] || 'local';
const offline = base.startsWith('file:');
const before = process.argv.includes('before');
const scenario = scenarios.find((type) => process.argv.includes(type));
const dir = 'checks/arena/press-' + version + (scenario ? '-' + scenario : '');
fs.mkdirSync(dir, { recursive: true });
(async () => {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const errors = [],
      log = [];
    const page = await browser.newPage({ viewport: { width: 1216, height: 760 } });
    if (offline) await page.context().setOffline(true);
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 150));
    });
    const res = await page.goto(base + '?inspect=1#arena-16', {
      timeout: 95000,
      waitUntil: 'domcontentloaded',
    });
    assert.equal(res.status(), 200);
    if (!offline) assert.equal(res.headers()['x-scene-version'], version);
    await page.waitForFunction(() => window.villageStatus?.().duel.remaining === 16, null, {
      timeout: 65000,
    });
    await page.evaluate(() => {
      window.traceMouse = [];
      for (const k of [
        'pointerdown',
        'mousedown',
        'mouseup',
        'pointerup',
        'click',
        'dblclick',
        'lostpointercapture',
        'pointercancel',
        'pointerlockchange',
        'blur',
        'contextmenu',
      ]) {
        window.addEventListener(
          k,
          (e) => {
            if (e.type === 'blur' && e.target !== window) return;
            const { time, mode, duel, gear } = window.villageStatus();
            traceMouse.push([
              +time.toFixed(3),
              e.type,
              e.button,
              e.detail,
              e.target?.id || e.target?.tagName,
              mode,
              duel.active,
              gear.aiming,
              gear.repeating,
              gear.fired,
            ]);
          },
          true,
        );
      }
    });
    const { mouse: m, keyboard: k } = page;
    const x = 608,
      y = 380;
    const get = () => page.evaluate(() => window.villageStatus());
    const wait = async (d) =>
      page.evaluate(
        (d) =>
          new Promise((ok) => {
            const end = window.villageStatus().time + d;
            function check() {
              if (window.villageStatus().time >= end - 0.0001) ok();
              else requestAnimationFrame(check);
            }
            requestAnimationFrame(check);
          }),
        d,
      );
    const start = async () => {
      await page.evaluate(() => {
        const duel = window.villageStatus().duel;
        if (!duel.active) {
          location.hash = 'arena-16';
          return;
        }
        if (!duel.mode) document.querySelector('#arena-pause').click();
        document.querySelector('[data-rivals="16"]').click();
        document.querySelector('#arena-ready').click();
      });
      await wait(0.27);
      if (!before) {
        assert.equal((await get()).duel.view,'first');
        await require('./arena-free-pointer.cjs')(page);
      }
      await m.move(x, y);
      const p = await get();
      assert(p.duel.active && p.duel.remaining === 16 && p.gear.kind === 'rifle' && !p.gear.aiming);
      return p.gear.fired;
    };
    async function check(label, shots) {
      const p = await get(),
        q = p.gear;
      const row = {
        label,
        t: +p.time.toFixed(2),
        mode: p.mode,
        arena: p.duel.active,
        round: p.duel.mode,
        hp: p.duel.hp,
        wave: p.duel.wave,
        age: +p.duel.age.toFixed(3),
        xyz: p.character,
        left: p.duel.remaining,
        aim: q.aiming,
        held: q.repeating,
        cooldown: +q.cooldown.toFixed(3),
        shots: q.fired - shots,
        pointer: q.mouseLook,
        kind: q.kind,
      };
      console.log(
        [
          label,
          p.mode,
          row.arena ? 'in' : 'OUT',
          q.kind,
          row.shots,
          'fired',
          q.aiming ? 'aim' : 'no-aim',
          q.repeating ? 'firing' : 'stopped',
          row.pointer ? 'lock' : 'free',
        ].join(' '),
      );
      log.push(row);
      if (!before) assert(p.mode === 5 && p.duel.active && !p.duel.mode, label + ' left the match');
      return row;
    }
    const screenshot = (label) => page.screenshot({ path: dir + '/' + label + '.jpg', quality: 86 });
    const save = async () =>
      fs.writeFileSync(
        dir + '/trace.json',
        JSON.stringify({ log, events: await page.evaluate(() => traceMouse), errors }, null, 2),
      );
    async function sustained() {
      const n = await start();
      // Wait for live fire rather than testing only under spawn protection.
      await page.waitForFunction(() => window.villageStatus().duel.fire > 0, null, { timeout: 45000 });
      const first = await get();
      assert(!first.duel.pre && first.duel.age > 0);
      await m.click(x, y);
      await wait(0.16);
      await m.down({ clickCount: 2 });
      await wait(0.75);
      const mid = await check('sustained under fire', n);
      assert(mid.held && mid.aim && mid.shots >= 3);
      await page.waitForFunction(
        () => {
          const p = window.villageStatus();
          return !p.gear.ammo.rifle || !p.duel.active || p.duel.mode;
        },
        null,
        { timeout: 45000 },
      );
      const empty = await check('magazine empty', n);
      assert(empty.shots === 24 && empty.aim);
      const box = await page.locator('#arena-leave').boundingBox();
      await m.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
      await m.up({ clickCount: 2 });
      await wait(0.35);
      const ended = await check('released over exit button', n);
      assert(ended.shots === 24 && ended.aim && !ended.held);
      await k.press('t');
      await wait(0.46);
      const refill = await get();
      assert(refill.gear.ammo.rifle === 24 && refill.gear.fired === n + 24);
      assert(refill.duel.age > first.duel.age + 4 && refill.duel.fire > first.duel.fire);
      await screenshot('after-reload');
      await save();
      console.log(
        'enemy shots',
        refill.duel.fire,
        'round seconds',
        refill.duel.age.toFixed(2),
        'reloaded',
        refill.gear.ammo.rifle,
      );
      assert.deepEqual(errors, []);
    }
    if (process.argv.includes('sustained')) {
      await sustained();
      return;
    }
    if (scenario === 'stay') {
      const n = await start();
      await k.down('s');
      await k.down('Space');
      await wait(0.57);
      await k.press('k');
      await wait(0.31);
      assert((await get()).jumping, 'jump toward field edge');
      await wait(1.64);
      const edge = await check('backpedal and jump at southern flags', n);
      await save();
      if (before) return;
      assert(Math.abs(edge.xyz.z + 204.23) < 0.02);
      await k.down('d');
      await wait(0.82);
      await k.up('Space');
      await k.up('s');
      await k.up('d');
      const slide = await check('slide along boundary', n);
      assert(Math.abs(slide.xyz.z + 204.23) < 0.04 && slide.xyz.x > edge.xyz.x + 1.9);
      await screenshot('edge');
      await k.down('w');
      await m.down();
      await wait(0.75);
      await k.up('w');
      const returning = await check('fire while moving back in', n);
      assert(returning.xyz.z < slide.xyz.z - 1.4 && returning.held && returning.shots > 0);
      for (const key of ['v', 'j', 'm', 'b', 'r', 'h', '6']) await k.press(key);
      await wait(0.35);
      const keys = await check('world shortcuts held off', n);
      assert(keys.held && keys.aim && keys.shots > returning.shots);
      await m.up();
      await wait(0.30);
      await screenshot('shortcuts');
      const pos = (await get()).character;
      for (const id of ['fly', 'portrait', 'drop', 'hunt', 'H19', 'sky-hunt', 'orbit', 'arena-12', 'arena-16']) {
        await page.evaluate((id) => {
          history.replaceState(null, '', '#' + id);
          dispatchEvent(new HashChangeEvent('hashchange'));
        }, id);
        const p = await get();
        assert(p.duel.active && p.duel.total === 16 && p.gear.aiming && p.duel.age >= keys.age, id);
        assert.equal(new URL(page.url()).hash, '#arena-16', id);
        assert.deepEqual(p.character, pos, id);
      }
      await k.press('g');
      await wait(0.29);
      assert((await get()).gear.open && !(await page.locator('#gear-destinations').isVisible()));
      await k.press('Escape');
      await page.locator('#arena-resume').waitFor();
      const pause = await get();
      assert.equal(pause.duel.mode, 'pause');
      assert(!pause.gear.open&&!pause.gear.mouseLook);
      for(const id of ['fly','jump-open','tour-open','walker-portrait','walker-places']) {
        assert(!(await page.locator('#'+id).isVisible()), id);
      }
      await k.press('Escape');
      await m.dblclick(100, y);
      await k.press('v');
      await k.press('r');
      await k.press('j');
      await page.waitForTimeout(460);
      assert.deepEqual((await get()).duel, pause.duel);
      await page.locator('#arena-resume').click();
      await wait(0.25);
      assert((await check('resume original session', n)).pointer);
      await k.press('Escape');
      await page.locator('#arena-exit').click();
      await wait(0.34);
      const village = await get();
      assert(!village.duel.active && village.mode === 5 && !village.active);
      assert.equal(new URL(page.url()).hash, '#person');
      await k.press('j');
      await page.locator('#jump-map').waitFor({timeout: 6000});
      await k.press('Escape');
      await page.locator('#jump-map').waitFor({state:'hidden'});
      await k.press('v');
      await wait(0.35);
      assert((await get()).active, 'flight restored after exit');
      await save();
      assert.deepEqual(errors, []);
      console.log('boundary, shortcuts, address changes, pause, explicit exit, map and flight OK');
      return;
    }
    async function freshSniperShot() {
      const count = await start();
      await k.press('4');
      await m.click(x, y);
      await page.waitForFunction((count) => window.villageStatus().gear.fired > count, count, {
        timeout: 12000,
      });
      const p = await get();
      assert(p.gear.cooldown > 0.45 && p.gear.kind === 'sniper');
      return p.gear.fired;
    }
    if (process.argv.includes('handoff')) {
      await freshSniperShot();
      let count = await start();
      const ready = await check('new round after sniper shot', count);
      if (ready.cooldown) await wait(ready.cooldown + 0.1);
      count = await freshSniperShot();
      await k.press('3');
      await k.press('p');
      await page.waitForFunction(() => window.villageStatus().gear.mouseLook);
      await m.down();
      const pressed = await check('hold during weapon cooldown', count);
      await wait(1.66);
      const burst = await check('still down after cooldown', count);
      await m.up();
      await wait(0.36);
      const released = await check('stop after weapon change', count);
      count = await freshSniperShot();
      await k.press('3');
      await m.down();
      await wait(0.28);
      const quickRelease = await check('short hold during cooldown', count);
      await m.up();
      await wait(1.06);
      const cancelled = await check('released before ready', count);
      await save();
      console.log('cooldown at restart', ready.cooldown, 'after switch', pressed.cooldown);
      assert.equal(ready.cooldown, 0);
      assert(pressed.cooldown > 0 && pressed.shots === 0 && pressed.held && pressed.aim);
      assert(burst.shots >= 3 && burst.held && burst.aim && burst.pointer);
      assert(!released.held && released.aim);
      assert(quickRelease.cooldown > 0 && quickRelease.held && quickRelease.shots === 0);
      assert(!cancelled.held && !cancelled.cooldown && cancelled.shots === 0);
      assert.deepEqual(errors, []);
      return;
    }
    let n = await start();
    await m.down();
    await wait(1.25);
    let r = await check('ordinary hold', n);
    await m.up();
    const atRelease = (await get()).gear.fired;
    await wait(1.28);
    const released = await check('ordinary release', n);
    await screenshot('released');
    await save();
    if (!before) {
      assert(r.shots >= 4 && r.aim && r.held);
      assert(!released.held && released.aim && released.shots === atRelease - n);
    }
    n = await start();
    await m.click(x, y);
    await wait(0.22);
    await m.down({ clickCount: 2 });
    await wait(1.33);
    r = await check('tap then hold during', n);
    await m.up({ clickCount: 2 });
    await wait(0.26);
    const stopped = await check('tap then hold release', n);
    await screenshot('tap-release');
    await save();
    if (!before) {
      assert(r.aim && r.held && r.shots >= 4);
      assert(!stopped.held);
    }
    n = await start();
    await m.down({ button: 'right' });
    await wait(0.35);
    await m.down();
    await wait(0.59);
    await m.up({ button: 'right' });
    await wait(0.68);
    r = await check('release right first', n);
    await m.up();
    await wait(0.31);
    await check('chord ends', n);
    if (!before) assert(r.shots >= 4 && r.held);
    n = await start();
    await k.press('5');
    await m.dblclick(x + 42, y + 42);
    await wait(0.31);
    await check('double sword', n);
    await screenshot('double-sword');
    await save();
    n = await start();
    await k.press('4');
    await m.click(x, y);
    await wait(0.13);
    await m.down({ clickCount: 2 });
    await wait(1.49);
    const zoomed = await check('scope long', n);
    await m.up({ clickCount: 2 });
    await wait(0.26);
    const stillScoped = await check('scope release', n);
    await save();
    if (!before) assert(zoomed.aim && stillScoped.aim && stillScoped.kind === 'sniper');
    n = await start();
    await k.press('p');
    await wait(0.17);
    await m.down();
    await wait(1.13);
    r = await check('pointer lock', n);
    await m.up();
    await wait(0.95);
    const locked = await check('pointer lock after', n);
    await k.press('p');
    await wait(0.19);
    await save();
    if (!before) assert(r.shots >= 4 && r.pointer && locked.pointer && !locked.held && locked.aim);
    if (before) return;
    n = await start();
    const priorYaw = (await get()).viewYaw;
    await m.down();
    await m.move(x - 122, y + 8);
    await wait(0.54);
    await m.up();
    await wait(0.24);
    const drag = await check('turn without firing', n);
    assert(drag.shots === 0 && !drag.aim && Math.abs((await get()).viewYaw - priorYaw) > 0.1);
    n = await start();
    await m.click(x, y);
    await wait(1.27);
    const tap = await check('tap once', n);
    assert(tap.aim && !tap.held && tap.shots === 1);
    await m.click(x, y, { button: 'right' });
    await wait(0.22);
    assert(!(await check('manual lower', n)).aim);
    await m.down({ button: 'right' });
    await wait(0.58);
    await m.up({ button: 'right' });
    await wait(0.35);
    assert((await check('right hold released', n)).aim);
    await m.down();
    await wait(0.42);
    await m.move(566, 369, { steps: 4 });
    await wait(0.51);
    assert((await check('fire and turn', n)).held);
    await m.up();
    await wait(0.31);
    n = await start();
    await k.press('0');
    await m.dblclick(x, y + 40);
    await wait(0.28);
    await check('unarmed double click', n);
    await k.press('1');
    await m.click(x, y);
    await wait(0.14);
    await m.down({ clickCount: 2 });
    await wait(1.32);
    await m.up({ clickCount: 2 });
    await wait(0.24);
    await check('knife rapid then hold', n);
    n = await start();
    await k.press('2');
    await m.click(x, y);
    await wait(0.24);
    await m.down({ clickCount: 2 });
    await wait(1.72);
    await m.up({ clickCount: 2 });
    await wait(0.18);
    await check('bow rapid then hold', n);
    n = await start();
    await m.down();
    await wait(0.54);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await m.up();
    await wait(0.4);
    const blur = await check('blur', n);
    assert(!blur.held);
    const stopCount = blur.shots;
    await wait(0.42);
    assert.equal((await get()).gear.fired, n + stopCount);
    await page.locator('#arena-pause').click();
    await page.waitForTimeout(250);
    let state = await get();
    assert.equal(state.duel.mode, 'pause');
    await m.dblclick(240, 310);
    await page.waitForTimeout(230);
    state = await get();
    assert(state.duel.active && state.duel.mode === 'pause');
    await page.locator('#arena-resume').click();
    await wait(0.22);
    assert((await check('resume', n)).pointer);
    await k.press('Escape');
    await page.locator('#arena-exit').click();
    await wait(0.25);
    state = await get();
    assert(!state.duel.active && state.mode === 5);
    await m.dblclick(x + 76, y + 83);
    await wait(0.24);
    state = await get();
    assert.equal(state.mode, 0, 'ordinary double-click focus after leaving');
    await save();
    console.log('intentional exit and normal focus OK');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
