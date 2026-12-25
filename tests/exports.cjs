const { launch } = require('./launch.cjs')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { unzipSync } = require('fflate')
;(async () => {
  const { app, p, act, dir, errors } = await launch()
  async function saved(suffix) {
    for (let n = 0; n < 60; n++) {
      const name = fs.readdirSync(dir).find((f) => f.endsWith(suffix))
      if (name && fs.statSync(dir + '/' + name).size) return dir + '/' + name
      await p.waitForTimeout(110)
    }
    throw Error('Missing ' + suffix)
  }
  try {
    await act('example:sample')
    for (let [action, suffix] of [
      ['html', '.html'],
      ['txt', '.txt'],
      ['json', '.maqale.json'],
    ]) {
      await act('export')
      await act(action)
      let name = await saved(suffix)
      let text = fs.readFileSync(name, 'utf8')
      assert(text.includes('پاراشوتتىن'))
      if (action === 'html') {
        assert(!text.includes('blob:file:'))
        assert(text.includes('data:image'))
      }
    }
    await act('library')
    await act('select')
    await act('allsel')
    await p.evaluate(() => (document.querySelector('#toast').textContent = ''))
    await act('bundle')
    await p.waitForFunction(() => document.querySelector('#toast').textContent === 'File saved')
    const data = unzipSync(fs.readFileSync(await saved('.zip')))
    assert.equal(Object.keys(data).length, 1)
    if (process.env.LEGACY_TEST) {
      let path = process.env.LEGACY_TEST
      const legacy = JSON.parse(fs.readFileSync(path))
      await p.setInputFiles('#open', path)
      await p.waitForFunction(
        (n) => document.querySelector('[data-act="home:library"] small').textContent === String(n),
        1 + legacy.items.filter((x) => !x.archived && !x.error).length,
      )
      console.log('Restored prototype library', legacy.items.length)
    }
    assert.deepEqual(errors, [])
    console.log('HTML, text, JSON and ZIP passed')
  } finally {
    await app.close()
  }
})()
