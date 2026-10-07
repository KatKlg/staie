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
    pc.ontrack = (e) => { window.remoteTracks = (window.remoteTracks||0)+1; };
    const o = await pc.createOffer();
    await pc.setLocalDescription(o);
    window.offer = { sdp: o.sdp, type: o.type };
  });
  const offer = await p1.evaluate(() => window.offer);
  await p2.evaluate(async (offer) => {
    pc.ontrack = (e) => { window.remoteTracks = (window.remoteTracks||0)+1; };
    const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    s.getTracks().forEach(t => pc.addTrack(t, s));
    await pc.setRemoteDescription(offer);
    const a = await pc.createAnswer();
    await pc.setLocalDescription(a);
    window.answer = { sdp: a.sdp, type: a.type };
  }, offer);
  const answer = await p2.evaluate(() => window.answer);
  await p1.evaluate((a) => pc.setRemoteDescription(a), answer);
  // wait for gathering then exchange
  await p1.waitForFunction(() => pc.iceGatheringState === 'complete', null, { timeout: 15000 }).catch(()=>{});
  await p2.waitForFunction(() => pc.iceGatheringState === 'complete', null, { timeout: 15000 }).catch(()=>{});
  const c1 = await p1.evaluate(() => window.cands);
  const c2 = await p2.evaluate(() => window.cands);
  console.log('cands p1:', c1.length, 'p2:', c2.length);
  for (const c of c1) await p2.evaluate((c) => pc.addIceCandidate(new RTCIceCandidate(c)), c);
  for (const c of c2) await p1.evaluate((c) => pc.addIceCandidate(new RTCIceCandidate(c)), c);
  for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const s1 = await p1.evaluate(() => ({ ice: pc.iceConnectionState, conn: pc.connectionState, rt: window.remoteTracks||0, cands: window.cands.length }));
    const s2 = await p2.evaluate(() => ({ ice: pc.iceConnectionState, conn: pc.connectionState, rt: window.remoteTracks||0, cands: window.cands.length }));
    if (i % 3 === 2) console.log(`t+${i+1} p1:`, JSON.stringify(s1), 'p2:', JSON.stringify(s2));
    if (s1.ice === 'connected' && s2.ice === 'connected') { console.log('PROBE: CONNECTED'); break; }
  }
  const f1 = await p1.evaluate(() => ({ ice: pc.iceConnectionState, candSample: window.cands.slice(0,3) }));
  console.log('final p1:', JSON.stringify(f1));
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(2); });
