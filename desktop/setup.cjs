const { readFile, writeFile, readdir, lstat } = require('node:fs/promises')
const path = require('node:path')
const { execFile } = require('node:child_process')
const run = require('node:util').promisify(execFile)
const latest = 'https://github.com/yurtugh/maqale/releases/latest'
function newer(candidate, current) {
  const parsed = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(candidate)
  if (!parsed) return false
  const base = current.split('.').map(Number)
  for (let i = 0; i < 3; i++) if (Number(parsed[i + 1]) !== base[i]) return Number(parsed[i + 1]) > base[i]
  return false
}
function register({ handle, app, dialog, shell, getWindow }) {
  const config = path.join(app.getPath('userData'), 'font-directory.json')
  let paths = new Map(),
    signing = false
  handle('fonts', async (choose) => {
    let dir
    if (choose === true) {
      const result = await dialog.showOpenDialog(getWindow(), {
        properties: ['openDirectory'],
        title: 'Maqale · Fonts',
      })
      if (result.canceled) return { cancelled: true }
      dir = result.filePaths[0]
    } else if (choose === 'clear') {
      await writeFile(config, 'null')
      paths.clear()
      return { files: [] }
    } else {
      try {
        dir = JSON.parse(await readFile(config, 'utf8'))
      } catch {}
    }
    if (!dir) return { files: [] }
    const next = new Map(),
      files = []
    for (const entry of (await readdir(dir, { withFileTypes: true })).slice(0, 3000)) {
      if (!entry.isFile() || !/\.(ttf|otf|woff2?)$/i.test(entry.name)) continue
      const stat = await lstat(path.join(dir, entry.name)).catch(() => null)
      if (!stat?.isFile() || stat.size > 12000000) continue
      const id =
        'local' +
        require('node:crypto')
          .createHash('sha256')
          .update([entry.name, stat.size, stat.mtimeMs, stat.ino].join('/'))
          .digest('hex')
          .slice(0, 18)
      next.set(id, path.join(dir, entry.name))
      files.push({ id, name: entry.name.replace(/\.[^.]+$/, '') })
    }
    if (choose === true) await writeFile(config, JSON.stringify(dir), { mode: 0o600 })
    paths = next
    return { dir, files }
  })
  handle('font', async (id) => {
    const file = paths.get(id)
    if (!file) throw Error('Font unavailable.')
    const stat = await lstat(file)
    if (!stat.isFile() || stat.size > 12000000) throw Error('Unsupported font file.')
    return (await readFile(file)).toString('base64')
  })
  handle('checkUpdate', async () => {
    const res = await fetch('https://api.github.com/repos/yurtugh/maqale/releases/latest', {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Maqale' },
      signal: AbortSignal.timeout(9000),
    })
    if (res.status === 404) return { empty: true }
    if (!res.ok) throw Error('Update check unavailable.')
    const data = await res.json()
    return { available: newer(data.tag_name, app.getVersion()), tag: data.tag_name }
  })
  handle('releases', () => shell.openExternal(latest))
  handle('getCodex', () => shell.openExternal('https://developers.openai.com/codex/cli/'))
  handle('connect', async () => {
    if (signing) throw Error('Sign-in is already in progress.')
    signing = true
    const env = { ...process.env }
    delete env.OPENAI_API_KEY
    delete env.CODEX_API_KEY
    try {
      await run(...require('./platform.cjs').command(['login']), { timeout: 180000, env })
      return true
    } catch {
      throw Error('Sign-in did not finish. Check Codex and try again.')
    } finally {
      signing = false
    }
  })
}
module.exports = { register, newer }
