const { execFileSync } = require('node:child_process')
const path = require('node:path')
exports.default = async ({ appOutDir, electronPlatformName }) => {
  if (electronPlatformName !== 'darwin') return
  execFileSync(
    '/usr/bin/codesign',
    ['--force', '--deep', '--sign', '-', path.join(appOutDir, 'Maqale.app')],
    { stdio: 'inherit' },
  )
}
