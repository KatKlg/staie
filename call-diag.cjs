const { chromium } = require('playwright-core');

// Reuses the already-linked accounts from the last full run.
const A = { email: 'caller.muxq4e5f@example.com', pass: 'testpass123' };
const B = { email: 'callee.muxq4e5f@example.com', pass: 'testpass123' };

async function signIn(page, acct) {
  await page.goto('http://localhost:5199');
  await page.fill('input[placeholder="Email"]', acct.email);
  await page.fill('input[placeholder="Password"]', acct.pass);
  await page.click('button:has-text("Sign in")');
  await page.waitForSelector('text=/Good (morning|afternoon|evening)/', { timeout: 30000 });
  await page.waitForTimeout(4000); // profile + listeners
}

const storeState = (page) => page.evaluate(() => {
  const s = window.__useCallStore?.getState();
  if (!s) return null;
  return {
    phase: s.phase, type: s.callType,
    local: s.localStream ? s.localStream.getTracks().length : null,
    remote: s.remoteStream ? s.remoteStream.getTracks().length : null,
    endReason: s.endReason, error: s.error,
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
  pageB.on('console', (m) => { if (m.type() === 'error') console.log('[B err]', m.text().slice(0, 300)); });
  pageA.on('console', (m) => { if (m.type() === 'error') console.log('[A err]', m.text().slice(0, 300)); });

  console.log('signing in both…');
  await signIn(pageA, A);
  await signIn(pageB, B);

  console.log('A starts video call');
  await pageA.click('button[title="Video call"]');
  await pageA.waitForSelector('button[title="Cancel call"]', { timeout: 15000 });

  console.log('B accepts');
  await pageB.waitForSelector('button[title="Accept"]', { timeout: 30000 });
  await pageB.click('button[title="Accept"]');

  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const a = await storeState(pageA);
    const b = await storeState(pageB);
    console.log(`t+${i + 1}s  A:`, JSON.stringify(a), ' B:', JSON.stringify(b));
  }
  await browser.close();
})().catch((e) => { console.error('DIAG ERROR:', e.message); process.exit(2); });
