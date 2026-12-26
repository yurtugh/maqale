import { Readability } from '@mozilla/readability'
import { sample } from './sample.mjs'
const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s)),
  el = (c, t = 'div') => Object.assign(document.createElement(t), { className: c })
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const icon = (n) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
  (ICONS[n] || '') +
  '</svg>'
const btn = (act, label, cls = '', props = '') =>
  '<button class="' + cls + '" data-act="' + act + '" ' + props + '>' + label + '</button>'
const ib = (act, i, title) => btn(act, icon(i), 'icon', 'title="' + title + '" aria-label="' + title + '"')
const opt = (act, i, label, desc) =>
  btn(
    act,
    icon(i) +
      '<span><b class="truncate">' +
      esc(label) +
      '</b><small>' +
      esc(desc) +
      '</small></span>' +
      icon('chevron-right'),
    'option',
  )
const pressed = (x) => 'aria-pressed="' + !!x + '"'
const count = (s) => s.match(/\S+/gu)?.length || 0,
  num = (n) => String(n).padStart(2, '0')
const dialog = $('dialog'),
  measure = $('#measure'),
  titles = ['YURTUGH', 'Dawn', 'Ink'],
  names = ['yurtugh', 'dawn', 'ink'],
  arts = ['sky', 'cabin', 'city', 'industry', 'field', 'highland', 'power', 'none'],
  labels = [
    'Parachutes',
    'Cabin',
    'Damascus',
    'Industry',
    'Field',
    'Highland · Codex',
    'Power · Codex',
    'Type only',
  ],
  hero = ['sky', 'city', 'cabin']
const demo = () => ({
  id: 'sample',
  ...sample.ug,
  lang: 'ug',
  source: '',
  layout: 0,
  art: 'sky',
  zoom: 100,
  pos: 'left',
  size: 100,
  include: true,
  photo: true,
  back: true,
  top: false,
  removed: [],
})
let d = demo(),
  docs = [],
  pages = [],
  issue = [],
  page = 0,
  view = innerWidth < 1000 ? 1 : 2,
  zoom = 0,
  actual = 0,
  db,
  timer
let assets = {},
  uris = {}
function artURLs() {
  // Library thumbnails and a whole batch can share immutable art URLs.
  if (!Object.keys(uris).length) {
    for (const [key, uri] of Object.entries(ART)) {
      const [header, encoded] = uri.split(',')
      const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))
      uris[key] = uri
      assets[key] = URL.createObjectURL(new Blob([bytes], { type: header.slice(5, -7) }))
    }
  }
  if (d.pic) assets.custom = d.pic
  else delete assets.custom
}
function notice(t) {
  $('#toast').textContent = t
  $('#toast').classList.add('show')
  clearTimeout(timer)
  timer = setTimeout(() => $('#toast').classList.remove('show'), 3000)
}
function popup(title, body, actions = '', callback) {
  $('#dialogTitle').textContent = title
  $('#fields').innerHTML = body
  $('#actions').innerHTML = actions
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  callback?.()
}
function close() {
  dialog.close()
}
function fail(msg) {
  let q = $('#warning')
  if (!q) {
    q = el('error')
    q.id = 'warning'
    $('#fields').prepend(q)
  }
  q.textContent = msg
  dialog.scrollTop = 0
}
async function init() {
  document.documentElement.classList.toggle('mac', !!window.maqale?.mac)
  const navPref = localStorage.getItem('hideNavigator')
  if (navPref !== null)
    document.documentElement.classList.add(navPref === 'true' ? 'hideNavigator' : 'showNavigator')
  $$('[data-i]').forEach((x) => (x.innerHTML = icon(x.dataset.i)))
  const fontsReady = Promise.all(
    ['Kitab', 'Basma', 'Display', 'Utuq', 'KitabTom', 'Yazma', 'TorBold', 'Tor'].map((n) =>
      document.fonts.load('22px ' + n, 'ئا').catch(() => null),
    ),
  )
  try {
    docs = await new Promise((ok, err) => {
      const r = indexedDB.open('MaqaleStudio', 1)
      r.onupgradeneeded = () => r.result.createObjectStore('articles', { keyPath: 'id' })
      r.onerror = err
      r.onsuccess = () => {
        db = r.result
        const a = db.transaction('articles').objectStore('articles').getAll()
        a.onerror = err
        a.onsuccess = () => ok(a.result.sort((a, b) => b.time - a.time))
      }
    })
  } catch {}
  await Promise.all([fontsReady, loadFonts()])
  ex = samples()
  recoverDrafts()
  for (let x of [...docs]) {
    normalizeArticleLanguage(x)
    if (x.id === 'sample') x.sampleArt = true
    if (x.translating) {
      translationFailure(x, 'Translation interrupted. Retry from saved text.')
      persist(x, true)
    }
    if (x.reading) {
      x.reading = false
      x.error = 'Import interrupted. Retry to continue.'
      persist(x, true)
    }
  }
  d = ex[0]
  artURLs()
  home()
  window.maqale?.ready?.()
  onFirstLaunch()
}
function apply(reset = true, images = false) {
  close()
  if (reset) {
    page = 0
    zoom = 0
  }
  if (images) artURLs()
  d.ready = false
  save()
  render()
}
function base(type, doc = d) {
  let a = el('paper ' + names[doc.layout] + ' ' + type + ' ' + doc.lang, 'article')
  a.dir = doc.lang === 'ug' ? 'rtl' : 'ltr'
  a.lang = doc.lang === 'ug' ? 'ug' : 'en'
  setPrintFonts(a, doc)
  return a
}
function cover(doc, back = false) {
  if (!back) return coverPage(doc)
  doc = publicationCopy(doc)
  const src =
    assets[doc.backStyle === 'topo' ? 'relief' : doc.backStyle === 'patch' ? 'patch' : ''] || backImage(doc)
  const style = src ? doc.backStyle || 'bleed' : 'solid'
  let c = base('back rear rear-' + style, doc)
  colors(c, doc, false)
  const quote = doc.backText ?? defaultBackText(doc)
  const credit = doc.backCredit ?? (doc.sampleArt ? 'AIRBORNE' : '')
  const topics = teaserText(doc)
    .slice(0, 4)
    .map(([h], i) => '<div class="rearTopic"><b>' + num(i + 1) + '</b><span>' + esc(h) + '</span></div>')
    .join('')
  const heading = quote.trim() === doc.title.trim() ? '' : doc.title
  c.innerHTML =
    (style === 'solid'
      ? ''
      : '<img class="full" alt="" src="' +
        src +
        '" style="object-position:50% ' +
        (doc.backFocus ?? 50) +
        '%">') +
    '<div class="fade"></div><div class="rearCorners"></div><div class="rearCopy"><div class="rearMeta">' +
    (branded(doc) ? '<img alt="YURTUGH" src="' + assets.onDark + '">' : '') +
    '<i></i><span dir="auto">' +
    esc(credit) +
    '</span></div>' +
    '<div class="backline" dir="auto">' +
    esc(quote) +
    '</div><div class="rearTopics">' +
    topics +
    '</div></div>' +
    '<div class="rearFoot"><strong dir="auto">' +
    esc(heading) +
    '</strong><span dir="auto">' +
    esc(doc.subtitle || '') +
    '</span></div>'
  if (['topo', 'patch'].includes(style)) c.classList.add('brandArt')
  if (style === 'solid' && assets.brass && branded(doc)) {
    const badge = el('rearEmblem', 'img')
    badge.src = assets.brass
    c.append(badge)
  }
  if (style === 'solid' && assets.contour) {
    const fade = c.querySelector('.fade')
    fade.style.backgroundImage = 'url(' + assets.contour + '), linear-gradient(155deg,var(--tone),var(--ink))'
    fade.style.backgroundSize = 'cover'
  }
  if (quote.length > 150) c.classList.add('longBack')
  if (['bleed', 'framed'].includes(style)) imageSlot(c.querySelector('img.full'), doc, 'back')
  measure.append(c)
  const copy = c.querySelector('.rearCopy'),
    text = c.querySelector('.backline'),
    foot = c.querySelector('.rearFoot')
  let size = quote.length < 35 ? 53 : quote.length < 94 ? 34 : 26
  do {
    text.style.fontSize = size + 'px'
    size--
  } while (size >= 18 && copy.offsetHeight > (style === 'solid' ? 680 : 425))
  if (copy.offsetHeight > 470 && style !== 'solid') c.querySelector('.rearTopics').hidden = true
  if (style === 'framed') c.style.setProperty('--plate-top', Math.max(176, copy.offsetHeight + 89) + 'px')
  if (style === 'bleed') c.style.setProperty('--shade-end', copy.offsetHeight + 74 + 'px')
  let font = 30
  while (foot.offsetHeight > 116 && font > 14) {
    foot.style.fontSize = --font + 'px'
  }
  if (copy.offsetHeight + foot.offsetHeight > 940) issue.push('Shorten the back cover text.')
  return c
}
function flowPages() {
  issue = []
  measure.replaceChildren()
  pages = []
  if (d.include) pages.push(cover(d))
  layoutStory(d, pages)
  const links = measure.querySelectorAll('.indexRow')
  if (links.length) {
    const locations = new Map()
    for (const p of pages)
      for (const h of p.querySelectorAll('h3[data-section]')) locations.set(h.dataset.section, p.dataset.page)
    for (const link of links) link.dataset.folio = locations.get(link.dataset.ref) || ''
  }
  if (d.back) pages.push(cover(d, true))
  verifyComposition(publicationCopy(d), pages, issue)
  placeBlocks()
  for (let [i, p] of pages.entries()) {
    let f = p.querySelector('.flow')
    if (f && (f.scrollWidth > f.clientWidth + 2 || f.scrollHeight > f.clientHeight + 2))
      issue.push('Check overflow on page ' + (i + 1) + '.')
  }
}
const firstPageComplete = Symbol('page break')
function layoutStory(d, pages, firstOnly = false) {
  d = publicationCopy(d)
  let flow,
    n = 0,
    sectionNo = 0
  function add() {
    if (flow) composeUyghur(flow)
    if (firstOnly && n) throw firstPageComplete
    let c = storyShell(d, ++n)
    measure.append(c)
    pages.push(c)
    flow = c.querySelector('.flow')
    c.style.setProperty('--text-scale', String(d.size / 100))
  }
  function fits() {
    return flow.scrollWidth <= flow.clientWidth + 1 && flow.scrollHeight <= flow.clientHeight + 1
  }
  function unit(tag, s, cls = '') {
    let b = el(cls, tag)
    if (tag === 'h3' && !cls) b.dataset.section = num(++sectionNo)
    b.textContent = s
    if (cls === 'lead') b.dir = dir(s)
    flow.append(b)
    if (cls === 'lead') {
      const start = parseFloat(getComputedStyle(b).fontSize)
      let n = Math.max(start, d.lang === 'en' ? 42 : 49)
      const height = flow.clientHeight * 0.29
      do {
        b.style.fontSize = n + 'px'
        n -= 2
      } while ((b.offsetHeight > height || b.scrollWidth > b.clientWidth + 1) && n >= 24)
    }
    if (fits()) return
    b.remove()
    if (flow.children.length && tag !== 'p' && cls !== 'longQuote') {
      add()
      flow.append(b)
      if (fits()) return
      b.remove()
    }
    let words = s.split(/(\s+)/u).reduce((a, w) => {
      if (w.trim() || !a.length) a.push(w)
      else a[a.length - 1] += w
      return a
    }, [])
    while (words.length) {
      b = el(cls, tag)
      b.textContent = words.join('')
      flow.append(b)
      if (fits()) break
      if (tag === 'blockquote' && cls !== 'longQuote') {
        issue.push('A quote is taller than a page. Shorten it before printing.')
      }
      const line = parseFloat(getComputedStyle(b).lineHeight),
        has = flow.children.length > 1
      let lo = 0,
        hi = words.length
      while (lo + 1 < hi) {
        let mid = (hi + lo) >> 1
        b.textContent = words.slice(0, mid).join('')
        if (fits()) lo = mid
        else hi = mid
      }
      b.textContent = words.slice(0, lo).join('')
      if (has && (lo === 0 || b.offsetHeight < line * 1.7)) {
        b.remove()
        add()
        continue
      }
      if (!lo) {
        let chars = Array.from(words.shift())
        if (chars.length < 2) {
          issue.push('Text exceeds the printable area.')
          break
        }
        let half = Math.ceil(chars.length / 2)
        words.unshift(chars.slice(0, half).join(''), chars.slice(half).join(''))
        b.remove()
        continue
      }
      let rest = b.cloneNode()
      rest.textContent = words.slice(lo).join('')
      flow.append(rest)
      const ht = b.offsetHeight
      while (rest.offsetHeight < line * 1.7 && lo > 1 && b.offsetHeight >= ht - 0.5) {
        lo--
        b.textContent = words.slice(0, lo).join('')
        rest.textContent = words.slice(lo).join('')
      }
      rest.remove()
      if (has && b.offsetHeight < line * 1.7) {
        b.remove()
        add()
        continue
      }
      words.splice(0, lo)
      if (words.length) add()
    }
  }
  add()
  const arr = magazineLines(d.body)
  const originalLineCount = arr.length
  const extraPhotos = new Map()
  if (d.photos?.length) {
    for (const anchor of pictureAnchors(d, arr)) {
      if (anchor.line == null) continue
      const photo = currentPhoto(d, anchor.section)
      if (photo) extraPhotos.set(anchor.line, photo)
    }
  }
  if (inner(d) === 2) {
    const page = flow.parentElement
    const head = el('dispatchHead', 'h3')
    head.textContent = d.title
    flow.append(head)
    let size = 48
    while ((head.scrollHeight > 651 || head.scrollWidth > head.clientWidth + 1) && size > 21)
      head.style.fontSize = --size + 'px'
    if (head.scrollHeight > 651 || head.scrollWidth > head.clientWidth + 1) {
      head.remove()
      page.classList.add('stackedDispatch')
      unit('h3', d.title, 'lead')
    }
  } else unit('h3', d.title, 'lead')
  if (arr[0] && !/^(?:#{1,4}|>|•)\s/.test(arr[0]) && arr[0].length <= 520)
    unit('p', arr.shift(), 'standfirst')
  const divider = el('houseRule')
  divider.append(el('gem', 'i'))
  flow.append(divider)
  if (!fits()) divider.remove()
  const sections = arr.filter((s) => /^#{1,4}\s/.test(s))
  if (inner(d) === 4 && sections.length >= 2) {
    const index = el('sectionIndex')
    const label = el('indexName')
    label.textContent = d.lang === 'ug' ? 'مۇندەرىجە' : 'Contents'
    index.append(label)
    for (const [i, title] of sections.entries()) {
      const row = el('indexRow')
      row.dataset.ref = num(i + 1)
      const name = el('', 'span')
      name.textContent = title.replace(/^#+\s+/, '')
      row.append(name, el('leader', 'i'))
      index.append(row)
      flow.append(index)
      if (!fits() || index.offsetHeight > 440) {
        row.remove()
        if (index.children.length < 3) index.remove()
        break
      }
    }
  }
  function plate(src, caption, secondary = false) {
    const pic = el('inside', 'figure')
    pic.innerHTML =
      '<img src="' + src + '" alt="">' + (caption ? '<figcaption>' + esc(caption) + '</figcaption>' : '')
    imageSlot(pic.firstElementChild, d, secondary ? 'secondary' : 'inside', sectionNo)
    if (secondary) pic.classList.add('secondPlate')
    else if (!sectionNo && !currentPhoto(d, 0) && (d.innerArt != null || d.usePhoto)) {
      pic.classList.add('portraitPlate')
      const shot = d.artOptions?.[d.innerArt]
      const point = d.focal ?? (shot?.index === 1 ? 37 : 50)
      pic.firstElementChild.style.objectPosition = '50% ' + point + '%'
    }
    if (
      inner(d) === 6 &&
      n === 1 &&
      sectionNo === 0 &&
      !secondary &&
      !flow.parentElement.classList.contains('heroPage')
    ) {
      const page = flow.parentElement
      page.classList.add('heroPage')
      page.append(pic)
      if (fits() && (!pic.lastElementChild.matches('figcaption') || pic.lastElementChild.offsetHeight <= 47))
        return
      page.classList.remove('heroPage')
    }
    flow.append(pic)
    if (!fits()) {
      const image = pic.firstElementChild
      const height = image.offsetHeight - (flow.scrollHeight - flow.clientHeight) - 4
      if (height >= 160) image.style.height = height + 'px'
      if (!fits()) {
        image.style.height = ''
        pic.remove()
        add()
        flow.append(pic)
      }
    }
  }
  const samplePhoto = d.photo && (d.id === 'sample' || d.sampleArt)
  if (currentPhoto(d, 0)) plate(currentPhoto(d, 0), '')
  else if (d.innerArt != null && d.artOptions?.[d.innerArt]) plate(d.artOptions[d.innerArt].pic, '')
  else if (d.usePhoto && assets[d.art]) plate(assets[d.art], '')
  else if (samplePhoto) plate(assets.cabin, d.caption)
  const removedLead = originalLineCount - arr.length
  for (let [j, s] of arr.entries()) {
    if (extraPhotos.has(j + removedLead)) plate(extraPhotos.get(j + removedLead), '')
    if (/^#{1,4}\s/.test(s)) {
      if (samplePhoto && /^(## Closer to the ground|## يەرگە يېقىنلاشقاندا)$/.test(s)) {
        if (
          flow.childElementCount &&
          flow.lastElementChild.offsetTop + flow.lastElementChild.offsetHeight > flow.clientHeight * 0.48
        )
          add()
        plate(assets.sky, '', true)
      }
      let heading = s.replace(/^#+\s+/, '')
      let test = el('', 'h3')
      test.textContent = heading
      flow.append(test)
      let reserve = el('')
      reserve.style.height = (arr[j + 1] ? parseFloat(getComputedStyle(flow).lineHeight) * 2 + 22 : 0) + 'px'
      flow.append(reserve)
      let ok = fits()
      reserve.remove()
      test.remove()
      if (!ok && flow.childElementCount) add()
      unit('h3', heading)
      if (currentPhoto(d, sectionNo)) plate(currentPhoto(d, sectionNo), '')
    } else if (s.startsWith('> ')) unit('blockquote', s.slice(2), s.length > 300 ? 'longQuote' : '')
    else unit('p', s)
  }
  composeUyghur(flow)
}
function frame(a, k) {
  let f = el('frame')
  f.style.width = 794 * k + 'px'
  f.style.height = 1123 * k + 'px'
  let cp = a.cloneNode(true)
  cp.style.transform = 'scale(' + k + ')'
  f.append(cp)
  return f
}
function fitFrame(a, target) {
  let w = target.clientWidth
  if (w) target.prepend(frame(a, w / 794))
}
function optionTile(action, name, sel) {
  let b = el('choice', 'button')
  b.dataset.act = action
  b.setAttribute('aria-pressed', sel)
  b.setAttribute('aria-label', name)
  b.innerHTML =
    '<div class="artbox">' +
    (sel ? '<span class="tick" style="z-index:2">' + icon('check') + '</span>' : '') +
    '</div>'
  return b
}
function sidebar() {
  let sample = d.demoCopy
  $('#article').innerHTML =
    '<h2>Article ' +
    (sample
      ? '<span class="tag">Sample</span>'
      : '<button class="textbtn" data-act="review">Review source</button>') +
    '</h2><div class="summary"><div class="sheet">' +
    icon('file-text') +
    '</div><div class="meta"><b class="truncate" dir="' +
    (d.lang === 'ug' ? 'rtl' : 'ltr') +
    '">' +
    esc(publicationTitle(d)) +
    '</b><div class="sub">' +
    (d.lang === 'ug' ? 'Uyghur' : 'Left to right') +
    ' &nbsp;·&nbsp; ' +
    count(d.body).toLocaleString() +
    ' words</div></div>' +
    ib('edit', 'pencil', 'Edit article') +
    '</div>'
  designPanel()
  let box = $('#covers')
  box.replaceChildren()
  studioButton()
  for (let key of [...arts.slice(0, -1).filter((k) => assets[k]), ...(d.pic ? ['custom'] : []), 'none']) {
    let name = labels[arts.indexOf(key)] || 'Uploaded art',
      s = optionTile('cover:' + key, name, d.art === key)
    s.title = name
    if (assets[key])
      s.firstElementChild.insertAdjacentHTML('afterbegin', '<img alt="" src="' + assets[key] + '">')
    else {
      s.firstElementChild.classList.add('empty')
      s.firstElementChild.insertAdjacentHTML('afterbegin', icon('type'))
    }
    box.append(s)
  }
  box.style.gridTemplateColumns = 'repeat(' + Math.ceil(box.childElementCount / 2) + ',minmax(0,1fr))'
  $('#adjust').innerHTML =
    'Title alignment<div class="switch">' +
    ['left', 'center', 'right']
      .map((a) =>
        btn('align:' + a, icon('align-' + a), '', pressed(d.pos === a) + ' title="Align ' + a + '"'),
      )
      .join('') +
    '</div>'
}
function navigatorPanel() {
  const root = $('#navigator')
  const links = [
    ['library', 'library', 'All articles'],
    ['queue', 'layers', 'Import queue'],
    ['favorites', 'star', 'Favorites'],
    ['archive', 'archive', 'Archive'],
  ]
  root.innerHTML =
    '<h2>Library</h2>' +
    links.map(([k, i, l]) => btn('home:' + k, icon(i) + l)).join('') +
    '<h2>Open article</h2>' +
    pages
      .map((p, i) =>
        btn(
          'page:' + i,
          icon(p.classList.contains('story') ? 'file-text' : 'image') +
            '<span>' +
            (p.classList.contains('back')
              ? 'Back cover'
              : p.classList.contains('cover')
                ? 'Cover'
                : p.classList.contains('opener')
                  ? 'Opening page'
                  : 'Page ' + p.dataset.page) +
            '</span><small>' +
            num(i + 1) +
            '</small>',
        ),
      )
      .join('')
}
function draw(reset = false) {
  for (const [i, b] of $$('#navigator small').entries())
    b.parentNode.setAttribute('aria-current', i === page ? 'page' : 'false')

  for (let s of ['#stage', '#thumbs', '#spread']) $(s).classList.toggle('rtl', d.lang === 'ug')

  const viewport = $('#scroller'),
    cs = getComputedStyle(viewport)
  if (!viewport.clientWidth) return
  page = Math.min(page, pages.length - 1)
  let items = pages.slice(page, page + view),
    w = viewport.clientWidth - 2 * parseFloat(cs.paddingLeft),
    h = viewport.clientHeight - 2 * parseFloat(cs.paddingTop)
  actual = zoom || Math.min((w - 8 * (items.length - 1)) / (794 * items.length), h / 1123)
  actual = Math.max(0.05, actual)
  $('#spread').replaceChildren(...items.map((a) => frame(a, actual)))
  markPhotoControls()
  editorTools()
  $('#scale').textContent = Math.round(100 * actual) + '%'
  $('#mode').innerHTML = ['Page', 'Spread']
    .map((a, i) =>
      btn(
        'view:' + (i + 1),
        icon(i ? 'book-open' : 'file') + '<span>' + a + '</span>',
        '',
        pressed(i + 1 === view) + ' title="' + a + '"',
      ),
    )
    .join('')
  $('.prev').disabled = page === 0
  $('.next').disabled = page + view >= pages.length
  $('[data-act=focus]').innerHTML = icon(
    document.body.classList.contains('focus') ? 'minimize-2' : 'maximize-2',
  )
  $('#counter').innerHTML =
    icon('layout-grid') +
    ' ' +
    (items.length > 1 ? page + 1 + '–' + (page + 2) : page + 1) +
    ' / ' +
    pages.length
  $('#counter').title = 'All pages'
  updateChecks()
  $$('.thumb').forEach((b, i) => b.setAttribute('aria-pressed', i >= page && i < page + view))
  if (reset) {
    viewport.scrollTop = 0
    viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2
    let t = $$('.thumb')[page],
      r = $('#thumbs')
    if (t)
      r.scrollLeft +=
        t.getBoundingClientRect().left -
        r.getBoundingClientRect().left -
        r.clientWidth / 2 +
        t.clientWidth / 2
  }
}
function updateChecks() {
  $('#check').innerHTML =
    icon(issue.length ? 'circle-alert' : 'circle-check') +
    '<span>' +
    (issue.length ? 'Review' : 'Page checks') +
    '</span>'
  $('#check').classList.toggle('warn', !!issue.length)
}
function render() {
  flowPages()
  navigatorPanel()
  $('#print').replaceChildren()
  sidebar()
  let strip = $('#thumbs')
  strip.replaceChildren()
  pages.forEach((a, i) => {
    let b = el('thumb', 'button')
    b.dataset.act = 'page:' + i
    b.title = a.classList.contains('cover')
      ? 'Cover'
      : a.classList.contains('back')
        ? 'Back cover'
        : 'Page ' + (i + 1)
    b.append(frame(a, (innerWidth <= 780 ? 49 : innerHeight <= 840 ? 59 : 71) / 1123))
    strip.append(b)
  })
  draw(true)
}
function textLang(value, fallback = 'en') {
  const ar = (value.match(/\p{Script=Arabic}/gu) || []).length
  const latin = (value.match(/\p{Script=Latin}/gu) || []).length
  return ar >= 3 && ar > latin * 0.28 ? 'ug' : latin >= 3 ? 'en' : fallback
}
function normalizeArticleLanguage(x) {
  if (!x.body) return
  if (x.lang === 'ug' && !/[ء-ۿ]/.test(x.body) && textLang(x.body) === 'en') {
    x.lang = 'en'
    x.direction = 'auto'
    if (x.pos === 'right') x.pos = 'left'
  }
}
const rtl = (s) => /[\u0600-\u06FF]/.test(s)
function extract(html, url = '') {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const excluded = []
  const skip =
    'nav,footer,aside,form,button,dialog,[hidden],[aria-hidden=true],[role=navigation],.byline,[rel=author],.author,.publisher,.publication,.advertisement,.ad,.ads,.promo,.sponsored,.related,.related-content,.related-articles,.share,.social,.subscribe,.newsletter,.comments,.cookie-banner,[itemprop=author],[itemprop=publisher],.ad-container,.ad-wrapper,.post-meta,.author-info,header:not(article header,main header)'
  let first = doc.querySelector('article h1,main h1') || doc.querySelector('h1'),
    title = first?.textContent.trim() || doc.querySelector('meta[property="og:title"]')?.content || ''
  doc.querySelectorAll('script,style,template,noscript,svg,iframe,object').forEach((x) => x.remove())
  doc.querySelectorAll(skip).forEach((x) => {
    let s = x.textContent.trim().replace(/\s+/g, ' ')
    if (s && s !== title && s.length <= 800 && excluded.length < 50) excluded.push(s)
    x.remove()
  })
  // Preserve table row boundaries and text before Readability simplifies the DOM.
  for (const table of doc.querySelectorAll('article table, main table, table:has(th), table:has(caption)')) {
    if (table.getAttribute('role') === 'presentation') continue
    const rows = Array.from(table.rows)
    if (!rows.some((r) => r.cells.length > 1)) continue
    const block = doc.createElement('div')
    for (const row of [table.caption, ...rows].filter(Boolean)) {
      const text = row.cells
        ? Array.from(row.cells, (cell) => cell.textContent.trim().replace(/\s+/g, ' ')).join('  ·  ')
        : row.textContent.trim()
      if (!text) continue
      const p = doc.createElement('p')
      p.textContent = text
      block.append(p)
    }
    if (block.childElementCount) table.replaceWith(block)
  }
  // Some publishers use plain divs or line breaks for parts of the article.
  // Retain those paragraphs in reading order alongside semantic headings and lists.
  const articleRoot = doc.querySelector('[itemprop="articleBody"]') || doc.querySelector('article')
  if (articleRoot) {
    for (const box of articleRoot.querySelectorAll('div,section')) {
      if (
        box.closest('li,blockquote,figure,table') ||
        box.querySelector('div,section,p,h1,h2,h3,h4,h5,h6,blockquote,li,figure,table,pre,img')
      )
        continue
      const text = box.textContent.trim()
      if (text.length < 35 || box.querySelector('a')?.textContent.trim() === text) continue
      const paragraph = doc.createElement('p')
      paragraph.append(...box.childNodes)
      box.replaceWith(paragraph)
    }
  }
  let parsed
  try {
    parsed = new Readability(doc.cloneNode(true), { charThreshold: 100, maxElemsToParse: 50000 }).parse()
  } catch {}
  let root = parsed?.content
    ? new DOMParser().parseFromString(parsed.content, 'text/html').body
    : doc.querySelector('article,main')
  if (articleRoot) {
    const textOf = (node) => node.textContent.replace(/\s+/g, ' ').trim()
    const kept = root ? textOf(root) : ''
    const missing = [...articleRoot.querySelectorAll('p,li,blockquote,pre')].some((node) => {
      const text = textOf(node)
      return text.length > 0 && !kept.includes(text) && !node.closest('.newsletter,.related,form,nav,footer')
    })
    if (missing || !root) root = articleRoot
  }
  if (!root) throw Error('No article body found. Paste the text instead.')
  for (const br of root.querySelectorAll('br')) br.replaceWith(doc.createTextNode(' '))
  // Keep complete headlines, including punctuation, and strip only an identified site suffix.
  const site = doc.querySelector('meta[property="og:site_name"]')?.content || parsed?.siteName
  const full = doc.title.trim()
  const suffix =
    site && [' | ', ' – ', ' — ', ' - '].map((sep) => sep + site).find((end) => full.endsWith(end))
  title = (
    title ||
    (suffix ? full.slice(0, -suffix.length) : full) ||
    parsed?.title ||
    (url ? new URL(url).hostname : 'Untitled')
  )
    .trim()
    .replace(/\s+/g, ' ')
  let lines = [],
    trailing = false
  for (let node of root.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,blockquote,figcaption,pre,dt,dd')) {
    // Keep photo captions attached to their source images, not to unrelated generated plates.
    if (node.matches('figure figcaption') || node.parentElement.closest('li,blockquote,figcaption')) continue
    let s = node.textContent.trim().replace(/\s+/g, ' ')
    if (!s || (s === title && node.tagName.startsWith('H') && !lines.length)) continue
    if (node.tagName.startsWith('H'))
      trailing =
        /^(further reading|read next|more stories|recommended (for you|articles)|related (content|stories|posts|articles)|you may also like|about the author|more from .{1,65})[: ]*$/i.test(
          s,
        )
    if (trailing || /^(last (revised|updated)|published (by|on))\b.{0,95}$/i.test(s)) {
      if (excluded.length < 50) excluded.push(s)
      continue
    }
    if (
      s === parsed?.byline ||
      s === parsed?.siteName ||
      /^(advertisement|subscribe( now)?|sponsored content|share this article|read more|related articles|more from .{1,35}|written by .{1,80}|by [\p{L}\s.,-]{1,55})$/iu.test(
        s,
      )
    ) {
      excluded.push(s)
      continue
    }
    let tag = node.tagName
    lines.push((tag.startsWith('H') ? '## ' : tag === 'BLOCKQUOTE' ? '> ' : tag === 'LI' ? '• ' : '') + s)
  }
  let body =
    lines.join('\n\n') || (!root.querySelector('p,h1,h2,li,blockquote') ? root.textContent.trim() : '')
  if (title.length > 600) throw Error('Article title exceeds 600 characters.')
  if (body.length < 35) throw Error('Too little readable text. Paste the article or try a saved page.')
  return {
    imageCandidates: candidates(
      doc.querySelector('article') || root,
      url,
      doc,
      title,
      lines.filter((line) => line.startsWith('## ')).map((line) => line.slice(3)),
    ),
    title,
    sourceLanguage: (doc.documentElement.lang || parsed?.lang || '')
      .toLowerCase()
      .split(/[-_]/)[0]
      .slice(0, 3),
    body,
    subtitle: '',
    source: url,
    removed: [...new Set(excluded)].slice(0, 50),
  }
}
const local = !!window.maqale
async function getPage(url) {
  if (!local) throw Error('Open Maqale for web imports.')
  const result = await window.maqale.read(url.href)
  if (result.error) throw Error(result.error)
  return result.html
}
function fileData(file) {
  return new Promise((ok, no) => {
    let reader = new FileReader()
    reader.onload = () => ok(reader.result)
    reader.onerror = no
    reader.readAsDataURL(file)
  })
}
$('#upload').onchange = async (e) => {
  let file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  try {
    if (!/^image\/(jpeg|webp|png)$/.test(file.type) || file.size > 18000000) throw Error()
    let pic = await fileData(file),
      i = new Image()
    i.src = pic
    await i.decode()
    d.pic = pic
    d.protect = false
    d.art = 'custom'
    d.include = true
    apply(true, true)
  } catch {
    notice('Choose a valid JPEG, PNG or WebP under 18 MB.')
  }
}
function settings() {
  let sel = (id, label, choices, v) =>
    '<label>' +
    label +
    '<select id="' +
    id +
    '">' +
    choices
      .map(([n, t]) => '<option value="' + n + '" ' + (v == n ? 'selected' : '') + '>' + t + '</option>')
      .join('') +
    '</select></label>'
  popup(
    'Page settings',
    '<div class="row">' +
      sel(
        'size',
        'Body size',
        [90, 100, 110, 120].map((i) => [i, i + '%']),
        d.size,
      ) +
      sel('position', 'Title position', Object.entries(axis[1][1]), specFor(d)[1]) +
      '</div>' +
      sel(
        'include',
        'Front cover',
        [
          [1, 'Include cover'],
          [0, 'Article only'],
        ],
        +d.include,
      ) +
      (d.id === 'sample' || d.sampleArt
        ? '<div class="row">' +
          sel(
            'photo',
            'Opening photograph',
            [
              [1, 'Show'],
              [0, 'Hide'],
            ],
            +d.photo,
          ) +
          sel(
            'back',
            'Back cover',
            [
              [1, 'Show'],
              [0, 'Hide'],
            ],
            +d.back,
          ) +
          '</div>'
        : '') +
      '<div class="hint">A4 portrait · Margins follow the layout. Images on the front cover keep their original proportions.</div>',
    btn('close', 'Cancel') + btn('prefs', 'Apply settings', 'primary'),
  )
}
async function download(ext, data, type, name) {
  close()
  try {
    const result = await window.maqale.save(name || d.title || 'Article', ext, data)
    if (result?.error) notice(result.error)
    else if (result) notice('File saved')
  } catch {
    notice('Could not save the file.')
  }
}
function output(raw = false) {
  let s = pages.map((p) => p.outerHTML).join('')
  for (let [key, uri] of Object.entries(uris)) s = s.replaceAll(assets[key], uri)
  let html =
    '<!doctype html><html lang="' +
    d.lang +
    '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    esc(publicationTitle(d)) +
    '</title><style>' +
    $('#paper').textContent +
    articleFontCSS(d) +
    'body{margin:0;background:#26262c}@media screen{.paper{margin:20px auto;box-shadow:0 4px 15px #0005}}@media print{body{background:white}}</style><body>' +
    s +
    '<script>function fit(){document.querySelectorAll(".paper").forEach(p=>p.style.zoom=matchMedia("print").matches?"":Math.min(1,(innerWidth-12)/794))}addEventListener("resize",fit);addEventListener("beforeprint",()=>document.querySelectorAll(".paper").forEach(p=>p.style.zoom=""));addEventListener("afterprint",fit);fit()<\/script></body></html>'
  if (raw) return html
  download('.html', html, 'text/html')
}
async function print(pdf = false) {
  close()
  let target = $('#print')
  target.replaceChildren(...pages.map((p) => p.cloneNode(true)))
  await document.fonts.ready
  await Promise.all([...target.querySelectorAll('img')].map((i) => i.decode().catch(() => null)))
  if (pdf) {
    const result = await window.maqale.pdf(publicationTitle(d))
    if (result?.error) notice(result.error)
    else if (result) notice('PDF saved')
  } else {
    document.title = publicationTitle(d)
    window.print()
  }
}
window.onbeforeprint = () => {
  if (!document.body.classList.contains('home')) {
    flush()
    flowPages()
    $('#print').replaceChildren(...pages.map((p) => p.cloneNode(true)))
    document.title = publicationTitle(d)
  }
}
window.onafterprint = () => {
  document.title = 'Maqale · Article studio'
}
function canonical(s) {
  try {
    let u = new URL(s)
    u.hash = ''
    for (let k of [...u.searchParams.keys()]) if (/^(utm_.+|gclid|fbclid)$/i.test(k)) u.searchParams.delete(k)
    return u.href.replace(/\/$/, '')
  } catch {
    return ''
  }
}
function grid() {
  popup('All pages', '<div class="tiles" id="tiles"></div>', '', () => {
    pages.forEach((a, i) => {
      let b = optionTile('page:' + i, 'Page ' + (i + 1), i >= page && i < page + view)
      b.append('Page ' + (i + 1))
      $('#tiles').append(b)
      fitFrame(a, b.firstElementChild)
    })
  })
}
function check() {
  popup(
    'Page checks',
    '<p>' +
      pages.length +
      ' pages · A4 portrait</p>' +
      [...new Set(issue)].map((x) => '<div class="error">' + esc(x) + '</div>').join('') +
      '<div class="row details">' +
      icon(issue.length ? 'circle-alert' : 'circle-check') +
      (issue.length
        ? 'Review the layout before printing.'
        : 'Text fits within the measured page boundaries.') +
      '</div><div class="row details">' +
      icon('file-check') +
      'The original URL and filtered snippets stay out of the article.</div><p class="hint">Review credits, paragraph breaks and image placement by eye. These checks do not verify translations.</p>',
    btn('grid', 'All pages', 'ghost') + btn('close', 'Close', 'primary'),
  )
}
function engine() {
  preferencesView('generation')
}
function exportMenu() {
  popup(
    'Export article',
    '<div class="hint">' +
      pages.length +
      ' pages · A4 · ' +
      insideNames[inner(d)] +
      '</div>' +
      (issue.length ? '<div class="error">' + esc(issue[0]) + '</div>' : '') +
      (local ? opt('pdf', 'file-down', 'Save PDF', 'A4 pages with fonts, images and print colors.') : '') +
      opt('print', 'file-text', 'Print', 'Send the article to a printer.') +
      opt('html', 'file-code', 'Standalone HTML', 'Designed pages with embedded artwork and fonts.') +
      opt('txt', 'file-text', 'Clean text', 'Title and body without publisher details or layout.') +
      opt('json', 'save', 'Editable Maqale file', 'Keep the draft, source link and cover choice for later.'),
  )
}
function move(i) {
  page = Math.max(0, Math.min(pages.length - 1, i))
  close()
  const tab = pages[page]?.classList.contains('story')
    ? 'inside'
    : pages[page]?.classList.contains('back')
      ? 'back'
      : 'cover'
  if (tab !== designTab) {
    designTab = tab
    sidebar()
  }
  draw(true)
  $('#navigator [aria-current=page]')?.scrollIntoView({ block: 'nearest' })
}
function act(action, button) {
  let [fn, val] = action.split(':')
  switch (fn) {
    case 'credits': {
      const names = sectionNames(d)
      download(
        '.txt',
        d.photos
          .map((a) => [names[a.section], a.url, a.caption, a.mode].filter(Boolean).join('\n'))
          .join('\n\n'),
        'text/plain;charset=utf-8',
        'Image credits',
      )
      break
    }
    case 'photoSlot':
      photoEditor(+val)
      break
    case 'changeCurrent': {
      const img = $('#spread .story img[data-slot]') || $('#measure .story img[data-slot]')
      if (img) changeImage(img)
      else photoEditor()
      break
    }
    case 'illustrate':
      illustrationAction()
      break
    case 'photos':
      photoEditor()
      break
    case 'setup':
      setupDialog()
      break
    case 'fonts':
      fontDialog()
      break
    case 'checkUpdates':
      checkUpdates(true)
      break
    case 'installUpdate':
      checkUpdates(true, true)
      break
    case 'restartUpdate':
      flush()
      window.maqale.restartUpdate().then((result) => {
        if (result.error) {
          if (!dialog.open) updatePanel({ phase: 'ready' })
          fail('Finish active work before restarting.')
        }
      })
      break
    case 'backSettings':
      backSettings()
      break
    case 'hideBack':
      d.back = false
      designTab = 'inside'
      page = d.include ? 1 : 0
      apply(false)
      break
    case 'language':
      switchLanguage()
      break
    case 'editLayout':
      toggleEditor()
      break
    case 'undoMove':
    case 'redoMove':
    case 'resetBlock':
    case 'resetPage':
      layoutAction(fn)
      break
    case 'close':
      close()
      break
    case 'engine':
      engine()
      break
    case 'page':
      move(+val)
      break
    case 'prev':
      move(page - view)
      break
    case 'next':
      if (page + view < pages.length) move(page + view)
      break
    case 'view':
      view = +val
      zoom = 0
      if (view === 2 && page === pages.length - 1 && page) return move(page - 1)
      draw(true)
      break
    case 'fit':
      zoom = 0
      draw(true)
      break
    case 'more':
    case 'less':
      zoom = Math.min(2, Math.max(0.12, actual + (fn === 'more' ? 0.1 : -0.1)))
      draw(true)
      break
    case 'navigator':
      const visible = $('#navigator').offsetWidth > 0
      document.documentElement.classList.toggle('hideNavigator', visible)
      document.documentElement.classList.toggle('showNavigator', !visible)
      localStorage.setItem(
        'hideNavigator',
        String(document.documentElement.classList.contains('hideNavigator')),
      )
      zoom = 0
      requestAnimationFrame(() => draw(true))
      break
    case 'focus':
    case 'panel':
      document.body.classList.toggle(fn === 'focus' ? 'focus' : 'closed')
      zoom = 0
      requestAnimationFrame(() => {
        sidebar()
        draw(true)
      })
      break
    case 'layouts':
      gallery()
      break
    case 'grid':
      grid()
      break
    case 'style':
      d.layout = +val
      d.interior = +val
      apply(false)
      break
    case 'cover':
      d.art = val
      delete d.protect
      if (val === 'none') d.usePhoto = false
      d.include = true
      apply()
      break
    case 'align':
      d.pos = val
      apply()
      break
    case 'settings':
      settings()
      break
    case 'prefs':
      d.size = +$('#size').value
      d.include = !!+$('#include').value
      if ($('#position').value !== specFor(d)[1]) {
        let spec = specFor(d).slice()
        spec[1] = $('#position').value
        rememberCover(spec)
      }
      if ($('#photo')) {
        d.photo = !!+$('#photo').value
        if (d.photo) d.usePhoto = false
        d.back = !!+$('#back').value
      }
      page = designTab === 'inside' && d.include ? 1 : 0
      apply(false)
      break
    case 'check':
      check()
      break
    case 'art':
      $('#upload').click()
      break
    case 'file':
      $('#open').click()
      break
    default:
      libraryAction(fn, val, button)
      break
    case 'pdf':
      print(true)
      break
    case 'print':
      print()
      break
    case 'html':
      output()
      break
    case 'json':
      download(
        '.maqale.json',
        JSON.stringify({
          ...d,
          format: 'Maqale 1',
          sampleArt: d.id === 'sample' || !!d.sampleArt,
          removed: [],
        }),
        'application/json',
      )
      break
    case 'txt':
      download('.txt', d.title + '\n\n' + d.body.replace(/^(#{1,4}|>)\s+/gm, ''), 'text/plain;charset=utf-8')
      break
  }
}
document.addEventListener('click', (e) => {
  let b = e.target.closest('[data-act]')
  if (b) act(b.dataset.act, b)
})
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) {
    let r = dialog.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
  }
})
document.addEventListener('keydown', (e) => {
  if (dialog.open) return
  if (document.body.classList.contains('home') || document.body.classList.contains('writing')) return
  if (e.target.matches('input,textarea,select')) return
  if (handleLayoutKey(e)) return
  if (e.key === 'ArrowLeft') act(d.lang === 'ug' ? 'next' : 'prev')
  if (e.key === 'ArrowRight') act(d.lang === 'ug' ? 'prev' : 'next')
  if (e.key === 'Escape' && document.body.classList.contains('focus')) act('focus')
})
let resizing
matchMedia('(max-width:780px)').addEventListener('change', (event) => {
  if (event.matches) {
    view = 1
    zoom = 0
  }
})
addEventListener('resize', () => {
  cancelAnimationFrame(resizing)
  resizing = requestAnimationFrame(() => {
    if (document.body.classList.contains('home')) {
      if (assets.sky) showList()
      return
    }
    if (pages.length && !document.body.classList.contains('writing')) {
      sidebar()
      draw()
      if (dialog.open && $('#compare')) gallery()
      if (dialog.open && $('#tiles')) grid()
    }
  })
})

const excerpts = LOCAL_EXCERPTS
const samples = () =>
  !excerpts
    ? [{ ...demo(), photo: false, back: false, brand: false, label: 'Airborne', example: true }]
    : [
        {
          ...demo(),
          interior: 0,
          spec: combos.at(-2),
          artOptions: ART_EXAMPLES.map((pic, index) => ({ pic, index, zone: 'right' })),
          label: 'Airborne',
          example: true,
        },
        {
          ...blank(),
          brand: true,
          interior: 1,
          id: 'power',
          example: true,
          label: 'The Age of Energy Warfare',
          title: 'ئېنېرگىيە ئۇرۇشى دەۋرى',
          art: 'power',
          pos: 'left',
          spec: combos[15],
          coverColor: 3,
          paperColor: 3,
          body: excerpts['03'],
          subtitle: 'The Age of Energy Warfare',
          lang: 'ug',
        },
        {
          ...blank(),
          brand: false,
          coverColor: 1,
          paperColor: 1,
          interior: 3,
          id: 'dawn',
          example: true,
          label: 'Two Years After Liberation',
          title: 'ئازادلىقتىن ئىككى يىل كېيىن',
          art: 'city',
          body: excerpts.dawn + '…',
          layout: 1,
          lang: 'ug',
          pos: 'center',
        },
        {
          ...blank(),
          coverColor: 9,
          paperColor: 9,
          id: 'human',
          example: true,
          label: 'Human Advantage',
          title: 'ئارمىيەنىڭ ئىنسانىي ئەۋزەللىكى',
          art: 'highland',
          layout: 0,
          brand: true,
          protect: true,
          body: excerpts['01'],
          subtitle: 'Human Advantage for Autonomous War',
          lang: 'ug',
          interior: 4,
          pos: 'left',
        },
      ]
function blank() {
  return {
    ...newArticleDefaults(),
    id: crypto.randomUUID(),
    title: '',
    subtitle: '',
    body: '',
    caption: '',
    art: 'none',
    lang: 'en',
    layout: 0,
    pos: 'left',
    include: true,
    photo: false,
    top: false,
    back: false,
    size: defaults.size,
    source: '',
    removed: [],
  }
}
let mode = 'library',
  filter = 'all',
  order = 'recent',
  listStyle = false,
  examples = true,
  ex = [],
  activeRead = false,
  selected = new Set(),
  selecting = false,
  changeTimer,
  dirty = false
let preferences = {}
try {
  preferences = JSON.parse(localStorage.getItem('maqalePrefs') || '{}') || {}
  order = ['recent', 'title', 'oldest'].includes(preferences.order) ? preferences.order : 'recent'
  listStyle = !!preferences.list
  examples = preferences.examples !== false
} catch {}
function prefs() {
  try {
    localStorage.setItem('maqalePrefs', JSON.stringify({ order, list: listStyle, examples }))
  } catch {}
}
const get = (id) => docs.find((x) => x.id === id) || ex.find((x) => x.id === id)
const state = (x) =>
  x.error || x.translationError
    ? 'fail'
    : x.reading || x.translating
      ? 'working'
      : x.arrived
        ? 'designed'
        : x.pending
          ? 'pending'
          : x.ready
            ? 'ready'
            : 'draft'
const pretty = (x) =>
  (x.example || x.demoCopy ? x.label : '') || publicationTitle(x) || x.label || 'Untitled article'
const labelsFor = {
  fail: 'Failed',
  working: 'Importing',
  pending: 'Needs review',
  designed: 'Ready to design',
  draft: 'Draft',
  ready: 'Ready',
}
const tag = (x) =>
  '<span class="badge ' +
  state(x) +
  '"><i class="dot ' +
  state(x) +
  '"></i>' +
  (x.translating ? 'Translating' : x.translationError ? 'Translation stopped' : labelsFor[state(x)]) +
  '</span>'
const host = (x) => {
  try {
    return new URL(x.source).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}
const shortDate = (x) =>
  x.time ? new Date(x.time).toLocaleDateString('en', { month: 'short', day: 'numeric' }) : ''
const dir = (s) => (rtl(s) ? 'rtl' : 'ltr')
const chosen = () => docs.filter((x) => !x.archived)
const queue = () => chosen().filter((x) => x.pending || x.error || x.reading || x.translating || x.arrived)
const active = () => chosen().filter((x) => !x.error && !x.reading && !x.translating)
const heading = { library: 'Library', queue: 'Import queue', favorites: 'Favorites', archive: 'Archive' }
const action = (a, label, i, cls = 'ghost') => btn(a, icon(i) + label, cls)
const docTitle = (x) => '<b dir="' + dir(pretty(x)) + '" class="cardtitle">' + esc(pretty(x)) + '</b>'
const cloneDoc = (x) => ({
  ...structuredClone(x),
  example: false,
  archived: false,
  fav: false,
  label: '',
  sampleArt: x.id === 'sample' || !!x.sampleArt,
  id: crypto.randomUUID(),
  ready: false,
})
// A navigation can cancel an in-flight IndexedDB transaction. Retain recent text until commit.
const recoveryPrefix = 'maqale-edit:'
function recoverDrafts() {
  let keys
  try {
    keys = Object.keys(localStorage).filter((k) => k.startsWith(recoveryPrefix))
  } catch {
    return
  }
  for (const key of keys) {
    try {
      const { id, fields } = JSON.parse(localStorage.getItem(key))
      if (
        !/^[a-z0-9-]+$/.test(id) ||
        !fields ||
        typeof fields.body !== 'string' ||
        typeof fields.title !== 'string'
      )
        continue
      let x = docs.find((a) => a.id === id)
      if (x && x.time > fields.time) {
        localStorage.removeItem(key)
        continue
      }
      const clean = cleanDraft(fields)
      if (x) {
        for (let k of [
          'title',
          'body',
          'subtitle',
          'lang',
          'caption',
          'direction',
          'ready',
          'pending',
          'label',
          'headline',
          'time',
        ])
          x[k] =
            k === 'time'
              ? fields.time
              : k === 'label'
                ? String(fields.label || '')
                : k === 'ready' || k === 'pending'
                  ? !!fields[k]
                  : clean[k]
        if (fields.translation || fields.translating || fields.translationError) {
          Object.assign(x, translationData(fields), {
            original: clean.original,
            translating: !!fields.translating,
            translationError: String(fields.translationError || ''),
            reading: false,
          })
        }
      } else
        x = {
          ...clean,
          id,
          time: fields.time,
          pending: !!fields.pending,
          translating: !!fields.translating,
          translationError: String(fields.translationError || ''),
        }
      persist(x, true, true)
    } catch {}
  }
}
function persist(x = d, keepTime = false, protect = false) {
  if (x.example) return
  if (!keepTime && !x.demoCopy && !x.sampleArt && !tuple(x.spec) && !docs.some((a) => a.id === x.id))
    trackCover(x, variedSpec())
  if (!keepTime || !x.time) x.time = Date.now()
  const index = docs.findIndex((y) => y.id === x.id)
  if (index >= 0) docs.splice(index, 1)
  const insertion = docs.findIndex((y) => y.time <= x.time)
  docs.splice(insertion < 0 ? docs.length : insertion, 0, x)
  const status = (t) => {
    if (x === d) $$('.sync').forEach((a) => (a.textContent = t))
  }
  const key = recoveryPrefix + x.id
  let ticket
  try {
    if (protect || localStorage.getItem(key)) {
      const { pic, backPic, photos, changesByImage, artOptions, ...fields } = x
      ticket = JSON.stringify({ id: x.id, fields, version: crypto.randomUUID() })
      localStorage.setItem(key, ticket)
    }
  } catch {}
  status('Saving…')
  const bad = () => {
    status('Unsaved')
    notice('Local storage unavailable. Export a backup before closing.')
  }
  try {
    let tx = db.transaction('articles', 'readwrite')
    tx.oncomplete = () => {
      try {
        if (ticket && localStorage.getItem(key) === ticket) localStorage.removeItem(key)
      } catch {}
      if (!dirty) status('Saved')
    }
    tx.onabort = bad
    tx.objectStore('articles').put(x)
    tx.commit?.()
  } catch {
    bad()
  }
}
function save(x = d) {
  persist(x)
}
function rail() {
  const nav = (k, i, n) =>
    btn(
      'home:' + k,
      icon(i) + heading[k] + '<small>' + n + '</small>',
      'navbtn',
      mode === k ? 'aria-current="page"' : '',
    )
  let recent = active()
    .filter((x) => !x.ready)
    .slice(0, 6)
  $('#rail').innerHTML =
    '<div class="wordmark"><img width="37" height="37" alt="" src="' +
    APPLOGO +
    '">Maqale</div>' +
    nav('library', 'library', active().length) +
    nav('queue', 'layers', queue().length) +
    nav('favorites', 'star', active().filter((x) => x.fav).length) +
    nav('archive', 'archive', docs.filter((x) => x.archived).length) +
    (recent.length
      ? '<div class="navheading">In progress</div>' +
        recent
          .map((x) =>
            btn(
              'load:' + x.id,
              '<i class="dot ' +
                state(x) +
                '"></i><span dir="' +
                dir(pretty(x)) +
                '">' +
                esc(pretty(x)) +
                '</span>',
              'rec',
            ),
          )
          .join('')
      : '') +
    '<div class="railbase"><div>' +
    action(
      'themes',
      '<span class="themeName">' +
        themeList[document.documentElement.dataset.theme][0] +
        '</span>' +
        icon('chevrons-up-down'),
      'palette',
      'navbtn',
    ) +
    action('preferences', 'Settings', 'settings', 'navbtn') +
    action('storage', local ? 'Local library' : 'Offline library', 'hard-drive', 'locality') +
    '</div></div>'
}
function home(where = 'library') {
  previewCache.clear()
  previewInputs = []
  leaveEditor()
  flush()
  close()
  document.body.className = 'home'
  mode = where
  filter = 'all'
  selecting = false
  selected.clear()
  $('#query').value = ''
  $('#desk').scrollTop = 0
  $('#writer').replaceChildren()
  document.title = 'Maqale · ' + heading[mode]
  $('#print').replaceChildren()
  window.scrollTo(0, 0)
  $('#libtitle').textContent = heading[mode]
  $('#ingest').hidden = !['library', 'queue'].includes(mode)
  showTranslationMode()
  refresh()
}
function refresh() {
  if (!document.body.classList.contains('home')) return
  rail()
  const q = queue(),
    n = q.filter((x) => x.pending && !x.translationError).length,
    done = q.filter((x) => x.arrived).length,
    failed = q.filter((x) => x.error || x.translationError).length,
    running = q.filter((x) => x.reading || x.translating).length
  $('#strip').innerHTML =
    mode === 'library' && q.length
      ? '<div class="qrow">' +
        icon('layers') +
        '<div class="qitem"><b>Import queue</b><small>' +
        [
          running ? running + ' in progress' : '',
          done ? done + ' ready to design' : '',
          n ? n + ' to review' : '',
          failed ? failed + ' failed' : '',
        ]
          .filter(Boolean)
          .join(' · ') +
        '</small></div>' +
        btn('home:queue', 'Open queue' + icon('chevron-right'), 'ghost') +
        '</div>'
      : ''
  showList()
}
function filterState(x) {
  return mode === 'queue' ? state(x) : x.translationError ? 'pending' : x.arrived ? 'draft' : state(x)
}
function statusFilters(list) {
  const names =
    mode === 'queue'
      ? {
          all: 'All',
          working: 'In progress',
          designed: 'Ready to design',
          pending: 'Needs review',
          fail: 'Failed',
        }
      : { all: 'All', draft: 'Drafts', pending: 'Needs review', ready: 'Ready' }
  const seg =
    '<div class="switch">' +
    Object.entries(names)
      .map(([k, label]) =>
        btn(
          'filter:' + k,
          label + '<small>' + list.filter((x) => k === 'all' || filterState(x) === k).length + '</small>',
          '',
          pressed(k === filter),
        ),
      )
      .join('') +
    '</div>'
  let style =
    '<div class="switch iconswitch">' +
    ['layout-grid', 'list']
      .map((i, n) =>
        btn('look:' + n, icon(i), '', pressed(+listStyle === n) + ' title="' + (n ? 'List' : 'Grid') + '"'),
      )
      .join('') +
    '</div>'
  let sort =
    '<label class="sort"><select id="sort" aria-label="Sort articles">' +
    Object.entries({ recent: 'Newest first', oldest: 'Oldest first', title: 'Title' })
      .map(([k, v]) => '<option value="' + k + '" ' + (order === k ? 'selected' : '') + '>' + v + '</option>')
      .join('') +
    '</select>' +
    icon('chevron-down') +
    '</label>'
  $('#filters').innerHTML =
    (mode === 'archive' ? '<b>Archived articles</b>' : seg) +
    '<div class="toolsright">' +
    (list.length && mode !== 'queue' && mode !== 'archive'
      ? btn('select', selecting ? 'Cancel' : 'Select', 'textbtn')
      : '') +
    sort +
    (mode === 'queue' ? '' : style) +
    '</div>'
  $('#sort').onchange = (e) => {
    order = e.target.value
    prefs()
    showList()
  }
}
const textIndex = new WeakMap()
let priorShelf = null
function showList(inputOnly = false) {
  const term = $('#query').value.trim().toLowerCase()
  const matches = (x) => {
    if (!term) return true
    const fields = [x.title, publicationTitle(x), x.label, x.sourceTitle, x.source, x.subtitle, x.body]
    let cached = textIndex.get(x)
    if (!cached || fields.some((field, i) => cached.fields[i] !== field)) {
      cached = { fields, value: fields.join(' ').toLowerCase() }
      textIndex.set(x, cached)
    }
    return cached.value.includes(term)
  }
  let list =
    mode === 'queue'
      ? queue()
      : mode === 'archive'
        ? docs.filter((x) => x.archived)
        : active().filter((x) => mode !== 'favorites' || x.fav)
  list = list.filter(matches)
  statusFilters(list)
  let visible = list
    .filter((x) => filter === 'all' || filterState(x) === filter)
    .sort((a, b) =>
      order === 'title'
        ? pretty(a).localeCompare(pretty(b))
        : order === 'recent'
          ? b.time - a.time
          : a.time - b.time,
    )
  let samples = ex.filter(matches),
    suggest = mode === 'library' && filter === 'all' && !selecting && samples.length
  // When typing narrows the query without changing membership, leave cards,
  // decoded images and scroll anchors alone. The counts above still update.
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])
  const reusable = inputOnly === true && priorShelf && visible.length && !selecting && mode !== 'queue'
  const retainStack = reusable && same(visible, priorShelf.visible)
  if (retainStack && same(samples, priorShelf.samples)) return
  const retained = retainStack ? $('#shelf').firstElementChild : null
  if (!reusable) cardCache = new WeakMap()
  priorShelf = { visible, samples }
  let root = $('#shelf')
  if (retained) {
    while (root.lastElementChild !== retained) root.lastElementChild.remove()
  } else {
    coverObserver.disconnect()
    root.replaceChildren()
  }
  if (selecting) {
    let div = el('qrow')
    div.innerHTML =
      btn('allsel', 'Select visible', 'ghost') +
      '<b>' +
      selected.size +
      ' selected</b>' +
      btn('bundle', 'Export HTML zip', 'white', selected.size ? '' : 'disabled')
    root.append(div)
    div.querySelector('[data-act=allsel]').onclick = () => {
      visible.forEach((x) => selected.add(x.id))
      showList()
    }
  }
  if (visible.length) {
    if (mode === 'queue') root.insertAdjacentHTML('beforeend', visible.map(queueRow).join(''))
    else if (!retained) stack(visible)
  } else if (!suggest || !examples) {
    let empty = el('emptylib')
    empty.innerHTML =
      icon(mode === 'queue' ? 'check-check' : mode === 'favorites' ? 'star' : 'library') +
      '<strong>' +
      (term
        ? 'No matching articles'
        : filter !== 'all'
          ? 'No articles in this view'
          : {
              queue: 'Your queue is clear',
              library: 'Your library is empty',
              favorites: 'No favorites yet',
              archive: 'Your archive is empty',
            }[mode]) +
      '</strong>' +
      (term || filter !== 'all'
        ? btn('resetsearch', 'Clear filters', 'ghost')
        : {
            queue: 'Imports awaiting review and failed links appear here.',
            library: 'Import a link above or start with text.',
            favorites: 'Star an article to find it here.',
            archive: 'Archived articles can be restored to the library.',
          }[mode])
    root.append(empty)
  }
  if (suggest) {
    let h = el('sectionbar')
    h.innerHTML =
      '<h2>Examples</h2><small>' +
      (!visible.length ? 'Open one to make your own copy.' : '') +
      '</small>' +
      btn('examples', examples ? 'Hide' : 'Show', 'textbtn')
    root.append(h)
    if (examples) stack(samples)
  }
}
function queueRow(x) {
  if (x.translating || x.translationError || x.arrived) {
    const busy = x.translating,
      bad = !!x.translationError
    const status = x.stopping ? 'Stopping…' : x.phase || 'Queued'
    return (
      '<div class="qrow translationRow">' +
      icon(busy ? 'languages' : bad ? 'circle-alert' : 'book-open') +
      '<div class="qitem">' +
      docTitle(x) +
      '<small>' +
      esc(busy ? status : bad ? x.translationError : x.sourceTitle || x.source || 'Uyghur') +
      '</small></div>' +
      (busy
        ? '<span class="processing"></span>' +
          btn('stopTranslation:' + x.id, 'Cancel', 'ghost', x.stopping ? 'disabled' : '')
        : bad
          ? btn('sourceOnly:' + x.id, 'Open source', 'ghost') +
            btn('retryTranslation:' + x.id, 'Retry translation', 'white')
          : tag(x) + btn('load:' + x.id, 'Design' + icon('arrow-right'), 'white')) +
      (busy ? '' : ib('archive:' + x.id, 'archive', 'Archive')) +
      '</div>'
    )
  }

  return (
    '<div class="qrow">' +
    icon(x.error ? 'circle-alert' : x.reading ? 'clock-3' : 'file-text') +
    '<div class="qitem">' +
    docTitle(x) +
    '<small title="' +
    esc(x.source) +
    '">' +
    esc(x.error || x.source) +
    '</small></div>' +
    tag(x) +
    (x.error
      ? btn('retry:' + x.id, 'Retry', 'ghost') + btn('manual:' + x.id, 'Paste text', 'ghost')
      : x.reading
        ? ''
        : btn('load:' + x.id, 'Review', 'white')) +
    (!x.reading ? ib('archive:' + x.id, 'archive', 'Archive') : '') +
    '</div>'
  )
}
let cardCache = new WeakMap()
function stack(items) {
  let root = el(listStyle ? 'rows' : 'stacks')
  $('#shelf').append(root)
  for (let x of items) {
    const reused = cardCache.get(x)
    if (reused) {
      root.append(reused)
      const face = reused.querySelector('.bookface')
      if (!face.firstChild) coverObserver.observe(face)
      continue
    }
    let box = el(listStyle ? 'libraryrow' : 'bookitem')
    let shade =
      { sky: '#34373d', industry: '#3c3028', city: '#403237', field: '#303138', cabin: '#322e2a' }[x.art] ||
      '#292732'
    let detail = x.example
      ? '<span>' +
        insideNames[inner(x)] +
        '</span><span>' +
        (x.id === 'sample' ? 'Example' : 'Excerpt') +
        '</span>'
      : tag(x) + '<span>' + esc(host(x).slice(0, 18) || shortDate(x)) + '</span>'
    let start = x.example ? 'example' : x.archived ? 'info' : selecting ? 'toggle' : 'load'
    box.innerHTML =
      btn(
        start + ':' + x.id,
        '<div class="artstage" style="--shade:' +
          shade +
          '"><div class="bookface"></div></div><div class="caption">' +
          docTitle(x) +
          '<div class="bottomrow">' +
          detail +
          '</div></div>',
        'openbook',
        'title="' + esc(pretty(x)) + '"',
      ) +
      (x.example
        ? ''
        : ib('info:' + x.id, 'ellipsis', 'Article actions').replace('class="icon"', 'class="icon dots"') +
          (x.archived
            ? ''
            : btn(
                (selecting ? 'toggle:' : 'star:') + x.id,
                icon(selecting ? (selected.has(x.id) ? 'square-check' : 'square') : 'star'),
                'star ' + ((selecting ? selected.has(x.id) : x.fav) ? 'marked' : ''),
                'title="' + (selecting ? 'Select' : x.fav ? 'Remove favorite' : 'Add favorite') + '"',
              )))
    if (selected.has(x.id)) box.classList.add('picked')
    root.append(box)
    const target = box.querySelector('.bookface')
    cardCache.set(x, box)
    cardSources.set(target, x)
    coverObserver.observe(target)
  }
}
// A shelf may contain hundreds of articles. Only compose pages near the viewport.
const cardSources = new WeakMap()
const coverObserver = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!target.isConnected || !isIntersecting || target.firstChild || !target.clientWidth) continue
      const x = cardSources.get(target)
      const old = assets.custom,
        warnings = issue.length
      let a
      try {
        if (x.pic) assets.custom = x.pic
        a = cover({ ...x, title: x.title || 'Untitled' })
        target.append(frame(a, Math.min(target.clientHeight / 1123, target.clientWidth / 794)))
        coverObserver.unobserve(target)
      } finally {
        assets.custom = old
        issue.length = warnings
        a?.remove()
      }
    }
  },
  { root: $('#desk'), rootMargin: '340px 0px' },
)
function itemInfo(x) {
  let id = x.id
  if (x.example) return
  popup(
    pretty(x),
    '<p>' +
      esc([insideNames[inner(x)], count(x.body) + ' words', shortDate(x)].filter(Boolean).join(' · ')) +
      '</p>' +
      (x.source ? '<div class="hint" style="overflow-wrap:anywhere">' + esc(x.source) + '</div>' : '') +
      (x.archived
        ? opt('archive:' + id, 'archive-restore', 'Restore', 'Return to the library or import queue.')
        : action('writeDoc:' + id, 'Edit text', 'pen-line') +
          action('copy:' + id, 'Duplicate', 'copy') +
          action('star:' + id, x.fav ? 'Remove favorite' : 'Add favorite', 'star') +
          (!x.pending
            ? action('ready:' + id, x.ready ? 'Move to drafts' : 'Mark ready', 'circle-check')
            : '') +
          action('archive:' + id, 'Archive', 'archive')),
    btn('close', 'Close'),
  )
}
function storage() {
  preferencesView('library')
}
function launch(x, write = false) {
  leaveEditor()
  designTab = 'cover'
  if (!x || x.translating || x.reading) return
  openAfter = ''
  flush()
  close()
  if (x.arrived) {
    x.arrived = false
    persist(x, true)
  }
  if (x.example) {
    let label = x.label
    x = cloneDoc(x)
    x.label = label
    x.demoCopy = true
    persist(x)
  }
  normalizeArticleLanguage(x)
  d = x
  artURLs()
  page = 0
  zoom = 0
  document.body.className = ''
  window.scrollTo(0, 0)
  $('#writer').replaceChildren()
  if (write || x.pending || !x.body || !x.title) writeView()
  else designView()
}
function workHead(w) {
  $('#project').innerHTML = docTitle(d) + icon('chevron-down')
  $('#project').title = 'Article actions'
  $('#nextReview').textContent = d.pending ? 'Skip for now' : 'Next review'
  $('#nextReview').hidden = !queue().some((x) => x.pending && x.id !== d.id)
  $('[data-act=write]').setAttribute('aria-pressed', w)
  $('[data-act=design]').setAttribute('aria-pressed', !w)
  $('.sync').textContent = db ? 'Saved' : 'Session only'
  document.title = pretty(d) + ' · Maqale'
}
function lengthProblem(doc) {
  if (doc.title.length > 600) return 'Title exceeds 600 characters. The full text is still in the editor.'
  if ((doc.subtitle || '').length > 240)
    return 'Subtitle exceeds 240 characters. The full text is still in the editor.'
  if (doc.body.length > 150000)
    return 'Article exceeds 150,000 characters. The full text is still in the editor.'
  return ''
}
function valid() {
  const problem = lengthProblem(d)
  if (problem) {
    notice(problem)
    return false
  }
  if (d.body.trim() && d.title.trim()) return true
  notice('Add a title and article text first.')
  return false
}
function designView() {
  flush()
  if (!valid()) return
  document.body.className = ''
  $('#writer').replaceChildren()
  workHead(false)
  render()
  window.scrollTo(0, 0)
}
function writeView() {
  leaveEditor()
  document.body.className = 'writing'
  workHead(true)
  let sampleDoc = d.sampleArt || d.id === 'sample'
  let source = d.source || '',
    link = /^https:\/\//.test(source)
  $('#writer').innerHTML =
    '<div id="sourcepane"><h2>Source</h2><p>' +
    (link
      ? '<a href="' + esc(source) + '" target="_blank" rel="noreferrer">' + esc(source) + '</a>'
      : esc(source || (d.demoCopy ? 'Example copy' : 'Local text'))) +
    '</p>' +
    '<label class="headlineChoice">Magazine headline<input id="headlineChoice" dir="auto" maxlength="120" data-no-translate></label>' +
    translationPanel(d) +
    (d.original
      ? '<details open><summary>Original text</summary>' +
        (d.sourceTitle ? '<h4 dir="auto">' + esc(d.sourceTitle) + '</h4>' : '') +
        '<p dir="' +
        dir(d.original) +
        '">' +
        esc(d.original) +
        '</p></details>'
      : '') +
    (d.removed?.length
      ? '<details open><summary>Filtered snippets (' +
        d.removed.length +
        ')</summary>' +
        d.removed
          .map(
            (s, i) =>
              '<div class="fragment" dir="' +
              dir(s) +
              '">' +
              esc(s) +
              btn('restore:' + i, 'Insert at cursor', 'textbtn') +
              '</div>',
          )
          .join('') +
        '</details>'
      : '') +
    '<details><summary>Formatting</summary><p>Start a line with ## for a heading or &gt; for a quotation. Split paragraphs with a blank line.</p></details></div>' +
    '<div id="copydesk"><div class="writingbar">' +
    tag(d) +
    (sampleDoc
      ? '<div class="switch">' +
        ['ug', 'en']
          .map((v, i) => btn('edition:' + v, i ? 'English' : 'Uyghur', '', pressed(d.lang === v)))
          .join('') +
        '</div>'
      : '') +
    '<select id="direction" aria-label="Text direction"><option value="auto">Auto direction</option><option value="ug">Right to left</option><option value="en">Left to right</option></select><span class="sync">' +
    (db ? 'Saved' : 'Session only') +
    '</span></div>' +
    '<div class="papertext"><textarea id="name" aria-label="Title" placeholder="Article title" rows="1"></textarea><textarea id="deck" placeholder="Cover subtitle (optional)" aria-label="Cover subtitle" rows="1"></textarea>' +
    (sampleDoc
      ? '<input id="cap" aria-label="Photo caption" placeholder="Photo caption" maxlength="180">'
      : '') +
    '<textarea id="body" aria-label="Article text" placeholder="Write or paste your article here…"></textarea></div>' +
    '<div class="writefooter"><span id="wordcount"></span><div class="group">' +
    (d.pending && queue().some((x) => x.pending && x !== d)
      ? btn('approve', 'Approve & design', 'ghost') +
        btn('approveNext', 'Approve & next' + icon('arrow-right'), 'white')
      : btn('approve', (d.pending ? 'Approve & design' : 'Design article') + icon('arrow-right'), 'white')) +
    '</div></div></div>'
  for (let [sel, key] of [
    ['#name', 'title'],
    ['#deck', 'subtitle'],
    ['#body', 'body'],
    ['#cap', 'caption'],
  ])
    if ($(sel)) {
      $(sel).value = d[key] || ''
      $(sel).oninput = inputChange
    }
  $('#headlineChoice').value = d.headline || ''
  $('#headlineChoice').oninput = inputChange
  $('#direction').value = d.direction || 'auto'
  $('#direction').onchange = inputChange
  direction()
  window.scrollTo(0, 0)
  if (!d.title) $('#name').focus()
}
function direction() {
  $('#headlineChoice').placeholder = publicationTitle({ title: $('#name').value, translation: d.translation })
  let val = $('#direction').value
  d.lang = val === 'auto' ? (rtl($('#name').value + $('#body').value.slice(0, 160)) ? 'ug' : 'en') : val
  for (let a of $$('#writer input,#writer textarea'))
    a.dir = a.id === 'body' ? (d.lang === 'ug' ? 'rtl' : 'ltr') : dir(a.value)
  $('#wordcount').textContent = count($('#body').value).toLocaleString() + ' words'
}
function inputChange() {
  direction()
  dirty = true
  clearTimeout(changeTimer)
  $$('.sync').forEach((x) => (x.textContent = 'Saving…'))
  changeTimer = setTimeout(flush, 260)
}
function flush() {
  clearTimeout(changeTimer)
  if (!dirty || !$('#body')) return
  dirty = false
  if ($('#name').value !== d.title) {
    d.label = ''
    if (d.translation) delete d.translation.headline
    if ($('#headlineChoice').value === d.headline) $('#headlineChoice').value = ''
  }
  d.headline = $('#headlineChoice').value.trim()
  Object.assign(d, {
    title: $('#name').value.replace(/[\r\n]+/g, ' '),
    subtitle: $('#deck').value.replace(/[\r\n]+/g, ' '),
    body: $('#body').value,
    direction: $('#direction').value,
    ready: false,
  })
  if ($('#cap')) d.caption = $('#cap').value
  $('#project').innerHTML = docTitle(d) + icon('chevron-down')
  $('.writingbar .badge').outerHTML = tag(d)
  persist(d, false, true)
}
function nextReview() {
  flush()
  let other = queue().find((x) => x.pending && x.id !== d.id)
  if (other) launch(other, true)
  else home('queue')
}
function begin(input = {}, review = false) {
  let x = {
    ...blank(),
    ...input,
    pending: review,
    original: review ? input.body : '',
    lang: rtl((input.title || '') + (input.body || '').slice(0, 160)) ? 'ug' : 'en',
  }
  if (x.lang === 'ug') x.pos = 'right'
  persist(x)
  launch(x, true)
}
async function pump() {
  if (activeRead) return
  activeRead = true
  try {
    for (;;) {
      let x = docs.filter((x) => x.reading && !x.archived).at(-1)
      if (!x) break
      try {
        let url = new URL(x.source)
        if (url.protocol !== 'https:' || url.username || url.password) throw Error('Use a public HTTPS link.')
        let item = extract(await getPage(url), x.source)
        if (item.body.length > 150000) throw Error('Text exceeds 150,000 characters.')
        const sources = item.imageCandidates || []
        delete item.imageCandidates
        if (sources.length && defaults.photoPolicy) {
          try {
            x.photos = await sourcePhotos(item, sources, x.translateOnImport)
            if (x.translateOnImport && defaults.photoPolicy === 2 && x.photos.length) autoQueue.add(x.id)
          } catch {
            notice('Photo review unavailable. Text was kept.')
          }
        }
        Object.assign(x, item, {
          original: item.body,
          lang: rtl(item.title + item.body.slice(0, 150)) ? 'ug' : 'en',
          pending: true,
          reading: false,
          error: '',
        })
        if (x.lang === 'ug') x.pos = 'right'
        if (x.translateOnImport) {
          if (isUyghurText(item.body) && textLang(item.body) === 'ug') {
            Object.assign(x, {
              pending: false,
              lang: 'ug',
              direction: 'ug',
              pos: 'right',
              sourceTitle: x.title,
            })
            finishTranslation(x)
          } else queueTranslation(x)
          continue
        }
      } catch (e) {
        if (fastId === x.id) fastId = ''
        x.error = e.name === 'Error' ? e.message : 'Could not read this page. Try pasting text.'
        x.reading = false
      }
      persist(x)
      refresh()
    }
  } finally {
    activeRead = false
  }
}
function enqueue(fast = false) {
  let rows = $('#links').value.trim().split(/\s+/).filter(Boolean)
  if (!rows.length) {
    $('#links').focus()
    return notice('Paste one or more links.')
  }
  let duplicate = 0,
    match = null
  for (let raw of rows) {
    let source = raw.includes('://') ? raw : 'https://' + raw
    try {
      let u = new URL(source)
      if (u.username || u.password || !['http:', 'https:'].includes(u.protocol)) throw Error()
      u.hash = ''
      source = u.href
    } catch {
      notice('Use valid article links.')
      continue
    }
    let existing = docs.find((x) => canonical(x.source) === canonical(source))
    if (existing) {
      duplicate++
      match = existing
      continue
    }
    const x = {
      ...blank(),
      source,
      reading: true,
      translateOnImport: fast || defaults.autoTranslate,
      title: host({ source }),
    }
    if (fast) fastId = x.id
    openAfter = rows.length === 1 && x.translateOnImport ? x.id : ''
    persist(x, false, true)
  }
  $('#links').value = ''
  growLinks()
  home('queue')
  if (duplicate === 1 && rows.length === 1) {
    if (match.archived) return itemInfo(match)
    if (match.translating || match.reading) {
      openAfter = match.id
      return notice('This article is already in progress.')
    }
    if (!match.error && !match.translationError)
      return popup(
        'Already in your library',
        opt('load:' + match.id, 'book-open', pretty(match), 'Open the existing article'),
        btn('close', 'Close'),
      )
  }
  if (duplicate) notice(duplicate + ' duplicate link' + (duplicate > 1 ? 's' : '') + ' skipped.')
  pump()
}
function growLinks() {
  let e = $('#links')
  e.style.height = 'auto'
  e.style.height = Math.min(146, e.scrollHeight) + 'px'
}
$('#links').oninput = growLinks
$('#links').onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    enqueue()
  }
}
$('#query').oninput = () => showList(true)
$('#query').addEventListener('search', () => showList(true))
$('#desk').addEventListener('pointerdown', () => document.body.classList.remove('navopen'))
window.addEventListener('pagehide', flush)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flush()
})
import { zipSync, strToU8 } from 'fflate'
function bulk() {
  let before = d,
    bundle = {},
    i = 0
  try {
    for (let id of selected) {
      let x = get(id)
      if (!x || x.error || x.translating || !x.body.trim() || !x.title.trim() || x.pending)
        return notice('Finish reviewing selected articles before export.')
      d = x
      artURLs()
      flowPages()
      bundle[num(++i) + '-' + x.title.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 58) + '.html'] = strToU8(
        output(true),
      )
    }
    download('.zip', zipSync(bundle, { level: 1 }), 'application/zip', 'Maqale articles')
  } finally {
    d = before
    artURLs()
    refresh()
  }
}
function cleanDraft(o) {
  if (
    typeof o.body !== 'string' ||
    typeof o.title !== 'string' ||
    o.body.length > 150000 ||
    o.title.length > 600 ||
    String(o.subtitle || '').length > 240
  )
    throw Error('Invalid Maqale article.')
  const choice = (v, list, def) => (list.includes(v) ? v : def)
  let pic =
    typeof o.pic === 'string' && /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(o.pic)
      ? o.pic
      : null
  if (pic) atob(pic.split(',')[1])
  let x = {
    ...blank(),
    ...extras(o),
    ...translationData(o),
    sourceLanguage: String(o.sourceLanguage || '').slice(0, 3),
    title: o.title,
    headline: typeof o.headline === 'string' ? o.headline.slice(0, 120) : '',
    body: o.body,
    subtitle: String(o.subtitle || ''),
    source: String(o.source || ''),
    layout: choice(o.layout, [0, 1, 2], 0),
    lang: choice(o.lang, ['ug', 'en'], 'en'),
    pos: choice(o.pos, ['left', 'center', 'right'], 'left'),
    size: choice(o.size, [90, 100, 110, 120], 100),
    include: !!o.include,
    top: !!o.top,
    photo: !!o.photo,
    back: !!o.back,
    caption: String(o.caption || '').slice(0, 180),
    pic,
    art: choice(o.art, pic ? [...arts, 'custom'] : arts, 'none'),
    sampleArt: o.sampleArt === true || o.id === 'sample',
    direction: choice(o.direction, ['auto', 'ug', 'en'], 'auto'),
    original: String(o.original || ''),
    removed: Array.isArray(o.removed) ? o.removed.filter((v) => typeof v === 'string').slice(0, 50) : [],
  }
  if (o.versions) {
    x.versions = {}
    for (let k of ['ug', 'en'])
      if (o.versions[k]) {
        let v = o.versions[k]
        x.versions[k] = {
          title: String(v.title || ''),
          body: String(v.body || ''),
          subtitle: String(v.subtitle || ''),
          caption: String(v.caption || ''),
        }
      }
  }
  normalizeArticleLanguage(x)
  return x
}
function merge(items) {
  if (!Array.isArray(items)) throw Error('Invalid library file.')
  let newItems = []
  for (let o of items) {
    let x = cleanDraft(o)
    if (
      docs.some(
        (y) =>
          y.title === x.title &&
          (y.headline || '') === (x.headline || '') &&
          y.body === x.body &&
          y.source === x.source &&
          y.art === x.art &&
          y.layout === x.layout &&
          y.time === o.time,
      )
    )
      continue
    Object.assign(x, {
      fav: !!o.fav,
      archived: !!o.archived,
      ready: !!o.ready,
      pending: !!o.pending || !!o.translating,
      translationError: o.translating
        ? 'Translation interrupted. Retry from saved text.'
        : String(o.translationError || ''),
      label: String(o.label || ''),
      time: Number(o.time) || Date.now(),
      error: o.reading ? 'Import interrupted. Retry to continue.' : String(o.error || ''),
    })
    newItems.push(x)
  }
  newItems.forEach((x) => persist(x, true))
  return newItems.length
}
async function files(arr) {
  if (!arr.length) return
  close()
  let imported = 0,
    bad = 0
  for (let file of arr) {
    try {
      if (file.size > 180000000 && !/\.json$/i.test(file.name)) throw Error('File too large.')
      let text = await file.text(),
        x
      if (/\.json$/i.test(file.name)) {
        let o = JSON.parse(text)
        if (o.format === 'Maqale library 2') {
          imported += merge(o.items)
          continue
        }
        if (o.format !== 'Maqale 1') throw Error('Choose an editable Maqale file.')
        x = cleanDraft(o)
      } else {
        let content
        if (/\.html?$/i.test(file.name)) content = extract(text)
        else if (/\.(md|txt)$/i.test(file.name)) {
          let lines = text.trim().split(/\r?\n/),
            title =
              lines.length > 1 && (lines[0].startsWith('# ') || lines[0].length <= 600)
                ? lines.shift().replace(/^#\s*/, '')
                : file.name.replace(/\.[^.]+$/, '')
          if (title.length > 600) {
            lines.unshift(title)
            title = file.name.replace(/\.[^.]+$/, '')
          }
          content = { title, body: lines.join('\n') }
        } else throw Error('Open an HTML, TXT, MD or Maqale file.')
        if (content.body.length > 150000) throw Error('Article exceeds 150,000 characters.')
        x = {
          ...blank(),
          ...content,
          pending: true,
          original: content.body,
          lang: rtl(content.title + content.body.slice(0, 120)) ? 'ug' : 'en',
        }
      }
      persist(x)
      imported++
      if (arr.length === 1) return launch(x)
    } catch (e) {
      bad++
      if (arr.length === 1) return notice(e.message || 'Unable to open this file.')
    }
  }
  home()
  notice(imported + ' added' + (bad ? ' · ' + bad + ' failed' : ''))
}
$('#open').onchange = (e) => {
  files([...e.target.files])
  e.target.value = ''
}
let drop = $('#ingest')
drop.ondragover = (e) => {
  e.preventDefault()
  drop.classList.add('over')
}
drop.ondragleave = () => drop.classList.remove('over')
drop.ondrop = (e) => {
  e.preventDefault()
  drop.classList.remove('over')
  if (e.dataTransfer.files.length) files([...e.dataTransfer.files])
  else {
    $('#links').value = e.dataTransfer.getData('text')
    growLinks()
  }
}
function libraryAction(fn, val, button) {
  if (
    [
      'translateToggle',
      'translationPrefs',
      'translateDraft',
      'translateCopy',
      'retryTranslation',
      'stopTranslation',
      'sourceOnly',
    ].includes(fn)
  )
    return languageAction(fn, val)
  let x = val ? get(val) : d
  switch (fn) {
    case 'nav':
      document.body.classList.toggle('navopen')
      break
    case 'home':
      home(val)
      break
    case 'library':
      home()
      break
    case 'filter':
      filter = val
      showList()
      break
    case 'look':
      listStyle = !!+val
      prefs()
      showList()
      break
    case 'load':
      launch(x)
      break
    case 'example':
      launch(ex.find((a) => a.id === val))
      break
    case 'sample':
      launch(ex[0], true)
      break
    case 'new':
      popup(
        'New article',
        opt('links', 'link-2', 'Import links', 'Read one article or queue several links.') +
          opt('paste', 'pen-line', 'Write or paste text', 'Start with an empty draft.') +
          opt('file', 'file-up', 'Open files', 'HTML, Markdown, text and Maqale files.'),
      )
      break
    case 'links':
      home()
      $('#links').focus()
      break
    case 'paste':
      begin()
      break
    case 'preferences':
      preferencesView()
      break
    case 'storage':
      storage()
      break
    case 'backup':
      download(
        '.json',
        JSON.stringify({ format: 'Maqale library 2', items: docs }),
        'application/json',
        'Maqale library',
      )
      break
    case 'restoreFile':
      close()
      $('#open').click()
      break
    case 'resetsearch':
      filter = 'all'
      $('#query').value = ''
      showList()
      break
    case 'examples':
      close()
      examples = !examples
      prefs()
      showList()
      break
    case 'info':
      flush()
      itemInfo(x)
      break
    case 'fastCreate':
      quickView()
      break
    case 'createIssue':
      startQuick()
      break
    case 'import':
      enqueue()
      break
    case 'star':
      x.fav = !x.fav
      persist(x, true)
      close()
      refresh()
      break
    case 'archive':
      if (x.id === fastId) fastId = ''
      x.archived = !x.archived
      persist(x, true)
      home(x.archived ? 'archive' : x.error ? 'queue' : 'library')
      notice(x.archived ? 'Moved to archive' : 'Restored')
      break
    case 'ready':
      x.ready = !x.ready
      persist(x)
      close()
      if (document.body.classList.contains('writing')) writeView()
      refresh()
      notice(x.ready ? 'Marked ready' : 'Moved to drafts')
      break
    case 'copy': {
      let y = cloneDoc(x)
      y.headline = publicationTitle(y) + ' (copy)'
      persist(y)
      launch(y)
      break
    }
    case 'retry':
      x.reading = true
      x.error = ''
      persist(x)
      refresh()
      pump()
      break
    case 'manual':
      x.error = ''
      x.pending = true
      x.title = ''
      persist(x)
      launch(x, true)
      break
    case 'writeDoc':
      launch(x, true)
      break
    case 'write':
    case 'edit':
    case 'review':
      if (!document.body.classList.contains('writing')) {
        flush()
        writeView()
      }
      break
    case 'design':
      designView()
      break
    case 'nextReview':
      nextReview()
      break
    case 'approve':
    case 'approveNext':
      flush()
      if (valid()) {
        d.pending = false
        d.translationError = ''
        persist()
        if (fn === 'approveNext') nextReview()
        else designView()
      }
      break
    case 'edition': {
      flush()
      if (!valid()) return
      d.versions ??= {}
      d.versions[d.lang] = { title: d.title, body: d.body, caption: d.caption, subtitle: d.subtitle }
      Object.assign(d, d.versions[val] || sample[val], { lang: val, direction: 'auto', ready: false })
      persist()
      writeView()
      break
    }
    case 'restore': {
      const a = $('#body')
      a.setRangeText('\n\n' + d.removed[+val] + '\n\n', a.selectionStart, a.selectionEnd, 'end')
      a.focus()
      inputChange()
      button.textContent = 'Inserted'
      break
    }
    case 'select':
      selecting = !selecting
      selected.clear()
      showList()
      break
    case 'toggle':
      selected.has(val) ? selected.delete(val) : selected.add(val)
      showList()
      break
    case 'bundle':
      bulk()
      break

    default:
      designAction(fn, val)
      break
    case 'export':
      flush()
      if (!valid()) return
      if (d.pending)
        return popup(
          'Review before export',
          '<p>Confirm the extracted text before exporting this article.</p>',
          btn('close', 'Cancel') + btn('writeDoc:' + d.id, 'Review text', 'white'),
        )
      if (document.body.classList.contains('writing')) designView()
      exportMenu()
      break
  }
}
/*DESIGN*/
init()
