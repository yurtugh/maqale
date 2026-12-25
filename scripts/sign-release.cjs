// Run on the release Mac with the final DMG and NSIS installer in the same folder.
const fs = require('node:fs')
const crypto = require('node:crypto')
const path = require('node:path')
const { version } = require('../package.json')
const key = crypto.createPrivateKey(
  fs.readFileSync(path.join(require('node:os').homedir(), '.config/maqale/update-signing-key.pem')),
)
if (
  crypto.createPublicKey(key).export({ type: 'spki', format: 'pem' }) !== require('../desktop/update-key.cjs')
)
  throw Error('Unexpected Maqale signing key')
const folder = process.argv[2]
const assets = {}
for (const file of [`Maqale-${version}-arm64.dmg`, `Maqale-Setup-${version}-x64.exe`]) {
  const data = fs.readFileSync(path.join(folder, file))
  assets[file] = { bytes: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex') }
}
const payload = JSON.stringify({ app: 'com.yurtugh.maqale', version, assets })
const signature = crypto.sign(null, Buffer.from(payload), key).toString('base64')
fs.writeFileSync(path.join(folder, 'latest.json'), JSON.stringify({ payload, signature }) + '\n')
