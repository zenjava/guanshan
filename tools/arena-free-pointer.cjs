// The free-cursor regression cases exercise a deliberate unlock. Use real
// key events so that pointerlockchange and input cleanup run in the browser.
module.exports = async function freePointer(page) {
  const s = await page.evaluate(() => window.villageStatus().gear);
  if (s.waitingForMouse) {
    await page.keyboard.press('p');
    await page.waitForFunction(()=>document.pointerLockElement===document.querySelector('canvas'));
  }
  if (s.mouseLook || s.waitingForMouse) await page.keyboard.press('p');
  await page.waitForFunction(() => !document.pointerLockElement && !villageStatus().gear.waitingForMouse,
    undefined, { timeout:5000 });
};
