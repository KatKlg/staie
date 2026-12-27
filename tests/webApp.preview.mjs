// Run after npm run build:site. A temporary browser profile only. No account
// login, Firestore writes or messages sent to any user's device.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve, extname } from 'node:path'

const mime = { '.js':'text/javascript', '.html':'text/html', '.css':'text/css', '.woff2':'font/woff2', '.png':'image/png', '.webmanifest':'application/manifest+json' }
const server = createServer((req,res) => {
  const { pathname } = new URL(req.url, 'http://localhost')
  const file = resolve('site', '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''))
  if (!file.startsWith(resolve('site') + '/') || !mime[extname(file)] || !existsSync(file)) return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type':mime[extname(file)] })
  res.end(readFileSync(file))
})
await new Promise(r => server.listen(0, '127.0.0.1', r))
const url = 'http://127.0.0.1:' + server.address().port
const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
let context
try {
  context = await chromium.launchPersistentContext('', {
    executablePath: process.env.CHROME_BIN || (existsSync(mac) ? mac : undefined),
    ignoreDefaultArgs: ['--disable-background-networking', '--disable-component-update'],
    viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true,
  })
  const live = process.argv.includes('--check-registration')
  await context.route('**/*', route => {
    const target = new URL(route.request().url())
    const fcm = ['firebaseinstallations.googleapis.com','fcmregistrations.googleapis.com'].includes(target.hostname)
    return target.origin === url || (live && fcm) ? route.continue() : route.abort()
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  page.setDefaultTimeout(10000)
  await page.goto(url)
  const links = page.getByRole('link',{name:'Add to iPhone'})
  assert.equal(await links.count(), 2)
  await links.first().tap()
  await page.getByRole('dialog').waitFor()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  assert.equal(page.url(), url + '/app/')
  const meta = await page.evaluate(async () => {
    const manifest = await (await fetch(document.querySelector('link[rel=manifest]').href)).json()
    const icon = document.querySelector('link[rel=apple-touch-icon]')
    await Promise.all([icon.href,...manifest.icons.map(i => i.src)].map(async path => {
      const img = new Image()
      img.src = path
      await img.decode()
      if (img.naturalWidth !== img.naturalHeight || img.naturalWidth < 180) throw new Error('Bad icon')
    }))
    return [manifest.start_url, manifest.scope, manifest.display, document.documentElement.scrollWidth <= innerWidth, Notification.permission]
  })
  assert.deepEqual(meta, ['/app/', '/app/', 'standalone', true, 'default'])
  await page.screenshot({path:'/tmp/staie-iphone-install.png'})
  await page.getByText('Got it',{exact:true}).tap()
  await page.reload()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  assert.equal(await page.getByRole('dialog').count(),0)
  assert.deepEqual(errors, [])
  console.log('Passed both install links, guide, icons, app scope, no permission prompt and standalone start URL')
  if (live) {
    page.on('response', r => {
      const host = new URL(r.url()).hostname
      if (host.endsWith('googleapis.com')) console.log(host, r.status())
    })
    await context.grantPermissions(['notifications'], {origin:url})
    const messaging = readdirSync('site/app/assets').find(name => name.startsWith('index.esm-') &&
      readFileSync('site/app/assets/'+name,'utf8').includes('as getMessaging'))
    const result = await page.evaluate(async name => {
      const sdk = await import('/app/assets/'+name)
      const reg = await navigator.serviceWorker.ready
      const msg = sdk.getMessaging()
      try {
        const token = await Promise.race([
          sdk.getToken(msg,{serviceWorkerRegistration:reg}),
          new Promise((_,reject) => setTimeout(() => reject(new Error('registration timeout')), 45000)),
        ])
        if (!token) return 'No token'
        await sdk.deleteToken(msg)
        return 'Registered and revoked a disposable FCM token'
      } catch (e) { return [e.code, e.message.slice(0,140)] }
    },messaging)
    console.log(result)
    assert.equal(typeof result, 'string')
    assert.match(result, /Registered/)
  }
} finally {
  await context?.close()
  server.close()
}
