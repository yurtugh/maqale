const { launch } = require('./launch.cjs')
const assert = require('node:assert/strict')
;(async () => {
  const { app, p, act, shot, errors } = await launch()
  try {
    await p.evaluate(() => localStorage.setItem('maqaleDefaults', JSON.stringify({ fillImages: false })))
    await p.reload()
    await p.waitForSelector('#shelf .bookitem')
    await app.evaluate(({ ipcMain }) => {
      globalThis.runs = 0
      globalThis.reads = 0
      ipcMain.removeHandler('read')
      ipcMain.removeHandler('translate')
      ipcMain.handle('read', (_, source) => {
        globalThis.reads++
        const ug = source.includes('/ug')
        return {
          html:
            '<html lang="' +
            (ug ? 'ug' : 'en') +
            '"><body><article><h1>' +
            (ug ? 'كىتاب' : 'Source') +
            '</h1><aside>Do not include</aside><p>' +
            (ug
              ? 'بۇ بىزنىڭ ئۇيغۇرچە ماقالىمىز. بۇ يەردە بىر قىسىم سۆزلەر بار.'
              : 'Here is the article that should survive the failed request.') +
            '</p></article></body></html>',
        }
      })
      ipcMain.handle('translate', async (_, data) => {
        globalThis.runs++
        if (data.body.includes('Do not include')) throw Error('Ads not removed')
        if (globalThis.runs === 1) return { error: 'Offline' }
        await new Promise((ok) => setTimeout(ok, 400))
        return {
          title: 'ماقالە',
          body: 'بۇ بىزنىڭ ئۇيغۇرچە ماقالىمىز.',
          translation: { matches: [], hasRules: true, hasBank: true, warnings: [] },
        }
      })
    })
    const go = async (str) => {
      await p.fill('#links', str)
      await p.press('#links', 'Enter')
    }
    await go('https://example.org/en')
    await p.waitForSelector('[data-act^="retryTranslation:"]')
    await shot('retry')
    await p.locator('[data-act^="retryTranslation:"]').click()
    await p.waitForSelector('#spread .cover:visible')
    assert.equal(await app.evaluate(() => globalThis.reads), 1)
    await act('write')
    assert.match(await p.textContent('#sourcepane'), /survive the failed/)
    await act('library')
    await go('https://example.org/ug\nhttps://example.org/second')
    await p.waitForFunction(
      () => document.querySelectorAll('#shelf .translationRow .badge.designed').length === 2,
    )
    assert.equal(await app.evaluate(() => globalThis.runs), 3)
    await go('https://example.org/cancel')
    await p.locator('[data-act^="stopTranslation:"]').first().click()
    await p.waitForSelector('[data-act^="sourceOnly:"]')
    await p.locator('[data-act^="sourceOnly:"]').click()
    assert.match(await p.inputValue('#body'), /survive the failed/)
    await act('translateDraft')
    await p.waitForSelector('#spread .cover:visible')
    await act('library')
    await act('translateToggle')
    await p.reload()
    await p.waitForSelector('[data-act=translateToggle]')
    assert.equal(await p.locator('[data-act=translateToggle]').getAttribute('aria-pressed'), 'false')
    await go('https://example.org/sourceonly')
    await p.waitForSelector('#shelf .pending')
    assert.equal(await app.evaluate(() => globalThis.runs), 5)
    assert.deepEqual(errors, [])
    console.log(
      'Retry from saved text, batch, Uyghur bypass, cancellation, manual translation and original-only mode passed',
    )
  } catch (e) {
    await shot('translation-ui-error')
    throw e
  } finally {
    await app.close()
  }
})()
