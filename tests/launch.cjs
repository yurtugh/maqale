const { _electron } = require('playwright-core')
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os')
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'Maqale-test-'))
async function launch(dir = temp()) {
  const app = await _electron.launch({
    args: ['.'],
    executablePath: process.env.TEST_ELECTRON || require('electron'),
    env: { ...process.env, MAQALE_TEST_DIR: dir },
    timeout: 25000,
  })
  const p = await app.firstWindow()
  await p.waitForSelector('#finishSetup,html.setupReady')
  if (await p.locator('#finishSetup').count()) {
    await p.locator('#finishSetup').click()
    await p.waitForSelector('html.setupReady')
  }
  const errors = []
  p.on('requestfailed', (r) => console.log('Request failed', r.url().slice(0, 80)))
  p.on('pageerror', (e) => {
    console.error(e.message, e.stack?.slice(0, 200))
    errors.push(e.message)
  })
  p.on('console', (msg) => {
    if (msg.type() === 'error') console.log(msg.text().slice(0, 250))
  })
  p.setDefaultTimeout(5000)
  await p.waitForSelector('#shelf .bookitem').catch(async (e) => {
    console.log(
      'page',
      p.url(),
      (await p.textContent('body')).slice(0, 130),
      await p.evaluate(() => !!window.maqale),
    )
    await app.close()
    throw e
  })
  fs.mkdirSync('tests/output', { recursive: true })
  const act = (x) =>
      p
        .locator('[data-act="' + x + '"]:visible')
        .last()
        .click(),
    shot = async (file) => {
      await p.waitForTimeout(250)
      await p.screenshot({ path: 'tests/output/' + file + '.png' })
    }
  return { app, p, act, shot, errors, dir }
}
module.exports = { launch }
if (require.main === module)
  (async () => {
    let { app, p, act, shot } = await launch()
    try {
      console.log('status', await p.evaluate(() => window.maqale.status()))
      await act('example:sample')
      await shot('first')
      await act('part:inside')
      await shot('inside')
      await act('layouts')
      await shot('gallery')
      await act('close')
      await act('part:cover')
      await act('generate')
      await shot('prompt')
      console.log(
        'prompts',
        await p
          .locator('#brief')
          .textContent()
          .then((x) => x.length),
      )
    } finally {
      await app.close()
    }
  })()
