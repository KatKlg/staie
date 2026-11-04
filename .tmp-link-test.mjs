import { chromium } from 'playwright-core'

const ts = Date.now().toString(36)
const A = { email: `staie-test-a-${ts}@test.dev`, pass: 'TestPass123!', name: 'TestA', username: `testa${ts}` }
const B = { email: `staie-test-b-${ts}@test.dev`, pass: 'TestPass123!', name: 'TestB', username: `testb${ts}` }
console.log('A:', A.email, '@' + A.username)
console.log('B:', B.email, '@' + B.username)

const browser = await chromium.launch({ channel: 'chrome', headless: true })

async function signupAndClaim(ctx, acct, tag) {
  const page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error') console.log(`[${tag} console.error]`, m.text().slice(0, 200)) })
  page.on('pageerror', (e) => console.log(`[${tag} pageerror]`, e.message.slice(0, 200)))
  await page.goto('https://getstaie.web.app/app/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(2000)
  await page.getByRole('button', { name: /new here\? create an account/i }).click()
  await page.getByPlaceholder('Email').fill(acct.email)
  await page.getByPlaceholder('Password').fill(acct.pass)
  await page.getByRole('button', { name: /create account/i }).click()
  await page.waitForTimeout(4000)
  // Username gate
  await page.getByPlaceholder('username').fill(acct.username)
  await page.waitForSelector('text=is yours', { timeout: 10000 })
  await page.getByRole('button', { name: /continue/i }).click()
  await page.waitForTimeout(5000)
  console.log(`[${tag}] claimed @${acct.username}`)
  return page
}

const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 } })
const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 } })
const pageA = await signupAndClaim(ctxA, A, 'A')
const pageB = await signupAndClaim(ctxB, B, 'B')

// As A: open People drawer and link B
async function openDrawer(page, tag) {
  // avatar button in header: circular button with the account initial
  const avatar = page.locator('button:has-text("' + tag === 'A' ? 'T' : 'T' + '")')
  // fall back: last round button in the header
  await page.locator('header button, div:has(> img[alt="staie"]) ~ button').last().click({ timeout: 5000 }).catch(async () => {
    await page.locator('button').last().click()
  })
  await page.waitForTimeout(1500)
}
await openDrawer(pageA, 'A')
const linkInput = pageA.getByPlaceholder("Partner's username...")
await linkInput.waitFor({ timeout: 8000 })
await linkInput.fill(B.username)
await pageA.getByRole('button', { name: /^link$/i }).click()
await pageA.waitForTimeout(5000)
const errVisible = await pageA.locator('text=/doesn.t exist|No staie account|Could not send/i').count()
const sentVisible = await pageA.locator('text=/Request sent to/i').count()
console.log('RESULT as A -> link B:', errVisible ? 'ERROR SHOWN' : sentVisible ? 'REQUEST SENT OK' : 'UNKNOWN')
if (errVisible) console.log('error text:', await pageA.locator('text=/doesn.t exist|No staie account|Could not send/i').first().textContent())

// As B: check incoming request visible in drawer
await openDrawer(pageB, 'B')
const incoming = await pageB.locator('text=/wants to link|accept/i').count()
console.log('B sees incoming request UI:', incoming > 0)

await pageA.screenshot({ path: '.tmp-linkA.png' })
await pageB.screenshot({ path: '.tmp-linkB.png' })
await browser.close()
console.log('done')
