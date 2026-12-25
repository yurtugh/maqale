const { launch } = require('./launch.cjs')
;(async () => {
  const { app, p, act } = await launch()
  try {
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('generate')
      ipcMain.handle('generate', () => new Promise(() => {}))
    })
    await act('example:sample')
    await act('generate')
    await act('promptView')
    await act('runImage')
    await p.waitForSelector('.progressline')
    const session = await p.context().newCDPSession(p)
    await session.send('Performance.enable')
    const m = async () =>
      Object.fromEntries(
        (await session.send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value]),
      )
    const measure = async (label, css) => {
      await p.addStyleTag({ content: css })
      await p.waitForTimeout(450)
      const start = await m()
      await p.waitForTimeout(2500)
      const end = await m()
      console.log(
        label,
        'style recalcs',
        end.RecalcStyleCount - start.RecalcStyleCount,
        'main ms',
        Math.round(1000 * (end.TaskDuration - start.TaskDuration)),
      )
    }
    await measure(
      'baseline',
      '.progressline{background:linear-gradient(90deg,transparent,var(--accent),transparent) 0/50% 100% no-repeat var(--alt);animation:old 2s ease infinite alternate}.progressline:before{display:none}@keyframes old{to{background-position:100%}}',
    )
    await measure('static', '.progressline{animation:none}')
    await measure('optimized', '.progressline{background:var(--alt)}.progressline:before{display:block}')
  } finally {
    await app.close()
  }
})()
