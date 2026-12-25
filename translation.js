// One desktop translation at a time. Extraction and editing stay independent.
let translatingId = '',
  openAfter = ''
function showTranslationMode() {
  const on = defaults.autoTranslate
  $('[data-act=import]').innerHTML = (on ? 'Import & translate' : 'Import') + icon('arrow-right')
  const help = $('#imageBudget')
  if (help) help.hidden = !(on && defaults.photoPolicy && defaults.fillImages)
  $('#modeNote').innerHTML =
    btn(
      'translateToggle',
      icon('languages') + (on ? 'Uyghur · Codex' : 'Original only') + '<i class="autoSwitch"></i>',
      '',
      pressed(on) + ' title="Translate imported links into Uyghur with Codex"',
    ) + ib('translationPrefs', 'settings-2', 'Translation settings')
}
function translationSettings() {
  return (
    '<h3>Translation</h3><p>Paste a link to extract the article, translate it into Uyghur and open the result in Design.</p>' +
    prefToggle('autoTranslate', 'Translate imported links with Codex', defaults.autoTranslate) +
    '<div id="terjimanStatus">' +
    icon('book-open') +
    'Checking Terjiman…</div>' +
    '<p>Maqale reads the shared glossary again for every article. Your chosen terms take priority. It never changes Terjiman.</p><p>Codex receives the cleaned text and matching terms for translation and proofreading. Already-Uyghur articles skip translation. The original stays in Text.</p>'
  )
}
function updateLanguageStatus() {
  if (!$('#terjimanStatus')) return
  window.maqale.terjiman().then((info) => {
    const el = $('#terjimanStatus')
    if (el)
      el.innerHTML =
        '<b>' +
        icon('book-open') +
        'Terjiman</b><span>' +
        (info.bundled
          ? 'Bundled Terjiman rules'
          : info.hasRules
            ? 'Translation rules loaded'
            : 'Using built-in language rules') +
        '</span><span>' +
        (info.hasBank
          ? info.count + ' shared terms · ' + info.personal + ' personal choices'
          : 'Shared glossary unavailable') +
        '</span>'
  })
}
function translationData(x) {
  const result = {
    sourceTitle: String(x.sourceTitle || ''),
    sourceSubtitle: String(x.sourceSubtitle || ''),
  }
  const t = x.translation
  if (t && typeof t === 'object' && Array.isArray(t.matches)) {
    result.translation = {
      headline: typeof t.headline === 'string' ? t.headline.slice(0, 52) : '',
      at: Number(t.at) || 0,
      model: String(t.model || '').slice(0, 50),
      parts: Number(t.parts) || 1,
      hasRules: !!t.hasRules,
      hasBank: !!t.hasBank,
      matches: t.matches
        .slice(0, 2000)
        .filter((m) => m && typeof m.source === 'string' && typeof m.uyghur === 'string')
        .map((m) => ({
          source: m.source.slice(0, 200),
          uyghur: m.uyghur.slice(0, 240),
          binding: !!m.binding,
        })),
      warnings: Array.isArray(t.warnings)
        ? t.warnings.filter((m) => typeof m === 'string').slice(0, 100)
        : [],
    }
  }
  return result
}
function translationPanel(x) {
  const t = x.translation
  if (!t && x.body && isUyghurText(x.body) && !x.translationError)
    return '<div class="translatedNote">' + icon('languages') + 'Uyghur original</div>'
  if (!t)
    return (
      (x.translationError ? '<div class="error">' + esc(x.translationError) + '</div>' : '') +
      (!x.demoCopy
        ? btn('translateDraft', icon('languages') + 'Translate to Uyghur', 'ghost translateDraft')
        : '')
    )
  const list = t.matches
    .map(
      (m) =>
        '<div class="termPair"><span dir="auto">' +
        esc(m.source) +
        (m.binding ? ' ' + icon('circle-check') : '') +
        '</span><b dir="rtl">' +
        esc(m.uyghur) +
        '</b></div>',
    )
    .join('')
  return (
    '<div class="translatedNote">' +
    icon('languages') +
    'Uyghur · Codex</div>' +
    (!t.hasRules || !t.hasBank ? '<p>Terjiman was only partially available during translation.</p>' : '') +
    (t.warnings.length
      ? '<details open><summary>Check terminology</summary>' +
        t.warnings.map((s) => '<p>' + esc(s) + '</p>').join('') +
        '</details>'
      : '') +
    (list
      ? '<details><summary>Glossary matches · ' +
        t.matches.length +
        '</summary>' +
        list +
        '<small>Checked terms are personal choices.</small></details>'
      : '') +
    btn('translateCopy', 'Translate original again', 'textbtn translateDraft')
  )
}
function languageAction(fn, id) {
  const x = get(id)
  switch (fn) {
    case 'translateToggle':
      defaults.autoTranslate = !defaults.autoTranslate
      saveDefaults()
      showTranslationMode()
      break
    case 'translationPrefs':
      preferencesView('translation')
      break
    case 'translateDraft':
      flush()
      if (!valid()) break
      queueTranslation(d, true)
      break
    case 'translateCopy': {
      flush()
      const y = cloneDoc(d)
      Object.assign(y, {
        title: d.sourceTitle || d.title,
        body: d.original,
        subtitle: d.sourceSubtitle || '',
        translation: null,
        lang: rtl(d.original) ? 'ug' : 'en',
        direction: 'auto',
      })
      delete y.instructions
      queueTranslation(y, true)
      break
    }
    case 'retryTranslation':
      if (x) queueTranslation(x, true)
      break
    case 'stopTranslation':
      if (x && x.translating) {
        if (x.id === translatingId) {
          x.stopping = true
          window.maqale.stopTranslation(id)
        } else {
          translationFailure(x, 'Translation cancelled.')
          persist(x)
        }
        refresh()
      }
      break
    case 'sourceOnly':
      if (x) {
        x.translationError = ''
        x.pending = true
        persist(x)
        launch(x, true)
      }
      break
  }
}
function queueTranslation(x, show = false) {
  if (x.translating) return
  if (show) {
    openAfter = x.id
    home('queue')
  }
  Object.assign(x, {
    sourceTitle: x.title,
    sourceSubtitle: x.subtitle,
    original: x.body,
    translationError: '',
    translating: true,
    phase: 'Queued',
    pending: false,
    ready: false,
    reading: false,
    arrived: false,
  })
  persist(x, false, true)
  refresh()
  runTranslations()
}
function translationFailure(x, error) {
  autoQueue.delete(x.id)
  if (fastId === x.id) fastId = ''
  Object.assign(x, {
    translating: false,
    translationError: error,
    pending: true,
    stopping: false,
    phase: '',
    reading: false,
  })
  if (openAfter === x.id) openAfter = ''
}
function finishTranslation(x) {
  const quick = fastId === x.id
  if (quick) {
    fastId = ''
    prepareIssue(x)
  }
  if (!quick) {
    if (!x.art || x.art === 'none') x.protect = true
    trackCover(x, automaticCover(x))
  }
  x.arrived = true
  persist(x, false, true)
  refresh()
  const replace = autoQueue.delete(x.id)
  const fill = defaults.photoPolicy !== 0 && defaults.fillImages && Boolean(x.source || quick)
  if (quick)
    runBatch(x).then((completed) => {
      if (completed) illustrate(x, replace, fill)
    })
  else illustrate(x, replace, fill, true)
  if (openAfter === x.id) {
    openAfter = ''
    if (
      mode === 'queue' &&
      document.body.classList.contains('home') &&
      !dialog.open &&
      !$('#links').value.trim() &&
      !$('#query').value.trim()
    ) {
      launch(x)
      return
    }
  }
  notice('Ready to design · ' + x.title)
}
function isUyghurText(text) {
  const letters = text.match(/\p{L}/gu) || []
  const count = (text.match(/[ەېۇۆۈۋڭھ]/gu) || []).length
  return count >= 3 && count / letters.length > 0.05 && /[ەېۇۆۈۋڭ]/u.test(text)
}
window.maqale?.onTranslationProgress(({ id, stage, part, total, matched }) => {
  const x = get(id)
  if (!x?.translating || id !== translatingId) return
  x.phase =
    stage +
    (total > 1 ? ' · ' + part + ' of ' + total : '') +
    (matched ? ' · ' + matched + (matched === 1 ? ' glossary match' : ' glossary matches') : '')
  refresh()
})
async function runTranslations() {
  if (translatingId) return
  for (;;) {
    const x = docs.filter((x) => x.translating && !x.archived).at(-1)
    if (!x) return
    translatingId = x.id
    x.phase = 'Preparing glossary'
    refresh()
    try {
      const response = await window.maqale.translate({
        id: x.id,
        title: x.title,
        subtitle: x.subtitle || '',
        caption: x.caption || '',
        body: x.body,
        lang: x.sourceLanguage || '',
      })
      if (x.stopping || response.cancelled) throw Error('Translation cancelled.')
      if (response.error) throw Error(response.error)
      if (!response.title || !response.body || !response.translation)
        throw Error('Translation incomplete. Your source was kept.')
      if (!isUyghurText(response.body) && textLang(response.body) === 'en')
        throw Error('Translation did not return Uyghur. Original kept.')
      Object.assign(x, response, {
        headline: '',
        translating: false,
        translationError: '',
        stopping: false,
        phase: '',
        label: '',
        pending: false,
        ready: false,
        lang: 'ug',
        direction: 'ug',
        pos: 'right',
      })
      finishTranslation(x)
    } catch (e) {
      translationFailure(x, e.message || 'Translation interrupted.')
      persist(x, false, true)
      refresh()
    } finally {
      translatingId = ''
    }
  }
}
