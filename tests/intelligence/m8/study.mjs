import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
const mac='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || (existsSync(mac)?mac:undefined)})
try {
  const page=await browser.newPage()
  page.setDefaultTimeout(4500)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>new URL(r.request().url()).origin==='http://127.0.0.1:5187'?r.continue():r.abort())
  const button=name=>page.getByRole('button',{name,exact:true})
  const click=name=>button(name).click()
  for (const width of [390,320,1200]) {
    const light=width===1200
    await page.setViewportSize({width,height:width===320?640:844})
    await page.goto('http://127.0.0.1:5187/tests/intelligence/m8/study.html')
    const snap=async key=>{
      await page.locator('h1').waitFor()
      await page.evaluate(()=>document.fonts.ready)
      const bounds=await page.locator('main').evaluate(el=>[el.scrollWidth,el.clientWidth,el.scrollHeight])
      assert.ok(bounds[0]<=bounds[1]+1,key)
      if (width===390 || light && key==='intro') {
        await page.setViewportSize({width,height:Math.max(844,bounds[2]+2)})
        await page.waitForTimeout(380)
        await page.screenshot({path:join(tmpdir(),'m8-'+width+'-'+key+'.png')})
        await page.setViewportSize({width,height:844});await page.waitForTimeout(120)
      }
    }
    await page.locator('h1').waitFor()
    if(light)await page.evaluate(()=>document.documentElement.classList.remove('dark'))
    await snap('intro')
    await page.keyboard.press('Tab')
    assert.ok(await button('How your data is used').evaluate(b=>b===document.activeElement))
    await page.keyboard.press('Enter')
    await snap('privacy')
    await click('Back')
    await click('Choose individually')
    await snap('choices')
    assert.equal(await page.getByRole('checkbox').count(),15)
    assert.equal(await page.getByRole('checkbox',{checked:true}).count(),9)
    await click('Cancel')
    await click('Accept core AI and learning')
    await snap('waiting')
    await click('View my settings')
    await snap('settings')
    await click('Review or remove memories')
    await page.getByRole('textbox').fill('I prefer a note in the morning.')
    await click('Save correction')
    await click('Review or remove memories')
    assert.equal(await page.getByRole('textbox').inputValue(),'I prefer a note in the morning.')
    await click('Delete this memory')
    await page.getByRole('status').waitFor()
    await click('Back to settings')
    await click('Turn off AI with Alex')
    await click('Turn off and remove memories')
    await click('Change my choices')
    assert.equal(await page.getByRole('checkbox',{checked:true}).count(),0)
    await page.reload()
    await click('Continue without AI')
    await click('Change my choices')
    assert.equal(await page.getByRole('checkbox',{checked:true}).count(),0)
    console.log('PASS study',width)
  }
  assert.deepEqual(errors,[])
} finally {await browser.close()}
