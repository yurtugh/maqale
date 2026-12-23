const { execFileSync } = require('node:child_process')
const path = require('node:path')
exports.default = async ({ appOutDir }) =>
  execFileSync(
    '/usr/bin/codesign',
    ['--force', '--deep', '--sign', '-', path.join(appOutDir, 'Maqale.app')],
    { stdio: 'inherit' },
  )
