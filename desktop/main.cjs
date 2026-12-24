const { app, BrowserWindow, ipcMain, dialog, Menu, shell, session } = require('electron')
const { writeFile, mkdir } = require('node:fs/promises')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const run = promisify(execFile)
const smoke = !app.isPackaged && process.env.MAQALE_TEST_DIR
if (smoke) app.setPath('userData', smoke)
app.setName('Maqale')
process.env.PATH = [
  '/opt/homebrew/bin',
  '/usr/local/bin',
  path.join(app.getPath('home'), '.local/bin'),
  '/Applications/Codex.app/Contents/Resources',
  process.env.PATH,
].join(':')
const page = path.join(__dirname, '../out/index.html')
const art = path.join(smoke || app.getPath('documents'), 'Maqale', 'Artwork')
const work = path.join(app.getPath('userData'), 'Image work')
let win,
  job,
  reading = 0
function handle(name, fn) {
  ipcMain.handle(name, async (e, arg) => {
    if (
      !win ||
      e.sender !== win.webContents ||
      e.senderFrame !== win.webContents.mainFrame ||
      e.senderFrame.url !== pathToFileURL(page).href
    )
      throw Error('Unrecognized window')
    try {
      return await fn(arg)
    } catch (err) {
      return { error: err.message }
    }
  })
}
handle('read', async (url) => {
  if (typeof url !== 'string' || reading >= 3) throw Error('Wait for the current imports to finish.')
  reading++
  try {
    const { readPublic } = await import('./import.mjs')
    return { html: await readPublic(new URL(url), AbortSignal.timeout(16000)) }
  } catch (e) {
    throw Error(
      /^(The site|Use a direct|Only public|Choose a webpage|This page)/.test(e.message)
        ? e.message
        : 'Could not read this page. Try pasting the article.',
    )
  } finally {
    reading--
  }
})
let translationJob
handle('terjiman', async () => (await (await import('./translate.mjs')).terjiman()).info)
handle('translate', async (input) => {
  if (!input || typeof input.id !== 'string' || !/^[a-z0-9-]{1,80}$/i.test(input.id))
    throw Error('Invalid article.')
  const { translate } = await import('./translate.mjs')
  if (translationJob) throw Error('Wait for the previous translation to finish.')
  const ctl = new AbortController()
  translationJob = { id: input.id, ctl }
  const target = win.webContents
  try {
    return await translate(input, {
      signal: ctl.signal,
      progress: (data) => {
        if (!target.isDestroyed()) target.send('translationProgress', { id: input.id, ...data })
      },
    })
  } catch (err) {
    if (ctl.signal.aborted) return { cancelled: true }
    if (err.code === 'ENOENT') throw Error('Install Codex CLI and sign in to ChatGPT.')
    throw err
  } finally {
    translationJob = null
  }
})
handle('stopTranslation', (id) => {
  if (id === translationJob?.id) translationJob?.ctl.abort()
})
handle('status', async () => {
  try {
    let { stdout, stderr } = await run('codex', ['login', 'status'], { timeout: 6000 })
    return {
      signedIn: /logged in/i.test(stdout + stderr),
      account: /chatgpt/i.test(stdout + stderr) ? 'ChatGPT' : 'Other',
    }
  } catch (e) {
    return { missing: e.code === 'ENOENT' }
  }
})
handle('artwork', async () => {
  await mkdir(art, { recursive: true })
  const problem = await shell.openPath(art)
  if (problem) throw Error(problem)
  return true
})
handle('generate', async (prompt) => {
  if (job) throw Error('A generation is already running.')
  const { generate } = await import('./imagegen.mjs')
  if (job) throw Error('A generation is already running.')
  job = new AbortController()
  try {
    return await generate(prompt, job.signal, art, work)
  } catch (e) {
    throw Error(
      job.signal.aborted
        ? 'Cancelled'
        : e.code === 'ENOENT'
          ? 'Install Codex CLI and sign in.'
          : 'ImageGen did not finish. Check Codex sign-in and availability, then retry.',
    )
  } finally {
    job = null
  }
})
handle('cancel', () => {
  job?.abort()
})
handle('save', async ({ name, ext, data }) => {
  if (
    !['.html', '.txt', '.json', '.maqale.json', '.zip'].includes(ext) ||
    typeof name !== 'string' ||
    !(typeof data === 'string' || data instanceof Uint8Array)
  )
    throw Error('Invalid export')
  const base =
    name
      .replace(/[^\p{L}\p{N} ._()-]/gu, '')
      .trim()
      .replace(/^\.+/, '')
      .slice(0, 86) || 'Article'
  const file = base + ext
  const result = smoke
    ? { filePath: path.join(smoke, file) }
    : await dialog.showSaveDialog(win, {
        defaultPath: file,
        filters: [{ name: 'Maqale', extensions: [ext.split('.').at(-1)] }],
      })
  if (result.canceled) return false
  await writeFile(result.filePath, data)
  return true
})
handle('pdf', async (name) => {
  const base = String(name || 'Article')
    .replace(/[/\\:*?"<>|\x00-\x1f]/g, '')
    .slice(0, 90)
  const result = smoke
    ? { filePath: path.join(smoke, 'proof.pdf') }
    : await dialog.showSaveDialog(win, {
        defaultPath: base + '.pdf',
        filters: [{ name: 'PDF', extensions: ['pdf'] }],
      })
  if (result.canceled) return false
  const pdf = await win.webContents.printToPDF({
    pageSize: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: false,
    margins: { top: 0, right: 0, bottom: 0, left: 0 },
  })
  await writeFile(result.filePath, pdf)
  return true
})
let rendererReady = false
const pendingCommands = []
handle('ready', () => {
  rendererReady = true
  for (const name of pendingCommands.splice(0)) win.webContents.send('command', name)
})
function command(name) {
  return () => {
    if (!win) create()
    if (!rendererReady) pendingCommands.push(name)
    else win.webContents.send('command', name)
  }
}
function create() {
  rendererReady = false
  win = new BrowserWindow({
    width: 1450,
    height: 950,
    minWidth: 920,
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 22 } }
      : {}),
    minHeight: 640,
    backgroundColor: '#11130f',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  })
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      if (['https:', 'http:'].includes(new URL(url).protocol)) shell.openExternal(url)
    } catch {}
    return { action: 'deny' }
  })
  win.once('ready-to-show', () => (smoke ? win.showInactive() : win.show()))
  win.on('close', (e) => {
    if ((job || translationJob) && !smoke) {
      const choice = dialog.showMessageBoxSync(win, {
        type: 'question',
        message: 'Codex is still working',
        detail: 'Closing stops active jobs. Your source text and completed images are saved.',
        buttons: ['Keep working', 'Stop and close'],
        defaultId: 0,
        cancelId: 0,
      })
      if (!choice) e.preventDefault()
    }
  })
  win.on('closed', () => {
    job?.abort()
    translationJob?.ctl.abort()
    pendingCommands.length = 0
    win = null
  })
  win.loadFile(page)
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (win) {
      win.restore()
      win.show()
      win.focus()
    } else if (app.isReady()) create()
  })
  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_, __, cb) => cb(false))
    session.defaultSession.on('will-download', (e) => e.preventDefault())
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        {
          label: 'Maqale',
          submenu: [
            { role: 'about' },
            { type: 'separator' },
            { label: 'Settings…', accelerator: 'Cmd+,', click: command('preferences') },
            { type: 'separator' },
            { role: 'hide' },
            { role: 'quit' },
          ],
        },
        {
          label: 'File',
          submenu: [
            { label: 'New Article', accelerator: 'Cmd+N', click: command('paste') },
            { label: 'Open Files…', accelerator: 'Cmd+O', click: command('file') },
            { label: 'Library', accelerator: 'Cmd+L', click: command('library') },
            { label: 'Export…', accelerator: 'Cmd+E', click: command('export') },
            { label: 'Save PDF…', accelerator: 'Cmd+P', click: command('pdf') },
            { role: 'close' },
          ],
        },
        { role: 'editMenu' },
        {
          label: 'View',
          submenu: [
            { label: 'Fit Pages', accelerator: 'Cmd+0', click: command('fit') },
            { label: 'Zoom In', accelerator: 'Cmd+=', click: command('more') },
            { label: 'Zoom Out', accelerator: 'Cmd+-', click: command('less') },
            { label: 'Toggle Inspector', accelerator: 'Cmd+Option+I', click: command('panel') },
            { label: 'Toggle Navigator', accelerator: 'Cmd+Option+S', click: command('navigator') },
            { type: 'separator' },
            { role: 'togglefullscreen' },
          ],
        },
        { role: 'windowMenu' },
      ]),
    )
    create()
    app.on('activate', () => {
      if (!win) create()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' || smoke) app.quit()
  })
}
