const fs = require('node:fs'),
  { buildSync } = require('esbuild')
const read = (f) => fs.readFileSync(f, 'utf8')
const pack = fs.existsSync('assets/master.json') && !process.env.MAQALE_PORTABLE
const { combinations, img, fonts, camo } = pack ? require('./assets/master.json') : require('./portable.cjs')
const excerpts = pack ? require('./assets/excerpts.json') : null
const logo = 'data:image/svg+xml;base64,' + fs.readFileSync('Maqale.svg').toString('base64')
const art = Array.from({ length: 3 }, (_, i) => 'assets/airborne-' + i + '.jpg')
const examples =
  pack && art.every((f) => fs.existsSync(f))
    ? art.map((f) => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64'))
    : []
let icons = {}
for (const n of 'link-2 clipboard arrow-right file-text book-open columns-2 stretch-horizontal maximize-2 minimize-2 chevron-down settings-2 images upload image-plus download file-code chevron-left chevron-right square-check check circle-check plus minus type rotate-ccw scan text-select history pencil circle-help refresh-cw circle-arrow-up file-up list-filter panels-top-left gallery-horizontal-end chevrons-up-down square-arrow-up-right x swatch-book align-left align-center align-right ellipsis file clock-3 trash-2 circle-alert archive languages layers eye panel-left panel-right arrow-up-right arrow-up-left hard-drive cloud-off box terminal square-terminal folder-open image file-plus-2 copy check-check mouse-pointer-2 wand-sparkles sparkles book-open-text external-link shield-check unplug unlink-2 zoom-in file-down layout-grid settings sl iders-horizontal cloud-check file-check folder library square split move-horizontal circle-plus pen-line arrows-up-from-line remove-format loader-circle folder-plus save focus expand file-image chevron-up monitor search star archive-restore list list-checks list-restart arrow-up-down rotate-cw hard-drive-download library-big inbox file-input file-output panel-left-close circle-pause play pause bookmark settings-2 files folder-heart circle-dashed undo-2 list-filter-plus corner-down-left folder-archive chevrons-right chevrons-left palette shuffle sun moon paintbrush sliders-horizontal book-check square-pen signature laptop refresh-cw folder-output type image-up layers-3 scan-eye focus files file-down chevron-down wand pencil-ruler droplet circle-check clapperboard circle-stop external-link book-marked book-text sparkles'
  .replace('sl iders', 'sliders')
  .split(' ')) {
  const path = 'node_modules/lucide-static/icons/' + n + '.svg'
  if (fs.existsSync(path)) icons[n] = read(path).split('>\n').slice(2).join('>\n').split('</svg>')[0]
}
let script = buildSync({
  stdin: {
    contents: read('main.js').replace('/*DESIGN*/', () =>
      [
        'design.js',
        'interiors.js',
        'preferences.js',
        'studio.js',
        'translation.js',
        'edition.js',
        'photos.js',
        'magazine.js',
        'setup.js',
        'locale.js',
      ]
        .map(read)
        .join('\n'),
    ),
    resolveDir: process.cwd(),
    loader: 'js',
  },
  define: { MAQALE_VERSION: JSON.stringify(require('./package.json').version) },
  bundle: true,
  write: false,
  minify: true,
  target: 'safari16',
}).outputFiles[0].text
let licenses = ['lucide-static/LICENSE', '@mozilla/readability/LICENSE.md']
  .map((p) => read('node_modules/' + p))
  .join('\n')
let doc = read('shell.html')
  .replace('</head>', '<link rel="icon" href="' + logo + '"></head>')
  .replace(
    '/*PAPER*/',
    () =>
      fonts +
      read('paper.css') +
      read('covers.css') +
      read('interiors.css') +
      read('edition-paper.css') +
      (pack && fs.existsSync('assets/master-type.css') ? read('assets/master-type.css') : '') +
      read('master.css') +
      '.paper.house{--camo:url(' +
      camo +
      ')} ',
  )
  .replace(
    '/*UI*/',
    () =>
      read('ui.css') +
      read('library.css') +
      read('themes.css') +
      read('studio.css') +
      read('mac.css') +
      read('edition.css'),
  )
  .replace(
    '/*DATA*/',
    () =>
      'const LOCAL_EXCERPTS=' +
      JSON.stringify(excerpts) +
      ',ART_EXAMPLES=' +
      JSON.stringify(examples) +
      ',MASTER=' +
      JSON.stringify(combinations) +
      ',APPLOGO=' +
      JSON.stringify(logo) +
      ',ART=' +
      JSON.stringify(img) +
      ',ICONS=' +
      JSON.stringify(icons) +
      ';',
  )
  .replace('/*SCRIPT*/', () => script.replaceAll('</script', '<\\/script'))
const { createHash } = require('node:crypto')
const hashes = [...doc.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
  ([, s]) => "'sha256-" + createHash('sha256').update(s).digest('base64') + "'",
)
if (hashes.length !== 2) throw Error('Unexpected script count')
doc = doc
  .replace("script-src 'unsafe-inline'", 'script-src ' + hashes.join(' '))
  .replace("connect-src 'self' https:", "connect-src 'none'")
fs.mkdirSync('out', { recursive: true })
fs.writeFileSync('out/index.html', doc + '\n<!-- ' + licenses.replaceAll('--', '—') + ' -->')
