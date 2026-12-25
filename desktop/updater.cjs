const fs = require('node:fs')
const fsp = fs.promises
const path = require('node:path')
const { createHash, verify } = require('node:crypto')
const { execFile, spawn } = require('node:child_process')
const run = require('node:util').promisify(execFile)
const { newer } = require('./setup.cjs')
const key = require('./update-key.cjs')
const base = 'https://github.com/yurtugh/maqale/releases/'
const maxBytes = 512 * 1024 * 1024

function parseFeed(text, current, system, publicKey = key) {
  const { payload, signature } = JSON.parse(text)
  if (
    typeof payload !== 'string' ||
    !verify(null, Buffer.from(payload), publicKey, Buffer.from(signature, 'base64'))
  )
    throw Error('Invalid update signature')
  const { app, version, assets } = JSON.parse(payload)
  if (
    app !== 'com.yurtugh.maqale' ||
    typeof version !== 'string' ||
    !/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(version)
  )
    throw Error('Invalid release')
  if (!newer(version, current)) return null
  const file = {
    'darwin-arm64': `Maqale-${version}-arm64.dmg`,
    'win32-x64': `Maqale-Setup-${version}-x64.exe`,
  }[system]
  if (!file) throw Error('Unsupported platform')
  const { bytes, sha256 } = assets[file]
  if (
    !Number.isSafeInteger(bytes) ||
    bytes <= 0 ||
    bytes > maxBytes ||
    typeof sha256 !== 'string' ||
    !/^[0-9a-f]{64}$/.test(sha256)
  )
    throw Error('Invalid asset')
  return { file, version, bytes, sha256 }
}

async function receive(response, limit, write) {
  if (!response.ok || Number(response.headers.get('content-length')) > limit)
    throw Error('Update unavailable')
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > limit) throw Error('Oversized update')
    await write(chunk)
  }
  return size
}

async function download(response, asset, destination, progress) {
  const hash = createHash('sha256')
  const stream = await fsp.open(destination, 'wx', 0o600)
  let total = 0
  try {
    await receive(response, asset.bytes, async (chunk) => {
      hash.update(chunk)
      await stream.writeFile(chunk)
      total += chunk.length
      progress(Math.floor((100 * total) / asset.bytes))
    })
    if (total !== asset.bytes || hash.digest('hex') !== asset.sha256)
      throw Error('Update verification failed')
  } catch (e) {
    await stream.close()
    await fsp.unlink(destination)
    throw e
  }
  await stream.close()
}

async function stageMac(image, dir, current, version) {
  if (
    path.basename(current) !== 'Maqale.app' ||
    current.startsWith('/Volumes/') ||
    current.includes('/AppTranslocation/')
  )
    throw Error('Move Maqale to Applications')
  await fsp.access(path.dirname(current), fs.constants.W_OK)
  if ((await fsp.stat(current)).dev !== (await fsp.stat(dir)).dev) throw Error('Different volumes')
  const mount = await fsp.mkdtemp(path.join(dir, 'mount-'))
  const next = path.join(dir, 'Maqale.app')
  await run('/usr/bin/hdiutil', ['attach', '-readonly', '-nobrowse', '-mountpoint', mount, image])
  try {
    await run('/usr/bin/ditto', [path.join(mount, 'Maqale.app'), next])
  } finally {
    await run('/usr/bin/hdiutil', ['detach', mount])
    await fsp.rmdir(mount).catch(() => {})
  }
  await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', next])
  for (const [field, value] of Object.entries({
    CFBundleIdentifier: 'com.yurtugh.maqale',
    CFBundleShortVersionString: version,
  })) {
    const { stdout } = await run('/usr/bin/plutil', [
      '-extract',
      field,
      'raw',
      path.join(next, 'Contents/Info.plist'),
    ])
    if (stdout.trim() !== value) throw Error('Wrong application')
  }
  return next
}

function register({ app, handle, busy, getWindow }) {
  const system = process.platform + '-' + process.arch
  const root = path.join(app.getPath('userData'), 'updates')
  const current = path.resolve(process.execPath, '../../..')
  let preparing = false,
    closing = false,
    pending,
    restart = false,
    active,
    ready,
    state = { phase: 'idle' }
  function publish(phase, version, percent) {
    if (state.phase === phase && state.percent === percent && state.version === version) return state
    state = { phase, version, percent }
    const win = getWindow()
    if (win && !win.isDestroyed()) win.webContents.send('updateStatus', state)
    return state
  }
  async function check(install, signal) {
    publish('checking')
    const request = (url, timeout) =>
      fetch(base + url, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]),
        cache: 'no-store',
      })
    const chunks = []
    await receive(await request('latest/download/latest.json', 20000), 16384, (chunk) => chunks.push(chunk))
    const asset = parseFeed(Buffer.concat(chunks).toString(), app.getVersion(), system)
    if (!asset) return publish('current')
    const { file, version } = asset
    if (!install) return publish('available', version)
    await fsp.mkdir(root, { recursive: true, mode: 0o700 })
    const dir = await fsp.mkdtemp(path.join(root, 'release-'))
    const dest = path.join(dir, file)
    publish('downloading', version, 0)
    await download(await request('download/v' + version + '/' + file, 1800000), asset, dest, (n) =>
      publish('downloading', version, n),
    )
    signal.throwIfAborted()
    publish('verifying', version)
    let target = dest
    if (process.platform === 'darwin') {
      preparing = true
      try {
        target = await stageMac(dest, dir, current, version)
        await fsp.unlink(dest)
      } finally {
        preparing = false
      }
    }
    signal.throwIfAborted()
    ready = { asset, target }
    return publish('ready', version)
  }
  handle('cancelUpdate', () => {
    active?.abort()
    ready = null
    restart = false
    return publish('idle')
  })
  handle('checkUpdate', (install) => {
    if (closing) return state
    if (!app.isPackaged) return { phase: 'development' }
    if (ready) return state
    if (pending) return pending
    active = new AbortController()
    pending = check(install === true, active.signal)
      .catch(() => publish(active.signal.aborted ? 'idle' : 'error'))
      .finally(() => {
        pending = null
        active = null
      })
    return pending
  })
  handle('restartUpdate', () => {
    if (!ready || busy()) return { error: 'busy' }
    restart = true
    setImmediate(() => app.quit())
    return { ok: true }
  })
  app.on('will-quit', (event) => {
    // Let hdiutil finish detaching its read-only volume before Electron exits.
    if (preparing) {
      event.preventDefault()
      if (!closing) {
        closing = true
        pending.finally(() => app.quit())
      }
      return
    }
    if (!ready || busy()) return
    const { asset, target } = ready
    try {
      let exe, args
      if (process.platform === 'darwin') {
        exe = path.join(process.resourcesPath, 'maqale-swap')
        args = [String(process.pid), current, target, restart ? '1' : '0']
      } else {
        if (
          fs.statSync(target).size !== asset.bytes ||
          createHash('sha256').update(fs.readFileSync(target)).digest('hex') !== asset.sha256
        )
          return
        exe = target
        args = ['/S', '--updated', ...(restart ? ['--force-run'] : [])]
      }
      const child = spawn(exe, args, { detached: true, stdio: 'ignore', windowsHide: true })
      child.on('error', () => {})
      child.unref()
    } catch {
      /* Keep the existing installation and retry on the next check. */
    }
  })
  if (app.isPackaged)
    app.whenReady().then(async () => {
      // Only remove earlier staging folders, never a mounted volume or an active download.
      for (const name of await fsp.readdir(root).catch(() => [])) {
        if (!/^release-[A-Za-z0-9]{6}$/.test(name)) continue
        const dir = path.join(root, name)
        try {
          const stat = await fsp.lstat(dir)
          if (!stat.isDirectory() || Date.now() - stat.mtimeMs < 3600000) continue
          if ((await fsp.readdir(dir)).some((n) => n.startsWith('mount-'))) continue
          await fsp.rm(dir, { recursive: true, force: true })
        } catch {}
      }
    })
}
module.exports = { register, parseFeed, download, stageMac }
