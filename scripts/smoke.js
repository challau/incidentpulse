import { exerciseControls } from './controls.js'
import { chromium } from 'playwright'
import { randomBytes } from 'node:crypto'
import assert from 'node:assert/strict'
const url = new URL(process.env.CLIENT_URL || 'http://localhost:5173')
assert(
  url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname),
  'Use a local demo URL',
)
const screenshots = process.argv.includes('--screenshots')
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 928 } })
page.setDefaultTimeout(8500)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('response', (r) => {
  if (r.status() === 401 && r.url().endsWith('/api/auth/me')) return
  if (r.status() >= 400) errors.push([r.status(), r.url()])
})
const button = (name) => page.getByRole('button', { name, exact: true }).first()
const link = (name) => page.getByRole('link', { name, exact: true }).first()
const field = (name) => page.getByLabel(name, { exact: true }).first()
const text = (name) => page.getByText(name, { exact: true }).first()
async function capture(name) {
  await page.evaluate(() => document.fonts.ready)
  if (screenshots)
    await page.screenshot({ path: 'docs/screenshots/' + name + '.png', animations: 'disabled' })
  assert(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    'Page overflow at ' + name,
  )
}
const email = 'demo-' + Date.now() + '@example.test',
  password = randomBytes(16).toString('hex') + 'Us9'
try {
  await page.goto(url.origin, { waitUntil: 'networkidle' })
  assert.equal(new URL(page.url()).origin, url.origin)
  assert.equal(
    await page.locator('.landing').getAttribute('data-demo'),
    '1',
    'Start npm run demo first',
  )
  if (process.argv.includes('--controls')) await exerciseControls(page, screenshots)
  await capture('landing')
  await page.setViewportSize({ width: 390, height: 844 })
  await capture('mobile')
  await link('Start monitoring').click()
  await field('Full name').fill('Demo Operator')
  await field('Email').fill(email)
  await field('Password').fill(password)
  await field('Confirm password').fill(password)
  await button('Create account').click()
  await text('No monitors yet').waitFor()
  await capture('empty')
  await button('Add monitor').click()
  await field('Monitor name').fill('Checkout API')
  await field('Website URL').fill('https://demo.test/health')
  await field('Expected HTTP status').fill('201')
  await page.getByRole('dialog').getByRole('button', { name: 'Add monitor' }).click()
  await link('Checkout API').click()
  const path = page.url()
  const monitor = async () =>
    (await (await page.request.get(path.replace('/monitors', '/api/monitors'))).json()).data
  async function waitForStatus(status) {
    for (let i = 0; i < 40; i++) {
      const m = await monitor()
      if (m.status === status && m.lastCheckedAt) return m
      await new Promise((ok) => setTimeout(ok, 150))
    }
    throw new Error('Missing state ' + status)
  }
  await waitForStatus('PENDING')
  for (let n = 0; n < 2; n++) {
    const checked = page.waitForResponse((r) => r.url().endsWith('/check'))
    await button('Check now').click()
    assert.equal((await checked).status(), 200)
  }
  await waitForStatus('DOWN')
  await text('Down').waitFor()
  await page.reload({ waitUntil: 'networkidle' })
  await capture('mobile-monitor')
  await page.setViewportSize({ width: 1440, height: 928 })
  await link('Full history →').click()
  await field('Status').selectOption('ACTIVE')
  await button('Clear monitor filter').click()
  await page.reload({ waitUntil: 'networkidle' })
  assert.equal(await field('Status').inputValue(), 'ACTIVE')
  assert.equal(new URL(page.url()).searchParams.has('monitorId'), false)
  await link('View').click()
  await button('Acknowledge').click()
  await text('Acknowledged').waitFor()
  await field('Add a note').fill('Checking the expected HTTP status against the demo endpoint.')
  await button('Save note').click()
  await page.getByText('Investigation note added').waitFor()
  await page.reload({ waitUntil: 'networkidle' })
  await capture('incident')
  await page.goto(path)
  await button('Edit').click()
  await field('Expected HTTP status').fill('200')
  await button('Save changes').click()
  await waitForStatus('UP')
  await link('Overview').click()
  await text('Resolved').waitFor()
  await page.reload({ waitUntil: 'networkidle' })
  await capture('dashboard')
  assert.equal(await link('Review incidents →').count(), 0)
  assert.equal(await page.getByText('25.00%', { exact: true }).count(), 2)
  await link('Analytics').click()
  await field('Date range').selectOption('7d')
  await text('Successful checks').waitFor()
  await link('Monitors').click()
  await link('Checkout API').click()
  await button('Pause').click()
  await button('Resume').click()
  await button('Pause').waitFor()
  await button('Delete').click()
  await button('Delete monitor').click()
  await text('No monitors yet').waitFor()
  await link('Settings').click()
  await field('Full name').fill('Demo Reviewer')
  const saveField = async (name) => {
    const changed = page.waitForResponse((r) => r.url().endsWith('/users/' + name))
    await page
      .locator('.settings form')
      .filter({
        has: page.getByLabel(name === 'profile' ? 'Full name' : 'New password', { exact: true }),
      })
      .getByRole('button', { name: 'Save changes' })
      .click()
    assert.equal((await changed).status(), 200)
  }
  await saveField('profile')
  await link('Profile for Demo Reviewer').waitFor()
  const newPassword = randomBytes(16).toString('hex') + 'Zz7'
  await field('Current password').fill(password)
  await field('New password').fill(newPassword)
  await saveField('password')
  await page.reload({ waitUntil: 'networkidle' })
  await link('Profile for Demo Reviewer').waitFor()
  await button('Log out').click()
  await text('Welcome back').waitFor()
  await field('Email').fill(email)
  await field('Password').fill(newPassword)
  await button('Log in').click()
  await text('Resolved').waitFor()
  await text('No matching monitors.').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Passed mobile and desktop registration, failure, filtering, acknowledgement, notes, recovery, analytics, pause, resume, deletion, profile and password updates and re-login.',
  )
} catch (e) {
  console.log(page.url(), (await page.locator('body').innerText()).slice(0, 1000), errors)
  throw e
} finally {
  await browser.close()
}
