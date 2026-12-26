let directory = { files: [] }
const localFonts = new Map(),
  loadedFaces = new Map()
const families = {
  Display: 'Serqut Qolay',
  KitabTom: 'ALKATIP Kitab Tom',
  Yazma: 'ALKATIP Yazma',
  Tor: 'ALKATIP Tor',
  TorBold: 'ALKATIP Tor Tom',
  Basma: 'ALKATIP Basma Tom',
  Kitab: 'ALKATIP Kitab',
  Utuq: 'Utuq',
  Georgia: 'Georgia',
}
const roles = { cover: 'Cover title', title: 'Article title', section: 'Section headings', body: 'Body text' }
function validFonts(fonts) {
  const result = {}
  for (const k of Object.keys(roles)) {
    const id = fonts?.[k]
    if (typeof id === 'string' && (Object.hasOwn(families, id) || /^local[a-f0-9]{18}$/.test(id)))
      result[k] = id
  }
  return result
}
async function loadFamily(id) {
  if (!id || Object.hasOwn(families, id) || localFonts.has(id)) return true
  try {
    const data = await window.maqale.font(id)
    if (typeof data !== 'string') return false
    const url = 'url(data:font/ttf;base64,' + data + ')'
    const face = await new FontFace(id, url).load()
    if (!directory.files.some((f) => f.id === id)) return false
    document.fonts.add(face)
    loadedFaces.set(id, face)
    localFonts.set(id, '@font-face{font-family:' + id + ';src:' + url + '}')
    return true
  } catch {
    return false
  }
}
async function loadFonts(choose) {
  if (!window.maqale?.fonts) return
  const result = await window.maqale.fonts(choose)
  if (result.cancelled) return
  if (result.error) {
    notice('Font folder unavailable.')
    return
  }
  for (const [id, face] of loadedFaces) {
    document.fonts.delete(face)
    localFonts.delete(id)
  }
  loadedFaces.clear()
  directory = result
  const used = new Set(docs.flatMap((x) => Object.values(validFonts(x.fonts))))
  for (const id of used) if (!(await loadFamily(id))) notice('A custom font is missing. Using the default.')
  if (choose !== undefined && pages.length && !document.body.matches('.home,.writing')) render()
}
function setPrintFonts(node, doc) {
  for (const [role, id] of Object.entries(validFonts(doc.fonts))) {
    if (!Object.hasOwn(families, id) && !localFonts.has(id)) continue
    node.classList.add('font-' + role)
    node.style.setProperty('--custom-' + role, id + ',KitabTom,serif')
  }
}
function articleFontCSS(doc) {
  return [...new Set(Object.values(validFonts(doc.fonts)))].map((id) => localFonts.get(id) || '').join('')
}
function bindDialog(id, fn) {
  $('#' + id).onclick = async (e) => {
    e.stopPropagation()
    try {
      await fn()
    } catch (err) {
      fail(err.message)
    }
  }
}
const dirLine = () =>
  '<div class="directory"><small data-no-translate>' +
  esc(directory.dir || '') +
  '</small><div>' +
  btn('pickDir', 'Choose folder', 'ghost', 'id="pickDir"') +
  (directory.dir ? btn('clearDir', 'Use bundled fonts', 'ghost', 'id="clearDir"') : '') +
  '</div></div>'
function bindDirectory(show) {
  bindDialog('pickDir', async () => {
    await loadFonts(true)
    show()
  })
  if ($('#clearDir'))
    bindDialog('clearDir', async () => {
      await loadFonts('clear')
      show()
    })
}
function fontDialog(fonts = validFonts(d.fonts)) {
  const opts = [...Object.entries(families), ...directory.files.map((f) => [f.id, f.name])]
  const values = () =>
    Object.fromEntries(
      $$('[data-font-role]')
        .filter((el) => el.value)
        .map((el) => [el.dataset.fontRole, el.value]),
    )
  popup(
    'Fonts',
    '<div class="fontForm">' +
      dirLine() +
      Object.entries(roles)
        .map(
          ([key, title]) =>
            '<label>' +
            title +
            '<select data-font-role="' +
            key +
            '"><option value="">YURTUGH</option>' +
            opts
              .map(
                ([id, name]) =>
                  '<option value="' +
                  id +
                  '" ' +
                  (fonts[key] === id ? 'selected' : '') +
                  '>' +
                  esc(name) +
                  '</option>',
              )
              .join('') +
            '</select></label>',
        )
        .join('') +
      '<div id="fontProof" data-no-translate><b></b><strong></strong><p></p><div></div></div><small>Custom fonts are embedded in HTML exports. Use fonts you can share.</small></div>',
    btn('defaultFonts', 'Use defaults', 'ghost', 'id="defaultFonts"') +
      btn('close', 'Cancel') +
      btn('applyFonts', 'Apply', 'primary', 'id="applyFonts"'),
  )
  const preview = async () => {
    const f = values()
    for (const id of Object.values(f)) if (!(await loadFamily(id))) throw Error('Font unavailable.')
    if (!$('#fontProof')) return
    const samples = [d.title, d.title, sectionNames(d)[1] || category(d), d.body]
    for (const [i, key] of Object.keys(roles).entries()) {
      const node = $('#fontProof').children[i]
      node.style.fontFamily = (f[key] || ['Display', 'Display', 'Yazma', 'KitabTom'][i]) + ',KitabTom,serif'
      node.textContent = samples[i].slice(0, i === 3 ? 135 : 47)
      node.dir = 'auto'
    }
  }
  bindDirectory(() => fontDialog(values()))
  for (const s of $$('[data-font-role]')) s.onchange = () => preview().catch((e) => fail(e.message))
  bindDialog('defaultFonts', () => fontDialog({}))
  bindDialog('applyFonts', async () => {
    await preview()
    d.fonts = values()
    apply(false)
  })
  preview().catch((e) => fail(e.message))
}
function updatePanel(state) {
  const labels = {
    checking: 'Checking for updates…',
    development: 'Updates are available in installed builds.',
    current: 'You have the latest release.',
    available: 'New version available',
    downloading: 'Downloading update…',
    verifying: 'Verifying update…',
    ready: 'Update ready. It will install when you quit Maqale.',
    idle: 'Automatic updates are off.',
    error: 'Update unavailable. Your current version is unchanged.',
  }
  const extra =
    state.phase === 'downloading'
      ? '<progress max="100" value="' + state.percent + '"></progress> ' + state.percent + '%'
      : ''
  const action =
    state.phase === 'ready'
      ? btn('restartUpdate', 'Restart and update', 'primary')
      : state.phase === 'available'
        ? btn('installUpdate', 'Update', 'primary')
        : state.phase === 'error'
          ? btn('checkUpdates', 'Retry', 'primary')
          : ''
  popup(
    'Updates',
    '<div id="updatePanel"><b>Maqale ' +
      MAQALE_VERSION +
      (state.version ? ' → ' + esc(state.version) : '') +
      '</b><p>' +
      (labels[state.phase] || labels.error) +
      '</p>' +
      extra +
      '</div>',
    btn('close', 'Close') + action,
  )
}
async function checkUpdates(manual, install = defaults.autoUpdates) {
  if (!window.maqale?.checkUpdate) return
  if (manual) updatePanel({ phase: 'checking' })
  const result = await window.maqale.checkUpdate(install)
  if (result.phase === 'current') localStorage.setItem('updateCheck', String(Date.now()))
  if (dialog.open && $('#updatePanel')) updatePanel(result)
}
function onFirstLaunch() {
  if (!window.maqale?.fonts) return
  window.maqale.onUpdate?.((state) => {
    const badge = $('#updateReady')
    badge.hidden = state.phase !== 'ready'
    if (dialog.open && $('#updatePanel')) updatePanel(state)
    else if (state.phase === 'ready') notice('Update ready. It will install when you quit Maqale.')
  })
  const scheduled = () => {
    if (
      defaults.autoUpdates &&
      localStorage.getItem('onboarded') &&
      Date.now() - Number(localStorage.getItem('updateCheck') || 0) > 21600000
    )
      checkUpdates(false)
  }
  setInterval(scheduled, 3600000)
  if (!localStorage.getItem('onboarded')) {
    setupDialog()
    return
  }
  document.documentElement.classList.add('setupReady')
  scheduled()
}
function setupDialog() {
  const current = document.documentElement.dataset.theme
  popup(
    'Set up Maqale',
    '<div class="welcome"><div class="welcomeArt" style="background-image:linear-gradient(#11180922,#10170c33),url(' +
      (assets.relief || assets.sky) +
      ')"><img src="' +
      (assets.brass || APPLOGO) +
      '"><b>Maqale</b><small>YURTUGH　/　0.5</small></div><div class="setupForm"><h3>Interface language</h3><div class="switch">' +
      btn('useEnglish', 'English', '', pressed(!ugUI) + ' id="useEnglish" data-no-translate') +
      btn('useUg', 'ئۇيغۇرچە', '', pressed(ugUI) + ' id="useUg" data-no-translate') +
      '</div>' +
      '<h3>Appearance</h3><div class="setupStyles">' +
      Object.entries(themeList)
        .map(
          ([k, [name, bg, layer, accent]]) =>
            '<button data-skin="' +
            k +
            '" aria-pressed="' +
            (k === current) +
            '"><i style="background:linear-gradient(120deg,' +
            layer +
            ' 48%,' +
            bg +
            ' 48%);border-bottom:3px solid ' +
            accent +
            '"></i>' +
            name +
            '</button>',
        )
        .join('') +
      '</div>' +
      '<h3>Font folder</h3><small>Optional. Serqut and ALKATIP are included.</small>' +
      dirLine() +
      '<h3>Codex</h3><div id="setupAccount"></div><p class="privacy">Link translation sends article text, matching terms and image previews to Codex. Adjust image review in Settings.</p><label class="updates"><input type="checkbox" id="autoUpdates" ' +
      (defaults.autoUpdates ? 'checked' : '') +
      '>Download updates automatically and install on quit</label></div></div>',
    btn('finishSetup', 'Open library', 'primary', 'id="finishSetup"'),
  )
  bindDirectory(setupDialog)
  for (const node of $$('[data-skin]'))
    node.onclick = () => {
      setTheme(node.dataset.skin)
      for (const b of $$('[data-skin]')) b.setAttribute('aria-pressed', String(b === node))
    }
  const lang = (v) => {
    ugUI = v
    localStorage.setItem('maqaleLanguage', v ? 'ug' : 'en')
    applyLocale()
    setupDialog()
  }
  bindDialog('useUg', () => lang(true))
  bindDialog('useEnglish', () => lang(false))
  $('#autoUpdates').onchange = (e) => {
    defaults.autoUpdates = e.target.checked
    if (!defaults.autoUpdates) window.maqale.cancelUpdate()
    saveDefaults()
  }
  bindDialog('finishSetup', () => {
    localStorage.setItem('onboarded', '1')
    if (defaults.autoUpdates) checkUpdates(false)
    document.documentElement.classList.add('setupReady')
    close()
    if (document.body.matches('.home')) home()
    else if (!document.body.matches('.writing')) render()
  })
  const account = $('#setupAccount')
  window.maqale.status().then((status) => {
    if (!account.isConnected) return
    account.innerHTML = status.signedIn
      ? icon('circle-check') + 'ChatGPT · Codex'
      : btn('connect', status.missing ? 'Get Codex' : 'Sign in with ChatGPT', 'ghost', 'id="connect"')
    if (!status.signedIn)
      bindDialog('connect', async () => {
        if (status.missing) return window.maqale.getCodex()
        $('#connect').disabled = true
        const r = await window.maqale.connect()
        if (account.isConnected) {
          setupDialog()
          if (r?.error) fail(r.error)
        }
      })
  })
}
