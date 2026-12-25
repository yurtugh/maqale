const { chromium } = require('playwright-core')
const fs = require('node:fs'),
  { execFileSync } = require('node:child_process')
;(async () => {
  const b = await chromium.launch()
  try {
    const p = await b.newPage({ viewport: { height: 1024, width: 1024 } })
    await p.setContent('<body style="margin:0">' + fs.readFileSync('Maqale.svg', 'utf8') + '</body>')
    await p.screenshot({ path: 'out/icon.png', omitBackground: true })
  } finally {
    await b.close()
  }
  if (process.platform !== 'darwin') return
  fs.mkdirSync('out/icon.iconset', { recursive: true })
  for (let d of [16, 32, 128, 256, 512])
    for (let k of [1, 2])
      execFileSync('sips', [
        '-Z',
        String(d * k),
        'out/icon.png',
        '--out',
        'out/icon.iconset/icon_' + d + 'x' + d + (k === 2 ? '@2x' : '') + '.png',
      ])
  execFileSync('iconutil', ['-c', 'icns', 'out/icon.iconset'])
})()
