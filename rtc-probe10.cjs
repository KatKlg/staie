const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({ headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const page = await (await browser.newContext()).newPage();
  await page.goto('http://localhost:5199');
  const result = await page.evaluate(async () => {
    const pc1 = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    const pc2 = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    pc1.onicecandidate = (e) => { if (e.candidate) pc2.addIceCandidate(e.candidate).catch(()=>{}); };
    pc2.onicecandidate = (e) => { if (e.candidate) pc1.addIceCandidate(e.candidate).catch(()=>{}); };
    const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    s.getTracks().forEach(t => { pc1.addTrack(t, s); });
    const o = await pc1.createOffer();
    await pc1.setLocalDescription(o);
    await pc2.setRemoteDescription(o);
    const a = await pc2.createAnswer();
    await pc2.setLocalDescription(a);
    await pc1.setRemoteDescription(a);
    await new Promise(r => setTimeout(r, 10000));
    return { ice1: pc1.iceConnectionState, ice2: pc2.iceConnectionState };
  });
  console.log('same-page loopback with STUN:', JSON.stringify(result));
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(2); });
