// Composition choices are made against the article's real text and loaded fonts.
function automaticCover(x) {
  const count = teaserText(x).length
  const teasers = count > 2 ? 'R3' : count > 1 ? '2C' : 'SB'
  const layouts = [
    ['R', 'BB', 'BT', 'DI', teasers, 'G'],
    ['C', 'BB', 'TB', 'BR', teasers, 'G'],
    ['R', 'BL', 'DG', 'BR', 'SB', 'G'],
    ['B', 'BB', 'BT', 'DI', teasers, 'G'],
    ['R', 'NR', 'SD', 'DI', teasers, 'G'],
  ]
  const scores = []
  for (const spec of layouts) {
    const len = issue.length
    const c = coverPage({ ...x, spec, tease: count > 0 })
    const box = c.querySelector('.titlebox'),
      head = c.querySelector('h1')
    const lines = head.offsetHeight / parseFloat(getComputedStyle(head).lineHeight)
    const size = parseFloat(getComputedStyle(head).fontSize)
    const penalty =
      (issue.length - len) * 250 + Math.max(0, lines - 3) * 9 + Math.max(0, box.offsetHeight - 350) * 0.14
    scores.push({
      spec,
      score:
        Math.min(80, size) -
        penalty -
        (spec[0] === 'B' ? 3 : 0) -
        (previous.at(-1)?.join() === spec.join() ? 4 : 0),
    })
    issue.length = len
    c.remove()
  }
  return scores.sort((a, b) => b.score - a.score)[0].spec
}
function magazineLines(body) {
  return body
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .flatMap((line) => {
      if (line.length < 2900 || /^(?:#|>|•)/.test(line)) return [line]
      const blocks = []
      while (line.length > 2250) {
        const next = line.slice(1400, 2250)
        let cut = next.search(/[.!?؟]\s/u)
        if (cut < 0) cut = next.search(/\s/u)
        if (cut < 0) break
        const end = 1401 + cut
        blocks.push(line.slice(0, end).trimEnd())
        line = line.slice(end).trimStart()
      }
      return [...blocks, line]
    })
}
function pictureAnchors(doc, lines = magazineLines(doc.body)) {
  const points = [{ section: 0, pos: 0, name: doc.title, context: lines.slice(0, 3).join(' ') }]
  const paras = []
  let offset = 0
  for (const [i, line] of lines.entries()) {
    if (/^#{1,4}\s/.test(line))
      points.push({
        section: points.length,
        pos: offset,
        name: line.replace(/^#+\s+/, ''),
        context: lines.slice(i, i + 3).join(' '),
      })
    else if (offset > 1200 && line.length >= 45)
      paras.push({ line: i, pos: offset, name: line.slice(0, 65), context: line })
    offset += line.length + 2
  }
  // Both lists are ordered. Keep heading IDs stable by appending extra anchors after them.
  const headingCount = points.length
  let heading = 0
  let lastExtra = -Infinity
  for (const para of paras) {
    while (heading < headingCount && points[heading].pos <= para.pos - 2400) heading++
    if (heading < headingCount && points[heading].pos < para.pos + 2400) continue
    if (para.pos - lastExtra < 2400) continue
    points.push({ ...para, section: points.length })
    lastExtra = para.pos
  }
  return points
}
function pictureGoal(doc) {
  return Math.min(6, Math.max(1, Math.ceil(doc.body.length / 4200)))
}
function picturePlan(doc) {
  const anchors = pictureAnchors(doc)
  const goal = pictureGoal(doc)
  const used = new Set(
    (doc.photos || [])
      .filter((a) => a.mode !== 'off' && a[a.mode] && a.section < anchors.length)
      .map((a) => a.section),
  )
  if ((doc.usePhoto && doc.art !== 'none') || doc.artOptions?.[doc.innerArt] || (doc.sampleArt && doc.photo))
    used.add(0)
  const free = anchors.filter(
    (p) =>
      !used.has(p.section) &&
      !(doc.photos || []).some(
        (a) => a.section === p.section && a.mode === 'off' && (a.original || a.generated),
      ),
  )
  const slots = []
  while (used.size < goal && free.length) {
    const positions = anchors.filter((p) => used.has(p.section)).map((p) => p.pos)
    const merit = (p) =>
      positions.length
        ? Math.min(...positions.map((n) => Math.abs(n - p.pos)), Math.max(0, doc.body.length - p.pos) * 1.8) *
          (p.line == null ? 1 : 0.75)
        : -p.pos
    free.sort((a, b) => merit(b) - merit(a))
    const next = free.shift()
    if (positions.length && merit(next) < 950) break
    used.add(next.section)
    slots.push(next)
  }
  return slots
    .sort((a, b) => a.pos - b.pos)
    .slice(
      0,
      Math.max(0, 10 - (doc.photos?.filter((a) => a.original || a.generated || a.prompt).length || 0)),
    )
}
const illustrations = new Map()
function updateIllustrations(x) {
  if (d.id !== x.id || document.body.matches('.home,.writing')) return
  const button = $('#illustrate')
  if (!button) return
  const job = illustrations.get(x.id)
  const n = picturePlan(x).length
  button.textContent = job
    ? 'Stop images · ' + job.done + '/' + job.total
    : n
      ? 'Fill missing images · ' + n
      : 'Images placed'
  button.disabled = !job && !n
  button.hidden = !job && (!n || designTab !== 'inside')
}
function illustrate(doc, replace = false, fill = true, autoCover = false, scan = false) {
  if (illustrations.has(doc.id)) return
  doc.photos = (doc.photos || []).filter((a) => a.original || a.generated || a.prompt)
  let slots = fill ? picturePlan(doc) : []
  const renew = replace
    ? (doc.photos || []).filter((a) => a.reviewed && a.mode === 'original').slice(0, 6)
    : []
  const coverNeeded =
    autoCover && fill && doc.include && doc.art === 'none' && !doc.pic && !doc.artOptions?.length
  if (!slots.length && !renew.length && !coverNeeded) return
  const job = { done: 0, total: Math.min(6, slots.length + renew.length) + Number(coverNeeded) }
  illustrations.set(doc.id, job)
  updateIllustrations(doc)
  automaticJobs = automaticJobs
    .then(async () => {
      if (scan && doc.source && defaults.photoPolicy !== 0) {
        try {
          const item = extract(await getPage(new URL(doc.source)), doc.source)
          const found = await sourcePhotos(item, item.imageCandidates, true)
          if (job.stop || doc.archived) return
          for (const a of found) {
            if (doc.photos.length < 10 && !doc.photos.some((p) => p.section === a.section || p.url === a.url))
              doc.photos.push(a)
          }
          slots = picturePlan(doc)
          job.total = slots.length + renew.length + Number(coverNeeded)
          persist(doc)
          if (d === doc && !document.body.matches('.home,.writing')) render()
        } catch {
          notice('No usable source images. Creating illustrations.')
        }
      }
      if (coverNeeded) {
        while (!job.stop && (photoTask || task)) await new Promise((ok) => setTimeout(ok, 350))
        if (job.stop || doc.archived || !get(doc.id)) return
        if (doc.art === 'none' && !doc.pic) {
          const prompt = prompts(articlePrompt(doc))[0]
          job.active = { cover: true }
          photoTask = { id: doc.id, a: job.active }
          try {
            const result = await window.maqale.generate(prompt)
            if (job.stop) return
            if (result.error || !jpeg(result.pic)) throw Error(result.error || 'ImageGen failed.')
            doc.artOptions = [{ ...result, prompt, index: 0, zone: 'right' }]
            if (doc.art === 'none' && !doc.pic) {
              doc.pic = result.pic
              doc.art = 'custom'
              doc.protect = true
            }
            job.done++
            persist(doc)
            if (d.id === doc.id) {
              artURLs()
              if (!document.body.matches('.home,.writing')) render()
            }
            if (document.body.matches('.home')) refresh()
          } catch (error) {
            if (!job.stop) notice(error.message)
            if (/sign in|install|limit|quota/i.test(error.message)) return
          } finally {
            photoTask = null
            job.active = null
          }
        }
      }
      const entries = [
        ...renew,
        ...slots.map(
          (p) =>
            doc.photos.find((a) => a.section === p.section && !a.original && !a.generated) || {
              section: p.section,
              mode: 'off',
              style: defaults.sectionStyle,
              scene: p.name,
            },
        ),
      ].slice(0, 6)
      for (const a of entries) {
        while (!job.stop && (photoTask || task)) await new Promise((ok) => setTimeout(ok, 350))
        if (job.stop || doc.archived || !get(doc.id)) break
        const fresh = !renew.includes(a)
        doc.photos ||= []
        if (fresh) {
          if (currentPhoto(doc, a.section) || doc.photos.length >= 10) continue
          if (!doc.photos.includes(a)) doc.photos.push(a)
        } else if (a.mode !== 'original') continue
        job.active = a
        try {
          await recreate(doc, a)
          job.done++
        } catch (error) {
          if (!job.stop) notice(error.message)
          if (/sign in|install|limit|quota/i.test(error.message)) break
        } finally {
          if (fresh && !a.generated && !a.prompt) doc.photos = doc.photos.filter((v) => v !== a)
          job.active = null
          updateIllustrations(doc)
        }
      }
    })
    .catch((e) => notice(e.message))
    .finally(() => {
      illustrations.delete(doc.id)
      updateIllustrations(doc)
      if (job.done === job.total && !job.stop) notice(job.done + ' illustrations added')
    })
}
function illustrationAction() {
  const job = illustrations.get(d.id)
  if (job) {
    job.stop = true
    if (job.active && photoTask?.a === job.active) {
      photoTask.cancel = true
      window.maqale.cancel()
    }
    return
  }
  illustrate(d, false, true, false, true)
}

// Compare the laid-out reading order to the editable source. Ignore formatting markers,
// discretionary breaks and whitespace introduced at page boundaries.
function verifyComposition(doc, pages, warnings) {
  const normalized = (value) => value.normalize('NFC').replace(/[\s\u00ad]+/gu, '')
  const story = pages.filter((page) => page.classList.contains('story'))
  const printed = story
    .flatMap((page) => [...page.querySelectorAll('.flow > :is(h3,p,blockquote)')].map((n) => n.textContent))
    .join('')
  const expected =
    doc.title +
    magazineLines(doc.body)
      .map((s) => s.replace(/^(?:#{1,4}|>)\s+/, ''))
      .join('')
  if (normalized(printed) !== normalized(expected))
    warnings.push('The laid-out article differs from the source. Check the text before export.')
  const front = pages.find((page) => page.classList.contains('edition'))
  if (front) {
    const name = [...front.querySelectorAll('.splitname,.headline')].map((n) => n.textContent).join(' ')
    if (normalized(name) !== normalized(doc.title))
      warnings.push('The cover title differs from the article title.')
  }
}

// A publication headline is a presentation choice. Keep the source title and all
// translation rows intact for editing, retranslation, backups, and plain text.
function publicationTitle(doc) {
  const title = (doc.title || '').trim()
  if (doc.headline?.trim()) return doc.headline.trim()
  if (title.length <= 52) return title
  const core = title.split(/[:：](?=\s|[ء-ۿ])|\s+[|—–-]\s+/u)[0].trim()
  if (
    core.length >= 6 &&
    core.length <= 52 &&
    core !== title &&
    !/^(?:analysis|report|opinion|exclusive|breaking news|explained|update|ئانالىز|تەھلىل)$/iu.test(core)
  )
    return core
  const suggested = doc.translation?.headline?.trim()
  if (suggested && suggested.length <= 52 && textLang(suggested) === textLang(title)) return suggested
  // Only cut at a phrase boundary. Never clip a word or invent a missing qualifier.
  const phrase = title.split(/[,،;؛]|\s+(?:and how|and why|a guide to|an introduction to)\s+/iu)[0].trim()
  return phrase.length >= 12 && phrase.length <= 52 ? phrase : title
}
function publicationCopy(doc) {
  const title = publicationTitle(doc)
  return title === doc.title ? doc : { ...doc, title, headline: title }
}
