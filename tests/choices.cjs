const { launch } = require('./launch.cjs')
const assert = require('node:assert/strict')
const fs = require('node:fs')
;(async () => {
  const { app, p, act, dir, shot, errors } = await launch()
  const pics = [0, 1, 2].map(
    (i) => 'data:image/jpeg;base64,' + fs.readFileSync('assets/airborne-' + i + '.jpg').toString('base64'),
  )
  try {
    await app.evaluate(({ ipcMain }, images) => {
      ipcMain.removeHandler('generate')
      globalThis.calls = []
      ipcMain.handle('generate', async (e, prompt) => {
        const n = globalThis.calls.length
        globalThis.calls.push(prompt)
        await new Promise((ok) => setTimeout(ok, 330))
        return { pic: images[n], name: n + '.png' }
      })
    }, pics)
    await act('example:sample')
    await act('generate')
    await shot('images')
    await act('proofMode:cover')
    await shot('compare')
    await act('promptView')
    await act('runImage')
    await p.waitForSelector('.progressline')
    await act('close')
    await p.waitForFunction(() =>
      document.querySelector('#artPanel .generate').innerText.includes('Review cover art'),
    )
    const requests = await app.evaluate(() => globalThis.calls)
    assert.equal(new Set(requests).size, 3)
    assert(requests.every((s) => s.includes('East Turkistan') && s.includes('Article excerpts')))
    await act('generate')
    assert.equal(await p.locator('.artCandidate').count(), 3)
    await act('pickArt:1')
    await act('newArt')
    await p.waitForSelector('#spread .custom')
    await shot('selected')
    await act('library')
    await p.reload()
    await p.locator('#shelf [data-act^="load:"]').first().click()
    await p.waitForSelector('#spread .custom')
    await act('generate')
    assert.equal(await p.locator('.artCandidate').count(), 3)
    assert.equal(await p.locator('[data-act="pickArt:1"]').getAttribute('aria-pressed'), 'true')
    await act('close')
    await act('library')
    await act('preferences')
    await act('pref:library')
    await act('backup')
    await p.waitForFunction(() => document.querySelector('#toast').textContent === 'File saved')
    assert.equal(JSON.parse(fs.readFileSync(dir + '/Maqale library.json')).items[0].artOptions.length, 3)
    assert.deepEqual(errors, [])
    console.log(
      'Three unique prompts, image selection, persistence and backup passed with replayed responses',
    )
  } finally {
    await app.close()
  }
  const restored = await launch()
  try {
    await restored.p.setInputFiles('#open', dir + '/Maqale library.json')
    await restored.p.locator('#shelf [data-act^="load:"]').first().click()
    await restored.p.waitForSelector('#spread .custom')
    await restored.act('generate')
    assert.equal(await restored.p.locator('.artCandidate').count(), 3)
    console.log('Restored three images in a new library')
  } finally {
    await restored.app.close()
  }
})()
