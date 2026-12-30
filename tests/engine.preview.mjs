// MARK: - Browser play through the installed app transport and real demo store.
import assert from 'node:assert/strict'
import { garden, creature, puzzle, quest, quick, hosted } from './intelligence/engine/fixtures.mjs'
import { response } from './intelligence/fixtures.mjs'
export function designResponse(ctx) {
  const bundle=({planet:garden,gardener:creature,quest,puzzle,story:hosted})[ctx.request]?.() || quick()
  return response({offers:[{bundle,premise:{id:'idea',action:'build',topic:'sky',format:'collaboration',concepts:[ctx.request],
    requires:'remote',source:'S05',benefit:'strong',useful:true,fit:'direct',timing:'now',uncertainty:'low',evidence:[]}}]})
}

export async function playScreens({page,target,capture,button}) {
  await page.addStyleTag({content:'.firebase-emulator-warning {top:0; bottom:auto !important; pointer-events:none; font-size:8px;}'})
  if (target==='web') await page.setViewportSize({width:1200,height:940})
  const dismiss=button('Dismiss notification')
  if (await dismiss.isVisible()) await dismiss.click()
  if (target==='dev') {
    const link=page.getByRole('button',{name:/In sync.*Combine two/})
    await link.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}))
    await page.waitForTimeout(500)
    assert.ok((await link.boundingBox()).y>=(await page.locator('.home-activity-wheel').evaluate(n=>n.getBoundingClientRect().bottom))-1)
    await capture('play-offer')
    await link.click()
    await button('Start playing').waitFor()
    await button('‹ Experiences').click()
  } else await button('Experiences').click()
  const main=page.locator('.experience')
  const snap=async (name,selector=main)=>{
    await selector.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}))
    await page.waitForTimeout(600)
    assert.ok(await main.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
    await capture('play-'+name)
  }
  async function create(type) {
    await main.getByLabel('Creative request').fill(type)
    await button('Create with Staie').click()
    await button('Start playing').click()
  }
  const back=()=>main.getByRole('button',{name:'‹ Experiences'}).click()
  await create('planet')
  await button('Dawn moon').click()
  await main.getByLabel('Orbit camera').focus()
  await page.keyboard.press('ArrowRight')
  await snap('planet',main.locator('canvas'))
  await button('Make my move').click()
  await main.getByText('Waiting for the other move').waitFor()
  await back()
  assert.equal(await page.locator('.xp-scene canvas').count(),0)
  await create('gardener')
  await button('Hat').click()
  await snap('gardener',main.locator('canvas'))
  await back()
  await create('puzzle')
  for (const name of ['Venus','Earth','Mars']) await button(name).click()
  await snap('puzzle')
  await button('Make my move').click()
  await main.getByText('Waiting for the other move').waitFor()
  await back()
  await create('quest')
  await main.getByText(/0 of 5 submitted/).waitFor()
  const files=await page.evaluate(()=>Array.from({length:5},(_,i)=>{
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
    ctx.fillStyle='hsl('+(185+i*10)+'deg 50% '+(35+i*6)+'%)';ctx.fillRect(0,0,300,150)
    return canvas.toDataURL().split(',')[1]
  }))
  await main.locator('input[multiple]').setInputFiles(files.map((d,i)=>({name:i+'.png',mimeType:'image/png',buffer:Buffer.from(d,'base64')})))
  await main.getByText(/5 selected/).waitFor()
  await snap('photos')
  await button('Submit all').click()
  await main.getByText('Our discovery').waitFor()
  await back()
  await main.getByLabel('Creative request').waitFor()
  await snap('collection')
  if (target==='dev') {
    await button('Exchange').click()
    const article=page.locator('article[data-activity-target="mediaOffer"]')
    await article.getByRole('button',{name:'Accept Medium'}).click()
    await page.waitForTimeout(800)
    if (!await article.isVisible()) await button('Exchange').click()
    await article.getByRole('button',{name:'Start playing'}).click()
    await article.getByText(/0 of 5 submitted/).waitFor()
    await snap('exchange',article.locator('input[multiple]').locator('..'))
    assert.equal(await article.getByText('Mark complete',{exact:false}).count(),0)
    console.log('PASS Exchange acceptance into shared five-photo session')
  }
  console.log('PASS',target,'X02, X03, X07, X09 direct design, keyboard orbit, spatial move, character, ordering puzzle, five uploads and collection')
}
