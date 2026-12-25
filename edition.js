// Back-cover choices belong to the article. Keep the original file out of recovery tickets.
function backImage(x) {
  const src = x.backSource || 'auto'
  if (src === 'upload' && x.backPic) return x.backPic
  if (src === 'cover') return x.art === 'custom' ? x.pic : assets[x.art]
  if (/^art[012]$/.test(src)) return x.artOptions?.[+src.slice(-1)]?.pic
  if (x.sampleArt || x.id === 'sample') return assets.cabin
  return x.artOptions?.at(-1)?.pic || x.pic || assets[x.art]
}
function defaultBackText(x) {
  return (
    x.body
      .split('\n')
      .find((t) => t.startsWith('> '))
      ?.slice(2) ||
    x.body.split('\n').find((t) => t.length > 35 && t.length < 245 && !t.startsWith('#')) ||
    x.title
  ).slice(0, 420)
}
function backSettings() {
  const x = d,
    options = [
      ['auto', 'Automatic'],
      ['cover', 'Use front photo'],
      ...(x.artOptions || []).map((_, i) => ['art' + i, 'Image ' + (i + 1)]),
      ...(x.backPic ? [['upload', 'Custom']] : []),
    ]
  const pick = (id, label, items, current) =>
    '<label>' +
    label +
    '<select id="' +
    id +
    '">' +
    items
      .map(
        ([v, t]) => '<option value="' + v + '" ' + (v === current ? 'selected' : '') + '>' + t + '</option>',
      )
      .join('') +
    '</select></label>'
  const initial = x.backText ?? defaultBackText(x)
  popup(
    'Back cover settings',
    '<div class="backDesign"><div id="rearProof"></div><div class="backForm">' +
      pick(
        'backStyle',
        'Back cover style',
        [
          ['bleed', 'Full bleed'],
          ['framed', 'Framed'],
          ['solid', assets.brass ? 'Brass relief' : 'Solid'],
          ...(assets.patch
            ? [
                ['patch', 'Embroidered shield'],
                ['topo', 'Contour map'],
              ]
            : []),
        ],
        x.backStyle || 'bleed',
      ) +
      pick('backSource', 'Photo', options, x.backSource || 'auto') +
      '<label>Back cover text<textarea dir="auto" maxlength="420" id="backText">' +
      esc(initial.slice(0, 420)) +
      '</textarea></label><label>Credit<input dir="auto" id="backCredit" maxlength="80" value="' +
      esc(x.backCredit ?? (x.sampleArt ? 'Airborne' : '')) +
      '"></label><label>Image position<input type="range" id="backFocus" min="0" max="100" value="' +
      (x.backFocus ?? 50) +
      '"></label><label class="backFile">Upload photo<input type="file" id="backUpload" accept="image/png,image/jpeg,image/webp"></label></div></div>',
    (x.back ? btn('hideBack', 'Hide back cover', 'ghost') : '') +
      btn('close', 'Cancel') +
      btn('saveBack', x.back ? 'Save changes' : 'Add back cover', 'primary'),
  )
  let custom = x.backPic
  const preview = () => {
    const doc = {
      ...x,
      backStyle: $('#backStyle').value,
      backSource: $('#backSource').value,
      backPic: custom,
      backText: $('#backText').value,
      backCredit: $('#backCredit').value,
      backFocus: +$('#backFocus').value,
    }
    const target = $('#rearProof')
    const len = issue.length
    const rear = cover(doc, true)
    target.replaceChildren(frame(rear, target.clientWidth / 794))
    rear.remove()
    issue.length = len
  }
  for (const sel of ['#backStyle', '#backSource', '#backFocus', '#backText', '#backCredit'])
    $(sel).oninput = preview
  preview()
  const save = $('[data-act=saveBack]'),
    upload = $('#backUpload')
  upload.onchange = async () => {
    const file = upload.files[0]
    if (!file) return
    save.disabled = upload.disabled = true
    try {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 18000000) throw Error()
      const img = new Image()
      img.src = await fileData(file)
      await img.decode()
      if (!save.isConnected) return
      custom = img.src
      if (!$('#backSource option[value=upload]')) $('#backSource').add(new Option('Custom', 'upload'))
      $('#backSource').value = 'upload'
      preview()
    } catch {
      if (save.isConnected) fail('Choose a valid JPEG, PNG or WebP under 18 MB.')
    } finally {
      save.disabled = upload.disabled = false
    }
  }
  save.onclick = (e) => {
    e.stopPropagation()
    Object.assign(x, {
      back: true,
      backStyle: $('#backStyle').value,
      backSource: $('#backSource').value,
      backText: $('#backText').value,
      backCredit: $('#backCredit').value,
      backFocus: +$('#backFocus').value,
      backPic: custom,
    })
    apply(false)
    move(pages.length - 1)
  }
}
function readEdition(o) {
  const data = {}
  if (['solid', 'framed', 'bleed', 'topo', 'patch'].includes(o.backStyle)) data.backStyle = o.backStyle
  if (['auto', 'upload', 'cover', 'art0', 'art1', 'art2'].includes(o.backSource))
    data.backSource = o.backSource
  for (const k of ['backText', 'backCredit'])
    if (typeof o[k] === 'string') data[k] = o[k].slice(0, k === 'backText' ? 420 : 80)
  if (
    typeof o.backPic === 'string' &&
    o.backPic.length < 25000000 &&
    /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(o.backPic)
  )
    data.backPic = o.backPic
  if (Number.isFinite(o.backFocus)) data.backFocus = Math.max(0, Math.min(100, o.backFocus))
  if (o.positions && typeof o.positions === 'object')
    data.positions = Object.fromEntries(
      Object.entries(o.positions)
        .slice(0, 3000)
        .filter(
          ([k, v]) =>
            /^[a-z0-9-]{1,96}$/i.test(k) &&
            Array.isArray(v) &&
            v.length === 2 &&
            v.every((n) => Number.isFinite(n) && Math.abs(n) < 1200),
        ),
    )
  return data
}

// Offsets are A4 CSS pixels. Store by composition and block identity, never by screen coordinates.
let editing = false,
  selectedKey = '',
  dragging = null,
  undoMoves = [],
  redoMoves = []
function blockHash(text) {
  let n = 2166136261
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619)
  return (n >>> 0).toString(36)
}
const blockPages = new Map()
function placeBlocks() {
  blockPages.clear()
  for (const p of pages) {
    const story = p.classList.contains('story')
    const baseKey = story
      ? 'i' + inner(d) + '-' + p.dataset.page
      : p.classList.contains('back')
        ? 'b-' + (d.backStyle || 'bleed')
        : 'c-' + specFor(d).join('-')
    const selector = story
      ? '.flow > :not(.houseRule), .runningName, .imprint,.running > span,.heroPage > .inside,.reportAside'
      : '.mastname,.stamp,.mast.simple,.splitname,.labelcut,.headline,.enline,.teaser,.rearMeta,.backline,.rearTopic,.rearFoot strong,.rearFoot span,.rearEmblem'
    const nodes = [...p.querySelectorAll(selector)].filter((a) => a.offsetWidth && a.offsetHeight)
    const used = new Map()
    for (const el of nodes) {
      const kind = el.classList[0] || el.localName
      const name =
        kind + (story && el.matches('p,h3:not(.lead),blockquote') ? '-' + blockHash(el.textContent) : '')
      const count = used.get(name) || 0
      used.set(name, count + 1)
      const key = baseKey + '-' + name + '-' + count
      el.dataset.block = key
      blockPages.set(key, p)
      const delta = d.positions?.[key]
      if (delta) el.style.translate = delta[0] + 'px ' + delta[1] + 'px'
    }
    if (d.positions) validatePositions(p, nodes)
  }
}
function validatePositions(p, nodes) {
  const r = p.getBoundingClientRect()
  const rects = nodes.map((n) => n.getBoundingClientRect())
  for (const [i, node] of nodes.entries()) {
    if (!d.positions[node.dataset.block]) continue
    const a = rects[i]
    if (a.left < r.left - 1 || a.right > r.right + 1 || a.top < r.top - 1 || a.bottom > r.bottom + 1)
      issue.push('Moved block outside page ' + (pages.indexOf(p) + 1))
    if (
      rects.some(
        (b, j) =>
          j !== i &&
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4,
      )
    )
      issue.push('Moved blocks overlap on page ' + (pages.indexOf(p) + 1))
  }
}
function leaveEditor() {
  editing = false
  selectedKey = ''
  dragging = null
  undoMoves = []
  redoMoves = []
  document.documentElement.classList.remove('layoutMode')
  $('#editBar').hidden = true
}
function toggleEditor() {
  editing = !editing
  selectedKey = ''
  document.documentElement.classList.toggle('layoutMode', editing)
  editorTools()
  zoom = 0
  draw(true)
}
function currentBlock() {
  if (!selectedKey) return null
  return $('#spread [data-block="' + selectedKey + '"]')
}
function editorTools() {
  const bar = $('#editBar')
  $('#editLayout').innerHTML = icon('pen-line') + (editing ? 'Done editing' : 'Edit layout')
  $('#editLayout').setAttribute('aria-pressed', String(editing))
  bar.hidden = !editing
  if (!editing) return
  $$('#spread .selectedBlock').forEach((n) => n.classList.remove('selectedBlock'))
  const active = currentBlock()
  if (active) active.classList.add('selectedBlock')
  bar.innerHTML =
    '<span>' +
    (active ? (d.positions?.[selectedKey] || [0, 0]).join(' × ') + ' px' : 'Drag to move') +
    '</span>' +
    btn('undoMove', icon('undo-2'), 'icon', 'title="Undo move" ' + (undoMoves.length ? '' : 'disabled')) +
    btn('redoMove', icon('undo-2'), 'icon', 'title="Redo move" ' + (redoMoves.length ? '' : 'disabled')) +
    btn('resetBlock', 'Reset block', 'ghost', active ? '' : 'disabled') +
    btn('resetPage', 'Reset page', 'ghost')
}
function changePositions(next) {
  undoMoves.push(d.positions || {})
  if (undoMoves.length > 60) undoMoves.shift()
  redoMoves = []
  storePositions(next)
}
function storePositions(value) {
  const prev = d.positions || {}
  d.positions = value
  d.ready = false
  persist(d)
  // Translation offsets do not affect line layout. Keep measured, visible and thumbnail
  // copies in sync without repaginating the article or resetting the scroll position.
  const changed = new Set()
  for (const key of new Set([...Object.keys(prev), ...Object.keys(value)])) {
    if (prev[key] === value[key]) continue
    const pageNode = blockPages.get(key)
    if (!pageNode) continue
    const delta = value[key]
    const transform = delta ? delta[0] + 'px ' + delta[1] + 'px' : ''
    const index = pages.indexOf(pageNode)
    for (const parent of [
      pageNode,
      $('#spread'),
      $('#thumbs').children[index],
      $('#print').children[index],
    ]) {
      const n = parent?.querySelector('[data-block="' + key + '"]')
      if (n) n.style.translate = transform
    }
    changed.add(pageNode)
  }
  for (const p of changed) {
    const num = pages.indexOf(p) + 1
    issue = issue.filter(
      (msg) => msg !== 'Moved block outside page ' + num && msg !== 'Moved blocks overlap on page ' + num,
    )
    validatePositions(p, [...p.querySelectorAll('[data-block]')])
  }
  updateChecks()
  editorTools()
}
function layoutAction(fn) {
  if (!editing) return
  if (fn === 'undoMove' || fn === 'redoMove') {
    const [from, to] = fn === 'undoMove' ? [undoMoves, redoMoves] : [redoMoves, undoMoves]
    if (from.length) {
      to.push(d.positions || {})
      storePositions(from.pop())
    }
    return
  }
  const next = { ...d.positions }
  if (fn === 'resetBlock') delete next[selectedKey]
  else
    for (const b of (currentBlock()?.closest('.paper') || $('#spread .paper')).querySelectorAll(
      '[data-block]',
    ))
      delete next[b.dataset.block]
  changePositions(next)
}
function blockStart(node) {
  const paper = node.closest('.paper').getBoundingClientRect(),
    r = node.getBoundingClientRect(),
    k = paper.width / 794
  const [x, y] = d.positions?.[node.dataset.block] || [0, 0]
  return {
    node,
    k,
    x,
    y,
    minX: Math.ceil(x + (paper.left - r.left) / k),
    maxX: Math.floor(x + (paper.right - r.right) / k),
    minY: Math.ceil(y + (paper.top - r.top) / k),
    maxY: Math.floor(y + (paper.bottom - r.bottom) / k),
  }
}
function shiftBlock(m, dx, dy, commit) {
  const x = Math.round(Math.min(m.maxX, Math.max(m.minX, m.x + dx))),
    y = Math.round(Math.min(m.maxY, Math.max(m.minY, m.y + dy)))
  m.node.style.translate = x + 'px ' + y + 'px'
  if (commit && (x !== m.x || y !== m.y)) {
    const next = { ...d.positions }
    if (x || y) next[m.node.dataset.block] = [x, y]
    else delete next[m.node.dataset.block]
    changePositions(next)
  }
}
const stagePaper = $('#spread')
stagePaper.addEventListener('pointerdown', (e) => {
  if (!editing || e.button !== 0 || dragging) return
  const node = e.target.closest('[data-block]')
  selectedKey = node?.dataset.block || ''
  editorTools()
  if (!node) return
  e.preventDefault()
  dragging = { ...blockStart(node), cx: e.clientX, cy: e.clientY, id: e.pointerId }
  stagePaper.setPointerCapture(e.pointerId)
})
for (const type of ['pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'])
  stagePaper.addEventListener(type, (e) => {
    const m = dragging
    if (!m || m.id !== e.pointerId) return
    if (type !== 'pointermove') dragging = null
    if (!m.node.isConnected || type === 'pointercancel' || type === 'lostpointercapture') {
      draw()
      return
    }
    if (
      type === 'pointerup' &&
      Math.hypot(e.clientX - m.cx, e.clientY - m.cy) < 3 &&
      m.node.matches('figure.inside')
    ) {
      const image = m.node.querySelector('img[data-slot]')
      if (image) {
        shiftBlock(m, 0, 0, false)
        changeImage(image)
        return
      }
    }
    shiftBlock(m, (e.clientX - m.cx) / m.k, (e.clientY - m.cy) / m.k, type === 'pointerup')
  })
function handleLayoutKey(e) {
  if (!editing) return false
  if (e.key === 'Escape') {
    toggleEditor()
    return true
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    layoutAction(e.shiftKey ? 'redoMove' : 'undoMove')
    return true
  }
  const a = currentBlock()
  if (!a || !e.key.startsWith('Arrow')) return false
  e.preventDefault()
  const step = e.shiftKey ? 10 : 1
  shiftBlock(
    blockStart(a),
    e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0,
    e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0,
    true,
  )
  return true
}
