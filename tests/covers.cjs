const { launch } = require('./launch.cjs')
const assert = require('node:assert/strict')
;(async () => {
  const { app, p, act, errors } = await launch()
  try {
    await act('example:sample')
    let count = 0
    for (const branded of [true, false]) {
      if (!branded) await act('brand')
      for (const protect of [true, false]) {
        await act('custom')
        await p.locator('#tease').check()
        await p.locator('#protect').setChecked(protect)
        await act('setCover')
        await act('layouts')
        await p.waitForSelector('#compare .edition')
        const results = await p.locator('#compare .edition').evaluateAll(async (nodes) => {
          await document.fonts.ready
          return nodes.map((el) => {
            const paper = el.getBoundingClientRect()
            const rects = ['.mast', '.titlebox', '.splitname', '.teasers'].map((s) =>
              el.querySelector(s)?.getBoundingClientRect(),
            )
            const clash = rects.some(
              (r, i) =>
                r &&
                (r.width === 0 ||
                  r.top < paper.top - 1 ||
                  r.left < paper.left - 1 ||
                  r.bottom > paper.bottom + 1 ||
                  r.right > paper.right + 1 ||
                  rects
                    .slice(i + 1)
                    .some(
                      (b) =>
                        b && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top,
                    )),
            )
            return {
              name: el.className,
              clash,
              teasers: !!rects[3],
              narrow: rects[0].width / paper.width < 0.15,
            }
          })
        })
        assert.equal(results.length, 22)
        assert.deepEqual(
          results.filter((x) => x.clash || !x.teasers || (branded && protect && x.narrow)),
          [],
        )
        count += results.length
        await p.locator('dialog .modalTop button').click()
      }
    }
    assert.deepEqual(errors, [])
    console.log(count, 'gallery compositions passed')
  } finally {
    await app.close()
  }
})()
