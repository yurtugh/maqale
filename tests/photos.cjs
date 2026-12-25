const { launch } = require('./launch.cjs')
const fs = require('node:fs'),
  assert = require('node:assert/strict')
;(async () => {
  const { app, p, act, shot, dir, errors } = await launch()
  const pics = [0, 1].map(
    (i) => 'data:image/jpeg;base64,' + fs.readFileSync('assets/airborne-' + i + '.jpg').toString('base64'),
  )
  try {
    await app.evaluate(({ ipcMain }, pics) => {
      for (const k of ['read', 'screen', 'photo', 'generate']) ipcMain.removeHandler(k)
      globalThis.photoCalls = []
      ipcMain.handle('read', () => ({
        html: '<html lang="ug"><article><h1>پاراشوتتىن سەكرەش</h1><p>بۇ ماقالىدە پاراشوتتىن سەكرەش ۋە ھەربىي تەلىم ھەققىدە تەپسىلىي مەلۇمات بېرىمىز.</p><h2>مەشىق</h2><figure><img src="/photo.jpg" srcset="/small.jpg 400w, /large.jpg 1920w" alt="parachute"></figure><p>مەشىق ئۈچۈن پاراشوتتىن سەكرەش ئىنتايىن مۇھىم. مەشىق ئايروپىلاندا باشلىنىدۇ.</p><img src="/logo.jpg"><h2>Related stories</h2><img src="/unrelated.jpg"></article></html>',
      }))
      ipcMain.handle('photo', (_, url) => {
        globalThis.photoCalls.push(url)
        return { pic: pics[0], thumb: pics[0], width: 1920, height: 1080 }
      })
      ipcMain.handle('screen', () => ({
        photos: [
          {
            id: 0,
            score: 96,
            usable: true,
            scene: 'A parachutist descending under a canopy.',
            uniforms: true,
          },
        ],
      }))
      ipcMain.handle('generate', (_, value) => {
        if (typeof value === 'string') return { pic: pics[0] }
        globalThis.photoCalls.push([value.pic === pics[0], value.prompt])
        return { pic: pics[1] }
      })
    }, pics)
    await p.fill('#links', 'https://example.org/article')
    await act('import')
    await p.waitForSelector('#spread .cover')
    await act('part:inside')
    await act('photos')
    await p.waitForSelector('#imagePrompt')
    assert.equal(await p.inputValue('#photoSection'), '1')
    await p.selectOption('#sectionStyle', '1')
    await p.fill('#imagePrompt', 'Cold dawn, use a miniature mountain landscape')
    await act('recreatePhoto')
    await p.waitForSelector('[data-act=useGenerated]')
    await shot('section-compare')
    await act('useGenerated')
    const calls = await app.evaluate(() => globalThis.photoCalls)
    assert.equal(calls.length, 2)
    assert.equal(calls[0], 'https://example.org/large.jpg')
    assert(
      calls[1][0] &&
        ['Axonometric', 'Cold dawn', 'balaclavas', 'East Turkistan'].every((s) => calls[1][1].includes(s)),
    )
    assert((await p.locator('#measure figure img').first().getAttribute('src')) === pics[1])
    await act('photos')
    await act('useOriginal')
    assert((await p.locator('#measure figure img').first().getAttribute('src')) === pics[0])
    await act('part:back')
    await p.selectOption('#backStyle', 'topo')
    await act('saveBack')
    await shot('topo-proof')
    for (const kind of ['patch', 'solid', 'framed', 'bleed']) {
      await act('backSettings')
      await p.selectOption('#backStyle', kind)
      await act('saveBack')
      await shot(kind + '-proof')
    }
    assert.deepEqual(errors, [])
    console.log(
      'Source selection, section prompt, attached reference, comparison, undo and five back styles passed',
    )
  } catch (e) {
    await shot('photos-error')
    throw e
  } finally {
    await app.close()
  }
})()
