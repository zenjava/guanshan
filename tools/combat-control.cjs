const assert = require('node:assert/strict');
module.exports = async function ({ page, go, state, click, shot, advance }) {
  await page.setViewportSize({ width: 1280, height: 760 });
  const k = page.keyboard,
    mouse = page.mouse;
  await go('arena-16');
  await advance(0.32);
  let p = await state();
  console.log('lock', p.gear.mouseLook, await page.locator('#arena-look').textContent());
  assert(p.gear.mouseLook && p.duel.view==='first');
  await k.press('v');
  assert.equal((await state()).duel.view,'third');
  const yaw = p.viewYaw;
  await mouse.move(635, 353);
  await mouse.move(750, 353, { steps: 5 });
  await advance(0.14);
  p = await state();
  console.log('relative movement', p.viewYaw - yaw);
  if (Math.abs(p.viewYaw - yaw) < 0.003) {
    // CDP does not send physical delta packets on all headless builds.
    await page.evaluate(() =>
      window.dispatchEvent(new MouseEvent('mousemove', { movementX: 42, movementY: -5, bubbles: true })),
    );
    await advance(0.1);
    p = await state();
    console.log('simulated movement', p.viewYaw - yaw);
  }
  assert(Math.abs(p.viewYaw - yaw) > 0.01);
  await k.down('d');
  await k.down('Space');
  await advance(0.36);
  p = await state();
  assert(p.running);
  console.log('sprinting', p.speed);
  await shot('arena/strafe');
  await mouse.click(640, 380, { button: 'right' });
  await advance(0.25);
  p = await state();
  console.log('run to sight', p.gear.aiming, p.speed);
  assert(p.gear.aiming);
  await mouse.down();
  await advance(0.74);
  const fire = await state();
  console.log('held', fire.gear.fired, fire.gear.repeating);
  assert(fire.gear.fired >= 3 && fire.gear.repeating);
  // Free cursor and pointer lock use different event paths. Exercise both
  // hotkeys while still strafing and holding the trigger in the locked path.
  await k.press('v');
  await advance(0.24);
  const first = await state();
  assert(first.gear.mouseLook && first.duel.view === 'first' && first.gear.repeating);
  assert(first.gear.fired > fire.gear.fired && first.gear.aiming && first.duel.active);
  await k.press('r');
  await advance(0.09);
  const reversed = await state();
  assert(Math.abs(reversed.viewYaw - first.viewYaw - Math.PI) < 0.002);
  assert(reversed.gear.mouseLook && reversed.gear.repeating && reversed.duel.view === 'first');
  await mouse.up();
  const released = await state();
  await k.up('Space');
  await k.up('d');
  await advance(0.36);
  p = await state();
  assert(!p.gear.repeating);
  assert(p.gear.fired <= released.gear.fired + 1);
  await k.press('4');
  await mouse.click(640, 380, { button: 'right' });
  await advance(0.38);
  p = await state();
  assert(p.gear.aiming && p.gear.kind === 'sniper');
  await k.down('Shift');
  await page.evaluate(() =>
    window.dispatchEvent(new MouseEvent('mousemove', { movementX: 100, movementY: 0, bubbles: true })),
  );
  await advance(0.28);
  const fine = await state();
  await k.up('Shift');
  const pixels =
    ((p.viewYaw - fine.viewYaw) * 760 * Math.cos(p.pitch)) / (2 * Math.tan((p.fov * Math.PI) / 360));
  console.log('locked scope', pixels);
  assert(Math.abs(pixels - 36) < 2.2);
  await k.press('p');
  await advance(0.31);
  p = await state();
  assert(!p.gear.mouseLook);
  await k.down('Space');
  await advance(0.24);
  p = await state();
  await k.up('Space');
  assert(!p.gear.aiming && p.running);
  await go('arena-16');
  await advance(0.19);
  assert((await state()).gear.mouseLook);
  await require('./arena-free-pointer.cjs')(page);
  await click('#arena-look');
  await advance(0.3);
  assert((await state()).gear.mouseLook);
  await k.press('g');
  await advance(0.26);
  p = await state();
  assert(p.gear.open && !p.gear.mouseLook);
  await k.press('g');
  await advance(0.14);
  assert((await state()).gear.mouseLook);
  await require('./arena-free-pointer.cjs')(page);
  await click('#gear-aim');
  await advance(0.22);
  p = await state();
  const fireBtn = await page.locator('#gear-fire').boundingBox();
  await mouse.move(fireBtn.x + fireBtn.width * 0.5, fireBtn.y + fireBtn.height * 0.5);
  await mouse.down();
  await advance(0.65);
  await mouse.up();
  await advance(0.43);
  const q = await state();
  console.log('hold button', q.gear.fired - p.gear.fired, q.gear.last?.target, q.gear.repeating);
  assert(q.gear.fired - p.gear.fired >= 3 && !q.gear.repeating);
  await shot('arena/rapid');
  await click('#arena-pause');
  await page.waitForTimeout(250);
  const paused = await state();
  await page.waitForTimeout(510);
  const last = await state();
  assert.equal(paused.duel.age, last.duel.age);
  assert.equal(paused.duel.hp, last.duel.hp);
  await click('#arena-exit');
  await advance(0.24);
  await k.press('p');
  await advance(0.22);
  p = await state();
  assert(!p.gear.mouseLook && !p.duel.active);
  assert.equal(p.duel.view, 'third');
  for (const [digit, weapon] of [['3', 'rifle'], ['4', 'sniper']]) {
    await go('arena');
    await require('./arena-free-pointer.cjs')(page);
    await k.press(digit);
    await click('#gear-aim');
    await advance(.43);
    const before = await state();
    assert(before.gear.aiming && before.duel.view === 'first' && before.gear.kind === weapon);
    await click('#gear-fire');
    await advance(.55);
    const after = await state();
    console.log('first person', weapon, after.gear.last?.target, after.duel.targets[0].hp);
    assert.equal(after.gear.last?.target, 'red-0');
    assert(after.gear.fired > before.gear.fired && after.duel.targets[0].hp < 100);
    assert(after.duel.active && after.duel.view === 'first' && after.gear.aiming);
    await shot('arena/first-person-' + weapon);
  }
  await k.press('3');
  for (const [key, stance] of [['c', 'crouch'], ['z', 'prone']]) {
    await k.press(key);
    await advance(.45);
    const low = await state();
    assert.equal(low.stance, stance);
    assert.equal(low.duel.view, 'first');
    assert(low.eye.y - low.character.y > .1 && low.eye.y - low.character.y < 1.5);
    await shot('arena/first-person-' + stance);
  }
  await click('#arena-leave');
  await advance(.15);
  assert.equal((await state()).duel.view, 'third');
  console.log('arena controls OK');
};
