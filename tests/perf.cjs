const { launch } = require('./launch.cjs')
const assert = require('node:assert/strict')
;(async () => {
  const { app, p, act, dir, errors } = await launch()
  console.log(dir)
  try {
    await act('example:sample')
    await act('write')
    const seed = await p.inputValue('#body')
    await p.fill('#body', Array(12).fill(seed).join('\n\n'))
    await p.waitForTimeout(450)
    await act('design')
    await act('part:inside')
    await act('editLayout')
    console.log('chars', seed.length * 12, 'pages', await p.locator('#measure .paper').count())
    await p.mouse.move(100, 100)
    const data = await p.evaluate(() => {
      const click = (k) => document.querySelector('[data-act="' + k + '"]').click()
      const time = (fn) => {
        const t = performance.now()
        fn()
        document.body.offsetHeight
        return Math.round(performance.now() - t)
      }
      const results = []
      function assertMoved() {
        if (!document.querySelector('#spread .lead').style.translate) throw Error('did not move')
      }
      for (let i = 0; i < 5; i++) {
        const tabs = time(() => {
          click('part:cover')
          click('part:inside')
        })
        const n = document.querySelector('#spread .lead')
        n.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 1 }))
        document.querySelector('#spread').dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 }))
        const edit = time(() =>
          document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })),
        )
        assertMoved()
        const layout = time(() => click('interior:' + (i % 2 ? 7 : 0)))
        results.push({ tabs, edit, layout })
      }
      return results
    })
    console.log(data, errors)
    assert.deepEqual(errors, [])
  } finally {
    await app.close()
  }
})()
