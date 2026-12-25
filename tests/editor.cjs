const { launch } = require('./launch.cjs')
const assert = require('node:assert/strict')
const fs = require('node:fs')
;(async () => {
  const { app, p, act, shot, dir, errors } = await launch()
  try {
    assert.equal(await p.getAttribute('html', 'data-theme'), 'yurtugh')
    await p.waitForSelector('#shelf .bookface .frame')
    await act('example:sample')
    await p.keyboard.press('ArrowLeft')
    await p.waitForSelector('#styles.insideGrid')
    await p.keyboard.press('ArrowRight')
    await p.waitForSelector('#styles:not(.insideGrid)')
    const menu = (label) =>
      app.evaluate(
        ({ Menu }, label) =>
          Menu.getApplicationMenu()
            .items.find((i) => i.label === 'View')
            .submenu.items.find((i) => i.label === label)
            .click(),
        label,
      )
    await menu('Toggle Inspector')
    await p.waitForSelector('body.closed')
    await menu('Toggle Inspector')
    await p.waitForSelector('body:not(.closed) #sidebar')
    await p.evaluate(
      () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))),
    )
    const before = parseInt(await p.textContent('#scale'))
    await menu('Zoom In')
    await p.waitForFunction((n) => parseInt(document.querySelector('#scale').textContent) > n, before)
    assert(parseInt(await p.textContent('#scale')) > before)
    await menu('Fit Pages')
    await p.locator('#navigator [data-act="page:1"]').click()
    await p.waitForSelector('#styles.insideGrid')
    await shot('editor-olive')
    for (const n of [0, 4, 6, 7, 8]) {
      await act('interior:' + n)
      await p.evaluate(() => document.fonts.ready)
      assert.equal(await p.locator('#measure .opener .imprint img').count(), 2)
      assert.equal(await p.locator('#measure .opener .houseRule').count(), 1)
      if (n === 4)
        assert.deepEqual(
          await p.locator('#measure .indexRow').evaluateAll((rows) => rows.map((row) => row.dataset.folio)),
          ['01', '02'],
        )
      await act('export')
      await act('pdf')
      await p.waitForFunction(
        () =>
          document.querySelector('#toast').textContent === 'PDF saved' &&
          document.querySelector('#toast').classList.contains('show'),
      )
      fs.renameSync(dir + '/proof.pdf', 'tests/output/interior-' + n + '.pdf')
      await p.evaluate(() => (document.querySelector('#toast').textContent = ''))
    }
    await act('themes')
    await act('theme:light')
    await act('close')
    await act('interior:6')
    await shot('editor-light')
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(940, 680))
    await p.waitForTimeout(500)
    await shot('editor-small')
    assert.equal(await p.locator('#navigator').isVisible(), false)
    await act('navigator')
    assert.equal(await p.locator('#navigator').isVisible(), true)
    await act('navigator')
    await act('part:cover')
    await act('layouts')
    await p.locator('#compare [data-act="preset:21"]').click()
    await p.waitForSelector('#spread .t-PL')
    await shot('editor-plate')
    await act('library')
    const html =
      '<main><article><h1>Table report</h1><p>' +
      'The local field notes include all the observations for this period. '.repeat(6) +
      '</p><table><tr><th>Location</th><th>Altitude</th></tr><tr><td>Station Valley</td><td>4012</td></tr></table></article></main>'
    await p.setInputFiles('#open', { name: 'report.html', mimeType: 'text/html', buffer: Buffer.from(html) })
    await p.waitForSelector('#body')
    assert.match(await p.inputValue('#body'), /Station Valley.*4012/)
    assert.deepEqual(errors, [])
    console.log('Window, navigation, PDF, plate, theme and table checks passed')
  } catch (e) {
    await shot('editor-error')
    throw e
  } finally {
    await app.close()
  }
})()
