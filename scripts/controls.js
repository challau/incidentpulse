import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'

// The caller verifies the loopback origin and demo marker before running this scenario.
export async function exerciseControls(page, screenshots) {
  const origin = new URL(page.url()).origin
  const button = (name) => page.getByRole('button', { name, exact: true }).first()
  const link = (name) => page.getByRole('link', { name, exact: true }).first()
  const field = (name) => page.getByLabel(name, { exact: true }).first()
  const text = (name) => page.getByText(name, { exact: true }).first()
  const ready = () => page.waitForLoadState('networkidle')
  async function viewport(width, height = 860) {
    await page.setViewportSize({ width, height })
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      'Page overflow at ' + width + 'px on ' + page.url(),
    )
  }
  async function post(path, data) {
    const result = await page.request.post(origin + '/api/' + path, {
      headers: { Origin: origin, 'X-IncidentPulse': '1' },
      data,
    })
    assert(result.ok(), path + ' returned ' + result.status())
    return (await result.json()).data
  }
  const create = (name, expectedStatusCode = 200) =>
    post('monitors', { name, url: 'https://demo.test/health', expectedStatusCode })
  await link('Features').click()
  await link('How it works').click()
  await link('Log in').click()
  await button('Show password').click()
  assert.equal(await field('Password').getAttribute('type'), 'text')
  await button('Hide password').click()
  await link('Create account').click()
  await link('Log in').click()
  await link('IncidentPulse').click()
  await link('Get started').click()
  await text('Create your account').waitFor()
  await post('auth/register', {
    name: 'Demo Operator',
    email: 'controls-' + Date.now() + '@example.test',
    password: randomBytes(16).toString('hex') + 'Aa7',
  })
  const failure = await create('Checkout API', 201)
  await create('Accounts')
  await create('Orders API')
  const paused = await create('Storefront')
  // Wait for each scheduled request to persist before exercising manual controls.
  for (let attempt = 0; ; attempt++) {
    const { data } = await (await page.request.get(origin + '/api/monitors')).json()
    if (data.rows.length === 4 && data.rows.every((m) => m.lastCheckedAt)) break
    assert(attempt < 40, 'Initial scheduled checks did not complete')
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  await post('monitors/' + paused._id + '/pause')
  await post('monitors/' + failure._id + '/check')
  await post('monitors/' + failure._id + '/check')
  await page.goto(origin + '/dashboard')
  await link('Review incidents →').waitFor()
  await ready()
  await viewport(1360)
  if (screenshots)
    await page.screenshot({ path: 'client/public/overview.png', animations: 'disabled' })
  await viewport(820)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'workspace')
  await link('Review incidents →').click()
  await link('View').waitFor()
  assert.equal(await field('Status').inputValue(), 'ACTIVE')
  await field('Detection date').selectOption('24h')
  await field('Search incidents').fill('Checkout')
  await link('View').waitFor()
  await viewport(320)
  await link('View').click()
  await button('Save note').click()
  await text('Enter a note').waitFor()
  await viewport(320)
  await button('Open navigation').click()
  await button('Close navigation').click()
  await button('Open navigation').click()
  await link('Monitors').click()
  await button('Actions for Accounts').waitFor()
  await viewport(390)
  await field('Search monitors').fill('Storefront')
  await field('Sort').selectOption('response')
  await field('Status').selectOption('PAUSED')
  const action = async (name, item) => {
    await button('Actions for ' + name).click()
    await page.getByRole('menuitem', { name: item, exact: true }).click()
  }
  await action('Storefront', 'Resume')
  await text('No matching monitors.').waitFor()
  await field('Status').selectOption('')
  await action('Storefront', 'Pause')
  await page.locator('td .PAUSED').waitFor()
  await action('Storefront', 'Edit')
  await field('Check interval').selectOption('300')
  await field('Email notifications').uncheck()
  await button('Save changes').click()
  await text('Monitor updated').waitFor()
  await action('Storefront', 'Delete')
  await button('Cancel').waitFor()
  assert(
    await button('Cancel').evaluate((el) => el === document.activeElement),
    'Cancel must receive focus',
  )
  await button('Cancel').click()
  await action('Storefront', 'Delete')
  await button('Delete monitor').click()
  await text('No matching monitors.').waitFor()
  await field('Search monitors').fill('')
  await action('Accounts', 'Check now')
  await text('Check completed').waitFor()
  await button('Add monitor').click()
  assert(await field('Monitor name').evaluate((el) => el === document.activeElement))
  await button('Close').click()
  for (let n = 1; n <= 8; n++) await create('Worker ' + n)
  await button('Refresh').click()
  await button('Next page').click()
  await button('Previous page').click()
  await link('Checkout API').waitFor()
  await viewport(1024)
  await link('Analytics').click()
  await field('Date range').selectOption('30d')
  await text('Successful checks').waitFor()
  await viewport(820)
  await link('All monitors →').click()
  await link('Accounts').click()
  await field('Date range').selectOption('7d')
  await link('← All monitors').click()
  await link('Overview').click()
  await link('View all →').click()
  await link('View').click()
  await link('← All incidents').click()
  await link('Profile for Demo Operator').click()
  const preferences = page.locator('form').filter({ has: page.getByRole('checkbox') })
  await preferences.getByRole('checkbox').click()
  const saved = page.waitForResponse((r) => r.url().endsWith('/users/preferences'))
  await preferences.getByRole('button').click()
  assert.equal((await saved).status(), 200)
  await viewport(320)
  await button('Log out of all sessions').click()
  await text('Welcome back').waitFor()
  await page.goto(origin + '/missing')
  await link('Return home').click()
  await viewport(1440, 928)
  await ready()
  console.log(
    'Passed dashboard alert, filters, menu actions, modal focus, paging, preferences, navigation and 320–1360px layout checks.',
  )
}
