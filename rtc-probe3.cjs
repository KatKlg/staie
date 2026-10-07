const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({
    channel: 'chrome', headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
  const ctx = await browser.newContext();
  const p1 = await ctx.newPage();
  const p2 = await ctx.newPage();
  for (const p of [p1, p2]) {
    await p.goto('http://localhost:5199');
    await p.evaluate(() => {
      window.cands = [];
      window.pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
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
  await new Promise(r => setTimeout(r, 2000));
  const c1 = await p1.evaluate(() => window.cands);
  const c2 = await p2.evaluate(() => window.cands);
  for (const c of c1) await p2.evaluate((c) => pc.addIceCandidate(new RTCIceCandidate(c)).catch(e => console.log('addIce err', e.message)), c);
  for (const c of c2) await p1.evaluate((c) => pc.addIceCandidate(new RTCIceCandidate(c)).catch(e => console.log('addIce err', e.message)), c);
  await new Promise(r => setTimeout(r, 8000));
  const stats = await p1.evaluate(async () => {
    const out = { ice: pc.iceConnectionState, pairs: [] };
    const rep = await pc.getStats();
    rep.forEach(s => {
      if (s.type === 'candidate-pair') out.pairs.push({ state: s.state, nom: s.nominated, req: s.requestsSent, res: s.responsesReceived, writable: s.writable });
      if (s.type === 'local-candidate') out.local = { type: s.candidateType, proto: s.protocol, addr: s.address, port: s.port };
      if (s.type === 'remote-candidate') out.pairs.push({ remote: { type: s.candidateType, proto: s.protocol, addr: s.address, port: s.port } });
    });
    return out;
  });
  console.log(JSON.stringify(stats, null, 1));
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(2); });
