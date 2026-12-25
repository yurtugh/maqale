// Scheme order is stored in backups. Keep the original eight IDs intact.
const schemes = [
  ['Olive', '#faf8f2', '#1e2318', '#3e4a2c', '#b8925a', '#e6cfa3'],
  ['Dawn', '#fffbf2', '#0d2929', '#125e61', '#c58624', '#ffcf78'],
  ['Graphite', '#fbfbfb', '#161618', '#343438', '#707074', '#e1e1e1'],
  ['Atlantic', '#f4f7fa', '#0b1e30', '#1a4569', '#5e95a7', '#a9e0eb'],
  ['Oxide', '#fcf7ec', '#291a16', '#823c27', '#b98049', '#f0c493'],
  ['Pine', '#f3f6ef', '#11211d', '#174938', '#839957', '#daedac'],
  ['Damascus rose', '#fbf4f1', '#2c131c', '#712e44', '#bb7a80', '#f1c2b5'],
  ['Obsidian', '#f6f2fc', '#1a1229', '#483367', '#8663ae', '#d9bdff'],
  ['Field olive', '#eeeada', '#14180f', '#343b20', '#9a7439', '#e1bd7f'],
  ['Ranger green', '#eceee3', '#101a16', '#303f33', '#948455', '#d8c791'],
  ['Desert patrol', '#f3e9d4', '#251b10', '#59422b', '#ab713a', '#f1ca8b'],
  ['Gunmetal', '#e7ebea', '#101518', '#2a363c', '#8b693e', '#ebbf7e'],
  ['Midnight navy', '#ebece6', '#09141d', '#192f40', '#97633c', '#deae74'],
  ['Fatigues', '#e9e7d9', '#171911', '#41432d', '#956033', '#e6ba79'],
  ['Alpine', '#e9efed', '#122022', '#30494b', '#637a75', '#b9d4c8'],
  ['Signal red', '#ede9df', '#191a16', '#413e33', '#a43a25', '#f3ac85'],
  ['Loess', '#f4e7cf', '#271d12', '#694328', '#ac632f', '#f0c478'],
  ['Clay', '#f8ecdc', '#261710', '#773c29', '#9f612e', '#f6c68e'],
  ['Basalt', '#eee9dd', '#1c1b19', '#3f3a36', '#986445', '#dfb892'],
  ['Steppe', '#f0ead6', '#201d0e', '#55502b', '#9b6c30', '#eaca86'],
  ['Juniper', '#e9eedf', '#101c17', '#284737', '#80622e', '#dfca8a'],
  ['Copper', '#f3e9db', '#281813', '#583328', '#a9542f', '#f0b888'],
  ['Canyon', '#f6e9d6', '#2b1913', '#6d3324', '#a86534', '#eebe89'],
  ['Moss', '#e6eadb', '#192013', '#344628', '#7a6c37', '#cbd695'],
  ['Chalkboard', '#f5f2e7', '#102822', '#154941', '#96712e', '#f5d491'],
  ['Atlas', '#faf6eb', '#102234', '#163f64', '#b45b2f', '#ffc980'],
  ['Oxford', '#f4f0e7', '#18182e', '#292f54', '#966b31', '#e4c18c'],
  ['Botany', '#f6f6e9', '#163025', '#255637', '#91722b', '#e0dc86'],
  ['Geometry', '#f3f6f9', '#112035', '#243c77', '#b4452c', '#ffa878'],
  ['Archive', '#f6efdf', '#301b1d', '#6a2831', '#936d32', '#e9c684'],
  ['Laboratory', '#f0f6f5', '#072930', '#0e4d59', '#137879', '#9be9df'],
  ['Literature', '#fbf6eb', '#2a1929', '#52314b', '#966633', '#f5c792'],
]
const collections = {
  Military: [8, 9, 10, 11, 12, 13, 14, 15],
  Earth: [16, 17, 18, 19, 20, 21, 22, 23],
  Education: [24, 25, 26, 27, 28, 29, 30, 31],
  Original: [0, 1, 2, 3, 4, 5, 6, 7],
}
const series = (id) => Object.keys(collections).find((n) => collections[n].includes(id)) || 'Military'
const defaults = {
  autoTranslate: true,
  autoUpdates: true,
  photoPolicy: 1,
  fillImages: true,
  sectionStyle: 0,
  sectionPrompt: 'Keep the visual specific to this section. Strong subject separation and quiet edges.',
  size: 100,
  interior: 0,
  palette: 0,
  brand: !!LOCAL_EXCERPTS,
  amount: 3,
  context: true,
  style: 'Muted olive and warm sand. Soft late afternoon light, analog grain.',
}
try {
  const old = JSON.parse(localStorage.getItem('maqaleDefaults') || '{}')
  for (const k of Object.keys(defaults)) if (typeof old[k] === typeof defaults[k]) defaults[k] = old[k]
} catch {}
function newArticleDefaults() {
  return {
    interior: defaults.interior,
    paperColor: defaults.palette,
    coverColor: defaults.palette,
    brand: defaults.brand,
  }
}
function saveDefaults() {
  localStorage.setItem('maqaleDefaults', JSON.stringify(defaults))
}
const strip = (i) =>
  '<span class="swatchbar">' +
  [2, 3, 4, 5, 1].map((n) => '<i style="background:' + schemes[i][n] + '"></i>').join('') +
  '</span>'
function palette(root) {
  const inside = designTab === 'inside',
    p = colorId(d, inside)
  root.innerHTML =
    '<h2>Print colors' +
    btn('palettes', 'All ' + schemes.length + icon('chevron-right'), 'textbtn') +
    '</h2>' +
    btn(
      'palettes',
      strip(p) + '<span>' + schemes[p][0] + '</span>' + icon('chevrons-up-down'),
      'paltrigger',
    ) +
    '<div class="pair">' +
    btn(
      'linkColor',
      icon(d.linked === false ? 'unlink-2' : 'link-2') +
        (d.linked === false ? 'Separate colors' : 'Match cover & inside'),
      'textbtn',
      pressed(d.linked !== false),
    ) +
    btn('brand', icon(branded(d) ? 'square-check' : 'square') + 'YURTUGH', 'textbtn', pressed(branded(d))) +
    '</div>'
}
let candidate = 8
function palettePicker(group) {
  const inside = designTab === 'inside'
  if (!group) {
    candidate = colorId(d, inside)
    group = series(candidate)
  }
  const tabs = Object.keys(collections)
    .map((n) => btn('series:' + n, n, '', pressed(n === group)))
    .join('')
  const choices = collections[group]
    .map((i) =>
      btn(
        'swatch:' + i,
        strip(i) + '<b>' + schemes[i][0] + '</b>' + icon('check'),
        'sampleSwatch',
        pressed(i === candidate),
      ),
    )
    .join('')
  popup(
    'Print colors',
    '<div id="printPicker"><div class="pairPreview"></div><div><div class="switch">' +
      tabs +
      '</div><div class="swatchlist">' +
      choices +
      '</div><div class="hint">' +
      (d.linked === false
        ? 'Changes only the ' + (inside ? 'interior pages.' : 'cover.')
        : 'Cover and inside pages share this palette.') +
      '</div></div></div>',
    btn('close', 'Cancel', 'ghost') + btn('applySwatch', 'Use ' + schemes[candidate][0], 'white'),
  )
  previewPalette()
}
function previewPalette() {
  const inside = designTab === 'inside',
    root = $('.pairPreview')
  const doc = {
    ...d,
    ...(d.linked !== false || !inside ? { coverColor: candidate } : {}),
    ...(d.linked !== false || inside ? { paperColor: candidate } : {}),
  }
  const len = issue.length
  root.replaceChildren()
  for (let part of [inside, !inside]) {
    const stage = el('swatchProof')
    root.append(stage)
    let p = part ? previewInterior(inner(doc), doc) : cover(doc)
    fitFrame(p, stage)
    p.remove()
  }
  issue.length = len
  $$('[data-act^="swatch:"]').forEach((b) =>
    b.setAttribute('aria-pressed', b.dataset.act === 'swatch:' + candidate),
  )
  $('[data-act=applySwatch]').textContent = 'Use ' + schemes[candidate][0]
}
const sections = {
  appearance: ['palette', 'Appearance'],
  magazine: ['book-open', 'New articles'],
  translation: ['languages', 'Translation'],
  generation: ['sparkles', 'ImageGen'],
  library: ['hard-drive', 'Library'],
}
const labelSelect = (key, title, values) =>
  '<label>' +
  title +
  '<select data-default="' +
  key +
  '">' +
  values
    .map(
      ([i, name]) =>
        '<option value="' +
        i +
        '" ' +
        (defaults[key] === i ? 'selected' : '') +
        '>' +
        esc(name) +
        '</option>',
    )
    .join('') +
  '</select></label>'
const prefToggle = (key, title, active) =>
  '<label class="switchSetting">' +
  title +
  '<input type="checkbox" data-default="' +
  key +
  '" ' +
  (active ? 'checked' : '') +
  '></label>'
function preferencesView(section = 'appearance') {
  const nav = Object.entries(sections)
    .map(([id, [img, title]]) => btn('pref:' + id, icon(img) + title, '', pressed(section === id)))
    .join('')
  let panel = ''
  if (section === 'appearance') {
    panel =
      btn('setup', icon('settings') + 'Setup', 'ghost') +
      btn('checkUpdates', 'Check for updates', 'ghost') +
      '<div class="langChoice"><b>Interface language</b>' +
      btn('language', ugUI ? 'English' : 'ئۇيغۇرچە', 'ghost', 'data-no-translate') +
      '</div><h3>Appearance</h3><p>Choose a theme for the workspace. Printed pages keep their own colors.</p><div class="themeOptions">' +
      Object.entries(themeList)
        .map(([k, [name, bg, surface, accent]]) =>
          btn(
            'theme:' + k,
            '<span style="--sim:' +
              bg +
              ';--layer:' +
              surface +
              ';--accent:' +
              accent +
              '"><i></i><i></i><i></i><em></em></span><b>' +
              name +
              icon('circle-check') +
              '</b>',
            'themeOption',
            pressed(k === document.documentElement.dataset.theme),
          ),
        )
        .join('') +
      '</div>'
  } else if (section === 'magazine') {
    panel =
      '<h3>New articles</h3><p>Start every draft with these settings. Existing articles stay as you left them.</p><div class="prefForm">' +
      labelSelect(
        'interior',
        'Interior layout',
        insideNames.map((n, i) => [i, n]),
      ) +
      labelSelect(
        'size',
        'Body size',
        [90, 100, 110, 120].map((n) => [n, n + '%']),
      ) +
      labelSelect(
        'palette',
        'Print colors',
        Object.entries(collections).flatMap(([group, list]) =>
          list.map((i) => [i, group + ' · ' + schemes[i][0]]),
        ),
      ) +
      '<div id="defaultstrip">' +
      strip(defaults.palette) +
      '</div></div>' +
      prefToggle('brand', 'Show YURTUGH branding', defaults.brand) +
      '<p>New covers vary automatically. Use Shuffle or Customize in Design to change one.</p>'
  } else if (section === 'translation') {
    panel = translationSettings()
  } else if (section === 'generation') {
    panel =
      '<h3>Section images</h3>' +
      prefToggle('fillImages', 'Fill missing images with Codex', defaults.fillImages) +
      '<p>Website images first. Codex can add one missing cover and up to six interior images per article.</p><div class="prefForm">' +
      labelSelect('photoPolicy', 'Images on imported links', [
        [0, 'Off'],
        [1, 'Review and place'],
        [2, 'Recreate automatically'],
      ]) +
      labelSelect(
        'sectionStyle',
        'Visual style',
        photoStyles.map((s, i) => [i, s]),
      ) +
      '</div><label>Image prompt<textarea data-default="sectionPrompt" maxlength="800">' +
      esc(defaults.sectionPrompt) +
      '</textarea></label><p>Only public images at least 1,500 px wide. Translated imports send up to six previews and captions to Codex for screening. Original only keeps candidates offline after download. Recreating existing images counts toward the six-image interior limit.</p>' +
      '<h3>ImageGen</h3><div id="accountLine">' +
      icon('square-terminal') +
      'Checking Codex…</div><div class="prefForm">' +
      labelSelect('amount', 'Images per article', [
        [3, '3 options'],
        [2, '2 options'],
        [1, '1 option'],
      ]) +
      '</div>' +
      prefToggle('context', 'Include article excerpts by default', defaults.context) +
      '<label>Default art direction<textarea data-default="style" maxlength="320">' +
      esc(defaults.style) +
      '</textarea></label><p>Review and edit every prompt before sending. Each image uses your signed-in Codex account.</p>' +
      btn('artFolder', icon('folder-open') + 'Open artwork folder', 'ghost')
  } else {
    panel =
      '<h3>Library</h3><p>' +
      docs.length +
      ' saved articles · ' +
      docs.filter((x) => x.archived).length +
      ' archived · Stored on this device</p>' +
      prefToggle('examples', 'Show examples in Library', examples) +
      opt(
        'backup',
        'folder-output',
        'Back up library',
        'Save articles, sources, artwork choices and archived drafts.',
      ) +
      opt(
        'restoreFile',
        'file-input',
        'Import a backup',
        'Merge a Maqale backup, including one from the HTML prototype.',
      ) +
      '<p>Backups can contain private text and artwork. Keep a copy somewhere safe.</p>'
  }
  popup(
    'Settings',
    '<div class="prefShell"><nav>' +
      nav +
      '<small>Maqale · ' +
      MAQALE_VERSION +
      '</small></nav><div class="prefPage">' +
      panel +
      '</div></div>',
    btn('close', 'Done', 'white'),
  )
  updateLanguageStatus()
  if ($('#accountLine'))
    window.maqale?.status().then((r) => {
      let line = $('#accountLine')
      if (line)
        line.innerHTML =
          icon(r.signedIn ? 'circle-check' : 'circle-alert') +
          (r.signedIn
            ? 'Codex connected · ' + r.account
            : r.missing
              ? 'Codex CLI unavailable'
              : 'Sign in to Codex to generate artwork')
    })
  $$('[data-default]').forEach(
    (control) =>
      (control.oninput = () => {
        const k = control.dataset.default
        if (k === 'examples') {
          examples = control.checked
          prefs()
          if (document.body.classList.contains('home')) showList()
          return
        }
        defaults[k] =
          control.type === 'checkbox'
            ? control.checked
            : control.tagName === 'SELECT'
              ? Number(control.value)
              : control.value
        if (k === 'palette') $('#defaultstrip').innerHTML = strip(defaults.palette)
        saveDefaults()
        if (['autoTranslate', 'photoPolicy', 'fillImages'].includes(k)) showTranslationMode()
      }),
  )
}
window.maqale?.onCommand((key) => {
  if (dialog.open) return
  if (['panel', 'navigator', 'fit', 'more', 'less'].includes(key) && document.body.matches('.home,.writing'))
    return
  if (key === 'pdf' || key === 'export') {
    if (document.body.classList.contains('home')) return notice('Open an article first.')
    if (key === 'pdf' && !d.pending) {
      flush()
      if (!valid()) return
      if (document.body.classList.contains('writing')) designView()
      print(true)
      return
    }
    key = 'export'
  }
  if (key === 'paste') flush()
  act(key)
})
