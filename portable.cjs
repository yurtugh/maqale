// A type-only build for development without the private YURTUGH production pack.
const svg = (markup) => 'data:image/svg+xml;base64,' + Buffer.from(markup).toString('base64')
const art = svg(
  '<svg xmlns="http://www.w3.org/2000/svg" width="794" height="1123"><rect width="100%" height="100%" fill="#414431"/></svg>',
)
const blank = svg('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>')
const fonts = ['KitabTom', 'Yazma', 'Tor', 'TorBold', 'Kitab', 'Basma', 'Display', 'Utuq']
  .map((name) => '@font-face{font-family:' + name + ';src:local("Geeza Pro"),local("Arial")}')
  .join('')
module.exports = {
  combinations: require('./cover-presets.json'),
  img: { sky: art, cabin: art, mk: blank, wm: blank, onDark: blank, shield: blank },
  camo: blank,
  fonts,
}
