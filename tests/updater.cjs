const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const crypto = require('node:crypto')
const { parseFeed, download } = require('../desktop/updater.cjs')
const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519')
const payload = 'installer'
const asset = { bytes: payload.length, sha256: crypto.createHash('sha256').update(payload).digest('hex') }
function feed(version = '1.1.0') {
  const payload = JSON.stringify({
    app: 'com.yurtugh.maqale',
    version,
    assets: { 'Maqale-1.1.0-arm64.dmg': asset, 'Maqale-Setup-1.1.0-x64.exe': asset },
  })
  return JSON.stringify({
    payload,
    signature: crypto.sign(null, Buffer.from(payload), privateKey).toString('base64'),
  })
}
test('Signed stable upgrades only, bound to application, version and platform', () => {
  const text = feed()
  const parse = (system, current = '1.0.9', data = text) => parseFeed(data, current, system, publicKey)
  assert.equal(parse('darwin-arm64').file, 'Maqale-1.1.0-arm64.dmg')
  assert.equal(parse('win32-x64').file, 'Maqale-Setup-1.1.0-x64.exe')
  assert.equal(parse('win32-x64', '1.1.0'), null)
  assert.equal(parse('win32-x64', '1.2.0'), null)
  assert.throws(() => parse('win32-arm64'))
  assert.throws(() => parseFeed(text, '1.0.9', 'darwin-arm64'))
  assert.throws(() => parse('win32-x64', '1.0.9', text.replace('1.1.0', '1.2.0')))
  assert.throws(() => parse('win32-x64', '1.0.9', feed('../bad')))
})
test('Reject changed, truncated, oversized or unavailable files and remove partial downloads', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'maqale-update-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'asset')
  for (const r of [
    new Response('Installer'),
    new Response('part'),
    new Response(payload + '!'),
    new Response(payload, { status: 404 }),
  ]) {
    await assert.rejects(download(r, asset, file, () => {}))
    assert(!fs.existsSync(file))
  }
  let progress
  await download(new Response(payload), asset, file, (n) => (progress = n))
  assert.equal(progress, 100)
  assert.equal(fs.readFileSync(file, 'utf8'), payload)
})
