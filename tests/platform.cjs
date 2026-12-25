const { test } = require('node:test')
const assert = require('node:assert/strict')
const { resolvePlatform, fileStem } = require('../desktop/platform.cjs')
const home = String.raw`C:\Users\Sample User`
const env = {
  Path: String.raw`C:\Windows\system32;C:\Program Files\nodejs`,
  APPDATA: home + '\\AppData\\Roaming',
}
test('Windows CLI and Terjiman paths', () => {
  const bin = home + '\\AppData\\Local\\Programs\\OpenAI\\Codex\\bin\\codex.exe'
  const r = resolvePlatform('win32', env, home, (p) => p === bin)
  assert.equal(r.pathKey, 'Path')
  assert.equal(r.resolve().bin, bin)
  assert.equal(r.bank, env.APPDATA + '\\Terjiman\\library\\glossary.json')
  assert(r.searchPath.includes(';C:\\Program Files\\nodejs'))
  assert.equal(fileStem('CON', true), '_CON')
  assert.equal(fileStem('يۇرتۇغ. ', true), 'يۇرتۇغ')
})
test('npm Windows CLI launches node without a command shell', () => {
  const paths = [
    'C:\\Program Files\\nodejs\\node.exe',
    env.APPDATA + '\\npm\\node_modules\\@openai\\codex\\bin\\codex.js',
  ]
  const r = resolvePlatform('win32', env, home, (p) => paths.includes(p))
  assert.deepEqual(r.resolve(), { bin: paths[0], args: [paths[1]] })
})
test('Mac keeps local glossary and installed Codex app', () => {
  const r = resolvePlatform('darwin', { PATH: '/usr/bin' }, '/Users/test', () => false)
  assert(r.searchPath.includes('/Applications/Codex.app/Contents/Resources:/usr/bin'))
  assert.equal(r.bank, '/Users/test/Library/Application Support/Terjiman/library/glossary.json')
})
