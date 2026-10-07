const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const ctx = await browser.newContext({ viewport: { width: 430, height: 932 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('staie-auth', JSON.stringify({ state: { demoMode: true }, version: 0 }));
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGE ERROR:', e.message));
  await page.goto('http://localhost:5199');
  await page.waitForSelector('text=/Good (morning|afternoon|evening)/', { timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.click('button[title="Video call"]');
  await page.waitForSelector('button[title="Cancel call"]', { timeout: 10000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: '/tmp/demo-video-preview.png' });
  await page.click('button[title="Cancel call"]');
  await page.waitForTimeout(3000);
  // voice preview
  await page.click('button[title="Voice call"]');
  await page.waitForSelector('button[title="Cancel call"]', { timeout: 10000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: '/tmp/demo-voice-preview.png' });
  await page.click('button[title="Cancel call"]');
  await page.waitForTimeout(3000);
  const backHome = await page.evaluate(() => !!document.querySelector('button[title="Video call"]'));
  console.log('PREVIEW OK, back home:', backHome);
  await browser.close();
})().catch(e => { console.error('ERROR:', e.message); process.exit(2); });
