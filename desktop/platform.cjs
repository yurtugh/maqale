const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
function resolvePlatform(platform, env, home, exists) {
  const win = platform === 'win32'
  const p = win ? path.win32 : path.posix
  const local = env.LOCALAPPDATA || p.join(home, 'AppData', 'Local')
  const roaming = env.APPDATA || p.join(home, 'AppData', 'Roaming')
  const pathKey = win ? Object.keys(env).find((k) => k.toUpperCase() === 'PATH') || 'Path' : 'PATH'
  const extra = win
    ? [
        p.join(local, 'Programs', 'OpenAI', 'Codex', 'bin'),
        p.join(home, '.local', 'bin'),
        p.join(roaming, 'npm'),
      ]
    : [
        '/opt/homebrew/bin',
        '/usr/local/bin',
        p.join(home, '.local/bin'),
        '/Applications/Codex.app/Contents/Resources',
      ]
  const dirs = [...new Set([...extra, ...(env[pathKey] || '').split(p.delimiter)].filter(Boolean))]
  const resolve = () => {
    if (!win) return { bin: 'codex', args: [] }
    for (const dir of dirs) {
      const exe = p.join(dir, 'codex.exe')
      if (exists(exe)) return { bin: exe, args: [] }
      const script = p.join(dir, 'node_modules', '@openai', 'codex', 'bin', 'codex.js')
      if (exists(script)) {
        const node = dirs.map((base) => p.join(base, 'node.exe')).find(exists)
        if (node) return { bin: node, args: [script] }
      }
    }
    return { bin: 'codex.exe', args: [] }
  }
  return {
    win,
    pathKey,
    searchPath: dirs.join(p.delimiter),
    resolve,
    bank: p.join(
      win ? roaming : p.join(home, 'Library', 'Application Support'),
      'Terjiman',
      'library',
      'glossary.json',
    ),
    skill: win
      ? p.join(local, 'Programs', 'Terjiman', 'resources', 'engine', 'skill', 'SKILL.md')
      : '/Applications/Terjiman.app/Contents/Resources/engine/skill/SKILL.md',
  }
}
const runtime = resolvePlatform(process.platform, process.env, os.homedir(), fs.existsSync)
function command(args) {
  const { bin, args: prefix } = runtime.resolve()
  return [bin, [...prefix, ...args]]
}
function fileStem(name, win = runtime.win) {
  if (!win) return name
  const safe = name.replace(/[ .]+$/, '') || 'Article'
  return /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(safe) ? '_' + safe : safe
}
module.exports = { runtime, resolvePlatform, command, fileStem }
