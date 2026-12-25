const { launch } = require('./launch.cjs')
const assert = require('node:assert/strict')
const fs = require('node:fs')
;(async () => {
  const { app, p, dir, act, errors, shot } = await launch()
  const images = [0, 1, 2].map(
    (n) => 'data:image/jpeg;base64,' + fs.readFileSync('assets/airborne-' + n + '.jpg').toString('base64'),
  )
  const { sample } = await import('../sample.mjs')
  try {
    await app.evaluate(
      ({ ipcMain }, { images, ug }) => {
        globalThis.artCalls = []
        for (const key of ['read', 'translate', 'generate']) ipcMain.removeHandler(key)
        ipcMain.handle('read', () => ({
          html: '<article><h1>Parachute training</h1><p>Training documents should preserve the full original and all numbers, lists and headings.</p></article>',
        }))
        ipcMain.handle('translate', () => ({
          ...ug,
          translation: { matches: [], hasRules: true, hasBank: true, warnings: [] },
        }))
        ipcMain.handle('generate', async (_, prompt) => {
          const i = globalThis.artCalls.push(prompt) - 1
          await new Promise((r) => setTimeout(r, 180))
          return { pic: images[i], name: i + '.png' }
        })
      },
      { images, ug: sample.ug },
    )
    await shot('fast-library')
    await act('fastCreate')
    await p.fill('#fastURL', 'https://example.org/article')
    await shot('fast-dialog')
    await act('createIssue')
    await p.waitForSelector('#spread .custom')
    await p.waitForFunction(() =>
      document.querySelector('#artPanel .generate')?.innerText.includes('Review cover art'),
    )
    await shot('fast-cover')
    const calls = await app.evaluate(() => globalThis.artCalls)
    assert.equal(new Set(calls).size, 3)
    assert(calls.every((a) => a.includes('East Turkistan')))
    await act('part:inside')
    await shot('fast-inside')
    assert.equal((await p.getAttribute('#measure .opener figure img', 'src')) === images[1], true)
    assert.equal(await p.locator('#measure .in-classic.opener').count(), 1)
    assert.equal(await p.locator('.openingOptions button').count(), 3)
    await act('opener:choice2')
    assert.equal((await p.getAttribute('#measure .opener figure img', 'src')) === images[2], true)
    await act('cropPhoto:65')
    assert.match(await p.locator('#measure .opener figure img').getAttribute('style'), /65%/)
    await act('opener:choice1')
    await act('matchHouse')
    await act('confirmHouse')
    await p.waitForSelector('#spread .edition')
    await act('export')
    await act('pdf')
    await p.waitForFunction(() => document.querySelector('#toast').textContent === 'PDF saved')
    fs.copyFileSync(dir + '/proof.pdf', 'tests/output/quick.pdf')
    await act('part:inside')
    await act('opener:choice2')
    await p.reload()
    await p.waitForSelector('#shelf .bookitem')
    await p.locator('#shelf [data-act^="load:"]').first().click()
    assert.equal((await p.getAttribute('#measure .opener figure img', 'src')) === images[2], true)
    assert.equal(await app.evaluate(() => globalThis.artCalls.length), 3)
    assert.deepEqual(errors, [])
    console.log('Fast Create translated, selected, printed and reopened with replayed services')
  } finally {
    await app.close()
  }
})()
