const { chromium } = require('playwright-core');

const TS = Date.now().toString(36);
const A = { email: `caller.${TS}@example.com`, pass: 'testpass123', name: 'Caller One', user: `caller${TS}` };
const B = { email: `callee.${TS}@example.com`, pass: 'testpass123', name: 'Callee Two', user: `callee${TS}` };

async function signupAndClaim(page, acct) {
  await page.goto('http://localhost:5199');
  await page.click('text=New here? Create an account');
  await page.fill('input[placeholder="Email"]', acct.email);
  await page.fill('input[placeholder="Password"]', acct.pass);
  await page.click('button:has-text("Create account")');
  // Username gate
  await page.waitForSelector('text=Pick your username', { timeout: 30000 });
  await page.fill('input[placeholder="Display name"]', acct.name);
  await page.fill('input[placeholder="username"]', acct.user);
  await page.waitForSelector(`text=@${acct.user} is yours`, { timeout: 15000 });
  await page.click('button:has-text("Continue")');
  // Home
  await page.waitForSelector('text=/Good (morning|afternoon|evening)/', { timeout: 30000 });
}

async function remoteVideoState(page) {
  return page.evaluate(() => {
    const vids = [...document.querySelectorAll('video')];
    return vids.map((v) => ({
      tracks: v.srcObject ? v.srcObject.getTracks().length : 0,
      readyState: v.readyState,
      width: v.videoWidth,
    }));
  });
}

(async () => {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
  const ctxA = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const ctxB = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();
  pageA.on('console', (m) => { if (m.type() === 'error') console.log('[A err]', m.text().slice(0, 200)); });
  pageB.on('console', (m) => { if (m.type() === 'error') console.log('[B err]', m.text().slice(0, 200)); });
  for (const [tag, page] of [['A', pageA], ['B', pageB]]) {
    page.on('response', (r) => {
      if (r.status() >= 400) console.log(`[${tag} ${r.status()}]`, r.url().slice(0, 160));
    });
  }

  console.log('1. signing up both accounts + claiming usernames…');
  await Promise.all([signupAndClaim(pageA, A), signupAndClaim(pageB, B)]);
  console.log('   both on Home.');

  console.log('2. A sends link request to @' + B.user);
  await pageA.click('button[title="People"]');
  await pageA.fill('input[placeholder="Partner\'s username..."]', B.user);
  await pageA.click('button:has-text("Link")');
  await pageA.waitForSelector(`text=Request sent to`, { timeout: 15000 });
  console.log('   request sent.');

  console.log('3. B accepts the link request');
  await pageB.waitForSelector('text=wants to link with you', { timeout: 30000 });
  await pageB.click('button:has-text("Accept")');
  await pageB.waitForSelector('text=wants to link with you', { state: 'detached', timeout: 15000 });
  console.log('   B accepted.');

  console.log('4. A waits for link, reloads, starts VIDEO call');
  await pageA.waitForSelector('text=· linked', { timeout: 30000 });
  await pageA.reload();
  await pageA.waitForSelector('text=/Good (morning|afternoon|evening)/', { timeout: 30000 });
  // profile loads async after hydration — wait until it carries the partner link
  await pageA.waitForFunction(
    () => document.querySelector('button[title="Video call"]') && window.__profileReady,
    null,
    { timeout: 1 }
  ).catch(() => {});
  await pageA.waitForTimeout(5000);
  await pageA.click('button[title="Video call"]');
  await pageA.waitForSelector('button[title="Cancel call"]', { timeout: 15000 });
  console.log('   A is ringing.');

  console.log('5. B answers');
  await pageB.waitForSelector('button[title="Accept"]', { timeout: 30000 });
  await pageB.click('button[title="Accept"]');

  console.log('6. waiting for media on both ends…');
  let okA = false, okB = false;
  for (let i = 0; i < 30 && !(okA && okB); i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const vidsA = await remoteVideoState(pageA);
    const vidsB = await remoteVideoState(pageB);
    okA = vidsA.some((v) => v.tracks > 0 && v.width > 0);
    okB = vidsB.some((v) => v.tracks > 0 && v.width > 0);
    if (i % 5 === 4) console.log(`   …A:${JSON.stringify(vidsA)} B:${JSON.stringify(vidsB)}`);
  }
  console.log('   A remote video:', okA, '| B remote video:', okB);
  await pageA.screenshot({ path: '/tmp/call-A.png' });
  await pageB.screenshot({ path: '/tmp/call-B.png' });

  console.log('7. A hangs up');
  await pageA.click('button[title="Hang up"]');
  await new Promise((r) => setTimeout(r, 4000));
  const hangupGoneA = (await pageA.$('button[title="Hang up"]')) === null;
  const hangupGoneB = (await pageB.$('button[title="Hang up"]')) === null;
  console.log('   overlays closed — A:', hangupGoneA, 'B:', hangupGoneB);
  await pageA.screenshot({ path: '/tmp/call-A-after.png' });
  await pageB.screenshot({ path: '/tmp/call-B-after.png' });

  const pass = okA && okB && hangupGoneA && hangupGoneB;
  console.log(pass ? 'RESULT: PASS' : 'RESULT: FAIL');
  await browser.close();
  process.exit(pass ? 0 : 1);
})().catch((e) => { console.error('TEST ERROR:', e.message); process.exit(2); });
