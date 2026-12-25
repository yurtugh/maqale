const { execFileSync } = require('node:child_process')
const path = require('node:path')
exports.default = async ({ appOutDir, electronPlatformName }) => {
  if (electronPlatformName !== 'darwin') return
  const helper = path.join(appOutDir, 'Maqale.app/Contents/Resources/maqale-swap')
  execFileSync('/usr/bin/clang', ['-Os', '-arch', 'arm64', path.join(__dirname, 'swap.c'), '-o', helper])
  execFileSync('/usr/bin/codesign', ['--force', '--sign', '-', helper])
  execFileSync(
    '/usr/bin/codesign',
    ['--force', '--deep', '--sign', '-', path.join(appOutDir, 'Maqale.app')],
    { stdio: 'inherit' },
  )
}
