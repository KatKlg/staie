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

// Remote video is the only element with absolute inset-0 (full-bleed).
const remoteFrames = (page) => page.evaluate(() => {
  const v = document.querySelector('video.absolute.inset-0');
  const s = window.__useCallStore?.getState();
  return {
    el: v ? { width: v.videoWidth, readyState: v.readyState, tracks: v.srcObject?.getTracks().length } : null,
    store: s ? { phase: s.phase, type: s.callType, remote: s.remoteStream?.getTracks().length ?? null, endReason: s.endReason } : null,
    dbg: window.__callDebug ? window.__callDebug() : null,
  };
});

(async () => {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
  const pageA = await (await browser.newContext()).newPage();
  const pageB = await (await browser.newContext()).newPage();

  await signIn(pageA, A);
  await signIn(pageB, B);

  await pageA.click('button[title="Video call"]');
  await pageA.waitForSelector('button[title="Cancel call"]', { timeout: 15000 });
  await pageB.waitForSelector('button[title="Accept"]', { timeout: 30000 });
  await pageB.click('button[title="Accept"]');

  let rA = null, rB = null;
  for (let i = 0; i < 25; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    rA = await remoteFrames(pageA);
    rB = await remoteFrames(pageB);
    if (i % 4 === 3) console.log(`t+${i + 1}s A:`, JSON.stringify(rA), ' B:', JSON.stringify(rB));
    if (rA?.el?.width > 0 && rB?.el?.width > 0) break;
  }
  console.log('REMOTE A:', JSON.stringify(rA), ' REMOTE B:', JSON.stringify(rB));
  await new Promise((r) => setTimeout(r, 3000));
  await pageA.screenshot({ path: '/tmp/remote-A.png' });
  await pageB.screenshot({ path: '/tmp/remote-B.png' });
  const pass = rA?.el?.width > 0 && rB?.el?.width > 0;
  console.log(pass ? 'REMOTE MEDIA: PASS' : 'REMOTE MEDIA: FAIL');
  await browser.close();
  process.exit(pass ? 0 : 1);
})().catch((e) => { console.error('ERROR:', e.message); process.exit(2); });
