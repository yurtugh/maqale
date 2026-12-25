const insideNames = [
  'YURTUGH',
  'Gazette',
  'Dispatch',
  'Journal',
  'Handbook',
  'Feature',
  'Photo essay',
  'Long read',
  'Field report',
]
const insideKeys = ['classic', 'dawn', 'ink', 'folio', 'dossier', 'panorama', 'photo', 'essay', 'report']
const axis = [
  ['Masthead', { C: 'Centered', R: 'Underlined', B: 'Color band', V: 'Spine' }],
  [
    'Headline',
    {
      BB: 'Lower block',
      BR: 'Lower right',
      UT: 'Upper third',
      SP: 'Split',
      TB: 'Tilted band',
      BL: 'Lower left',
      PE: 'Photo essay',
      PL: 'Color plate',
      NF: 'Framed',
      NR: 'Full field',
    },
  ],
  ['Fade', { TB: 'Two edges', DG: 'Diagonal', SD: 'Side', BT: 'Deep bottom' }],
  ['Detail', { DI: 'Diamond', CH: 'Stripes', BR: 'Brackets', FR: 'Frame', SH: 'Hexagon' }],
  ['Teasers', { R3: 'Bottom row', VL: 'Side list', '2C': 'Two boxes', SB: 'One box' }],
  ['Lettering', { G: 'Gradient', O: 'Outline', L: 'Large initial word', H: 'Highlight' }],
]
const setNames = [
  'Spine',
  'Diagonal',
  'Split frame',
  'Crest',
  'Sideband',
  'Corner',
  'Border',
  'Diptych',
  'Index',
  'Parade',
  'Dispatch',
  'Crown',
  'Ledger',
  'Summit',
  'Chevron',
  'Airborne',
  'Signal',
  'Horizon',
  'Margin',
  'Frontier',
  'Photo essay',
  'Color plate',
  'Framed',
  'Full field',
]
const combos = [
  ...MASTER,
  ['R', 'BL', 'DG', 'DI', 'R3', 'G'],
  ['B', 'TB', 'SD', 'CH', 'VL', 'L'],
  ['C', 'UT', 'TB', 'FR', '2C', 'G'],
  ['V', 'SP', 'BT', 'BR', 'SB', 'O'],
  ['R', 'BR', 'DG', 'SH', 'VL', 'H'],
  ['R', 'PE', 'BT', 'DI', 'SB', 'G'],
  ['R', 'PL', 'BT', 'DI', 'SB', 'G'],
  ['B', 'NF', 'BT', 'BR', 'R3', 'G'],
  ['R', 'NR', 'SD', 'DI', 'SB', 'G'],
]
function tuple(x) {
  return (
    Array.isArray(x) &&
    x.length === 6 &&
    x.every((k, i) => typeof k === 'string' && Object.hasOwn(axis[i][1], k))
  )
}
const specFor = (x) =>
  tuple(x.spec)
    ? x.spec
    : combos[
        x.top
          ? 17
          : x.art === 'sky'
            ? 15
            : x.art === 'industry'
              ? 0
              : x.art === 'city'
                ? 6
                : x.art === 'highland'
                  ? 15
                  : x.art === 'field'
                    ? 1
                    : 0
      ]
const branded = (x) => x.brand ?? x.layout === 0
const inner = (x) => (insideKeys[x.interior] ? x.interior : x.layout)
const colorId = (x, isInside) => (isInside ? (x.paperColor ?? x.layout) : (x.coverColor ?? x.layout))
function colors(el, x, isInside) {
  let scheme = schemes[colorId(x, isInside)] || schemes[0]
  ;['stock', 'ink', 'tone', 'gold', 'shine'].forEach((name, i) =>
    el.style.setProperty('--' + name, scheme[i + 1]),
  )
}
function extras(obj) {
  let result = { fonts: validFonts(obj.fonts) }
  for (let key of ['coverColor', 'paperColor', 'interior']) {
    let val = obj[key]
    if (Number.isInteger(val) && val >= 0 && val < (key === 'interior' ? insideKeys : schemes).length)
      result[key] = val
  }
  for (let key of ['brand', 'tease', 'usePhoto', 'protect', 'linked', 'demoCopy'])
    if (typeof obj[key] === 'boolean') result[key] = obj[key]
  if ([25, 37, 50, 65, 80].includes(obj.focal)) result.focal = obj.focal
  if ([0, 1, 2].includes(obj.innerArt)) result.innerArt = obj.innerArt
  if (tuple(obj.spec)) result.spec = obj.spec
  if (Array.isArray(obj.changes)) result.changes = obj.changes.filter(tuple).slice(-24)
  return {
    ...result,
    photos: restorePhotos(obj),
    changesByImage: restoredChanges(obj),
    ...readArt(obj),
    ...readEdition(obj),
  }
}
const dropWords = (s, len) => (s.length <= len ? s : s.slice(0, len).replace(/\s+\S*$/, '') + '…')
function teaserText(x) {
  let list = [],
    sections = x.body
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean)
  for (let [i, s] of sections.entries())
    if (/^#{1,4}\s+/.test(s)) {
      const caption = sections[i + 1] || ''
      const copy = caption.length <= 33 ? caption : ''
      list.push([s.replace(/^#+\s+/, ''), copy.startsWith('#') ? '' : copy.replace(/^> /, '')])
    }
  return list
}
function coverPage(x) {
  let [m, t, f, motif, te, tr] = specFor(x),
    brand = branded(x),
    en = textLang(x.title, x.lang) === 'en',
    key = x.art,
    art = assets[key],
    safe = (x.protect ?? key === 'highland') && art
  let head = brand ? 'm-' + m : 'independent',
    name = x.title || 'Untitled',
    side = x.pos || 'right'
  let c = base(
    'cover edition ' +
      (key === 'custom' ? 'custom ' : key === 'sky' ? 'skyScene ' : '') +
      head +
      ' t-' +
      t +
      ' f-' +
      f +
      ' mo-' +
      motif +
      ' te-' +
      te +
      ' tr-' +
      tr +
      (brand ? ' branded' : '') +
      (safe ? ' art-safe' : ''),
    x,
  )
  c.dir = en ? 'ltr' : 'rtl'
  c.lang = en ? 'en' : 'ug'
  c.classList.toggle('en', en)
  c.classList.toggle('ug', !en)
  colors(c, x, false)
  let year = new Date().getFullYear(),
    label = category({ ...x, lang: en ? 'en' : 'ug' })
  let mastHTML = brand
    ? '<div class="mast"><div class="stamp"><img class="mk" alt="" src="' +
      assets.mk +
      '"><div class="imprint"><img class="wm" alt="YURTUGH" src="' +
      assets.wm +
      '"><span dir="rtl">ھەربىي ژۇرنال · ' +
      year +
      '</span></div></div><div class="mastname">يۇرتۇغ ژۇرنىلى</div></div>'
    : '<div class="mast simple"><span lang="' +
      x.lang +
      '">' +
      label +
      '</span><span>' +
      year +
      '</span></div>'
  let gap = name.search(/[:：](?=\s|[ء-ۿ])/),
    a = gap > 0 ? name.slice(0, gap + 1) : name,
    b = gap > 0 ? name.slice(gap + 1).trim() : ''
  let words = a.trim().split(/\s+/),
    high = ''
  if (t === 'SP' && words.length > 1) {
    let i = Math.ceil(words.length / 2)
    high = '<div class="splitname">' + esc(words.slice(0, i).join(' ')) + '</div>'
    words = words.slice(i)
  }
  let first = words.shift() || '',
    rest = words.join(' ')
  let title =
    '<span class="first">' +
    esc(first) +
    '</span>' +
    (rest ? ' <span class="accentline">' + esc(rest) + '</span>' : '') +
    (b ? '<span class="secondary" dir="' + dir(b) + '">' + esc(b) + '</span>' : '')
  let teaser =
    x.tease === false || (['PE', 'PL'].includes(t) && x.tease !== true)
      ? []
      : teaserText(x).slice(0, t === 'NR' ? 3 : { SB: 1, R3: 3, VL: 3, '2C': 2 }[te])
  let tags = teaser.length
    ? '<div class="teasers">' +
      teaser
        .map(
          ([h, s]) =>
            '<div class="teaser"><div>' +
            esc(dropWords(h, 47)) +
            '</div>' +
            (s ? '<small>' + esc(dropWords(s, 33)) + '</small>' : '') +
            '</div>',
        )
        .join('') +
      '</div>'
    : ''
  c.style.setProperty('--align', side)
  c.innerHTML =
    (art ? '<img src="' + art + '" class="full" alt="">' : '<div class="abstract"></div>') +
    '<div class="mist"></div><div class="artfade"></div><div class="baseveil"></div><div class="orn"></div>' +
    mastHTML +
    high +
    '<div class="titlebox">' +
    (brand ? '<div class="labelcut">' + label + '</div>' : '') +
    '<h1 class="headline">' +
    title +
    '</h1>' +
    (x.subtitle ? '<div class="enline" dir="' + dir(x.subtitle) + '">' + esc(x.subtitle) + '</div>' : '') +
    '</div>' +
    tags
  if (!safe && ['BL', 'BB', 'BR'].includes(t) && ['DG', 'SD', 'BT'].includes(f)) {
    c.classList.add('houseFade')
    c.querySelector('.artfade').classList.add('shade' + f)
  }
  imageSlot(c.querySelector('img.full'), x, 'cover')
  const picture = c.querySelector('img.full')
  if (picture) {
    const bleed = picture.cloneNode(false)
    bleed.className = 'bleedArt'
    bleed.removeAttribute('data-slot')
    c.prepend(bleed)
  }
  measure.append(c)
  const box = c.querySelector('.titlebox'),
    h = c.querySelector('h1'),
    split = c.querySelector('.splitname'),
    tips = c.querySelector('.teasers')
  h.dir = en ? 'ltr' : 'rtl'
  if (split) split.dir = dir(split.textContent)
  if (tips) {
    if (te === 'VL' && !safe && ['BR', 'BL'].includes(t)) {
      tips.style.width = t === 'BL' && m === 'V' ? '17%' : '24%'
      tips.style.bottom = '77px'
    } else if (t === 'UT') {
      if (te === 'VL') {
        tips.style.width = '41%'
        tips.style.maxHeight = '377px'
      }
    } else {
      if (te === 'VL' && t !== 'SP' && !safe) {
        tips.style.top = '199px'
        tips.style.bottom = 'auto'
      } else {
        if (te === 'VL') {
          tips.style.flexDirection = 'row'
          tips.style.width = 'auto'
          tips.style.right = safe ? '38%' : 'var(--far)'
        }
        c.style.setProperty('--bottom', tips.offsetHeight + 98 + 'px')
      }
    }
  }
  const mast = c.querySelector('.mast')
  if (safe && brand)
    c.style.setProperty('--after-mast', Math.max(175, mast.offsetTop + mast.offsetHeight + 24) + 'px')
  function collides() {
    const blocks = [mast, box, split, tips].filter((node) => node?.isConnected)
    const rects = blocks.map((node) => node.getBoundingClientRect())
    const edge = c.getBoundingClientRect()
    return rects.some(
      (a, i) =>
        a.top < edge.top - 1 ||
        a.bottom > edge.bottom + 1 ||
        a.left < edge.left - 1 ||
        a.right > edge.right + 1 ||
        rects
          .slice(i + 1)
          .some((b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top),
    )
  }
  const metrics = getComputedStyle(c)
  const points = (key, def) => parseFloat(metrics.getPropertyValue('--master-' + key)) || def
  const master = (points('headline', 46) * 96) / 72
  const maxSecond = (points('second', 20) * 96) / 72
  const baseSize = Math.round(master * (a.length <= 24 ? 1.34 : a.length <= 50 ? 1.14 : 1) * (en ? 0.92 : 1))
  let size = baseSize
  const setSize = (n) => {
    c.style.setProperty('--fs', n + 'px')
    c.style.setProperty(
      '--secondary-size',
      Math.min(maxSecond * (en ? 1.12 : 1.15), Math.max(en ? 19 : 21, n * 0.47)) + 'px',
    )
  }
  let maxHeight = t === 'PL' ? 375 : t === 'SP' ? 355 : t === 'UT' ? 365 : t === 'TB' ? 316 : 423
  if (tips && te === 'VL' && t !== 'UT' && !safe && !['BR', 'BL', 'SP'].includes(t))
    maxHeight = Math.min(maxHeight, 1123 - 285 - tips.offsetHeight - (t === 'TB' ? 78 : 0))
  if (safe && t === 'UT') maxHeight = 330
  if (t === 'NR' && b && a.length <= 26 && en && !safe) h.style.whiteSpace = 'nowrap'
  function fit() {
    function fits(n) {
      setSize(n)
      return (
        !collides() &&
        box.scrollHeight <= maxHeight &&
        h.scrollWidth <= h.clientWidth + 1 &&
        (!split || (split.scrollHeight <= 240 && split.scrollWidth <= split.clientWidth + 1))
      )
    }
    size = baseSize
    if (fits(size)) return
    let low = 24,
      high = baseSize - 1
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if (fits(middle)) low = middle
      else high = middle - 1
    }
    size = low
    setSize(size)
    if (size < 38 && h.style.whiteSpace === 'nowrap') {
      h.style.whiteSpace = 'normal'
      fit()
    }
  }
  fit()
  if (
    tips &&
    (collides() ||
      box.scrollHeight > maxHeight + 12 ||
      (t !== 'UT' && box.offsetTop < 157) ||
      tips.offsetHeight > 435)
  ) {
    tips.remove()
    issue.push('Cover teasers hidden for space. Try a shorter headline or another layout.')
    c.style.setProperty('--bottom', '64px')
    fit()
  }
  if (
    collides() ||
    box.scrollHeight > maxHeight + 15 ||
    h.scrollWidth > h.clientWidth + 1 ||
    (split && split.scrollWidth > split.clientWidth + 2)
  )
    issue.push('Check the cover for overflow. Shorten the headline or subtitle.')
  return c
}
function storyShell(doc, n) {
  let key = insideKeys[inner(doc)],
    c = base('story house in-' + key + (n === 1 ? ' opener' : ''), doc)
  c.dataset.page = num(n)
  colors(c, doc, true)
  c.innerHTML =
    '<div class="running"></div><div class="flow" style="font-size:' +
    ((doc.lang === 'ug' ? 26 : 22) * doc.size) / 100 +
    'px"></div><div class="folio"><b>' +
    num(n) +
    '</b><span class="rule"></span><span class="folio-title" dir="auto">' +
    esc(doc.title) +
    '</span><span class="mark">◆</span></div>'
  decorateStory(c, doc, n, key)
  if (!branded(doc)) c.style.setProperty('--camo', 'none')
  return c
}
let designTab = 'cover',
  previous = []
try {
  previous = JSON.parse(localStorage.getItem('MaqaleCovers') || '[]')
    .filter(tuple)
    .slice(-30)
} catch {}
function rememberCover(spec, undo = false) {
  let prior = specFor(d)
  if (!undo) d.changes = [...(d.changes || []), prior].slice(-24)
  trackCover(d, spec)
}
function trackCover(x, spec) {
  x.spec = spec
  x.top = spec[1] === 'UT'
  previous.push(spec)
  previous = previous.slice(-30)
  try {
    localStorage.setItem('MaqaleCovers', JSON.stringify(previous))
  } catch {}
}
function variedSpec(prior = []) {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)],
    last = previous.at(-1) || ['X', 'UT', 'TB', 'BR', 'SB', 'L']
  let v
  do {
    v = axis.map(([, choices], i) =>
      pick(Object.keys(choices).filter((k) => k !== prior[i] && k !== last[i])),
    )
  } while (previous.some((x) => x.join('') === v.join('')))
  return v
}
function shuffle() {
  chooseCover(variedSpec(specFor(d)))
}
function chooseCover(spec, undo = false) {
  rememberCover(spec, undo)
  d.include = true
  designTab = 'cover'
  apply()
}
function previewInterior(idx, doc = d) {
  const result = []
  try {
    layoutStory({ ...doc, interior: idx }, result, true)
  } catch (err) {
    if (err !== firstPageComplete) throw err
  }
  return result[0]
}
const previewCache = new Map()
let previewInputs = []
function syncPreviewCache() {
  // Presets themselves are independent of the selected interior. Clear the
  // single-document cache when any renderer input or available font changes.
  const fields = [
    d,
    d.title,
    d.subtitle,
    d.body,
    d.caption,
    d.lang,
    d.layout,
    d.paperColor,
    d.coverColor,
    d.brand,
    d.art,
    d.pic,
    d.innerArt,
    d.artOptions?.[d.innerArt]?.pic,
    d.focal,
    d.usePhoto,
    d.photo,
    d.sampleArt,
    d.size,
    d.pos,
    d.tease,
    d.protect,
    d.spec?.join(),
    d.changesByImage,
    JSON.stringify(d.fonts),
    directory,
    ...(d.photos || []).flatMap((a) => [a.section, a.mode, a[a.mode]]),
  ]
  if (fields.length !== previewInputs.length || fields.some((v, i) => previewInputs[i] !== v)) {
    previewCache.clear()
    previewInputs = fields
  }
}
function thumbnails(root, full = false) {
  syncPreviewCache()
  let inside = designTab === 'inside',
    choice = inside ? inner(d) : combos.findIndex((v) => v.join() === specFor(d).join())
  let options = (inside ? insideNames : setNames).map((label, i) => ({ label, i }))
  if (inside) options = [0, 6, 2, 8, 1, 4, 3, 7, 5].map((i) => options[i])
  if (!inside && full) options = [...options.slice(-2), ...options.slice(0, -2)]
  if (!inside && !full) {
    let list = choice < 0 ? [-1, 0, 2] : [choice, (choice + 1) % combos.length, (choice + 2) % combos.length]
    options = list.map((i) => (i === -1 ? { label: 'Custom', i } : options[i]))
  }
  root.classList.toggle('insideGrid', inside)
  root.replaceChildren()
  for (const { label, i } of options) {
    const b = optionTile((inside ? 'interior:' : 'preset:') + i, label, choice === i)
    b.append(label)
    root.append(b)
    let len = issue.length
    const key = (inside ? 'i' : 'c') + i
    let c = previewCache.get(key)
    if (!c) {
      c = inside ? previewInterior(i) : cover({ ...d, spec: i < 0 ? specFor(d) : combos[i] })
      previewCache.set(key, c)
    }
    fitFrame(c, b.firstElementChild)
    c.remove()
    issue.length = len
  }
}
function gallery() {
  let inside = designTab === 'inside'
  popup(
    inside ? 'Inside pages' : 'Cover layouts',
    '<div class="hint">' +
      (inside
        ? 'Compare the opening page using this article and its current colors.'
        : 'Choose a composition or shuffle all six design choices. Your picture stays in place.') +
      '</div><div id="compare" class="tiles"></div>',
    btn('close', 'Close'),
    () => thumbnails($('#compare'), true),
  )
}
function designPanel() {
  let inside = designTab === 'inside'
  $('#designNav').innerHTML =
    btn('part:cover', icon('image') + 'Cover', '', pressed(designTab === 'cover')) +
    btn('part:inside', 'Inside', '', pressed(inside)) +
    btn('part:back', 'Back', '', pressed(designTab === 'back'))
  updateIllustrations(d)
  const rear = designTab === 'back'
  $('#rearPanel').hidden = !rear
  for (const node of $$('.stylePanel,#colorPanel')) node.hidden = rear
  if (rear) {
    $('#insideControls').hidden = $('#artPanel').hidden = true
    $('#rearPanel').innerHTML =
      '<h2>Back cover</h2>' +
      btn('backSettings', d.back ? 'Back cover settings' : 'Add back cover', 'primary wide')
    return
  }
  $('#stylesTitle').textContent = inside ? 'Page layout' : 'Cover layout'
  $('#artPanel').hidden = inside
  $('#coverControls').hidden = inside
  $('#insideControls').hidden = !inside
  $('#article').hidden = true
  thumbnails($('#styles'))
  palette($('#colorPanel'))
  if (inside) {
    $('#insideControls').innerHTML =
      '<div class="quickImageRow">' +
      action('changeCurrent', 'Change image', 'image', 'wide photoButton') +
      ib('photos', 'settings-2', 'Section images') +
      '</div>' +
      '<h2>Opening photo</h2><div class="switch">' +
      [
        ['hide', 'None'],
        ['cover', 'Cover art'],
        ...(d.sampleArt || d.id === 'sample' ? [['original', 'Original']] : []),
      ]
        .map(([v, n]) =>
          btn(
            'opener:' + v,
            n,
            '',
            pressed(
              (d.innerArt != null
                ? 'choice' + d.innerArt
                : d.usePhoto
                  ? 'cover'
                  : d.photo
                    ? 'original'
                    : 'hide') === v,
            ),
          ),
        )
        .join('') +
      '</div>' +
      (!assets[d.art] ? '<div class="sub">Choose a picture under Cover to use it here.</div>' : '') +
      (d.artOptions?.length
        ? '<div class="openingOptions">' +
          d.artOptions
            .map((a, i) =>
              btn(
                'opener:choice' + i,
                '<img alt="Image ' + (i + 1) + '" src="' + a.pic + '">',
                '',
                pressed(d.innerArt === i),
              ),
            )
            .join('') +
          '</div>'
        : '')
    updateIllustrations(d)
    if (d.innerArt != null || d.usePhoto) {
      const focus = d.focal ?? (d.artOptions?.[d.innerArt]?.index === 1 ? 37 : 50)
      $('#insideControls').insertAdjacentHTML(
        'beforeend',
        '<h2 style="margin-top:14px">Photo crop</h2><div class="switch">' +
          [25, 37, 50, 65, 80]
            .map((v, i) =>
              btn('cropPhoto:' + v, ['Top', '↑', 'Middle', '↓', 'Low'][i], '', pressed(focus === v)),
            )
            .join('') +
          '</div>',
      )
    }
  } else {
    $('#coverControls').innerHTML =
      action('shuffle', 'Shuffle', 'shuffle', 'ghost') +
      action('custom', 'Customize', 'sliders-horizontal', 'ghost') +
      ib('undoCover', 'undo-2', 'Previous cover')
    $('[data-act=undoCover]').disabled = !d.changes?.length
  }
}
function customize() {
  const spec = specFor(d)
  let rows = axis
    .map(
      ([label, vals], i) =>
        '<label>' +
        label +
        '<select id="axis' +
        i +
        '">' +
        Object.entries(vals)
          .map(
            ([k, v]) =>
              '<option value="' + k + '" ' + (k === spec[i] ? 'selected' : '') + '>' + v + '</option>',
          )
          .join('') +
        '</select></label>',
    )
    .join('')
  popup(
    'Customize cover',
    '<div class="axis">' +
      rows +
      '</div><label class="toggle"><input type="checkbox" id="tease" ' +
      ((d.tease ?? !['PE', 'PL'].includes(spec[1])) ? 'checked' : '') +
      '>Use section headings as teasers</label><label class="toggle"><input type="checkbox" id="protect" ' +
      ((d.protect ?? d.art === 'highland') ? 'checked' : '') +
      '>Keep text away from a subject on the right</label><p class="hint">Teasers appear when your article has ## headings. Subject protection takes priority over headline position. The masthead follows your YURTUGH setting.</p>',
    btn('close', 'Cancel') + btn('setCover', 'Apply cover', 'white'),
  )
}
function choosePart(part) {
  if (part === 'back') {
    if (!d.back) return backSettings()
    move(pages.length - 1)
    return
  }
  designTab = part
  page = part === 'inside' && d.include ? 1 : 0
  if (!d.include && part === 'cover')
    notice('The front cover is off. Enable it in Page settings or choose a cover.')
  sidebar()
  draw(true)
}
function designAction(fn, v) {
  let inside = designTab === 'inside'
  switch (fn) {
    case 'part':
      choosePart(v)
      break
    case 'preset':
      if (+v < 0) {
        customize()
        break
      }
      chooseCover(combos[+v])
      break
    case 'shuffle':
      shuffle()
      break
    case 'custom':
      customize()
      break
    case 'undoCover':
      if (d.changes?.length) chooseCover(d.changes.pop(), true)
      break
    case 'setCover':
      d.tease = $('#tease').checked
      d.protect = $('#protect').checked
      chooseCover(axis.map((_, i) => $('#axis' + i).value))
      break
    case 'interior':
      d.interior = +v
      page = d.include ? 1 : 0
      apply(false)
      break
    case 'color':
      d[inside ? 'paperColor' : 'coverColor'] = +v
      if (d.linked !== false) d.paperColor = d.coverColor = +v
      apply(false)
      break
    case 'brand':
      d.brand = !branded(d)
      apply(false)
      break
    case 'linkColor':
      d.linked = d.linked === false
      if (d.linked) d.paperColor = d.coverColor = colorId(d, inside)
      apply(false)
      break
    case 'matchHouse':
      popup(
        'Apply YURTUGH layout?',
        '<div class="hint">Match the cover to the title and sections, use the main magazine interior, and restore olive and sand. Your text and artwork stay in place. No Codex requests.</div>',
        btn('close', 'Cancel') + btn('confirmHouse', 'Apply layout', 'white'),
      )
      break
    case 'confirmHouse':
      prepareIssue(d, false)
      designTab = 'cover'
      apply()
      break
    case 'cropPhoto':
      d.focal = +v
      apply(false)
      break
    case 'opener':
      for (const a of d.photos || []) if (a.section === 0) a.mode = 'off'
      delete d.focal
      if (v === 'cover' && !assets[d.art]) return notice('Select a cover picture first.')
      delete d.innerArt
      if (v.startsWith('choice') && d.artOptions?.[+v.slice(6)]) d.innerArt = +v.slice(6)
      d.usePhoto = v === 'cover'
      d.photo = v === 'original'
      apply(false)
      break
    case 'themes':
      themesView()
      break
    case 'theme':
      setTheme(v)
      themesView()
      break
    case 'generate':
      artDialog()
      break
    default:
      studioAction(fn, v)
      break
  }
}
const themeList = {
  yurtugh: ['YURTUGH', '#10130d', '#272b21', '#dfbe89'],
  dark: ['Dark', '#101014', '#2e2a3d', '#ae92f9'],
  light: ['Light', '#eeeef3', '#fff', '#7455d3'],
  slate: ['Slate', '#242a30', '#383e48', '#9fc8e9'],
  mono: ['Mono', '#080808', '#343434', '#eee'],
}
function setTheme(v) {
  if (!Object.hasOwn(themeList, v)) v = 'yurtugh'
  document.documentElement.dataset.theme = v
  try {
    localStorage.setItem('maqaleTheme', v)
  } catch {}
  for (let b of $$('[data-act=themes] .themeName')) b.textContent = themeList[v][0]
}
function themesView() {
  preferencesView('appearance')
}
try {
  setTheme(localStorage.getItem('maqaleTheme'))
} catch {
  setTheme('yurtugh')
}
