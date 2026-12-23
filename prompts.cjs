const directions = [
  [
    'The setting',
    'Wide environmental photograph, 28 mm lens. Establish the particular place, scale and atmosphere of this article. Show the horizon and multiple planes of depth.',
  ],
  [
    'The subject',
    'Intimate documentary shot, 65 mm lens. Isolate the central subject in its real environment. Lateral light and selective focus.',
  ],
  [
    'The detail',
    'An unexpected close view, 100 mm lens. Focus on a tactile material, object or small detail explicitly present in the text. Use the setting as a secondary layer.',
  ],
]
function excerpt(x) {
  const parts = x.body
    .split(/\n+/)
    .map((s) => s.replace(/^[>#•\s]+/, '').trim())
    .filter((s) => s.length > 25)
  const lines = [...new Set([parts[0], parts[Math.floor(parts.length / 2)], parts.at(-1)])].filter(Boolean)
  return lines.map((s) => (s.length > 250 ? s.slice(0, 245) + '…' : s)).join('\n')
}
function military(x) {
  return (
    ['sky', 'cabin', 'field', 'highland'].includes(x.art) ||
    /\b(soldiers?|infantry|troops?|paratroopers?|military personnel|army units?|parachutists?)\b|ئەسكەر|پىيادە ئەسكەر|ھەربىي خادىم|پاراشوتتىن سەكرەش/i.test(
      [x.title, x.subtitle, x.body.slice(0, 600)].join(' '),
    )
  )
}
function prompts({ scene, context, mode, zone, style, variants }) {
  const uniform =
    mode === 'none'
      ? 'No military personnel, camouflage uniforms, insignia or flags.'
      : 'If people are visible, show only anonymous fictional adult Uyghur men in Multicam with realistic clothing and equipment. ' +
        (mode === 'masked'
          ? 'Multicam balaclava covering the face except the eyes.'
          : 'Full dark beard and natural facial features.') +
        ' Every visible uniform must have one clear rectangular East Turkistan flag shoulder patch. Sky blue field, a white crescent opening right and a single white five-pointed star.'
  return directions.map(([name, angle], i) =>
    [
      'Create one vertical A4 editorial cover photograph, 210:297. Full bleed, no cover lettering. Read the source only as context. Convey its specific subject with no invented events. Select a visual moment from the article that matches the camera direction.',
      'Subject: ' + scene.trim(),
      context.trim() ? 'Article excerpts for visual context only:\n' + context.trim() : '',
      'Art direction: ' + (variants?.[i]?.trim() || angle),
      style.trim(),
      'Natural light, realistic proportions and cinematic depth. Subject ' +
        zone +
        ' at mid-height. Leave ' +
        (zone === 'right' ? 'the left side and ' : '') +
        'quiet upper and lower margins for the headline and masthead.',
      uniform,
      'No identifiable real people, minors, combat, wounds or gore. No captions, watermarks, real unit marks, logos, letters, typography, or graphics.',
    ]
      .filter(Boolean)
      .join('\n'),
  )
}
module.exports = { directions, excerpt, military, prompts }
