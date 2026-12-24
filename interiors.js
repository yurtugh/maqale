// Page-level typography is set before pagination and is carried into the static print/export nodes.
function decorateStory(c, doc, n, key) {
  c.classList.toggle('verso', n % 2 === 0)
  c.classList.toggle('heading-first', ['classic', 'dawn', 'dossier', 'essay', 'report'].includes(key))
  const mast = c.querySelector('.running'),
    folio = c.querySelector('.folio')
  const brand = mast.querySelector('.logo')
  const issueName = 'يۇرتۇغ ژۇرنىلى'
  if (n === 1) {
    // Prefer a smaller opening photograph to splitting a long title across pages.
    const length = Array.from(doc.title || '').length
    const budget =
      length +
      Math.max(0, ((doc.subtitle || '').length - 38) * 0.35) +
      Math.max(0, ((doc.caption || '').length - 50) * 0.45)
    c.classList.add(budget > 108 ? 'extended' : budget > 56 ? 'compact' : budget > 28 ? 'medium' : 'short')
    if (doc.subtitle?.trim()) {
      const value = doc.subtitle.trim().replace(/[\x00-\x1F]/g, ' ')
      c.style.setProperty('--deck', JSON.stringify(value))
      c.classList.add(/[\u0600-\u06ff]/.test(value) ? 'rtl-deck' : 'latin-deck')
    }
    if (brand) {
      mast.firstElementChild.textContent = issueName
      mast.firstElementChild.lang = 'ug'
      mast.firstElementChild.dir = 'rtl'
    } else {
      mast.firstElementChild.remove()
    }
  }
  if (['photo', 'essay', 'report'].includes(key)) {
    if (n > 1 && brand) mast.firstElementChild.textContent = issueName
    if (key === 'report' && n === 1) {
      const rail = document.createElement('div')
      rail.className = 'reportNotes'
      const parts = doc.body
        .split(/\n/)
        .filter((v) => /^#{1,4} /.test(v))
        .slice(0, 5)
      for (const [idx, line] of parts.entries()) {
        const item = document.createElement('div')
        item.textContent = num(idx + 1) + '   ' + line.replace(/^#+ /, '')
        rail.append(item)
      }
      if (parts.length > 1) {
        c.classList.add('withNotes')
        c.append(rail)
      }
    }
  }
  if (brand && key === 'classic') {
    folio.querySelector('.folio-title').textContent = doc.title
    if (n === 1) {
      const imprint = document.createElement('div')
      imprint.className = 'imprint'
      const mark = document.createElement('img'),
        name = document.createElement('img')
      mark.src = assets.mk
      mark.alt = ''
      name.src = assets.wm
      name.alt = 'YURTUGH'
      const year = document.createElement('span')
      year.dir = 'rtl'
      year.textContent = 'ھەربىي ژۇرنال · ' + new Date().getFullYear()
      imprint.append(mark, name, year)
      brand.replaceWith(imprint)
    }
  }
  if (key === 'dossier') {
    const number = document.createElement('span')
    number.className = 'edge-folio'
    number.textContent = c.dataset.page
    mast.prepend(number)
  }
  if (brand && key === 'panorama' && n === 1) brand.src = assets.onDark
}
