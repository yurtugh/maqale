import { directions, excerpt, military, prompts } from './prompts.cjs'
let task = null,
  pickedArt = 0,
  composeView = false
function readArt(obj) {
  const meta = {}
  if (Array.isArray(obj.artOptions))
    meta.artOptions = obj.artOptions
      .slice(0, 3)
      .filter(
        (x) => x && typeof x.pic === 'string' && /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(x.pic),
      )
      .map((x) => ({
        pic: x.pic,
        name: String(x.name || '').slice(0, 100),
        index: [0, 1, 2].includes(x.index) ? x.index : 0,
        prompt: String(x.prompt || '').slice(0, 5100),
        zone: x.zone === 'right' ? 'right' : 'middle',
      }))
  if (obj.instructions) meta.instructions = cleanInstructions(obj.instructions)
  return meta
}
function cleanInstructions(x) {
  const text = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '')
  return {
    scene: text(x.scene, 400),
    context: text(x.context, 950),
    mode: ['masked', 'beard', 'none'].includes(x.mode) ? x.mode : 'none',
    zone: ['right', 'middle', 'left'].includes(x.zone) ? x.zone : 'right',
    amount: [1, 2, 3].includes(x.amount) ? x.amount : 3,
    style: text(x.style, 320),
    variants: directions.map(([, desc], i) => text(x.variants?.[i], 320) || desc),
  }
}
function articlePrompt(x) {
  return cleanInstructions({
    scene: [x.title, x.subtitle].filter(Boolean).join(' — '),
    context: defaults.context ? excerpt(x) : '',
    style: defaults.style,
    mode: military(x) ? 'masked' : 'none',
    zone: 'right',
    amount: defaults.amount,
  })
}
function artChoices() {
  return task?.id === d.id ? task.completed : d.artOptions || []
}
function studioButton() {
  const b = $('#artPanel .generate')
  if (!b) return
  b.title = 'Edit image prompts and compare Codex artwork'
  const loading = task?.id === d.id
  b.innerHTML =
    icon('sparkles') +
    (loading
      ? 'Creating ' + task.number + ' of ' + task.count + '…'
      : artChoices().length
        ? 'Review cover art · ' + artChoices().length
        : 'ImageGen · Edit prompts')
}
function artDialog() {
  pickedArt = Math.max(
    0,
    artChoices().findIndex((x) => x.pic === d.pic),
  )
  composeView = false
  if (task?.id === d.id || artChoices().length) resultsView()
  else promptView()
}
function tabs(show) {
  return (
    '<div class="switch studioTabs">' +
    btn('promptView', 'Prompts', '', pressed(!show)) +
    btn(
      'resultsView',
      'Images · ' + artChoices().length,
      '',
      pressed(show) + (!artChoices().length && task?.id !== d.id ? ' disabled' : ''),
    ) +
    '</div>'
  )
}
function promptView() {
  if (task?.id === d.id) return resultsView()
  const prompt = d.instructions || articlePrompt(d)
  const options = (items, v) =>
    items
      .map(([k, n]) => '<option value="' + k + '" ' + (v == k ? 'selected' : '') + '>' + n + '</option>')
      .join('')
  const left =
    '<div class="promptSide"><label>Subject and setting<textarea dir="auto" id="scene" maxlength="400">' +
    esc(prompt.scene) +
    '</textarea></label>' +
    '<label>Article context<textarea dir="auto" id="context" maxlength="950" placeholder="Optional excerpts that inform the imagery">' +
    esc(prompt.context) +
    '</textarea></label>' +
    '<div class="axis"><label>People<select id="people">' +
    options(
      [
        ['none', 'No military units'],
        ['masked', 'Multicam balaclava'],
        ['beard', 'Full dark beard'],
      ],
      prompt.mode,
    ) +
    '</select></label>' +
    '<label>Subject position<select id="zone">' +
    options(
      [
        ['right', 'Right'],
        ['middle', 'Center'],
        ['left', 'Left'],
      ],
      prompt.zone,
    ) +
    '</select></label></div>' +
    '<label>Art direction<textarea id="artStyle" maxlength="320">' +
    esc(prompt.style) +
    '</textarea></label>' +
    btn('resync', icon('refresh-cw') + 'Refresh subject and excerpts from article', 'textbtn') +
    '</div>'
  const right =
    '<div class="directionSide"><div class="row"><b>Variations</b><div class="switch">' +
    [1, 2, 3].map((i) => btn('amount:' + i, i, '', pressed(i === prompt.amount))).join('') +
    '</div></div>' +
    directions
      .map(
        ([name], i) =>
          '<label class="direction" ' +
          (i >= prompt.amount ? 'hidden' : '') +
          '><span>' +
          num(i + 1) +
          ' &nbsp; ' +
          name +
          '</span><textarea id="angle' +
          i +
          '" maxlength="320">' +
          esc(prompt.variants[i]) +
          '</textarea></label>',
      )
      .join('') +
    '<details id="exact"><summary>Review full prompts</summary><div id="brief"></div></details></div>'
  popup(
    'Cover studio',
    tabs(false) +
      '<div class="promptLayout">' +
      left +
      right +
      '</div><div class="hint" id="consent">Codex receives the prompts shown here, including any excerpts. Each image counts toward your usage. Originals stay in your Artwork folder.</div>',
    btn('copyBrief', 'Copy prompts', 'ghost') +
      btn(
        'runImage',
        icon('sparkles') + 'Generate ' + prompt.amount + (prompt.amount === 1 ? ' image' : ' images'),
        'white',
        task ? 'disabled' : '',
      ),
  )
  const root = $('.promptLayout')
  root.dataset.amount = prompt.amount
  root.oninput = () => updateInstructions(true)
  updateInstructions(false)
  if (task) $('#consent').textContent = 'Finish the current article’s images before starting another set.'
}
function updateInstructions(store) {
  const n = +$('.promptLayout').dataset.amount
  const now = cleanInstructions({
    scene: $('#scene').value,
    context: $('#context').value,
    style: $('#artStyle').value,
    mode: $('#people').value,
    zone: $('#zone').value,
    amount: n,
    variants: directions.map((_, i) => $('#angle' + i).value),
  })
  if (store) {
    d.instructions = now
    save()
  }
  const list = prompts(now).slice(0, n)
  $('#brief').textContent = list.map((s, i) => num(i + 1) + '   ' + directions[i][0] + '\n' + s).join('\n\n')
  return { now, list }
}
async function runBatch(quickDoc = null) {
  if (photoTask) return fail('ImageGen is busy.')
  if (task || !local) return
  if (!quickDoc && fastId) return fail('Fast Create has an image job pending.')
  if (!quickDoc && !$('#scene').value.trim()) return fail('Add a subject before generating.')
  const { now, list } = quickDoc
    ? { now: quickDoc.instructions, list: prompts(quickDoc.instructions) }
    : updateInstructions(true)
  const doc = quickDoc || d,
    current = { id: doc.id, number: 1, count: list.length, cancel: false, errors: [], completed: [] }
  task = current
  pickedArt = 0
  composeView = false
  const completed = current.completed
  if (!quickDoc) resultsView()
  studioButton()
  try {
    for (const [i, prompt] of list.entries()) {
      if (current.cancel) break
      current.number = i + 1
      refreshArt(current)
      try {
        const r = await window.maqale.generate(prompt)
        if (current.cancel) break
        if (r.error) {
          current.errors.push(r.error)
          if (r.error.includes('Install')) break
          continue
        }
        completed.push({ ...r, index: i, zone: now.zone, prompt })
        if (completed.length === 1 && !quickDoc) delete doc.innerArt
        doc.artOptions = [...completed]
        if (quickDoc && completed.length === 1 && !doc.pic && doc.art === 'none') {
          doc.art = 'custom'
          doc.pic = r.pic
          doc.protect = true
          doc.usePhoto = true
          if (d.id === doc.id) {
            artURLs()
            if (!document.body.matches('.home,.writing')) render()
          }
        }
        if (quickDoc && completed.length === 2 && doc.usePhoto && doc.pic === completed[0].pic) {
          doc.usePhoto = false
          doc.innerArt = 1
          if (d.id === doc.id && !document.body.matches('.home,.writing')) render()
        }
        if (d.id === doc.id && designTab === 'inside' && !document.body.matches('.home,.writing'))
          designPanel()
        persist(doc)
        if (quickDoc && document.body.classList.contains('home')) refresh()
        refreshArt(current)
        if (!dialog.open || !$('.resultsLayout'))
          notice('Image ' + completed.length + ' ready · ' + pretty(doc))
      } catch {
        current.errors.push('ImageGen was interrupted.')
      }
    }
  } finally {
    task = null
    const message =
      (current.cancel ? 'Generation cancelled. ' : current.errors.length ? current.errors[0] + ' ' : '') +
      completed.length +
      ' of ' +
      current.count +
      ' images saved.'
    if (d.id === doc.id && dialog.open && $('.resultsLayout')) resultsView(message)
    else notice(message)
    studioButton()
  }
}
function refreshArt(job) {
  if (d.id !== job.id) return
  studioButton()
  if (dialog.open && $('.resultsLayout')) resultsView()
}
function resultsView(message = '') {
  const list = artChoices(),
    busy = task?.id === d.id
  pickedArt = Math.min(pickedArt, Math.max(0, list.length - 1))
  const cards = list
    .map((x, i) =>
      btn(
        'pickArt:' + i,
        '<div class="proofSlot"></div><span>' +
          num(x.index + 1) +
          ' &nbsp; ' +
          directions[x.index][0] +
          icon('circle-check') +
          '</span>',
        'artCandidate',
        pressed(i === pickedArt),
      ),
    )
    .join('')
  const placeholders = busy
    ? Array.from(
        { length: Math.max(0, task.count - list.length) },
        (_, i) =>
          '<div class="waiting">' +
          icon(i ? 'clock-3' : 'sparkles') +
          (i ? 'Queued' : 'Generating…') +
          '</div>',
      ).join('')
    : ''
  const text = busy
    ? task.cancel
      ? 'Cancelling…'
      : 'Creating image ' + task.number + ' of ' + task.count + ' · You can keep editing.'
    : message || 'Inspect faces, shoulder patches and headline clearance before applying.'
  popup(
    'Cover studio',
    tabs(true) +
      '<div class="resultsLayout"><div class="resultsTop"><div class="hint">' +
      esc(text) +
      '</div><div class="switch">' +
      btn('proofMode:art', 'Photo', '', pressed(!composeView)) +
      btn('proofMode:cover', 'Cover', '', pressed(composeView)) +
      '</div></div><div class="artResults">' +
      cards +
      placeholders +
      '</div>' +
      (busy ? '<div class="progressline"></div>' : '') +
      '</div>',
    btn('artFolder', icon('folder-open') + 'Artwork', 'ghost') +
      (busy
        ? btn('cancelArt', 'Cancel generation', 'ghost') +
          btn('close', 'Keep working', 'ghost') +
          (list.length ? btn('newArt', 'Use on cover', 'white') : '')
        : btn('promptView', 'Edit prompts', 'ghost') +
          btn('newArt', 'Use on cover', 'white', list.length ? '' : 'disabled')),
  )
  $$('.proofSlot').forEach((root, i) => {
    let a = list[i]
    if (!composeView) {
      const img = new Image()
      img.src = a.pic
      root.append(img)
      return
    }
    const old = assets.custom,
      len = issue.length
    try {
      assets.custom = a.pic
      const proof = cover({ ...d, art: 'custom', protect: a.zone === 'right' })
      fitFrame(proof, root)
      proof.remove()
    } finally {
      assets.custom = old
      issue.length = len
    }
  })
  if (busy) $('[data-act=promptView]').disabled = true
}
function acceptArt() {
  const image = artChoices()[pickedArt]
  if (!image) return
  d.art = 'custom'
  d.pic = image.pic
  d.protect = image.zone === 'right'
  d.include = true
  designTab = 'cover'
  apply(true, true)
}
async function studioAction(fn, v) {
  switch (fn) {
    case 'pref':
      preferencesView(v)
      break
    case 'palettes':
      palettePicker()
      break
    case 'series':
      palettePicker(v)
      break
    case 'swatch':
      candidate = +v
      previewPalette()
      break
    case 'applySwatch':
      designAction('color', candidate)
      break
    case 'artFolder': {
      const result = await window.maqale.artwork()
      if (result?.error) fail(result.error)
      break
    }
    case 'amount':
      $('.promptLayout').dataset.amount = v
      updateInstructions(true)
      promptView()
      break
    case 'resync':
      $('#scene').value = articlePrompt(d).scene
      $('#context').value = excerpt(d)
      updateInstructions(true)
      break
    case 'promptView':
      promptView()
      break
    case 'resultsView':
      resultsView()
      break
    case 'runImage':
      runBatch()
      break
    case 'pickArt':
      pickedArt = +v
      $$('.artCandidate').forEach((card, i) => card.setAttribute('aria-pressed', i === pickedArt))
      break
    case 'proofMode':
      composeView = v === 'cover'
      resultsView()
      break
    case 'newArt':
      acceptArt()
      break
    case 'copyBrief':
      try {
        await navigator.clipboard.writeText($('#brief').textContent)
        $('[data-act=copyBrief]').textContent = 'Copied'
      } catch {
        $('#exact').open = true
        fail('Select the prompt text to copy it.')
      }
      break
    case 'cancelArt':
      if (task) {
        task.cancel = true
        resultsView()
        await window.maqale.cancel()
      }
      break
  }
}

// Only explicit user actions can arm automatic art. Never replay from a backup or restart.
let fastId = ''
function quickView() {
  if (!local) return notice('Open the desktop app to use Fast Create.')
  if (task || photoTask || fastId) return notice('Finish the active image or Fast Create job first.')
  popup(
    'Fast Create',
    '<div class="quick"><label>Public article link<input type="url" id="fastURL" placeholder="https://…" value="' +
      esc($('#links').value.trim()) +
      '"></label><h3>YURTUGH · A4 magazine</h3><p>Extract the article, translate and proofread it in Uyghur, then choose a cover based on the headline and sections. Existing Uyghur text stays intact.</p><p>Codex receives the cleaned text, matching terms and illustration briefs. This uses your subscription for translation and three ImageGen requests. The first photo goes on the cover and the second inside. Review the other choices before exporting.</p></div>',
    btn('close', 'Cancel') + btn('createIssue', 'Create article', 'primary'),
  )
  $('#fastURL').focus()
  $('#fastURL').onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      startQuick()
    }
  }
}
function startQuick() {
  const value = $('#fastURL').value.trim()
  if (!value || /\s/.test(value)) return fail('Enter one public article link.')
  let url
  try {
    url = new URL(value.includes('://') ? value : 'https://' + value)
  } catch {
    return fail('Enter a valid link.')
  }
  if (url.protocol !== 'https:' || url.username || url.password) return fail('Use a public HTTPS link.')
  if (task || photoTask || fastId) return fail('Another image job is active.')
  close()
  $('#links').value = url.href
  enqueue(true)
}
function prepareIssue(x, quick = true) {
  const sections = teaserText(x).length
  const long = Array.from(x.title).length > 46
  const training = ['Training', 'تەلىم ۋە مەشىق'].includes(category(x))
  const spec = long
    ? ['B', 'BB', 'BT', 'DI', 'SB', 'G']
    : training
      ? ['B', 'BL', 'DG', 'BR', 'SB', 'L']
      : sections >= 2
        ? ['R', 'BL', 'SD', 'DI', '2C', 'G']
        : ['R', 'PE', 'DG', 'BR', 'SB', 'H']
  Object.assign(x, {
    brand: true,
    layout: 0,
    interior: 0,
    coverColor: 0,
    paperColor: 0,
    linked: true,
    size: 100,
    include: true,
    protect: quick || Boolean(x.protect ?? x.art === 'highland'),
    tease: sections > 0,
    pos: x.lang === 'ug' ? 'right' : 'left',
    ready: false,
  })
  trackCover(x, spec)
  if (quick) x.instructions = cleanInstructions({ ...articlePrompt(x), amount: 3, zone: 'right' })
}
