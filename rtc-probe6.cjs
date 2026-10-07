const { chromium } = require('playwright-core');
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];
async function makePeer(browser, label) {
  const page = await (await browser.newContext()).newPage();
  await page.goto('http://localhost:5199');
  await page.evaluate((ice) => {
    window.cands = [];
    window.pc = new RTCPeerConnection({ iceServers: ice });
    window.pc.onicecandidate = (e) => { if (e.candidate) window.cands.push(e.candidate.toJSON()); };
  }, ICE);
  return page;
}
(async () => {
  const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
  const b1 = await chromium.launch({ channel: 'chrome', headless: false, args });
  const b2 = await chromium.launch({ channel: 'chrome', headless: false, args });
  const p1 = await makePeer(b1);
  const p2 = await makePeer(b2);
  await p1.evaluate(async () => {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    s.getTracks().forEach(t => pc.addTrack(t, s));
    const o = await pc.createOffer();
    await pc.setLocalDescription(o);
    window.offer = { sdp: o.sdp, type: o.type };
  });
  const offer = await p1.evaluate(() => window.offer);
  await p2.evaluate(async (offer) => {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    s.getTracks().forEach(t => pc.addTrack(t, s));
    await pc.setRemoteDescription(offer);
    const a = await pc.createAnswer();
    await pc.setLocalDescription(a);
    window.answer = { sdp: a.sdp, type: a.type };
  }, offer);
  const answer = await p2.evaluate(() => window.answer);
  await p1.evaluate((a) => pc.setRemoteDescription(a), answer);
  // trickle continuously
  const seen1 = new Set(), seen2 = new Set();
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 500));
    const c1 = await p1.evaluate(() => window.cands);
    const c2 = await p2.evaluate(() => window.cands);
    for (const c of c1) { const k = JSON.stringify(c); if (!seen1.has(k)) { seen1.add(k); await p2.evaluate((c) => pc.addIceCandidate(new RTCIceCandidate(c)).catch(()=>{}), c); } }
    for (const c of c2) { const k = JSON.stringify(c); if (!seen2.has(k)) { seen2.add(k); await p1.evaluate((c) => pc.addIceCandidate(new RTCIceCandidate(c)).catch(()=>{}), c); } }
    const s1 = await p1.evaluate(() => pc.iceConnectionState);
    const s2 = await p2.evaluate(() => pc.iceConnectionState);
    if (i % 4 === 3) console.log(`t+${(i+1)/2}s p1: ${s1} p2: ${s2} (cands ${seen1.size}/${seen2.size})`);
    if (s1 === 'connected' && s2 === 'connected') { console.log('PROBE5: CONNECTED (two processes)'); break; }
  }
  await b1.close(); await b2.close();
})().catch(e => { console.error('ERR', e.message); process.exit(2); });
