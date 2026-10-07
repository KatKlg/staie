const { chromium } = require('playwright-core');
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];
(async () => {
  const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
  const b1 = await chromium.launch({ headless: true, args });
  const b2 = await chromium.launch({ headless: true, args });
  const mk = async (b) => {
    const p = await (await b.newContext()).newPage();
    await p.goto('http://localhost:5199');
    await p.evaluate((ice) => {
      window.cands = [];
      window.pc = new RTCPeerConnection({ iceServers: ice });
      window.pc.onicecandidate = (e) => { if (e.candidate) window.cands.push(e.candidate.toJSON()); };
    }, ICE);
    return p;
  };
  const p1 = await mk(b1), p2 = await mk(b2);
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
  const seen = new Set();
  // Relay only HOST candidates — srflx filtered out.
  for (let i = 0; i < 16; i++) {
    await new Promise(r => setTimeout(r, 500));
    for (const [from, to] of [[p1, p2], [p2, p1]]) {
      for (const c of await from.evaluate(() => window.cands)) {
        const k = JSON.stringify(c);
        if (seen.has(k) || !/ typ host /.test(c.candidate)) continue;
        seen.add(k);
        await to.evaluate((c) => pc.addIceCandidate(new RTCIceCandidate(c)).catch(()=>{}), c);
      }
    }
    const s1 = await p1.evaluate(() => pc.iceConnectionState);
    const s2 = await p2.evaluate(() => pc.iceConnectionState);
    if (s1 === 'connected' && s2 === 'connected') { console.log('PROBE11: CONNECTED (STUN configured, host candidates only)'); break; }
  }
  console.log('final:', await p1.evaluate(() => pc.iceConnectionState), await p2.evaluate(() => pc.iceConnectionState));
  await b1.close(); await b2.close();
})().catch(e => { console.error('ERR', e.message); process.exit(2); });
