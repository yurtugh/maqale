// Keep one publication identity across all nine editions. The variant only changes the story grid.
function category(doc) {
  if (doc.sampleArt || doc.id === 'sample') return doc.lang === 'ug' ? 'سۈرەتلىك ماقالە' : 'Photo essay'
  const text = [doc.title, doc.subtitle, doc.body.slice(0, 900)].join(' ')
  const pair = /training|lesson|education|مەشىق|تەلىم|ئوقۇتۇش|دەرس/i.test(text)
    ? ['Training', 'تەلىم ۋە مەشىق']
    : /technolog|artificial intelligence|تېخنىكا|سۈنئىي ئىدراك/i.test(text)
      ? ['Technology', 'تېخنىكا']
      : /history|تارىخ/i.test(text)
        ? ['History', 'تارىخ']
        : military(doc)
          ? ['Military studies', 'ھەربىي تەتقىقات']
          : ['Article', 'ماقالە']
  return pair[doc.lang === 'ug' ? 1 : 0]
}
function decorateStory(c, doc, n, key) {
  const brand = branded(doc),
    mast = c.querySelector('.running')
  const name = 'يۇرتۇغ ژۇرنىلى'
  c.classList.toggle('unbranded', !brand)
  if (n === 1) {
    const length = Array.from(doc.title || '').length + Math.max(0, (doc.subtitle || '').length - 44) * 0.35
    c.classList.add(length > 108 ? 'extended' : length > 56 ? 'compact' : length > 28 ? 'medium' : 'short')
    if (doc.subtitle?.trim()) {
      const raw = doc.subtitle.trim().replace(/[\x00-\x1f]/g, ' ')
      c.style.setProperty('--deck', JSON.stringify(rtl(raw) || /^\(.+\)$/.test(raw) ? raw : '(' + raw + ')'))
      c.classList.add(rtl(raw) ? 'rtl-deck' : 'latin-deck')
    }
    if (brand)
      mast.innerHTML =
        '<span lang="ug" dir="rtl">' +
        name +
        '</span><div class="imprint"><img src="' +
        assets.mk +
        '" alt=""><img src="' +
        assets.wm +
        '" alt="YURTUGH"><span dir="rtl">ھەربىي ژۇرنال · ' +
        new Date().getFullYear() +
        '</span></div>'
    const tag = el('sectionTag')
    tag.textContent = category(doc)
    if (key === 'report') {
      const strip = el('reportStrip')
      const meta = el('reportMeta')
      const words = count(doc.body)
      const sections = doc.body.split(/\n/).filter((v) => /^#{1,4}\s/.test(v.trim())).length
      meta.textContent =
        doc.lang === 'ug'
          ? words + ' سۆز' + (sections ? '   ·   ' + sections + ' بۆلەك' : '')
          : words + ' words' + (sections ? '   ·   ' + sections + ' sections' : '')
      strip.append(tag, meta)
      strip.classList.add('reportAside')
      for (const h of doc.body
        .split(/\n/)
        .filter((t) => /^#{1,4}\s/.test(t.trim()))
        .slice(0, 6)) {
        const title = el('railTitle')
        title.textContent = h.trim().replace(/^#+\s+/, '')
        strip.append(title)
      }
      c.append(strip)
    } else c.querySelector('.flow').append(tag)
  } else {
    mast.innerHTML =
      (brand
        ? '<div class="runningName" dir="rtl"><img src="' + assets.mk + '" alt="YURTUGH">' + name + '</div>'
        : '') +
      '<span dir="auto">' +
      esc(doc.title) +
      '</span>'
  }
  if (brand) c.querySelector('.folio-title').textContent = name + '  ·  ' + doc.title
}
// Measure Uyghur syllable boundaries only in composed paragraphs. Keep discretionary
// breaks out of the editable article, exported text and glossary.
function composeUyghur(flow) {
  if (!flow?.closest('.ug') || flow.closest('.in-dawn')) return
  const range = document.createRange()
  const batch = []
  for (const p of flow.querySelectorAll('p')) {
    const original = p.textContent
    if (original.length < 48 || original.includes('\u00ad')) continue
    const measured = original.replace(/[ئ-ۿ]{6,}/gu, (word) => {
      const vowels = Array.from(word.matchAll(/[اەېىوۇۆۈ]/gu), (m) => m.index)
      let last = 0,
        parts = []
      for (let k = 1; k < vowels.length; k++) {
        const i = vowels[k] - (vowels[k] - vowels[k - 1] > 1 ? 1 : 0)
        if (i < 3 || word.length - i < 3) continue
        parts.push(word.slice(last, i))
        last = i
      }
      return [...parts, word.slice(last)].join('\u00ad')
    })
    if (measured === original) continue
    batch.push({ p, original, measured, previous: p.offsetHeight })
  }
  for (const { p, measured } of batch) p.textContent = measured
  for (const row of batch) {
    const { p, measured } = row
    const node = p.firstChild
    const top = (i) => {
      range.setStart(node, i)
      range.setEnd(node, i + 1)
      return range.getBoundingClientRect().top
    }
    const lines = []
    let start = 0
    // Only inspect possible breaks, never divide an Arabic-script grapheme arbitrarily.
    for (const match of measured.matchAll(/\s+|\u00ad/g)) {
      const i = match.index,
        end = i + match[0].length
      if (!i || end >= measured.length || Math.abs(top(i - 1) - top(end)) < 4) continue
      const span = el('printLine', 'span')
      span.textContent = measured.slice(start, end).replaceAll('\u00ad', '')
      if (match[0] === '\u00ad') span.classList.add('divided')
      lines.push(span)
      start = end
    }
    row.lines = lines
    lines.push(document.createTextNode(measured.slice(start).replaceAll('\u00ad', '')))
  }
  for (const { p, lines } of batch) p.replaceChildren(...lines)
  const failed = batch.filter(
    ({ p, previous }) => p.offsetHeight > previous + 1 || p.scrollWidth > p.clientWidth + 1,
  )
  for (const { p, original } of failed) p.textContent = original
}
