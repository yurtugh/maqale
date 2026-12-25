import strings from './ug.json'
let ugUI = localStorage.getItem('maqaleLanguage') === 'ug'
const originals = new WeakMap()
const skipLocale =
  '.paper,.frame,.cardtitle,#print,#measure,#spread,#thumbs,.bookface,script,style,svg,pre,#brief,.rec span,#project b,[data-no-translate],#sourcepane [dir],#sourcepane a'
function localText(value) {
  const key = value.trim()
  if (!key || !/[a-z]/i.test(key)) return value
  let label = Object.hasOwn(strings, key) ? strings[key] : ''
  if (!label) {
    if (/^\d+ /.test(key)) {
      label = key.replace(
        /shared terms|personal choices|saved articles|archived|pages|words|options?|in progress|ready to design|to review|failed|Stored on this Mac/g,
        (w) => strings[w] || w,
      )
      if (label === key) label = ''
      else return value.replace(key, label)
    }

    const parts = key.match(/^(.+?) (\d+)(.*)$/)
    if (parts && Object.hasOwn(strings, parts[1]))
      label = strings[parts[1]] + ' ' + parts[2] + (strings[parts[3].trim()] || parts[3])
    else if (key.includes(' · '))
      label = key
        .split(' · ')
        .map((v) => localText(v))
        .join(' · ')
  }
  return label ? value.replace(key, () => label) : value
}
function translateNode(node) {
  const el = node.nodeType === 3 ? node.parentElement : node
  if (!el?.closest || el.closest(skipLocale) || (node.nodeType === 3 && el.matches('textarea'))) return
  const fields = node.nodeType === 3 ? ['text'] : ['title', 'placeholder', 'aria-label']
  const record = originals.get(node) || {}
  for (const field of fields) {
    const value = field === 'text' ? node.data : el.getAttribute(field)
    if (!value) continue
    const prior = record[field]
    const raw = prior?.translated === value ? prior.raw : value
    const translated = ugUI ? localText(raw) : raw
    if (translated === value) continue
    if (field === 'text') node.data = translated
    else el.setAttribute(field, translated)
    record[field] = { raw, translated }
    originals.set(node, record)
  }
}
function localizeTree(node) {
  if (node.nodeType === 3) return translateNode(node)
  if (node.nodeType !== 1 || node.closest(skipLocale)) return
  translateNode(node)
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.nodeType === 1 && n.matches(skipLocale) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  })
  while (walker.nextNode()) translateNode(walker.currentNode)
}
const localeObserver = new MutationObserver((records) => {
  for (const r of records) {
    if (r.type === 'childList') {
      for (const node of r.addedNodes) if (node.isConnected) localizeTree(node)
    } else translateNode(r.target)
  }
})
function applyLocale() {
  localeObserver.disconnect()
  document.documentElement.lang = ugUI ? 'ug' : 'en'
  document.documentElement.classList.toggle('uyghurUI', ugUI)
  $('#language').textContent = ugUI ? 'English' : 'ئۇيغۇرچە'
  $('#language').dataset.noTranslate = ''
  localizeTree(document.body)
  if (ugUI)
    localeObserver.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['title', 'placeholder', 'aria-label'],
    })
  window.maqale?.language?.(ugUI ? 'ug' : 'en')
}
function switchLanguage() {
  ugUI = !ugUI
  localStorage.setItem('maqaleLanguage', ugUI ? 'ug' : 'en')
  applyLocale()
  if (dialog.open) preferencesView('appearance')
  if (document.body.classList.contains('home')) showList()
  else if (!document.body.classList.contains('writing')) {
    sidebar()
    draw(true)
  }
}
applyLocale()
