const { launch } = require('./launch.cjs')
const assert = require('node:assert/strict')
;(async () => {
  const { app, p, act, errors } = await launch()
  try {
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('checkUpdate')
      ipcMain.removeHandler('restartUpdate')
      let attempt = 0
      ipcMain.handle('checkUpdate', (event) => {
        const phase = ['error', 'available', 'ready'][attempt++]
        const state = { phase, version: '0.5.5' }
        event.sender.send('updateStatus', state)
        return state
      })
      ipcMain.handle('restartUpdate', () => {
        globalThis.restartRequested = true
        return { ok: true }
      })
    })
    await act('preferences')
    await act('checkUpdates')
    await p.waitForSelector('[data-act=checkUpdates]:visible')
    assert.equal(await p.locator('[data-act=getRelease]').count(), 0)
    await act('checkUpdates')
    await act('installUpdate')
    await p.waitForSelector('[data-act=restartUpdate]:visible')
    await act('close')
    await p.locator('#updateReady').click()
    assert(await app.evaluate(() => globalThis.restartRequested))
    assert.deepEqual(errors, [])
    console.log('Update retry, install and in-app restart passed')
  } finally {
    await app.close()
  }
})()
