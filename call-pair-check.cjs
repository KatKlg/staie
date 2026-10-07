const { chromium } = require('playwright-core');
const A = { email: 'caller.muxq4e5f@example.com', pass: 'testpass123' };
const B = { email: 'callee.muxq4e5f@example.com', pass: 'testpass123' };
async function signIn(page, acct) {
  await page.goto('http://localhost:5199');
  await page.fill('input[placeholder="Email"]', acct.email);
  await page.fill('input[placeholder="Password"]', acct.pass);
  await page.click('button:has-text("Sign in")');
  await page.waitForSelector('text=/Good (morning|afternoon|evening)/', { timeout: 30000 });
  await page.waitForTimeout(4000);
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const hostOnly = () => {
    const Orig = window.RTCPeerConnection;
    window.RTCPeerConnection = function (cfg) { return new Orig({ ...cfg, iceServers: [] }); };
  };
  const ctxA = await browser.newContext(); const ctxB = await browser.newContext();
  await ctxA.addInitScript(hostOnly); await ctxB.addInitScript(hostOnly);
  const pageA = await ctxA.newPage(); const pageB = await ctxB.newPage();
  await signIn(pageA, A); await signIn(pageB, B);
  await pageA.click('button[title="Video call"]');
  await pageB.waitForSelector('button[title="Accept"]', { timeout: 30000 });
  await pageB.click('button[title="Accept"]');
  await new Promise(r => setTimeout(r, 12000));
  console.log('A pairs:', JSON.stringify(await pageA.evaluate(() => window.__callPairs())));
  console.log('B pairs:', JSON.stringify(await pageB.evaluate(() => window.__callPairs())));
  await browser.close();
})().catch(e => { console.error('ERROR:', e.message); process.exit(2); });
