const { launch } = require('./launch.cjs')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { newer } = require('../desktop/setup.cjs')
assert(newer('v0.10.0', '0.4.0'))
assert(!newer('v0.3.0', '0.4.0'))
assert(!newer('0.4.0-rc', '0.3.0'))
;(async () => {
  const { app, p, act, dir, shot, errors } = await launch()
  try {
    const font = process.env.MAQALE_TEST_FONT
    if (font) {
      const folder = path.join(dir, 'Fonts')
      fs.mkdirSync(folder)
      fs.copyFileSync(font, path.join(folder, 'Test-Font.ttf'))
      await app.evaluate(({ dialog }, folder) => {
        dialog.showOpenDialog = async () => ({ filePaths: [folder] })
      }, folder)
    }
    await act('preferences')
    await act('setup')
    await shot('setup-main')
    await act('useUg')
    await shot('setup-ug')
    await act('useEnglish')
    if (font) await act('pickDir')
    await act('finishSetup')
    await act('example:sample')
    await act('fonts')
    const family = font
      ? await p.locator('select[data-font-role=body] option').last().getAttribute('value')
      : 'Tor'
    await p.selectOption('select[data-font-role=body]', family)
    await p.selectOption('select[data-font-role=cover]', 'Basma')
    await shot('fonts')
    await act('applyFonts')
    await p.waitForSelector('#spread .font-body')
    const result = await p
      .locator('#measure .story p')
      .first()
      .evaluate((n) => getComputedStyle(n).fontFamily)
    assert(result.includes(family), result)
    await act('export')
    await act('pdf')
    await p.waitForFunction(() => document.querySelector('#toast').textContent === 'PDF saved')
    fs.copyFileSync(dir + '/proof.pdf', 'tests/output/font-check.pdf')
    await p.reload()
    await p.waitForSelector('#shelf .bookitem')
    await p.locator('#shelf [data-act^="load:"]').first().click()
    await p.waitForSelector('#spread .font-body')
    assert(
      (
        await p
          .locator('#measure .story p')
          .first()
          .evaluate((n) => getComputedStyle(n).fontFamily)
      ).includes(family),
    )
    assert.deepEqual(errors, [])
    console.log('Setup, locale, font loading, export, reopen and version checks passed')
  } catch (e) {
    await shot('setup-err')
    throw e
  } finally {
    await app.close()
  }
})()
