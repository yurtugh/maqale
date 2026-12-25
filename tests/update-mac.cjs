// Exercise the packaged updater against the actual signed release in an isolated app and profile.
const { _electron } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { version } = require('../package.json')
const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'Maqale-update-'))
const folder = path.resolve(process.argv[2])
const bundle = path.join(dir, 'Maqale.app')
const executablePath = path.join(bundle, 'Contents/MacOS/Maqale')
const profile = path.join(dir, 'profile')
const launch = () => _electron.launch({ executablePath, args: ['--user-data-dir=' + profile] })
;(async () => {
  execFileSync('/usr/bin/ditto', ['dist/mac-arm64/Maqale.app', bundle])
  const original = fs.statSync(bundle).ino
  let instance = await launch()
  try {
    const p = await instance.firstWindow()
    await p.waitForSelector('#finishSetup')
    await instance.evaluate(
      ({ app }, { folder, version }) => {
        const fs = process.getBuiltinModule('fs')
        app.getVersion = () => '0.0.1'
        globalThis.fetch = async (url) => {
          if (url === 'https://github.com/yurtugh/maqale/releases/latest/download/latest.json')
            return new Response(fs.readFileSync(folder + '/latest.json'))
          const file = 'Maqale-' + version + '-arm64.dmg'
          if (url === 'https://github.com/yurtugh/maqale/releases/download/v' + version + '/' + file)
            return new Response(fs.createReadStream(folder + '/' + file))
          throw Error('Unexpected request')
        }
      },
      { folder, version },
    )
    await p.evaluate(() => localStorage.setItem('update-test', 'retained'))
    await p.locator('#finishSetup').click()
    const result = await p.evaluate(() => window.maqale.checkUpdate(true))
    console.log('Staging', result)
    assert.equal(result.phase, 'ready')
    await instance.close()
    instance = null
    for (let i = 0; i < 120 && fs.statSync(bundle).ino === original; i++)
      await new Promise((r) => setTimeout(r, 200))
    assert.notEqual(fs.statSync(bundle).ino, original)
    execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', bundle])
    instance = await launch()
    const page = await instance.firstWindow()
    await page.waitForSelector('html.setupReady')
    assert.equal(await page.evaluate(() => localStorage.getItem('update-test')), 'retained')
    assert.equal(await instance.evaluate(({ app }) => app.getVersion()), version)
    console.log('Verified signed Mac swap on quit, relaunch and user data preservation')
  } finally {
    await instance?.close()
  }
  fs.rmSync(dir, { recursive: true, force: true })
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
