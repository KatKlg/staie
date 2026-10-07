const { chromium } = require('playwright-core');
(async () => {
  const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args });
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  const p1 = await ctxA.newPage();
  const p2 = await ctxB.newPage();
  for (const p of [p1, p2]) {
    await p.goto('http://localhost:5199');
    await p.evaluate(() => {
      window.cands = [];
      window.pc = new RTCPeerConnection({ iceServers: [] });
      window.pc.onicecandidate = (e) => { if (e.candidate) window.cands.push(e.candidate.toJSON()); };
    });
  }
  await p1.evaluate(async () => {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    s.getTracks().forEach(t => pc.addTrack(t, s));
    const o = await pc.createOffer();
    await pc.setLocalDescription(o);
    window.offer = { sdp: o.sdp, type: o.type };
  });
  await p2.evaluate(async (offer) => {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    s.getTracks().forEach(t => pc.addTrack(t, s));
    await pc.setRemoteDescription(offer);
    const a = await pc.createAnswer();
    await pc.setLocalDescription(a);
    window.answer = { sdp: a.sdp, type: a.type };
  }, await p1.evaluate(() => window.offer));
  await p1.evaluate((a) => pc.setRemoteDescription(a), await p2.evaluate(() => window.answer));
  await new Promise(r => setTimeout(r, 2000));
  for (const c of await p1.evaluate(() => window.cands)) await p2.evaluate((c) => pc.addIceCandidate(new RTCIceCandidate(c)).catch(()=>{}), c);
  for (const c of await p2.evaluate(() => window.cands)) await p1.evaluate((c) => pc.addIceCandidate(new RTCIceCandidate(c)).catch(()=>{}), c);
  await new Promise(r => setTimeout(r, 8000));
  console.log('two-context no-STUN:', await p1.evaluate(() => pc.iceConnectionState), await p2.evaluate(() => pc.iceConnectionState));
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(2); });
