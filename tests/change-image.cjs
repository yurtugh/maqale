const { launch } = require('./launch.cjs')
const fs = require('node:fs'),
  assert = require('node:assert/strict')
;(async () => {
  const { app, p, act, shot, errors } = await launch()
  const sample = 'data:image/jpeg;base64,' + fs.readFileSync('assets/airborne-1.jpg').toString('base64')
  try {
    await app.evaluate(({ ipcMain }, sample) => {
      ipcMain.removeHandler('generate')
      globalThis.requests = []
      ipcMain.handle('generate', async (e, input) => {
        e.sender.send('imageStage', 'generating')
        if (globalThis.rejectNext) {
          globalThis.rejectNext = false
          return { error: 'Retry this image' }
        }
        globalThis.requests.push({
          prompt: input.prompt,
          portrait: input.portrait,
          ref: input.pic.slice(0, 23),
        })
        await new Promise((ok) => setTimeout(ok, globalThis.requests.length === 1 ? 2600 : 150))
        return { pic: sample }
      })
    }, sample)
    await act('example:sample')
    await act('view:1')
    await p.locator('#spread .edition').click()
    await p.waitForSelector('#changePrompt')
    assert.equal(await p.inputValue('#changePrompt'), '')
    await app.evaluate(() => {
      globalThis.rejectNext = true
    })
    await p.fill('#changePrompt', 'Cloudy skies')
    await act('replaceImage')
    await p.waitForSelector('#warning')
    assert.equal(await p.inputValue('#changePrompt'), 'Cloudy skies')
    assert(await p.isEnabled('#replaceImage'))
    await act('replaceImage')
    await p.waitForSelector('.imageWork b[data-stage=generating]')
    await p.waitForFunction(() => document.querySelector('.imageWork time')?.textContent === '0:01')
    await p.locator('dialog').screenshot({ path: 'tests/output/image-busy.png' })
    await p.keyboard.press('Escape')
    await p.locator('#spread .edition').click()
    await p.waitForSelector('.imageWork b[data-stage=generating]')
    await p.waitForSelector('dialog', { state: 'hidden' })
    assert.equal((await p.getAttribute('#spread .full', 'src')) === sample, true)
    await p.locator('#spread .edition').click()
    await act('restoreImage')
    assert.notEqual(await p.getAttribute('#spread .full', 'src'), sample)
    await act('part:inside')
    const inside = p.locator('#spread figure.inside img').first()
    await inside.click()
    await shot('simple-change')
    assert.equal(await p.locator('dialog select').count(), 0)
    await p.fill('#changePrompt', 'Cloudy morning, light mist')
    await act('replaceImage')
    await p.waitForSelector('dialog', { state: 'hidden' })
    assert.equal((await inside.getAttribute('src')) === sample, true)
    await p.reload()
    await p.locator('#shelf [data-act^="load:"]').first().click()
    await act('part:inside')
    assert.equal((await inside.getAttribute('src')) === sample, true)
    await act('editLayout')
    await inside.click({ force: true })
    await act('restoreImage')
    await act('editLayout')
    await act('part:back')
    await p.locator('#spread .rear').click()
    await act('replaceImage')
    await p.waitForSelector('dialog', { state: 'hidden' })
    const calls = await app.evaluate(() => globalThis.requests)
    assert.deepEqual(
      calls.map((o) => o.portrait),
      [true, false, true],
    )
    assert(
      calls.every(
        (o) =>
          o.ref === 'data:image/jpeg;base64,' &&
          o.prompt.includes('East Turkistan') &&
          o.prompt.includes('balaclavas'),
      ),
    )
    assert(calls[1].prompt.includes('Cloudy morning'))
    assert.deepEqual(errors, [])
    console.log('Click, optional prompt, YURTUGH defaults, cover orientation, undo and reload passed')
  } catch (e) {
    await shot('simple-error')
    throw e
  } finally {
    await app.close()
  }
})()
