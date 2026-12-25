const { _electron } = require('playwright-core')
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os')
const assert = require('node:assert/strict')
;(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'Maqale-pkg-'))
  const app = await _electron.launch({
    executablePath: path.resolve('dist/mac-arm64/Maqale.app/Contents/MacOS/Maqale'),
    args: ['--user-data-dir=' + dir],
  })
  try {
    const p = await app.firstWindow()
    await p.waitForSelector('#finishSetup,html.setupReady')
    if (await p.locator('#finishSetup').count()) {
      await p.waitForTimeout(300)
      await p.screenshot({ path: 'tests/output/onboard.png' })
      await p.locator('#finishSetup').click()
      await p.waitForSelector('html.setupReady')
    }
    p.setDefaultTimeout(7000)
    await p.waitForSelector('#shelf .bookitem')
    const userData = await app.evaluate(({ app }) => app.getPath('userData'))
    console.log('packaged data directory', userData)
    assert.equal(fs.realpathSync(userData), fs.realpathSync(dir))
    const status = await p.evaluate(() => window.maqale.status())
    console.log(status)
    assert.equal(await p.locator('[data-act=translateToggle]').getAttribute('aria-pressed'), 'true')
    const info = await p.evaluate(() => window.maqale.terjiman())
    console.log(info)
    assert(info.hasRules && info.hasBank && info.count > 0)
    await p.locator('[data-act=translationPrefs]').click()
    await p.waitForSelector('#terjimanStatus b')
    await p.getByRole('button', { name: 'Done', exact: true }).click()
    const result = await p.evaluate(() => window.maqale.read('https://www.iana.org/domains/reserved'))
    assert(result.html?.includes('IANA'), result.error || 'no article')
    await p.locator('[data-act="example:sample"]').click()
    await p.locator('[data-act="generate"]').click()
    assert.equal(await p.locator('.artCandidate').count(), 3)
    await p.locator('[data-act="proofMode:cover"]').click()
    await p.waitForTimeout(320)
    assert(
      await p
        .locator('.proofSlot img')
        .evaluateAll((a) => a.length > 3 && a.every((i) => i.naturalWidth > 0)),
    )
    await p.locator('dialog .modalTop button').click()
    await p.close()
    const fresh = app.waitForEvent('window', { timeout: 7000 })
    await app.evaluate(({ Menu }) =>
      Menu.getApplicationMenu()
        .items.find((i) => i.label === 'File')
        .submenu.items.find((i) => i.label === 'New Article')
        .click(),
    )
    const reopened = await fresh
    await reopened.waitForSelector('#body', { timeout: 7000 })
    console.log('Reopened using File > New Article after closing the last window')
    console.log('installed build, import, image previews and account check passed')
  } finally {
    await app.close()
  }
})()
