const { launch } = require('./launch.cjs')
const assert = require('node:assert/strict')
const fs = require('node:fs')
;(async () => {
  const { app, p, act, shot, dir, errors } = await launch()
  p.setDefaultTimeout(8000)
  try {
    await shot('edition-home')
    await act('language')
    await p.waitForFunction(() => document.documentElement.lang === 'ug')
    await shot('edition-ug')
    await act('fastCreate')
    await shot('edition-quick')
    await act('close')
    await act('example:sample')
    await shot('edition-ugdesign')
    await act('layouts')
    await shot('edition-covers')
    await act('close')
    await act('view:1')
    await act('editLayout')
    await act('resetPage')
    const shift = async (sel, y) => {
      const a = p.locator('#spread ' + sel).first()
      const rect = await a.boundingBox()
      const x = rect.x + rect.width * 0.45,
        cy = rect.y + rect.height * 0.5
      await p.mouse.move(x, cy)
      await p.mouse.down()
      await p.mouse.move(x + 4, cy + y, { steps: 6 })
      await p.mouse.up()
      await p.waitForTimeout(150)
      const moved = await a.evaluate((n) => n.style.translate)
      assert(moved, sel + ' did not move')
      return moved
    }
    const front = await shift('.headline', -10)
    await act('undoMove')
    assert.equal(
      await p
        .locator('#spread .headline')
        .first()
        .evaluate((n) => n.style.translate),
      '',
    )
    await act('redoMove')
    await shot('edition-drag')
    await act('part:inside')
    await shift('.lead', -7)
    await p.keyboard.press('ArrowDown')
    await shot('edition-inside')
    await act('editLayout')
    await act('part:back')
    await act('backSettings')
    await p.selectOption('#backStyle', 'framed')
    await p.fill('#backText', 'يۇرتۇغ ژۇرنىلى')
    await p.fill('#backCredit', 'YURTUGH 2026')
    await shot('edition-back-dialog')
    await act('saveBack')
    await p.waitForSelector('#spread .rear-framed')
    await act('editLayout')
    await shift('.backline', -12)
    await act('editLayout')
    await shot('edition-back')
    await act('export')
    await act('pdf')
    await p.waitForFunction(() => document.querySelector('#toast').classList.contains('show'))
    assert(fs.existsSync(dir + '/proof.pdf'))
    fs.copyFileSync(dir + '/proof.pdf', 'tests/output/edited.pdf')
    await act('library')
    await p.reload()
    await p.waitForSelector('#shelf .bookitem')
    assert.equal(await p.getAttribute('html', 'lang'), 'ug')
    await act('language')
    await p.locator('#shelf [data-act^="load:"]').first().click()
    assert.equal(
      await p
        .locator('#measure .headline')
        .first()
        .evaluate((n) => n.style.translate),
      front,
    )
    assert.equal(await p.locator('#measure .rear-framed .backline').textContent(), 'يۇرتۇغ ژۇرنىلى')
    await act('part:inside')
    await act('layouts')
    await shot('edition-gallery')
    await act('close')
    await act('library')
    await act('paste')
    await p.fill('#name', 'Field record')
    await p.fill(
      '#body',
      'A working paper about a field study. Measurements were collected over a full year.',
    )
    await act('design')
    await act('part:back')
    await p.selectOption('#backStyle', 'solid')
    await act('saveBack')
    await p.waitForSelector('#spread .rear-solid')
    await act('backSettings')
    await act('hideBack')
    assert.equal(await p.locator('#measure .rear').count(), 0)
    assert.deepEqual(errors, [])
    console.log('Edit, undo, keyboard, RTL, back cover, restart and export passed')
  } catch (e) {
    await shot('edition-err')
    throw e
  } finally {
    await app.close()
  }
})()
