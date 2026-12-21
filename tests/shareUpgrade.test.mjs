import test from 'node:test'
import assert from 'node:assert/strict'
import { offerShareUpgrade } from '../src/lib/sharing/androidUpgrade.js'

const url = 'https://getstaie.web.app/downloads/staie-android-v25.apk'
function setup(build = '24', manifest = { versionCode:25, url }) {
  const calls = []
  const data = new Map()
  const options = {
    app:{ getInfo:async () => ({ build }) },
    installer:{ install:async payload => calls.push(payload) },
    canOffer:() => true,
    storage:{
      getItem:key => data.get(key),
      setItem:(key,value) => data.set(key,value),
      removeItem:key => data.delete(key),
    },
    request:async () => Response.json(manifest),
  }
  return { calls, options, run: () => offerShareUpgrade(options) }
}

test('older Android build receives one installer handoff even on concurrent checks and resume', async () => {
  const { calls,run } = setup()
  await Promise.all([run(),run()])
  await run()
  assert.deepEqual(calls,[{url}])
})

test('skip current builds, future releases, unrelated downloads and a backgrounded app', async () => {
  for (const fixture of [setup('25'),setup('26'),setup('bad'),setup('24',{versionCode:26,url}),
    setup('24',{versionCode:25,url:'https://example.org/app.apk'})]) {
    await fixture.run()
    assert.equal(fixture.calls.length,0)
  }
  const fixture = setup()
  let visible = true
  fixture.options.canOffer = () => visible
  fixture.options.request = async () => {
    visible = false
    return Response.json({ versionCode:25, url })
  }
  await fixture.run()
  assert.equal(fixture.calls.length,0)
})

test('a failed download can retry before Android takes over', async () => {
  const { options, calls,run } = setup()
  const install = options.installer.install
  options.installer.install = async () => { throw Object.assign(new Error(),{code:'DOWNLOAD_STALLED'}) }
  await assert.rejects(run())
  options.installer.install = install
  await run()
  await run()
  assert.deepEqual(calls,[{url}])
})
