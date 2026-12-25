const { launch } = require('./launch.cjs')
const fs = require('node:fs')
const assert = require('node:assert/strict')
;(async () => {
  const { app, p, act, shot, errors } = await launch()
  p.setDefaultTimeout(15000)
  try {
    const art = 'data:image/jpeg;base64,' + fs.readFileSync('assets/airborne-0.jpg').toString('base64')
    await app.evaluate(({ ipcMain }, art) => {
      for (const k of ['read', 'translate', 'generate', 'photo', 'screen']) ipcMain.removeHandler(k)
      globalThis.requestList = []
      ipcMain.handle('read', (_, url) => ({
        html:
          '<article><h1>One Article: A descriptive title to exercise automated sizing</h1><p>' +
          'Some written material about this topic and its historical significance. '.repeat(140) +
          '</p>' +
          (url.includes('mixed') ? '<img alt="Landscape" src="https://example.org/photo.jpg">' : '') +
          '</article>',
      }))
      ipcMain.handle('photo', () => ({ width: 1900, height: 900, pic: art, thumb: art }))
      ipcMain.handle('screen', () => ({
        photos: [{ id: 0, usable: true, score: 95, scene: 'An open landscape' }],
      }))
      ipcMain.handle('translate', () => ({
        title: 'تارىخ ۋە بۈگۈن',
        body: 'بۇ سىناق ماقالىسى، تارىختىكى ۋەقەلەر ۋە ئۇلارنىڭ بۈگۈنكى كۈنگە كۆرسەتكەن تەسىرى ھەققىدە يېزىلغان. '.repeat(
          105,
        ),
        translation: { matches: [], hasRules: true, hasBank: true, warnings: [] },
      }))
      ipcMain.handle('generate', async (_, req) => {
        globalThis.requestList.push(typeof req === 'string' ? 'cover' : 'plate')
        await new Promise((resolve) => setTimeout(resolve, 120))
        return { pic: art, name: 'fixture.jpg' }
      })
    }, art)
    for (const slug of ['empty', 'mixed']) {
      await p.fill('#links', 'https://example.org/' + slug)
      await act('import')
      await p.waitForSelector('#spread .cover')
      await p.waitForFunction(() => document.querySelectorAll('#measure .story .inside').length === 3)
      const calls = await app.evaluate(() => globalThis.requestList.splice(0))
      assert.equal(calls.filter((s) => s === 'plate').length, slug === 'mixed' ? 2 : 3)
      assert.equal(calls.filter((s) => s === 'cover').length, 1)
      assert.equal(await p.locator('#measure .cover .full').count(), 1)
      assert(
        (await p
          .locator('#measure .story .inside')
          .evaluateAll((nodes) => new Set(nodes.map((n) => n.closest('article').dataset.page)).size)) >= 2,
      )
      await act('library')
    }
    const title =
      'The Orchard System: How Architectural Change Shapes the Future of Food and Sustainable Agriculture'
    const story = {
      format: 'Maqale 1',
      title,
      body: 'A long paragraph in English to check the typography and language of imported articles. '.repeat(
        6,
      ),
      art: 'industry',
      include: true,
      layout: 0,
      brand: true,
      lang: 'ug',
      direction: 'ug',
      spec: ['R', 'NR', 'SD', 'DI', 'SB', 'G'],
    }
    await p.setInputFiles('#open', {
      name: 'issue.maqale.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(story)),
    })
    await p.waitForSelector('#spread .t-NR')
    const metrics = await p.locator('#spread .t-NR').evaluate((c) => {
      const h = c.querySelector('.headline'),
        image = c.querySelector('img.full')
      return {
        dir: h.dir,
        ratio: image.offsetWidth / c.offsetWidth,
        font: getComputedStyle(h).fontFamily,
        overflow: h.scrollWidth - h.clientWidth,
        size: parseFloat(getComputedStyle(h).fontSize),
      }
    })
    assert.equal(metrics.dir, 'ltr')
    assert.equal(metrics.ratio, 1)
    assert(metrics.size >= 43 && metrics.overflow <= 1 && metrics.font.includes('Georgia'))
    assert.equal(await p.locator('#measure .story').first().getAttribute('dir'), 'ltr')
    const bodyType = await p
      .locator('#measure .story .flow p')
      .first()
      .evaluate((paragraph) => {
        const style = getComputedStyle(paragraph)
        return [style.fontSize, style.lineHeight].map(
          (value) => Math.round(((parseFloat(value) * 72) / 96) * 10) / 10,
        )
      })
    assert.deepEqual(bodyType, [14, 22])
    await shot('corrected-cover')
    assert.equal(await p.textContent('#measure .headline'), 'The Orchard System')
    assert.equal(await p.textContent('#measure .lead'), 'The Orchard System')
    assert.equal((await p.locator('#measure .flow p').allTextContents()).join('').trim(), story.body.trim())
    await act('write')
    assert.equal(await p.inputValue('#name'), title)
    await p.fill('#headlineChoice', 'Orchards in Transition')
    await act('design')
    assert.equal(await p.textContent('#measure .headline'), 'Orchards in Transition')
    await act('library')
    await p.reload()
    await p
      .locator('#shelf [data-act^="load:"]')
      .filter({ hasText: 'Orchards in Transition' })
      .first()
      .click()
    assert.equal(await p.textContent('#measure .lead'), 'Orchards in Transition')
    await act('write')
    assert.equal(await p.inputValue('#name'), title)
    await act('library')
    const longTitle =
      'Orchards in Spring: ' +
      'What changes over time in a carefully managed farm — '.repeat(5) +
      'the final harvest'
    const body = 'Testing mixed paragraphs in a multi-page article. '.repeat(140)
    const html =
      '<article><h1>' +
      longTitle +
      '</h1><p>' +
      body +
      '</p><h5>Final section</h5><div>This last paragraph must be retained along with the original text.</div></article>'
    await p.setInputFiles('#open', { name: 'long.html', mimeType: 'text/html', buffer: Buffer.from(html) })
    await p.waitForSelector('#name')
    assert.equal(await p.inputValue('#name'), longTitle)
    assert.match(await p.inputValue('#body'), /This last paragraph must be retained/)
    await act('design')
    assert.equal(await p.textContent('#measure .lead'), 'Orchards in Spring')
    const prose = (await p.locator('#measure .flow p').allTextContents()).join('').replace(/\s+/g, '')
    assert.equal(
      prose,
      (body + 'This last paragraph must be retained along with the original text.').replace(/\s+/g, ''),
    )

    assert.deepEqual(errors, [])
    console.log('English cover and image gap checks passed', metrics)
  } catch (e) {
    await shot('magazine-error')
    throw e
  } finally {
    await app.close()
  }
})()
