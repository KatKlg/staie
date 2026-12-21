import test from 'node:test'
import assert from 'node:assert/strict'
import { createAndroidUpdate } from '../src/lib/androidUpdate.js'

const release = versionCode => ({
  versionCode, url:'https://getstaie.web.app/downloads/staie-android-v' + versionCode + '.apk',
})

function setup() {
  const device = { build:'24', release:release(25), calls:[], removals:0 }
  const installer = {
    addListener:async (event,handler) => {
      assert.equal(event,'progress')
      device.progress = handler
      return {remove:async () => { device.removals++ }}
    },
    install:async payload => {
      device.calls.push(payload)
      await device.download?.()
    },
  }
  const store = createAndroidUpdate({
    app:{getInfo:async () => ({ build:device.build })},
    installer,
    request:async url => {
      assert.equal(url, 'https://getstaie.web.app/updates/android.json')
      if (device.offline) throw new Error('Offline')
      return Response.json(device.release)
    },
  })
  return {device, state:store.getState}
}

test('show only for a newer native package from Staie, never a content bundle', async () => {
  const {device,state} = setup()
  for (const candidate of [
    {bundleId:'newer',url:'https://getstaie.web.app/updates/bundles/newer.zip'},
    release(24),release(23),release(0),release('25'),release(25.1),
    {versionCode:25,url:'https://example.org/staie-android-v25.apk'},
    {versionCode:25,url:release(24).url},
  ]) {
    device.release = candidate
    await state().check(true)
    assert.equal(state().visible,false)
    await state().install()
  }
  device.release = release(25)
  device.build = 'unknown'
  await state().check()
  assert.equal(state().visible,false)
  device.build = '24'
  await state().check()
  assert.equal(state().visible,true)
  assert.deepEqual(device.calls,[])
})

test('Later defers this release during the visit and the card returns on the next foreground', async () => {
  const {device,state} = setup()
  await state().check()
  state().dismiss()
  await state().check()
  assert.equal(state().visible,false)
  await state().install()
  assert.deepEqual(device.calls,[])
  await state().check(true)
  assert.equal(state().visible,true)
  state().dismiss()
  device.release = release(26)
  await state().check()
  assert.equal(state().visible,true)
  assert.equal(state().update.versionCode,26)
})

test('installer cancellation allows another tap until the installed build catches up', async () => {
  const {device,state} = setup()
  await state().check()
  await state().install()
  await state().check(true)
  assert.equal(state().visible,true)
  assert.equal(state().downloading,false)
  assert.equal(device.calls.length,1)
  await state().install()
  assert.deepEqual(device.calls,[{url:release(25).url},{url:release(25).url}])
  device.build = '25'
  await state().check(true)
  assert.equal(state().visible,false)
  assert.equal(state().update,null)
  device.release = release(26)
  await state().check(true)
  assert.equal(state().visible,true)
})

test('one transfer, progress from Android, interrupted or failed attempts remain retryable', async () => {
  const {device,state} = setup()
  await state().check()
  device.download = async () => {
    device.progress({received:25,total:100})
    assert.equal(state().percent,25)
    assert.equal(state().downloading,true)
    throw new Error('Interrupted')
  }
  await Promise.all([state().install(),state().install()])
  assert.equal(device.calls.length,1)
  assert.equal(state().visible,true)
  assert.equal(state().failed,true)
  assert.equal(state().downloading,false)
  assert.equal(device.removals,1)
  device.progress({received:100,total:100})
  assert.equal(state().percent,null)
  device.download = null
  await state().install()
  assert.equal(device.calls.length,2)
  assert.equal(device.removals,2)
  assert.equal(state().failed,false)
})

test('failed manifest check does not discard an existing update or prevent retry', async () => {
  const {device,state} = setup()
  device.offline = true
  await state().check()
  assert.equal(state().visible,false)
  device.offline = false
  await state().check()
  device.offline = true
  await state().check()
  assert.equal(state().visible,true)
})
