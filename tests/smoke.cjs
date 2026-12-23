const assert = require('node:assert/strict')
const { launch } = require('./launch.cjs')
;(async () => {
  const { app, p, act, shot, dir, errors } = await launch()
  console.log('data', dir)
  try {
    await shot('home')
    await act('preferences')
    await shot('settings')
    for (let tab of ['generation', 'library', 'magazine']) {
      await act('pref:' + tab)
      await shot(tab)
    }
    await p.selectOption('[data-default="palette"]', '24')
    await act('close')
    await act('example:sample')
    await shot('design')
    await act('part:inside')
    await act('layouts')
    await shot('gallery')
    await act('close')
    const txt = () =>
      p
        .locator('#measure .flow :is(h3,p,blockquote)')
        .allTextContents()
        .then((a) => a.join('').replace(/\s+/g, ''))
    const original = await txt()
    for (let i = 0; i < 6; i++) {
      let preview = await p.locator('#styles [data-act="interior:' + i + '"] .flow').textContent()
      await act('interior:' + i)
      assert.equal(await p.locator('#measure .opener .flow').textContent(), preview)
      assert.equal(await txt(), original)
      const overflow = await p
        .locator('#measure .flow')
        .evaluateAll((nodes) =>
          nodes.map((x) => [x.scrollWidth - x.clientWidth, x.scrollHeight - x.clientHeight]),
        )
      console.log(i, overflow)
      assert(!overflow.flat().some((x) => x > 2))
      await shot('inside' + i)
    }
    await act('interior:1')
    await act('linkColor')
    await act('palettes')
    await act('series:Education')
    await act('swatch:25')
    await shot('palettes')
    await act('applySwatch')
    await act('part:cover')
    await act('palettes')
    await act('series:Military')
    await act('swatch:8')
    await shot('military')
    await act('applySwatch')
    await act('generate')
    if (await p.locator('.resultsLayout').count()) await act('promptView')
    await shot('prompt')
    assert.equal(await p.locator('.direction:visible').count(), 3)
    assert.match(await p.textContent('#brief'), /East Turkistan/)
    assert((await p.inputValue('#context')).length > 80)
    await act('amount:2')
    assert.equal(await p.locator('.direction:visible').count(), 2)
    await act('amount:3')
    await p.fill('#scene', 'Test sunset')
    await act('close')
    await act('export')
    await act('pdf')
    await p.waitForFunction(() => document.querySelector('#toast').textContent === 'PDF saved')
    await act('library')
    await act('paste')
    await p.fill('#name', 'A long article')
    let body = ('A valley in late spring. '.repeat(22) + '\n\n').repeat(24).trim()
    await p.fill('#body', body)
    await act('design')
    assert.equal(
      await p.locator('#measure .cover').evaluate((x) => x.style.getPropertyValue('--tone')),
      '#154941',
    )
    await act('part:inside')
    for (let n = 0; n < 6; n++) {
      await act('interior:' + n)
      assert.equal(
        (await p.locator('#measure .flow p').allTextContents()).join('').replace(/\s+/g, ''),
        body.replace(/\s+/g, ''),
      )
    }
    await act('library')
    await p.reload()
    await p.waitForSelector('#shelf .bookitem')
    await p.locator('#shelf [data-act^="load:"]').filter({ hasText: 'Airborne' }).first().click()
    await act('generate')
    if (await p.locator('.resultsLayout').count()) await act('promptView')
    assert.equal(await p.inputValue('#scene'), 'Test sunset')
    await act('close')
    console.log('import blocked', await p.evaluate(() => window.maqale.read('https://127.0.0.1/')))
    await act('library')
    await act('translateToggle')
    await p.fill('#links', 'https://www.iana.org/domains/reserved')
    await act('import')
    await p.waitForFunction(
      () => document.querySelector('#shelf .qrow') && !document.querySelector('#shelf .working'),
      null,
      { timeout: 25000 },
    )
    console.log('import', await p.textContent('#shelf'))
    assert.equal(errors.length, 0)
    console.log('desktop checks passed')
  } catch (e) {
    await shot('error')
    throw e
  } finally {
    await app.close()
  }
})()
