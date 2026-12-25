const fs = require('node:fs'),
  read = (f) => fs.readFileSync(f, 'utf8')
const dir = process.env.HOME + '/Documents/',
  vault = dir + 'obsidian/02 - Areas/Military/',
  mag = vault + 'YURTUGH Magazine/source/',
  air = mag + 'airborne-static-line/',
  brand = vault + 'YURTUGH Brandbook/assets/'
const uri = (f, t = 'image/jpeg') => 'data:' + t + ';base64,' + fs.readFileSync(f).toString('base64')
const master = vault + 'YURTUGH Magazine/skill/uyghur-military-magazine/',
  mUri = (f) => uri(master + 'assets/' + f, 'image/svg+xml')
const combinations = [...read(master + 'assets/cover_gen_example.py').matchAll(/\d+:dict\((.+?)\)/g)].map(
  (m) => [...m[1].matchAll(/='([^']+)'/g)].map((v) => v[1]),
)
if (combinations.length !== 15 || combinations.some((a) => a.length !== 6))
  throw Error('Recheck cover master')
fs.mkdirSync('assets', { recursive: true })
for (const name of ['06.jpg', '07.jpg', 'power.jpg', 'highland.jpg', 'excerpts.json']) {
  if (!fs.existsSync('assets/' + name)) fs.copyFileSync('../prototype-work/' + name, 'assets/' + name)
}
const paperArt = vault + 'YURTUGH Website/yurtugh/wallpapers-gen/out/jpg/'
let img = {
  contour: uri(brand + 'motif/topo-1.svg', 'image/svg+xml'),
  brass: uri(brand + 'logo/png/yurtugh-brass.png', 'image/png'),
  patch: uri(paperArt + 'yurtugh-patch-phone.jpg'),
  relief: uri(paperArt + 'yurtugh-topo-phone.jpg'),
  power: uri('assets/power.jpg'),
  highland: uri('assets/highland.jpg'),
  mk: uri(brand + 'logo/png/yurtugh-icon-on-dark-1024.png', 'image/png'),
  wm: mUri('logo-word.svg'),
  onDark: uri(brand + 'logo/png/yurtugh-primary-on-dark-horizontal.png', 'image/png'),
  industry: uri('assets/07.jpg'),
  field: uri('assets/06.jpg'),
  sky: uri(air + 'cover_art.jpg'),
  cabin: uri(air + 'back_art.jpg'),
  city: uri(mag + 'liberation-2-years/img/cover.jpg'),
  shield: uri(brand + 'logo/png/yurtugh-primary-horizontal.png', 'image/png'),
}
let fonts = Object.entries({
  KitabTom: master + 'fonts/alkatip.ttf',
  Yazma: master + 'fonts/yazma.ttf',
  Tor: dir + 'Terjiman/app/renderer/fonts/ui/alkatip-tor.ttf',
  TorBold: dir + 'Terjiman/app/renderer/fonts/ui/alkatip-tor-tom.ttf',
  Kitab: dir + 'font/ALKATIP Kitab.TTF',
  Basma: dir + 'font/ALKATIPBasmaTom.ttf',
  Display: master + 'fonts/serqut.ttf',
  Utuq: mag + 'liberation-2-years/utuq.ttf',
})
  .map(([k, v]) => '@font-face{font-family:' + k + ';src:url(' + uri(v, 'font/ttf') + ')}')
  .join('')

const camo = uri(mag + 'article-01/camo_bg.png', 'image/png')
fs.writeFileSync('assets/master.json', JSON.stringify({ combinations, img, fonts, camo }))

// Import metrics and paint from the local YURTUGH masters. Keep executable template
// code, publication history and local article metadata out of the app bundle.
const front = read(master + 'assets/cover_base.html')
const body = read(master + 'assets/template.html')
function rule(sheet, key) {
  const line = sheet.split('\n').find((l) => l.startsWith(key + '{'))
  if (!line) throw Error('Missing master rule ' + key)
  return line.split('{')[1].split('}')[0]
}
function metric(sheet, key, property) {
  const value = rule(sheet, key)
    .split(';')
    .find((v) => v.startsWith(property + ':'))
    ?.split(':')[1]
  if (!value || !/^\d+(\.\d+)?(mm|pt)?$/.test(value)) throw Error('Check master metric ' + key + property)
  return value
}
const typography = {
  title: metric(body, 'h1', 'font-size'),
  body: metric(body, 'p', 'font-size'),
  section: metric(body, 'h2', 'font-size'),
  deck: metric(body, '.sub', 'font-size'),
  kicker: metric(front, '.kicker', 'font-size'),
  latin: metric(front, '.en', 'font-size'),
  headline: rule(front, '.t1').match(/([\d.]+)pt/)[1] + 'pt',
  second: rule(front, '.t2').match(/([\d.]+)pt/)[1] + 'pt',
  leading: metric(front, '.t1', 'line-height'),
}
const paint = ['.topshade', '.fDG', '.fSD', '.fBT']
  .map((k, i) => '.edition .' + ['mist', 'shadeDG', 'shadeSD', 'shadeBT'][i] + '{' + rule(front, k) + '}')
  .join('\n')
fs.writeFileSync(
  'assets/master-type.css',
  '.paper{' +
    Object.entries(typography)
      .map(([k, v]) => '--master-' + k + ':' + v)
      .join(';') +
    '}\n' +
    paint.replace('.edition .mist', '.edition.houseFade .mist'),
)
