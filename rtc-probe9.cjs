const { chromium } = require('playwright-core');
const ICE = [{ urls: 'stun:stun.stunprotocol.org:3478' }];
(async () => {
  const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
  const b1 = await chromium.launch({ channel: 'chrome', headless: true, args });
  const b2 = await chromium.launch({ channel: 'chrome', headless: true, args });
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
  const offer = await p1.evaluate(() => window.offer);
  await p2.evaluate(async (offer) => {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    s.getTracks().forEach(t => pc.addTrack(t, s));
    await pc.setRemoteDescription(offer);
    const a = await pc.createAnswer();
    await pc.setLocalDescription(a);
    window.answer = { sdp: a.sdp, type: a.type };
  }, offer);
  await p1.evaluate((a) => pc.setRemoteDescription(a), await p2.evaluate(() => window.answer));
  const seen = new Set();
  for (let i = 0; i < 16; i++) {
    await new Promise(r => setTimeout(r, 500));
    for (const [from, to] of [[p1, p2], [p2, p1]]) {
      for (const c of await from.evaluate(() => window.cands)) {
        const k = JSON.stringify(c);
        if (!seen.has(k)) { seen.add(k); await to.evaluate((c) => pc.addIceCandidate(new RTCIceCandidate(c)).catch(()=>{}), c); }
      }
    }
  }
  const dump = (p) => p.evaluate(async () => {
    const out = { ice: pc.iceConnectionState, pairs: [] };
    (await pc.getStats()).forEach(s => {
      if (s.type === 'candidate-pair') out.pairs.push({ state: s.state, reqSent: s.requestsSent, reqRecv: s.requestsReceived, resSent: s.responsesSent, resRecv: s.responsesReceived });
    });
    return out;
  });
  console.log('P1:', JSON.stringify(await dump(p1)));
  console.log('P2:', JSON.stringify(await dump(p2)));
  await b1.close(); await b2.close();
})().catch(e => { console.error('ERR', e.message); process.exit(2); });
