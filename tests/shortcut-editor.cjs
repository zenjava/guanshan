const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');

(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage();
    page.setDefaultTimeout(25000);
    const row=page.locator('[data-binding="map"] .shortcut-record').last();
    const ok=page.locator('#shortcut-confirm');
    const open=async()=>{
      const response=page.url()!=="about:blank"?await page.reload():await page.goto(process.argv[2]||pathToFileURL(process.cwd()+'/index.html').href+'#person');
      console.log(page.url(),response?.headers()['x-scene-version']);
      await page.click('#shortcut-open');
    };
    await open();
    const original=await row.innerText();
    await row.click();
    assert(await ok.isDisabled());
    await page.keyboard.press('Shift+v');
    assert(await ok.isEnabled());
    assert(await page.locator('[data-code="KeyV"][aria-pressed=true]').count());
    await page.keyboard.press('Escape');
    assert.equal(await row.innerText(),original);
    await row.click();
    await page.click('#shortcut-shift');
    await page.click('[data-code="KeyV"]');
    await ok.click();
    assert.equal(await row.innerText(),'⇧ V');
    await open();
    assert.equal(await row.innerText(),'⇧ V');
    await page.setViewportSize({width:375,height:700});
    await row.click();
    await page.click('#shortcut-clear');
    await page.click('#shortcut-cancel');
    assert.equal(await row.innerText(),'⇧ V');
    await row.click();
    await page.click('#shortcut-clear');
    await ok.click();
    assert.equal(await row.innerText(),original);
    await row.click();
    await page.keyboard.press('w');
    assert(await page.locator('#shortcut-swap').isVisible());
    await page.click('#shortcut-cancel');
    assert.equal(await row.innerText(),original);
    console.log('快捷键预览、取消、确认、刷新、窄屏清除和冲突通过');
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
